import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

let activeCurrencyCode = 'ETB';

export function setDefaultCurrency(currency?: string | null): void {
  if (currency && /^[A-Z]{3}$/.test(currency.trim().toUpperCase())) {
    activeCurrencyCode = currency.trim().toUpperCase();
  }
}

export function getDefaultCurrency(): string {
  return activeCurrencyCode;
}

export function formatCurrency(amount: number, currency?: string): string {
  const code = (currency || activeCurrencyCode || 'ETB').trim().toUpperCase();
  const numericAmount = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(numericAmount);
  } catch {
    return `${code} ${numericAmount.toFixed(2)}`;
  }
}
