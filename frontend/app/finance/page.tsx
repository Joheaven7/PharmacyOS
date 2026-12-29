'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Wallet, TrendingUp, TrendingDown, Receipt, Plus, RefreshCw, AlertCircle, CheckCircle2, Banknote } from 'lucide-react';
import { useAuth } from '@/lib/authContext';
import { formatCurrency } from '@/lib/utils';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { EmptyState } from '@/components/ui/EmptyState';

interface FinanceSummary {
  transactionCount: number;
  salesRevenue: number;
  customerRefunds: number;
  netRevenue: number;
  costOfGoodsSold: number;
  grossProfit: number;
  totalExpenses: number;
  netProfit: number;
  outstandingSupplierBalance: number;
  paymentBreakdown: {
    cash: number;
    card: number;
    digital: number;
  };
}

interface ExpenseCategory {
  id: string;
  name: string;
  description?: string | null;
}

interface ExpenseRecord {
  id: string;
  amount: number;
  description: string;
  expenseDate: string;
  paymentMethod: 'CASH' | 'CARD' | 'DIGITAL';
  reference?: string | null;
  category: { id: string; name: string };
  recordedBy: { fullName: string };
}

export default function FinancePage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('finance.manage');

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [expenseDialogOpen, setExpenseDialogOpen] = useState(false);
  const [catDialogOpen, setCatDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Expense form state
  const [expCategoryId, setExpCategoryId] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expDescription, setExpDescription] = useState('');
  const [expDate, setExpDate] = useState(new Date().toISOString().split('T')[0]);
  const [expMethod, setExpMethod] = useState<'CASH' | 'CARD' | 'DIGITAL'>('CASH');
  const [expReference, setExpReference] = useState('');

  // Category form state
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams();
      if (startDate) qs.set('startDate', startDate);
      if (endDate) qs.set('endDate', endDate);
      const query = qs.toString() ? `?${qs.toString()}` : '';

      const [sumRes, catRes, expRes] = await Promise.all([
        fetch(`/api/finance/summary${query}`),
        fetch('/api/finance/expense-categories'),
        fetch(`/api/finance/expenses${query}`),
      ]);

      if (!sumRes.ok) throw new Error('Unable to load financial summary.');
      const sumJson = await sumRes.json();
      setSummary(sumJson.data);

      if (catRes.ok) {
        const catJson = await catRes.json();
        setCategories(catJson.data.categories);
      }
      if (expRes.ok) {
        const expJson = await expRes.json();
        setExpenses(expJson.data.expenses);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load finance data.');
    } finally {
      setIsLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/finance/expense-categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: catName, description: catDesc }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to create category.');
      setFeedback({ type: 'success', text: json.message });
      setCatName('');
      setCatDesc('');
      setCatDialogOpen(false);
      await fetchData();
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Error creating category.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/finance/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          categoryId: expCategoryId,
          amount: Number(expAmount),
          description: expDescription,
          expenseDate: expDate,
          paymentMethod: expMethod,
          reference: expReference,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to record expense.');
      setFeedback({ type: 'success', text: json.message });
      setExpAmount('');
      setExpDescription('');
      setExpReference('');
      setExpenseDialogOpen(false);
      await fetchData();
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Error recording expense.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalPayments =
    (summary?.paymentBreakdown.cash ?? 0) +
    (summary?.paymentBreakdown.card ?? 0) +
    (summary?.paymentBreakdown.digital ?? 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Management"
        description="Track authoritative net revenue, actual batch-cost COGS, gross profit, operating expenses, and supplier balances."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canManage && (
              <>
                <Button variant="outline" size="sm" onClick={() => setCatDialogOpen(true)}>
                  <Plus className="w-3.5 h-3.5 mr-1" /> Category
                </Button>
                <Button variant="primary" size="sm" onClick={() => setExpenseDialogOpen(true)}>
                  <Plus className="w-3.5 h-3.5 mr-1" /> Record Expense
                </Button>
              </>
            )}
            <Button variant="ghost" size="sm" onClick={fetchData}>
              <RefreshCw className="w-3.5 h-3.5 mr-1" /> Refresh
            </Button>
          </div>
        }
      />

      {/* Date Range Filters */}
      <Card hoverEffect={false} className="p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <label htmlFor="fin-start" className="text-[11px] font-semibold text-[#64748b]">Start Date</label>
            <input
              id="fin-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8faff] text-[#1a1f36]"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="fin-end" className="text-[11px] font-semibold text-[#64748b]">End Date</label>
            <input
              id="fin-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8faff] text-[#1a1f36]"
            />
          </div>
          {(startDate || endDate) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => { setStartDate(''); setEndDate(''); }}
            >
              Clear Filter
            </Button>
          )}
        </div>
      </Card>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-medium ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {isLoading ? (
        <Card hoverEffect={false} className="p-6">
          <LoadingSkeleton rows={5} />
        </Card>
      ) : error ? (
        <Card hoverEffect={false} className="p-8 text-center space-y-3">
          <p className="text-sm text-rose-600">{error}</p>
          <Button size="sm" variant="outline" onClick={fetchData}>Retry</Button>
        </Card>
      ) : (
        <>
          {/* KPI Summary Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card hoverEffect={false} className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-[#64748b]">Net Revenue</p>
                  <p className="mt-1 text-xl font-extrabold text-[#1a1f36]">
                    {formatCurrency(summary?.netRevenue ?? 0)}
                  </p>
                  <p className="text-[11px] text-[#64748b] mt-0.5">
                    Refunds: {formatCurrency(summary?.customerRefunds ?? 0)}
                  </p>
                </div>
                <Wallet className="w-7 h-7 text-brand-500/80" />
              </div>
            </Card>

            <Card hoverEffect={false} className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-[#64748b]">Gross Profit (Batch COGS)</p>
                  <p className="mt-1 text-xl font-extrabold text-emerald-600">
                    {formatCurrency(summary?.grossProfit ?? 0)}
                  </p>
                  <p className="text-[11px] text-[#64748b] mt-0.5">
                    COGS: {formatCurrency(summary?.costOfGoodsSold ?? 0)}
                  </p>
                </div>
                <TrendingUp className="w-7 h-7 text-emerald-500/80" />
              </div>
            </Card>

            <Card hoverEffect={false} className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-[#64748b]">Operating Expenses</p>
                  <p className="mt-1 text-xl font-extrabold text-rose-600">
                    {formatCurrency(summary?.totalExpenses ?? 0)}
                  </p>
                  <p className="text-[11px] text-[#64748b] mt-0.5">
                    Net Profit: {formatCurrency(summary?.netProfit ?? 0)}
                  </p>
                </div>
                <TrendingDown className="w-7 h-7 text-rose-500/80" />
              </div>
            </Card>

            <Card hoverEffect={false} className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-[#64748b]">Supplier Balance Due</p>
                  <p className="mt-1 text-xl font-extrabold text-amber-600">
                    {formatCurrency(summary?.outstandingSupplierBalance ?? 0)}
                  </p>
                  <p className="text-[11px] text-[#64748b] mt-0.5">
                    {summary?.transactionCount ?? 0} completed sales
                  </p>
                </div>
                <Receipt className="w-7 h-7 text-amber-500/80" />
              </div>
            </Card>
          </div>

          {/* Payment Method Distribution */}
          <Card hoverEffect={false} className="p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Banknote className="w-4 h-4 text-brand-600" />
              <h2 className="text-sm font-bold text-[#1a1f36]">Sales by Payment Method</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              {[
                { label: 'Cash', value: summary?.paymentBreakdown.cash ?? 0, color: 'bg-emerald-500' },
                { label: 'Card', value: summary?.paymentBreakdown.card ?? 0, color: 'bg-brand-500' },
                { label: 'Digital', value: summary?.paymentBreakdown.digital ?? 0, color: 'bg-cyan-500' },
              ].map((m) => {
                const pct = totalPayments > 0 ? Math.round((m.value / totalPayments) * 100) : 0;
                return (
                  <div key={m.label} className="space-y-1.5">
                    <div className="flex justify-between font-semibold text-[#1a1f36]">
                      <span>{m.label}</span>
                      <span className="font-mono">{formatCurrency(m.value)} ({pct}%)</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#e2e8f0] overflow-hidden">
                      <div className={`h-full rounded-full ${m.color}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Expenses Table */}
          <Card hoverEffect={false} className="p-0 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#e2e8f0]">
              <h2 className="text-sm font-bold text-[#1a1f36]">Operating Expenses</h2>
            </div>
            {expenses.length === 0 ? (
              <div className="p-8">
                <EmptyState
                  title="No expenses recorded"
                  description="Create an expense category and record rent, utilities, salaries, or other operating costs."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#f8faff] border-b border-[#e2e8f0] text-[#64748b] uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="p-3.5 pl-5">Date</th>
                      <th className="p-3.5">Category</th>
                      <th className="p-3.5">Description</th>
                      <th className="p-3.5">Method</th>
                      <th className="p-3.5">Recorded By</th>
                      <th className="p-3.5 text-right pr-5">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e2e8f0]">
                    {expenses.map((exp) => (
                      <tr key={exp.id} className="hover:bg-[#f8faff]">
                        <td className="p-3.5 pl-5 text-[#64748b]">
                          {new Date(exp.expenseDate).toLocaleDateString()}
                        </td>
                        <td className="p-3.5">
                          <Badge variant="info">{exp.category.name}</Badge>
                        </td>
                        <td className="p-3.5 font-medium text-[#1a1f36]">{exp.description}</td>
                        <td className="p-3.5">{exp.paymentMethod}</td>
                        <td className="p-3.5 text-[#64748b]">{exp.recordedBy.fullName}</td>
                        <td className="p-3.5 text-right pr-5 font-mono font-bold text-rose-600">
                          {formatCurrency(Number(exp.amount))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}

      {/* Create Expense Category Dialog */}
      <Dialog open={catDialogOpen} title="New Expense Category" onClose={() => setCatDialogOpen(false)} size="sm">
        <form onSubmit={handleCreateCategory} className="space-y-3">
          <div className="space-y-1">
            <label htmlFor="cat-name" className="text-xs font-semibold text-[#64748b]">Category Name *</label>
            <input
              id="cat-name"
              type="text"
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="e.g. Rent, Utilities, Salaries"
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8faff] text-[#1a1f36]"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="cat-desc" className="text-xs font-semibold text-[#64748b]">Description</label>
            <input
              id="cat-desc"
              type="text"
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              placeholder="Optional description"
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8faff] text-[#1a1f36]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setCatDialogOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Create Category'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Record Expense Dialog */}
      <Dialog open={expenseDialogOpen} title="Record Operating Expense" onClose={() => setExpenseDialogOpen(false)} size="sm">
        <form onSubmit={handleCreateExpense} className="space-y-3">
          <div className="space-y-1">
            <label htmlFor="exp-cat" className="text-xs font-semibold text-[#64748b]">Category *</label>
            <select
              id="exp-cat"
              required
              value={expCategoryId}
              onChange={(e) => setExpCategoryId(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8faff] text-[#1a1f36]"
            >
              <option value="">Select category...</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label htmlFor="exp-amount" className="text-xs font-semibold text-[#64748b]">Amount *</label>
              <input
                id="exp-amount"
                type="number"
                step="0.01"
                min="0.01"
                required
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8faff] text-[#1a1f36]"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="exp-date" className="text-xs font-semibold text-[#64748b]">Date *</label>
              <input
                id="exp-date"
                type="date"
                required
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8faff] text-[#1a1f36]"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label htmlFor="exp-desc" className="text-xs font-semibold text-[#64748b]">Description *</label>
            <input
              id="exp-desc"
              type="text"
              required
              value={expDescription}
              onChange={(e) => setExpDescription(e.target.value)}
              placeholder="e.g. Monthly shop rent"
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8faff] text-[#1a1f36]"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label htmlFor="exp-method" className="text-xs font-semibold text-[#64748b]">Payment Method</label>
              <select
                id="exp-method"
                value={expMethod}
                onChange={(e) => setExpMethod(e.target.value as typeof expMethod)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8faff] text-[#1a1f36]"
              >
                <option value="CASH">Cash</option>
                <option value="CARD">Card</option>
                <option value="DIGITAL">Digital</option>
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="exp-ref" className="text-xs font-semibold text-[#64748b]">Reference</label>
              <input
                id="exp-ref"
                type="text"
                value={expReference}
                onChange={(e) => setExpReference(e.target.value)}
                placeholder="Receipt #"
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8faff] text-[#1a1f36]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setExpenseDialogOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSubmitting || !expCategoryId}>
              {isSubmitting ? 'Saving...' : 'Save Expense'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
