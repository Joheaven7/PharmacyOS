'use client';

import React, { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AuthProvider, useAuth } from '@/lib/authContext';
import { QueryProvider } from '@/components/providers/QueryProvider';
import { Sidebar } from './Sidebar';
import { TopNav } from './TopNav';
import { Loader2 } from 'lucide-react';
import { setDefaultCurrency } from '@/lib/utils';

function AuthenticatedShell({ children }: { children: React.ReactNode }) {
  const { user, isLoading, hasPermission } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);

  const isPublicRoute = pathname === '/login' || pathname === '/register-pharmacy';

  useEffect(() => {
    if (!isLoading && !user && !isPublicRoute) {
      router.push('/login');
    }
  }, [isLoading, user, isPublicRoute, router]);

  useEffect(() => {
    setMobileNavigationOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!user || !hasPermission('settings.view')) return;
    fetch('/api/organization/profile')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        const currency = json?.data?.organization?.currency;
        if (currency) setDefaultCurrency(currency);
      })
      .catch(() => {
        // Non-blocking fallback to default currency
      });
  }, [user, hasPermission]);

  useEffect(() => {
    if (!mobileNavigationOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileNavigationOpen(false);
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileNavigationOpen]);

  if (isPublicRoute) {
    return <>{children}</>;
  }

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-[#f4f6f5] text-[#64748b] space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#0d7a5f] to-[#06322b] flex items-center justify-center shadow-glow">
          <Loader2 className="w-6 h-6 text-white animate-spin" />
        </div>
        <span className="text-sm font-medium text-[#64748b]">Loading PharmacyOS...</span>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[#f4f6f5]">
      <a
        href="#main-content"
        className="sr-only fixed left-4 top-3 z-[100] rounded-xl bg-white px-4 py-2 text-sm font-semibold text-brand-700 shadow-card focus:not-sr-only"
      >
        Skip to main content
      </a>
      <Sidebar
        mobileOpen={mobileNavigationOpen}
        onMobileClose={() => setMobileNavigationOpen(false)}
      />
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <TopNav onMenuToggle={() => setMobileNavigationOpen((open) => !open)} />
        <main id="main-content" tabIndex={-1} className="flex-1 overflow-y-auto p-4 sm:p-5 lg:p-7 focus:outline-none">
          <div className="max-w-[1400px] mx-auto animate-fade-in-up">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

export const Shell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <QueryProvider>
      <AuthProvider>
        <AuthenticatedShell>{children}</AuthenticatedShell>
      </AuthProvider>
    </QueryProvider>
  );
};
