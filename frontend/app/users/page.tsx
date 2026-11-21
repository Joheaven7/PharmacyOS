'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/lib/authContext';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { Plus, Search, ShieldCheck, UserCheck, UserMinus } from 'lucide-react';

interface StaffUser {
  id: string;
  email: string;
  username: string;
  fullName: string;
  phone?: string | null;
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
  lastLoginAt?: string | null;
  createdAt: string;
  roles: string[];
}

interface Role {
  id: string;
  code: string;
  name: string;
  description?: string;
  permissions: Array<{ permission: { code: string; name: string } }>;
}

export default function UsersPage() {
  const { user, hasPermission, hasRole } = useAuth();
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [statusUser, setStatusUser] = useState<StaffUser | null>(null);
  const [statusTarget, setStatusTarget] = useState<'ACTIVE' | 'INACTIVE' | 'SUSPENDED'>('INACTIVE');

  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [roleCode, setRoleCode] = useState('');

  const canView = hasPermission('users.view');
  const canManage = hasPermission('users.manage') && hasRole('OWNER', 'MANAGER');

  const fetchUsers = useCallback(async () => {
    setIsLoading(true);
    setMessage(null);
    try {
      const [usersRes, rolesRes] = await Promise.all([
        fetch('/api/users'),
        fetch('/api/users/roles'),
      ]);
      if (!usersRes.ok || !rolesRes.ok) throw new Error('Unable to load staff accounts.');
      const usersJson = await usersRes.json();
      const rolesJson = await rolesRes.json();
      setUsers(usersJson.data.users);
      setRoles(rolesJson.data.roles);
    } catch (error) {
      setMessage({ type: 'error', text: error instanceof Error ? error.message : 'Unable to load staff accounts.' });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (canView) fetchUsers();
  }, [canView, fetchUsers]);

  const resetCreateForm = () => {
    setEmail('');
    setUsername('');
    setPassword('');
    setFullName('');
    setPhone('');
    setRoleCode('');
  };

  const createUser = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!roleCode) {
      setMessage({ type: 'error', text: 'Select a role for the staff account.' });
      return;
    }
    setIsSubmitting(true);
    setMessage(null);
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, username, password, fullName, phone, roleCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to create staff account.');
      setMessage({ type: 'success', text: data.message });
      setCreateOpen(false);
      resetCreateForm();
      await fetchUsers();
    } catch (error) {
      setMessage({ type: 'error', text: error instanceof Error ? error.message : 'Failed to create staff account.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const updateStatus = async () => {
    if (!statusUser) return;
    setIsSubmitting(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/users/${statusUser.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: statusTarget }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update account status.');
      setMessage({ type: 'success', text: data.message });
      setStatusUser(null);
      await fetchUsers();
    } catch (error) {
      setMessage({ type: 'error', text: error instanceof Error ? error.message : 'Failed to update account status.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!canView) {
    return (
      <EmptyState
        title="Staff account access unavailable"
        description="This account does not have the users.view permission."
      />
    );
  }

  const filteredUsers = users.filter((item) => {
    const needle = search.trim().toLowerCase();
    if (!needle) return true;
    return [item.fullName, item.email, item.username, ...item.roles].some((value) =>
      value.toLowerCase().includes(needle)
    );
  });

  const availableRoles = roles.filter((role) => role.code !== 'OWNER' || hasRole('OWNER'));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Management"
        title="Staff Accounts"
        description={`Manage staff access for ${user?.organizationName || 'this pharmacy'}.`}
        actions={
          canManage ? (
            <Button variant="primary" size="md" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" /> Add Staff
            </Button>
          ) : undefined
        }
      />

      {message && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm ${
            message.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {message.text}
        </div>
      )}

      <Card hoverEffect={false} className="p-0 overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-[#e2e8f0] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <label htmlFor="staff-search" className="sr-only">Search staff accounts</label>
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
            <input
              id="staff-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, username, email, or role"
              className="w-full rounded-xl border border-[#e2e8f0] bg-white py-2 pl-9 pr-3 text-xs text-[#1a1f36] focus:outline-none focus:ring-2 focus:ring-brand-300"
            />
          </div>
          <p className="text-xs text-[#64748b]"><span className="font-semibold text-[#1a1f36]">{filteredUsers.length}</span> accounts</p>
        </div>

        {isLoading ? (
          <LoadingSkeleton rows={6} />
        ) : filteredUsers.length === 0 ? (
          <EmptyState title="No staff accounts found" description="Try a different search or add a staff account." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#e2e8f0] bg-[#f8faff] text-[10px] uppercase tracking-wider text-[#64748b]">
                <tr>
                  <th className="px-4 py-3">Staff member</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Last login</th>
                  {canManage && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf2f7]">
                {filteredUsers.map((item) => {
                  const isSelf = item.id === user?.id;
                  const isOwner = item.roles.includes('OWNER');
                  return (
                    <tr key={item.id} className="text-[#334155]">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#1a1f36]">{item.fullName}</p>
                        <p className="mt-1 text-[11px] text-[#64748b]">{item.email} · @{item.username}</p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="info"><ShieldCheck className="mr-1 h-3 w-3" />{item.roles.join(', ') || 'No role'}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={item.status === 'ACTIVE' ? 'success' : 'danger'}>{item.status}</Badge>
                      </td>
                      <td className="px-4 py-3 text-[#64748b]">
                        {item.lastLoginAt ? new Date(item.lastLoginAt).toLocaleString() : 'Never'}
                      </td>
                      {canManage && (
                        <td className="px-4 py-3 text-right">
                          {item.status === 'ACTIVE' ? (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={isSelf || isOwner}
                              onClick={() => { setStatusUser(item); setStatusTarget('INACTIVE'); }}
                            >
                              <UserMinus className="mr-1 h-3.5 w-3.5" /> Suspend
                            </Button>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={isSelf}
                              onClick={() => { setStatusUser(item); setStatusTarget('ACTIVE'); }}
                            >
                              <UserCheck className="mr-1 h-3.5 w-3.5" /> Activate
                            </Button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Dialog open={createOpen} title="Add staff account" description="Create a tenant-contained account and assign an existing role." onClose={() => setCreateOpen(false)} size="md">
        <form onSubmit={createUser} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs font-semibold text-[#475569]">
              Full name *
              <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="mt-1 w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#475569]">
              Username *
              <input required value={username} onChange={(e) => setUsername(e.target.value)} className="mt-1 w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#475569]">
              Email *
              <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#475569]">
              Phone
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1 w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
            </label>
          </div>
          <label className="block space-y-1 text-xs font-semibold text-[#475569]">
            Temporary password *
            <input required type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm" />
          </label>
          <label className="block space-y-1 text-xs font-semibold text-[#475569]">
            Role *
            <select required value={roleCode} onChange={(e) => setRoleCode(e.target.value)} className="mt-1 w-full rounded-xl border border-[#e2e8f0] px-3 py-2 text-sm">
              <option value="">Select role</option>
              {availableRoles.map((role) => (
                <option key={role.id} value={role.code}>{role.name} ({role.code})</option>
              ))}
            </select>
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setCreateOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>
              {isSubmitting ? 'Creating...' : 'Create account'}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(statusUser)}
        title={statusTarget === 'ACTIVE' ? 'Activate staff account' : 'Suspend staff account'}
        description={statusTarget === 'ACTIVE'
          ? 'The account will be allowed to start new sessions.'
          : 'Active sessions for this account will be revoked.'}
        confirmLabel={statusTarget === 'ACTIVE' ? 'Activate' : 'Suspend'}
        destructive={statusTarget !== 'ACTIVE'}
        isConfirming={isSubmitting}
        onCancel={() => setStatusUser(null)}
        onConfirm={updateStatus}
      />
    </div>
  );
}
