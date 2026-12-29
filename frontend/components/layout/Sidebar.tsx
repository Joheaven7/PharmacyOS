'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Pill,
  Boxes,
  ShoppingCart,
  Truck,
  Building2,
  RotateCcw,
  BellRing,
  CalendarClock,
  BarChart3,
  Wallet,
  FileText,
  Settings,
  ShieldCheck,
  UploadCloud,
  LogOut,
  Cross,
  ChevronRight,
  ChevronLeft,
  X,
  UserCog,
  Crown,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/authContext';

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  requiredPermission?: string;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const navGroups: NavGroup[] = [
  {
    label: 'Operations',
    items: [
      { name: 'Dashboard', href: '/', icon: LayoutDashboard },
      { name: 'Point of Sale', href: '/pos', icon: ShoppingCart, requiredPermission: 'sales.create' },
      { name: 'Sales History', href: '/sales', icon: FileText, requiredPermission: 'sales.view' },
      { name: 'Returns', href: '/returns', icon: RotateCcw, requiredPermission: 'sales.return' },
    ],
  },
  {
    label: 'Catalog & Inventory',
    items: [
      { name: 'Medicines', href: '/medicines', icon: Pill, requiredPermission: 'products.view' },
      { name: 'Inventory', href: '/inventory', icon: Boxes, requiredPermission: 'inventory.view' },
      { name: 'Expiry Management', href: '/expiry', icon: CalendarClock, requiredPermission: 'inventory.view' },
      { name: 'Alerts', href: '/alerts', icon: BellRing, requiredPermission: 'inventory.view' },
    ],
  },
  {
    label: 'Purchasing',
    items: [
      { name: 'Purchasing', href: '/purchasing', icon: Truck, requiredPermission: 'purchases.view' },
      { name: 'Suppliers', href: '/suppliers', icon: Building2, requiredPermission: 'purchases.view' },
    ],
  },
  {
    label: 'Management',
    items: [
      { name: 'Reports', href: '/reports', icon: BarChart3, requiredPermission: 'reports.view' },
      { name: 'Finance', href: '/finance', icon: Wallet, requiredPermission: 'finance.view' },
      { name: 'Audit Logs', href: '/audit', icon: ShieldCheck, requiredPermission: 'settings.manage' },
      { name: 'Staff Accounts', href: '/users', icon: UserCog, requiredPermission: 'users.view' },
      { name: 'Data Import', href: '/import', icon: UploadCloud, requiredPermission: 'products.create' },
      { name: 'Settings', href: '/settings', icon: Settings, requiredPermission: 'settings.view' },
    ],
  },
];

interface SidebarProps {
  mobileOpen: boolean;
  onMobileClose: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ mobileOpen, onMobileClose }) => {
  const pathname = usePathname();
  const { logout, hasPermission, user } = useAuth();
  const [collapsed, setCollapsed] = useState(false);

  const hasPlatformAccess =
    user?.platformRole === 'PLATFORM_SUPER_ADMIN' || user?.platformRole === 'PLATFORM_SUPPORT';

  const visibleGroups = [
    ...(hasPlatformAccess
      ? [
          {
            label: 'Global Platform',
            items: [
              { name: 'Platform Overview', href: '/platform', icon: Crown },
              { name: 'Pharmacy Management', href: '/super-admin/pharmacies', icon: Building2 },
              { name: 'Registration Requests', href: '/super-admin/pharmacies/requests', icon: FileText },
            ],
          },
        ]
      : []),
    ...navGroups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => {
          if (!item.requiredPermission) return Boolean(user);
          return Boolean(user) && hasPermission(item.requiredPermission);
        }),
      }))
      .filter((group) => group.items.length > 0),
  ];

  const renderContent = (isMobile = false) => (
    <>
      <div className="flex items-center justify-between h-16 px-3 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="flex items-center justify-center w-10 h-10 rounded-2xl bg-white/15 backdrop-blur-sm shrink-0">
            <Cross className="w-5 h-5 text-white" fill="white" />
          </div>
          {(isMobile || !collapsed) && (
            <div className="flex flex-col min-w-0 overflow-hidden">
              <span className="font-extrabold text-white text-sm tracking-tight leading-tight whitespace-nowrap">
                PharmacyOS
              </span>
              <span className="text-emerald-200/75 text-[10px] font-medium whitespace-nowrap">
                Manage · Care · Grow
              </span>
            </div>
          )}
        </div>

        {isMobile ? (
          <button
            type="button"
            onClick={onMobileClose}
            aria-label="Close navigation"
            className="flex items-center justify-center w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            className="flex items-center justify-center w-7 h-7 rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors shrink-0"
          >
            {collapsed
              ? <ChevronRight className="w-3.5 h-3.5" />
              : <ChevronLeft className="w-3.5 h-3.5" />}
          </button>
        )}
      </div>

      <nav aria-label="Primary navigation" className="flex-1 flex flex-col gap-3 py-3 px-2 overflow-y-auto overflow-x-hidden">
        {visibleGroups.map((group) => (
          <div key={group.label} className="space-y-0.5">
            {(isMobile || !collapsed) && (
              <p className="px-3 pb-1 pt-1 text-[10px] font-bold uppercase tracking-widest text-white/45">
                {group.label}
              </p>
            )}
            {group.items.map((item) => {
              const isActive = pathname === item.href;
              const Icon = item.icon;

              return (
                <Link
                  key={item.name}
                  href={item.href}
                  title={!isMobile && collapsed ? item.name : undefined}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={isMobile ? onMobileClose : undefined}
                  className={cn(
                    'group flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-150 overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300/70',
                    isActive
                      ? 'bg-[#d9f99d] text-[#06322b] shadow-sm'
                      : 'text-emerald-50/75 hover:text-white hover:bg-white/10'
                  )}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  {(isMobile || !collapsed) && (
                    <span className="text-sm font-semibold whitespace-nowrap truncate">
                      {item.name}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="px-2 pb-4 border-t border-white/10 pt-2">
        <button
          type="button"
          onClick={() => logout()}
          title={!isMobile && collapsed ? 'Logout' : undefined}
          aria-label="Logout"
          className={cn(
            'group w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-white/70 hover:text-white hover:bg-white/12 transition-colors overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70'
          )}
        >
          <LogOut className="w-5 h-5 shrink-0" />
          {(isMobile || !collapsed) && (
            <span className="text-sm font-semibold whitespace-nowrap">Logout</span>
          )}
        </button>
      </div>
    </>
  );

  return (
    <>
      <aside
        className={cn(
          'relative hidden md:flex flex-col min-h-screen z-30 select-none',
          'bg-gradient-to-b from-[#06322b] via-[#052a24] to-[#041f1b]',
          'shadow-[4px_0_24px_0_rgba(4,31,27,0.18)] border-r border-white/5',
          'transition-[width] duration-200 ease-in-out',
          collapsed ? 'w-[72px]' : 'w-[244px]'
        )}
      >
        {renderContent(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm"
            onClick={onMobileClose}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            className="relative flex h-full w-[280px] max-w-[85vw] flex-col bg-gradient-to-b from-[#06322b] to-[#041f1b] shadow-2xl"
          >
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
};
