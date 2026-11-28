import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, CheckCircle2, FileCheck2, Landmark, Plus, XCircle } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthProvider';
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
import { formatMoney, toMinorUnits } from '../../lib/formatting/money';
import { calculateVendorBalance } from '../../lib/accounting/payables';
import { calculateCustomerBalance } from '../../lib/accounting/receivables';
import { db } from '../../services/database/db';
import {
  recordCapitalMovement,
  recordCustomerPayment,
  recordExpense,
  recordTransfer,
  recordVendorPayment,
  uid,
} from '../../services/database/engine';
import type { CheckDirection, CheckRecord } from '../../types/domain';

export function ChecksDepositsPage() {
  const { activeBusiness, user } = useAuth();
  const { checks, accounts, customers, vendors, transactions, refresh } = useWorkspace();

  const [tab, setTab] = useState<'all' | 'pending' | 'cleared'>('all');
  const [checkOpen, setCheckOpen] = useState<CheckDirection | null>(null);
  const [depositOpen, setDepositOpen] = useState(false);

  // Check form
  const [checkNumber, setCheckNumber] = useState('');
  const [partyType, setPartyType] = useState<'customer' | 'vendor' | 'other'>('customer');
  const [partyId, setPartyId] = useState('');
  const [otherParty, setOtherParty] = useState('');
  const [accountId, setAccountId] = useState('');
  const [amount, setAmount] = useState('');
  const [issueDate, setIssueDate] = useState(toISODate());
  const [dueDate, setDueDate] = useState(toISODate());
  const [notes, setNotes] = useState('');

  // Deposit form
  const [depKind, setDepKind] = useState<'customer_payment' | 'capital' | 'cash_to_bank'>('customer_payment');
  const [depCustomerId, setDepCustomerId] = useState('');
  const [depFromAccountId, setDepFromAccountId] = useState('');
  const [depToAccountId, setDepToAccountId] = useState('');
  const [depAmount, setDepAmount] = useState('');
  const [depDate, setDepDate] = useState(toISODate());
  const [depNotes, setDepNotes] = useState('');

  const currency = activeBusiness?.currency || 'USD';

  const kpis = useMemo(() => {
    let pendingReceived = 0;
    let pendingIssued = 0;
    let clearedCount = 0;
    for (const c of checks) {
      if (c.status === 'pending') {
        if (c.direction === 'received') pendingReceived += c.amount;
        else pendingIssued += c.amount;
      } else if (c.status === 'cleared') {
        clearedCount += 1;
      }
    }
    return { pendingReceived, pendingIssued, clearedCount };
  }, [checks]);

  const filteredChecks = useMemo(() => {
    if (tab === 'pending') return checks.filter((c) => c.status === 'pending');
    if (tab === 'cleared') return checks.filter((c) => c.status === 'cleared');
    return checks;
  }, [checks, tab]);

  const openCheckModal = (dir: CheckDirection) => {
    setCheckOpen(dir);
    setPartyType(dir === 'received' ? 'customer' : 'vendor');
    setPartyId(dir === 'received' ? customers[0]?.id || '' : vendors[0]?.id || '');
    setAccountId(accounts.find((a) => a.type === 'bank')?.id || accounts[0]?.id || '');
    setCheckNumber(`CHK-${1001 + checks.length}`);
  };

  const openDepositModal = () => {
    setDepCustomerId(customers[0]?.id || '');
    setDepFromAccountId(accounts.find((a) => a.type === 'cash')?.id || accounts[0]?.id || '');
    setDepToAccountId(accounts.find((a) => a.type === 'bank')?.id || accounts[1]?.id || accounts[0]?.id || '');
    setDepositOpen(true);
  };

  const handleSaveCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness || !checkOpen) return;
    const acc = accounts.find((a) => a.id === accountId) || accounts[0];
    if (!acc) return;

    let resolvedName = otherParty.trim();
    if (partyType === 'customer') {
      resolvedName = customers.find((c) => c.id === partyId)?.name || resolvedName;
    } else if (partyType === 'vendor') {
      resolvedName = vendors.find((v) => v.id === partyId)?.name || resolvedName;
    }

    const record: CheckRecord = {
      id: uid('chk'),
      businessId: activeBusiness.id,
      direction: checkOpen,
      checkNumber: checkNumber.trim() || `CHK-${Date.now().toString().slice(-4)}`,
      partyType,
      partyId: partyType === 'other' ? undefined : partyId,
      partyName: resolvedName || 'Payee',
      accountId: acc.id,
      accountName: acc.name,
      amount: toMinorUnits(amount, currency),
      issueDate,
      dueDate,
      status: 'pending',
      notes: notes.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    await db.checks.add(record);
    setCheckOpen(null);
    setAmount('');
    setNotes('');
    await refresh();
  };

  const handleClearCheck = async (chk: CheckRecord) => {
    if (!activeBusiness || !user || chk.status !== 'pending') return;
    const actor = { id: user.id, name: user.name };
    let linkedTxId: string | undefined;

    if (chk.direction === 'received' && chk.partyType === 'customer' && chk.partyId) {
      const tx = await recordCustomerPayment({
        businessId: activeBusiness.id,
        date: toISODate(),
        customerId: chk.partyId,
        customerName: chk.partyName,
        amount: chk.amount,
        accountId: chk.accountId,
        accountName: chk.accountName,
        notes: `Cleared Check #${chk.checkNumber}`,
        user: actor,
      });
      linkedTxId = tx.id;
    } else if (chk.direction === 'issued' && chk.partyType === 'vendor' && chk.partyId) {
      const tx = await recordVendorPayment({
        businessId: activeBusiness.id,
        date: toISODate(),
        vendorId: chk.partyId,
        vendorName: chk.partyName,
        amount: chk.amount,
        accountId: chk.accountId,
        accountName: chk.accountName,
        notes: `Cleared Check #${chk.checkNumber}`,
        user: actor,
      });
      linkedTxId = tx.id;
    } else if (chk.direction === 'issued') {
      const tx = await recordExpense({
        businessId: activeBusiness.id,
        date: toISODate(),
        category: 'other',
        description: `Check #${chk.checkNumber} to ${chk.partyName}`,
        amount: chk.amount,
        accountId: chk.accountId,
        accountName: chk.accountName,
        user: actor,
      });
      linkedTxId = tx.id;
    } else {
      const tx = await recordCapitalMovement({
        businessId: activeBusiness.id,
        date: toISODate(),
        kind: 'capital_investment',
        amount: chk.amount,
        accountId: chk.accountId,
        accountName: chk.accountName,
        notes: `Cleared Check #${chk.checkNumber} from ${chk.partyName}`,
        user: actor,
      });
      linkedTxId = tx.id;
    }

    await db.checks.update(chk.id, { status: 'cleared', linkedTransactionId: linkedTxId });
    await refresh();
  };

  const handleSaveDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness || !user) return;
    const toAcc = accounts.find((a) => a.id === depToAccountId) || accounts[0];
    if (!toAcc) return;
    const minor = toMinorUnits(depAmount, currency);
    const actor = { id: user.id, name: user.name };

    if (depKind === 'customer_payment') {
      const cust = customers.find((c) => c.id === depCustomerId);
      if (!cust) return;
      await recordCustomerPayment({
        businessId: activeBusiness.id,
        date: depDate,
        customerId: cust.id,
        customerName: cust.name,
        amount: minor,
        accountId: toAcc.id,
        accountName: toAcc.name,
        notes: depNotes.trim() || `Bank Deposit to ${toAcc.name}`,
        user: actor,
      });
    } else if (depKind === 'capital') {
      await recordCapitalMovement({
        businessId: activeBusiness.id,
        date: depDate,
        kind: 'capital_investment',
        amount: minor,
        accountId: toAcc.id,
        accountName: toAcc.name,
        notes: depNotes.trim() || `Owner Deposit to ${toAcc.name}`,
        user: actor,
      });
    } else {
      const fromAcc = accounts.find((a) => a.id === depFromAccountId);
      if (!fromAcc || fromAcc.id === toAcc.id) return;
      await recordTransfer({
        businessId: activeBusiness.id,
        date: depDate,
        fromAccountId: fromAcc.id,
        fromAccountName: fromAcc.name,
        toAccountId: toAcc.id,
        toAccountName: toAcc.name,
        amount: minor,
        notes: depNotes.trim() || `Cash Deposit: ${fromAcc.name} → ${toAcc.name}`,
        user: actor,
      });
    }

    setDepositOpen(false);
    setDepAmount('');
    setDepNotes('');
    await refresh();
  };

  if (!activeBusiness) return null;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Checks & Deposits"
        subtitle="Manage issued & received checks and record bank deposits"
        actions={
          <>
            <Button variant="secondary" onClick={openDepositModal}>
              <Landmark className="w-4 h-4 text-[var(--primary)]" />
              Make Deposit
            </Button>
            <Button variant="secondary" onClick={() => openCheckModal('received')}>
              <ArrowDownLeft className="w-4 h-4 text-[var(--success)]" />
              Receive Check
            </Button>
            <Button onClick={() => openCheckModal('issued')}>
              <Plus className="w-4 h-4" />
              Write Check
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <MetricCard
          label="Pending Received Checks"
          value={formatMoney(kpis.pendingReceived, currency)}
          subvalue="Awaiting bank deposit/clear"
          tone="success"
        />
        <MetricCard
          label="Pending Issued Checks"
          value={formatMoney(kpis.pendingIssued, currency)}
          subvalue="Awaiting vendor clearance"
          tone="warning"
        />
        <MetricCard label="Cleared Checks" value={String(kpis.clearedCount)} />
      </div>

      <div className="flex gap-1.5">
        {(['all', 'pending', 'cleared'] as const).map((tKey) => (
          <button
            key={tKey}
            type="button"
            onClick={() => setTab(tKey)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border capitalize ${
              tab === tKey
                ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-secondary)]'
            }`}
          >
            {tKey}
          </button>
        ))}
      </div>

      {filteredChecks.length === 0 ? (
        <EmptyState
          icon={<FileCheck2 className="w-6 h-6" />}
          title="No checks recorded yet"
          description="Write a vendor check or record a customer check, then clear it into your bank ledger in one click."
          action={
            <Button onClick={() => openCheckModal('issued')}>
              <Plus className="w-4 h-4" />
              Write Check
            </Button>
          }
        />
      ) : (
        <FinancialCard>
          <div className="divide-y divide-[var(--border)]">
            {filteredChecks.map((c) => (
              <div
                key={c.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-xs font-semibold text-[var(--primary)]">
                      #{c.checkNumber}
                    </span>
                    <span className="font-semibold text-sm">{c.partyName}</span>
                    <span className="text-[11px] px-2 py-0.5 rounded-full border border-[var(--border)] capitalize">
                      {c.direction}
                    </span>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full font-medium capitalize ${
                        c.status === 'cleared'
                          ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                          : c.status === 'pending'
                          ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
                          : 'bg-red-500/12 text-red-700 dark:text-red-300'
                      }`}
                    >
                      {c.status}
                    </span>
                  </div>
                  <div className="text-xs text-[var(--text-muted)] mt-0.5">
                    {c.accountName} • Issued {formatDisplayDate(c.issueDate)} • Due{' '}
                    {formatDisplayDate(c.dueDate)}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="font-bold tabular-nums text-sm me-2">
                    {formatMoney(c.amount, currency)}
                  </span>
                  {c.status === 'pending' && (
                    <>
                      <Button size="sm" onClick={() => void handleClearCheck(c)}>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {c.direction === 'received' ? 'Deposit & Clear' : 'Clear Check'}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={async () => {
                          await db.checks.update(c.id, { status: 'bounced' });
                          await refresh();
                        }}
                      >
                        <XCircle className="w-3.5 h-3.5 text-[var(--danger)]" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </FinancialCard>
      )}

      {/* Write / Receive Check Dialog */}
      <Dialog
        open={!!checkOpen}
        onClose={() => setCheckOpen(null)}
        title={checkOpen === 'received' ? 'Record Received Check' : 'Write Check'}
      >
        <form onSubmit={handleSaveCheck} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Check Number
              </label>
              <input
                required
                value={checkNumber}
                onChange={(e) => setCheckNumber(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Amount
              </label>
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
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Party Type
              </label>
              <select
                value={partyType}
                onChange={(e) => {
                  const nextType = e.target.value as 'customer' | 'vendor' | 'other';
                  setPartyType(nextType);
                  if (nextType === 'customer') setPartyId(customers[0]?.id || '');
                  else if (nextType === 'vendor') setPartyId(vendors[0]?.id || '');
                  else setPartyId('');
                }}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              >
                <option value="customer">Customer (Accounts Receivable)</option>
                <option value="vendor">Vendor (Accounts Payable)</option>
                <option value="other">Other (Expense / Capital)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                {partyType === 'customer'
                  ? 'Select Customer'
                  : partyType === 'vendor'
                  ? 'Select Vendor'
                  : 'Payee / Payer Name'}
              </label>
              {partyType === 'customer' ? (
                <select
                  value={partyId}
                  onChange={(e) => setPartyId(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (AR: {formatMoney(calculateCustomerBalance(c.id, transactions), currency)})
                    </option>
                  ))}
                </select>
              ) : partyType === 'vendor' ? (
                <select
                  value={partyId}
                  onChange={(e) => setPartyId(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
                >
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} (AP: {formatMoney(calculateVendorBalance(v, transactions), currency)})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  required
                  value={otherParty}
                  onChange={(e) => setOtherParty(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
                />
              )}
            </div>
          </div>

          {partyType !== 'other' && (
            <div className="px-3 py-2 rounded-xl bg-[var(--primary-soft)] border border-[var(--primary)]/20 text-xs flex items-center justify-between">
              <span className="text-[var(--text-secondary)]">Accounting Ledger Account:</span>
              <span className="font-semibold text-[var(--primary)]">
                {partyType === 'customer' ? 'Accounts Receivable (AR)' : 'Accounts Payable (AP)'}
              </span>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Bank Account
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
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Issue Date
              </label>
              <input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Check Date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCheckOpen(null)}>
              Cancel
            </Button>
            <Button type="submit">Save Check</Button>
          </div>
        </form>
      </Dialog>

      {/* Make Deposit Dialog */}
      <Dialog open={depositOpen} onClose={() => setDepositOpen(false)} title="Make Bank Deposit">
        <form onSubmit={handleSaveDeposit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Deposit Type
            </label>
            <select
              value={depKind}
              onChange={(e) =>
                setDepKind(e.target.value as 'customer_payment' | 'capital' | 'cash_to_bank')
              }
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
            >
              <option value="customer_payment">Customer Payment Deposit</option>
              <option value="cash_to_bank">Cash Drawer → Bank Deposit (Transfer)</option>
              <option value="capital">Owner Capital Deposit</option>
            </select>
          </div>

          {depKind === 'customer_payment' && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Customer
              </label>
              <select
                value={depCustomerId}
                onChange={(e) => setDepCustomerId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              >
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {depKind === 'cash_to_bank' && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                From Cash Account
              </label>
              <select
                value={depFromAccountId}
                onChange={(e) => setDepFromAccountId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Deposit To Account
              </label>
              <select
                value={depToAccountId}
                onChange={(e) => setDepToAccountId(e.target.value)}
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
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Amount
              </label>
              <input
                type="number"
                required
                min="0.01"
                step="any"
                value={depAmount}
                onChange={(e) => setDepAmount(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Date
              </label>
              <input
                type="date"
                value={depDate}
                onChange={(e) => setDepDate(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Notes
              </label>
              <input
                value={depNotes}
                onChange={(e) => setDepNotes(e.target.value)}
                placeholder="Deposit slip #"
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setDepositOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Record Deposit</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
