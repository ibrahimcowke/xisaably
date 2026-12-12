import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BellRing,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import {
  CATEGORIES_CHANGED_EVENT,
  getAllExpenseCategories,
  getAllIncomeCategories,
} from '../services/database/customCategories';
import {
  PERSONAL_EXPENSE_CATEGORIES,
  PERSONAL_INCOME_CATEGORIES,
} from '../services/database/seedPersonal';
import type { Account } from '../types/domain';
import { isMobileWalletType } from '../lib/accounting/walletTypes';
import { resolveCounterparty } from './counterpartyMapper';
import type { UntaggedAlertItem, WalletProvider } from './types';

interface QuickTagSheetProps {
  item: UntaggedAlertItem;
  totalQueued: number;
  accounts: Account[];
  defaultCurrency: string;
  onSave: (data: {
    item: UntaggedAlertItem;
    kind: 'income' | 'expense';
    amount: number;
    title: string;
    category: string;
    accountId: string;
    notes: string;
    autoTagFuture: boolean;
  }) => Promise<void>;
  onSkip: (id: string) => void;
  onLater: () => void;
}

const PROVIDER_META: Record<WalletProvider, { label: string; badgeClass: string }> = {
  SALAAM_BANK: {
    label: 'Salaam Bank',
    badgeClass: 'bg-teal-500/15 text-teal-600 dark:text-teal-400 border-teal-500/30',
  },
  EVC_PLUS: {
    label: 'EVC Plus',
    badgeClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
  },
  JEEB: {
    label: 'JEEB',
    badgeClass: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30',
  },
  EDAHAB: {
    label: 'eDahab',
    badgeClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
  },
  UNKNOWN: {
    label: 'Mobile Wallet',
    badgeClass: 'bg-[var(--primary-soft)] text-[var(--primary)] border-[var(--primary)]/30',
  },
};

function matchDefaultAccount(provider: WalletProvider, accounts: Account[]): string {
  if (accounts.length === 0) return '';
  if (provider === 'SALAAM_BANK') {
    const salaam = accounts.find((a) => a.name.toLowerCase().includes('salaam'));
    if (salaam) return salaam.id;
    const bank = accounts.find((a) => a.type === 'bank');
    if (bank) return bank.id;
  }
  const providerType = provider === 'EVC_PLUS' ? 'evc_plus' : provider === 'JEEB' ? 'jeeb' : provider === 'EDAHAB' ? 'edahab' : '';
  if (providerType) {
    const byType = accounts.find((a) => a.type === providerType);
    if (byType) return byType.id;
  }
  const needle =
    provider === 'EVC_PLUS'
      ? 'evc'
      : provider === 'JEEB'
        ? 'jeeb'
        : provider === 'EDAHAB'
          ? 'edahab'
          : '';
  if (needle) {
    const found = accounts.find((a) => a.name.toLowerCase().includes(needle));
    if (found) return found.id;
  }
  const mobileAcc = accounts.find((a) => isMobileWalletType(a.type));
  return mobileAcc?.id || accounts[0].id;
}

function guessCategoryFromAlert(text: string, kind: 'income' | 'expense'): string {
  const lower = text.toLowerCase();
  if (kind === 'income') {
    if (/\b(salary|payroll|mushahar)\b/i.test(lower)) return 'Salary';
    if (/\b(freelance|client|project)\b/i.test(lower)) return 'Freelance';
    if (/\b(rent|kira)\b/i.test(lower)) return 'Rental';
    if (/\b(refund|return)\b/i.test(lower)) return 'Refunds';
    if (/\b(gift|hadiyad)\b/i.test(lower)) return 'Gift';
    return PERSONAL_INCOME_CATEGORIES[0];
  }
  if (/\b(coffee|tea|shaah|qaxwo|cafe)\b/i.test(lower)) return 'Coffee & Tea';
  if (/\b(lunch|dinner|breakfast|food|restaurant|qado|casho)\b/i.test(lower)) return 'Food & Dining';
  if (/\b(grocery|groceries|supermarket|market|raashin)\b/i.test(lower)) return 'Groceries';
  if (/\b(rent|house|kira)\b/i.test(lower)) return 'Housing & Rent';
  if (/\b(airtime|topup|top-up|data|hormuud|somtel|wifi|internet)\b/i.test(lower)) return 'Internet & Phone';
  if (/\b(fuel|taxi|bajaj|bus|transport|uber)\b/i.test(lower)) return 'Transport & Fuel';
  if (/\b(pharmacy|medicine|clinic|hospital|doctor|dawo)\b/i.test(lower)) return 'Pharmacy';
  if (/\b(electric|water|utility|koronto|biyo)\b/i.test(lower)) return 'Utilities';
  return PERSONAL_EXPENSE_CATEGORIES[0];
}

export function QuickTagSheet({
  item,
  totalQueued,
  accounts,
  defaultCurrency,
  onSave,
  onSkip,
  onLater,
}: QuickTagSheetProps) {
  const { parsed } = item;
  const initialKind: 'income' | 'expense' = parsed.direction === 'IN' ? 'income' : 'expense';

  const matchedRule = useMemo(
    () => resolveCounterparty(parsed.counterpartyPhone || parsed.counterpartyName),
    [parsed.counterpartyPhone, parsed.counterpartyName]
  );

  const [kind, setKind] = useState<'income' | 'expense'>(initialKind);
  const [amountStr, setAmountStr] = useState<string>(
    parsed.amount !== null && parsed.amount > 0 ? String(parsed.amount) : ''
  );
  const [title, setTitle] = useState<string>(
    matchedRule?.displayName ||
      parsed.counterpartyName ||
      parsed.counterpartyPhone ||
      `${PROVIDER_META[parsed.provider].label} ${initialKind === 'income' ? 'Receipt' : 'Payment'}`
  );
  const [category, setCategory] = useState<string>(() =>
    matchedRule?.category || guessCategoryFromAlert(`${parsed.title} ${parsed.rawText}`, initialKind)
  );
  const [accountId, setAccountId] = useState<string>(() =>
    matchDefaultAccount(parsed.provider, accounts)
  );
  const [notes, setNotes] = useState<string>(
    parsed.referenceId ? `Ref: ${parsed.referenceId}` : ''
  );
  const [autoTagFuture, setAutoTagFuture] = useState<boolean>(
    Boolean(parsed.counterpartyPhone || parsed.counterpartyName)
  );
  const [showRaw, setShowRaw] = useState<boolean>(
    parsed.amount === null || parsed.direction === 'UNKNOWN'
  );
  const [saving, setSaving] = useState<boolean>(false);

  useEffect(() => {
    const nextKind: 'income' | 'expense' = parsed.direction === 'IN' ? 'income' : 'expense';
    const rule = resolveCounterparty(parsed.counterpartyPhone || parsed.counterpartyName);
    setKind(nextKind);
    setAmountStr(parsed.amount !== null && parsed.amount > 0 ? String(parsed.amount) : '');
    setTitle(
      rule?.displayName ||
        parsed.counterpartyName ||
        parsed.counterpartyPhone ||
        `${PROVIDER_META[parsed.provider].label} ${nextKind === 'income' ? 'Receipt' : 'Payment'}`
    );
    setCategory(
      rule?.category || guessCategoryFromAlert(`${parsed.title} ${parsed.rawText}`, nextKind)
    );
    setAccountId(matchDefaultAccount(parsed.provider, accounts));
    setNotes(parsed.referenceId ? `Ref: ${parsed.referenceId}` : '');
    setAutoTagFuture(Boolean(parsed.counterpartyPhone || parsed.counterpartyName));
    setShowRaw(parsed.amount === null || parsed.direction === 'UNKNOWN');
  }, [item.id, parsed, accounts]);

  const [catVersion, setCatVersion] = useState(0);
  useEffect(() => {
    const sync = () => setCatVersion((v) => v + 1);
    window.addEventListener(CATEGORIES_CHANGED_EVENT, sync);
    return () => window.removeEventListener(CATEGORIES_CHANGED_EVENT, sync);
  }, []);

  const categories = useMemo(() => {
    void catVersion;
    return kind === 'income' ? getAllIncomeCategories() : getAllExpenseCategories();
  }, [kind, catVersion]);

  useEffect(() => {
    if (!categories.includes(category)) {
      setCategory(categories[0]);
    }
  }, [categories, category]);

  const meta = PROVIDER_META[parsed.provider];
  const parsedAmount = Number(amountStr);
  const canSave = Number.isFinite(parsedAmount) && parsedAmount > 0 && Boolean(accountId) && !saving;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    setSaving(true);
    try {
      await onSave({
        item,
        kind,
        amount: parsedAmount,
        title: title.trim() || category,
        category,
        accountId,
        notes: notes.trim(),
        autoTagFuture,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4 no-print">
      <div className="w-full sm:max-w-lg max-h-[92dvh] rounded-t-3xl sm:rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl flex flex-col overflow-hidden animate-sheet-up">
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-[var(--border)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center shrink-0">
              <BellRing className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display font-bold text-sm text-[var(--text)]">
                  Tag Wallet Alert
                </h2>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold ${meta.badgeClass}`}
                >
                  <Smartphone className="w-2.5 h-2.5" />
                  {meta.label}
                </span>
                {totalQueued > 1 && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--surface-elevated)] border border-[var(--border)] text-[var(--text-muted)]">
                    1 of {totalQueued}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] truncate">
                {new Date(parsed.timestamp || Date.now()).toLocaleString()}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onLater}
            aria-label="Minimize for later"
            className="w-8 h-8 rounded-full flex items-center justify-center border border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text)] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 space-y-3.5">
          {/* Sent / Received Toggle */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/70">
            <button
              type="button"
              onClick={() => setKind('expense')}
              className={`h-9 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                kind === 'expense'
                  ? 'bg-[var(--danger)] text-white shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
              }`}
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
              Sent (Cash Out)
            </button>
            <button
              type="button"
              onClick={() => setKind('income')}
              className={`h-9 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                kind === 'income'
                  ? 'bg-[var(--success)] text-white shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
              }`}
            >
              <ArrowDownLeft className="w-3.5 h-3.5" />
              Received (Cash In)
            </button>
          </div>

          {/* Amount + Wallet */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                Amount ({parsed.currency || defaultCurrency})
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="0.00"
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm font-bold font-mono-num text-[var(--text)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                Wallet
              </label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-semibold text-[var(--text)]"
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Recipient / Sender Name */}
          <div>
            <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
              {kind === 'income' ? 'Sender / Source' : 'Recipient / Merchant'}
              {parsed.counterpartyPhone ? (
                <span className="ml-1.5 font-mono-num text-[var(--text-muted)]">
                  ({parsed.counterpartyPhone})
                </span>
              ) : null}
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Hormuud Merchant, Ahmed Ali"
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-medium text-[var(--text)]"
            />
          </div>

          {/* Category Chips */}
          <div>
            <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1.5">
              Category
            </label>
            <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pr-1">
              {categories.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`px-2.5 py-1.5 rounded-full text-[11px] font-semibold border transition-colors ${
                      active
                        ? 'bg-[var(--primary)] text-white border-[var(--primary)] shadow-xs'
                        : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--primary)]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Note */}
          <div>
            <label className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
              Note (optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Reference ID or description..."
              className="w-full h-9 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-xs text-[var(--text)]"
            />
          </div>

          {/* Auto-tag rule checkbox */}
          {(parsed.counterpartyPhone || parsed.counterpartyName) && (
            <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/60 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoTagFuture}
                onChange={(e) => setAutoTagFuture(e.target.checked)}
                className="w-4 h-4 rounded accent-[var(--primary)]"
              />
              <span className="text-xs text-[var(--text-secondary)]">
                Auto-tag future alerts from{' '}
                <strong className="text-[var(--text)]">
                  {parsed.counterpartyPhone || parsed.counterpartyName}
                </strong>
              </span>
            </label>
          )}

          {/* Expandable Raw Alert Preview */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]/40 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowRaw((v) => !v)}
              className="w-full px-3 py-2 flex items-center justify-between text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              <span>Raw notification text</span>
              {showRaw ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
            {showRaw && (
              <div className="px-3 pb-2.5 text-[11px] text-[var(--text-secondary)] font-mono break-words border-t border-[var(--border)]/60 pt-2">
                {parsed.title ? <div className="font-bold mb-0.5">{parsed.title}</div> : null}
                <div>{parsed.rawText}</div>
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="pt-1 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onLater}
                className="inline-flex items-center gap-1 h-9 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text)]"
              >
                <Clock className="w-3.5 h-3.5" />
                Later
              </button>
              <button
                type="button"
                onClick={() => onSkip(item.id)}
                className="inline-flex items-center gap-1 h-9 px-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-semibold text-[var(--danger)] hover:bg-red-500/10"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Skip
              </button>
            </div>

            <button
              type="submit"
              disabled={!canSave}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[var(--primary)] text-white text-xs font-bold shadow-xs disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save to Ledger'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
