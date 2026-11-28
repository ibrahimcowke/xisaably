import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDownLeft, Download, FileText, MessageCircle, Pencil, Plus, Users } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { useI18n } from '../../app/providers/I18nProvider';
import { useWorkspace } from '../../app/providers/WorkspaceDataProvider';
import { ReceiptPreview } from '../../components/financial/ReceiptPreview';
import { StatementPreview } from '../../components/financial/StatementPreview';
import { TransactionTimeline } from '../../components/financial/TransactionTimeline';
import {
  Button,
  Dialog,
  EmptyState,
  FinancialCard,
  MetricCard,
  PageHeader,
  SearchBar,
} from '../../components/ui/Primitives';
import { getCustomerStatement, getCustomerSummary } from '../../lib/accounting/receivables';
import { formatDisplayDate, getPresetDateRange, toISODate } from '../../lib/formatting/date';
import { formatMoney, fromMinorUnits, toMinorUnits } from '../../lib/formatting/money';
import { db } from '../../services/database/db';
import {
  cancelTransaction,
  createCustomerReturn,
  recordCustomerPayment,
  uid,
} from '../../services/database/engine';
import { exportToCSV, openWhatsAppMessage } from '../../services/exports/exportService';
import type { Customer, Transaction } from '../../types/domain';

export function CustomersPage() {
  const { activeBusiness, user } = useAuth();
  const { t } = useI18n();
  const { customers, transactions, accounts, refresh } = useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'owing' | 'settled'>('all');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [stmtOpen, setStmtOpen] = useState(false);

  // Add Customer Form
  const [cName, setCName] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cAddress, setCAddress] = useState('');

  // Receive Payment Form
  const [payCustomerId, setPayCustomerId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payAccountId, setPayAccountId] = useState('');
  const [payDate, setPayDate] = useState(toISODate());
  const [payNotes, setPayNotes] = useState('');

  const currency = activeBusiness?.currency || 'USD';

  useEffect(() => {
    const id = searchParams.get('id');
    if (id) {
      const found = customers.find((c) => c.id === id);
      if (found) setSelectedCustomer(found);
    }
    if (searchParams.get('new') === '1') {
      setNewOpen(true);
      setSearchParams({}, { replace: true });
    }
    if (searchParams.get('pay') === '1') {
      setPayOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, customers, setSearchParams]);

  useEffect(() => {
    if (payOpen) {
      if (!payCustomerId && (selectedCustomer?.id || customers[0]?.id)) {
        setPayCustomerId(selectedCustomer?.id || customers[0].id);
      }
      if (!payAccountId && accounts[0]) setPayAccountId(accounts[0].id);
    }
  }, [payOpen, payCustomerId, payAccountId, selectedCustomer, customers, accounts]);

  const allSummaries = useMemo(
    () => customers.map((c) => getCustomerSummary(c, transactions)),
    [customers, transactions]
  );

  const kpis = useMemo(() => {
    const owing = allSummaries.filter((s) => s.outstanding > 0);
    const totalReceivables = owing.reduce((sum, s) => sum + s.outstanding, 0);
    return {
      totalCount: allSummaries.length,
      owingCount: owing.length,
      totalReceivables,
    };
  }, [allSummaries]);

  const summaries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allSummaries
      .filter((s) => {
        if (filterMode === 'owing') return s.outstanding > 0;
        if (filterMode === 'settled') return s.outstanding <= 0;
        return true;
      })
      .filter(
        (s) =>
          !q ||
          s.customer.name.toLowerCase().includes(q) ||
          s.customer.phone.toLowerCase().includes(q) ||
          s.customer.code.toLowerCase().includes(q)
      );
  }, [allSummaries, filterMode, query]);

  const selectedSummary = useMemo(
    () => (selectedCustomer ? getCustomerSummary(selectedCustomer, transactions) : null),
    [selectedCustomer, transactions]
  );

  const selectedTxs = useMemo(
    () =>
      selectedCustomer
        ? transactions.filter((tx) => tx.customerId === selectedCustomer.id)
        : [],
    [selectedCustomer, transactions]
  );

  const monthRange = getPresetDateRange('this_month');
  const statement = useMemo(() => {
    if (!selectedCustomer) return null;
    return getCustomerStatement(selectedCustomer, transactions, monthRange.from, monthRange.to);
  }, [selectedCustomer, transactions, monthRange.from, monthRange.to]);

  const openEditCustomer = (c: Customer) => {
    setEditingCustomer(c);
    setCName(c.name);
    setCPhone(c.phone);
    setCAddress(c.address);
    setNewOpen(true);
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness) return;
    if (editingCustomer) {
      await db.customers.update(editingCustomer.id, {
        name: cName.trim(),
        phone: cPhone.trim(),
        address: cAddress.trim(),
      });
      setSelectedCustomer({
        ...editingCustomer,
        name: cName.trim(),
        phone: cPhone.trim(),
        address: cAddress.trim(),
      });
    } else {
      const newCust: Customer = {
        id: uid('cust'),
        businessId: activeBusiness.id,
        code: `CUS-${1001 + customers.length}`,
        name: cName.trim(),
        phone: cPhone.trim(),
        address: cAddress.trim(),
        status: 'active',
        createdAt: new Date().toISOString(),
      };
      await db.customers.add(newCust);
      setSelectedCustomer(newCust);
    }
    setNewOpen(false);
    setEditingCustomer(null);
    setCName('');
    setCPhone('');
    setCAddress('');
    await refresh();
  };

  const handleReceivePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness || !user) return;
    const cust = customers.find((c) => c.id === payCustomerId);
    const acc = accounts.find((a) => a.id === payAccountId) || accounts[0];
    if (!cust || !acc) return;

    await recordCustomerPayment({
      businessId: activeBusiness.id,
      date: payDate,
      customerId: cust.id,
      customerName: cust.name,
      amount: toMinorUnits(payAmount, currency),
      accountId: acc.id,
      accountName: acc.name,
      notes: payNotes,
      user: { id: user.id, name: user.name },
    });

    setPayOpen(false);
    setPayAmount('');
    setPayNotes('');
    await refresh();
  };

  if (!activeBusiness) return null;

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('nav.customers')}
        subtitle="Customer profiles, credit balances, payments, and statements"
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() =>
                exportToCSV(
                  'Hisaably_Customers',
                  ['Code', 'Name', 'Phone', 'Total Purchases', 'Total Paid', 'Outstanding'],
                  summaries.map((s) => [
                    s.customer.code,
                    s.customer.name,
                    s.customer.phone,
                    fromMinorUnits(s.totalPurchases, currency),
                    fromMinorUnits(s.totalPaid, currency),
                    fromMinorUnits(s.outstanding, currency),
                  ])
                )
              }
            >
              <Download className="w-4 h-4" />
              {t('action.exportCsv')}
            </Button>
            <Button variant="secondary" onClick={() => setPayOpen(true)}>
              <ArrowDownLeft className="w-4 h-4 text-[var(--success)]" />
              {t('action.receivePayment')}
            </Button>
            <Button onClick={() => setNewOpen(true)}>
              <Plus className="w-4 h-4" />
              {t('action.addCustomer')}
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-3 gap-3">
        <MetricCard label="Total Customers" value={String(kpis.totalCount)} />
        <MetricCard
          label="Customers Owing"
          value={String(kpis.owingCount)}
          tone={kpis.owingCount > 0 ? 'warning' : 'neutral'}
        />
        <MetricCard
          label="Total Receivables"
          value={formatMoney(kpis.totalReceivables, currency)}
          tone="primary"
        />
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <SearchBar value={query} onChange={setQuery} placeholder="Search name, phone, or customer ID..." />
        </div>
        <div className="flex gap-1.5">
          {(['all', 'owing', 'settled'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setFilterMode(m)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold border capitalize ${
                filterMode === m
                  ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                  : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-secondary)]'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {summaries.length === 0 ? (
        <EmptyState
          icon={<Users className="w-6 h-6" />}
          title="No customers yet"
          description="Add your first customer to start tracking sales and outstanding balances."
          action={
            <Button onClick={() => setNewOpen(true)}>
              <Plus className="w-4 h-4" />
              {t('action.addCustomer')}
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Customer List */}
          <FinancialCard className="lg:col-span-1">
            <div className="divide-y divide-[var(--border)]">
              {summaries.map((s) => {
                const active = selectedCustomer?.id === s.customer.id;
                return (
                  <button
                    key={s.customer.id}
                    type="button"
                    onClick={() => setSelectedCustomer(s.customer)}
                    className={`w-full text-start py-3 px-2.5 -mx-2.5 rounded-xl flex items-center justify-between gap-2 transition-colors ${
                      active ? 'bg-[var(--primary-soft)]' : 'hover:bg-[var(--surface-elevated)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-sm truncate">{s.customer.name}</div>
                      <div className="text-xs text-[var(--text-muted)]">
                        {s.customer.code} • {s.customer.phone}
                      </div>
                    </div>
                    <div className="text-end shrink-0">
                      <div
                        className={`text-sm font-bold tabular-nums ${
                          s.outstanding > 0 ? 'text-[var(--warning)]' : 'text-[var(--success)]'
                        }`}
                      >
                        {formatMoney(s.outstanding, currency)}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {s.outstanding > 0 ? 'Owing' : 'Settled'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </FinancialCard>

          {/* Customer Profile */}
          <div className="lg:col-span-2 space-y-4">
            {!selectedCustomer || !selectedSummary ? (
              <FinancialCard>
                <p className="text-sm text-[var(--text-muted)] py-8 text-center">
                  Select a customer to view their profile, balance, and statement.
                </p>
              </FinancialCard>
            ) : (
              <>
                <FinancialCard
                  title={selectedCustomer.name}
                  subtitle={`${selectedCustomer.code} • ${selectedCustomer.phone} • ${
                    selectedCustomer.address || 'No address'
                  } • Joined ${formatDisplayDate(selectedCustomer.createdAt)}`}
                  action={
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        onClick={() => navigate(`/sales?new=1&customerId=${selectedCustomer.id}`)}
                      >
                        + Sale
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setPayCustomerId(selectedCustomer.id);
                          setPayOpen(true);
                        }}
                      >
                        Receive Payment
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => setStmtOpen(true)}>
                        <FileText className="w-3.5 h-3.5" />
                        Statement
                      </Button>
                      {selectedSummary.outstanding > 0 && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            openWhatsAppMessage(
                              selectedCustomer.phone,
                              `Assalamu alaikum ${selectedCustomer.name}, your current balance with ${activeBusiness.name} is ${formatMoney(
                                selectedSummary.outstanding,
                                currency
                              )}.`
                            )
                          }
                        >
                          <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                          Remind
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => openEditCustomer(selectedCustomer)}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  }
                >
                  <div className="grid grid-cols-3 gap-3">
                    <MetricCard
                      label={t('metric.totalPurchases')}
                      value={formatMoney(selectedSummary.totalPurchases, currency)}
                    />
                    <MetricCard
                      label={t('metric.totalPaid')}
                      value={formatMoney(selectedSummary.totalPaid, currency)}
                      tone="success"
                    />
                    <MetricCard
                      label={t('metric.outstanding')}
                      value={formatMoney(selectedSummary.outstanding, currency)}
                      tone={selectedSummary.outstanding > 0 ? 'warning' : 'neutral'}
                    />
                  </div>
                </FinancialCard>

                <FinancialCard title="Transaction History">
                  {selectedTxs.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] py-4 text-center">
                      No transactions for this customer yet.
                    </p>
                  ) : (
                    <TransactionTimeline
                      transactions={selectedTxs}
                      currency={currency}
                      onSelect={(tx) => setSelectedTx(tx)}
                    />
                  )}
                </FinancialCard>
              </>
            )}
          </div>
        </div>
      )}

      {/* Add / Edit Customer Dialog */}
      <Dialog
        open={newOpen}
        onClose={() => {
          setNewOpen(false);
          setEditingCustomer(null);
        }}
        title={editingCustomer ? `Edit ${editingCustomer.name}` : t('action.addCustomer')}
      >
        <form onSubmit={handleSaveCustomer} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Name</label>
            <input
              required
              value={cName}
              onChange={(e) => setCName(e.target.value)}
              placeholder="Ahmed Ali"
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Phone</label>
            <input
              required
              value={cPhone}
              onChange={(e) => setCPhone(e.target.value)}
              placeholder="+252 61 500 0000"
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Address</label>
            <input
              value={cAddress}
              onChange={(e) => setCAddress(e.target.value)}
              placeholder="Hodan District"
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setNewOpen(false)}>
              {t('action.cancel')}
            </Button>
            <Button type="submit">{t('action.save')}</Button>
          </div>
        </form>
      </Dialog>

      {/* Receive Payment Dialog */}
      <Dialog open={payOpen} onClose={() => setPayOpen(false)} title={t('action.receivePayment')}>
        <form onSubmit={handleReceivePayment} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Customer
            </label>
            <select
              value={payCustomerId}
              onChange={(e) => setPayCustomerId(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Amount
              </label>
              <input
                type="number"
                required
                min="0.01"
                step="any"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Date
              </label>
              <input
                type="date"
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Deposit To Account
            </label>
            <select
              value={payAccountId}
              onChange={(e) => setPayAccountId(e.target.value)}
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
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
              placeholder="Partial payment"
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setPayOpen(false)}>
              {t('action.cancel')}
            </Button>
            <Button type="submit">Record Payment</Button>
          </div>
        </form>
      </Dialog>

      {/* Statement Modal */}
      <Dialog
        open={stmtOpen && !!selectedCustomer && !!statement}
        onClose={() => setStmtOpen(false)}
        title="Customer Statement"
        maxWidth="max-w-3xl"
      >
        {selectedCustomer && statement && (
          <StatementPreview
            title="CUSTOMER STATEMENT"
            entityName={selectedCustomer.name}
            entitySub={`${selectedCustomer.code} • ${selectedCustomer.phone}`}
            business={activeBusiness}
            from={monthRange.from}
            to={monthRange.to}
            openingBalance={statement.openingBalance}
            totalDebitLabel="Sales"
            totalDebit={statement.totalSales}
            totalCreditLabel="Payments"
            totalCredit={statement.totalPayments + statement.totalReturns}
            closingBalance={statement.closingBalance}
            lines={statement.lines}
          />
        )}
      </Dialog>

      <Dialog
        open={!!selectedTx}
        onClose={() => setSelectedTx(null)}
        title={selectedTx ? `Transaction ${selectedTx.referenceNumber}` : ''}
        maxWidth="max-w-xl"
      >
        {selectedTx && (
          <ReceiptPreview
            business={activeBusiness}
            transaction={selectedTx}
            canManage={user?.role === 'owner'}
            onReturn={async (tx) => {
              if (!user) return;
              await createCustomerReturn({
                businessId: activeBusiness.id,
                date: toISODate(),
                originalSale: tx,
                refundCash: tx.paidAmount > 0 && tx.remainingAmount === 0,
                user: { id: user.id, name: user.name },
              });
              setSelectedTx(null);
              await refresh();
            }}
            onCancel={async (tx) => {
              if (!user) return;
              await cancelTransaction(tx, { id: user.id, name: user.name });
              setSelectedTx(null);
              await refresh();
            }}
          />
        )}
      </Dialog>
    </div>
  );
}
