'use client';

import { Card, CardContent } from '@/components/ui/card';
import { TrendingUp, TrendingDown, Activity, DollarSign } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string;
  change: string;
  isPositive: boolean;
  icon: React.ReactNode;
}

const StatCard = ({ title, value, change, isPositive, icon }: StatCardProps) => {
  return (
    <Card className="overflow-hidden group hover:scale-105 transition-transform duration-300">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <p className="text-sm font-medium text-gray-400">{title}</p>
            <h3 className="text-2xl font-bold text-gray-100">{value}</h3>
            <div className="flex items-center gap-1">
              {isPositive ? (
                <TrendingUp className="h-4 w-4 text-teal-400" />
              ) : (
                <TrendingDown className="h-4 w-4 text-red-500" />
              )}
              <span
                className={`text-sm font-medium ${
                  isPositive ? 'text-teal-400' : 'text-red-500'
                }`}
              >
                {change}
              </span>
            </div>
          </div>
          <div className={`p-3 rounded-full ${
            isPositive ? 'bg-teal-400/10' : 'bg-red-500/10'
          } group-hover:scale-110 transition-transform duration-300`}>
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export interface MarketStatItem {
  title: string;
  value: string;
  change: string;
  isPositive: boolean;
}

const DEFAULT_ICONS = [
  <TrendingUp key="sp" className="h-6 w-6" />,
  <Activity key="dia" className="h-6 w-6" />,
  <DollarSign key="qqq" className="h-6 w-6" />,
  <TrendingUp key="iwm" className="h-6 w-6" />,
];

const DashboardStats = ({ items }: { items?: MarketStatItem[] }) => {
  const stats = items && items.length > 0 ? items : [
    { title: 'S&P 500 (SPY)', value: '--', change: '--', isPositive: true },
    { title: 'Dow Jones (DIA)', value: '--', change: '--', isPositive: true },
    { title: 'NASDAQ (QQQ)', value: '--', change: '--', isPositive: true },
    { title: 'Russell 2000 (IWM)', value: '--', change: '--', isPositive: true },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 mb-8">
      {stats.map((stat, index) => (
        <StatCard
          key={stat.title}
          title={stat.title}
          value={stat.value}
          change={stat.change}
          isPositive={stat.isPositive}
          icon={
            <span className={stat.isPositive ? 'text-teal-400' : 'text-red-500'}>
              {DEFAULT_ICONS[index % DEFAULT_ICONS.length]}
            </span>
          }
        />
      ))}
    </div>
  );
};

export default DashboardStats;
