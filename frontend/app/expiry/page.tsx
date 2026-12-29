'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CalendarClock, ShieldAlert, Trash2, AlertTriangle, RefreshCw, Ban, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/lib/authContext';
import { formatCurrency } from '@/lib/utils';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { EmptyState } from '@/components/ui/EmptyState';

interface ExpiryBatch {
  id: string;
  medicineId: string;
  medicineName: string;
  genericName?: string | null;
  barcode?: string | null;
  unit: string;
  batchNumber: string;
  quantity: number;
  expiryDate: string;
  daysRemaining: number;
  purchasePrice: number;
  sellingPrice: number;
  stockValueAtCost: number;
  status: 'ACTIVE' | 'EXPIRED' | 'QUARANTINED' | 'RECALLED';
}

interface ExpiryOverview {
  warningDays: number;
  summary: {
    expiredCount: number;
    expiredValueAtCost: number;
    expiringSoonCount: number;
    expiringSoonValueAtCost: number;
    blockedCount: number;
  };
  expired: ExpiryBatch[];
  expiringSoon: ExpiryBatch[];
  quarantinedOrRecalled: ExpiryBatch[];
}

type ActionType = 'quarantine' | 'recall' | 'dispose';

const WARNING_WINDOWS = [30, 60, 90] as const;

export default function ExpiryManagementPage() {
  const { hasPermission } = useAuth();
  const canAdjust = hasPermission('inventory.adjust');

  const [days, setDays] = useState<number>(90);
  const [activeTab, setActiveTab] = useState<'expiringSoon' | 'expired' | 'blocked'>('expiringSoon');
  const [overview, setOverview] = useState<ExpiryOverview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [actionTarget, setActionTarget] = useState<{ batch: ExpiryBatch; action: ActionType } | null>(null);
  const [actionReason, setActionReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchOverview = useCallback(async (warningDays: number) => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/inventory/expiry?days=${warningDays}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to load expiry data.');
      setOverview(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load expiry overview.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview(days);
  }, [days, fetchOverview]);

  const handleConfirmAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionTarget || !actionReason.trim()) return;

    setIsSubmitting(true);
    setFeedback(null);
    try {
      const { batch, action } = actionTarget;
      let url = '';
      let body: Record<string, string> = { reason: actionReason.trim() };

      if (action === 'quarantine') {
        url = `/api/inventory/batches/${batch.id}/quarantine`;
      } else if (action === 'recall') {
        url = `/api/inventory/batches/${batch.id}/recall`;
      } else {
        url = '/api/returns/dispose-expired';
        body = { medicineId: batch.medicineId, batchId: batch.id, reason: actionReason.trim() };
      }

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Action failed.');

      setFeedback({ type: 'success', text: json.message || 'Batch updated successfully.' });
      setActionTarget(null);
      setActionReason('');
      await fetchOverview(days);
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Action failed.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentList =
    activeTab === 'expired'
      ? overview?.expired ?? []
      : activeTab === 'blocked'
      ? overview?.quarantinedOrRecalled ?? []
      : overview?.expiringSoon ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Expiry Management"
        description="Monitor expiring batches, quarantine or recall unsafe stock, and record traceable disposals."
        actions={
          <div className="flex items-center gap-2">
            <div className="flex rounded-xl border border-[#e2e8f0] bg-white p-1">
              {WARNING_WINDOWS.map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setDays(w)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                    days === w ? 'bg-brand-600 text-white' : 'text-[#64748b] hover:text-brand-600'
                  }`}
                >
                  {w}d
                </button>
              ))}
            </div>
            <Button variant="outline" size="sm" onClick={() => fetchOverview(days)}>
              <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
              Refresh
            </Button>
          </div>
        }
      />

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-medium ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card hoverEffect={false} className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-[#64748b]">Expiring within {days} days</p>
              <p className="mt-1 text-2xl font-extrabold text-amber-600">
                {overview?.summary.expiringSoonCount ?? 0}
              </p>
              <p className="text-xs text-[#64748b] mt-0.5">
                Cost value: {formatCurrency(overview?.summary.expiringSoonValueAtCost ?? 0)}
              </p>
            </div>
            <CalendarClock className="w-8 h-8 text-amber-500/70" />
          </div>
        </Card>

        <Card hoverEffect={false} className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-[#64748b]">Expired Batches</p>
              <p className="mt-1 text-2xl font-extrabold text-rose-600">
                {overview?.summary.expiredCount ?? 0}
              </p>
              <p className="text-xs text-[#64748b] mt-0.5">
                Cost value: {formatCurrency(overview?.summary.expiredValueAtCost ?? 0)}
              </p>
            </div>
            <AlertTriangle className="w-8 h-8 text-rose-500/70" />
          </div>
        </Card>

        <Card hoverEffect={false} className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-[#64748b]">Quarantined / Recalled</p>
              <p className="mt-1 text-2xl font-extrabold text-slate-700">
                {overview?.summary.blockedCount ?? 0}
              </p>
              <p className="text-xs text-[#64748b] mt-0.5">Blocked from FEFO sales</p>
            </div>
            <ShieldAlert className="w-8 h-8 text-slate-500/70" />
          </div>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-[#e2e8f0] pb-2">
        {[
          { key: 'expiringSoon', label: `Expiring Soon (${overview?.summary.expiringSoonCount ?? 0})` },
          { key: 'expired', label: `Expired (${overview?.summary.expiredCount ?? 0})` },
          { key: 'blocked', label: `Quarantined & Recalled (${overview?.summary.blockedCount ?? 0})` },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key as typeof activeTab)}
            className={`px-4 py-2 text-xs font-semibold rounded-xl transition-colors ${
              activeTab === tab.key
                ? 'bg-brand-600 text-white'
                : 'text-[#64748b] hover:bg-white hover:text-[#1a1f36]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <Card hoverEffect={false} className="p-0 overflow-hidden">
        {isLoading ? (
          <div className="p-6">
            <LoadingSkeleton rows={5} />
          </div>
        ) : error ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-rose-600">{error}</p>
            <Button size="sm" variant="outline" onClick={() => fetchOverview(days)}>
              Retry
            </Button>
          </div>
        ) : currentList.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title="No batches in this category"
              description="All active stock is currently outside this expiry or blocked status threshold."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f8faff] border-b border-[#e2e8f0] text-[#64748b] uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="p-3.5 pl-5">Medicine</th>
                  <th className="p-3.5">Batch #</th>
                  <th className="p-3.5">Qty</th>
                  <th className="p-3.5">Expiry Date</th>
                  <th className="p-3.5">Days Left</th>
                  <th className="p-3.5">Value (Cost)</th>
                  <th className="p-3.5">Status</th>
                  {canAdjust && <th className="p-3.5 text-right pr-5">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e8f0]">
                {currentList.map((b) => (
                  <tr key={b.id} className="hover:bg-[#f8faff] transition-colors">
                    <td className="p-3.5 pl-5 font-semibold text-[#1a1f36]">{b.medicineName}</td>
                    <td className="p-3.5 font-mono text-brand-600">{b.batchNumber}</td>
                    <td className="p-3.5 font-semibold">{b.quantity} {b.unit}</td>
                    <td className="p-3.5 text-[#64748b]">
                      {new Date(b.expiryDate).toLocaleDateString()}
                    </td>
                    <td className="p-3.5">
                      <Badge variant={b.daysRemaining <= 0 ? 'danger' : b.daysRemaining <= 30 ? 'warning' : 'info'}>
                        {b.daysRemaining <= 0 ? `${Math.abs(b.daysRemaining)}d overdue` : `${b.daysRemaining}d`}
                      </Badge>
                    </td>
                    <td className="p-3.5 font-mono">{formatCurrency(b.stockValueAtCost)}</td>
                    <td className="p-3.5">
                      <Badge
                        variant={
                          b.status === 'ACTIVE'
                            ? 'success'
                            : b.status === 'QUARANTINED'
                            ? 'warning'
                            : 'danger'
                        }
                      >
                        {b.status}
                      </Badge>
                    </td>
                    {canAdjust && (
                      <td className="p-3.5 text-right pr-5">
                        <div className="flex items-center justify-end gap-1.5">
                          {b.status === 'ACTIVE' && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setActionTarget({ batch: b, action: 'quarantine' });
                                  setActionReason('');
                                }}
                              >
                                Quarantine
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setActionTarget({ batch: b, action: 'recall' });
                                  setActionReason('');
                                }}
                              >
                                <Ban className="w-3.5 h-3.5 mr-1" /> Recall
                              </Button>
                            </>
                          )}
                          {b.daysRemaining <= 0 && (
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() => {
                                setActionTarget({ batch: b, action: 'dispose' });
                                setActionReason('');
                              }}
                            >
                              <Trash2 className="w-3.5 h-3.5 mr-1" /> Dispose
                            </Button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Reason-required Action Dialog */}
      <Dialog
        open={Boolean(actionTarget)}
        title={
          actionTarget?.action === 'quarantine'
            ? 'Quarantine Batch'
            : actionTarget?.action === 'recall'
            ? 'Recall Batch'
            : 'Dispose Expired Batch'
        }
        description={
          actionTarget
            ? `${actionTarget.batch.medicineName} — Batch ${actionTarget.batch.batchNumber} (${actionTarget.batch.quantity} units)`
            : undefined
        }
        onClose={() => setActionTarget(null)}
        size="sm"
      >
        <form onSubmit={handleConfirmAction} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="expiry-action-reason" className="text-xs font-semibold text-[#64748b]">
              Reason (required for audit log)
            </label>
            <textarea
              id="expiry-action-reason"
              rows={3}
              required
              value={actionReason}
              onChange={(e) => setActionReason(e.target.value)}
              placeholder="Explain why this batch is being blocked or disposed..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8faff] text-[#1a1f36] focus:outline-none focus:ring-2 focus:ring-brand-300"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setActionTarget(null)}>
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              variant={actionTarget?.action === 'dispose' ? 'danger' : 'primary'}
              disabled={isSubmitting || !actionReason.trim()}
            >
              {isSubmitting ? 'Saving...' : 'Confirm Action'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
