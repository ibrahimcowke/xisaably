import type { CurrencyCode } from '../../types/domain';

export interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  name: string;
  decimals: number;
  symbolFirst: boolean;
}

export const CURRENCY_CONFIG: Record<CurrencyCode, CurrencyMeta> = {
  USD: { code: 'USD', symbol: '$', name: 'US Dollar', decimals: 2, symbolFirst: true },
  SOS: { code: 'SOS', symbol: 'Sh', name: 'Somali Shilling', decimals: 0, symbolFirst: false },
  KES: { code: 'KES', symbol: 'KSh ', name: 'Kenyan Shilling', decimals: 2, symbolFirst: true },
  ETB: { code: 'ETB', symbol: 'Br ', name: 'Ethiopian Birr', decimals: 2, symbolFirst: true },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro', decimals: 2, symbolFirst: true },
  GBP: { code: 'GBP', symbol: '£', name: 'British Pound', decimals: 2, symbolFirst: true },
  AED: { code: 'AED', symbol: 'AED ', name: 'UAE Dirham', decimals: 2, symbolFirst: true },
  SAR: { code: 'SAR', symbol: 'SAR ', name: 'Saudi Riyal', decimals: 2, symbolFirst: true },
};

/**
 * Convert a human-readable decimal amount (e.g. 10.50) into integer minor units (e.g. 1050).
 * Uses Math.round on string/scaled value to eliminate IEEE-754 float drift.
 */
export function toMinorUnits(amount: number | string, currency: CurrencyCode = 'USD'): number {
  const decimals = CURRENCY_CONFIG[currency].decimals;
  const factor = Math.pow(10, decimals);
  const numeric = typeof amount === 'string' ? parseFloat(amount.replace(/,/g, '')) : amount;
  if (!Number.isFinite(numeric)) return 0;
  return Math.round((numeric + Number.EPSILON) * factor);
}

/**
 * Convert integer minor units back to major decimal number for inputs/charts.
 */
export function fromMinorUnits(minorUnits: number, currency: CurrencyCode = 'USD'): number {
  const decimals = CURRENCY_CONFIG[currency].decimals;
  const factor = Math.pow(10, decimals);
  return minorUnits / factor;
}

/**
 * Safe integer multiplication of minor unit price by a quantity (which may be fractional like 2.5 kg).
 */
export function multiplyMinor(unitMinor: number, quantity: number): number {
  if (!Number.isFinite(unitMinor) || !Number.isFinite(quantity)) return 0;
  return Math.round(unitMinor * quantity);
}

/**
 * Sum an array of integer minor units safely.
 */
export function sumMinor(values: number[]): number {
  let total = 0;
  for (const v of values) {
    total += Math.trunc(v || 0);
  }
  return total;
}

/**
 * Format integer minor units into a clean localized currency string.
 */
export function formatMoney(
  minorUnits: number,
  currency: CurrencyCode = 'USD',
  options?: { showSign?: boolean; compact?: boolean }
): string {
  const meta = CURRENCY_CONFIG[currency];
  const isNegative = minorUnits < 0;
  const absMinor = Math.abs(minorUnits);
  const value = fromMinorUnits(absMinor, currency);

  let formattedNumber: string;
  if (options?.compact && value >= 1000) {
    formattedNumber = new Intl.NumberFormat('en-US', {
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(value);
  } else {
    formattedNumber = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: meta.decimals,
      maximumFractionDigits: meta.decimals,
    }).format(value);
  }

  const withSymbol = meta.symbolFirst
    ? `${meta.symbol}${formattedNumber}`
    : `${formattedNumber} ${meta.symbol}`;

  if (isNegative) return `-${withSymbol}`;
  if (options?.showSign && minorUnits > 0) return `+${withSymbol}`;
  return withSymbol;
}

/**
 * Calculate percentage change between current and previous minor unit totals.
 */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) {
    return current === 0 ? 0 : null;
  }
  return Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;
}
