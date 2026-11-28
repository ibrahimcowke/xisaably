import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Download, FileCheck2, Plus, Wallet } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { useI18n } from '../../app/providers/I18nProvider';
import { useWorkspace } from '../../app/providers/WorkspaceDataProvider';
import {
  Button,
  Dialog,
  FinancialCard,
  MetricCard,
  PageHeader,
  SearchBar,
} from '../../components/ui/Primitives';
import { getFinancialPosition } from '../../lib/accounting/balance-sheet';
import { calculateAccountBalance, getAccountStatement } from '../../lib/accounting/ledger';
import { calculatePeriodProfitLoss } from '../../lib/accounting/profit';
import { formatDisplayDate, getPresetDateRange, toISODate, type DateRangePreset } from '../../lib/formatting/date';
import { formatMoney, fromMinorUnits, toMinorUnits } from '../../lib/formatting/money';
import { db } from '../../services/database/db';
import { recordTransfer, uid } from '../../services/database/engine';
import { exportToCSV } from '../../services/exports/exportService';
import type { Account, AccountType, ChartAccountType } from '../../types/domain';

const COA_TYPES: ChartAccountType[] = [
  'Bank',
  'Accounts Receivable',
  'Other Current Asset',
  'Fixed Asset',
  'Accounts Payable',
  'Other Current Liability',
  'Equity',
  'Income',
  'Cost of Goods Sold',
  'Expense',
];

interface ChartRow {
  id: string;
  number: string;
  name: string;
  type: ChartAccountType;
  balance: number;
  isSubAccount?: boolean;
  linkedAccountId?: string;
}

export function CashbookAccountsPage({ mode }: { mode: 'cashbook' | 'accounts' }) {
  const { activeBusiness, user } = useAuth();
  const { t } = useI18n();
  const { accounts, customers, vendors, products, stockMovements, transactions, refresh } =
    useWorkspace();
  const navigate = useNavigate();

  const [preset, setPreset] = useState<DateRangePreset>('this_month');
  const [selectedAccountId, setSelectedAccountId] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [coaTypeFilter, setCoaTypeFilter] = useState<string>('all');
  const [transferOpen, setTransferOpen] = useState(false);
  const [newAccOpen, setNewAccOpen] = useState(false);

  // Transfer form
  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const [trfAmount, setTrfAmount] = useState('');
  const [trfDate, setTrfDate] = useState(toISODate());
  const [trfNotes, setTrfNotes] = useState('');

  // New Account form
  const [accNumber, setAccNumber] = useState('');
  const [accName, setAccName] = useState('');
  const [accCoaType, setAccCoaType] = useState<ChartAccountType>('Bank');
  const [accSubType, setAccSubType] = useState<AccountType>('bank');
  const [accOpening, setAccOpening] = useState('0');

  const currency = activeBusiness?.currency || 'USD';
  const range = useMemo(() => getPresetDateRange(preset), [preset]);

  const accountBalances = useMemo(
    () =>
      accounts.map((acc) => ({
        account: acc,
        balance: calculateAccountBalance(acc, transactions),
      })),
    [accounts, transactions]
  );

  // Full Chart of Accounts (Bank/Cash accounts + Standard System Ledger Accounts + Custom Accounts)
  const chartOfAccounts = useMemo<ChartRow[]>(() => {
    const position = getFinancialPosition({
      accounts,
      customers,
      vendors,
      products,
      movements: stockMovements,
      transactions,
    });
    const pnl = calculatePeriodProfitLoss(transactions);

    const rows: ChartRow[] = [];

    // 1. Bank & Cash Accounts (100, 110, 115...)
    accounts.forEach((acc, idx) => {
      const bal = calculateAccountBalance(acc, transactions);
      rows.push({
        id: acc.id,
        number: acc.accountNumber || String(100 + idx * 10),
        name: acc.name.toUpperCase(),
        type: acc.coaType || 'Bank',
        balance: bal,
        linkedAccountId: acc.id,
      });
    });

    // 2. Standard Connected Accounting Structure (if not explicitly duplicated)
    const systemRows: ChartRow[] = [
      {
        id: 'coa_120',
        number: '120',
        name: 'ACCOUNTS RECEIVABLE',
        type: 'Accounts Receivable',
        balance: position.receivables,
      },
      {
        id: 'coa_130',
        number: '130',
        name: 'INVENTORY ASSET',
        type: 'Other Current Asset',
        balance: position.inventory,
      },
      {
        id: 'coa_140',
        number: '140',
        name: 'PREPAID RENT',
        type: 'Other Current Asset',
        balance: 0,
      },
      {
        id: 'coa_150',
        number: '150',
        name: 'OFFICE EQUIPMENT',
        type: 'Fixed Asset',
        balance: 0,
      },
      {
        id: 'coa_150_1',
        number: '150-1',
        name: 'OFFICE EQUIPMENT : COST',
        type: 'Fixed Asset',
        balance: 0,
        isSubAccount: true,
      },
      {
        id: 'coa_200',
        number: '200',
        name: 'ACCOUNTS PAYABLE',
        type: 'Accounts Payable',
        balance: position.payables,
      },
      {
        id: 'coa_210',
        number: '210',
        name: 'AMAANAAT PAYABLE',
        type: 'Other Current Liability',
        balance: 0,
      },
      {
        id: 'coa_220',
        number: '220',
        name: 'SALARIES PAYABLE',
        type: 'Other Current Liability',
        balance: 0,
      },
      {
        id: 'coa_300',
        number: '300',
        name: 'OWNER CAPITAL',
        type: 'Equity',
        balance: position.capital.currentCapital,
      },
      {
        id: 'coa_300_1',
        number: '300-1',
        name: 'OWNER CAPITAL : INVESTMENT',
        type: 'Equity',
        balance: position.capital.totalCapitalInjected,
        isSubAccount: true,
      },
      {
        id: 'coa_300_2',
        number: '300-2',
        name: 'OWNER CAPITAL : DRAWING',
        type: 'Equity',
        balance: -position.capital.withdrawals,
        isSubAccount: true,
      },
      {
        id: 'coa_32000',
        number: '32000',
        name: 'Retained Earnings',
        type: 'Equity',
        balance: position.retainedEarnings,
      },
      {
        id: 'coa_400',
        number: '400',
        name: 'SALES REVENUE',
        type: 'Income',
        balance: pnl.netRevenue,
      },
      {
        id: 'coa_410',
        number: '410',
        name: 'DISCOUNT AND ALLOWANCE',
        type: 'Income',
        balance: -transactions
          .filter((tx) => tx.type === 'sale' && tx.status !== 'cancelled')
          .reduce((s, tx) => s + tx.discount, 0),
      },
      {
        id: 'coa_500',
        number: '500',
        name: 'COST OF SALES',
        type: 'Cost of Goods Sold',
        balance: pnl.cogs,
      },
      {
        id: 'coa_510',
        number: '510',
        name: 'SALARY EXPENSE',
        type: 'Expense',
        balance: pnl.expensesByCategory.salary || 0,
      },
      {
        id: 'coa_520',
        number: '520',
        name: 'RENT EXPENSE',
        type: 'Expense',
        balance: pnl.expensesByCategory.rent || 0,
      },
      {
        id: 'coa_530',
        number: '530',
        name: 'OPERATING EXPENSES (OTHER)',
        type: 'Expense',
        balance:
          pnl.expenses -
          (pnl.expensesByCategory.salary || 0) -
          (pnl.expensesByCategory.rent || 0),
      },
    ];

    const merged = [...rows, ...systemRows];
    merged.sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true }));

    const q = query.trim().toLowerCase();
    return merged.filter((r) => {
      if (coaTypeFilter !== 'all' && r.type !== coaTypeFilter) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.number.toLowerCase().includes(q) ||
        r.type.toLowerCase().includes(q)
      );
    });
  }, [accounts, customers, vendors, products, stockMovements, transactions, query, coaTypeFilter]);

  const cashbookSummary = useMemo(() => {
    const targetAccounts =
      selectedAccountId === 'all'
        ? accounts
        : accounts.filter((a) => a.id === selectedAccountId);

    let opening = 0;
    let moneyIn = 0;
    let moneyOut = 0;
    const rows: Array<{
      id: string;
      date: string;
      ref: string;
      desc: string;
      accountName: string;
      inAmt: number;
      outAmt: number;
    }> = [];

    for (const acc of targetAccounts) {
      const stmt = getAccountStatement(acc, transactions, range.from, range.to);
      opening += stmt.openingBalance;
      moneyIn += stmt.moneyIn;
      moneyOut += stmt.moneyOut;
      for (const m of stmt.movements) {
        rows.push({
          id: `${acc.id}_${m.transactionId}`,
          date: m.date,
          ref: m.referenceNumber,
          desc: m.description,
          accountName: acc.name,
          inAmt: m.moneyIn,
          outAmt: m.moneyOut,
        });
      }
    }

    const q = query.trim().toLowerCase();
    const filteredRows = q
      ? rows.filter(
          (r) =>
            r.desc.toLowerCase().includes(q) ||
            r.ref.toLowerCase().includes(q) ||
            r.accountName.toLowerCase().includes(q)
        )
      : rows;

    filteredRows.sort((a, b) => b.date.localeCompare(a.date));

    return {
      opening,
      moneyIn,
      moneyOut,
      closing: opening + moneyIn - moneyOut,
      rows: filteredRows,
    };
  }, [accounts, selectedAccountId, transactions, range.from, range.to, query]);

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness || !user) return;
    const fromAcc = accounts.find((a) => a.id === fromId);
    const toAcc = accounts.find((a) => a.id === toId);
    if (!fromAcc || !toAcc || fromAcc.id === toAcc.id) return;

    await recordTransfer({
      businessId: activeBusiness.id,
      date: trfDate,
      fromAccountId: fromAcc.id,
      fromAccountName: fromAcc.name,
      toAccountId: toAcc.id,
      toAccountName: toAcc.name,
      amount: toMinorUnits(trfAmount, currency),
      notes: trfNotes,
      user: { id: user.id, name: user.name },
    });

    setTransferOpen(false);
    setTrfAmount('');
    setTrfNotes('');
    await refresh();
  };

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness) return;
    const acc: Account = {
      id: uid('acc'),
      businessId: activeBusiness.id,
      accountNumber: accNumber.trim() || undefined,
      name: accName.trim(),
      type: accCoaType === 'Bank' ? accSubType : 'other',
      coaType: accCoaType,
      openingBalance: toMinorUnits(accOpening || 0, currency),
      createdAt: new Date().toISOString(),
    };
    await db.accounts.add(acc);
    setNewAccOpen(false);
    setAccNumber('');
    setAccName('');
    setAccOpening('0');
    await refresh();
  };

  if (!activeBusiness) return null;

  return (
    <div className="space-y-5">
      <PageHeader
        title={mode === 'cashbook' ? t('nav.cashbook') : 'Chart of Accounts'}
        subtitle={
          mode === 'cashbook'
            ? 'Cash, Bank, EVC Plus, Mobile Money, and internal transfers'
            : 'Numbered Chart of Accounts (Bank, AR, Assets, AP, Equity, Income, COGS, Expense)'
        }
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() =>
                mode === 'accounts'
                  ? exportToCSV(
                      'Hisaably_Chart_of_Accounts',
                      ['Number', 'Name', 'Type', 'Balance'],
                      chartOfAccounts.map((r) => [
                        r.number,
                        r.name,
                        r.type,
                        fromMinorUnits(r.balance, currency),
                      ])
                    )
                  : exportToCSV(
                      'Hisaably_Cashbook',
                      ['Date', 'Reference', 'Description', 'Account', 'Money In', 'Money Out'],
                      cashbookSummary.rows.map((r) => [
                        r.date,
                        r.ref,
                        r.desc,
                        r.accountName,
                        fromMinorUnits(r.inAmt, currency),
                        fromMinorUnits(r.outAmt, currency),
                      ])
                    )
              }
            >
              <Download className="w-4 h-4" />
              {t('action.exportCsv')}
            </Button>
            <Button variant="secondary" onClick={() => navigate('/checks')}>
              <FileCheck2 className="w-4 h-4" />
              Checks & Deposits
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                if (!fromId && accounts[0]) setFromId(accounts[0].id);
                if (!toId && accounts[1]) setToId(accounts[1].id);
                setTransferOpen(true);
              }}
            >
              <ArrowLeftRight className="w-4 h-4" />
              {t('action.transfer')}
            </Button>
            <Button onClick={() => setNewAccOpen(true)}>
              <Plus className="w-4 h-4" />
              Add Account
            </Button>
          </>
        }
      />

      {mode === 'accounts' ? (
        <>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <SearchBar
                value={query}
                onChange={setQuery}
                placeholder="Search account number, name, or type..."
              />
            </div>
            <select
              value={coaTypeFilter}
              onChange={(e) => setCoaTypeFilter(e.target.value)}
              className="h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-sm"
            >
              <option value="all">All Account Types</option>
              {COA_TYPES.map((ct) => (
                <option key={ct} value={ct}>
                  {ct}
                </option>
              ))}
            </select>
          </div>

          <FinancialCard>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)] text-xs uppercase text-[var(--text-muted)]">
                    <th className="py-2.5 text-start font-medium">Name</th>
                    <th className="py-2.5 text-start font-medium">Type</th>
                    <th className="py-2.5 text-end font-medium">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {chartOfAccounts.map((row) => (
                    <tr
                      key={row.id}
                      onClick={() => {
                        if (row.linkedAccountId) {
                          setSelectedAccountId(row.linkedAccountId);
                          navigate('/cashbook');
                        }
                      }}
                      className={`hover:bg-[var(--surface-elevated)] ${
                        row.linkedAccountId ? 'cursor-pointer' : ''
                      }`}
                    >
                      <td className={`py-2.5 ${row.isSubAccount ? 'ps-6' : ''}`}>
                        <span className="font-mono-num text-xs text-[var(--text-muted)] me-2">
                          {row.number} ·
                        </span>
                        <span className="font-medium text-[var(--text)]">{row.name}</span>
                      </td>
                      <td className="py-2.5 text-[var(--text-secondary)]">{row.type}</td>
                      <td className="py-2.5 text-end font-semibold tabular-nums">
                        {formatMoney(row.balance, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-[var(--border)]">
              {chartOfAccounts.map((row) => (
                <div key={row.id} className="py-3 flex items-center justify-between gap-3">
                  <div className={row.isSubAccount ? 'ps-4' : ''}>
                    <div className="text-sm font-semibold">
                      <span className="font-mono-num text-xs text-[var(--text-muted)] me-1.5">
                        {row.number} ·
                      </span>
                      {row.name}
                    </div>
                    <div className="text-xs text-[var(--text-muted)]">{row.type}</div>
                  </div>
                  <div className="font-bold tabular-nums text-sm">
                    {formatMoney(row.balance, currency)}
                  </div>
                </div>
              ))}
            </div>
          </FinancialCard>
        </>
      ) : (
        <>
          {/* Account Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {accountBalances.map(({ account, balance }) => (
              <MetricCard
                key={account.id}
                label={`${account.accountNumber ? `${account.accountNumber} · ` : ''}${account.name} (${account.type.replace('_', ' ')})`}
                value={formatMoney(balance, currency)}
                tone="primary"
                icon={<Wallet className="w-4 h-4" />}
                onClick={() => setSelectedAccountId(account.id)}
              />
            ))}
          </div>

          {/* Cashbook Summary & Filters */}
          <div className="flex flex-wrap items-center gap-2">
            {(['today', 'yesterday', 'this_week', 'this_month', 'last_month', 'all'] as DateRangePreset[]).map(
              (p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPreset(p)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                    preset === p
                      ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                      : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-secondary)]'
                  }`}
                >
                  {p.replace(/_/g, ' ')}
                </button>
              )
            )}
            <select
              value={selectedAccountId}
              onChange={(e) => setSelectedAccountId(e.target.value)}
              className="h-8 px-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-xs ms-auto"
            >
              <option value="all">All Accounts</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <MetricCard label="Opening Balance" value={formatMoney(cashbookSummary.opening, currency)} />
            <MetricCard
              label="Money In"
              value={formatMoney(cashbookSummary.moneyIn, currency, { showSign: true })}
              tone="success"
            />
            <MetricCard
              label="Money Out"
              value={formatMoney(-cashbookSummary.moneyOut, currency)}
              tone="danger"
            />
            <MetricCard
              label="Current Balance"
              value={formatMoney(cashbookSummary.closing, currency)}
              tone="primary"
            />
          </div>

          <SearchBar
            value={query}
            onChange={setQuery}
            placeholder="Search cashbook description, reference, or account..."
          />

          <FinancialCard title="Cashbook Ledger">
            {cashbookSummary.rows.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)] py-8 text-center">
                No cash movements in this period.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {cashbookSummary.rows.map((r) => (
                  <div key={r.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <div className="font-medium truncate">{r.desc}</div>
                      <div className="text-xs text-[var(--text-muted)]">
                        {formatDisplayDate(r.date)} • {r.ref} • {r.accountName}
                      </div>
                    </div>
                    <div
                      className={`font-bold tabular-nums shrink-0 ${
                        r.inAmt > 0 ? 'text-[var(--success)]' : 'text-[var(--danger)]'
                      }`}
                    >
                      {r.inAmt > 0
                        ? `+${formatMoney(r.inAmt, currency)}`
                        : `-${formatMoney(r.outAmt, currency)}`}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </FinancialCard>
        </>
      )}

      {/* Transfer Dialog */}
      <Dialog open={transferOpen} onClose={() => setTransferOpen(false)} title="Account Transfer">
        <form onSubmit={handleTransfer} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">From</label>
              <select
                value={fromId}
                onChange={(e) => setFromId(e.target.value)}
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
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">To</label>
              <select
                value={toId}
                onChange={(e) => setToId(e.target.value)}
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Amount</label>
              <input
                type="number"
                required
                min="0.01"
                step="any"
                value={trfAmount}
                onChange={(e) => setTrfAmount(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Date</label>
              <input
                type="date"
                value={trfDate}
                onChange={(e) => setTrfDate(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Notes</label>
            <input
              value={trfNotes}
              onChange={(e) => setTrfNotes(e.target.value)}
              placeholder="Cash → EVC Plus"
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setTransferOpen(false)}>
              {t('action.cancel')}
            </Button>
            <Button type="submit">Complete Transfer</Button>
          </div>
        </form>
      </Dialog>

      {/* Add Account Dialog */}
      <Dialog open={newAccOpen} onClose={() => setNewAccOpen(false)} title="Add Account">
        <form onSubmit={handleAddAccount} className="space-y-3.5">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Number
              </label>
              <input
                value={accNumber}
                onChange={(e) => setAccNumber(e.target.value)}
                placeholder="118"
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Account Name
              </label>
              <input
                required
                value={accName}
                onChange={(e) => setAccName(e.target.value)}
                placeholder="CASH AT DAHABSHIIL BANK"
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Account Type
              </label>
              <select
                value={accCoaType}
                onChange={(e) => setAccCoaType(e.target.value as ChartAccountType)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              >
                {COA_TYPES.map((ct) => (
                  <option key={ct} value={ct}>
                    {ct}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Opening Balance
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={accOpening}
                onChange={(e) => setAccOpening(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
          </div>
          {accCoaType === 'Bank' && (
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Payment Channel
              </label>
              <select
                value={accSubType}
                onChange={(e) => setAccSubType(e.target.value as AccountType)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              >
                <option value="bank">Bank</option>
                <option value="cash">Cash</option>
                <option value="evc_plus">EVC Plus</option>
                <option value="mobile_money">Mobile Money</option>
                <option value="other">Other</option>
              </select>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setNewAccOpen(false)}>
              {t('action.cancel')}
            </Button>
            <Button type="submit">{t('action.save')}</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
