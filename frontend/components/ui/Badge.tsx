import React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info' | 'outline';
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'default',
  className,
  ...props
}) => {
  const variants = {
    default: 'bg-[#f0f4ff] text-[#3b82f6] border-[#bfdbfe]',
    success: 'bg-[#f0fdf4] text-[#16a34a] border-[#bbf7d0]',
    warning: 'bg-[#fffbeb] text-[#d97706] border-[#fde68a]',
    danger:  'bg-[#fff1f2] text-[#dc2626] border-[#fecdd3]',
    info:    'bg-[#f0f9ff] text-[#0284c7] border-[#bae6fd]',
    outline: 'bg-transparent text-[#64748b] border-[#e2e8f0]',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border transition-colors',
        variants[variant],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
};
