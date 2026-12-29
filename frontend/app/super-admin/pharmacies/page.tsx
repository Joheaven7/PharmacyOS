'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  Plus,
  Search,
  RefreshCw,
  Eye,
  Edit,
  PauseCircle,
  PlayCircle,
  Archive,
  RotateCcw,
  Trash2,
  FlaskConical,
  ShieldAlert,
  CheckCircle2,
  AlertCircle,
  CheckCircle,
} from 'lucide-react';
import { useAuth } from '@/lib/authContext';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Pagination } from '@/components/ui/Pagination';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { EmptyState } from '@/components/ui/EmptyState';

type OrgStatus = 'ACTIVE' | 'SUSPENDED' | 'INACTIVE' | 'ARCHIVED';

interface PharmacyItem {
  id: string;
  name: string;
  legalName: string | null;
  licenseNumber: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  currency: string;
  timezone: string;
  status: OrgStatus;
  approvalStatus?: 'PENDING' | 'NEEDS_INFORMATION' | 'APPROVED' | 'REJECTED';
  isDemo: boolean;
  createdAt: string;
  ownerName: string | null;
  ownerEmail: string | null;
  counts: { users: number; medicines: number; sales: number; purchases: number };
}

interface PharmacyStats {
  total: number;
  active: number;
  suspended: number;
  inactive: number;
  archived: number;
  demo: number;
  pendingRequests?: number;
}

const inputCls =
  'w-full px-3 py-2 text-xs rounded-xl border border-[#dce3e0] bg-[#f8faf9] text-[#0f172a] focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-600';

export default function SuperAdminPharmaciesPage() {
  const { user } = useAuth();
  const isSuperAdmin = user?.platformRole === 'PLATFORM_SUPER_ADMIN';
  const hasAccess = isSuperAdmin || user?.platformRole === 'PLATFORM_SUPPORT';

  const [pharmacies, setPharmacies] = useState<PharmacyItem[]>([]);
  const [stats, setStats] = useState<PharmacyStats>({ total: 0, active: 0, suspended: 0, inactive: 0, archived: 0, demo: 0 });
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const limit = 10;

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [demoFilter, setDemoFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Dialog states
  const [registerOpen, setRegisterOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<PharmacyItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PharmacyItem | null>(null);
  const [deleteConfirmName, setDeleteConfirmName] = useState('');

  // Register form
  const [regName, setRegName] = useState('');
  const [regLicense, setRegLicense] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regCity, setRegCity] = useState('Addis Ababa');
  const [regStatus, setRegStatus] = useState<OrgStatus>('ACTIVE');
  const [regIsDemo, setRegIsDemo] = useState(false);
  const [regOwnerName, setRegOwnerName] = useState('');
  const [regOwnerEmail, setRegOwnerEmail] = useState('');
  const [regOwnerPhone, setRegOwnerPhone] = useState('');
  const [regOwnerUsername, setRegOwnerUsername] = useState('');
  const [regOwnerPassword, setRegOwnerPassword] = useState('');

  // Edit form
  const [editName, setEditName] = useState('');
  const [editLicense, setEditLicense] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editIsDemo, setEditIsDemo] = useState(false);

  const fetchPharmacies = useCallback(async () => {
    if (!hasAccess) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter) qs.set('status', statusFilter);
      if (demoFilter) qs.set('isDemo', demoFilter);
      if (startDate) qs.set('startDate', startDate);
      if (endDate) qs.set('endDate', endDate);

      const res = await fetch(`/api/platform/pharmacies?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to load pharmacies.');

      setPharmacies(json.data.pharmacies || []);
      setStats(json.data.stats || { total: 0, active: 0, suspended: 0, inactive: 0, archived: 0, demo: 0 });
      setTotalPages(json.data.pagination?.totalPages || 1);
      setTotalItems(json.data.pagination?.total || 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch pharmacies.');
    } finally {
      setIsLoading(false);
    }
  }, [hasAccess, page, search, statusFilter, demoFilter, startDate, endDate]);

  useEffect(() => {
    const t = setTimeout(fetchPharmacies, 200);
    return () => clearTimeout(t);
  }, [fetchPharmacies]);

  const statusBadgeVariant = (status: string): 'success' | 'warning' | 'danger' | 'outline' => {
    if (status === 'ACTIVE') return 'success';
    if (status === 'SUSPENDED') return 'danger';
    if (status === 'ARCHIVED') return 'outline';
    return 'warning';
  };

  const handleStatusChange = async (p: PharmacyItem, nextStatus: OrgStatus) => {
    setIsSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/platform/pharmacies/${p.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to update status.');
      setFeedback({ type: 'success', text: json.message });
      await fetchPharmacies();
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Status update failed.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/platform/pharmacies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: regName,
          licenseNumber: regLicense,
          phone: regPhone,
          email: regEmail || regOwnerEmail,
          address: regAddress,
          city: regCity,
          status: regStatus,
          isDemo: regIsDemo,
          ownerFullName: regOwnerName,
          ownerEmail: regOwnerEmail,
          ownerPhone: regOwnerPhone,
          ownerUsername: regOwnerUsername,
          ownerPassword: regOwnerPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to register pharmacy.');
      setFeedback({ type: 'success', text: json.message });
      setRegisterOpen(false);
      setRegName(''); setRegLicense(''); setRegPhone(''); setRegEmail(''); setRegAddress('');
      setRegOwnerName(''); setRegOwnerEmail(''); setRegOwnerPhone(''); setRegOwnerUsername(''); setRegOwnerPassword('');
      setRegStatus('ACTIVE'); setRegIsDemo(false);
      setPage(1);
      await fetchPharmacies();
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Registration failed.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const openEdit = (p: PharmacyItem) => {
    setEditTarget(p);
    setEditName(p.name || '');
    setEditLicense(p.licenseNumber || '');
    setEditPhone(p.phone || '');
    setEditEmail(p.email || '');
    setEditAddress(p.address || '');
    setEditCity(p.city || '');
    setEditIsDemo(Boolean(p.isDemo));
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setIsSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/platform/pharmacies/${editTarget.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editName,
          licenseNumber: editLicense,
          phone: editPhone,
          email: editEmail,
          address: editAddress,
          city: editCity,
          isDemo: editIsDemo,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to update pharmacy.');
      setFeedback({ type: 'success', text: json.message });
      setEditTarget(null);
      await fetchPharmacies();
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Update failed.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteTarget) return;
    setIsSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/platform/pharmacies/${deleteTarget.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmName: deleteConfirmName }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to delete pharmacy.');
      setFeedback({ type: 'success', text: json.message });
      setDeleteTarget(null);
      await fetchPharmacies();
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Delete failed.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!hasAccess) {
    return (
      <Card hoverEffect={false} className="p-10 text-center space-y-3">
        <ShieldAlert className="w-10 h-10 text-rose-500 mx-auto" />
        <h2 className="text-lg font-bold text-[#0f172a]">Platform Administrator Access Required</h2>
        <p className="text-sm text-[#64748b]">Only global platform administrators can manage pharmacies.</p>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Super Admin · Global Tenants"
        title="Pharmacy Management"
        description="Register, inspect, update, suspend, archive, and manage real and demo pharmacies across PharmacyOS."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={fetchPharmacies}>
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </Button>
            <Link href="/super-admin/pharmacies/requests">
              <Button variant="outline" size="sm">
                Registration Requests
                {(stats.pendingRequests ?? 0) > 0 && (
                  <span className="ml-1.5 inline-flex items-center justify-center rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {stats.pendingRequests}
                  </span>
                )}
              </Button>
            </Link>
            {isSuperAdmin && (
              <Button variant="primary" size="sm" onClick={() => setRegisterOpen(true)}>
                <Plus className="w-3.5 h-3.5" /> Create Pharmacy
              </Button>
            )}
          </div>
        }
      />

      {feedback && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-medium ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Statistics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card hoverEffect={false} className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[#64748b]">Total Pharmacies</p>
            <p className="mt-1 text-2xl font-extrabold text-[#0f172a]">{stats.total}</p>
          </div>
          <Building2 className="w-7 h-7 text-teal-600/80" />
        </Card>
        <Card hoverEffect={false} className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[#64748b]">Active</p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-600">{stats.active}</p>
          </div>
          <CheckCircle className="w-7 h-7 text-emerald-500/80" />
        </Card>
        <Card hoverEffect={false} className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[#64748b]">Suspended</p>
            <p className="mt-1 text-2xl font-extrabold text-rose-600">{stats.suspended}</p>
          </div>
          <PauseCircle className="w-7 h-7 text-rose-500/80" />
        </Card>
        <Card hoverEffect={false} className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[#64748b]">Demo Environments</p>
            <p className="mt-1 text-2xl font-extrabold text-amber-600">{stats.demo}</p>
          </div>
          <FlaskConical className="w-7 h-7 text-amber-500/80" />
        </Card>
      </div>

      {/* Search & Filters */}
      <Card hoverEffect={false} className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search name, owner, email, phone, city..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-[#dce3e0] bg-[#f8faf9]"
            />
          </div>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            className={inputCls}
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="INACTIVE">Inactive</option>
            <option value="ARCHIVED">Archived</option>
          </select>
          <select
            aria-label="Filter by pharmacy type"
            value={demoFilter}
            onChange={(e) => { setDemoFilter(e.target.value); setPage(1); }}
            className={inputCls}
          >
            <option value="">All Types</option>
            <option value="false">Real Pharmacies</option>
            <option value="true">Demo Only</option>
          </select>
          <input
            type="date"
            aria-label="Registration start date"
            value={startDate}
            onChange={(e) => { setStartDate(e.target.value); setPage(1); }}
            className={inputCls}
          />
          <input
            type="date"
            aria-label="Registration end date"
            value={endDate}
            onChange={(e) => { setEndDate(e.target.value); setPage(1); }}
            className={inputCls}
          />
        </div>
      </Card>

      {/* Pharmacies Table */}
      <Card hoverEffect={false} className="p-0 overflow-hidden">
        {isLoading ? (
          <div className="p-6"><LoadingSkeleton rows={6} /></div>
        ) : error ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-rose-600">{error}</p>
            <Button size="sm" variant="outline" onClick={fetchPharmacies}>Retry</Button>
          </div>
        ) : pharmacies.length === 0 ? (
          <div className="p-8">
            <EmptyState title="No pharmacies found" description="Adjust your search or filters, or register a new pharmacy." />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#f4f7f6] border-b border-[#e5ebe8] text-[#64748b] uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="p-3.5 pl-5">Pharmacy</th>
                    <th className="p-3.5">Owner</th>
                    <th className="p-3.5">Location</th>
                    <th className="p-3.5">Type</th>
                    <th className="p-3.5">Approval</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5">Usage</th>
                    <th className="p-3.5">Registered</th>
                    <th className="p-3.5 text-right pr-5">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#edf1ef]">
                  {pharmacies.map((p) => (
                    <tr key={p.id} className="hover:bg-[#f6faf8]">
                      <td className="p-3.5 pl-5">
                        <Link href={`/super-admin/pharmacies/${p.id}`} className="font-bold text-[#0f172a] hover:text-teal-700">
                          {p.name}
                        </Link>
                        <p className="text-[11px] text-[#64748b]">{p.email || p.phone || '—'}</p>
                      </td>
                      <td className="p-3.5">
                        <p className="font-medium text-[#1e293b]">{p.ownerName || '—'}</p>
                        <p className="text-[11px] text-[#64748b]">{p.ownerEmail || ''}</p>
                      </td>
                      <td className="p-3.5 text-[#64748b]">{p.city || p.country || '—'}</td>
                      <td className="p-3.5">
                        <Badge variant={p.isDemo ? 'warning' : 'info'}>{p.isDemo ? 'DEMO' : 'REAL'}</Badge>
                      </td>
                      <td className="p-3.5">
                        <Badge
                          variant={
                            (p.approvalStatus || 'APPROVED') === 'APPROVED'
                              ? 'success'
                              : p.approvalStatus === 'REJECTED'
                              ? 'danger'
                              : 'warning'
                          }
                        >
                          {p.approvalStatus || 'APPROVED'}
                        </Badge>
                      </td>
                      <td className="p-3.5">
                        <Badge variant={statusBadgeVariant(p.status)}>{p.status}</Badge>
                      </td>
                      <td className="p-3.5 text-[#64748b] font-mono">
                        {p.counts.users}u · {p.counts.medicines}m · {p.counts.sales}s
                      </td>
                      <td className="p-3.5 text-[#64748b]">
                        {new Date(p.createdAt).toLocaleDateString()}
                      </td>
                      <td className="p-3.5 text-right pr-5">
                        <div className="flex items-center justify-end gap-1">
                          <Link href={`/super-admin/pharmacies/${p.id}`}>
                            <Button size="sm" variant="ghost" aria-label={`View ${p.name}`}>
                              <Eye className="w-3.5 h-3.5" />
                            </Button>
                          </Link>
                          {isSuperAdmin && (
                            <>
                              <Button size="sm" variant="ghost" aria-label={`Edit ${p.name}`} onClick={() => openEdit(p)}>
                                <Edit className="w-3.5 h-3.5" />
                              </Button>
                              {p.status === 'ACTIVE' ? (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Suspend ${p.name}`}
                                  disabled={isSubmitting}
                                  onClick={() => handleStatusChange(p, 'SUSPENDED')}
                                >
                                  <PauseCircle className="w-3.5 h-3.5 text-amber-600" />
                                </Button>
                              ) : p.status === 'ARCHIVED' ? (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Restore ${p.name}`}
                                  disabled={isSubmitting}
                                  onClick={() => handleStatusChange(p, 'ACTIVE')}
                                >
                                  <RotateCcw className="w-3.5 h-3.5 text-emerald-600" />
                                </Button>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Activate ${p.name}`}
                                  disabled={isSubmitting}
                                  onClick={() => handleStatusChange(p, 'ACTIVE')}
                                >
                                  <PlayCircle className="w-3.5 h-3.5 text-emerald-600" />
                                </Button>
                              )}
                              {p.status !== 'ARCHIVED' && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  aria-label={`Archive ${p.name}`}
                                  disabled={isSubmitting}
                                  onClick={() => handleStatusChange(p, 'ARCHIVED')}
                                >
                                  <Archive className="w-3.5 h-3.5 text-[#64748b]" />
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="ghost"
                                aria-label={`Delete ${p.name}`}
                                onClick={() => { setDeleteTarget(p); setDeleteConfirmName(''); }}
                              >
                                <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="border-t border-[#e5ebe8] p-3">
              <Pagination
                page={page}
                totalPages={totalPages}
                total={totalItems}
                limit={limit}
                onPageChange={setPage}
              />
            </div>
          </>
        )}
      </Card>

      {/* Register Pharmacy Dialog */}
      <Dialog
        open={registerOpen}
        title="Register New Pharmacy"
        description="Creates the pharmacy tenant, all 6 default roles, 20 permissions, and its initial OWNER account."
        onClose={() => setRegisterOpen(false)}
        size="lg"
      >
        <form onSubmit={handleRegister} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#334155]">Pharmacy Name *</label>
              <input className={inputCls} required value={regName} onChange={(e) => setRegName(e.target.value)} placeholder="e.g. Abyssinia Care Pharmacy" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#334155]">License / Reg Number</label>
              <input className={inputCls} value={regLicense} onChange={(e) => setRegLicense(e.target.value)} placeholder="EFDA-2026-0042" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#334155]">Pharmacy Email</label>
              <input className={inputCls} type="email" value={regEmail} onChange={(e) => setRegEmail(e.target.value)} placeholder="info@pharmacy.et" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#334155]">Phone Number</label>
              <input className={inputCls} value={regPhone} onChange={(e) => setRegPhone(e.target.value)} placeholder="+251911..." />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#334155]">Address</label>
              <input className={inputCls} value={regAddress} onChange={(e) => setRegAddress(e.target.value)} placeholder="Bole Sub-City" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#334155]">City</label>
              <input className={inputCls} value={regCity} onChange={(e) => setRegCity(e.target.value)} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#334155]">Account Status</label>
              <select className={inputCls} value={regStatus} onChange={(e) => setRegStatus(e.target.value as OrgStatus)}>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
                <option value="SUSPENDED">Suspended</option>
              </select>
            </div>
            <div className="flex items-center gap-2 pt-5">
              <input id="reg-is-demo" type="checkbox" checked={regIsDemo} onChange={(e) => setRegIsDemo(e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
              <label htmlFor="reg-is-demo" className="text-xs font-semibold text-[#334155]">Mark as Demo Pharmacy</label>
            </div>
          </div>

          <div className="border-t border-[#e5ebe8] pt-3 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#64748b]">Initial Owner Account</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#334155]">Owner Full Name *</label>
                <input className={inputCls} required value={regOwnerName} onChange={(e) => setRegOwnerName(e.target.value)} />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#334155]">Owner Email *</label>
                <input className={inputCls} type="email" required value={regOwnerEmail} onChange={(e) => setRegOwnerEmail(e.target.value)} />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#334155]">Owner Phone</label>
                <input className={inputCls} value={regOwnerPhone} onChange={(e) => setRegOwnerPhone(e.target.value)} placeholder="+251911..." />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#334155]">Owner Username *</label>
                <input className={inputCls} required minLength={3} value={regOwnerUsername} onChange={(e) => setRegOwnerUsername(e.target.value)} />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#334155]">Temporary Password *</label>
                <input className={inputCls} type="password" required minLength={8} value={regOwnerPassword} onChange={(e) => setRegOwnerPassword(e.target.value)} placeholder="Upper, lower & digit" />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setRegisterOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>
              {isSubmitting ? 'Registering...' : 'Register Pharmacy'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Edit Pharmacy Dialog */}
      <Dialog
        open={Boolean(editTarget)}
        title="Edit Pharmacy Information"
        onClose={() => setEditTarget(null)}
        size="md"
      >
        <form onSubmit={handleEdit} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#334155]">Pharmacy Name *</label>
              <input className={inputCls} required value={editName} onChange={(e) => setEditName(e.target.value)} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#334155]">License Number</label>
              <input className={inputCls} value={editLicense} onChange={(e) => setEditLicense(e.target.value)} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#334155]">Email</label>
              <input className={inputCls} type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#334155]">Phone</label>
              <input className={inputCls} value={editPhone} onChange={(e) => setEditPhone(e.target.value)} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#334155]">Address</label>
              <input className={inputCls} value={editAddress} onChange={(e) => setEditAddress(e.target.value)} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#334155]">City</label>
              <input className={inputCls} value={editCity} onChange={(e) => setEditCity(e.target.value)} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-[#334155] pt-1">
            <input type="checkbox" checked={editIsDemo} onChange={(e) => setEditIsDemo(e.target.checked)} className="h-4 w-4" />
            Demo Pharmacy Classification
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setEditTarget(null)}>Cancel</Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Delete Safeguard Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        title="Delete Pharmacy"
        description={
          deleteTarget
            ? `Real pharmacies with sales or purchases cannot be deleted (archive instead). Type '${deleteTarget.name}' exactly to confirm.`
            : ''
        }
        onClose={() => setDeleteTarget(null)}
        size="sm"
      >
        <form onSubmit={handleDelete} className="space-y-4">
          <input
            className={inputCls}
            required
            value={deleteConfirmName}
            onChange={(e) => setDeleteConfirmName(e.target.value)}
            placeholder={deleteTarget?.name}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button type="submit" variant="danger" size="sm" disabled={isSubmitting}>
              {isSubmitting ? 'Deleting...' : 'Delete Pharmacy'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
