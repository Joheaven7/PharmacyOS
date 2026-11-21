import React from 'react';
import { SearchX } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ title, description, action }) => (
  <div className="flex min-h-48 flex-col items-center justify-center px-6 py-10 text-center">
    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#e2e8f0] bg-[#f8faff]">
      <SearchX className="h-5 w-5 text-[#94a3b8]" />
    </div>
    <p className="text-sm font-bold text-[#1a1f36]">{title}</p>
    <p className="mt-1 max-w-sm text-xs leading-5 text-[#64748b]">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);
