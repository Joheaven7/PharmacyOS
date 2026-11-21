'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { PageHeader } from '@/components/ui/PageHeader';
import { Dialog } from '@/components/ui/Dialog';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import {
  ShoppingCart,
  Search,
  Eye,
  Calendar,
  DollarSign,
  UserCheck,
  CreditCard,
  Banknote,
  Smartphone,
  CheckCircle2,
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

interface SaleItemDetail {
  id: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  medicine?: { name: string; barcode?: string; strength?: string; dosageForm?: string };
  batch?: { batchNumber: string; expiryDate: string };
}

interface Sale {
  id: string;
  saleNumber: string;
  subtotal: number;
  discount: number;
  total: number;
  paymentMethod: string;
  status: string;
  createdAt: string;
  cashier?: { fullName: string };
  items?: SaleItemDetail[];
}

export default function SalesHistoryPage() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [paymentFilter, setPaymentFilter] = useState<'ALL' | 'CASH' | 'CARD' | 'DIGITAL'>('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalSales, setTotalSales] = useState(0);
  const [filteredRevenue, setFilteredRevenue] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const fetchSales = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '20' });
      if (search.trim()) params.set('search', search.trim());
      if (paymentFilter !== 'ALL') params.set('paymentMethod', paymentFilter);
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);

      const res = await fetch(`/api/sales?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setSales(json.data.sales);
        setTotalPages(json.data.pagination.totalPages);
        setTotalSales(json.data.summary.totalSales);
        setFilteredRevenue(json.data.summary.totalRevenue);
      } else {
        setError('Unable to load sales history.');
      }
    } catch {
      setError('Unable to load sales history.');
    } finally {
      setIsLoading(false);
    }
  }, [page, search, paymentFilter, startDate, endDate]);

  useEffect(() => {
    fetchSales();
  }, [fetchSales]);

  const pageSize = 20;
  const totalRevenue = filteredRevenue;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Sales History"
        description="Review completed POS transactions and exact FEFO batch allocations."
        actions={
          <Badge variant="success">
            <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Verified Transactions
          </Badge>
        }
      />

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card hoverEffect>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">Total Sales Revenue</span>
              <DollarSign className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-bold text-slate-100 mt-2">{formatCurrency(totalRevenue)}</div>
            <span className="text-[10px] text-slate-500">Cumulative processed sales</span>
          </CardContent>
        </Card>

        <Card hoverEffect>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">Completed Transactions</span>
              <ShoppingCart className="w-4 h-4 text-brand-400" />
            </div>
            <div className="text-2xl font-bold text-slate-100 mt-2">{totalSales} Sales</div>
            <span className="text-[10px] text-slate-500">Atomic stock movements created</span>
          </CardContent>
        </Card>

        <Card hoverEffect>
          <CardContent className="pt-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">Average Sale Value</span>
              <UserCheck className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="text-2xl font-bold text-slate-100 mt-2">
              {totalSales > 0 ? formatCurrency(totalRevenue / totalSales) : '$0.00'}
            </div>
            <span className="text-[10px] text-slate-500">Per customer order average</span>
          </CardContent>
        </Card>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <div className="flex items-center justify-between gap-3">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={fetchSales}>Retry</Button>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3 lg:flex-row">
        <div className="relative w-full sm:max-w-md">
          <label htmlFor="sales-search" className="sr-only">Search sales</label>
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            id="sales-search"
            type="search"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Sale number or cashier..."
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-900 border border-slate-800 rounded-xl text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-brand-500"
          />
        </div>
        <select
          aria-label="Filter sales by payment method"
          value={paymentFilter}
          onChange={(e) => { setPaymentFilter(e.target.value as 'ALL' | 'CASH' | 'CARD' | 'DIGITAL'); setPage(1); }}
          className="rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs sm:w-44"
        >
          <option value="ALL">All payment methods</option>
          <option value="CASH">Cash</option>
          <option value="CARD">Card</option>
          <option value="DIGITAL">Digital</option>
        </select>
        <label className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs">
          <span className="sr-only">Start date</span>
          <Calendar className="h-3.5 w-3.5 text-slate-500" />
          <input
            type="date"
            aria-label="Start date"
            value={startDate}
            onChange={(e) => { setStartDate(e.target.value); setPage(1); }}
            className="bg-transparent text-slate-100"
          />
        </label>
        <label className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs">
          <span className="sr-only">End date</span>
          <input
            type="date"
            aria-label="End date"
            value={endDate}
            onChange={(e) => { setEndDate(e.target.value); setPage(1); }}
            className="bg-transparent text-slate-100"
          />
        </label>
      </div>

      {/* Sales Table */}
      <Card hoverEffect={false} className="p-0 overflow-hidden">
        {isLoading ? (
          <LoadingSkeleton rows={6} />
        ) : sales.length === 0 ? (
          <EmptyState
            title="No sales found"
            description={search || paymentFilter !== 'ALL'
              ? 'Try changing the search or payment method filter.'
              : 'Completed POS sales will appear here.'}
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-900/90 text-slate-400 font-semibold border-b border-slate-800 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="p-3.5 pl-5">Sale Number</th>
                  <th className="p-3.5">Date & Time</th>
                  <th className="p-3.5">Cashier</th>
                  <th className="p-3.5">Payment Method</th>
                  <th className="p-3.5">Items</th>
                  <th className="p-3.5">Total Amount</th>
                  <th className="p-3.5 text-right pr-5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono text-[11px]">
                {sales.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-850/60 transition-colors">
                    <td className="p-3.5 pl-5 font-bold text-brand-300">{s.saleNumber}</td>
                    <td className="p-3.5 text-slate-400">{new Date(s.createdAt).toLocaleString()}</td>
                    <td className="p-3.5 font-sans font-semibold text-slate-200">{s.cashier?.fullName || 'Cashier'}</td>
                    <td className="p-3.5">
                      <Badge variant="info" className="text-[10px]">
                        {s.paymentMethod}
                      </Badge>
                    </td>
                    <td className="p-3.5">{s.items?.length || 0} item(s)</td>
                    <td className="p-3.5 font-bold text-emerald-400">{formatCurrency(s.total)}</td>
                    <td className="p-3.5 text-right pr-5 font-sans">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={async () => {
                          setIsDetailLoading(true);
                          setDetailError(null);
                          try {
                            const res = await fetch(`/api/sales/${s.id}`);
                            if (res.ok) {
                              const json = await res.json();
                              setSelectedSale(json.data.sale);
                            } else {
                              setDetailError('Unable to load the sale allocation details.');
                            }
                          } catch {
                            setDetailError('Unable to load the sale allocation details.');
                          } finally {
                            setIsDetailLoading(false);
                          }
                        }}
                        disabled={isDetailLoading}
                      >
                        <Eye className="w-3.5 h-3.5 mr-1" /> View Allocations
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
              </table>
            </div>
            <div className="grid gap-3 p-3 md:hidden">
              {sales.map((sale) => (
                <article key={sale.id} className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-sm font-bold text-brand-300">{sale.saleNumber}</p>
                      <p className="mt-1 text-xs text-slate-400">{new Date(sale.createdAt).toLocaleString()}</p>
                    </div>
                    <Badge variant="info">{sale.paymentMethod}</Badge>
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <dt className="text-slate-500">Cashier</dt>
                      <dd className="mt-1 font-semibold text-slate-200">{sale.cashier?.fullName || 'Cashier'}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Total</dt>
                      <dd className="mt-1 font-bold text-emerald-400">{formatCurrency(sale.total)}</dd>
                    </div>
                  </dl>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-4 w-full"
                    disabled={isDetailLoading}
                    onClick={() => {
                      setIsDetailLoading(true);
                      setDetailError(null);
                      fetch(`/api/sales/${sale.id}`)
                        .then(async (res) => {
                          if (!res.ok) throw new Error('Unable to load sale details');
                          const json = await res.json();
                          setSelectedSale(json.data.sale);
                        })
                        .catch(() => setDetailError('Unable to load the sale allocation details.'))
                        .finally(() => setIsDetailLoading(false));
                    }}
                  >
                    <Eye className="mr-1 h-3.5 w-3.5" /> View FEFO Allocations
                  </Button>
                </article>
              ))}
            </div>
          </>
        )}
        <Pagination
          page={page}
          totalPages={totalPages}
          total={totalSales}
          limit={pageSize}
          onPageChange={setPage}
          disabled={isLoading}
        />
      </Card>

      {detailError && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {detailError}
        </div>
      )}

      {/* Sale Detail & FEFO Allocation Modal */}
      {selectedSale && (
        <Dialog
          open
          title={selectedSale.saleNumber}
          description={`Cashier: ${selectedSale.cashier?.fullName || 'Cashier'} | Payment: ${selectedSale.paymentMethod}`}
          onClose={() => setSelectedSale(null)}
          size="lg"
        >
            <div className="space-y-3 text-xs">
              <div className="font-semibold text-slate-300">Exact FEFO Batch Deduction Breakdown</div>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {selectedSale.items?.map((item) => (
                  <div key={item.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-slate-200">{item.medicine?.name}</div>
                      <div className="text-[10px] text-brand-300 font-mono">
                        Deducted Batch: {item.batch?.batchNumber} (Exp: {item.batch?.expiryDate ? new Date(item.batch.expiryDate).toISOString().split('T')[0] : '—'})
                      </div>
                    </div>
                    <div className="text-right font-mono">
                      <div>{item.quantity} x ${item.unitPrice.toFixed(2)}</div>
                      <div className="font-bold text-emerald-400">{formatCurrency(item.subtotal)}</div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex justify-between font-mono font-bold text-slate-100">
                <span>Grand Total Paid:</span>
                <span className="text-emerald-400">{formatCurrency(selectedSale.total)}</span>
              </div>
            </div>
        </Dialog>
      )}
    </div>
  );
}
