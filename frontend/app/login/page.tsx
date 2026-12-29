'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/authContext';
import { Button } from '@/components/ui/Button';
import {
  Lock,
  Mail,
  User,
  Building2,
  Eye,
  EyeOff,
  ShieldCheck,
  AlertCircle,
  Cross,
  Boxes,
  BarChart3,
  Clock,
  CheckCircle2,
  ArrowRight,
  UserPlus,
  LogIn,
} from 'lucide-react';

const inputClass =
  'w-full pl-10 pr-4 py-2.5 text-sm bg-[#f8faf9] border border-[#dce3e0] rounded-xl text-[#0f172a] placeholder:text-[#94a3b8] focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-600 transition-all';

export default function LoginPage() {
  const { login, registerOwner } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Sign-in fields
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Registration fields
  const [pharmacyName, setPharmacyName] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setErrorMsg(null);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);
    const res = await login({ emailOrUsername: loginIdentifier.trim(), password: loginPassword });
    setIsSubmitting(false);
    if (!res.success) setErrorMsg(res.error || 'Invalid credentials');
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (regPassword.length < 8) {
      setErrorMsg('Password must be at least 8 characters long.');
      return;
    }
    if (regPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    const res = await registerOwner({
      pharmacyName: pharmacyName.trim(),
      fullName: fullName.trim(),
      email: email.trim(),
      username: username.trim(),
      password: regPassword,
    });
    setIsSubmitting(false);
    if (!res.success) setErrorMsg(res.error || 'Registration failed');
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#eef5f2] overflow-x-hidden">
      {/* Left Panel — Emerald & Deep Forest Brand Hero */}
      <div className="hidden lg:flex flex-col justify-between w-[48%] xl:w-[50%] bg-hero-gradient p-12 relative overflow-hidden on-dark-surface">
        {/* Decorative radial glow & waves */}
        <div className="absolute -right-24 -top-24 w-96 h-96 rounded-full bg-teal-300/15 blur-3xl pointer-events-none" />
        <div className="absolute -left-20 bottom-10 w-80 h-80 rounded-full bg-emerald-400/15 blur-3xl pointer-events-none" />
        <svg
          aria-hidden="true"
          viewBox="0 0 800 180"
          className="absolute bottom-0 left-0 w-full h-36 opacity-20 pointer-events-none"
          preserveAspectRatio="none"
        >
          <path
            d="M0,96 C180,160 320,20 520,88 C660,136 740,72 800,48 L800,180 L0,180 Z"
            fill="#ffffff"
          />
        </svg>

        {/* Brand Lockup */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-center shadow-sm">
            <Cross className="w-5 h-5 text-white" fill="white" />
          </div>
          <div>
            <span className="block text-white font-extrabold text-xl tracking-tight leading-none">
              PharmacyOS
            </span>
            <span className="text-emerald-100/80 text-xs font-medium">
              Manage · Care · Grow
            </span>
          </div>
        </div>

        {/* Center Visual & Value Props */}
        <div className="relative z-10 flex flex-col justify-center flex-1 py-10 space-y-8 max-w-lg">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-emerald-50 text-xs font-semibold border border-white/15">
              <ShieldCheck className="w-3.5 h-3.5 text-[#d9f99d]" />
              Multi-Tenant Healthcare Platform
            </span>
            <h2 className="text-3xl xl:text-4xl font-extrabold text-white leading-tight tracking-tight">
              {mode === 'login'
                ? 'Smart Pharmacy Management for a Healthier Community'
                : 'Build a Smarter Pharmacy Workspace Today'}
            </h2>
            <p className="text-emerald-50/80 text-sm leading-relaxed">
              {mode === 'login'
                ? 'Real-time FEFO batch tracking, fast POS checkout, expiry alerts, purchasing workflows, and accurate batch-cost profit analytics in one calm workspace.'
                : 'Create your organization account with pre-configured staff roles, granular permissions, and immutable inventory audit trails.'}
            </p>
          </div>

          {/* Feature Checklist (Register) / Pillars (Login) */}
          {mode === 'register' ? (
            <ul className="space-y-2.5 text-sm text-emerald-50/90">
              {[
                'Manage medicines, batches & FEFO rotation',
                'Track sales, split payments & actual COGS profit',
                'Receive 30 / 60 / 90-day expiry & low-stock alerts',
                'Control staff access with role-based permissions',
              ].map((item) => (
                <li key={item} className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#d9f99d] shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {[
                { icon: Boxes, title: 'Smart Inventory', desc: 'FEFO batch & ledger control' },
                { icon: BarChart3, title: 'Business Analytics', desc: 'Live revenue & COGS insights' },
                { icon: ShieldCheck, title: 'Secure & Reliable', desc: 'HttpOnly sessions & RBAC' },
                { icon: Clock, title: 'Expiry Protection', desc: 'Automated 30/60/90d alerts' },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15 p-3.5 hover:bg-white/15 transition-colors"
                  >
                    <Icon className="w-5 h-5 text-[#d9f99d] mb-2" />
                    <p className="text-xs font-bold text-white">{feat.title}</p>
                    <p className="text-[11px] text-emerald-100/75 mt-0.5">{feat.desc}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="relative z-10 flex items-center justify-between text-xs text-emerald-100/70">
          <span>© {new Date().getFullYear()} PharmacyOS</span>
          <span>Your Trusted Pharmacy Management Partner</span>
        </div>
      </div>

      {/* Right Panel — Auth Card */}
      <div className="flex-1 flex flex-col items-center justify-center p-5 sm:p-8 lg:p-10">
        <div className="w-full max-w-[440px] space-y-5 animate-fade-in">
          {/* Mobile Brand Header */}
          <div className="lg:hidden flex items-center justify-center gap-2.5 mb-2">
            <div className="w-10 h-10 rounded-2xl bg-forest-800 flex items-center justify-center shadow-sm">
              <Cross className="w-5 h-5 text-white" fill="white" />
            </div>
            <div>
              <span className="block font-extrabold text-lg text-[#06322b] leading-none">
                PharmacyOS
              </span>
              <span className="text-[11px] text-[#64748b]">Manage · Care · Grow</span>
            </div>
          </div>

          {/* Card Container */}
          <div className="bg-white rounded-3xl border border-[#e2ebe7] shadow-card-lg p-6 sm:p-8 space-y-5">
            {/* Icon & Title */}
            <div className="text-center space-y-1.5">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-forest-800 mb-3">
                {mode === 'login' ? (
                  <ShieldCheck className="w-6 h-6" />
                ) : (
                  <UserPlus className="w-6 h-6" />
                )}
              </div>
              <h1 className="text-2xl font-extrabold text-[#0f172a] tracking-tight">
                {mode === 'login' ? 'Welcome Back!' : 'Create Your Account'}
              </h1>
              <p className="text-xs text-[#64748b]">
                {mode === 'login'
                  ? 'Sign in to continue to your PharmacyOS workspace'
                  : 'Register your pharmacy organization and owner account'}
              </p>
            </div>

            {/* Smooth Pill Tab Switcher */}
            <div className="flex p-1 bg-[#f1f5f3] rounded-full border border-[#e2ebe7]">
              <button
                type="button"
                id="auth-tab-login"
                onClick={() => switchMode('login')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-bold rounded-full transition-all duration-200 ${
                  mode === 'login'
                    ? 'bg-forest-800 text-white shadow-sm'
                    : 'text-[#64748b] hover:text-forest-800'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In
              </button>
              <button
                type="button"
                id="auth-tab-register"
                onClick={() => switchMode('register')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-bold rounded-full transition-all duration-200 ${
                  mode === 'register'
                    ? 'bg-forest-800 text-white shadow-sm'
                    : 'text-[#64748b] hover:text-forest-800'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                Register
              </button>
            </div>

            {/* Error Feedback */}
            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {mode === 'login' ? (
              <form id="login-form" onSubmit={handleLoginSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="login-identifier" className="text-xs font-semibold text-[#334155]">
                    Email or Username
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                    <input
                      id="login-identifier"
                      type="text"
                      required
                      autoComplete="username"
                      value={loginIdentifier}
                      onChange={(e) => setLoginIdentifier(e.target.value)}
                      placeholder="owner@pharmacy.com"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="login-password" className="text-xs font-semibold text-[#334155]">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      className={inputClass + ' pr-10'}
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-forest-700"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <Button
                  id="login-submit"
                  variant="primary"
                  size="lg"
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full !bg-forest-800 hover:!bg-forest-900 !text-white !rounded-xl !py-2.5 !text-sm"
                >
                  {isSubmitting ? 'Signing in...' : 'Sign In'}
                  {!isSubmitting && <ArrowRight className="w-4 h-4" />}
                </Button>

                <p className="text-center text-xs text-[#64748b] pt-1">
                  Don&apos;t have a pharmacy account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className="font-bold text-teal-700 hover:underline"
                  >
                    Create one now →
                  </button>
                </p>
              </form>
            ) : (
              <form id="register-form" onSubmit={handleRegisterSubmit} className="space-y-3">
                <div className="space-y-1">
                  <label htmlFor="reg-pharmacy" className="text-xs font-semibold text-[#334155]">
                    Pharmacy Name
                  </label>
                  <div className="relative">
                    <Building2 className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                    <input
                      id="reg-pharmacy"
                      type="text"
                      required
                      value={pharmacyName}
                      onChange={(e) => setPharmacyName(e.target.value)}
                      placeholder="e.g. Metro Care Pharmacy"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="reg-fullname" className="text-xs font-semibold text-[#334155]">
                    Owner Full Name
                  </label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                    <input
                      id="reg-fullname"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Dr. Abebe Bekele"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label htmlFor="reg-email" className="text-xs font-semibold text-[#334155]">
                      Email Address
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="owner@pharmacy.com"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#f8faf9] border border-[#dce3e0] rounded-xl text-[#0f172a] placeholder:text-[#94a3b8] focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-600 transition-all"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="reg-username" className="text-xs font-semibold text-[#334155]">
                      Username
                    </label>
                    <input
                      id="reg-username"
                      type="text"
                      required
                      minLength={3}
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="abebe_owner"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#f8faf9] border border-[#dce3e0] rounded-xl text-[#0f172a] placeholder:text-[#94a3b8] focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-600 transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="reg-password" className="text-xs font-semibold text-[#334155]">
                    Password (min 8 chars, upper, lower & number)
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                    <input
                      id="reg-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Create a strong password"
                      className={inputClass + ' pr-10'}
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-forest-700"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="reg-confirm-password" className="text-xs font-semibold text-[#334155]">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                    <input
                      id="reg-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm your password"
                      className={inputClass + ' pr-10'}
                    />
                    <button
                      type="button"
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-forest-700"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <Button
                  id="register-submit"
                  variant="primary"
                  size="lg"
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full !bg-forest-800 hover:!bg-forest-900 !text-white !rounded-xl !py-2.5 !text-sm mt-1"
                >
                  {isSubmitting ? 'Creating Pharmacy...' : 'Register Account'}
                </Button>

                <p className="text-center text-xs text-[#64748b] pt-1">
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="font-bold text-teal-700 hover:underline"
                  >
                    Sign in →
                  </button>
                </p>
              </form>
            )}

            <div className="pt-2 border-t border-[#edf1ef] space-y-2 text-center">
              <p className="text-[11px] text-[#64748b]">
                Applying for verified onboarding?{' '}
                <Link href="/register-pharmacy" className="font-bold text-teal-700 hover:underline">
                  Submit Pharmacy Application →
                </Link>
              </p>
              <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#64748b]">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Protected by HttpOnly Sessions &amp; Tenant RBAC</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
