'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  FileText,
  Download,
  Calendar,
  DollarSign,
  TrendingUp,
  Boxes,
  AlertTriangle,
  History,
  Filter,
  CheckCircle2,
  Search,
  RefreshCw,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { formatCurrency } from '@/lib/utils';
import { PageHeader } from '../ui/PageHeader';
import { LoadingSkeleton } from '../ui/LoadingSkeleton';
import { EmptyState } from '../ui/EmptyState';

interface SalesReportData {
  summary: {
    totalSalesCount: number;
    totalItemsSold: number;
    totalSubtotal: number;
    totalDiscount: number;
    totalRevenue: number;
    totalCOGS: number;
    grossProfit: number;
    grossProfitMargin: number;
    paymentBreakdown: {
      CASH: number;
      CARD: number;
      DIGITAL: number;
    };
  };
  sales: Array<{
    id: string;
    saleNumber: string;
    createdAt: string;
    cashierName: string;
    paymentMethod: string;
    subtotal: number;
    discount: number;
    total: number;
    cogs: number;
    grossProfit: number;
    itemsCount: number;
  }>;
}

interface InventoryReportData {
  summary: {
    totalMedicines: number;
    totalBatches: number;
    totalStockUnits: number;
    totalCostValuation: number;
    totalRetailValuation: number;
    potentialGrossProfit: number;
    lowStockCount: number;
    expiringBatchesCount: number;
  };
  lowStockList: Array<{
    medicineId: string;
    name: string;
    barcode?: string;
    sku?: string;
    totalStock: number;
    category?: string;
  }>;
  expiringBatchesList: Array<{
    medicineId: string;
    medicineName: string;
    batchId: string;
    batchNumber: string;
    expiryDate: string;
    daysRemaining: number;
    quantity: number;
    purchasePrice: number;
    sellingPrice: number;
    isExpired: boolean;
  }>;
  detailedInventory: Array<{
    medicineId: string;
    medicineName: string;
    category?: string;
    barcode?: string;
    sku?: string;
    unit: string;
    batchId: string;
    batchNumber: string;
    expiryDate: string;
    quantity: number;
    purchasePrice: number;
    sellingPrice: number;
    costValuation: number;
    retailValuation: number;
    status: string;
  }>;
}

interface StockMovementReportData {
  summary: {
    totalMovements: number;
    totalInboundUnits: number;
    totalOutboundUnits: number;
    netQuantityChange: number;
  };
  movements: Array<{
    id: string;
    createdAt: string;
    type: string;
    medicineName: string;
    barcode?: string;
    batchNumber: string;
    quantity: number;
    referenceType?: string;
    referenceId?: string;
    reason?: string;
    userName: string;
  }>;
}

export const ReportsHub: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'sales' | 'inventory' | 'movements'>('sales');

  // Filters
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [movementType, setMovementType] = useState('');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState('');

  // Report States
  const [salesData, setSalesData] = useState<SalesReportData | null>(null);
  const [inventoryData, setInventoryData] = useState<InventoryReportData | null>(null);
  const [movementData, setMovementData] = useState<StockMovementReportData | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  const fetchReports = useCallback(async () => {
    setIsLoading(true);
    setReportError(null);
    try {
      if (activeTab === 'sales') {
        const params = new URLSearchParams();
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
        if (paymentMethodFilter) params.append('paymentMethod', paymentMethodFilter);

        const res = await fetch(`/api/reports/sales?${params.toString()}`);
        if (res.ok) {
          const json = await res.json();
          setSalesData(json.data);
        } else {
          setReportError('Unable to load the sales report.');
        }
      } else if (activeTab === 'inventory') {
        const res = await fetch(`/api/reports/inventory`);
        if (res.ok) {
          const json = await res.json();
          setInventoryData(json.data);
        } else {
          setReportError('Unable to load the inventory report.');
        }
      } else if (activeTab === 'movements') {
        const params = new URLSearchParams();
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
        if (movementType) params.append('type', movementType);

        const res = await fetch(`/api/reports/stock-movements?${params.toString()}`);
        if (res.ok) {
          const json = await res.json();
          setMovementData(json.data);
        } else {
          setReportError('Unable to load the stock movement report.');
        }
      }
    } catch {
      setReportError('Unable to load report data.');
    } finally {
      setIsLoading(false);
    }
  }, [activeTab, startDate, endDate, movementType, paymentMethodFilter]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const handleExportCSV = async () => {
    setIsExporting(true);
    try {
      let url = '';
      let defaultFilename = 'report.csv';

      if (activeTab === 'sales') {
        const params = new URLSearchParams();
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
        if (paymentMethodFilter) params.append('paymentMethod', paymentMethodFilter);
        url = `/api/reports/sales/csv?${params.toString()}`;
        defaultFilename = `sales-report-${new Date().toISOString().split('T')[0]}.csv`;
      } else if (activeTab === 'inventory') {
        url = `/api/reports/inventory/csv`;
        defaultFilename = `inventory-valuation-${new Date().toISOString().split('T')[0]}.csv`;
      } else if (activeTab === 'movements') {
        const params = new URLSearchParams();
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
        if (movementType) params.append('type', movementType);
        url = `/api/reports/stock-movements/csv?${params.toString()}`;
        defaultFilename = `stock-ledger-${new Date().toISOString().split('T')[0]}.csv`;
      }

      const res = await fetch(url);
      if (!res.ok) throw new Error('Export failed');

      const blob = await res.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = defaultFilename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(downloadUrl);
    } catch {
      setReportError('Failed to download the CSV export.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Management"
        title="Reports"
        description="Review sales, inventory valuation, and stock movement records."
        actions={
          <Button
              onClick={handleExportCSV}
              disabled={isExporting || isLoading}
              size="md"
            >
              <Download className="h-4 w-4" />
              {isExporting ? 'Exporting CSV...' : 'Download CSV Report'}
          </Button>
        }
      />

      {reportError && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {reportError}
        </div>
      )}

      {/* Report Type Tabs & Filter Toolbar */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-4 rounded-2xl bg-white border border-[#e2e8f0] shadow-card">
        {/* Navigation Tabs */}
        <div className="flex p-1 bg-[#f0f4ff] rounded-xl border border-[#e2e8f0] text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('sales')}
            className={`px-4 py-2 font-semibold rounded-lg transition-all flex items-center gap-2 ${
              activeTab === 'sales'
                ? 'bg-brand-600 text-white shadow'
                : 'text-[#64748b] hover:text-brand-600'
            }`}
          >
            <DollarSign className="w-3.5 h-3.5" /> Sales &amp; Profitability
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('inventory')}
            className={`px-4 py-2 font-semibold rounded-lg transition-all flex items-center gap-2 ${
              activeTab === 'inventory'
                ? 'bg-brand-600 text-white shadow'
                : 'text-[#64748b] hover:text-brand-600'
            }`}
          >
            <Boxes className="w-3.5 h-3.5" /> Stock Valuation &amp; Risk
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('movements')}
            className={`px-4 py-2 font-semibold rounded-lg transition-all flex items-center gap-2 ${
              activeTab === 'movements'
                ? 'bg-brand-600 text-white shadow'
                : 'text-[#64748b] hover:text-brand-600'
            }`}
          >
            <History className="w-3.5 h-3.5" /> Stock Movement Ledger
          </button>
        </div>

        {/* Dynamic Filters */}
        <div className="flex flex-wrap items-center gap-3 text-xs w-full md:w-auto">
          {activeTab !== 'inventory' && (
            <>
              <div className="flex items-center gap-1.5 bg-[#f0f4ff] px-3 py-2 rounded-xl border border-[#e2e8f0] text-[#1a1f36]">
                <Calendar className="w-3.5 h-3.5 text-[#94a3b8]" />
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="bg-transparent text-[#1a1f36] focus:outline-none"
                  placeholder="Start Date"
                />
                <span className="text-[#94a3b8]">to</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="bg-transparent text-[#1a1f36] focus:outline-none"
                />
              </div>

              {activeTab === 'sales' && (
                <select
                  value={paymentMethodFilter}
                  onChange={(e) => setPaymentMethodFilter(e.target.value)}
                  className="bg-[#f0f4ff] border border-[#e2e8f0] text-[#1a1f36] rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-brand-300"
                >
                  <option value="">All Payment Methods</option>
                  <option value="CASH">Cash</option>
                  <option value="CARD">Card</option>
                  <option value="DIGITAL">Digital</option>
                </select>
              )}

              {activeTab === 'movements' && (
                <select
                  value={movementType}
                  onChange={(e) => setMovementType(e.target.value)}
                  className="bg-[#f0f4ff] border border-[#e2e8f0] text-[#1a1f36] rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-brand-300"
                >
                  <option value="">All Movement Types</option>
                  <option value="PURCHASE">PURCHASE</option>
                  <option value="SALE">SALE</option>
                  <option value="RETURN">RETURN</option>
                  <option value="DAMAGE">DAMAGE</option>
                  <option value="EXPIRY">EXPIRY</option>
                  <option value="ADJUSTMENT_IN">ADJUSTMENT IN</option>
                  <option value="ADJUSTMENT_OUT">ADJUSTMENT OUT</option>
                </select>
              )}
            </>
          )}

          <button
            type="button"
            onClick={fetchReports}
            className="p-2 rounded-xl bg-[#f0f4ff] hover:bg-brand-50 border border-[#e2e8f0] text-[#64748b] transition-colors"
            title="Refresh Data"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-brand-500' : ''}`} />
          </button>
        </div>
      </div>

      {/* Content Panels */}
      {activeTab === 'sales' && (
        <div className="space-y-6">
          {/* Sales Summary KPIs */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card hoverEffect>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-none">
                <CardTitle className="text-xs font-semibold text-[#94a3b8]">Total Sales Revenue</CardTitle>
                <DollarSign className="w-4 h-4 text-emerald-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-extrabold text-[#1a1f36] font-mono">
                  {formatCurrency(salesData?.summary.totalRevenue || 0)}
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#94a3b8] mt-2">
                  <span>{salesData?.summary.totalSalesCount || 0} Transactions</span>
                  <span>{salesData?.summary.totalItemsSold || 0} Items Sold</span>
                </div>
              </CardContent>
            </Card>

            <Card hoverEffect>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-none">
                <CardTitle className="text-xs font-semibold text-[#94a3b8]">Gross Profit Margin</CardTitle>
                <TrendingUp className="w-4 h-4 text-brand-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-extrabold text-brand-600 font-mono">
                  {formatCurrency(salesData?.summary.grossProfit || 0)}
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#94a3b8] mt-2">
                  <span>COGS: {formatCurrency(salesData?.summary.totalCOGS || 0)}</span>
                  <span className="badge-green">{salesData?.summary.grossProfitMargin || 0}% Margin</span>
                </div>
              </CardContent>
            </Card>

            <Card hoverEffect>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-none">
                <CardTitle className="text-xs font-semibold text-[#94a3b8]">Gross Subtotal &amp; Discounts</CardTitle>
                <FileText className="w-4 h-4 text-cyan-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-extrabold text-[#1a1f36] font-mono">
                  {formatCurrency(salesData?.summary.totalSubtotal || 0)}
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#94a3b8] mt-2">
                  <span>Total Discount: {formatCurrency(salesData?.summary.totalDiscount || 0)}</span>
                </div>
              </CardContent>
            </Card>

            <Card hoverEffect>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-none">
                <CardTitle className="text-xs font-semibold text-[#94a3b8]">Payment Breakdown</CardTitle>
                <Filter className="w-4 h-4 text-amber-500" />
              </CardHeader>
              <CardContent className="space-y-1 text-[11px] font-mono">
                <div className="flex justify-between">
                  <span className="text-[#94a3b8]">Cash:</span>
                  <span className="text-[#1a1f36] font-bold">{formatCurrency(salesData?.summary.paymentBreakdown.CASH || 0)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#94a3b8]">Card:</span>
                  <span className="text-[#1a1f36] font-bold">{formatCurrency(salesData?.summary.paymentBreakdown.CARD || 0)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#94a3b8]">Digital:</span>
                  <span className="text-[#1a1f36] font-bold">{formatCurrency(salesData?.summary.paymentBreakdown.DIGITAL || 0)}</span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Itemized Sales Table */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-bold text-[#1a1f36]">Itemized Sales Transactions</CardTitle>
              <CardDescription>Filtered sale transactions within report period</CardDescription>
            </CardHeader>
            <CardContent>
              {salesData?.sales.length === 0 ? (
                <div className="p-8 text-center text-[#94a3b8] text-xs">No sales recorded for the selected filter period.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#f8faff] text-[#64748b] font-semibold border-b border-[#e2e8f0] uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="p-2.5">Sale #</th>
                        <th className="p-2.5">Date &amp; Time</th>
                        <th className="p-2.5">Cashier</th>
                        <th className="p-2.5">Payment Method</th>
                        <th className="p-2.5 text-right">Items</th>
                        <th className="p-2.5 text-right">Revenue</th>
                        <th className="p-2.5 text-right">COGS</th>
                        <th className="p-2.5 text-right">Profit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f0f4ff] font-mono text-[11px]">
                      {salesData?.sales.map((s) => (
                        <tr key={s.id} className="hover:bg-[#f5f8ff] transition-colors">
                          <td className="p-2.5 font-sans font-bold text-brand-600">{s.saleNumber}</td>
                          <td className="p-2.5 text-[#64748b]">
                            {new Date(s.createdAt).toLocaleString('en-US', { dateStyle: 'short', timeStyle: 'short' })}
                          </td>
                          <td className="p-2.5 font-sans text-[#334155]">{s.cashierName}</td>
                          <td className="p-2.5 font-sans">
                            <Badge variant="default" className="text-[10px]">{s.paymentMethod}</Badge>
                          </td>
                          <td className="p-2.5 text-right text-[#334155]">{s.itemsCount}</td>
                          <td className="p-2.5 text-right font-bold text-emerald-600">{formatCurrency(s.total)}</td>
                          <td className="p-2.5 text-right text-[#64748b]">{formatCurrency(s.cogs)}</td>
                          <td className="p-2.5 text-right font-bold text-brand-600">{formatCurrency(s.grossProfit)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'inventory' && (
        <div className="space-y-6">
          {/* Inventory Valuation KPIs */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card hoverEffect>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-none">
                <CardTitle className="text-xs font-semibold text-slate-400">Inventory Cost Valuation</CardTitle>
                <Boxes className="w-4 h-4 text-cyan-400" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-extrabold text-slate-100 font-mono">
                  {formatCurrency(inventoryData?.summary.totalCostValuation || 0)}
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2">
                  <span>{inventoryData?.summary.totalStockUnits || 0} Total Units</span>
                  <span>{inventoryData?.summary.totalBatches || 0} Active Batches</span>
                </div>
              </CardContent>
            </Card>

            <Card hoverEffect>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-none">
                <CardTitle className="text-xs font-semibold text-slate-400">Inventory Retail Valuation</CardTitle>
                <DollarSign className="w-4 h-4 text-emerald-400" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-extrabold text-emerald-400 font-mono">
                  {formatCurrency(inventoryData?.summary.totalRetailValuation || 0)}
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2">
                  <span>Potential Gross Margin:</span>
                  <span className="font-bold text-brand-300">
                    {formatCurrency(inventoryData?.summary.potentialGrossProfit || 0)}
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card hoverEffect>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-none">
                <CardTitle className="text-xs font-semibold text-slate-400">Low Stock Medicines</CardTitle>
                <AlertTriangle className="w-4 h-4 text-amber-400" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-extrabold text-amber-400 font-mono">
                  {inventoryData?.summary.lowStockCount || 0}
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2">
                  <span>Medicines below threshold</span>
                </div>
              </CardContent>
            </Card>

            <Card hoverEffect>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-none">
                <CardTitle className="text-xs font-semibold text-slate-400">Expiring Risk Batches</CardTitle>
                <Calendar className="w-4 h-4 text-rose-400" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-extrabold text-rose-400 font-mono">
                  {inventoryData?.summary.expiringBatchesCount || 0}
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2">
                  <span>Expiring within warning cutoff</span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Detailed Batch Inventory Table */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-bold text-slate-100">
                Active Batch Inventory Lot Breakdown
              </CardTitle>
              <CardDescription>Individual medicine batches, expiry status, and cost vs retail value</CardDescription>
            </CardHeader>
            <CardContent>
              {inventoryData?.detailedInventory.length === 0 ? (
                <div className="p-8 text-center text-slate-500 text-xs">
                  No active inventory lots found.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-300">
                    <thead className="bg-slate-900/90 text-slate-400 font-semibold border-b border-slate-800 uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="p-2.5">Medicine Name</th>
                        <th className="p-2.5">Barcode / SKU</th>
                        <th className="p-2.5">Batch #</th>
                        <th className="p-2.5">Expiry Date</th>
                        <th className="p-2.5 text-right">Qty</th>
                        <th className="p-2.5 text-right">Purchase Price</th>
                        <th className="p-2.5 text-right">Selling Price</th>
                        <th className="p-2.5 text-right">Cost Valuation</th>
                        <th className="p-2.5 text-right">Retail Valuation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-mono text-[11px]">
                      {inventoryData?.detailedInventory.map((item) => (
                        <tr key={item.batchId} className="hover:bg-slate-850/60 transition-colors">
                          <td className="p-2.5 font-sans font-semibold text-slate-100">
                            {item.medicineName}
                            {item.category && (
                              <span className="ml-2 text-[10px] text-slate-400 font-normal">
                                ({item.category})
                              </span>
                            )}
                          </td>
                          <td className="p-2.5 text-slate-400">
                            {item.barcode || item.sku || '—'}
                          </td>
                          <td className="p-2.5 text-brand-400 font-sans font-bold">{item.batchNumber}</td>
                          <td className="p-2.5 text-slate-300">
                            {new Date(item.expiryDate).toISOString().split('T')[0]}
                          </td>
                          <td className="p-2.5 text-right font-bold text-slate-100">{item.quantity}</td>
                          <td className="p-2.5 text-right text-slate-400">
                            {formatCurrency(item.purchasePrice)}
                          </td>
                          <td className="p-2.5 text-right text-slate-200">
                            {formatCurrency(item.sellingPrice)}
                          </td>
                          <td className="p-2.5 text-right text-cyan-400">
                            {formatCurrency(item.costValuation)}
                          </td>
                          <td className="p-2.5 text-right text-emerald-400">
                            {formatCurrency(item.retailValuation)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'movements' && (
        <div className="space-y-6">
          {/* Stock Movements Summary KPIs */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card hoverEffect>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-none">
                <CardTitle className="text-xs font-semibold text-slate-400">Total Movement Events</CardTitle>
                <History className="w-4 h-4 text-brand-400" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-extrabold text-slate-100 font-mono">
                  {movementData?.summary.totalMovements || 0}
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2">
                  <span>Recorded Stock Ledger Entries</span>
                </div>
              </CardContent>
            </Card>

            <Card hoverEffect>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-none">
                <CardTitle className="text-xs font-semibold text-slate-400">Inbound Stock Additions</CardTitle>
                <ArrowUpRight className="w-4 h-4 text-emerald-400" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-extrabold text-emerald-400 font-mono">
                  +{movementData?.summary.totalInboundUnits || 0}
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2">
                  <span>Purchases, Returns & Adjustments In</span>
                </div>
              </CardContent>
            </Card>

            <Card hoverEffect>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-none">
                <CardTitle className="text-xs font-semibold text-slate-400">Outbound Stock Deductions</CardTitle>
                <ArrowDownRight className="w-4 h-4 text-rose-400" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-extrabold text-rose-400 font-mono">
                  -{movementData?.summary.totalOutboundUnits || 0}
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2">
                  <span>Sales, Damage & Expiry Disposals</span>
                </div>
              </CardContent>
            </Card>

            <Card hoverEffect>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 border-none">
                <CardTitle className="text-xs font-semibold text-slate-400">Net Quantity Delta</CardTitle>
                <Filter className="w-4 h-4 text-cyan-400" />
              </CardHeader>
              <CardContent>
                <div
                  className={`text-2xl font-extrabold font-mono ${
                    (movementData?.summary.netQuantityChange || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {(movementData?.summary.netQuantityChange || 0) >= 0 ? '+' : ''}
                  {movementData?.summary.netQuantityChange || 0}
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2">
                  <span>Net Unit Inventory Flow</span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Stock Movements Ledger Table */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-bold text-slate-100">
                Immutable Stock Movement Audit Ledger
              </CardTitle>
              <CardDescription>Append-only record of all stock unit transactions</CardDescription>
            </CardHeader>
            <CardContent>
              {movementData?.movements.length === 0 ? (
                <div className="p-8 text-center text-slate-500 text-xs">
                  No stock movements found matching filter criteria.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-300">
                    <thead className="bg-slate-900/90 text-slate-400 font-semibold border-b border-slate-800 uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="p-2.5">Date & Time</th>
                        <th className="p-2.5">Type</th>
                        <th className="p-2.5">Medicine</th>
                        <th className="p-2.5">Batch #</th>
                        <th className="p-2.5 text-right">Qty Change</th>
                        <th className="p-2.5">Reference</th>
                        <th className="p-2.5">Reason / Note</th>
                        <th className="p-2.5">User</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-mono text-[11px]">
                      {movementData?.movements.map((m) => (
                        <tr key={m.id} className="hover:bg-slate-850/60 transition-colors">
                          <td className="p-2.5 text-slate-400">
                            {new Date(m.createdAt).toLocaleString('en-US', {
                              dateStyle: 'short',
                              timeStyle: 'short',
                            })}
                          </td>
                          <td className="p-2.5 font-sans">
                            <Badge
                              variant={
                                m.type === 'PURCHASE' || m.type.startsWith('RETURN')
                                  ? 'success'
                                  : m.type === 'SALE'
                                  ? 'info'
                                  : 'danger'
                              }
                              className="text-[10px]"
                            >
                              {m.type}
                            </Badge>
                          </td>
                          <td className="p-2.5 font-sans font-semibold text-slate-200">
                            {m.medicineName}
                          </td>
                          <td className="p-2.5 font-sans text-brand-400">{m.batchNumber}</td>
                          <td
                            className={`p-2.5 text-right font-bold ${
                              m.quantity > 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {m.quantity > 0 ? `+${m.quantity}` : m.quantity}
                          </td>
                          <td className="p-2.5 text-slate-400">
                            {m.referenceType ? `${m.referenceType}:${m.referenceId?.substring(0, 8)}` : '—'}
                          </td>
                          <td className="p-2.5 text-slate-400 font-sans max-w-xs truncate">
                            {m.reason || '—'}
                          </td>
                          <td className="p-2.5 font-sans text-slate-300">{m.userName}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};
