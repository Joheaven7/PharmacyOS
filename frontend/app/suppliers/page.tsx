'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Building2, Search, Plus, Edit, Trash2, Wallet, RefreshCw, AlertCircle, CheckCircle2, Phone, Mail, MapPin } from 'lucide-react';
import { useAuth } from '@/lib/authContext';
import { formatCurrency } from '@/lib/utils';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { EmptyState } from '@/components/ui/EmptyState';

interface Supplier {
  id: string;
  name: string;
  contactPerson?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  notes?: string | null;
  active: boolean;
}

interface SupplierBalanceSummary {
  supplier: { id: string; name: string };
  totalPurchased: number;
  totalPaid: number;
  outstandingBalance: number;
  purchaseCount: number;
  purchases: Array<{
    id: string;
    invoiceNumber: string;
    purchaseDate: string;
    total: number;
    paidAmount: number;
    status: string;
  }>;
}

export default function SuppliersPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission('purchases.create');

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<Supplier | null>(null);
  const [balanceData, setBalanceData] = useState<SupplierBalanceSummary | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form fields
  const [name, setName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  const fetchSuppliers = useCallback(async (query?: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const url = query?.trim()
        ? `/api/suppliers?search=${encodeURIComponent(query.trim())}`
        : '/api/suppliers';
      const res = await fetch(url);
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to load suppliers.');
      setSuppliers(json.data.suppliers);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load suppliers.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => fetchSuppliers(search), 250);
    return () => clearTimeout(timer);
  }, [search, fetchSuppliers]);

  const openCreateModal = () => {
    setEditing(null);
    setName('');
    setContactPerson('');
    setPhone('');
    setEmail('');
    setAddress('');
    setNotes('');
    setFormOpen(true);
  };

  const openEditModal = (s: Supplier) => {
    setEditing(s);
    setName(s.name || '');
    setContactPerson(s.contactPerson || '');
    setPhone(s.phone || '');
    setEmail(s.email || '');
    setAddress(s.address || '');
    setNotes(s.notes || '');
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFeedback(null);
    try {
      const url = editing ? `/api/suppliers/${editing.id}` : '/api/suppliers';
      const method = editing ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, contactPerson, phone, email, address, notes }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to save supplier.');
      setFeedback({ type: 'success', text: json.message || 'Supplier saved.' });
      setFormOpen(false);
      await fetchSuppliers(search);
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Error saving supplier.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeactivate = async () => {
    if (!deactivateTarget) return;
    setIsSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/suppliers/${deactivateTarget.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to deactivate supplier.');
      setFeedback({ type: 'success', text: json.message || 'Supplier deactivated.' });
      setDeactivateTarget(null);
      await fetchSuppliers(search);
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Error deactivating supplier.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const openBalanceModal = async (supplierId: string) => {
    setFeedback(null);
    try {
      const res = await fetch(`/api/suppliers/${supplierId}/balance`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to load supplier balance.');
      setBalanceData(json.data);
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Error loading supplier balance.' });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Suppliers"
        description="Manage pharmaceutical suppliers, contact details, purchase history, and outstanding balances."
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => fetchSuppliers(search)}>
              <RefreshCw className="w-3.5 h-3.5 mr-1" /> Refresh
            </Button>
            {canManage && (
              <Button variant="primary" size="sm" onClick={openCreateModal}>
                <Plus className="w-3.5 h-3.5 mr-1" /> Add Supplier
              </Button>
            )}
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
          {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Search bar */}
      <div className="relative max-w-md">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search suppliers by name, contact, phone, or email..."
          className="w-full pl-10 pr-4 py-2.5 text-xs rounded-2xl border border-[#e2e8f0] bg-white text-[#1a1f36] focus:outline-none focus:ring-2 focus:ring-brand-300"
        />
      </div>

      {/* Directory Grid */}
      {isLoading ? (
        <Card hoverEffect={false} className="p-6">
          <LoadingSkeleton rows={4} />
        </Card>
      ) : error ? (
        <Card hoverEffect={false} className="p-8 text-center space-y-3">
          <p className="text-sm text-rose-600">{error}</p>
          <Button size="sm" variant="outline" onClick={() => fetchSuppliers(search)}>Retry</Button>
        </Card>
      ) : suppliers.length === 0 ? (
        <Card hoverEffect={false} className="p-8">
          <EmptyState
            title="No suppliers found"
            description={search ? 'Try a different search query.' : 'Add your first pharmaceutical supplier to create purchase orders.'}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {suppliers.map((s) => (
            <Card key={s.id} hoverEffect={false} className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[#1a1f36] truncate">{s.name}</h3>
                      {s.contactPerson && (
                        <p className="text-[11px] text-[#64748b] truncate">{s.contactPerson}</p>
                      )}
                    </div>
                  </div>
                  <Badge variant="success">Active</Badge>
                </div>

                <div className="space-y-1.5 text-xs text-[#64748b]">
                  {s.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-[#94a3b8]" /> <span>{s.phone}</span>
                    </div>
                  )}
                  {s.email && (
                    <div className="flex items-center gap-2 truncate">
                      <Mail className="w-3.5 h-3.5 text-[#94a3b8]" /> <span className="truncate">{s.email}</span>
                    </div>
                  )}
                  {s.address && (
                    <div className="flex items-center gap-2 truncate">
                      <MapPin className="w-3.5 h-3.5 text-[#94a3b8]" /> <span className="truncate">{s.address}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[#e2e8f0] gap-2">
                <Button size="sm" variant="outline" onClick={() => openBalanceModal(s.id)}>
                  <Wallet className="w-3.5 h-3.5 mr-1" /> Balance
                </Button>
                {canManage && (
                  <div className="flex items-center gap-1">
                    <Button size="sm" variant="ghost" onClick={() => openEditModal(s)} aria-label={`Edit ${s.name}`}>
                      <Edit className="w-3.5 h-3.5" />
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setDeactivateTarget(s)} aria-label={`Deactivate ${s.name}`}>
                      <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Supplier Dialog */}
      <Dialog
        open={formOpen}
        title={editing ? 'Edit Supplier' : 'Add Supplier'}
        onClose={() => setFormOpen(false)}
        size="sm"
      >
        <form onSubmit={handleSave} className="space-y-3">
          <div className="space-y-1">
            <label htmlFor="sup-name" className="text-xs font-semibold text-[#64748b]">Supplier Name *</label>
            <input
              id="sup-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8faff] text-[#1a1f36]"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label htmlFor="sup-contact" className="text-xs font-semibold text-[#64748b]">Contact Person</label>
              <input
                id="sup-contact"
                type="text"
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8faff] text-[#1a1f36]"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="sup-phone" className="text-xs font-semibold text-[#64748b]">Phone</label>
              <input
                id="sup-phone"
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8faff] text-[#1a1f36]"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label htmlFor="sup-email" className="text-xs font-semibold text-[#64748b]">Email</label>
            <input
              id="sup-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8faff] text-[#1a1f36]"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="sup-address" className="text-xs font-semibold text-[#64748b]">Address</label>
            <input
              id="sup-address"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8faff] text-[#1a1f36]"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="sup-notes" className="text-xs font-semibold text-[#64748b]">Notes</label>
            <textarea
              id="sup-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#e2e8f0] bg-[#f8faff] text-[#1a1f36]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : editing ? 'Save Changes' : 'Create Supplier'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Supplier Balance Summary Dialog */}
      <Dialog
        open={Boolean(balanceData)}
        title={balanceData ? `${balanceData.supplier.name} — Balance` : 'Supplier Balance'}
        onClose={() => setBalanceData(null)}
        size="lg"
      >
        {balanceData && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl border border-[#e2e8f0] bg-[#f8faff] p-3">
                <p className="text-[#64748b]">Total Purchased</p>
                <p className="mt-1 font-mono text-sm font-bold text-[#1a1f36]">
                  {formatCurrency(balanceData.totalPurchased)}
                </p>
              </div>
              <div className="rounded-xl border border-[#e2e8f0] bg-emerald-50 p-3">
                <p className="text-emerald-700">Total Paid</p>
                <p className="mt-1 font-mono text-sm font-bold text-emerald-700">
                  {formatCurrency(balanceData.totalPaid)}
                </p>
              </div>
              <div className="rounded-xl border border-[#e2e8f0] bg-amber-50 p-3">
                <p className="text-amber-700">Outstanding Balance</p>
                <p className="mt-1 font-mono text-sm font-bold text-amber-700">
                  {formatCurrency(balanceData.outstandingBalance)}
                </p>
              </div>
            </div>

            {balanceData.purchases.length === 0 ? (
              <p className="text-xs text-[#64748b] text-center py-4">No non-cancelled purchase orders recorded yet.</p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[#e2e8f0]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#f8faff] border-b border-[#e2e8f0] text-[#64748b]">
                    <tr>
                      <th className="p-2.5 pl-3">Invoice #</th>
                      <th className="p-2.5">Date</th>
                      <th className="p-2.5">Status</th>
                      <th className="p-2.5 text-right">Total</th>
                      <th className="p-2.5 text-right pr-3">Paid</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e2e8f0]">
                    {balanceData.purchases.map((p) => (
                      <tr key={p.id}>
                        <td className="p-2.5 pl-3 font-mono font-semibold text-brand-600">{p.invoiceNumber}</td>
                        <td className="p-2.5 text-[#64748b]">{new Date(p.purchaseDate).toLocaleDateString()}</td>
                        <td className="p-2.5"><Badge variant="info">{p.status}</Badge></td>
                        <td className="p-2.5 text-right font-mono">{formatCurrency(Number(p.total))}</td>
                        <td className="p-2.5 text-right pr-3 font-mono text-emerald-700">{formatCurrency(Number(p.paidAmount ?? 0))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Dialog>

      {/* Deactivate Confirmation */}
      <ConfirmDialog
        open={Boolean(deactivateTarget)}
        title="Deactivate Supplier"
        description={
          deactivateTarget
            ? `Deactivate '${deactivateTarget.name}'? Historical purchases and batches will be preserved.`
            : ''
        }
        confirmLabel="Deactivate"
        destructive
        onConfirm={handleDeactivate}
        onCancel={() => setDeactivateTarget(null)}
        isConfirming={isSubmitting}
      />
    </div>
  );
}
