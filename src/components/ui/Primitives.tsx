import React, { useEffect } from 'react';
import { AlertCircle, Search, X } from 'lucide-react';
import type { TransactionStatus } from '../../types/domain';
import { useI18n } from '../../app/providers/I18nProvider';

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6 no-print">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text)] truncate">{title}</h1>
        {subtitle && <p className="text-sm text-[var(--text-secondary)] mt-0.5">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function MetricCard({
  label,
  value,
  subvalue,
  tone = 'neutral',
  icon,
  onClick,
}: {
  label: string;
  value: string;
  subvalue?: string;
  tone?: 'neutral' | 'primary' | 'success' | 'warning' | 'danger';
  icon?: React.ReactNode;
  onClick?: () => void;
}) {
  const toneRing =
    tone === 'primary'
      ? 'border-[var(--border)] bg-[var(--surface)] shadow-[0_1px_2px_rgba(15,23,42,0.04)]'
      : 'border-[var(--border)] bg-[var(--surface)] shadow-[0_1px_2px_rgba(15,23,42,0.04)]';

  const valueColor =
    tone === 'success'
      ? 'text-[var(--success)]'
      : tone === 'warning'
      ? 'text-[var(--warning)]'
      : tone === 'danger'
      ? 'text-[var(--danger)]'
      : tone === 'primary'
      ? 'text-[var(--primary)]'
      : 'text-[var(--text)]';

  const Tag = onClick ? 'button' : 'div';

  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`group w-full text-start rounded-[6px] border p-3.5 transition-colors ${toneRing} ${
        onClick ? 'hover:border-[var(--border-strong)] cursor-pointer' : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          {label}
        </span>
        {icon && (
          <span className="w-6 h-6 rounded-[6px] bg-[var(--surface-elevated)] border border-[var(--border)] flex items-center justify-center text-[var(--text-muted)]">
            {icon}
          </span>
        )}
      </div>
      <div className={`text-lg sm:text-xl font-bold tabular-nums tracking-tight ${valueColor}`}>
        {value}
      </div>
      {subvalue && <div className="text-xs text-[var(--text-muted)] mt-1 leading-snug">{subvalue}</div>}
    </Tag>
  );
}

export function FinancialCard({
  title,
  subtitle,
  action,
  children,
  className = '',
}: {
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-[6px] border border-[var(--border)] bg-[var(--surface)] shadow-[0_1px_2px_rgba(15,23,42,0.04)] p-4 ${className}`}
    >
      {(title || action) && (
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            {title && <h2 className="text-base font-semibold text-[var(--text)]">{title}</h2>}
            {subtitle && <p className="text-xs text-[var(--text-secondary)] mt-0.5">{subtitle}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function StatusBadge({ status }: { status: TransactionStatus | 'low_stock' | 'healthy' | 'good' | 'moderate' | 'low' | 'strong' | 'attention' }) {
  const { t } = useI18n();
  const styles: Record<string, string> = {
    paid: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
    healthy: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
    good: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
    strong: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
    low: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
    partially_paid: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/20',
    moderate: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/20',
    low_stock: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/20',
    credit: 'bg-orange-500/12 text-orange-700 dark:text-orange-300 border-orange-500/20',
    overdue: 'bg-red-500/12 text-red-700 dark:text-red-300 border-red-500/20',
    attention: 'bg-red-500/12 text-red-700 dark:text-red-300 border-red-500/20',
    returned: 'bg-slate-500/12 text-slate-700 dark:text-slate-300 border-slate-500/20',
    partially_returned: 'bg-slate-500/12 text-slate-700 dark:text-slate-300 border-slate-500/20',
    cancelled: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20',
    draft: 'bg-zinc-500/12 text-zinc-600 dark:text-zinc-300 border-zinc-500/20',
    sent: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/20',
  };

  const label =
    status === 'low_stock'
      ? t('status.lowStock')
      : t(`status.${status}`, status.replace(/_/g, ' '));

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border capitalize ${
        styles[status] || styles.draft
      }`}
    >
      {label}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-4 rounded-[6px] border border-dashed border-[var(--border-strong)] bg-[var(--surface-elevated)]">
      <div className="w-10 h-10 rounded-[6px] bg-[var(--surface)] border border-[var(--border)] text-[var(--primary)] flex items-center justify-center mb-3">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-[var(--text)]">{title}</h3>
      <p className="text-sm text-[var(--text-secondary)] max-w-sm mt-1 mb-4">{description}</p>
      {action}
    </div>
  );
}

export function LoadingState({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3 animate-pulse">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-16 rounded-2xl bg-[var(--border)]/50 border border-[var(--border)]"
        />
      ))}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  const { t } = useI18n();
  return (
    <div className="flex items-start gap-3 p-4 rounded-2xl border border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300">
      <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
      <div className="flex-1 text-sm">
        <p className="font-medium">{message || t('common.errorFriendly')}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-2 text-xs font-semibold underline hover:opacity-80"
          >
            Try again
          </button>
        )}
      </div>
    </div>
  );
}

export function SearchBar({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="relative">
      <Search className="w-4 h-4 text-[var(--text-muted)] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full h-9 ps-9 pe-3 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--primary)]"
      />
    </div>
  );
}

export function Dialog({
  open,
  onClose,
  title,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="fixed inset-0 no-print" onClick={onClose} />
      <div
        className={`relative w-full ${maxWidth} max-h-[90dvh] overflow-y-auto overscroll-contain rounded-t-[10px] sm:rounded-[8px] border border-[var(--border)] bg-[var(--surface)] shadow-md animate-sheet-up sm:animate-fade-slide`}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-4 py-3 border-b border-[var(--border)] bg-[var(--surface)] no-print">
          <h3 className="text-sm font-semibold text-[var(--text)]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 sm:p-5 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-5">{children}</div>
      </div>
    </div>
  );
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}) {
  const base =
    'inline-flex items-center justify-center gap-1.5 font-medium rounded-[6px] transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 disabled:opacity-50 disabled:pointer-events-none cursor-pointer';
  const variants = {
    primary: 'bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] shadow-xs',
    secondary:
      'border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-elevated)]',
    ghost: 'text-[var(--text-secondary)] hover:bg-[var(--border)]/40 hover:text-[var(--text)]',
    danger: 'bg-[var(--danger)] text-white hover:opacity-90',
  };
  const sizes = {
    sm: 'h-8 px-3 text-xs',
    md: 'h-10 px-4 text-sm',
    lg: 'h-12 px-5 text-base',
  };
  return (
    <button className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} {...rest}>
      {children}
    </button>
  );
}
