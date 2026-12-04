'use server';

import { logger } from '@/lib/logger';
import { env } from '@/lib/env';
import { comparisonSymbolsSchema } from '@/lib/validations/comparison';
import { fetchJSON } from '@/lib/actions/finnhub.actions';

const FINNHUB_BASE_URL = 'https://finnhub.io/api/v1';
const FINNHUB_API_KEY = env.FINNHUB_API_KEY;

export interface StockComparisonData {
  symbol: string;
  company: string;
  currentPrice: number;
  change: number;
  changePercent: number;
  high: number;
  low: number;
  open: number;
  previousClose: number;
  marketCap?: number;
  peRatio?: number;
  week52High?: number;
  week52Low?: number;
}

interface FinnhubQuote {
  c: number;  // Current price
  d: number;  // Change
  dp: number; // Percent change
  h: number;  // High price of the day
  l: number;  // Low price of the day
  o: number;  // Open price of the day
  pc: number; // Previous close price
  t: number;  // Timestamp
}

interface FinnhubProfile {
  name: string;
  marketCapitalization: number;
}

interface FinnhubMetrics {
  '52WeekHigh': number;
  '52WeekLow': number;
  'peNormalizedAnnual': number;
}

export async function getStockComparisonData(symbols: string[]): Promise<StockComparisonData[]> {
  const parsed = comparisonSymbolsSchema.safeParse(symbols);
  if (!parsed.success) {
    logger.warn('Invalid comparison symbols', { error: parsed.error.issues.map((i) => i.message).join(', ') });
    return [];
  }

  const validSymbols = parsed.data;

  const data = await Promise.all(
    validSymbols.map(async (symbol) => {
      try {
        const [quote, profile, metricsData] = await Promise.all([
          fetchJSON<FinnhubQuote>(
            `${FINNHUB_BASE_URL}/quote?symbol=${encodeURIComponent(symbol)}&token=${FINNHUB_API_KEY}`,
            60
          ),
          fetchJSON<FinnhubProfile>(
            `${FINNHUB_BASE_URL}/stock/profile2?symbol=${encodeURIComponent(symbol)}&token=${FINNHUB_API_KEY}`,
            3600
          ).catch(() => null),
          fetchJSON<{ metric?: FinnhubMetrics }>(
            `${FINNHUB_BASE_URL}/stock/metric?symbol=${encodeURIComponent(symbol)}&metric=all&token=${FINNHUB_API_KEY}`,
            3600
          ).catch(() => null),
        ]);

        const metrics = metricsData?.metric;

        return {
          symbol: symbol.toUpperCase(),
          company: profile?.name || symbol,
          currentPrice: quote.c,
          change: quote.d,
          changePercent: quote.dp,
          high: quote.h,
          low: quote.l,
          open: quote.o,
          previousClose: quote.pc,
          marketCap: profile?.marketCapitalization,
          peRatio: metrics?.peNormalizedAnnual,
          week52High: metrics?.['52WeekHigh'],
          week52Low: metrics?.['52WeekLow'],
        };
      } catch (error) {
        logger.error(
          `Failed to fetch comparison data for ${symbol}`,
          error instanceof Error ? error : new Error(String(error))
        );
        // Return minimal data on error
        return {
          symbol: symbol.toUpperCase(),
          company: symbol,
          currentPrice: 0,
          change: 0,
          changePercent: 0,
          high: 0,
          low: 0,
          open: 0,
          previousClose: 0,
        };
      }
    })
  );

  return data;
}
