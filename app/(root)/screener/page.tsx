'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Filter, Search, TrendingUp, TrendingDown, Loader2, GitCompareArrows, Sparkles } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { screenStocks, type ScreenerFilters, type ScreenerResult } from '@/lib/actions/screener.actions';
import Link from 'next/link';

interface UIFilters {
  priceMin: string;
  priceMax: string;
  marketCap: string;
  sector: string;
  changeMin: string;
  changeMax: string;
}

const PRESETS: { label: string; filters: UIFilters }[] = [
  {
    label: 'Mega-Cap Tech',
    filters: { priceMin: '', priceMax: '', marketCap: 'mega', sector: 'technology', changeMin: '', changeMax: '' },
  },
  {
    label: 'Top Gainers (+2%+)',
    filters: { priceMin: '', priceMax: '', marketCap: 'all', sector: 'all', changeMin: '2', changeMax: '' },
  },
  {
    label: 'Oversold Dips (-2%-)',
    filters: { priceMin: '', priceMax: '', marketCap: 'all', sector: 'all', changeMin: '', changeMax: '-2' },
  },
  {
    label: 'Large-Cap Finance',
    filters: { priceMin: '', priceMax: '', marketCap: 'large', sector: 'finance', changeMin: '', changeMax: '' },
  },
];

export default function ScreenerPage() {
  const router = useRouter();
  const [filters, setFilters] = useState<UIFilters>({
    priceMin: '',
    priceMax: '',
    marketCap: 'all',
    sector: 'all',
    changeMin: '',
    changeMax: '',
  });

  const [results, setResults] = useState<ScreenerResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [sortBy, setSortBy] = useState<'change-desc' | 'change-asc' | 'cap-desc' | 'price-desc' | 'symbol-asc'>('cap-desc');
  const [selected, setSelected] = useState<string[]>([]);

  const runSearch = async (activeFilters: UIFilters) => {
    setLoading(true);
    setHasSearched(true);
    setSelected([]);

    // Convert UI filters to API filters
    const apiFilters: ScreenerFilters = {};

    if (activeFilters.priceMin) {
      apiFilters.priceMin = parseFloat(activeFilters.priceMin);
    }
    if (activeFilters.priceMax) {
      apiFilters.priceMax = parseFloat(activeFilters.priceMax);
    }
    if (activeFilters.changeMin) {
      apiFilters.changeMin = parseFloat(activeFilters.changeMin);
    }
    if (activeFilters.changeMax) {
      apiFilters.changeMax = parseFloat(activeFilters.changeMax);
    }

    // Market cap ranges (in billions)
    if (activeFilters.marketCap !== 'all') {
      switch (activeFilters.marketCap) {
        case 'mega':
          apiFilters.marketCapMin = 200;
          break;
        case 'large':
          apiFilters.marketCapMin = 10;
          apiFilters.marketCapMax = 200;
          break;
        case 'mid':
          apiFilters.marketCapMin = 2;
          apiFilters.marketCapMax = 10;
          break;
        case 'small':
          apiFilters.marketCapMax = 2;
          break;
      }
    }

    if (activeFilters.sector !== 'all') {
      apiFilters.sector = activeFilters.sector;
    }

    try {
      const data = await screenStocks(apiFilters);
      setResults(data);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => runSearch(filters);

  const applyPreset = (presetFilters: UIFilters) => {
    setFilters(presetFilters);
    runSearch(presetFilters);
  };

  const toggleSelect = (symbol: string) => {
    setSelected((prev) =>
      prev.includes(symbol)
        ? prev.filter((s) => s !== symbol)
        : prev.length < 4
        ? [...prev, symbol]
        : prev
    );
  };

  const sortedResults = useMemo(() => {
    const copy = [...results];
    switch (sortBy) {
      case 'change-desc':
        return copy.sort((a, b) => b.changePercent - a.changePercent);
      case 'change-asc':
        return copy.sort((a, b) => a.changePercent - b.changePercent);
      case 'price-desc':
        return copy.sort((a, b) => b.price - a.price);
      case 'symbol-asc':
        return copy.sort((a, b) => a.symbol.localeCompare(b.symbol));
      case 'cap-desc':
      default:
        return copy.sort((a, b) => b.marketCap - a.marketCap);
    }
  }, [results, sortBy]);

  const resetFilters = () => {
    setFilters({
      priceMin: '',
      priceMax: '',
      marketCap: 'all',
      sector: 'all',
      changeMin: '',
      changeMax: '',
    });
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl md:text-4xl font-bold text-gray-100 flex items-center gap-3">
          <Filter className="h-8 w-8 text-yellow-500" />
          Stock Screener
        </h1>
        <p className="text-gray-400 text-base md:text-lg">
          Find stocks based on your criteria
        </p>
      </div>

      {/* Presets */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-gray-400 flex items-center gap-1 mr-1">
          <Sparkles className="h-3.5 w-3.5 text-yellow-500" />
          Presets:
        </span>
        {PRESETS.map((preset) => (
          <Button
            key={preset.label}
            variant="outline"
            size="sm"
            onClick={() => applyPreset(preset.filters)}
            disabled={loading}
          >
            {preset.label}
          </Button>
        ))}
      </div>

      {/* Filters */}
      <Card className="border-gray-600 bg-gray-800/50">
        <CardHeader>
          <CardTitle className="text-lg">Filter Criteria</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Price Range */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="priceMin">Min Price ($)</Label>
              <Input
                id="priceMin"
                type="number"
                placeholder="0"
                value={filters.priceMin}
                onChange={(e) => setFilters({ ...filters, priceMin: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="priceMax">Max Price ($)</Label>
              <Input
                id="priceMax"
                type="number"
                placeholder="1000"
                value={filters.priceMax}
                onChange={(e) => setFilters({ ...filters, priceMax: e.target.value })}
              />
            </div>
          </div>

          {/* Market Cap & Sector */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="marketCap">Market Cap</Label>
              <Select
                value={filters.marketCap}
                onValueChange={(value) => setFilters({ ...filters, marketCap: value })}
              >
                <SelectTrigger id="marketCap">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="mega">Mega Cap (&gt;$200B)</SelectItem>
                  <SelectItem value="large">Large Cap ($10B-$200B)</SelectItem>
                  <SelectItem value="mid">Mid Cap ($2B-$10B)</SelectItem>
                  <SelectItem value="small">Small Cap (&lt;$2B)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="sector">Sector</Label>
              <Select
                value={filters.sector}
                onValueChange={(value) => setFilters({ ...filters, sector: value })}
              >
                <SelectTrigger id="sector">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Sectors</SelectItem>
                  <SelectItem value="technology">Technology</SelectItem>
                  <SelectItem value="healthcare">Healthcare</SelectItem>
                  <SelectItem value="finance">Finance</SelectItem>
                  <SelectItem value="energy">Energy</SelectItem>
                  <SelectItem value="consumer">Consumer Goods</SelectItem>
                  <SelectItem value="industrial">Industrial</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Change Range */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="changeMin">Min Change (%)</Label>
              <Input
                id="changeMin"
                type="number"
                placeholder="-10"
                value={filters.changeMin}
                onChange={(e) => setFilters({ ...filters, changeMin: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="changeMax">Max Change (%)</Label>
              <Input
                id="changeMax"
                type="number"
                placeholder="10"
                value={filters.changeMax}
                onChange={(e) => setFilters({ ...filters, changeMax: e.target.value })}
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3">
            <Button onClick={handleSearch} className="gap-2">
              <Search className="h-4 w-4" />
              Search
            </Button>
            <Button variant="outline" onClick={resetFilters}>
              Reset Filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      <Card className="border-gray-600 bg-gray-800/50">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <CardTitle className="text-lg">
            {loading ? 'Searching...' : `Results (${results.length})`}
          </CardTitle>
          {results.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {selected.length > 0 && (
                <Button
                  size="sm"
                  className="gap-1.5"
                  onClick={() => router.push(`/compare?symbols=${selected.join(',')}`)}
                >
                  <GitCompareArrows className="h-4 w-4" />
                  Compare ({selected.length}/4)
                </Button>
              )}
              <Select value={sortBy} onValueChange={(v) => setSortBy(v as typeof sortBy)}>
                <SelectTrigger className="w-[170px] h-9">
                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cap-desc">Market Cap (High)</SelectItem>
                  <SelectItem value="change-desc">Change % (High)</SelectItem>
                  <SelectItem value="change-asc">Change % (Low)</SelectItem>
                  <SelectItem value="price-desc">Price (High)</SelectItem>
                  <SelectItem value="symbol-asc">Symbol (A-Z)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12">
              <Loader2 className="h-12 w-12 text-yellow-500 animate-spin mb-4" />
              <p className="text-gray-400">Screening stocks...</p>
            </div>
          ) : !hasSearched ? (
            <div className="text-center py-12">
              <p className="text-gray-400">
                No results yet. Apply filters and click Search to find stocks.
              </p>
            </div>
          ) : results.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-gray-400">
                No stocks match your criteria. Try adjusting the filters.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {sortedResults.map((stock) => {
                const isSelected = selected.includes(stock.symbol);
                return (
                <div
                  key={stock.symbol}
                  className={`border rounded-lg p-4 transition-colors flex items-center gap-3 ${
                    isSelected ? 'border-yellow-500 bg-yellow-500/5' : 'border-gray-700 hover:border-yellow-500/60'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleSelect(stock.symbol)}
                    disabled={!isSelected && selected.length >= 4}
                    aria-label={`Select ${stock.symbol} for comparison`}
                    className="h-4 w-4 accent-yellow-500 cursor-pointer flex-shrink-0"
                  />
                  <Link
                    href={`/stocks/${stock.symbol}`}
                    className="block flex-1 min-w-0"
                  >
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-bold text-lg text-yellow-500">
                            {stock.symbol}
                          </span>
                          <span className="text-sm text-gray-400">
                            {stock.company}
                          </span>
                        </div>
                        {stock.sector && (
                          <span className="text-xs text-gray-500">
                            {stock.sector}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-4 md:gap-6">
                        <div>
                          <p className="text-xs text-gray-500">Price</p>
                          <p className="font-semibold text-white">
                            ${stock.price.toFixed(2)}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-gray-500">Change</p>
                          <div className={`flex items-center gap-1 ${stock.changePercent >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                            {stock.changePercent >= 0 ? (
                              <TrendingUp className="h-4 w-4" />
                            ) : (
                              <TrendingDown className="h-4 w-4" />
                            )}
                            <span className="font-semibold">
                              {stock.changePercent >= 0 ? '+' : ''}{stock.changePercent.toFixed(2)}%
                            </span>
                          </div>
                        </div>

                        <div>
                          <p className="text-xs text-gray-500">Market Cap</p>
                          <p className="font-semibold text-white">
                            {stock.marketCap >= 1000
                              ? `$${(stock.marketCap / 1000).toFixed(2)}T`
                              : `$${stock.marketCap.toFixed(2)}B`}
                          </p>
                        </div>
                      </div>
                    </div>
                  </Link>
                </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
