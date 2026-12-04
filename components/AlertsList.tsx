'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Trash2,
  TrendingUp,
  TrendingDown,
  Pause,
  Play,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { deleteAlert, toggleAlert } from '@/lib/actions/alert.actions';
import { toast } from 'sonner';

export interface AlertWithPrice {
  _id: string;
  symbol: string;
  company: string;
  targetPrice: number;
  condition: 'above' | 'below';
  isActive: boolean;
  isTriggered: boolean;
  triggeredAt?: string;
  createdAt: string;
  currentPrice?: number | null;
}

interface AlertsListProps {
  alerts: AlertWithPrice[];
}

export function AlertsList({ alerts }: AlertsListProps) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'active' | 'triggered' | 'paused'>('all');

  const activeCount = alerts.filter((a) => a.isActive && !a.isTriggered).length;
  const triggeredCount = alerts.filter((a) => a.isTriggered).length;
  const pausedCount = alerts.filter((a) => !a.isActive && !a.isTriggered).length;

  const filtered = alerts.filter((a) => {
    if (filter === 'active') return a.isActive && !a.isTriggered;
    if (filter === 'triggered') return a.isTriggered;
    if (filter === 'paused') return !a.isActive && !a.isTriggered;
    return true;
  });

  const handleToggle = async (alert: AlertWithPrice) => {
    setBusyId(alert._id);
    const result = await toggleAlert(alert._id, !alert.isActive);
    setBusyId(null);

    if (result.success) {
      toast.success(alert.isActive ? 'Alert paused' : 'Alert resumed');
      router.refresh();
    } else {
      toast.error(result.error || 'Failed to update alert');
    }
  };

  const handleDelete = async (alertId: string) => {
    setBusyId(alertId);
    const result = await deleteAlert(alertId);
    setBusyId(null);

    if (result.success) {
      toast.success('Alert deleted');
      router.refresh();
    } else {
      toast.error(result.error || 'Failed to delete alert');
    }
  };

  return (
    <div className="space-y-6">
      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="dashboard-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-gray-400">Active Alerts</CardTitle>
            <Bell className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-100">{activeCount}</div>
            <p className="text-xs text-gray-500 mt-1">Checked every 15 minutes</p>
          </CardContent>
        </Card>

        <Card className="dashboard-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-gray-400">Triggered</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-teal-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-teal-400">{triggeredCount}</div>
            <p className="text-xs text-gray-500 mt-1">Target price reached</p>
          </CardContent>
        </Card>

        <Card className="dashboard-card">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-gray-400">Paused</CardTitle>
            <BellOff className="h-4 w-4 text-gray-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-300">{pausedCount}</div>
            <p className="text-xs text-gray-500 mt-1">Temporarily disabled</p>
          </CardContent>
        </Card>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {(['all', 'active', 'triggered', 'paused'] as const).map((tab) => (
          <Button
            key={tab}
            variant={filter === tab ? 'default' : 'outline'}
            size="sm"
            onClick={() => setFilter(tab)}
            className="capitalize"
          >
            {tab}
          </Button>
        ))}
      </div>

      {/* Alerts Grid */}
      {filtered.length === 0 ? (
        <Card className="border-gray-600 bg-gray-800/50">
          <CardContent className="py-12 text-center text-gray-400">
            No {filter === 'all' ? '' : filter} alerts found.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((alert) => {
            const isAbove = alert.condition === 'above';
            const distancePct =
              alert.currentPrice && alert.currentPrice > 0
                ? ((alert.targetPrice - alert.currentPrice) / alert.currentPrice) * 100
                : null;

            return (
              <Card
                key={alert._id}
                className="border-gray-600 bg-gray-800/50 hover:border-yellow-500/40 transition-colors"
              >
                <CardContent className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <Link href={`/stocks/${alert.symbol}`} className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xl font-bold text-gray-100 hover:text-yellow-500 transition-colors">
                          {alert.symbol}
                        </span>
                        {alert.isTriggered ? (
                          <span className="px-2 py-0.5 text-xs rounded-full bg-teal-500/15 text-teal-400 font-medium">
                            Triggered
                          </span>
                        ) : alert.isActive ? (
                          <span className="px-2 py-0.5 text-xs rounded-full bg-yellow-500/15 text-yellow-400 font-medium">
                            Active
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 text-xs rounded-full bg-gray-700 text-gray-400 font-medium">
                            Paused
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-gray-400 truncate">{alert.company}</p>
                    </Link>

                    <div className="flex items-center gap-1">
                      {!alert.isTriggered && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          disabled={busyId === alert._id}
                          onClick={() => handleToggle(alert)}
                          title={alert.isActive ? 'Pause alert' : 'Resume alert'}
                        >
                          {alert.isActive ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 hover:text-red-500"
                        disabled={busyId === alert._id}
                        onClick={() => handleDelete(alert._id)}
                        title="Delete alert"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-gray-900/50">
                    <div>
                      <p className="text-xs text-gray-500 mb-1">Target ({isAbove ? 'Above' : 'Below'})</p>
                      <div className="flex items-center gap-1.5">
                        {isAbove ? (
                          <TrendingUp className="h-4 w-4 text-teal-400" />
                        ) : (
                          <TrendingDown className="h-4 w-4 text-red-500" />
                        )}
                        <span className="text-lg font-bold text-gray-100">
                          ${alert.targetPrice.toFixed(2)}
                        </span>
                      </div>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 mb-1">Current Price</p>
                      <p className="text-lg font-semibold text-gray-200">
                        {alert.currentPrice ? `$${alert.currentPrice.toFixed(2)}` : 'N/A'}
                      </p>
                      {distancePct !== null && !alert.isTriggered && (
                        <p className="text-xs text-gray-400">
                          {distancePct >= 0 ? '+' : ''}
                          {distancePct.toFixed(1)}% away
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="text-xs text-gray-500 flex items-center justify-between">
                    <span>Created {new Date(alert.createdAt).toLocaleDateString()}</span>
                    {alert.triggeredAt && (
                      <span className="text-teal-400">
                        Hit {new Date(alert.triggeredAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
