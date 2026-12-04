'use server';

import { logger } from '@/lib/logger';
import { env } from '@/lib/env';
import { POPULAR_STOCK_SYMBOLS } from '@/lib/constants';
import { fetchJSON } from '@/lib/actions/finnhub.actions';

const FINNHUB_BASE_URL = 'https://finnhub.io/api/v1';
const FINNHUB_API_KEY = env.FINNHUB_API_KEY;

export interface ScreenerFilters {
  priceMin?: number;
  priceMax?: number;
  marketCapMin?: number;
  marketCapMax?: number;
  changeMin?: number;
  changeMax?: number;
  sector?: string;
}

export interface ScreenerResult {
  symbol: string;
  company: string;
  price: number;
  change: number;
  changePercent: number;
  marketCap: number;
  sector?: string;
}

interface FinnhubQuote {
  c: number;
  d: number;
  dp: number;
  h: number;
  l: number;
  o: number;
  pc: number;
}

interface FinnhubProfile {
  name: string;
  marketCapitalization: number;
  finnhubIndustry?: string;
}

/**
 * Screen stocks based on criteria
 * Note: Finnhub doesn't have a native screener API, so we fetch data for popular stocks
 * and filter client-side. For production, consider using a dedicated screener API.
 */
export async function screenStocks(filters: ScreenerFilters): Promise<ScreenerResult[]> {
  try {
    // Use a curated list of popular stocks to screen from
    const symbolsToScreen = POPULAR_STOCK_SYMBOLS.slice(0, 30);

    logger.info(`Screening ${symbolsToScreen.length} stocks with filters`);

    // Fetch in small batches to respect Finnhub rate limits, using cached fetchJSON
    const batchSize = 10;
    const results: (ScreenerResult | null)[] = [];

    for (let i = 0; i < symbolsToScreen.length; i += batchSize) {
      const batch = symbolsToScreen.slice(i, i + batchSize);
      const batchResults = await Promise.all(
        batch.map(async (symbol): Promise<ScreenerResult | null> => {
          try {
            const [quote, profile] = await Promise.all([
              fetchJSON<FinnhubQuote>(
                `${FINNHUB_BASE_URL}/quote?symbol=${encodeURIComponent(symbol)}&token=${FINNHUB_API_KEY}`,
                60
              ),
              fetchJSON<FinnhubProfile>(
                `${FINNHUB_BASE_URL}/stock/profile2?symbol=${encodeURIComponent(symbol)}&token=${FINNHUB_API_KEY}`,
                3600
              ).catch(() => null),
            ]);

            if (!quote.c || quote.c <= 0) {
              return null;
            }

            return {
              symbol: symbol.toUpperCase(),
              company: profile?.name || symbol,
              price: quote.c,
              change: quote.d,
              changePercent: quote.dp,
              marketCap: profile?.marketCapitalization || 0,
              sector: profile?.finnhubIndustry,
            };
          } catch (error) {
            logger.error(`Failed to fetch data for ${symbol}`, error instanceof Error ? error : new Error(String(error)));
            return null;
          }
        })
      );
      results.push(...batchResults);
    }

    // Filter out null results and apply filters
    let filteredResults = results.filter((r): r is ScreenerResult => r !== null);

    // Apply filters
    if (filters.priceMin !== undefined) {
      filteredResults = filteredResults.filter(r => r.price >= filters.priceMin!);
    }

    if (filters.priceMax !== undefined) {
      filteredResults = filteredResults.filter(r => r.price <= filters.priceMax!);
    }

    if (filters.marketCapMin !== undefined) {
      filteredResults = filteredResults.filter(r => r.marketCap >= filters.marketCapMin!);
    }

    if (filters.marketCapMax !== undefined) {
      filteredResults = filteredResults.filter(r => r.marketCap <= filters.marketCapMax!);
    }

    if (filters.changeMin !== undefined) {
      filteredResults = filteredResults.filter(r => r.changePercent >= filters.changeMin!);
    }

    if (filters.changeMax !== undefined) {
      filteredResults = filteredResults.filter(r => r.changePercent <= filters.changeMax!);
    }

    if (filters.sector && filters.sector !== 'all') {
      filteredResults = filteredResults.filter(r => 
        r.sector?.toLowerCase().includes(filters.sector!.toLowerCase())
      );
    }

    // Sort by market cap descending
    filteredResults.sort((a, b) => b.marketCap - a.marketCap);

    logger.info(`Screener found ${filteredResults.length} matching stocks`);

    return filteredResults;
  } catch (error) {
    logger.error('Failed to screen stocks', error instanceof Error ? error : new Error(String(error)));
    return [];
  }
}
