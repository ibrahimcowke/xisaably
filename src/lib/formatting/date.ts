export type DateRangePreset =
  | 'today'
  | 'yesterday'
  | 'this_week'
  | 'this_month'
  | 'last_month'
  | 'all'
  | 'custom';

export function toISODate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDisplayDate(isoDate: string, locale = 'en-US'): string {
  if (!isoDate) return '';
  const parts = isoDate.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return isoDate;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(dt);
}

export function formatTime(isoDateTime: string, locale = 'en-US'): string {
  const dt = new Date(isoDateTime);
  if (isNaN(dt.getTime())) return '';
  return new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
  }).format(dt);
}

export function getGreetingKey(date: Date = new Date()): 'greeting.morning' | 'greeting.afternoon' | 'greeting.evening' {
  const hour = date.getHours();
  if (hour < 12) return 'greeting.morning';
  if (hour < 17) return 'greeting.afternoon';
  return 'greeting.evening';
}

export function getPresetDateRange(preset: DateRangePreset, reference: Date = new Date()): { from: string; to: string } {
  const today = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate());
  const todayStr = toISODate(today);

  switch (preset) {
    case 'today':
      return { from: todayStr, to: todayStr };
    case 'yesterday': {
      const y = new Date(today);
      y.setDate(y.getDate() - 1);
      const yStr = toISODate(y);
      return { from: yStr, to: yStr };
    }
    case 'this_week': {
      const start = new Date(today);
      const day = start.getDay();
      const diff = day === 0 ? 6 : day - 1; // Monday start
      start.setDate(start.getDate() - diff);
      return { from: toISODate(start), to: todayStr };
    }
    case 'this_month': {
      const start = new Date(today.getFullYear(), today.getMonth(), 1);
      return { from: toISODate(start), to: todayStr };
    }
    case 'last_month': {
      const start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const end = new Date(today.getFullYear(), today.getMonth(), 0);
      return { from: toISODate(start), to: toISODate(end) };
    }
    case 'all':
    default:
      return { from: '2000-01-01', to: '2099-12-31' };
  }
}

export function getPreviousMonthRange(reference: Date = new Date()): { from: string; to: string } {
  return getPresetDateRange('last_month', reference);
}

export function daysBetween(fromIso: string, toIso: string = toISODate()): number {
  const a = new Date(fromIso.slice(0, 10));
  const b = new Date(toIso.slice(0, 10));
  if (isNaN(a.getTime()) || isNaN(b.getTime())) return 0;
  return Math.max(0, Math.floor((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24)));
}

export type AgingBucket = '0_30' | '31_60' | '61_90' | '90_plus';

export function getAgingBucket(days: number): AgingBucket {
  if (days <= 30) return '0_30';
  if (days <= 60) return '31_60';
  if (days <= 90) return '61_90';
  return '90_plus';
}
