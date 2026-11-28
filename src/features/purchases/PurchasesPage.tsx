import React, { useEffect, useMemo, useState } from 'react';
import { Download, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';
import { useI18n } from '../../app/providers/I18nProvider';
import { useWorkspace } from '../../app/providers/WorkspaceDataProvider';
import {
  Button,
  Dialog,
  EmptyState,
  FinancialCard,
  PageHeader,
  StatusBadge,
} from '../../components/ui/Primitives';
import { formatDisplayDate, toISODate } from '../../lib/formatting/date';
import { formatMoney, fromMinorUnits, multiplyMinor, toMinorUnits } from '../../lib/formatting/money';
import { createPurchaseTransaction } from '../../services/database/engine';
import { exportToCSV } from '../../services/exports/exportService';

export function PurchasesPage() {
  const { activeBusiness, user } = useAuth();
  const { t } = useI18n();
  const { vendors, products, accounts, transactions, refresh } = useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();

  const [newOpen, setNewOpen] = useState(false);
  const [vendorId, setVendorId] = useState('');
  const [date, setDate] = useState(toISODate());
  const [accountId, setAccountId] = useState('');
  const [additionalCostsInput, setAdditionalCostsInput] = useState('0');
  const [paidInput, setPaidInput] = useState('0');
  const [lines, setLines] = useState<Array<{ productId: string; quantity: number; unitCostMajor: number }>>([]);

  const currency = activeBusiness?.currency || 'USD';

  useEffect(() => {
    const vid = searchParams.get('vendorId');
    const pid = searchParams.get('productId');
    if (vid) setVendorId(vid);
    if (pid) {
      const targetProd = products.find((p) => p.id === pid);
      if (targetProd) {
        setLines([
          {
            productId: targetProd.id,
            quantity: Math.max(10, targetProd.minStock),
            unitCostMajor: fromMinorUnits(targetProd.purchaseCost, currency),
          },
        ]);
      }
    }
    if (searchParams.get('new') === '1') {
      setNewOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, products, currency]);

  useEffect(() => {
    if (newOpen) {
      if (!vendorId && vendors[0]) setVendorId(vendors[0].id);
      if (!accountId && accounts[0]) setAccountId(accounts[0].id);
      if (lines.length === 0 && products[0]) {
        setLines([
          {
            productId: products[0].id,
            quantity: 10,
            unitCostMajor: fromMinorUnits(products[0].purchaseCost, currency),
          },
        ]);
      }
    }
  }, [newOpen, vendorId, accountId, lines.length, vendors, accounts, products, currency]);

  const purchases = useMemo(
    () => transactions.filter((tx) => tx.type === 'purchase'),
    [transactions]
  );

  const totals = useMemo(() => {
    const subtotal = lines.reduce(
      (sum, l) => sum + multiplyMinor(toMinorUnits(l.unitCostMajor, currency), l.quantity),
      0
    );
    const additional = toMinorUnits(additionalCostsInput || 0, currency);
    const total = subtotal + additional;
    const paid = toMinorUnits(paidInput || 0, currency);
    return { total, paid, remaining: Math.max(0, total - paid) };
  }, [lines, additionalCostsInput, paidInput, currency]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness || !user) return;
    const vendor = vendors.find((v) => v.id === vendorId);
    const account = accounts.find((a) => a.id === accountId) || accounts[0];
    if (!vendor || !account || lines.length === 0) return;

    await createPurchaseTransaction({
      businessId: activeBusiness.id,
      date,
      vendorId: vendor.id,
      vendorName: vendor.name,
      items: lines.map((l) => ({
        productId: l.productId,
        quantity: Number(l.quantity) || 1,
        unitCost: toMinorUnits(l.unitCostMajor, currency),
      })),
      additionalCosts: toMinorUnits(additionalCostsInput || 0, currency),
      paidAmount: totals.paid,
      accountId: account.id,
      accountName: account.name,
      user: { id: user.id, name: user.name },
    });

    setNewOpen(false);
    setLines([]);
    setAdditionalCostsInput('0');
    setPaidInput('0');
    await refresh();
  };

  if (!activeBusiness) return null;

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('nav.purchases')}
        subtitle="Stock restocking, supplier bills, and weighted average cost updates"
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() =>
                exportToCSV(
                  'Hisaably_Purchases',
                  ['Date', 'Reference', 'Vendor', 'Total', 'Paid', 'Remaining', 'Status'],
                  purchases.map((p) => [
                    p.date,
                    p.referenceNumber,
                    p.vendorName || '',
                    fromMinorUnits(p.total, currency),
                    fromMinorUnits(p.paidAmount, currency),
                    fromMinorUnits(p.remainingAmount, currency),
                    p.status,
                  ])
                )
              }
            >
              <Download className="w-4 h-4" />
              {t('action.exportCsv')}
            </Button>
            <Button onClick={() => setNewOpen(true)}>
              <Plus className="w-4 h-4" />
              {t('action.newPurchase')}
            </Button>
          </>
        }
      />

      {purchases.length === 0 ? (
        <EmptyState
          icon={<ShoppingBag className="w-6 h-6" />}
          title="No purchases recorded"
          description="Record a purchase to automatically increase inventory and update vendor payables."
          action={
            <Button onClick={() => setNewOpen(true)}>
              <Plus className="w-4 h-4" />
              {t('action.newPurchase')}
            </Button>
          }
        />
      ) : (
        <FinancialCard>
          <div className="divide-y divide-[var(--border)]">
            {purchases.map((p) => (
              <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-xs font-semibold text-[var(--primary)]">
                      {p.referenceNumber}
                    </span>
                    <span className="font-semibold text-sm">{p.vendorName}</span>
                  </div>
                  <div className="text-xs text-[var(--text-muted)] mt-0.5">
                    {formatDisplayDate(p.date)} • Paid {formatMoney(p.paidAmount, currency)} • Remaining{' '}
                    {formatMoney(p.remainingAmount, currency)}
                  </div>
                </div>
                <div className="text-end">
                  <div className="font-bold tabular-nums">{formatMoney(p.total, currency)}</div>
                  <StatusBadge status={p.status} />
                </div>
              </div>
            ))}
          </div>
        </FinancialCard>
      )}

      <Dialog open={newOpen} onClose={() => setNewOpen(false)} title={t('action.newPurchase')} maxWidth="max-w-2xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Vendor</label>
              <select
                value={vendorId}
                onChange={(e) => setVendorId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              >
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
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

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-[var(--text-muted)]">Items</span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  const p = products[0];
                  if (!p) return;
                  setLines((prev) => [
                    ...prev,
                    {
                      productId: p.id,
                      quantity: 1,
                      unitCostMajor: fromMinorUnits(p.purchaseCost, currency),
                    },
                  ]);
                }}
              >
                <Plus className="w-3.5 h-3.5" />
                Add Item
              </Button>
            </div>

            {lines.map((line, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 gap-2 items-end p-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)]"
              >
                <div className="col-span-12 sm:col-span-5">
                  <label className="block text-[11px] text-[var(--text-muted)] mb-1">Product</label>
                  <select
                    value={line.productId}
                    onChange={(e) => {
                      const nextP = products.find((p) => p.id === e.target.value);
                      setLines((prev) =>
                        prev.map((l, i) =>
                          i === idx
                            ? {
                                ...l,
                                productId: e.target.value,
                                unitCostMajor: nextP
                                  ? fromMinorUnits(nextP.purchaseCost, currency)
                                  : l.unitCostMajor,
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
                    className="w-full h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-sm"
                  />
                </div>
                <div className="col-span-5 sm:col-span-3">
                  <label className="block text-[11px] text-[var(--text-muted)] mb-1">Unit Cost</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={line.unitCostMajor}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((l, i) =>
                          i === idx ? { ...l, unitCostMajor: Number(e.target.value) } : l
                        )
                      )
                    }
                    className="w-full h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-sm"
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
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Additional Costs
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={additionalCostsInput}
                onChange={(e) => setAdditionalCostsInput(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Paid Now
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={paidInput}
                onChange={(e) => setPaidInput(e.target.value)}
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

          <div className="rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] p-3 flex justify-between text-sm">
            <span>
              Total: <strong>{formatMoney(totals.total, currency)}</strong>
            </span>
            <span>
              Payable: <strong className="text-[var(--danger)]">{formatMoney(totals.remaining, currency)}</strong>
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setNewOpen(false)}>
              {t('action.cancel')}
            </Button>
            <Button type="submit">{t('action.completePurchase')}</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
