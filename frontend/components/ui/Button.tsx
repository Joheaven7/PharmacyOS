import React from 'react';
import { cn } from '@/lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', children, ...props }, ref) => {
    const variants = {
      primary:   'bg-brand-600 hover:bg-brand-700 text-white shadow-glow-sm border-transparent',
      secondary: 'bg-brand-50 hover:bg-brand-100 text-brand-800 border-brand-200',
      outline:   'bg-white hover:bg-[#f4f7f6] text-[#0f172a] border-[#dce3e0]',
      ghost:     'bg-transparent hover:bg-[#eef3f1] text-[#64748b] hover:text-brand-700 border-transparent',
      danger:    'bg-rose-600 hover:bg-rose-700 text-white border-transparent',
    };

    const sizes = {
      sm: 'px-3 py-1.5 text-xs font-semibold rounded-xl',
      md: 'px-4 py-2 text-sm font-semibold rounded-xl',
      lg: 'px-5 py-2.5 text-base font-semibold rounded-2xl',
    };

    return (
      <button
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center gap-2 border transition-all duration-150 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
