'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Crown,
  Building2,
  Users,
  ShieldAlert,
  Database,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  PauseCircle,
  PlayCircle,
  Trash2,
  RotateCcw,
  KeyRound,
  LogOut,
  FlaskConical,
} from 'lucide-react';
import { useAuth } from '@/lib/authContext';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { EmptyState } from '@/components/ui/EmptyState';

type PlatformTab = 'overview' | 'pharmacies' | 'users' | 'demos' | 'audit';

interface PlatformOverview {
  pharmacies: {
    total: number;
    active: number;
    suspended: number;
    inactive: number;
    archived: number;
    demo: number;
  };
  users: {
    total: number;
    platformAdmins: number;
  };
  recentRegistrations: Array<{
    id: string;
    name: string;
    city: string | null;
    status: string;
    isDemo: boolean;
    createdAt: string;
  }>;
  recentAuditLogs: Array<{
    id: string;
    action: string;
    entity: string;
    createdAt: string;
    user?: { fullName: string; email: string } | null;
    organization?: { name: string } | null;
  }>;
}

interface PharmacyRow {
  id: string;
  name: string;
  email: string | null;
  city: string | null;
  currency: string;
  status: string;
  isDemo: boolean;
  createdAt: string;
  counts: { users: number; medicines: number; sales: number };
}

interface GlobalUserRow {
  id: string;
  email: string;
  username: string;
  fullName: string;
  status: string;
  platformRole: string;
  organizationName: string;
  isDemoOrg: boolean;
  lastLoginAt: string | null;
}

export default function PlatformAdminPage() {
  const { user } = useAuth();
  const isSuperAdmin = user?.platformRole === 'PLATFORM_SUPER_ADMIN';
  const hasAccess = isSuperAdmin || user?.platformRole === 'PLATFORM_SUPPORT';

  const [activeTab, setActiveTab] = useState<PlatformTab>('overview');
  const [overview, setOverview] = useState<PlatformOverview | null>(null);
  const [pharmacies, setPharmacies] = useState<PharmacyRow[]>([]);
  const [users, setUsers] = useState<GlobalUserRow[]>([]);
  const [demos, setDemos] = useState<PharmacyRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<PlatformOverview['recentAuditLogs']>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Confirm / action dialogs
  const [resetDemoTarget, setResetDemoTarget] = useState<PharmacyRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PharmacyRow | null>(null);
  const [deleteConfirmName, setDeleteConfirmName] = useState('');
  const [resetPwdTarget, setResetPwdTarget] = useState<GlobalUserRow | null>(null);
  const [newPassword, setNewPassword] = useState('');

  const loadAll = useCallback(async () => {
    if (!hasAccess) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const [ovRes, phRes, usRes, dmRes, auRes] = await Promise.all([
        fetch('/api/platform/overview'),
        fetch('/api/platform/pharmacies'),
        fetch('/api/platform/users'),
        fetch('/api/platform/demos'),
        fetch('/api/platform/audit-logs?limit=50'),
      ]);

      if (!ovRes.ok) {
        const j = await ovRes.json().catch(() => ({}));
        throw new Error(j.message || 'Unable to load platform overview.');
      }

      const [ov, ph, us, dm, au] = await Promise.all([
        ovRes.json(),
        phRes.json(),
        usRes.json(),
        dmRes.json(),
        auRes.json(),
      ]);

      setOverview(ov.data);
      setPharmacies(ph.data?.pharmacies || []);
      setUsers(us.data?.users || []);
      setDemos(dm.data?.demos || []);
      setAuditLogs(au.data?.logs || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load platform console.');
    } finally {
      setIsLoading(false);
    }
  }, [hasAccess]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const mutate = async (url: string, method: string, body?: Record<string, unknown>) => {
    setIsSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Operation failed.');
      setFeedback({ type: 'success', text: json.message || 'Completed successfully.' });
      await loadAll();
      return true;
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Operation failed.' });
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!hasAccess) {
    return (
      <Card hoverEffect={false} className="p-10 text-center space-y-3">
        <ShieldAlert className="w-10 h-10 text-rose-500 mx-auto" />
        <h2 className="text-lg font-bold text-[#0f172a]">Platform Administrator Access Required</h2>
        <p className="text-sm text-[#64748b]">
          Pharmacy-level roles (including Owner) cannot access global platform administration.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Global Platform Control"
        title="Platform Super Admin"
        description="Manage registered pharmacies, global users, platform administrators, demo environments, and audit logs."
        actions={
          <div className="flex items-center gap-2">
            <Badge variant={isSuperAdmin ? 'success' : 'info'}>
              <Crown className="w-3 h-3" />
              {isSuperAdmin ? 'SUPER ADMIN' : 'SUPPORT (READ-ONLY)'}
            </Badge>
            <Button variant="outline" size="sm" onClick={loadAll}>
              <RefreshCw className="w-3.5 h-3.5 mr-1" /> Refresh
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
          {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#e5ebe8] pb-2">
        {[
          { key: 'overview', label: 'Overview' },
          { key: 'pharmacies', label: `Pharmacies (${pharmacies.length})` },
          { key: 'users', label: `Global Users (${users.length})` },
          { key: 'demos', label: `Demo Environments (${demos.length})` },
          { key: 'audit', label: 'Audit Logs' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key as PlatformTab)}
            className={`px-4 py-2 text-xs font-semibold rounded-xl transition-colors ${
              activeTab === tab.key
                ? 'bg-forest-800 text-white'
                : 'text-[#64748b] hover:bg-white hover:text-forest-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <Card hoverEffect={false} className="p-6"><LoadingSkeleton rows={6} /></Card>
      ) : error ? (
        <Card hoverEffect={false} className="p-8 text-center space-y-3">
          <p className="text-sm text-rose-600">{error}</p>
          <Button size="sm" variant="outline" onClick={loadAll}>Retry</Button>
        </Card>
      ) : activeTab === 'overview' && overview ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card hoverEffect={false} className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-[#64748b]">Total Pharmacies</p>
                  <p className="mt-1 text-2xl font-extrabold text-[#0f172a]">{overview.pharmacies.total}</p>
                  <p className="text-[11px] text-[#64748b] mt-0.5">
                    {overview.pharmacies.active} active · {overview.pharmacies.suspended} suspended
                  </p>
                </div>
                <Building2 className="w-8 h-8 text-teal-600/80" />
              </div>
            </Card>

            <Card hoverEffect={false} className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-[#64748b]">Demo Pharmacies</p>
                  <p className="mt-1 text-2xl font-extrabold text-amber-600">{overview.pharmacies.demo}</p>
                  <p className="text-[11px] text-[#64748b] mt-0.5">Isolated via isDemo flag</p>
                </div>
                <FlaskConical className="w-8 h-8 text-amber-500/80" />
              </div>
            </Card>

            <Card hoverEffect={false} className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-[#64748b]">Total Platform Users</p>
                  <p className="mt-1 text-2xl font-extrabold text-[#0f172a]">{overview.users.total}</p>
                  <p className="text-[11px] text-[#64748b] mt-0.5">Across all tenants</p>
                </div>
                <Users className="w-8 h-8 text-emerald-600/80" />
              </div>
            </Card>

            <Card hoverEffect={false} className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-[#64748b]">Platform Admins</p>
                  <p className="mt-1 text-2xl font-extrabold text-forest-800">{overview.users.platformAdmins}</p>
                  <p className="text-[11px] text-[#64748b] mt-0.5">Global authority accounts</p>
                </div>
                <Crown className="w-8 h-8 text-forest-700/80" />
              </div>
            </Card>
          </div>

          <Card hoverEffect={false} className="p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#0f172a]">Recent Pharmacy Registrations</h3>
            <div className="divide-y divide-[#edf1ef]">
              {overview.recentRegistrations.map((p) => (
                <div key={p.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#0f172a]">{p.name}</span>
                    {p.isDemo && <Badge variant="warning">DEMO</Badge>}
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant={p.status === 'ACTIVE' ? 'success' : 'danger'}>{p.status}</Badge>
                    <span className="text-[#64748b]">{new Date(p.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      ) : activeTab === 'pharmacies' ? (
        <Card hoverEffect={false} className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f4f7f6] border-b border-[#e5ebe8] text-[#64748b] uppercase text-[10px]">
                <tr>
                  <th className="p-3.5 pl-5">Pharmacy</th>
                  <th className="p-3.5">Type</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Users</th>
                  <th className="p-3.5">Medicines</th>
                  <th className="p-3.5">Sales</th>
                  {isSuperAdmin && <th className="p-3.5 text-right pr-5">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf1ef]">
                {pharmacies.map((p) => (
                  <tr key={p.id} className="hover:bg-[#f6faf8]">
                    <td className="p-3.5 pl-5">
                      <p className="font-bold text-[#0f172a]">{p.name}</p>
                      <p className="text-[11px] text-[#64748b]">{p.email || p.city || '—'}</p>
                    </td>
                    <td className="p-3.5">
                      <Badge variant={p.isDemo ? 'warning' : 'info'}>{p.isDemo ? 'DEMO' : 'REAL'}</Badge>
                    </td>
                    <td className="p-3.5">
                      <Badge variant={p.status === 'ACTIVE' ? 'success' : 'danger'}>{p.status}</Badge>
                    </td>
                    <td className="p-3.5 font-mono">{p.counts.users}</td>
                    <td className="p-3.5 font-mono">{p.counts.medicines}</td>
                    <td className="p-3.5 font-mono">{p.counts.sales}</td>
                    {isSuperAdmin && (
                      <td className="p-3.5 text-right pr-5">
                        <div className="flex justify-end gap-1.5">
                          {p.status === 'ACTIVE' ? (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={isSubmitting}
                              onClick={() => mutate(`/api/platform/pharmacies/${p.id}/status`, 'PATCH', { status: 'SUSPENDED' })}
                            >
                              <PauseCircle className="w-3.5 h-3.5" /> Suspend
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={isSubmitting}
                              onClick={() => mutate(`/api/platform/pharmacies/${p.id}/status`, 'PATCH', { status: 'ACTIVE' })}
                            >
                              <PlayCircle className="w-3.5 h-3.5" /> Activate
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => { setDeleteTarget(p); setDeleteConfirmName(''); }}
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                          </Button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : activeTab === 'users' ? (
        <Card hoverEffect={false} className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f4f7f6] border-b border-[#e5ebe8] text-[#64748b] uppercase text-[10px]">
                <tr>
                  <th className="p-3.5 pl-5">User</th>
                  <th className="p-3.5">Pharmacy</th>
                  <th className="p-3.5">Platform Role</th>
                  <th className="p-3.5">Status</th>
                  {isSuperAdmin && <th className="p-3.5 text-right pr-5">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf1ef]">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-[#f6faf8]">
                    <td className="p-3.5 pl-5">
                      <p className="font-bold text-[#0f172a]">{u.fullName}</p>
                      <p className="text-[11px] text-[#64748b]">{u.email}</p>
                    </td>
                    <td className="p-3.5">
                      <span>{u.organizationName}</span>
                      {u.isDemoOrg && <Badge variant="warning" className="ml-2">DEMO</Badge>}
                    </td>
                    <td className="p-3.5">
                      <Badge variant={u.platformRole === 'PLATFORM_SUPER_ADMIN' ? 'success' : u.platformRole === 'PLATFORM_SUPPORT' ? 'info' : 'outline'}>
                        {u.platformRole}
                      </Badge>
                    </td>
                    <td className="p-3.5">
                      <Badge variant={u.status === 'ACTIVE' ? 'success' : 'danger'}>{u.status}</Badge>
                    </td>
                    {isSuperAdmin && (
                      <td className="p-3.5 text-right pr-5">
                        <div className="flex justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => mutate(`/api/platform/users/${u.id}/revoke-sessions`, 'POST')}
                          >
                            <LogOut className="w-3.5 h-3.5" /> Revoke
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => { setResetPwdTarget(u); setNewPassword(''); }}
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant={u.status === 'ACTIVE' ? 'ghost' : 'secondary'}
                            onClick={() =>
                              mutate(`/api/platform/users/${u.id}/status`, 'PATCH', {
                                status: u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
                              })
                            }
                          >
                            {u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                          </Button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : activeTab === 'demos' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {demos.length === 0 ? (
            <Card hoverEffect={false} className="p-8 md:col-span-2">
              <EmptyState title="No demo environments" description="Demo pharmacies are automatically seeded in development mode." />
            </Card>
          ) : (
            demos.map((d) => (
              <Card key={d.id} hoverEffect={false} className="p-5 space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <Database className="w-4 h-4 text-teal-600" />
                      <h3 className="text-sm font-bold text-[#0f172a]">{d.name}</h3>
                    </div>
                    <p className="text-xs text-[#64748b] mt-1">{d.city || 'Addis Ababa'} · {d.currency}</p>
                  </div>
                  <Badge variant="warning">DEMO</Badge>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-xl bg-[#f4f7f6] p-2">
                    <p className="font-bold text-[#0f172a]">{d.counts.users}</p>
                    <p className="text-[10px] text-[#64748b]">Users</p>
                  </div>
                  <div className="rounded-xl bg-[#f4f7f6] p-2">
                    <p className="font-bold text-[#0f172a]">{d.counts.medicines}</p>
                    <p className="text-[10px] text-[#64748b]">Medicines</p>
                  </div>
                  <div className="rounded-xl bg-[#f4f7f6] p-2">
                    <p className="font-bold text-[#0f172a]">{d.counts.sales}</p>
                    <p className="text-[10px] text-[#64748b]">Sales</p>
                  </div>
                </div>
                {isSuperAdmin && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full"
                    disabled={isSubmitting}
                    onClick={() => setResetDemoTarget(d)}
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reset &amp; Re-seed Demo Data
                  </Button>
                )}
              </Card>
            ))
          )}
        </div>
      ) : (
        <Card hoverEffect={false} className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f4f7f6] border-b border-[#e5ebe8] text-[#64748b] uppercase text-[10px]">
                <tr>
                  <th className="p-3.5 pl-5">Timestamp</th>
                  <th className="p-3.5">Action</th>
                  <th className="p-3.5">Entity</th>
                  <th className="p-3.5">Actor</th>
                  <th className="p-3.5 pr-5">Organization</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf1ef]">
                {auditLogs.map((l) => (
                  <tr key={l.id} className="hover:bg-[#f6faf8]">
                    <td className="p-3.5 pl-5 text-[#64748b]">{new Date(l.createdAt).toLocaleString()}</td>
                    <td className="p-3.5 font-mono font-semibold text-forest-800">{l.action}</td>
                    <td className="p-3.5">{l.entity}</td>
                    <td className="p-3.5 text-[#64748b]">{l.user?.email || 'System'}</td>
                    <td className="p-3.5 pr-5">{l.organization?.name || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Demo Reset Confirmation */}
      <ConfirmDialog
        open={Boolean(resetDemoTarget)}
        title="Reset Demo Environment"
        description={
          resetDemoTarget
            ? `This will clear transactional records ONLY inside demo pharmacy '${resetDemoTarget.name}' and re-seed fresh Ethiopian demo data. Real pharmacies are never affected.`
            : ''
        }
        confirmLabel="Reset Demo Data"
        destructive
        isConfirming={isSubmitting}
        onCancel={() => setResetDemoTarget(null)}
        onConfirm={async () => {
          if (!resetDemoTarget) return;
          const ok = await mutate(`/api/platform/demos/${resetDemoTarget.id}/reset`, 'POST');
          if (ok) setResetDemoTarget(null);
        }}
      />

      {/* Delete Pharmacy Confirmation (requires exact name) */}
      <Dialog
        open={Boolean(deleteTarget)}
        title="Delete Pharmacy"
        description={deleteTarget ? `Type '${deleteTarget.name}' exactly to permanently delete this tenant.` : ''}
        onClose={() => setDeleteTarget(null)}
        size="sm"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!deleteTarget) return;
            const ok = await mutate(`/api/platform/pharmacies/${deleteTarget.id}`, 'DELETE', {
              confirmName: deleteConfirmName,
            });
            if (ok) setDeleteTarget(null);
          }}
          className="space-y-4"
        >
          <input
            type="text"
            required
            value={deleteConfirmName}
            onChange={(e) => setDeleteConfirmName(e.target.value)}
            placeholder={deleteTarget?.name}
            className="w-full px-3 py-2 text-xs rounded-xl border border-[#dce3e0] bg-[#f8faf9]"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button type="submit" variant="danger" size="sm" disabled={isSubmitting}>Delete Permanently</Button>
          </div>
        </form>
      </Dialog>

      {/* Reset User Password Dialog */}
      <Dialog
        open={Boolean(resetPwdTarget)}
        title="Reset User Password"
        description={resetPwdTarget ? `Set a new password for ${resetPwdTarget.email}. All active sessions will be revoked.` : ''}
        onClose={() => setResetPwdTarget(null)}
        size="sm"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!resetPwdTarget) return;
            const ok = await mutate(`/api/platform/users/${resetPwdTarget.id}/reset-password`, 'POST', {
              newPassword,
            });
            if (ok) setResetPwdTarget(null);
          }}
          className="space-y-4"
        >
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New strong password (min 8 chars)"
            className="w-full px-3 py-2 text-xs rounded-xl border border-[#dce3e0] bg-[#f8faf9]"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setResetPwdTarget(null)}>Cancel</Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>Reset Password</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
