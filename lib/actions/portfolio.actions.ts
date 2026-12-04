'use server';

import { connectToDatabase } from '@/database/mongoose';
import { Portfolio, type PortfolioHolding } from '@/database/models/portfolio.model';
import { logger } from '@/lib/logger';
import { getAuthenticatedUser } from '@/lib/auth-user';
import { type ActionResult, successResult, errorResult } from '@/lib/action-types';
import { env } from '@/lib/env';
import { fetchJSON } from '@/lib/actions/finnhub.actions';
import { addToPortfolioSchema, updatePortfolioHoldingSchema, holdingIdSchema } from '@/lib/validations/portfolio';

const FINNHUB_BASE_URL = 'https://finnhub.io/api/v1';
const FINNHUB_API_KEY = env.FINNHUB_API_KEY;

export interface PortfolioHoldingWithMetrics extends PortfolioHolding {
  currentPrice?: number;
  dayChange?: number;
  dayChangePercent?: number;
  sector?: string;
  currentValue?: number;
  totalCost?: number;
  profitLoss?: number;
  profitLossPercent?: number;
}

interface FinnhubQuote {
  c: number; // Current price
  d?: number; // Change
  dp?: number; // Percent change
  h: number; // High price of the day
  l: number; // Low price of the day
  o: number; // Open price of the day
  pc: number; // Previous close price
  t: number; // Timestamp
}

async function fetchStockQuoteAndSector(symbol: string): Promise<{
  price: number | null;
  dayChange: number | null;
  dayChangePercent: number | null;
  sector: string;
}> {
  try {
    const [quote, profile] = await Promise.all([
      fetchJSON<FinnhubQuote>(
        `${FINNHUB_BASE_URL}/quote?symbol=${encodeURIComponent(symbol)}&token=${FINNHUB_API_KEY}`,
        60
      ),
      fetchJSON<{ finnhubIndustry?: string }>(
        `${FINNHUB_BASE_URL}/stock/profile2?symbol=${encodeURIComponent(symbol)}&token=${FINNHUB_API_KEY}`,
        3600
      ).catch(() => null),
    ]);

    return {
      price: quote.c && quote.c > 0 ? quote.c : null,
      dayChange: quote.d ?? null,
      dayChangePercent: quote.dp ?? null,
      sector: profile?.finnhubIndustry || 'Other',
    };
  } catch (error) {
    logger.error(`Failed to fetch price for ${symbol}`, error instanceof Error ? error : new Error(String(error)));
    return { price: null, dayChange: null, dayChangePercent: null, sector: 'Other' };
  }
}

export async function getUserPortfolio(): Promise<PortfolioHoldingWithMetrics[]> {
  try {
    await connectToDatabase();
    
    const user = await getAuthenticatedUser();
    if (!user) {
      return [];
    }

    const holdings = await Portfolio.find({ userId: user.id })
      .sort({ addedAt: -1 })
      .lean();
    
    // Fetch live prices & sector for all holdings in parallel
    const holdingsWithPrices = await Promise.all(
      holdings.map(async (holding) => {
        const market = await fetchStockQuoteAndSector(holding.symbol);
        const currentPrice = market.price;
        const totalCost = holding.quantity * holding.buyPrice;
        const currentValue = currentPrice ? holding.quantity * currentPrice : undefined;
        const profitLoss = currentValue !== undefined ? currentValue - totalCost : undefined;
        const profitLossPercent = profitLoss !== undefined && totalCost > 0 
          ? (profitLoss / totalCost) * 100 
          : undefined;
        const dayChange = market.dayChange !== null ? market.dayChange * holding.quantity : undefined;

        return {
          ...holding,
          _id: holding._id.toString(),
          currentPrice,
          dayChange,
          dayChangePercent: market.dayChangePercent ?? undefined,
          sector: market.sector,
          currentValue,
          totalCost,
          profitLoss,
          profitLossPercent,
        };
      })
    );
    
    return holdingsWithPrices as unknown as PortfolioHoldingWithMetrics[];
  } catch (err) {
    logger.error('Failed to get user portfolio', err instanceof Error ? err : new Error(String(err)));
    return [];
  }
}

export interface AddPortfolioData {
  symbol: string;
  company: string;
  quantity: number;
  buyPrice: number;
  buyDate: string;
  notes?: string;
}

export async function addToPortfolio(data: AddPortfolioData): Promise<ActionResult<void>> {
  try {
    const parsed = addToPortfolioSchema.safeParse(data);
    if (!parsed.success) {
      return errorResult(parsed.error.issues.map((i) => i.message).join(', '), 'VALIDATION_ERROR');
    }

    await connectToDatabase();
    
    const user = await getAuthenticatedUser();
    if (!user) {
      return errorResult('Not authenticated', 'AUTH_ERROR');
    }

    const d = parsed.data;
    await Portfolio.create({
      userId: user.id,
      symbol: d.symbol,
      company: d.company,
      quantity: d.quantity,
      buyPrice: d.buyPrice,
      buyDate: new Date(d.buyDate),
      notes: d.notes?.trim() || undefined,
      addedAt: new Date(),
    });

    logger.info(`Added ${d.symbol} to portfolio for user ${user.id}`);
    return successResult(undefined, 'Added to portfolio');
  } catch (err) {
    logger.error('Failed to add to portfolio', err instanceof Error ? err : new Error(String(err)));
    return errorResult('Failed to add to portfolio', 'SERVER_ERROR');
  }
}

export async function updatePortfolioHolding(
  holdingId: string,
  data: Partial<AddPortfolioData>
): Promise<ActionResult<void>> {
  try {
    const idParsed = holdingIdSchema.safeParse(holdingId);
    if (!idParsed.success) {
      return errorResult(idParsed.error.issues.map((i) => i.message).join(', '), 'VALIDATION_ERROR');
    }

    const dataParsed = updatePortfolioHoldingSchema.safeParse(data);
    if (!dataParsed.success) {
      return errorResult(dataParsed.error.issues.map((i) => i.message).join(', '), 'VALIDATION_ERROR');
    }

    await connectToDatabase();
    
    const user = await getAuthenticatedUser();
    if (!user) {
      return errorResult('Not authenticated', 'AUTH_ERROR');
    }

    const updateData: Record<string, unknown> = {};
    const d = dataParsed.data;

    if (d.quantity !== undefined) updateData.quantity = d.quantity;
    if (d.buyPrice !== undefined) updateData.buyPrice = d.buyPrice;
    if (d.buyDate !== undefined) updateData.buyDate = new Date(d.buyDate);
    if (d.notes !== undefined) updateData.notes = d.notes?.trim() || undefined;

    if (Object.keys(updateData).length === 0) {
      return errorResult('No fields to update', 'VALIDATION_ERROR');
    }

    const result = await Portfolio.updateOne(
      { _id: holdingId, userId: user.id },
      { $set: updateData }
    );

    if (result.matchedCount === 0) {
      return errorResult('Holding not found', 'NOT_FOUND');
    }

    logger.info(`Updated portfolio holding ${holdingId} for user ${user.id}`);
    return successResult(undefined, 'Holding updated');
  } catch (err) {
    logger.error('Failed to update portfolio holding', err instanceof Error ? err : new Error(String(err)));
    return errorResult('Failed to update holding', 'SERVER_ERROR');
  }
}

export async function removeFromPortfolio(holdingId: string): Promise<ActionResult<void>> {
  try {
    const parsed = holdingIdSchema.safeParse(holdingId);
    if (!parsed.success) {
      return errorResult(parsed.error.issues.map((i) => i.message).join(', '), 'VALIDATION_ERROR');
    }

    await connectToDatabase();
    
    const user = await getAuthenticatedUser();
    if (!user) {
      return errorResult('Not authenticated', 'AUTH_ERROR');
    }

    const result = await Portfolio.deleteOne({
      _id: holdingId,
      userId: user.id,
    });

    if (result.deletedCount === 0) {
      return errorResult('Holding not found', 'NOT_FOUND');
    }

    logger.info(`Removed holding ${holdingId} from portfolio for user ${user.id}`);
    return successResult(undefined, 'Removed from portfolio');
  } catch (err) {
    logger.error('Failed to remove from portfolio', err instanceof Error ? err : new Error(String(err)));
    return errorResult('Failed to remove from portfolio', 'SERVER_ERROR');
  }
}

export interface AllocationSlice {
  label: string;
  value: number;
  percent: number;
}

export interface PortfolioSummary {
  totalValue: number;
  totalCost: number;
  totalProfitLoss: number;
  totalProfitLossPercent: number;
  dayProfitLoss: number;
  dayProfitLossPercent: number;
  spyDayChangePercent?: number;
  holdings: number;
  topGainer?: { symbol: string; percent: number };
  topLoser?: { symbol: string; percent: number };
  allocationByPosition: AllocationSlice[];
  allocationBySector: AllocationSlice[];
  concentrationWarnings: string[];
}

export async function getPortfolioSummary(
  holdings: PortfolioHoldingWithMetrics[]
): Promise<PortfolioSummary> {
  let totalValue = 0;
  let totalCost = 0;
  let dayProfitLoss = 0;
  let topGainer: { symbol: string; percent: number } | undefined;
  let topLoser: { symbol: string; percent: number } | undefined;

  const positionMap = new Map<string, number>();
  const sectorMap = new Map<string, number>();

  for (const holding of holdings) {
    const cost = holding.totalCost || 0;
    const value = holding.currentValue ?? cost;
    const percent = holding.profitLossPercent || 0;

    totalCost += cost;
    totalValue += value;
    dayProfitLoss += holding.dayChange || 0;

    positionMap.set(holding.symbol, (positionMap.get(holding.symbol) || 0) + value);
    const sector = holding.sector || 'Other';
    sectorMap.set(sector, (sectorMap.get(sector) || 0) + value);

    if (!topGainer || percent > topGainer.percent) {
      topGainer = { symbol: holding.symbol, percent };
    }

    if (!topLoser || percent < topLoser.percent) {
      topLoser = { symbol: holding.symbol, percent };
    }
  }

  const totalProfitLoss = totalValue - totalCost;
  const totalProfitLossPercent = totalCost > 0 ? (totalProfitLoss / totalCost) * 100 : 0;
  const prevValue = totalValue - dayProfitLoss;
  const dayProfitLossPercent = prevValue > 0 ? (dayProfitLoss / prevValue) * 100 : 0;

  const toSlices = (map: Map<string, number>): AllocationSlice[] =>
    Array.from(map.entries())
      .map(([label, value]) => ({
        label,
        value,
        percent: totalValue > 0 ? (value / totalValue) * 100 : 0,
      }))
      .sort((a, b) => b.value - a.value);

  const allocationByPosition = toSlices(positionMap);
  const allocationBySector = toSlices(sectorMap);

  const concentrationWarnings: string[] = [];
  if (holdings.length >= 2) {
    for (const pos of allocationByPosition) {
      if (pos.percent >= 35) {
        concentrationWarnings.push(`${pos.label} represents ${pos.percent.toFixed(1)}% of your portfolio`);
      }
    }
    for (const sec of allocationBySector) {
      if (sec.percent >= 50) {
        concentrationWarnings.push(`${sec.label} sector concentration is ${sec.percent.toFixed(1)}%`);
      }
    }
  }

  let spyDayChangePercent: number | undefined;
  try {
    const spyQuote = await fetchJSON<FinnhubQuote>(
      `${FINNHUB_BASE_URL}/quote?symbol=SPY&token=${FINNHUB_API_KEY}`,
      60
    );
    spyDayChangePercent = spyQuote.dp;
  } catch {
    spyDayChangePercent = undefined;
  }

  return {
    totalValue,
    totalCost,
    totalProfitLoss,
    totalProfitLossPercent,
    dayProfitLoss,
    dayProfitLossPercent,
    spyDayChangePercent,
    holdings: holdings.length,
    topGainer,
    topLoser,
    allocationByPosition,
    allocationBySector,
    concentrationWarnings,
  };
}
