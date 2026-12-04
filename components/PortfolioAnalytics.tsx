'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertTriangle, PieChart, Layers } from 'lucide-react';
import type { PortfolioSummary, AllocationSlice } from '@/lib/actions/portfolio.actions';

const BAR_COLORS = [
  'bg-yellow-500',
  'bg-teal-400',
  'bg-blue-500',
  'bg-purple-500',
  'bg-orange-400',
  'bg-pink-500',
];

function AllocationBars({ slices }: { slices: AllocationSlice[] }) {
  const formatCurrency = (value: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(value);

  return (
    <div className="space-y-3">
      {slices.slice(0, 6).map((slice, idx) => (
        <div key={slice.label} className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-gray-200 truncate">{slice.label}</span>
            <span className="text-gray-400">
              {formatCurrency(slice.value)} ({slice.percent.toFixed(1)}%)
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-gray-800 overflow-hidden">
            <div
              className={`h-full rounded-full ${BAR_COLORS[idx % BAR_COLORS.length]}`}
              style={{ width: `${Math.min(100, Math.max(2, slice.percent))}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function PortfolioAnalytics({ summary }: { summary: PortfolioSummary }) {
  if (summary.holdings === 0) return null;

  return (
    <div className="space-y-4">
      {summary.concentrationWarnings.length > 0 && (
        <div className="flex items-start gap-3 p-4 rounded-lg border border-yellow-500/30 bg-yellow-500/10 text-sm text-yellow-200">
          <AlertTriangle className="h-5 w-5 text-yellow-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Concentration Risk Notice</p>
            <ul className="list-disc list-inside text-xs text-yellow-200/80 mt-1 space-y-0.5">
              {summary.concentrationWarnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
        <Card className="dashboard-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <PieChart className="h-4 w-4 text-yellow-500" />
              Position Allocation
            </CardTitle>
          </CardHeader>
          <CardContent>
            <AllocationBars slices={summary.allocationByPosition} />
          </CardContent>
        </Card>

        <Card className="dashboard-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <Layers className="h-4 w-4 text-teal-400" />
              Sector Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent>
            <AllocationBars slices={summary.allocationBySector} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
