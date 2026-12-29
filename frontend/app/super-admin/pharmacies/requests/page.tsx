'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Search,
  RefreshCw,
  Eye,
  CheckCircle2,
  XCircle,
  MessageSquareWarning,
  ShieldAlert,
  AlertCircle,
  Clock,
  FileCheck2,
  Bell,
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

type RequestStatus = 'PENDING' | 'NEEDS_INFORMATION' | 'APPROVED' | 'REJECTED';

interface RegistrationRequestItem {
  id: string;
  pharmacyName: string;
  legalName: string | null;
  licenseNumber: string | null;
  pharmacyEmail: string;
  pharmacyPhone: string | null;
  address: string | null;
  city: string | null;
  country: string;
  ownerFullName: string;
  ownerEmail: string;
  ownerUsername: string;
  ownerPhone: string | null;
  status: RequestStatus;
  reviewNotes: string | null;
  rejectionReason: string | null;
  reviewedById: string | null;
  reviewedAt: string | null;
  approvedOrganizationId: string | null;
  createdAt: string;
  updatedAt: string;
}

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  recipientEmail: string;
  createdAt: string;
}

interface Stats {
  total: number;
  pending: number;
  needsInformation: number;
  approved: number;
  rejected: number;
}

const inputCls =
  'w-full px-3 py-2 text-xs rounded-xl border border-[#dce3e0] bg-[#f8faf9] text-[#0f172a] focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-600';

export default function PharmacyRegistrationRequestsPage() {
  const { user } = useAuth();
  const isSuperAdmin = user?.platformRole === 'PLATFORM_SUPER_ADMIN';
  const hasAccess = isSuperAdmin || user?.platformRole === 'PLATFORM_SUPPORT';

  const [requests, setRequests] = useState<RegistrationRequestItem[]>([]);
  const [stats, setStats] = useState<Stats>({ total: 0, pending: 0, needsInformation: 0, approved: 0, rejected: 0 });
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const limit = 15;

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Dialogs
  const [viewTarget, setViewTarget] = useState<RegistrationRequestItem | null>(null);
  const [viewNotifications, setViewNotifications] = useState<NotificationItem[]>([]);
  const [viewReviewer, setViewReviewer] = useState<{ fullName: string; email: string } | null>(null);
  const [rejectTarget, setRejectTarget] = useState<RegistrationRequestItem | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [infoTarget, setInfoTarget] = useState<RegistrationRequestItem | null>(null);
  const [infoNotes, setInfoNotes] = useState('');

  const fetchRequests = useCallback(async () => {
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
      const res = await fetch(`/api/platform/registration-requests?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to load registration requests.');
      setRequests(json.data.requests || []);
      setStats(json.data.stats || { total: 0, pending: 0, needsInformation: 0, approved: 0, rejected: 0 });
      setTotalPages(json.data.pagination?.totalPages || 1);
      setTotalItems(json.data.pagination?.total || 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch registration requests.');
    } finally {
      setIsLoading(false);
    }
  }, [hasAccess, page, search, statusFilter]);

  useEffect(() => {
    const t = setTimeout(fetchRequests, 200);
    return () => clearTimeout(t);
  }, [fetchRequests]);

  const statusBadgeVariant = (status: RequestStatus): 'warning' | 'info' | 'success' | 'danger' => {
    if (status === 'APPROVED') return 'success';
    if (status === 'REJECTED') return 'danger';
    if (status === 'NEEDS_INFORMATION') return 'info';
    return 'warning';
  };

  const openDetails = async (item: RegistrationRequestItem) => {
    setViewTarget(item);
    setViewNotifications([]);
    setViewReviewer(null);
    try {
      const res = await fetch(`/api/platform/registration-requests/${item.id}`);
      const json = await res.json();
      if (res.ok) {
        setViewTarget(json.data.request);
        setViewNotifications(json.data.notifications || []);
        setViewReviewer(json.data.reviewedBy || null);
      }
    } catch {
      // keep preview item
    }
  };

  const handleApprove = async (item: RegistrationRequestItem) => {
    setIsSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/platform/registration-requests/${item.id}/approve`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Approval failed.');
      setFeedback({ type: 'success', text: json.message });
      if (viewTarget?.id === item.id) setViewTarget(null);
      await fetchRequests();
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Approval failed.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setIsSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/platform/registration-requests/${rejectTarget.id}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: rejectReason }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Rejection failed.');
      setFeedback({ type: 'success', text: json.message });
      setRejectTarget(null);
      setRejectReason('');
      if (viewTarget?.id === rejectTarget.id) setViewTarget(null);
      await fetchRequests();
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Rejection failed.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!infoTarget) return;
    setIsSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/platform/registration-requests/${infoTarget.id}/request-info`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes: infoNotes }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Failed to request more info.');
      setFeedback({ type: 'success', text: json.message });
      setInfoTarget(null);
      setInfoNotes('');
      if (viewTarget?.id === infoTarget.id) setViewTarget(null);
      await fetchRequests();
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Operation failed.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!hasAccess) {
    return (
      <Card hoverEffect={false} className="p-10 text-center space-y-3">
        <ShieldAlert className="w-10 h-10 text-rose-500 mx-auto" />
        <h2 className="text-lg font-bold text-[#0f172a]">Platform Administrator Access Required</h2>
        <p className="text-sm text-[#64748b]">Only global platform administrators can review pharmacy registration requests.</p>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Super Admin · Onboarding Queue"
        title="Pharmacy Registration Requests"
        description="Review self-submitted pharmacy applications, request corrections, approve tenants, or reject with a documented reason."
        actions={
          <div className="flex items-center gap-2">
            <Link href="/super-admin/pharmacies">
              <Button variant="outline" size="sm">
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Pharmacies
              </Button>
            </Link>
            <Button variant="outline" size="sm" onClick={fetchRequests}>
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </Button>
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

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card hoverEffect={false} className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[#64748b]">Pending Review</p>
            <p className="mt-1 text-2xl font-extrabold text-amber-600">{stats.pending}</p>
          </div>
          <Clock className="w-7 h-7 text-amber-500/80" />
        </Card>
        <Card hoverEffect={false} className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[#64748b]">Needs Information</p>
            <p className="mt-1 text-2xl font-extrabold text-sky-600">{stats.needsInformation}</p>
          </div>
          <MessageSquareWarning className="w-7 h-7 text-sky-500/80" />
        </Card>
        <Card hoverEffect={false} className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[#64748b]">Approved</p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-600">{stats.approved}</p>
          </div>
          <FileCheck2 className="w-7 h-7 text-emerald-500/80" />
        </Card>
        <Card hoverEffect={false} className="p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[#64748b]">Rejected</p>
            <p className="mt-1 text-2xl font-extrabold text-rose-600">{stats.rejected}</p>
          </div>
          <XCircle className="w-7 h-7 text-rose-500/80" />
        </Card>
      </div>

      {/* Filters */}
      <Card hoverEffect={false} className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          <div className="relative md:col-span-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search pharmacy name, owner, email, license, city..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-[#dce3e0] bg-[#f8faf9]"
            />
          </div>
          <select
            aria-label="Filter by request status"
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            className={inputCls}
          >
            <option value="">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="NEEDS_INFORMATION">Needs Information</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>
      </Card>

      {/* Requests Table */}
      <Card hoverEffect={false} className="p-0 overflow-hidden">
        {isLoading ? (
          <div className="p-6"><LoadingSkeleton rows={5} /></div>
        ) : error ? (
          <div className="p-8 text-center space-y-3">
            <p className="text-sm text-rose-600">{error}</p>
            <Button size="sm" variant="outline" onClick={fetchRequests}>Retry</Button>
          </div>
        ) : requests.length === 0 ? (
          <div className="p-8">
            <EmptyState
              title="No registration requests found"
              description="New pharmacy applications submitted via /register-pharmacy will appear here for review."
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#f4f7f6] border-b border-[#e5ebe8] text-[#64748b] uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="p-3.5 pl-5">Pharmacy</th>
                    <th className="p-3.5">Owner</th>
                    <th className="p-3.5">License</th>
                    <th className="p-3.5">Location</th>
                    <th className="p-3.5">Submitted</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right pr-5">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#edf1ef]">
                  {requests.map((r) => (
                    <tr key={r.id} className="hover:bg-[#f6faf8]">
                      <td className="p-3.5 pl-5">
                        <p className="font-bold text-[#0f172a]">{r.pharmacyName}</p>
                        <p className="text-[11px] text-[#64748b]">{r.pharmacyEmail}</p>
                      </td>
                      <td className="p-3.5">
                        <p className="font-medium text-[#1e293b]">{r.ownerFullName}</p>
                        <p className="text-[11px] text-[#64748b]">{r.ownerPhone || r.ownerEmail}</p>
                      </td>
                      <td className="p-3.5 font-mono text-[#475569]">{r.licenseNumber || '—'}</td>
                      <td className="p-3.5 text-[#64748b]">{r.city || r.country || '—'}</td>
                      <td className="p-3.5 text-[#64748b]">{new Date(r.createdAt).toLocaleDateString()}</td>
                      <td className="p-3.5">
                        <Badge variant={statusBadgeVariant(r.status)}>{r.status.replace('_', ' ')}</Badge>
                      </td>
                      <td className="p-3.5 text-right pr-5">
                        <div className="flex items-center justify-end gap-1">
                          <Button size="sm" variant="ghost" aria-label={`View ${r.pharmacyName}`} onClick={() => openDetails(r)}>
                            <Eye className="w-3.5 h-3.5" />
                          </Button>
                          {isSuperAdmin && (r.status === 'PENDING' || r.status === 'NEEDS_INFORMATION') && (
                            <>
                              <Button
                                size="sm"
                                variant="ghost"
                                aria-label={`Approve ${r.pharmacyName}`}
                                disabled={isSubmitting}
                                onClick={() => handleApprove(r)}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                aria-label={`Request info for ${r.pharmacyName}`}
                                disabled={isSubmitting}
                                onClick={() => { setInfoTarget(r); setInfoNotes(''); }}
                              >
                                <MessageSquareWarning className="w-3.5 h-3.5 text-sky-600" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                aria-label={`Reject ${r.pharmacyName}`}
                                disabled={isSubmitting}
                                onClick={() => { setRejectTarget(r); setRejectReason(''); }}
                              >
                                <XCircle className="w-3.5 h-3.5 text-rose-500" />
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

      {/* View Application Dialog */}
      <Dialog
        open={Boolean(viewTarget)}
        title={viewTarget?.pharmacyName || 'Registration Application'}
        description="Complete application details, review notes, and status notification history."
        onClose={() => setViewTarget(null)}
        size="lg"
      >
        {viewTarget && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <Badge variant={statusBadgeVariant(viewTarget.status)}>{viewTarget.status.replace('_', ' ')}</Badge>
              <span className="text-[#64748b]">Submitted {new Date(viewTarget.createdAt).toLocaleString()}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-[#f4f7f6] p-4">
              <div><span className="text-[#64748b] block">Pharmacy Email</span><span className="font-semibold text-[#0f172a]">{viewTarget.pharmacyEmail}</span></div>
              <div><span className="text-[#64748b] block">Pharmacy Phone</span><span className="font-semibold text-[#0f172a]">{viewTarget.pharmacyPhone || '—'}</span></div>
              <div><span className="text-[#64748b] block">License Number</span><span className="font-mono font-semibold text-[#0f172a]">{viewTarget.licenseNumber || '—'}</span></div>
              <div><span className="text-[#64748b] block">Location</span><span className="font-semibold text-[#0f172a]">{[viewTarget.address, viewTarget.city, viewTarget.country].filter(Boolean).join(', ') || '—'}</span></div>
              <div><span className="text-[#64748b] block">Owner Name</span><span className="font-semibold text-[#0f172a]">{viewTarget.ownerFullName}</span></div>
              <div><span className="text-[#64748b] block">Owner Email / Username</span><span className="font-semibold text-[#0f172a]">{viewTarget.ownerEmail} ({viewTarget.ownerUsername})</span></div>
              <div><span className="text-[#64748b] block">Owner Phone</span><span className="font-semibold text-[#0f172a]">{viewTarget.ownerPhone || '—'}</span></div>
              {viewReviewer && (
                <div><span className="text-[#64748b] block">Last Reviewed By</span><span className="font-semibold text-[#0f172a]">{viewReviewer.fullName}</span></div>
              )}
            </div>

            {viewTarget.reviewNotes && (
              <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-sky-800">
                <p className="font-bold mb-0.5">Requested Information</p>
                <p>{viewTarget.reviewNotes}</p>
              </div>
            )}

            {viewTarget.rejectionReason && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-800">
                <p className="font-bold mb-0.5">Rejection Reason</p>
                <p>{viewTarget.rejectionReason}</p>
              </div>
            )}

            {viewNotifications.length > 0 && (
              <div className="space-y-2">
                <p className="font-bold text-[#334155] flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-teal-600" /> Notification History
                </p>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {viewNotifications.map((n) => (
                    <div key={n.id} className="rounded-lg border border-[#e5ebe8] p-2.5">
                      <div className="flex justify-between">
                        <span className="font-semibold text-[#0f172a]">{n.title}</span>
                        <span className="text-[10px] text-[#94a3b8]">{new Date(n.createdAt).toLocaleString()}</span>
                      </div>
                      <p className="text-[#64748b] mt-0.5">{n.message}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[#e5ebe8]">
              {viewTarget.approvedOrganizationId && (
                <Link href={`/super-admin/pharmacies/${viewTarget.approvedOrganizationId}`}>
                  <Button size="sm" variant="outline">View Pharmacy Tenant</Button>
                </Link>
              )}
              {isSuperAdmin && (viewTarget.status === 'PENDING' || viewTarget.status === 'NEEDS_INFORMATION') && (
                <>
                  <Button size="sm" variant="outline" onClick={() => { setInfoTarget(viewTarget); setInfoNotes(''); }}>
                    Request Info
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => { setRejectTarget(viewTarget); setRejectReason(''); }}>
                    Reject
                  </Button>
                  <Button size="sm" variant="primary" disabled={isSubmitting} onClick={() => handleApprove(viewTarget)}>
                    {isSubmitting ? 'Approving...' : 'Approve Pharmacy'}
                  </Button>
                </>
              )}
            </div>
          </div>
        )}
      </Dialog>

      {/* Reject Dialog */}
      <Dialog
        open={Boolean(rejectTarget)}
        title="Reject Registration Request"
        description={rejectTarget ? `Provide a clear reason for rejecting '${rejectTarget.pharmacyName}'. The applicant will be notified.` : ''}
        onClose={() => setRejectTarget(null)}
        size="sm"
      >
        <form onSubmit={handleReject} className="space-y-3">
          <textarea
            className={inputCls}
            rows={4}
            required
            minLength={5}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="e.g. License document could not be verified with regulatory records."
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setRejectTarget(null)}>Cancel</Button>
            <Button type="submit" variant="danger" size="sm" disabled={isSubmitting}>
              {isSubmitting ? 'Rejecting...' : 'Confirm Rejection'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Request More Information Dialog */}
      <Dialog
        open={Boolean(infoTarget)}
        title="Request Additional Information"
        description={infoTarget ? `Specify the corrections or documents needed from '${infoTarget.pharmacyName}'.` : ''}
        onClose={() => setInfoTarget(null)}
        size="sm"
      >
        <form onSubmit={handleRequestInfo} className="space-y-3">
          <textarea
            className={inputCls}
            rows={4}
            required
            minLength={5}
            value={infoNotes}
            onChange={(e) => setInfoNotes(e.target.value)}
            placeholder="e.g. Please provide a valid EFDA pharmacy license number and street address."
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setInfoTarget(null)}>Cancel</Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>
              {isSubmitting ? 'Sending...' : 'Send Request'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
