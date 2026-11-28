import React, { useEffect, useMemo, useState } from 'react';
import { CreditCard, Download, Plus } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { useI18n } from '../../app/providers/I18nProvider';
import { useWorkspace } from '../../app/providers/WorkspaceDataProvider';
import {
  Button,
  Dialog,
  EmptyState,
  FinancialCard,
  MetricCard,
  PageHeader,
} from '../../components/ui/Primitives';
import { formatDisplayDate, toISODate } from '../../lib/formatting/date';
import { formatMoney, fromMinorUnits, toMinorUnits } from '../../lib/formatting/money';
import { recordExpense } from '../../services/database/engine';
import { exportToCSV } from '../../services/exports/exportService';
import type { ExpenseCategory } from '../../types/domain';

const CATEGORIES: ExpenseCategory[] = [
  'rent',
  'transport',
  'electricity',
  'internet',
  'salary',
  'fuel',
  'packaging',
  'maintenance',
  'marketing',
  'taxes',
  'other',
];

export function ExpensesPage() {
  const { activeBusiness, user } = useAuth();
  const { t } = useI18n();
  const { transactions, accounts, refresh } = useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();

  const [newOpen, setNewOpen] = useState(false);
  const [date, setDate] = useState(toISODate());
  const [category, setCategory] = useState<ExpenseCategory>('rent');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState('');
  const [notes, setNotes] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [recurring, setRecurring] = useState<'none' | 'weekly' | 'monthly'>('none');

  const currency = activeBusiness?.currency || 'USD';

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setNewOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (newOpen && !accountId && accounts[0]) {
      setAccountId(accounts[0].id);
    }
  }, [newOpen, accountId, accounts]);

  const expenses = useMemo(
    () => transactions.filter((tx) => tx.type === 'expense' && tx.status !== 'cancelled'),
    [transactions]
  );

  const totalExpenses = useMemo(() => expenses.reduce((s, e) => s + e.total, 0), [expenses]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness || !user) return;
    const acc = accounts.find((a) => a.id === accountId) || accounts[0];
    if (!acc) return;

    await recordExpense({
      businessId: activeBusiness.id,
      date,
      category,
      description: description.trim(),
      amount: toMinorUnits(amount, currency),
      accountId: acc.id,
      accountName: acc.name,
      notes: notes.trim(),
      attachmentName: attachmentName || undefined,
      recurring,
      user: { id: user.id, name: user.name },
    });

    setNewOpen(false);
    setDescription('');
    setAmount('');
    setNotes('');
    setAttachmentName('');
    setRecurring('none');
    await refresh();
  };

  if (!activeBusiness) return null;

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('nav.expenses')}
        subtitle="Operating expenses by category and payment account"
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() =>
                exportToCSV(
                  'Hisaably_Expenses',
                  ['Date', 'Reference', 'Category', 'Description', 'Account', 'Amount'],
                  expenses.map((e) => [
                    e.date,
                    e.referenceNumber,
                    e.expenseCategory || 'other',
                    e.notes || '',
                    e.accountName || '',
                    fromMinorUnits(e.total, currency),
                  ])
                )
              }
            >
              <Download className="w-4 h-4" />
              {t('action.exportCsv')}
            </Button>
            <Button onClick={() => setNewOpen(true)}>
              <Plus className="w-4 h-4" />
              {t('action.addExpense')}
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <MetricCard
          label="Total Operating Expenses"
          value={formatMoney(totalExpenses, currency)}
          tone="danger"
        />
        <MetricCard label="Expense Entries" value={String(expenses.length)} />
      </div>

      {expenses.length === 0 ? (
        <EmptyState
          icon={<CreditCard className="w-6 h-6" />}
          title="No expenses recorded"
          description="Track rent, transport, utilities, salaries, and other operating costs."
          action={
            <Button onClick={() => setNewOpen(true)}>
              <Plus className="w-4 h-4" />
              {t('action.addExpense')}
            </Button>
          }
        />
      ) : (
        <FinancialCard>
          <div className="divide-y divide-[var(--border)]">
            {expenses.map((e) => (
              <div key={e.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold uppercase px-2 py-0.5 rounded-md bg-[var(--surface-elevated)] border border-[var(--border)]">
                      {e.expenseCategory || 'other'}
                    </span>
                    <span className="font-medium text-sm">{e.notes}</span>
                  </div>
                  <div className="text-xs text-[var(--text-muted)] mt-0.5">
                    {formatDisplayDate(e.date)} • {e.referenceNumber} • {e.accountName}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="font-bold tabular-nums text-[var(--danger)]">
                    -{formatMoney(e.total, currency)}
                  </div>
                  {e.recurring && e.recurring !== 'none' && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={async () => {
                        if (!activeBusiness || !user) return;
                        const acc = accounts.find((a) => a.id === e.accountId) || accounts[0];
                        if (!acc) return;
                        await recordExpense({
                          businessId: activeBusiness.id,
                          date: toISODate(),
                          category: e.expenseCategory || 'other',
                          description: e.notes || 'Recurring expense',
                          amount: e.total,
                          accountId: acc.id,
                          accountName: acc.name,
                          recurring: e.recurring,
                          user: { id: user.id, name: user.name },
                        });
                        await refresh();
                      }}
                    >
                      Repeat ({e.recurring})
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </FinancialCard>
      )}

      <Dialog open={newOpen} onClose={() => setNewOpen(false)} title={t('action.addExpense')}>
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm capitalize"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Description
            </label>
            <input
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Shop rent for November"
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Amount</label>
              <input
                type="number"
                required
                min="0.01"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Payment Account
              </label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Recurring Schedule
              </label>
              <select
                value={recurring}
                onChange={(e) => setRecurring(e.target.value as 'none' | 'weekly' | 'monthly')}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              >
                <option value="none">One-time</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Attachment (Optional Receipt File)
              </label>
              <input
                type="file"
                onChange={(e) => setAttachmentName(e.target.files?.[0]?.name || '')}
                className="w-full text-xs text-[var(--text-secondary)] pt-1.5"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setNewOpen(false)}>
              {t('action.cancel')}
            </Button>
            <Button type="submit">{t('action.save')}</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
