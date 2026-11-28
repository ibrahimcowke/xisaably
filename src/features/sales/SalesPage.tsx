import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDownLeft, Barcode, Download, Plus, Receipt, RotateCcw, Trash2 } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { useI18n } from '../../app/providers/I18nProvider';
import { useWorkspace } from '../../app/providers/WorkspaceDataProvider';
import { ReceiptPreview } from '../../components/financial/ReceiptPreview';
import {
  Button,
  Dialog,
  EmptyState,
  FinancialCard,
  MetricCard,
  PageHeader,
  SearchBar,
  StatusBadge,
} from '../../components/ui/Primitives';
import { calculateProductStock } from '../../lib/accounting/inventory';
import { formatDisplayDate, toISODate } from '../../lib/formatting/date';
import { formatMoney, fromMinorUnits, multiplyMinor, toMinorUnits } from '../../lib/formatting/money';
import {
  cancelTransaction,
  convertQuoteToSale,
  createCustomerReturn,
  createSaleTransaction,
  recordCustomerPayment,
} from '../../services/database/engine';
import { exportToCSV } from '../../services/exports/exportService';
import type { Transaction } from '../../types/domain';

type SalesTab = 'all' | 'paid' | 'credit' | 'overdue' | 'draft' | 'returns';

export function SalesPage() {
  const { activeBusiness, user } = useAuth();
  const { t } = useI18n();
  const { customers, products, stockMovements, accounts, transactions, refresh } = useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();

  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<SalesTab>('all');
  const [newOpen, setNewOpen] = useState(false);
  const [returnOpen, setReturnOpen] = useState(false);
  const [payInvoice, setPayInvoice] = useState<Transaction | null>(null);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);

  // Sale Form State
  const [customerId, setCustomerId] = useState('');
  const [date, setDate] = useState(toISODate());
  const [dueDate, setDueDate] = useState('');
  const [scanInput, setScanInput] = useState('');
  const [accountId, setAccountId] = useState('');
  const [discountInput, setDiscountInput] = useState('0');
  const [paidInput, setPaidInput] = useState('');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<Array<{ productId: string; quantity: number; unitPriceMajor: number }>>([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Return / Credit Note Modal State
  const [returnSaleId, setReturnSaleId] = useState('');
  const [returnRefundCash, setReturnRefundCash] = useState(false);
  const [returnNotes, setReturnNotes] = useState('');

  // Quick Receive Payment on Invoice
  const [payAmt, setPayAmt] = useState('');
  const [payAccId, setPayAccId] = useState('');

  const currency = activeBusiness?.currency || 'USD';
  const today = toISODate();

  useEffect(() => {
    const cid = searchParams.get('customerId');
    if (cid) setCustomerId(cid);
    if (searchParams.get('new') === '1') {
      setNewOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (newOpen) {
      if (!customerId && customers[0]) setCustomerId(customers[0].id);
      if (!accountId && accounts[0]) setAccountId(accounts[0].id);
      if (lines.length === 0 && products[0]) {
        setLines([
          {
            productId: products[0].id,
            quantity: 1,
            unitPriceMajor: fromMinorUnits(products[0].sellingPrice, currency),
          },
        ]);
      }
    }
  }, [newOpen, customers, accounts, products, customerId, accountId, lines.length, currency]);

  const allSalesAndReturns = useMemo(() => {
    return transactions
      .filter((tx) => tx.type === 'sale' || tx.type === 'customer_return')
      .map((tx) =>
        tx.type === 'sale' &&
        tx.remainingAmount > 0 &&
        tx.dueDate &&
        tx.dueDate < today &&
        tx.status !== 'cancelled' &&
        tx.status !== 'draft'
          ? { ...tx, status: 'overdue' as const }
          : tx
      );
  }, [transactions, today]);

  const kpis = useMemo(() => {
    let totalSales = 0;
    let collected = 0;
    let unpaidCredit = 0;
    let totalReturns = 0;

    for (const tx of allSalesAndReturns) {
      if (tx.status === 'cancelled' || tx.status === 'draft') continue;
      if (tx.type === 'sale') {
        totalSales += tx.total;
        collected += tx.paidAmount;
        unpaidCredit += tx.remainingAmount;
      } else if (tx.type === 'customer_return') {
        totalReturns += tx.total;
      }
    }
    return { totalSales, collected, unpaidCredit, totalReturns };
  }, [allSalesAndReturns]);

  const filteredList = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allSalesAndReturns
      .filter((tx) => {
        if (activeTab === 'returns') return tx.type === 'customer_return';
        if (tx.type !== 'sale') return false;
        if (activeTab === 'paid') return tx.status === 'paid';
        if (activeTab === 'credit') return tx.status === 'credit' || tx.status === 'partially_paid';
        if (activeTab === 'overdue') return tx.status === 'overdue';
        if (activeTab === 'draft') return tx.status === 'draft';
        return true;
      })
      .filter(
        (tx) =>
          !q ||
          tx.referenceNumber.toLowerCase().includes(q) ||
          (tx.customerName || '').toLowerCase().includes(q)
      );
  }, [allSalesAndReturns, activeTab, query]);

  const returnableSales = useMemo(
    () =>
      allSalesAndReturns.filter(
        (tx) =>
          tx.type === 'sale' &&
          tx.status !== 'cancelled' &&
          tx.status !== 'draft' &&
          tx.status !== 'returned'
      ),
    [allSalesAndReturns]
  );

  const computedTotals = useMemo(() => {
    const subtotal = lines.reduce(
      (sum, l) => sum + multiplyMinor(toMinorUnits(l.unitPriceMajor, currency), l.quantity),
      0
    );
    const discount = toMinorUnits(discountInput || 0, currency);
    const total = Math.max(0, subtotal - discount);
    const paid = paidInput === '' ? total : toMinorUnits(paidInput, currency);
    const remaining = Math.max(0, total - Math.min(total, paid));
    return { subtotal, discount, total, paid, remaining };
  }, [lines, discountInput, paidInput, currency]);

  const handleBarcodeScan = () => {
    const code = scanInput.trim().toLowerCase();
    if (!code) return;
    const found = products.find(
      (p) =>
        p.sku.toLowerCase() === code ||
        (p.barcode || '').toLowerCase() === code ||
        p.name.toLowerCase().includes(code)
    );
    if (!found) {
      setFormError(`No product matched barcode/SKU "${scanInput}".`);
      return;
    }
    setFormError(null);
    setLines((prev) => {
      const existing = prev.find((l) => l.productId === found.id);
      if (existing) {
        return prev.map((l) => (l.productId === found.id ? { ...l, quantity: l.quantity + 1 } : l));
      }
      return [
        ...prev,
        {
          productId: found.id,
          quantity: 1,
          unitPriceMajor: fromMinorUnits(found.sellingPrice, currency),
        },
      ];
    });
    setScanInput('');
  };

  const submitSale = async (isDraft: boolean) => {
    if (!activeBusiness || !user) return;
    setFormError(null);
    if (!customerId) {
      setFormError('Please select a customer.');
      return;
    }
    if (lines.length === 0) {
      setFormError('Add at least one product.');
      return;
    }

    const customer = customers.find((c) => c.id === customerId);
    const account = accounts.find((a) => a.id === accountId) || accounts[0];
    if (!customer || !account) return;

    setSubmitting(true);
    try {
      const created = await createSaleTransaction({
        businessId: activeBusiness.id,
        date,
        dueDate: dueDate || undefined,
        customerId: customer.id,
        customerName: customer.name,
        items: lines.map((l) => ({
          productId: l.productId,
          quantity: Number(l.quantity) || 1,
          unitPrice: toMinorUnits(l.unitPriceMajor, currency),
        })),
        discount: computedTotals.discount,
        paidAmount: isDraft ? 0 : computedTotals.paid,
        accountId: account.id,
        accountName: account.name,
        notes,
        isDraft,
        user: { id: user.id, name: user.name },
      });
      setNewOpen(false);
      setLines([]);
      setDiscountInput('0');
      setPaidInput('');
      setDueDate('');
      setNotes('');
      setSelectedTx(created);
      await refresh();
    } catch {
      setFormError(t('common.errorFriendly'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness || !user) return;
    const orig = returnableSales.find((s) => s.id === returnSaleId);
    if (!orig) return;

    const created = await createCustomerReturn({
      businessId: activeBusiness.id,
      date: today,
      originalSale: orig,
      refundCash: returnRefundCash,
      notes: returnNotes.trim() || undefined,
      user: { id: user.id, name: user.name },
    });
    setReturnOpen(false);
    setReturnNotes('');
    setSelectedTx(created);
    await refresh();
  };

  const handlePayInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness || !user || !payInvoice || !payInvoice.customerId) return;
    const acc = accounts.find((a) => a.id === payAccId) || accounts[0];
    if (!acc) return;

    await recordCustomerPayment({
      businessId: activeBusiness.id,
      date: today,
      customerId: payInvoice.customerId,
      customerName: payInvoice.customerName || 'Customer',
      amount: toMinorUnits(payAmt, currency),
      accountId: acc.id,
      accountName: acc.name,
      notes: `Payment for ${payInvoice.referenceNumber}`,
      user: { id: user.id, name: user.name },
    });
    setPayInvoice(null);
    setPayAmt('');
    await refresh();
  };

  if (!activeBusiness) return null;

  const selectedCustomerObj = selectedTx?.customerId
    ? customers.find((c) => c.id === selectedTx.customerId)
    : undefined;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Sales & Invoices"
        subtitle="Pretty invoices, quotes, credit sales, payments, and return credit notes"
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() =>
                exportToCSV(
                  'Hisaably_Sales',
                  ['Date', 'Reference', 'Type', 'Customer', 'Total', 'Paid', 'Remaining', 'Status'],
                  filteredList.map((s) => [
                    s.date,
                    s.referenceNumber,
                    s.type,
                    s.customerName || '',
                    fromMinorUnits(s.total, currency),
                    fromMinorUnits(s.paidAmount, currency),
                    fromMinorUnits(s.remainingAmount, currency),
                    s.status,
                  ])
                )
              }
            >
              <Download className="w-4 h-4" />
              {t('action.exportCsv')}
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setReturnSaleId(returnableSales[0]?.id || '');
                setReturnOpen(true);
              }}
            >
              <RotateCcw className="w-4 h-4 text-[var(--warning)]" />
              Return / Credit Note
            </Button>
            <Button onClick={() => setNewOpen(true)}>
              <Plus className="w-4 h-4" />
              {t('action.newSale')}
            </Button>
          </>
        }
      />

      {/* Sales KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricCard
          label="Total Invoiced"
          value={formatMoney(kpis.totalSales, currency)}
          tone="primary"
        />
        <MetricCard
          label="Collected"
          value={formatMoney(kpis.collected, currency)}
          tone="success"
        />
        <MetricCard
          label="Credit / Unpaid"
          value={formatMoney(kpis.unpaidCredit, currency)}
          tone={kpis.unpaidCredit > 0 ? 'warning' : 'neutral'}
        />
        <MetricCard
          label="Returns / Credit Notes"
          value={formatMoney(kpis.totalReturns, currency)}
        />
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', 'All Invoices'],
              ['paid', 'Paid'],
              ['credit', 'Credit & Partial'],
              ['overdue', 'Overdue'],
              ['draft', 'Quotes'],
              ['returns', 'Returns / Credit Notes'],
            ] as Array<[SalesTab, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                activeTab === key
                  ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                  : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-secondary)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="w-full md:w-72">
          <SearchBar value={query} onChange={setQuery} placeholder="Search invoice # or customer..." />
        </div>
      </div>

      {filteredList.length === 0 ? (
        <EmptyState
          icon={<Receipt className="w-6 h-6" />}
          title="No invoices or credit notes found"
          description="Create a sale, quote, or return credit note to see it here."
          action={
            <Button onClick={() => setNewOpen(true)}>
              <Plus className="w-4 h-4" />
              {t('action.newSale')}
            </Button>
          }
        />
      ) : (
        <FinancialCard>
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] text-xs uppercase text-[var(--text-muted)]">
                  <th className="py-2.5 text-start font-medium">Reference</th>
                  <th className="py-2.5 text-start font-medium">Date</th>
                  <th className="py-2.5 text-start font-medium">Customer</th>
                  <th className="py-2.5 text-end font-medium">Total</th>
                  <th className="py-2.5 text-end font-medium">Paid</th>
                  <th className="py-2.5 text-end font-medium">Balance</th>
                  <th className="py-2.5 text-end font-medium">Status</th>
                  <th className="py-2.5 text-end font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {filteredList.map((s) => (
                  <tr
                    key={s.id}
                    onClick={() => setSelectedTx(s)}
                    className="hover:bg-[var(--surface-elevated)] cursor-pointer"
                  >
                    <td className="py-3 font-mono-num text-xs font-semibold text-[var(--primary)]">
                      {s.referenceNumber}
                    </td>
                    <td className="py-3">{formatDisplayDate(s.date)}</td>
                    <td className="py-3 font-medium">{s.customerName}</td>
                    <td className="py-3 text-end tabular-nums font-semibold">
                      {formatMoney(s.total, currency)}
                    </td>
                    <td className="py-3 text-end tabular-nums text-[var(--success)]">
                      {formatMoney(s.paidAmount, currency)}
                    </td>
                    <td className="py-3 text-end tabular-nums text-[var(--warning)]">
                      {formatMoney(s.remainingAmount, currency)}
                    </td>
                    <td className="py-3 text-end">
                      <StatusBadge status={s.status} />
                    </td>
                    <td className="py-3 text-end" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1">
                        {s.type === 'sale' &&
                          s.remainingAmount > 0 &&
                          s.status !== 'cancelled' &&
                          s.status !== 'draft' && (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                setPayInvoice(s);
                                setPayAmt(String(fromMinorUnits(s.remainingAmount, currency)));
                                setPayAccId(accounts[0]?.id || '');
                              }}
                            >
                              <ArrowDownLeft className="w-3.5 h-3.5 text-[var(--success)]" />
                              Pay
                            </Button>
                          )}
                        <Button size="sm" variant="ghost" onClick={() => setSelectedTx(s)}>
                          Invoice
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="md:hidden divide-y divide-[var(--border)]">
            {filteredList.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedTx(s)}
                className="w-full text-start py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-xs font-semibold text-[var(--primary)]">
                      {s.referenceNumber}
                    </span>
                    <span className="font-medium truncate">{s.customerName}</span>
                  </div>
                  <div className="text-xs text-[var(--text-muted)] mt-0.5">
                    {formatDisplayDate(s.date)} • Paid {formatMoney(s.paidAmount, currency)}
                  </div>
                </div>
                <div className="text-end shrink-0">
                  <div className="font-bold tabular-nums">{formatMoney(s.total, currency)}</div>
                  <StatusBadge status={s.status} />
                </div>
              </button>
            ))}
          </div>
        </FinancialCard>
      )}

      {/* New Sale / Quote Dialog */}
      <Dialog open={newOpen} onClose={() => setNewOpen(false)} title={t('action.newSale')} maxWidth="max-w-2xl">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitSale(false);
          }}
          className="space-y-4"
        >
          {formError && (
            <div className="p-3 rounded-xl bg-red-500/10 text-xs text-red-700 dark:text-red-300">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                {t('common.customer')}
              </label>
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              >
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phone})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                {t('common.date')}
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Due Date (Optional)
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
          </div>

          <div className="flex gap-2">
            <div className="relative flex-1">
              <Barcode className="w-4 h-4 text-[var(--text-muted)] absolute start-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={scanInput}
                onChange={(e) => setScanInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleBarcodeScan();
                  }
                }}
                placeholder="Scan barcode or type SKU (press Enter)..."
                className="w-full h-9 ps-9 pe-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-xs"
              />
            </div>
            <Button type="button" variant="secondary" size="sm" onClick={handleBarcodeScan}>
              Scan / Add
            </Button>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-[var(--text-muted)]">
                Products
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  const first = products[0];
                  if (!first) return;
                  setLines((prev) => [
                    ...prev,
                    {
                      productId: first.id,
                      quantity: 1,
                      unitPriceMajor: fromMinorUnits(first.sellingPrice, currency),
                    },
                  ]);
                }}
              >
                <Plus className="w-3.5 h-3.5" />
                Add Product
              </Button>
            </div>

            {lines.map((line, idx) => {
              const prod = products.find((p) => p.id === line.productId);
              const stock = prod ? calculateProductStock(prod.id, stockMovements) : 0;
              return (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-end p-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]"
                >
                  <div className="col-span-12 sm:col-span-5">
                    <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                      Product (Stock: {stock})
                    </label>
                    <select
                      value={line.productId}
                      onChange={(e) => {
                        const nextProd = products.find((p) => p.id === e.target.value);
                        setLines((prev) =>
                          prev.map((l, i) =>
                            i === idx
                              ? {
                                  ...l,
                                  productId: e.target.value,
                                  unitPriceMajor: nextProd
                                    ? fromMinorUnits(nextProd.sellingPrice, currency)
                                    : l.unitPriceMajor,
                                }
                              : l
                          )
                        );
                      }}
                      className="w-full h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-sm"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-5 sm:col-span-3">
                    <label className="block text-[11px] text-[var(--text-muted)] mb-1">Qty</label>
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      value={line.quantity}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((l, i) => (i === idx ? { ...l, quantity: Number(e.target.value) } : l))
                        )
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-sm tabular-nums"
                    />
                  </div>
                  <div className="col-span-5 sm:col-span-3">
                    <label className="block text-[11px] text-[var(--text-muted)] mb-1">Price</label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={line.unitPriceMajor}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((l, i) =>
                            i === idx ? { ...l, unitPriceMajor: Number(e.target.value) } : l
                          )
                        )
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-sm tabular-nums"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                      className="h-9 w-9 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--danger)]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                {t('common.discount')}
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Paid Now (Blank = Full)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                placeholder={String(fromMinorUnits(computedTotals.total, currency))}
                value={paidInput}
                onChange={(e) => setPaidInput(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm tabular-nums"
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

          <div className="rounded-xl bg-[var(--primary-soft)] border border-[var(--primary)]/20 p-3.5 flex flex-wrap items-center justify-between gap-3 text-sm">
            <div>
              <span className="text-xs text-[var(--text-secondary)] block">Total</span>
              <span className="text-lg font-bold tabular-nums text-[var(--primary)]">
                {formatMoney(computedTotals.total, currency)}
              </span>
            </div>
            <div>
              <span className="text-xs text-[var(--text-secondary)] block">Paid</span>
              <span className="font-semibold tabular-nums text-[var(--success)]">
                {formatMoney(computedTotals.paid, currency)}
              </span>
            </div>
            <div>
              <span className="text-xs text-[var(--text-secondary)] block">Remaining (Credit)</span>
              <span className="font-semibold tabular-nums text-[var(--warning)]">
                {formatMoney(computedTotals.remaining, currency)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setNewOpen(false)}>
              {t('action.cancel')}
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={submitting}
              onClick={() => void submitSale(true)}
            >
              Save as Quote
            </Button>
            <Button type="submit" disabled={submitting}>
              {t('action.completeSale')}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Issue Return / Credit Note Dialog */}
      <Dialog
        open={returnOpen}
        onClose={() => setReturnOpen(false)}
        title="Issue Return / Credit Note"
      >
        <form onSubmit={handleCreateReturn} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Select Original Invoice
            </label>
            <select
              required
              value={returnSaleId}
              onChange={(e) => setReturnSaleId(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
            >
              {returnableSales.length === 0 && <option value="">No returnable invoices</option>}
              {returnableSales.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.referenceNumber} — {s.customerName} ({formatMoney(s.total, currency)})
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={returnRefundCash}
              onChange={(e) => setReturnRefundCash(e.target.checked)}
              className="rounded"
            />
            <span>Refund cash now (uncheck to credit Customer Accounts Receivable)</span>
          </label>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Return Reason / Notes
            </label>
            <input
              value={returnNotes}
              onChange={(e) => setReturnNotes(e.target.value)}
              placeholder="Damaged or returned by customer"
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setReturnOpen(false)}>
              {t('action.cancel')}
            </Button>
            <Button type="submit" disabled={!returnSaleId}>
              Create Credit Note
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Quick Receive Payment Dialog */}
      <Dialog
        open={!!payInvoice}
        onClose={() => setPayInvoice(null)}
        title={payInvoice ? `Receive Payment — ${payInvoice.referenceNumber}` : ''}
      >
        <form onSubmit={handlePayInvoice} className="space-y-3.5">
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
                value={payAmt}
                onChange={(e) => setPayAmt(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Deposit To
              </label>
              <select
                value={payAccId}
                onChange={(e) => setPayAccId(e.target.value)}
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
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setPayInvoice(null)}>
              {t('action.cancel')}
            </Button>
            <Button type="submit">Record Payment</Button>
          </div>
        </form>
      </Dialog>

      {/* Pretty Invoice / Credit Note Modal */}
      <Dialog
        open={!!selectedTx}
        onClose={() => setSelectedTx(null)}
        title={selectedTx ? `${selectedTx.type === 'customer_return' ? 'Credit Note' : 'Invoice'} ${selectedTx.referenceNumber}` : ''}
        maxWidth="max-w-2xl"
      >
        {selectedTx && (
          <ReceiptPreview
            business={activeBusiness}
            transaction={selectedTx}
            customerPhone={selectedCustomerObj?.phone}
            customerAddress={selectedCustomerObj?.address}
            canManage={user?.role === 'owner'}
            onConvertQuote={async (quote) => {
              if (!user) return;
              const converted = await convertQuoteToSale(quote, { id: user.id, name: user.name });
              setSelectedTx(converted);
              await refresh();
            }}
            onReturn={async (tx) => {
              if (!user) return;
              const created = await createCustomerReturn({
                businessId: activeBusiness.id,
                date: toISODate(),
                originalSale: tx,
                refundCash: tx.paidAmount > 0 && tx.remainingAmount === 0,
                user: { id: user.id, name: user.name },
              });
              setSelectedTx(created);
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
