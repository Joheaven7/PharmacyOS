'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Building2,
  PauseCircle,
  PlayCircle,
  Archive,
  RotateCcw,
  Users,
  ShieldAlert,
  CheckCircle2,
  AlertCircle,
  Activity,
} from 'lucide-react';
import { useAuth } from '@/lib/authContext';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';

interface PharmacyDetail {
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
  status: string;
  isDemo: boolean;
  createdAt: string;
  counts: { users: number; medicines: number; batches: number; sales: number; purchases: number };
}

interface PharmacyUser {
  id: string;
  fullName: string;
  email: string;
  username: string;
  status: string;
  roles: string[];
  lastLoginAt: string | null;
}

interface AuditEntry {
  id: string;
  action: string;
  entity: string;
  createdAt: string;
  user?: { fullName: string; email: string } | null;
}

export default function PharmacyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const isSuperAdmin = user?.platformRole === 'PLATFORM_SUPER_ADMIN';
  const hasAccess = isSuperAdmin || user?.platformRole === 'PLATFORM_SUPPORT';

  const [pharmacy, setPharmacy] = useState<PharmacyDetail | null>(null);
  const [users, setUsers] = useState<PharmacyUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [tab, setTab] = useState<'users' | 'audit'>('users');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [resetDemoOpen, setResetDemoOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!hasAccess || !id) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/platform/pharmacies/${id}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to load pharmacy details.');
      setPharmacy(json.data.pharmacy);
      setUsers(json.data.users || []);
      setAuditLogs(json.data.auditLogs || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load pharmacy.');
    } finally {
      setIsLoading(false);
    }
  }, [hasAccess, id]);

  useEffect(() => { loadDetail(); }, [loadDetail]);

  const setStatus = async (status: string) => {
    if (!pharmacy) return;
    setIsSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/platform/pharmacies/${pharmacy.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Status update failed.');
      setFeedback({ type: 'success', text: json.message });
      await loadDetail();
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Status update failed.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetDemo = async () => {
    if (!pharmacy) return;
    setIsSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/platform/demos/${pharmacy.id}/reset`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Reset failed.');
      setFeedback({ type: 'success', text: json.message });
      setResetDemoOpen(false);
      await loadDetail();
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Reset failed.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!hasAccess) {
    return (
      <Card hoverEffect={false} className="p-10 text-center space-y-2">
        <ShieldAlert className="w-10 h-10 text-rose-500 mx-auto" />
        <p className="text-sm font-bold text-[#0f172a]">Platform Administrator Access Required</p>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 text-xs">
        <Link href="/super-admin/pharmacies" className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Pharmacy Management
        </Link>
      </div>

      {isLoading ? (
        <Card hoverEffect={false} className="p-6"><LoadingSkeleton rows={6} /></Card>
      ) : error || !pharmacy ? (
        <Card hoverEffect={false} className="p-8 text-center space-y-3">
          <p className="text-sm text-rose-600">{error || 'Pharmacy not found.'}</p>
          <Button size="sm" variant="outline" onClick={loadDetail}>Retry</Button>
        </Card>
      ) : (
        <>
          <PageHeader
            eyebrow={pharmacy.isDemo ? 'Demo Tenant Environment' : 'Registered Pharmacy'}
            title={pharmacy.name}
            description={`${pharmacy.city || ''}${pharmacy.country ? `, ${pharmacy.country}` : ''} · ${pharmacy.currency} · License: ${pharmacy.licenseNumber || 'N/A'}`}
            actions={
              isSuperAdmin ? (
                <div className="flex flex-wrap gap-2">
                  {pharmacy.status === 'ACTIVE' ? (
                    <Button size="sm" variant="outline" disabled={isSubmitting} onClick={() => setStatus('SUSPENDED')}>
                      <PauseCircle className="w-3.5 h-3.5" /> Suspend
                    </Button>
                  ) : (
                    <Button size="sm" variant="secondary" disabled={isSubmitting} onClick={() => setStatus('ACTIVE')}>
                      <PlayCircle className="w-3.5 h-3.5" /> {pharmacy.status === 'ARCHIVED' ? 'Restore' : 'Activate'}
                    </Button>
                  )}
                  {pharmacy.status !== 'ARCHIVED' && (
                    <Button size="sm" variant="outline" disabled={isSubmitting} onClick={() => setStatus('ARCHIVED')}>
                      <Archive className="w-3.5 h-3.5" /> Archive
                    </Button>
                  )}
                  {pharmacy.isDemo && (
                    <Button size="sm" variant="danger" disabled={isSubmitting} onClick={() => setResetDemoOpen(true)}>
                      <RotateCcw className="w-3.5 h-3.5" /> Reset Demo Data
                    </Button>
                  )}
                </div>
              ) : undefined
            }
          />

          {feedback && (
            <div className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-medium ${feedback.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-rose-50 border-rose-200 text-rose-700'}`}>
              {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Profile & Counts */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card hoverEffect={false} className="p-5 lg:col-span-2 space-y-2 text-xs">
              <div className="flex items-center gap-2 mb-2">
                <Building2 className="w-4 h-4 text-teal-600" />
                <h3 className="text-sm font-bold text-[#0f172a]">Pharmacy Profile</h3>
                <Badge variant={pharmacy.isDemo ? 'warning' : 'info'}>{pharmacy.isDemo ? 'DEMO' : 'REAL'}</Badge>
                <Badge variant={pharmacy.status === 'ACTIVE' ? 'success' : 'danger'}>{pharmacy.status}</Badge>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[#475569]">
                <p><span className="font-semibold text-[#0f172a]">Email:</span> {pharmacy.email || '—'}</p>
                <p><span className="font-semibold text-[#0f172a]">Phone:</span> {pharmacy.phone || '—'}</p>
                <p><span className="font-semibold text-[#0f172a]">Address:</span> {pharmacy.address || '—'}</p>
                <p><span className="font-semibold text-[#0f172a]">License #:</span> {pharmacy.licenseNumber || '—'}</p>
                <p><span className="font-semibold text-[#0f172a]">Registered:</span> {new Date(pharmacy.createdAt).toLocaleString()}</p>
                <p><span className="font-semibold text-[#0f172a]">Timezone:</span> {pharmacy.timezone}</p>
              </div>
            </Card>

            <Card hoverEffect={false} className="p-5 grid grid-cols-2 gap-3 text-center text-xs">
              <div className="rounded-xl bg-[#f4f7f6] p-3"><p className="text-xl font-extrabold text-[#0f172a]">{pharmacy.counts.users}</p><p className="text-[#64748b]">Users</p></div>
              <div className="rounded-xl bg-[#f4f7f6] p-3"><p className="text-xl font-extrabold text-[#0f172a]">{pharmacy.counts.medicines}</p><p className="text-[#64748b]">Medicines</p></div>
              <div className="rounded-xl bg-[#f4f7f6] p-3"><p className="text-xl font-extrabold text-[#0f172a]">{pharmacy.counts.sales}</p><p className="text-[#64748b]">Sales</p></div>
              <div className="rounded-xl bg-[#f4f7f6] p-3"><p className="text-xl font-extrabold text-[#0f172a]">{pharmacy.counts.purchases}</p><p className="text-[#64748b]">Purchases</p></div>
            </Card>
          </div>

          {/* Tabs */}
          <div className="flex gap-2 border-b border-[#e5ebe8] pb-2">
            <button type="button" onClick={() => setTab('users')} className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl ${tab === 'users' ? 'bg-forest-800 text-white' : 'text-[#64748b] hover:bg-white'}`}>
              <Users className="w-3.5 h-3.5" /> Users ({users.length})
            </button>
            <button type="button" onClick={() => setTab('audit')} className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl ${tab === 'audit' ? 'bg-forest-800 text-white' : 'text-[#64748b] hover:bg-white'}`}>
              <Activity className="w-3.5 h-3.5" /> Activity &amp; Audit ({auditLogs.length})
            </button>
          </div>

          <Card hoverEffect={false} className="p-0 overflow-hidden">
            {tab === 'users' ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#f4f7f6] border-b border-[#e5ebe8] text-[#64748b] uppercase text-[10px]">
                    <tr>
                      <th className="p-3.5 pl-5">User</th>
                      <th className="p-3.5">Username</th>
                      <th className="p-3.5">Roles</th>
                      <th className="p-3.5">Status</th>
                      <th className="p-3.5 pr-5">Last Login</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#edf1ef]">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="p-3.5 pl-5"><p className="font-bold text-[#0f172a]">{u.fullName}</p><p className="text-[11px] text-[#64748b]">{u.email}</p></td>
                        <td className="p-3.5 font-mono">{u.username}</td>
                        <td className="p-3.5">{u.roles.map((r) => <Badge key={r} variant="info" className="mr-1">{r}</Badge>)}</td>
                        <td className="p-3.5"><Badge variant={u.status === 'ACTIVE' ? 'success' : 'danger'}>{u.status}</Badge></td>
                        <td className="p-3.5 pr-5 text-[#64748b]">{u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : 'Never'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#f4f7f6] border-b border-[#e5ebe8] text-[#64748b] uppercase text-[10px]">
                    <tr>
                      <th className="p-3.5 pl-5">Time</th>
                      <th className="p-3.5">Action</th>
                      <th className="p-3.5">Entity</th>
                      <th className="p-3.5 pr-5">Actor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#edf1ef]">
                    {auditLogs.map((l) => (
                      <tr key={l.id}>
                        <td className="p-3.5 pl-5 text-[#64748b]">{new Date(l.createdAt).toLocaleString()}</td>
                        <td className="p-3.5 font-mono font-semibold text-forest-800">{l.action}</td>
                        <td className="p-3.5">{l.entity}</td>
                        <td className="p-3.5 pr-5 text-[#64748b]">{l.user?.email || 'System'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <ConfirmDialog
            open={resetDemoOpen}
            title="Reset Demo Environment"
            description={`Clear and re-seed demo data for '${pharmacy.name}' only? Real pharmacies will not be affected.`}
            confirmLabel="Reset Demo Data"
            destructive
            isConfirming={isSubmitting}
            onCancel={() => setResetDemoOpen(false)}
            onConfirm={resetDemo}
          />
        </>
      )}
    </div>
  );
}
