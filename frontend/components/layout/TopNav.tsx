'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Bell, ChevronDown, LogOut, Menu, Search, Settings } from 'lucide-react';
import { fetchHealthStatus, HealthResponse } from '@/lib/apiClient';
import { useAuth } from '@/lib/authContext';

interface TopNavProps {
  onMenuToggle: () => void;
}

const pageTitles: Record<string, { title: string; section: string }> = {
  '/': { title: 'Dashboard', section: 'Overview' },
  '/medicines': { title: 'Medicines', section: 'Catalog' },
  '/inventory': { title: 'Inventory', section: 'Catalog & Stock' },
  '/expiry': { title: 'Expiry Management', section: 'Catalog & Stock' },
  '/pos': { title: 'Point of Sale', section: 'Operations' },
  '/purchasing': { title: 'Purchasing', section: 'Procurement' },
  '/suppliers': { title: 'Suppliers', section: 'Procurement' },
  '/sales': { title: 'Sales History', section: 'Operations' },
  '/returns': { title: 'Returns', section: 'Operations' },
  '/alerts': { title: 'Alerts', section: 'Inventory' },
  '/reports': { title: 'Reports', section: 'Management' },
  '/finance': { title: 'Finance', section: 'Management' },
  '/audit': { title: 'Audit Logs', section: 'Management' },
  '/users': { title: 'Staff & Permissions', section: 'Management' },
  '/import': { title: 'Data Import', section: 'Management' },
  '/settings': { title: 'Settings', section: 'Management' },
  '/platform': { title: 'Platform Admin', section: 'Global Control' },
  '/super-admin/pharmacies': { title: 'Pharmacy Management', section: 'Super Admin' },
  '/super-admin/pharmacies/requests': { title: 'Registration Requests', section: 'Super Admin' },
};

export const TopNav: React.FC<TopNavProps> = ({ onMenuToggle }) => {
  const { user, logout, hasPermission } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [alertCount, setAlertCount] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchHealthStatus().then(setHealth);

    if (!user || !hasPermission('inventory.view')) {
      setAlertCount(0);
      return;
    }

    const fetchAlertSummary = async () => {
      try {
        const res = await fetch('/api/alerts/summary');
        if (res.ok) {
          const json = await res.json();
          setAlertCount(json.data.summary.totalUnresolved);
        }
      } catch {
        // Non-blocking
      }
    };

    fetchAlertSummary();
    const interval = setInterval(fetchAlertSummary, 30000);
    return () => clearInterval(interval);
  }, [user, hasPermission]);

  useEffect(() => {
    setProfileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setProfileOpen(false);
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const getStatusDot = () => {
    if (!health) return <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-amber-400" />;
    if (health.status === 'ok') return <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />;
    return <span className="inline-block h-2 w-2 rounded-full bg-rose-500" />;
  };

  const getPrimaryRole = () => {
    if (user?.roles && user.roles.length > 0) return user.roles[0];
    if (user?.platformRole === 'PLATFORM_SUPER_ADMIN') return 'Super Admin';
    if (user?.platformRole === 'PLATFORM_SUPPORT') return 'Platform Support';
    return 'Staff';
  };

  const initials = user?.fullName
    ? user.fullName.split(' ').map((name) => name[0]).join('').toUpperCase().slice(0, 2)
    : 'U';
  const pageContext = pageTitles[pathname] || { title: 'PharmacyOS', section: 'Workspace' };

  const handleSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const query = searchQuery.trim();
    if (query) router.push(`/medicines?search=${encodeURIComponent(query)}`);
  };

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-[#e5ebe8] bg-white px-3 sm:px-5 lg:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onMenuToggle}
          aria-label="Open navigation"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#e2e8f0] text-[#64748b] hover:bg-[#f8faff] md:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="hidden min-w-0 sm:block">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#94a3b8]">{pageContext.section}</p>
          <h1 className="truncate text-sm font-bold text-[#1a1f36]">{pageContext.title}</h1>
        </div>

        <form onSubmit={handleSearchSubmit} className="relative hidden lg:block lg:w-72 xl:w-96">
          <label htmlFor="topnav-search" className="sr-only">Search medicines</label>
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
          <input
            id="topnav-search"
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search medicines, batches, SKU..."
            className="w-full rounded-xl border border-[#e2e8f0] bg-[#f8faff] py-2 pl-10 pr-4 text-sm text-[#1a1f36] placeholder:text-[#94a3b8] focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-100"
          />
        </form>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <div className="hidden items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-[#f8faff] px-3 py-1.5 text-xs font-medium text-[#64748b] md:flex">
          {getStatusDot()}
          <span>{!health ? 'Checking…' : health.status === 'ok' ? 'API Online' : 'API Degraded'}</span>
        </div>

        {hasPermission('inventory.view') && (
          <Link
            href="/alerts"
            id="topnav-alerts"
            aria-label={`Alerts${alertCount > 0 ? `, ${alertCount} unresolved` : ''}`}
            className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#e2e8f0] bg-[#f8faff] text-[#64748b] hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700"
          >
            <Bell className="h-4 w-4" />
            {alertCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white ring-2 ring-white">
                {alertCount}
              </span>
            )}
          </Link>
        )}

        <div ref={profileRef} className="relative border-l border-[#e2e8f0] pl-2 sm:pl-3">
          <button
            type="button"
            onClick={() => setProfileOpen((open) => !open)}
            aria-expanded={profileOpen}
            aria-haspopup="menu"
            className="flex items-center gap-2 rounded-xl py-1 pr-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300"
          >
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-forest-800 text-xs font-bold text-white">
          {initials}
        </div>
            <div className="hidden flex-col text-xs lg:flex">
              <span className="max-w-[120px] truncate font-semibold text-[#1a1f36]">{user?.fullName || 'User'}</span>
              <span className="text-[#94a3b8]">{user?.organizationName || 'Pharmacy'} · {getPrimaryRole()}</span>
            </div>
            <ChevronDown className="hidden h-4 w-4 text-[#94a3b8] lg:block" />
          </button>

          {profileOpen && (
            <div role="menu" className="absolute right-0 mt-2 w-64 overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-[0_12px_32px_rgba(15,23,42,0.12)]">
              <div className="border-b border-[#e2e8f0] px-4 py-3">
                <p className="truncate text-sm font-bold text-[#1a1f36]">{user?.fullName || 'User'}</p>
                <p className="truncate text-xs text-[#64748b]">{user?.email}</p>
              </div>
              {hasPermission('settings.view') && (
                <Link
                  role="menuitem"
                  href="/settings"
                  className="flex items-center gap-2 px-4 py-3 text-sm font-semibold text-[#475569] hover:bg-[#f8faff] hover:text-brand-700"
                >
                  <Settings className="h-4 w-4" />
                  Account settings
                </Link>
              )}
              <button
                type="button"
                role="menuitem"
                onClick={() => logout()}
                className="flex w-full items-center gap-2 px-4 py-3 text-sm font-semibold text-rose-600 hover:bg-rose-50"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
