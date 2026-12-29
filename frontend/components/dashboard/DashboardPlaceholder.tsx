'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  AlertCircle,
  Boxes,
  TrendingUp,
  ShoppingCart,
  Banknote,
  CreditCard,
  Smartphone,
  Award,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '@/lib/authContext';
import { formatCurrency } from '@/lib/utils';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';

interface AnalyticsOverview {
  period: string;
  sales: {
    revenue: number;
    transactionCount: number;
    itemsSold: number;
    averageTransactionValue: number;
    cashSales: number;
    cardSales: number;
    digitalSales: number;
  };
  profit: {
    salesRevenue: number;
    costOfGoodsSold: number;
    grossProfit: number;
  };
  inventory: {
    totalUnits: number;
    inventoryCostValue: number;
    inventoryRetailValue: number;
    lowStockCount: number;
    outOfStockCount: number;
    expiringBatchesCount: number;
  };
}

interface TopProduct {
  medicineId: string;
  name: string;
  barcode?: string;
  totalQty: number;
  totalRevenue: number;
}

// Donut chart (pure SVG)
function DonutChart({ percent, color }: { percent: number; color: string }) {
  const r = 46;
  const circ = 2 * Math.PI * r;
  const dash = (percent / 100) * circ;
  return (
    <svg width="110" height="110" viewBox="0 0 110 110" aria-hidden="true">
      <circle cx="55" cy="55" r={r} fill="none" stroke="#e8edf5" strokeWidth="10" />
      <circle
        cx="55" cy="55" r={r} fill="none"
        stroke={color} strokeWidth="10"
        strokeDasharray={`${dash} ${circ - dash}`}
        strokeLinecap="round"
        transform="rotate(-90 55 55)"
        style={{ transition: 'stroke-dasharray 0.7s cubic-bezier(0.4,0,0.2,1)' }}
      />
    </svg>
  );
}

// Progress bar row
function ProgressRow({ label, pct, color }: { label: string; pct: number; color: string }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-[#1a1f36]">{label}</span>
        <span className="font-bold text-[#1a1f36]">{pct}%</span>
      </div>
      <div className="progress-bar">
        <div className="progress-bar-fill" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

const PERIODS = ['today', 'yesterday', '7days', '30days', 'this_month'] as const;
type Period = typeof PERIODS[number];

const PERIOD_LABELS: Record<Period, string> = {
  today:      'Today',
  yesterday:  'Yesterday',
  '7days':    '7 Days',
  '30days':   '30 Days',
  this_month: 'This Month',
};

export const DashboardPlaceholder: React.FC = () => {
  const { user, hasPermission } = useAuth();
  const [period, setPeriod] = useState<Period>('today');
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [topProducts, setTopProducts] = useState<TopProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isPlatformAdmin =
    user?.platformRole === 'PLATFORM_SUPER_ADMIN' ||
    user?.platformRole === 'PLATFORM_SUPPORT';
  const canViewReports = hasPermission('reports.view');

  const fetchAnalytics = useCallback(async () => {
    if (!canViewReports) {
      setIsLoading(false);
      setError(null);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const [ovRes, topRes] = await Promise.all([
        fetch(`/api/analytics/overview?period=${period}`),
        fetch(`/api/analytics/top-products?period=${period}&limit=5`),
      ]);
      if (!ovRes.ok) throw new Error('Unable to load dashboard analytics.');
      if (!topRes.ok) throw new Error('Unable to load top products.');

      const [overviewJson, topProductsJson] = await Promise.all([ovRes.json(), topRes.json()]);
      setOverview(overviewJson.data.overview);
      setTopProducts(topProductsJson.data.topProducts);
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : 'Unable to load dashboard data.');
    } finally {
      setIsLoading(false);
    }
  }, [period, canViewReports]);

  useEffect(() => { fetchAnalytics(); }, [fetchAnalytics]);

  if (isPlatformAdmin && !canViewReports) {
    return (
      <div className="space-y-5">
        <div className="relative overflow-hidden rounded-3xl bg-hero-gradient p-6 sm:p-8 text-white shadow-card on-dark-surface">
          <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-teal-300/20 blur-2xl pointer-events-none" />
          <div className="relative z-10 flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-semibold text-emerald-50 border border-white/15">
                <span className="h-1.5 w-1.5 rounded-full bg-[#d9f99d]" />
                {user?.platformRole === 'PLATFORM_SUPER_ADMIN' ? 'Platform Super Admin' : 'Platform Support'} · Global Workspace
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                Welcome back, {user?.fullName?.split(' ')[0] || 'Admin'}
              </h1>
              <p className="text-xs sm:text-sm text-emerald-50/85 max-w-xl">
                This account manages the PharmacyOS platform globally rather than an individual pharmacy counter. Open the Platform Admin console or Pharmacy Management to continue.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Link href="/platform">
                <Button size="md" className="!bg-[#d9f99d] hover:!bg-[#bef264] !text-[#06322b] !border-transparent shadow-sm">
                  Platform Admin
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/super-admin/pharmacies">
                <Button size="md" variant="outline" className="!bg-white/15 hover:!bg-white/25 !text-white !border-white/20">
                  Manage Pharmacies
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const revenue    = overview?.sales?.revenue ?? 0;
  const profit     = overview?.profit?.grossProfit ?? 0;
  const txCount    = overview?.sales?.transactionCount ?? 0;
  const totalUnits = overview?.inventory?.totalUnits ?? 0;
  const lowStock   = overview?.inventory?.lowStockCount ?? 0;
  const outOfStock = overview?.inventory?.outOfStockCount ?? 0;
  const expiring   = overview?.inventory?.expiringBatchesCount ?? 0;
  const alertTotal = lowStock + outOfStock + expiring;
  const invCost    = overview?.inventory?.inventoryCostValue ?? 0;

  const cashPct    = revenue > 0 ? Math.round(((overview?.sales?.cashSales ?? 0)    / revenue) * 100) : 0;
  const cardPct    = revenue > 0 ? Math.round(((overview?.sales?.cardSales ?? 0)    / revenue) * 100) : 0;
  const digitalPct = revenue > 0 ? Math.round(((overview?.sales?.digitalSales ?? 0) / revenue) * 100) : 0;

  const busyPct = totalUnits > 0 ? Math.min(100, Math.round(((totalUnits - outOfStock) / totalUnits) * 100)) : 0;

  return (
    <div className="space-y-5">
      {/* ─── Hero Welcome Banner (Forest Green & Teal Reference) ──── */}
      <div className="relative overflow-hidden rounded-3xl bg-hero-gradient p-6 sm:p-7 text-white shadow-card on-dark-surface">
        <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-teal-300/20 blur-2xl pointer-events-none" />
        <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-semibold text-emerald-50 border border-white/15">
              <span className="h-1.5 w-1.5 rounded-full bg-[#d9f99d]" />
              {user?.organizationName || 'Pharmacy workspace'} · Live Operations
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Welcome back, {user?.fullName?.split(' ')[0] || 'Team'}
            </h1>
            <p className="text-xs sm:text-sm text-emerald-50/80 max-w-xl">
              Monitor sales revenue, actual batch-cost profit, FEFO stock health, and expiry risk from one workspace.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {hasPermission('sales.create') && (
              <Link href="/pos" id="dashboard-open-pos">
                <Button size="md" className="!bg-[#d9f99d] hover:!bg-[#bef264] !text-[#06322b] !border-transparent shadow-sm">
                  <ShoppingCart className="h-4 w-4" />
                  Open POS
                </Button>
              </Link>
            )}
            {hasPermission('inventory.view') && (
              <Link href="/expiry">
                <Button size="md" variant="outline" className="!bg-white/15 hover:!bg-white/25 !text-white !border-white/20">
                  Expiry Check
                </Button>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* ─── Period Switcher ──────────────────────────────────────── */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-xs font-bold uppercase tracking-widest text-[#64748b]">
          Reporting Period
        </span>
        <div
          role="group"
          aria-label="Reporting period"
          className="flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-[#e5ebe8] bg-white p-1 shadow-sm"
        >
          {PERIODS.map((p) => (
            <button
              key={p}
              type="button"
              id={`period-${p}`}
              onClick={() => setPeriod(p)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                period === p
                  ? 'bg-forest-800 text-white shadow-sm'
                  : 'text-[#64748b] hover:text-forest-800 hover:bg-forest-50'
              }`}
            >
              {PERIOD_LABELS[p]}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="text-sm font-semibold text-rose-800">Dashboard data could not be loaded</p>
              <p className="mt-0.5 text-xs text-rose-700">{error}</p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={fetchAnalytics} disabled={isLoading}>
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            Retry
          </Button>
        </div>
      )}

      {/* ─── KPI Stat Cards (Clickable, Forest-Green & Teal) ──────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Revenue */}
        <Link href="/sales" className="pharma-card block p-5 group">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748b]">Sales Revenue</p>
            <div className="w-8 h-8 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
              <Banknote className="w-4 h-4" />
            </div>
          </div>
          {isLoading ? (
            <div className="space-y-3" aria-label="Loading sales revenue">
              <div className="h-8 w-32 animate-pulse rounded-lg bg-[#eef3f1]" />
              <div className="h-4 w-24 animate-pulse rounded bg-[#f4f7f6]" />
            </div>
          ) : (
            <>
              <p className="font-mono text-2xl font-bold text-[#0f172a]">{formatCurrency(revenue)}</p>
              <p className="mt-1 text-xs text-[#64748b]">{txCount} transactions</p>
              <div className="mt-3">
                <span className="inline-flex items-center rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-700 border border-teal-200">
                  {cashPct}% cash collected
                </span>
              </div>
            </>
          )}
        </Link>

        {/* Gross Profit */}
        <Link href="/finance" className="pharma-card block p-5 group">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748b]">Gross Profit</p>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          {isLoading ? (
            <div className="space-y-3" aria-label="Loading gross profit">
              <div className="h-8 w-28 animate-pulse rounded-lg bg-[#eef3f1]" />
              <div className="h-4 w-36 animate-pulse rounded bg-[#f4f7f6]" />
            </div>
          ) : (
            <>
              <p className="font-mono text-2xl font-bold text-[#0f172a]">{formatCurrency(profit)}</p>
              <p className="mt-1 text-xs text-[#64748b]">
                COGS: {formatCurrency(overview?.profit?.costOfGoodsSold ?? 0)}
              </p>
              <div className="mt-3">
                <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
                  Revenue − Batch COGS
                </span>
              </div>
            </>
          )}
        </Link>

        {/* Inventory */}
        <Link href="/inventory" className="pharma-card block p-5 group">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748b]">Inventory Value</p>
            <div className="w-8 h-8 rounded-xl bg-forest-50 text-forest-700 flex items-center justify-center">
              <Boxes className="w-4 h-4" />
            </div>
          </div>
          {isLoading ? (
            <div className="space-y-3" aria-label="Loading inventory value">
              <div className="h-8 w-28 animate-pulse rounded-lg bg-[#eef3f1]" />
              <div className="h-4 w-32 animate-pulse rounded bg-[#f4f7f6]" />
            </div>
          ) : (
            <>
              <p className="font-mono text-2xl font-bold text-[#0f172a]">{formatCurrency(invCost)}</p>
              <p className="mt-1 text-xs text-[#64748b]">{totalUnits} total units</p>
              <div className="mt-3">
                <span className="inline-flex items-center rounded-full bg-forest-50 px-2.5 py-0.5 text-[11px] font-semibold text-forest-700 border border-forest-200">
                  {formatCurrency(overview?.inventory?.inventoryRetailValue ?? 0)} retail
                </span>
              </div>
            </>
          )}
        </Link>

        {/* Alerts */}
        <Link href="/expiry" className="pharma-card block p-5 group">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748b]">Inventory Alerts</p>
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${alertTotal > 0 ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          {isLoading ? (
            <div className="space-y-3" aria-label="Loading inventory alerts">
              <div className="h-8 w-16 animate-pulse rounded-lg bg-[#eef3f1]" />
              <div className="h-5 w-36 animate-pulse rounded bg-[#f4f7f6]" />
            </div>
          ) : (
            <>
              <p className="font-mono text-2xl font-bold text-[#0f172a]">{alertTotal}</p>
              <p className="mt-1 text-xs text-[#64748b]">issues requiring action</p>
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {lowStock > 0 && <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 border border-amber-200">{lowStock} Low</span>}
                {outOfStock > 0 && <span className="inline-flex items-center rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 border border-rose-200">{outOfStock} Out</span>}
                {expiring > 0 && <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 border border-amber-200">{expiring} Expiring</span>}
                {alertTotal === 0 && <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 border border-emerald-200">All Clear</span>}
              </div>
            </>
          )}
        </Link>
      </div>

      {/* ─── Lower Grid ───────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Stock Health (Donut + stats) */}
        <div className="pharma-card p-5 animate-fade-in-up">
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm font-bold text-[#1a1f36]">Stock Health</p>
            <span className="badge-blue">{PERIOD_LABELS[period]}</span>
          </div>
          {isLoading ? (
            <div className="flex items-center gap-6" aria-label="Loading stock health">
              <div className="h-[110px] w-[110px] animate-pulse rounded-full bg-[#eef2f7]" />
              <div className="flex-1 space-y-4">
                <div className="h-10 w-20 animate-pulse rounded-lg bg-[#eef2f7]" />
                <div className="h-10 w-24 animate-pulse rounded-lg bg-[#f1f5f9]" />
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-6">
              <div className="relative shrink-0">
                <DonutChart percent={busyPct} color="#3b82f6" />
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-lg font-extrabold text-[#1a1f36]">{busyPct}%</span>
                  <span className="text-[10px] text-[#94a3b8] font-semibold uppercase tracking-wide">in stock</span>
                </div>
              </div>
              <div className="space-y-3 flex-1">
                <div>
                  <p className="text-xl font-extrabold text-[#1a1f36]">{txCount}</p>
                  <p className="text-xs text-[#64748b]">Transactions</p>
                </div>
                <div>
                  <p className="text-xl font-extrabold text-[#1a1f36]">{totalUnits}</p>
                  <p className="text-xs text-[#64748b]">Units in Stock</p>
                </div>
                <div>
                  <p className="text-xl font-extrabold text-[#1a1f36]">{alertTotal}</p>
                  <p className="text-xs text-[#64748b]">Active Alerts</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Payment Distribution */}
        <div className="pharma-card p-5 animate-fade-in-up">
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm font-bold text-[#1a1f36]">Payment Distribution</p>
            <span className="badge-blue">Revenue %</span>
          </div>
          {isLoading ? (
            <div className="space-y-4" aria-label="Loading payment distribution">
              {[1, 2, 3].map((item) => (
                <div key={item} className="h-9 animate-pulse rounded-lg bg-[#eef2f7]" />
              ))}
            </div>
          ) : revenue === 0 ? (
            <div className="rounded-xl border border-dashed border-[#dbe3ef] px-4 py-8 text-center">
              <p className="text-sm font-semibold text-[#475569]">No sales recorded</p>
              <p className="mt-1 text-xs text-[#94a3b8]">Payment data will appear after a sale.</p>
            </div>
          ) : (
          <div className="space-y-5 mt-2">
            <ProgressRow label="Cash" pct={cashPct} color="#10b981" />
            <ProgressRow label="Card" pct={cardPct} color="#3b82f6" />
            <ProgressRow label="Digital" pct={digitalPct} color="#f472b6" />
          </div>
          )}
          {!isLoading && revenue > 0 && (
            <div className="mt-5 space-y-2 text-xs">
              {[
                { icon: <Banknote className="w-3.5 h-3.5 text-emerald-500" />, label: 'Cash', val: overview?.sales?.cashSales ?? 0, color: 'text-emerald-600' },
                { icon: <CreditCard className="w-3.5 h-3.5 text-blue-500" />, label: 'Card', val: overview?.sales?.cardSales ?? 0, color: 'text-blue-600' },
                { icon: <Smartphone className="w-3.5 h-3.5 text-pink-500" />, label: 'Digital', val: overview?.sales?.digitalSales ?? 0, color: 'text-pink-600' },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between p-2.5 rounded-xl bg-[#f8faff] border border-[#e2e8f0]">
                  <span className="flex items-center gap-2 text-[#64748b] font-medium">
                    {row.icon} {row.label}
                  </span>
                  <span className={`font-bold font-mono ${row.color}`}>
                    {formatCurrency(row.val)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top Products */}
        <div className="pharma-card p-5 animate-fade-in-up">
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm font-bold text-[#1a1f36] flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-500" />
              Top Products
            </p>
            <Link href="/reports" className="text-xs text-brand-600 hover:underline flex items-center gap-0.5">
              All <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-8 bg-[#f0f4ff] rounded-xl animate-pulse" />
              ))}
            </div>
          ) : topProducts.length === 0 ? (
            <div className="py-8 text-center text-sm text-[#94a3b8]">
              No sales data for this period yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {topProducts.map((p, idx) => {
                const pct = Math.round((p.totalRevenue / (topProducts[0]?.totalRevenue || 1)) * 100);
                const colors = ['#3b82f6', '#10b981', '#f59e0b', '#f472b6', '#8b5cf6'];
                return (
                  <div key={p.medicineId} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 font-medium text-[#1a1f36] min-w-0">
                        <span
                          className="flex items-center justify-center w-5 h-5 rounded-full text-white text-[9px] font-bold shrink-0"
                          style={{ background: colors[idx] ?? '#3b82f6' }}
                        >
                          {idx + 1}
                        </span>
                        <span className="truncate">{p.name}</span>
                      </span>
                      <span className="font-bold text-[#64748b] shrink-0 ml-2">{p.totalQty} units</span>
                    </div>
                    <div className="progress-bar">
                      <div
                        className="progress-bar-fill"
                        style={{ width: `${pct}%`, background: colors[idx] ?? '#3b82f6' }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ─── Quick Actions Row ────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { href: '/pos', icon: <ShoppingCart className="w-5 h-5" />, label: 'Point of Sale', color: 'from-brand-500 to-brand-600', id: 'dash-quick-pos', permission: 'sales.create' },
          { href: '/inventory', icon: <Boxes className="w-5 h-5" />, label: 'Inventory', color: 'from-violet-500 to-violet-600', id: 'dash-quick-inv', permission: 'inventory.view' },
          { href: '/alerts', icon: <AlertTriangle className="w-5 h-5" />, label: 'View Alerts', color: 'from-amber-500 to-amber-600', id: 'dash-quick-alerts', permission: 'inventory.view' },
          { href: '/reports', icon: <TrendingUp className="w-5 h-5" />, label: 'Reports', color: 'from-emerald-500 to-emerald-600', id: 'dash-quick-reports', permission: 'reports.view' },
        ].filter((item) => hasPermission(item.permission)).map((item) => (
          <Link
            key={item.href}
            href={item.href}
            id={item.id}
            className={`pharma-card flex flex-col items-center justify-center gap-2 p-5 text-center cursor-pointer group`}
          >
            <div className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${item.color} flex items-center justify-center text-white shadow-glow-sm group-hover:scale-110 transition-transform`}>
              {item.icon}
            </div>
            <span className="text-xs font-semibold text-[#64748b] group-hover:text-brand-600 transition-colors">
              {item.label}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
};
