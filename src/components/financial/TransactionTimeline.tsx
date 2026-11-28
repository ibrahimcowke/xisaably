import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Landmark,
  Package,
  Receipt,
  RotateCcw,
  ShoppingBag,
} from 'lucide-react';
import { formatDisplayDate, formatTime } from '../../lib/formatting/date';
import { formatMoney } from '../../lib/formatting/money';
import type { CurrencyCode, Transaction, TransactionType } from '../../types/domain';
import { StatusBadge } from '../ui/Primitives';

function getTxMeta(type: TransactionType) {
  switch (type) {
    case 'sale':
      return {
        label: 'Sale',
        icon: <Receipt className="w-4 h-4" />,
        sign: '+',
        color: 'text-[var(--success)]',
        bg: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
      };
    case 'customer_payment':
      return {
        label: 'Customer Payment',
        icon: <ArrowDownLeft className="w-4 h-4" />,
        sign: '+',
        color: 'text-[var(--success)]',
        bg: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
      };
    case 'purchase':
      return {
        label: 'Purchase',
        icon: <ShoppingBag className="w-4 h-4" />,
        sign: '-',
        color: 'text-[var(--text)]',
        bg: 'bg-slate-500/10 text-slate-700 dark:text-slate-300',
      };
    case 'vendor_payment':
      return {
        label: 'Vendor Payment',
        icon: <ArrowUpRight className="w-4 h-4" />,
        sign: '-',
        color: 'text-[var(--danger)]',
        bg: 'bg-red-500/10 text-red-700 dark:text-red-300',
      };
    case 'expense':
      return {
        label: 'Expense',
        icon: <ArrowUpRight className="w-4 h-4" />,
        sign: '-',
        color: 'text-[var(--danger)]',
        bg: 'bg-red-500/10 text-red-700 dark:text-red-300',
      };
    case 'transfer':
      return {
        label: 'Transfer',
        icon: <ArrowLeftRight className="w-4 h-4" />,
        sign: '',
        color: 'text-[var(--text-secondary)]',
        bg: 'bg-sky-500/10 text-sky-700 dark:text-sky-300',
      };
    case 'capital_investment':
      return {
        label: 'Capital Added',
        icon: <Landmark className="w-4 h-4" />,
        sign: '+',
        color: 'text-[var(--primary)]',
        bg: 'bg-[var(--primary-soft)] text-[var(--primary)]',
      };
    case 'owner_withdrawal':
      return {
        label: 'Owner Withdrawal',
        icon: <Landmark className="w-4 h-4" />,
        sign: '-',
        color: 'text-[var(--warning)]',
        bg: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
      };
    case 'customer_return':
    case 'vendor_return':
      return {
        label: type === 'customer_return' ? 'Customer Return' : 'Vendor Return',
        icon: <RotateCcw className="w-4 h-4" />,
        sign: '',
        color: 'text-[var(--warning)]',
        bg: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
      };
    default:
      return {
        label: 'Stock Adjustment',
        icon: <Package className="w-4 h-4" />,
        sign: '',
        color: 'text-[var(--text-secondary)]',
        bg: 'bg-zinc-500/10 text-zinc-700 dark:text-zinc-300',
      };
  }
}

export function TransactionTimeline({
  transactions,
  currency,
  onSelect,
}: {
  transactions: Transaction[];
  currency: CurrencyCode;
  onSelect?: (tx: Transaction) => void;
}) {
  return (
    <div className="divide-y divide-[var(--border)]">
      {transactions.map((tx) => {
        const meta = getTxMeta(tx.type);
        const title =
          tx.customerName ||
          tx.vendorName ||
          (tx.type === 'transfer'
            ? `${tx.accountName || 'Account'} → ${tx.toAccountName || 'Account'}`
            : tx.notes || meta.label);

        return (
          <div
            key={tx.id}
            onClick={onSelect ? () => onSelect(tx) : undefined}
            className={`flex items-center justify-between gap-3 py-3 px-2 -mx-2 rounded-xl transition-colors ${
              onSelect ? 'hover:bg-[var(--surface-elevated)] cursor-pointer' : ''
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${meta.bg}`}>
                {meta.icon}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-[var(--text)] truncate">{title}</span>
                  <span className="text-[11px] font-mono-num text-[var(--text-muted)] shrink-0">
                    {tx.referenceNumber}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)] mt-0.5">
                  <span>{meta.label}</span>
                  <span>•</span>
                  <span>{formatDisplayDate(tx.date)}</span>
                  <span className="hidden sm:inline">• {formatTime(tx.createdAt)}</span>
                </div>
              </div>
            </div>

            <div className="text-end shrink-0">
              <div className={`text-sm font-semibold tabular-nums ${meta.color}`}>
                {meta.sign}
                {formatMoney(tx.total, currency)}
              </div>
              <div className="mt-0.5">
                <StatusBadge status={tx.status} />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
