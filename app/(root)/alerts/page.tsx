import { redirect } from 'next/navigation';
import { Bell } from 'lucide-react';
import { getAuthenticatedUser } from '@/lib/auth-user';
import { getUserAlerts } from '@/lib/actions/alert.actions';
import { fetchJSON } from '@/lib/actions/finnhub.actions';
import { env } from '@/lib/env';
import { CreateAlertDialog } from '@/components/CreateAlertDialog';
import { AlertsList, type AlertWithPrice } from '@/components/AlertsList';
import { Card, CardContent } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

const FINNHUB_BASE_URL = 'https://finnhub.io/api/v1';

async function getCurrentPrice(symbol: string): Promise<number | null> {
  try {
    const quote = await fetchJSON<{ c?: number }>(
      `${FINNHUB_BASE_URL}/quote?symbol=${encodeURIComponent(symbol)}&token=${env.FINNHUB_API_KEY}`,
      60
    );
    return quote.c && quote.c > 0 ? quote.c : null;
  } catch {
    return null;
  }
}

export default async function AlertsPage() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect('/sign-in' as never);
  }

  const rawAlerts = await getUserAlerts();

  // Deduplicate symbol quote fetches
  const uniqueSymbols = Array.from(new Set(rawAlerts.map((a) => a.symbol)));
  const priceEntries = await Promise.all(
    uniqueSymbols.map(async (sym) => [sym, await getCurrentPrice(sym)] as const)
  );
  const priceMap = new Map<string, number | null>(priceEntries);

  const alerts: AlertWithPrice[] = rawAlerts.map((a) => ({
    _id: String(a._id),
    symbol: a.symbol,
    company: a.company,
    targetPrice: a.targetPrice,
    condition: a.condition,
    isActive: a.isActive,
    isTriggered: a.isTriggered,
    triggeredAt: a.triggeredAt ? new Date(a.triggeredAt).toISOString() : undefined,
    createdAt: new Date(a.createdAt).toISOString(),
    currentPrice: priceMap.get(a.symbol) ?? null,
  }));

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl md:text-4xl font-bold text-gray-100 flex items-center gap-3">
            <Bell className="h-8 w-8 text-yellow-500" />
            Price Alerts
          </h1>
          <p className="text-gray-400 text-base md:text-lg">
            Get notified by email when stocks cross your target price
          </p>
        </div>
        <CreateAlertDialog />
      </div>

      {alerts.length === 0 ? (
        <Card className="border-gray-600 bg-gray-800/50">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <div className="bg-gray-700/50 rounded-full p-6 mb-5">
              <Bell className="h-12 w-12 text-gray-400" />
            </div>
            <h2 className="text-2xl font-semibold text-gray-100 mb-2">No Price Alerts Yet</h2>
            <p className="text-gray-400 max-w-md mb-6">
              Create your first price alert to track breakout or dip levels automatically.
            </p>
            <CreateAlertDialog />
          </CardContent>
        </Card>
      ) : (
        <AlertsList alerts={alerts} />
      )}
    </div>
  );
}
