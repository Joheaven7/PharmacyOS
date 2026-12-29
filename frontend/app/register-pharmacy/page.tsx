'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Cross,
  Building2,
  User,
  Mail,
  Phone,
  MapPin,
  FileBadge2,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  ShieldCheck,
  Search,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';

const inputCls =
  'w-full px-3.5 py-2.5 text-sm bg-[#f8faf9] border border-[#dce3e0] rounded-xl text-[#0f172a] placeholder:text-[#94a3b8] focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-600 transition-all';

interface SubmittedState {
  id: string;
  pharmacyName: string;
  ownerEmail: string;
  status: string;
}

interface StatusLookup {
  id: string;
  pharmacyName: string;
  status: string;
  reviewNotes: string | null;
  rejectionReason: string | null;
  createdAt: string;
}

export default function RegisterPharmacyPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<SubmittedState | null>(null);

  // Pharmacy info
  const [pharmacyName, setPharmacyName] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [pharmacyEmail, setPharmacyEmail] = useState('');
  const [pharmacyPhone, setPharmacyPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Addis Ababa');

  // Owner info
  const [ownerFullName, setOwnerFullName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerUsername, setOwnerUsername] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Status check
  const [lookupEmail, setLookupEmail] = useState('');
  const [lookupResult, setLookupResult] = useState<StatusLookup | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/pharmacy-registrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pharmacyName,
          licenseNumber,
          pharmacyEmail,
          pharmacyPhone,
          address,
          city,
          ownerFullName,
          ownerEmail,
          ownerUsername,
          ownerPhone,
          password,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Unable to submit registration request.');
      setSubmitted({
        id: json.data.request.id,
        pharmacyName: json.data.request.pharmacyName,
        ownerEmail: json.data.request.ownerEmail,
        status: json.data.request.status,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCheckStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    setLookupResult(null);
    setLookupLoading(true);
    try {
      const res = await fetch(`/api/pharmacy-registrations/status?email=${encodeURIComponent(lookupEmail.trim())}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Not found.');
      setLookupResult(json.data.request);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Unable to check status.');
    } finally {
      setLookupLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#eef5f2] flex flex-col items-center py-8 px-4">
      <div className="w-full max-w-3xl space-y-5">
        {/* Top Bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#0d7a5f] to-[#06322b] flex items-center justify-center shadow-sm">
              <Cross className="w-5 h-5 text-white" fill="white" />
            </div>
            <div>
              <p className="font-extrabold text-[#06322b] text-lg leading-none">PharmacyOS</p>
              <p className="text-[11px] text-[#64748b]">Pharmacy Onboarding Application</p>
            </div>
          </div>
          <Link href="/login" className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:underline">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
          </Link>
        </div>

        {/* Main Card */}
        <div className="bg-white rounded-3xl border border-[#dce3e0] shadow-card p-6 sm:p-8">
          {submitted ? (
            <div className="text-center py-8 space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8 text-emerald-600" />
              </div>
              <div className="space-y-1.5">
                <span className="inline-flex items-center rounded-full bg-amber-50 border border-amber-200 px-3 py-0.5 text-xs font-bold text-amber-700">
                  Status: {submitted.status}
                </span>
                <h1 className="text-2xl font-extrabold text-[#0f172a]">Application Submitted</h1>
                <p className="text-sm text-[#64748b] max-w-md mx-auto">
                  Thank you! Your registration request for <strong className="text-[#0f172a]">{submitted.pharmacyName}</strong> has been received and is awaiting Platform Super Admin approval.
                </p>
              </div>
              <div className="rounded-2xl bg-[#f4f7f6] border border-[#e5ebe8] p-4 max-w-md mx-auto text-xs text-left space-y-1">
                <p><span className="text-[#64748b]">Reference ID:</span> <span className="font-mono font-semibold text-[#0f172a]">{submitted.id}</span></p>
                <p><span className="text-[#64748b]">Notification Email:</span> <span className="font-semibold text-[#0f172a]">{submitted.ownerEmail}</span></p>
              </div>
              <p className="text-xs text-[#64748b]">
                You will not be able to access pharmacy operations until your application is approved.
              </p>
              <div className="pt-2">
                <Link href="/login">
                  <Button variant="primary" size="md">Return to Sign In</Button>
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-teal-700">
                  <ShieldCheck className="w-3.5 h-3.5" /> Verified Pharmacy Onboarding
                </span>
                <h1 className="text-2xl font-extrabold text-[#0f172a]">Register Your Pharmacy</h1>
                <p className="text-xs text-[#64748b]">
                  Submit your pharmacy and owner details. Our Platform Super Admin will review and approve your application.
                </p>
              </div>

              {errorMsg && (
                <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Pharmacy Information */}
              <div className="space-y-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748b] flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5" /> Pharmacy Information
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#334155]">Pharmacy Name *</label>
                    <input className={inputCls} required value={pharmacyName} onChange={(e) => setPharmacyName(e.target.value)} placeholder="e.g. Horizon Health Pharmacy" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#334155]">License / Reg Number</label>
                    <div className="relative">
                      <FileBadge2 className="w-4 h-4 text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input className={`${inputCls} pl-9`} value={licenseNumber} onChange={(e) => setLicenseNumber(e.target.value)} placeholder="EFDA-2026-XXXX" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#334155]">Pharmacy Email *</label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input className={`${inputCls} pl-9`} type="email" required value={pharmacyEmail} onChange={(e) => setPharmacyEmail(e.target.value)} placeholder="info@pharmacy.et" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#334155]">Pharmacy Phone</label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input className={`${inputCls} pl-9`} value={pharmacyPhone} onChange={(e) => setPharmacyPhone(e.target.value)} placeholder="+251911..." />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#334155]">Address</label>
                    <div className="relative">
                      <MapPin className="w-4 h-4 text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input className={`${inputCls} pl-9`} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Bole Sub-City" />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#334155]">City</label>
                    <input className={inputCls} value={city} onChange={(e) => setCity(e.target.value)} />
                  </div>
                </div>
              </div>

              {/* Owner Information */}
              <div className="space-y-3 border-t border-[#e5ebe8] pt-5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748b] flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5" /> Owner Account Details
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#334155]">Owner Full Name *</label>
                    <input className={inputCls} required value={ownerFullName} onChange={(e) => setOwnerFullName(e.target.value)} placeholder="Dr. Selam Bekele" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#334155]">Owner Email *</label>
                    <input className={inputCls} type="email" required value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} placeholder="owner@pharmacy.et" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#334155]">Owner Username</label>
                    <input className={inputCls} minLength={3} value={ownerUsername} onChange={(e) => setOwnerUsername(e.target.value)} placeholder="Optional (derived from email)" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#334155]">Owner Phone</label>
                    <input className={inputCls} value={ownerPhone} onChange={(e) => setOwnerPhone(e.target.value)} placeholder="+251911..." />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#334155]">Password *</label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        className={`${inputCls} pl-9 pr-10`}
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Upper, lower & digit"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94a3b8]"
                        aria-label="Toggle password visibility"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#334155]">Confirm Password *</label>
                    <input
                      className={inputCls}
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
                <p className="text-[11px] text-[#64748b]">
                  By submitting, your application enters the <span className="font-semibold">PENDING</span> review queue.
                </p>
                <Button type="submit" variant="primary" size="md" disabled={isSubmitting}>
                  {isSubmitting ? 'Submitting...' : 'Submit Application'}
                </Button>
              </div>
            </form>
          )}
        </div>

        {/* Public Application Status Checker */}
        <div className="bg-white rounded-3xl border border-[#dce3e0] shadow-sm p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#0f172a] flex items-center gap-2">
            <Search className="w-4 h-4 text-teal-600" /> Check Application Status
          </h2>
          <form onSubmit={handleCheckStatus} className="flex flex-col sm:flex-row gap-2">
            <input
              type="email"
              required
              value={lookupEmail}
              onChange={(e) => setLookupEmail(e.target.value)}
              placeholder="Enter pharmacy or owner email..."
              className={`${inputCls} flex-1`}
            />
            <Button type="submit" variant="outline" size="sm" disabled={lookupLoading}>
              {lookupLoading ? 'Checking...' : 'Check Status'}
            </Button>
          </form>
          {lookupError && <p className="text-xs text-rose-600">{lookupError}</p>}
          {lookupResult && (
            <div className="rounded-xl bg-[#f4f7f6] border border-[#e5ebe8] p-3 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#0f172a]">{lookupResult.pharmacyName}</span>
                <span className="font-bold text-teal-700">{lookupResult.status.replace('_', ' ')}</span>
              </div>
              {lookupResult.reviewNotes && (
                <p className="text-sky-700">Requested info: {lookupResult.reviewNotes}</p>
              )}
              {lookupResult.rejectionReason && (
                <p className="text-rose-700">Reason: {lookupResult.rejectionReason}</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
