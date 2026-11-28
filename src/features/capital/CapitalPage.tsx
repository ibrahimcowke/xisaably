import React, { useMemo, useState } from 'react';
import { Landmark, Minus, Plus } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthProvider';
import { useI18n } from '../../app/providers/I18nProvider';
import { useWorkspace } from '../../app/providers/WorkspaceDataProvider';
import { TransactionTimeline } from '../../components/financial/TransactionTimeline';
import { Button, Dialog, FinancialCard, MetricCard, PageHeader } from '../../components/ui/Primitives';
import { calculateCapital } from '../../lib/accounting/balance-sheet';
import { toISODate } from '../../lib/formatting/date';
import { formatMoney, toMinorUnits } from '../../lib/formatting/money';
import { recordCapitalMovement } from '../../services/database/engine';

export function CapitalPage() {
  const { activeBusiness, user } = useAuth();
  const { t } = useI18n();
  const { transactions, accounts, refresh } = useWorkspace();

  const [modalKind, setModalKind] = useState<'capital_investment' | 'owner_withdrawal' | null>(null);
  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState('');
  const [date, setDate] = useState(toISODate());
  const [notes, setNotes] = useState('');

  const currency = activeBusiness?.currency || 'USD';
  const capital = useMemo(() => calculateCapital(transactions), [transactions]);
  const capitalTxs = useMemo(
    () =>
      transactions.filter(
        (tx) => tx.type === 'capital_investment' || tx.type === 'owner_withdrawal'
      ),
    [transactions]
  );

  const handleOpen = (kind: 'capital_investment' | 'owner_withdrawal') => {
    setModalKind(kind);
    if (!accountId && accounts[0]) setAccountId(accounts[0].id);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness || !user || !modalKind) return;
    const acc = accounts.find((a) => a.id === accountId) || accounts[0];
    if (!acc) return;

    await recordCapitalMovement({
      businessId: activeBusiness.id,
      date,
      kind: modalKind,
      amount: toMinorUnits(amount, currency),
      accountId: acc.id,
      accountName: acc.name,
      notes: notes.trim(),
      user: { id: user.id, name: user.name },
    });

    setModalKind(null);
    setAmount('');
    setNotes('');
    await refresh();
  };

  if (!activeBusiness) return null;

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('nav.capital')}
        subtitle="Initial capital, additional investments, and owner withdrawals (separate from operating expenses)"
        actions={
          <>
            <Button variant="secondary" onClick={() => handleOpen('owner_withdrawal')}>
              <Minus className="w-4 h-4" />
              Owner Withdrawal
            </Button>
            <Button onClick={() => handleOpen('capital_investment')}>
              <Plus className="w-4 h-4" />
              Add Capital
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricCard label="Initial Capital" value={formatMoney(capital.initialCapital, currency)} />
        <MetricCard
          label="Additional Capital"
          value={formatMoney(capital.additionalCapital, currency)}
          tone="success"
        />
        <MetricCard
          label="Owner Withdrawals"
          value={formatMoney(-capital.withdrawals, currency)}
          tone="warning"
        />
        <MetricCard
          label="Current Capital"
          value={formatMoney(capital.currentCapital, currency)}
          tone="primary"
          icon={<Landmark className="w-4 h-4" />}
        />
      </div>

      <FinancialCard title="Capital & Withdrawal History">
        {capitalTxs.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)] py-6 text-center">
            No capital movements recorded yet.
          </p>
        ) : (
          <TransactionTimeline transactions={capitalTxs} currency={currency} />
        )}
      </FinancialCard>

      <Dialog
        open={!!modalKind}
        onClose={() => setModalKind(null)}
        title={modalKind === 'capital_investment' ? 'Add Business Capital' : 'Record Owner Withdrawal'}
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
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
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Account</label>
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
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Notes</label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalKind(null)}>
              {t('action.cancel')}
            </Button>
            <Button type="submit">{t('action.save')}</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
