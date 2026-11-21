import type { Metadata } from 'next';
import './globals.css';
import { Shell } from '@/components/layout/Shell';

export const metadata: Metadata = {
  title: 'PharmacyOS — Pharmacy Management & POS Platform',
  description: 'Production-oriented multi-tenant pharmacy inventory, sales, FEFO expiry tracking, and analytics platform.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-[#f0f4ff] text-[#1a1f36] antialiased">
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
