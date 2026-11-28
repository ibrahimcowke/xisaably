import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Download, FileText, Pencil, Plus, Truck } from 'lucide-react';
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
import { getVendorStatement, getVendorSummary } from '../../lib/accounting/payables';
import { getPresetDateRange, toISODate } from '../../lib/formatting/date';
import { formatMoney, fromMinorUnits, toMinorUnits } from '../../lib/formatting/money';
import { db } from '../../services/database/db';
import { recordVendorPayment, uid } from '../../services/database/engine';
import { exportToCSV } from '../../services/exports/exportService';
import type { Transaction, Vendor } from '../../types/domain';

export function VendorsPage() {
  const { activeBusiness, user } = useAuth();
  const { t } = useI18n();
  const { vendors, transactions, accounts, refresh } = useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();

  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'payable' | 'settled'>('all');
  const [selectedVendor, setSelectedVendor] = useState<Vendor | null>(null);
  const [editingVendor, setEditingVendor] = useState<Vendor | null>(null);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [stmtOpen, setStmtOpen] = useState(false);

  const [vName, setVName] = useState('');
  const [vCompany, setVCompany] = useState('');
  const [vPhone, setVPhone] = useState('');
  const [vAddress, setVAddress] = useState('');
  const [vOpening, setVOpening] = useState('0');

  const [payVendorId, setPayVendorId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payAccountId, setPayAccountId] = useState('');
  const [payDate, setPayDate] = useState(toISODate());

  const currency = activeBusiness?.currency || 'USD';

  useEffect(() => {
    const id = searchParams.get('id');
    if (id) {
      const found = vendors.find((v) => v.id === id);
      if (found) setSelectedVendor(found);
    }
    if (searchParams.get('pay') === '1') {
      setPayOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, vendors, setSearchParams]);

  useEffect(() => {
    if (payOpen) {
      if (!payVendorId && (selectedVendor?.id || vendors[0]?.id)) {
        setPayVendorId(selectedVendor?.id || vendors[0].id);
      }
      if (!payAccountId && accounts[0]) setPayAccountId(accounts[0].id);
    }
  }, [payOpen, payVendorId, payAccountId, selectedVendor, vendors, accounts]);

  const allSummaries = useMemo(
    () => vendors.map((v) => getVendorSummary(v, transactions)),
    [vendors, transactions]
  );

  const kpis = useMemo(() => {
    const payable = allSummaries.filter((s) => s.outstanding > 0);
    return {
      totalCount: allSummaries.length,
      payableCount: payable.length,
      totalPayables: payable.reduce((sum, s) => sum + s.outstanding, 0),
    };
  }, [allSummaries]);

  const summaries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allSummaries
      .filter((s) => {
        if (filterMode === 'payable') return s.outstanding > 0;
        if (filterMode === 'settled') return s.outstanding <= 0;
        return true;
      })
      .filter(
        (s) =>
          !q ||
          s.vendor.name.toLowerCase().includes(q) ||
          s.vendor.phone.toLowerCase().includes(q)
      );
  }, [allSummaries, filterMode, query]);

  const selectedSummary = useMemo(
    () => (selectedVendor ? getVendorSummary(selectedVendor, transactions) : null),
    [selectedVendor, transactions]
  );

  const monthRange = getPresetDateRange('this_month');
  const statement = useMemo(() => {
    if (!selectedVendor) return null;
    return getVendorStatement(selectedVendor, transactions, monthRange.from, monthRange.to);
  }, [selectedVendor, transactions, monthRange.from, monthRange.to]);

  const openEditVendor = (v: Vendor) => {
    setEditingVendor(v);
    setVName(v.name);
    setVCompany(v.company || '');
    setVPhone(v.phone);
    setVAddress(v.address);
    setVOpening(String(fromMinorUnits(v.openingBalance, currency)));
    setNewOpen(true);
  };

  const handleSaveVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness) return;
    if (editingVendor) {
      await db.vendors.update(editingVendor.id, {
        name: vName.trim(),
        company: vCompany.trim(),
        phone: vPhone.trim(),
        address: vAddress.trim(),
        openingBalance: toMinorUnits(vOpening || 0, currency),
      });
      setSelectedVendor({
        ...editingVendor,
        name: vName.trim(),
        company: vCompany.trim(),
        phone: vPhone.trim(),
        address: vAddress.trim(),
        openingBalance: toMinorUnits(vOpening || 0, currency),
      });
    } else {
      const vendor: Vendor = {
        id: uid('ven'),
        businessId: activeBusiness.id,
        name: vName.trim(),
        company: vCompany.trim(),
        phone: vPhone.trim(),
        address: vAddress.trim(),
        openingBalance: toMinorUnits(vOpening || 0, currency),
        status: 'active',
        createdAt: new Date().toISOString(),
      };
      await db.vendors.add(vendor);
      setSelectedVendor(vendor);
    }
    setNewOpen(false);
    setEditingVendor(null);
    setVName('');
    setVCompany('');
    setVPhone('');
    setVAddress('');
    setVOpening('0');
    await refresh();
  };

  const handlePayVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness || !user) return;
    const ven = vendors.find((v) => v.id === payVendorId);
    const acc = accounts.find((a) => a.id === payAccountId) || accounts[0];
    if (!ven || !acc) return;

    await recordVendorPayment({
      businessId: activeBusiness.id,
      date: payDate,
      vendorId: ven.id,
      vendorName: ven.name,
      amount: toMinorUnits(payAmount, currency),
      accountId: acc.id,
      accountName: acc.name,
      user: { id: user.id, name: user.name },
    });

    setPayOpen(false);
    setPayAmount('');
    await refresh();
  };

  if (!activeBusiness) return null;

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('nav.vendors')}
        subtitle="Suppliers, purchases, payables, and vendor statements"
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() =>
                exportToCSV(
                  'Hisaably_Vendors',
                  ['Name', 'Company', 'Phone', 'Total Purchases', 'Total Paid', 'Outstanding'],
                  summaries.map((s) => [
                    s.vendor.name,
                    s.vendor.company || '',
                    s.vendor.phone,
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
              <ArrowUpRight className="w-4 h-4 text-[var(--danger)]" />
              {t('action.payVendor')}
            </Button>
            <Button onClick={() => setNewOpen(true)}>
              <Plus className="w-4 h-4" />
              {t('action.addVendor')}
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-3 gap-3">
        <MetricCard label="Total Vendors" value={String(kpis.totalCount)} />
        <MetricCard
          label="Vendors to Pay"
          value={String(kpis.payableCount)}
          tone={kpis.payableCount > 0 ? 'danger' : 'neutral'}
        />
        <MetricCard
          label="Total Payables"
          value={formatMoney(kpis.totalPayables, currency)}
          tone="primary"
        />
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <SearchBar value={query} onChange={setQuery} placeholder="Search vendor name or phone..." />
        </div>
        <div className="flex gap-1.5">
          {(['all', 'payable', 'settled'] as const).map((m) => (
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
          icon={<Truck className="w-6 h-6" />}
          title="No vendors yet"
          description="Add your suppliers to track inventory purchases and accounts payable."
          action={
            <Button onClick={() => setNewOpen(true)}>
              <Plus className="w-4 h-4" />
              {t('action.addVendor')}
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <FinancialCard className="lg:col-span-1">
            <div className="divide-y divide-[var(--border)]">
              {summaries.map((s) => (
                <button
                  key={s.vendor.id}
                  type="button"
                  onClick={() => setSelectedVendor(s.vendor)}
                  className={`w-full text-start py-3 px-2.5 -mx-2.5 rounded-xl flex items-center justify-between gap-2 ${
                    selectedVendor?.id === s.vendor.id
                      ? 'bg-[var(--primary-soft)]'
                      : 'hover:bg-[var(--surface-elevated)]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm truncate">{s.vendor.name}</div>
                    <div className="text-xs text-[var(--text-muted)]">{s.vendor.phone}</div>
                  </div>
                  <div className="text-end shrink-0">
                    <div className="text-sm font-bold tabular-nums text-[var(--danger)]">
                      {formatMoney(s.outstanding, currency)}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">Payable</div>
                  </div>
                </button>
              ))}
            </div>
          </FinancialCard>

          <div className="lg:col-span-2 space-y-4">
            {!selectedVendor || !selectedSummary ? (
              <FinancialCard>
                <p className="text-sm text-[var(--text-muted)] py-8 text-center">
                  Select a vendor to view purchases, payables, and statement.
                </p>
              </FinancialCard>
            ) : (
              <>
                <FinancialCard
                  title={selectedVendor.name}
                  subtitle={`${selectedVendor.company || ''} • ${selectedVendor.phone}`}
                  action={
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        onClick={() => navigate(`/purchases?new=1&vendorId=${selectedVendor.id}`)}
                      >
                        + Purchase
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setPayVendorId(selectedVendor.id);
                          setPayOpen(true);
                        }}
                      >
                        Pay Vendor
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => setStmtOpen(true)}>
                        <FileText className="w-3.5 h-3.5" />
                        Statement
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => openEditVendor(selectedVendor)}>
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  }
                >
                  <div className="grid grid-cols-3 gap-3">
                    <MetricCard
                      label="Total Purchases"
                      value={formatMoney(selectedSummary.totalPurchases, currency)}
                    />
                    <MetricCard
                      label="Total Paid"
                      value={formatMoney(selectedSummary.totalPaid, currency)}
                      tone="success"
                    />
                    <MetricCard
                      label="Outstanding Payable"
                      value={formatMoney(selectedSummary.outstanding, currency)}
                      tone={selectedSummary.outstanding > 0 ? 'danger' : 'neutral'}
                    />
                  </div>
                </FinancialCard>

                <FinancialCard title="Vendor Timeline">
                  <TransactionTimeline
                    transactions={transactions.filter((tx) => tx.vendorId === selectedVendor.id)}
                    currency={currency}
                    onSelect={(tx) => setSelectedTx(tx)}
                  />
                </FinancialCard>
              </>
            )}
          </div>
        </div>
      )}

      <Dialog
        open={newOpen}
        onClose={() => {
          setNewOpen(false);
          setEditingVendor(null);
        }}
        title={editingVendor ? `Edit ${editingVendor.name}` : t('action.addVendor')}
      >
        <form onSubmit={handleSaveVendor} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Vendor Name
            </label>
            <input
              required
              value={vName}
              onChange={(e) => setVName(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Company
              </label>
              <input
                value={vCompany}
                onChange={(e) => setVCompany(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Phone</label>
              <input
                required
                value={vPhone}
                onChange={(e) => setVPhone(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Address
              </label>
              <input
                value={vAddress}
                onChange={(e) => setVAddress(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Opening Balance
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={vOpening}
                onChange={(e) => setVOpening(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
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

      <Dialog open={payOpen} onClose={() => setPayOpen(false)} title={t('action.payVendor')}>
        <form onSubmit={handlePayVendor} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Vendor</label>
            <select
              value={payVendorId}
              onChange={(e) => setPayVendorId(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
            >
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Amount</label>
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
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Date</label>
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
              Pay From Account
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
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setPayOpen(false)}>
              {t('action.cancel')}
            </Button>
            <Button type="submit">Pay Vendor</Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={stmtOpen && !!selectedVendor && !!statement}
        onClose={() => setStmtOpen(false)}
        title="Vendor Statement"
        maxWidth="max-w-3xl"
      >
        {selectedVendor && statement && (
          <StatementPreview
            title="VENDOR STATEMENT"
            entityName={selectedVendor.name}
            entitySub={`${selectedVendor.company || ''} • ${selectedVendor.phone}`}
            business={activeBusiness}
            from={monthRange.from}
            to={monthRange.to}
            openingBalance={statement.openingBalance}
            totalDebitLabel="Purchases"
            totalDebit={statement.totalPurchases}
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
        {selectedTx && <ReceiptPreview business={activeBusiness} transaction={selectedTx} />}
      </Dialog>
    </div>
  );
}
