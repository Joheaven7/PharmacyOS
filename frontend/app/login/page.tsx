'use client';

import React, { useState } from 'react';
import { useAuth } from '@/lib/authContext';
import { Button } from '@/components/ui/Button';
import { Lock, Mail, User, Building2, Eye, EyeOff, ShieldCheck, AlertCircle, Cross, Pill } from 'lucide-react';

const inputClass =
  'w-full pl-9 pr-4 py-2.5 text-sm bg-[#f8faff] border border-[#e2e8f0] rounded-2xl text-[#1a1f36] placeholder:text-[#94a3b8] focus:outline-none focus:ring-2 focus:ring-brand-300 focus:border-brand-400 transition-all';

export default function LoginPage() {
  const { login, registerOwner } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [pharmacyName, setPharmacyName] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);
    const res = await login({ emailOrUsername: loginIdentifier, password: loginPassword });
    setIsSubmitting(false);
    if (!res.success) setErrorMsg(res.error || 'Invalid credentials');
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);
    const res = await registerOwner({ pharmacyName, fullName, email, username, password: regPassword });
    setIsSubmitting(false);
    if (!res.success) setErrorMsg(res.error || 'Registration failed');
  };

  return (
    <div className="min-h-screen flex bg-[#f0f4ff] select-none overflow-hidden">
      {/* Left Panel — Blue hero */}
      <div className="hidden lg:flex flex-col justify-between w-[45%] bg-hero-gradient p-12 relative overflow-hidden">
        {/* Decorative blobs */}
        <div className="absolute -right-16 -top-16 w-72 h-72 rounded-full bg-white/10 pointer-events-none" />
        <div className="absolute -left-8 bottom-24 w-56 h-56 rounded-full bg-white/8 pointer-events-none" />
        <div className="absolute right-16 bottom-16 w-32 h-32 rounded-full bg-white/10 pointer-events-none" />

        {/* Brand */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center">
            <Cross className="w-5 h-5 text-white" fill="white" />
          </div>
          <span className="text-white font-extrabold text-xl tracking-tight">PharmacyOS</span>
        </div>

        {/* Center illustration area */}
        <div className="relative z-10 flex flex-col items-center justify-center flex-1 gap-8 py-12">
          {/* Icon grid */}
          <div className="grid grid-cols-3 gap-4">
            {[
              { icon: '💊', label: 'Medicines' },
              { icon: '📦', label: 'Inventory' },
              { icon: '🧾', label: 'Sales' },
              { icon: '📊', label: 'Analytics' },
              { icon: '🏥', label: 'Multi-Tenant' },
              { icon: '🔒', label: 'Secure' },
            ].map((item) => (
              <div
                key={item.label}
                className="flex flex-col items-center justify-center w-20 h-20 rounded-2xl bg-white/15 backdrop-blur-sm gap-1.5 hover:bg-white/25 transition-all duration-150"
              >
                <span className="text-2xl">{item.icon}</span>
                <span className="text-white/80 text-[10px] font-semibold">{item.label}</span>
              </div>
            ))}
          </div>

          <div className="text-center space-y-2">
            <h2 className="text-2xl font-extrabold text-white">Pharmacy Management</h2>
            <p className="text-white/70 text-sm max-w-xs">
              Multi-tenant POS, inventory, FEFO expiry tracking, and real-time analytics in one platform.
            </p>
          </div>
        </div>

        {/* Footer badges */}
        <div className="relative z-10 flex flex-wrap gap-2">
          {['FEFO Inventory', 'Multi-Tenant', 'Audit Logs', 'RBAC Auth'].map((tag) => (
            <span key={tag} className="px-3 py-1 bg-white/15 text-white/90 text-xs font-semibold rounded-full">
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* Right Panel — Form */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-md space-y-6">
          {/* Mobile logo */}
          <div className="lg:hidden flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center">
              <Cross className="w-5 h-5 text-white" fill="white" />
            </div>
            <span className="font-extrabold text-xl text-[#1a1f36]">PharmacyOS</span>
          </div>

          {/* Heading */}
          <div className="space-y-1">
            <h1 className="text-2xl font-extrabold text-[#1a1f36]">
              {mode === 'login' ? 'Welcome back!' : 'Create your pharmacy'}
            </h1>
            <p className="text-sm text-[#94a3b8]">
              {mode === 'login'
                ? 'Sign in to your organization workspace.'
                : 'Register a new pharmacy tenant and owner account.'}
            </p>
          </div>

          {/* Tab switcher */}
          <div className="flex p-1 bg-white rounded-2xl border border-[#e2e8f0] shadow-card">
            {(['login', 'register'] as const).map((m) => (
              <button
                key={m}
                type="button"
                id={`auth-tab-${m}`}
                onClick={() => { setMode(m); setErrorMsg(null); }}
                className={`flex-1 py-2 text-sm font-semibold rounded-xl transition-all ${
                  mode === m
                    ? 'bg-brand-600 text-white shadow'
                    : 'text-[#94a3b8] hover:text-brand-600'
                }`}
              >
                {m === 'login' ? 'Sign In' : 'Register Pharmacy'}
              </button>
            ))}
          </div>

          {/* Form card */}
          <div className="bg-white rounded-3xl border border-[#e2e8f0] shadow-card p-6 space-y-4">
            {errorMsg && (
              <div className="flex items-center gap-2 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 text-sm">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {mode === 'login' ? (
              <form id="login-form" onSubmit={handleLoginSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#64748b]">Email or Username</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                    <input
                      id="login-identifier"
                      type="text"
                      required
                      value={loginIdentifier}
                      onChange={(e) => setLoginIdentifier(e.target.value)}
                      placeholder="owner@pharmacy.com"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#64748b]">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••••"
                      className={inputClass + ' pr-10'}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-brand-500"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <Button
                  id="login-submit"
                  variant="primary"
                  size="md"
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full mt-2"
                >
                  {isSubmitting ? 'Signing in...' : 'Sign In to Workspace'}
                </Button>
              </form>
            ) : (
              <form id="register-form" onSubmit={handleRegisterSubmit} className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#64748b]">Pharmacy Name</label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                    <input type="text" required value={pharmacyName} onChange={(e) => setPharmacyName(e.target.value)} placeholder="e.g. Metro Care Pharmacy" className={inputClass} />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#64748b]">Owner Full Name</label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                    <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Dr. Abebe Bekele" className={inputClass} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#64748b]">Email</label>
                    <input id="reg-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="owner@pharmacy.com"
                      className="w-full px-3 py-2.5 text-sm bg-[#f8faff] border border-[#e2e8f0] rounded-2xl text-[#1a1f36] placeholder:text-[#94a3b8] focus:outline-none focus:ring-2 focus:ring-brand-300 transition-all" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#64748b]">Username</label>
                    <input id="reg-username" type="text" required value={username} onChange={(e) => setUsername(e.target.value)} placeholder="abebe_owner"
                      className="w-full px-3 py-2.5 text-sm bg-[#f8faff] border border-[#e2e8f0] rounded-2xl text-[#1a1f36] placeholder:text-[#94a3b8] focus:outline-none focus:ring-2 focus:ring-brand-300 transition-all" />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#64748b]">Password (min 8 chars)</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                    <input
                      id="reg-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="••••••••••"
                      className={inputClass + ' pr-10'}
                    />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-brand-500">
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <Button
                  id="register-submit"
                  variant="primary"
                  size="md"
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full mt-2"
                >
                  {isSubmitting ? 'Creating Pharmacy...' : 'Create Pharmacy & Register Owner'}
                </Button>
              </form>
            )}

            <div className="pt-1 flex items-center justify-center gap-1.5 text-xs text-[#94a3b8]">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span>Protected by HttpOnly Cookies & RBAC Authorization</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
