import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpDown, Download, FileSpreadsheet, Layers, Package, Pencil, Plus, ShoppingBag } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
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
  SearchBar,
  StatusBadge,
} from '../../components/ui/Primitives';
import { getInventoryValuationList } from '../../lib/accounting/inventory';
import { formatDisplayDate, toISODate } from '../../lib/formatting/date';
import { formatMoney, fromMinorUnits, toMinorUnits } from '../../lib/formatting/money';
import { db } from '../../services/database/db';
import { recordStockAdjustment, uid } from '../../services/database/engine';
import { exportToCSV, exportToExcel } from '../../services/exports/exportService';
import type { Product, ProductUnit } from '../../types/domain';

const UNITS: ProductUnit[] = [
  'piece',
  'box',
  'carton',
  'bag',
  'kg',
  'gram',
  'liter',
  'meter',
  'dozen',
  'pack',
  'custom',
];

export function InventoryPage() {
  const { activeBusiness, user } = useAuth();
  const { t } = useI18n();
  const { products, stockMovements, vendors, refresh } = useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [adjustProduct, setAdjustProduct] = useState<Product | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkCounts, setBulkCounts] = useState<Record<string, string>>({});
  const [bulkReason, setBulkReason] = useState('Physical stock count');

  // New Product Form
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [category, setCategory] = useState('General');
  const [unit, setUnit] = useState<ProductUnit>('piece');
  const [customUnit, setCustomUnit] = useState('');
  const [purchaseCost, setPurchaseCost] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [openingStock, setOpeningStock] = useState('0');
  const [minStock, setMinStock] = useState('10');
  const [supplierId, setSupplierId] = useState('');
  const [location, setLocation] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [expiryDate, setExpiryDate] = useState('');

  // Adjust Stock Form
  const [adjType, setAdjType] = useState<'adjustment' | 'damage'>('adjustment');
  const [adjDelta, setAdjDelta] = useState('0');
  const [adjReason, setAdjReason] = useState('');

  const currency = activeBusiness?.currency || 'USD';

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setNewOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const categories = useMemo(
    () => Array.from(new Set(products.map((p) => p.category))).sort(),
    [products]
  );

  const valuations = useMemo(() => {
    const all = getInventoryValuationList(products, stockMovements);
    const q = query.trim().toLowerCase();
    return all.filter((v) => {
      if (lowStockOnly && !v.isLowStock) return false;
      if (categoryFilter !== 'all' && v.product.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        v.product.name.toLowerCase().includes(q) ||
        v.product.sku.toLowerCase().includes(q) ||
        (v.product.barcode || '').toLowerCase().includes(q) ||
        v.product.category.toLowerCase().includes(q)
      );
    });
  }, [products, stockMovements, query, lowStockOnly, categoryFilter]);

  const totals = useMemo(() => {
    return valuations.reduce(
      (acc, v) => {
        acc.costVal += v.inventoryValue;
        acc.sellVal += v.sellingValue;
        acc.profit += v.potentialGrossProfit;
        if (v.isLowStock) acc.lowCount += 1;
        return acc;
      },
      { costVal: 0, sellVal: 0, profit: 0, lowCount: 0 }
    );
  }, [valuations]);

  const openEditProduct = (p: Product) => {
    setEditingProduct(p);
    setName(p.name);
    setSku(p.sku);
    setBarcode(p.barcode || '');
    setCategory(p.category);
    setUnit(p.unit);
    setCustomUnit(p.customUnit || '');
    setPurchaseCost(String(fromMinorUnits(p.purchaseCost, currency)));
    setSellingPrice(String(fromMinorUnits(p.sellingPrice, currency)));
    setMinStock(String(p.minStock));
    setSupplierId(p.supplierId || '');
    setLocation(p.location || '');
    setBatchNumber(p.batchNumber || '');
    setExpiryDate(p.expiryDate || '');
    setNewOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness || !user) return;
    const now = new Date().toISOString();

    if (editingProduct) {
      await db.products.update(editingProduct.id, {
        name: name.trim(),
        sku: sku.trim(),
        barcode: barcode.trim(),
        category: category.trim() || 'General',
        unit,
        customUnit: unit === 'custom' ? customUnit.trim() : undefined,
        purchaseCost: toMinorUnits(purchaseCost || 0, currency),
        sellingPrice: toMinorUnits(sellingPrice || 0, currency),
        minStock: Number(minStock) || 0,
        supplierId: supplierId || undefined,
        location: location.trim() || undefined,
        batchNumber: batchNumber.trim() || undefined,
        expiryDate: expiryDate || undefined,
        updatedAt: now,
      });
    } else {
      const prod: Product = {
        id: uid('prod'),
        businessId: activeBusiness.id,
        name: name.trim(),
        sku: sku.trim() || `SKU-${Date.now().toString().slice(-4)}`,
        barcode: barcode.trim(),
        category: category.trim() || 'General',
        unit,
        customUnit: unit === 'custom' ? customUnit.trim() : undefined,
        purchaseCost: toMinorUnits(purchaseCost || 0, currency),
        sellingPrice: toMinorUnits(sellingPrice || 0, currency),
        minStock: Number(minStock) || 0,
        supplierId: supplierId || undefined,
        location: location.trim() || undefined,
        batchNumber: batchNumber.trim() || undefined,
        expiryDate: expiryDate || undefined,
        createdAt: now,
        updatedAt: now,
      };

      await db.products.add(prod);
      const openQty = Number(openingStock) || 0;
      if (openQty > 0) {
        await recordStockAdjustment({
          businessId: activeBusiness.id,
          date: toISODate(),
          product: prod,
          movementType: 'opening',
          quantityDelta: openQty,
          reason: 'Opening stock on product creation',
          user: { id: user.id, name: user.name },
        });
      }
    }

    setNewOpen(false);
    setEditingProduct(null);
    setName('');
    setSku('');
    setBarcode('');
    setPurchaseCost('');
    setSellingPrice('');
    setOpeningStock('0');
    setBatchNumber('');
    setExpiryDate('');
    await refresh();
  };

  const handleAdjustStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness || !user || !adjustProduct) return;
    const delta = Number(adjDelta);
    if (!delta) return;

    await recordStockAdjustment({
      businessId: activeBusiness.id,
      date: toISODate(),
      product: adjustProduct,
      movementType: adjType,
      quantityDelta: adjType === 'damage' ? -Math.abs(delta) : delta,
      reason: adjReason.trim() || (adjType === 'damage' ? 'Damaged goods' : 'Manual stock count adjustment'),
      user: { id: user.id, name: user.name },
    });

    setAdjustProduct(null);
    setAdjDelta('0');
    setAdjReason('');
    await refresh();
  };

  const handleBulkAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness || !user) return;
    const actor = { id: user.id, name: user.name };
    const today = toISODate();

    for (const v of valuations) {
      const raw = bulkCounts[v.product.id];
      if (raw === undefined || raw === '') continue;
      const targetQty = Number(raw);
      if (!Number.isFinite(targetQty)) continue;
      const delta = Math.round((targetQty - v.currentStock) * 1000) / 1000;
      if (delta === 0) continue;

      await recordStockAdjustment({
        businessId: activeBusiness.id,
        date: today,
        product: v.product,
        movementType: 'adjustment',
        quantityDelta: delta,
        reason: bulkReason.trim() || 'Bulk physical stock count',
        user: actor,
      });
    }

    setBulkOpen(false);
    setBulkCounts({});
    await refresh();
  };

  if (!activeBusiness) return null;

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('nav.inventory')}
        subtitle="Movement-based stock & weighted average valuation"
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() =>
                exportToCSV(
                  'Hisaably_Inventory',
                  ['SKU', 'Name', 'Category', 'Stock', 'Avg Cost', 'Selling Price', 'Inventory Value'],
                  valuations.map((v) => [
                    v.product.sku,
                    v.product.name,
                    v.product.category,
                    v.currentStock,
                    fromMinorUnits(v.averageCost, currency),
                    fromMinorUnits(v.product.sellingPrice, currency),
                    fromMinorUnits(v.inventoryValue, currency),
                  ])
                )
              }
            >
              <Download className="w-4 h-4" />
              {t('action.exportCsv')}
            </Button>
            <Button
              variant="secondary"
              onClick={() =>
                exportToExcel(
                  'Hisaably_Item_List',
                  'Items',
                  ['SKU', 'Name', 'Category', 'Unit', 'Stock', 'Avg Cost', 'Selling Price', 'Location'],
                  valuations.map((v) => [
                    v.product.sku,
                    v.product.name,
                    v.product.category,
                    v.product.customUnit || v.product.unit,
                    v.currentStock,
                    fromMinorUnits(v.averageCost, currency),
                    fromMinorUnits(v.product.sellingPrice, currency),
                    v.product.location || '',
                  ])
                )
              }
            >
              <FileSpreadsheet className="w-4 h-4" />
              Excel List
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                const init: Record<string, string> = {};
                valuations.forEach((v) => {
                  init[v.product.id] = String(v.currentStock);
                });
                setBulkCounts(init);
                setBulkOpen(true);
              }}
            >
              <Layers className="w-4 h-4" />
              Bulk Adjust
            </Button>
            <Button onClick={() => setNewOpen(true)}>
              <Plus className="w-4 h-4" />
              {t('action.addProduct')}
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricCard label="Inventory Value" value={formatMoney(totals.costVal, currency)} tone="primary" />
        <MetricCard label="Potential Sales Value" value={formatMoney(totals.sellVal, currency)} />
        <MetricCard
          label="Potential Gross Profit"
          value={formatMoney(totals.profit, currency)}
          tone="success"
        />
        <MetricCard
          label="Low Stock Items"
          value={String(totals.lowCount)}
          tone={totals.lowCount > 0 ? 'warning' : 'neutral'}
          onClick={() => setLowStockOnly((v) => !v)}
        />
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <SearchBar value={query} onChange={setQuery} placeholder="Search name, SKU, barcode..." />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-sm"
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <Button
          variant={lowStockOnly ? 'primary' : 'secondary'}
          onClick={() => setLowStockOnly((v) => !v)}
        >
          Low Stock Only ({totals.lowCount})
        </Button>
      </div>

      {valuations.length === 0 ? (
        <EmptyState
          icon={<Package className="w-6 h-6" />}
          title="No products found"
          description="Add products to track stock movements, weighted average cost, and profit."
          action={
            <Button onClick={() => setNewOpen(true)}>
              <Plus className="w-4 h-4" />
              {t('action.addProduct')}
            </Button>
          }
        />
      ) : (
        <FinancialCard>
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] text-xs uppercase text-[var(--text-muted)]">
                  <th className="py-2.5 text-start font-medium">Product</th>
                  <th className="py-2.5 text-start font-medium">SKU</th>
                  <th className="py-2.5 text-end font-medium">Stock</th>
                  <th className="py-2.5 text-end font-medium">Avg Cost</th>
                  <th className="py-2.5 text-end font-medium">Selling Price</th>
                  <th className="py-2.5 text-end font-medium">Value</th>
                  <th className="py-2.5 text-end font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {valuations.map((v) => (
                  <tr key={v.product.id} className="hover:bg-[var(--surface-elevated)]">
                    <td className="py-3">
                      <div className="font-medium flex flex-wrap items-center gap-2">
                        <span>{v.product.name}</span>
                        {v.isLowStock && <StatusBadge status="low_stock" />}
                        {v.product.expiryDate && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20">
                            Exp: {formatDisplayDate(v.product.expiryDate)}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[var(--text-muted)]">
                        {v.product.category}
                        {v.product.batchNumber ? ` • Batch ${v.product.batchNumber}` : ''}
                      </div>
                    </td>
                    <td className="py-3 font-mono-num text-xs text-[var(--text-secondary)]">
                      {v.product.sku}
                    </td>
                    <td className="py-3 text-end tabular-nums font-semibold">
                      {v.currentStock}{' '}
                      <span className="text-xs font-normal text-[var(--text-muted)]">
                        {v.product.customUnit || v.product.unit}
                      </span>
                    </td>
                    <td className="py-3 text-end tabular-nums">
                      {formatMoney(v.averageCost, currency)}
                    </td>
                    <td className="py-3 text-end tabular-nums">
                      {formatMoney(v.product.sellingPrice, currency)}
                    </td>
                    <td className="py-3 text-end tabular-nums font-semibold">
                      {formatMoney(v.inventoryValue, currency)}
                    </td>
                    <td className="py-3 text-end">
                      <div className="inline-flex items-center gap-1.5">
                        <Button variant="ghost" size="sm" onClick={() => openEditProduct(v.product)}>
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => navigate(`/purchases?new=1&productId=${v.product.id}`)}
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          Restock
                        </Button>
                        <Button variant="secondary" size="sm" onClick={() => setAdjustProduct(v.product)}>
                          <ArrowUpDown className="w-3.5 h-3.5" />
                          Adjust
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="md:hidden divide-y divide-[var(--border)]">
            {valuations.map((v) => (
              <div key={v.product.id} className="py-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-sm">{v.product.name}</div>
                    <div className="text-xs text-[var(--text-muted)] font-mono-num">
                      {v.product.sku} • {v.product.category}
                    </div>
                  </div>
                  {v.isLowStock && <StatusBadge status="low_stock" />}
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span>
                    Stock: <strong>{v.currentStock}</strong> {v.product.customUnit || v.product.unit}
                  </span>
                  <span>Value: {formatMoney(v.inventoryValue, currency)}</span>
                  <Button variant="secondary" size="sm" onClick={() => setAdjustProduct(v.product)}>
                    Adjust
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </FinancialCard>
      )}

      {/* Recent Stock Movements */}
      <FinancialCard title="Recent Stock Movements" subtitle="Auditable ledger of every stock change">
        <div className="divide-y divide-[var(--border)]">
          {stockMovements.slice(0, 8).map((m) => (
            <div key={m.id} className="py-2.5 flex items-center justify-between text-sm">
              <div>
                <div className="font-medium">{m.productName}</div>
                <div className="text-xs text-[var(--text-muted)]">
                  {formatDisplayDate(m.date)} • {m.type.replace(/_/g, ' ')} • {m.reason}
                </div>
              </div>
              <span
                className={`font-bold tabular-nums ${
                  m.quantityDelta >= 0 ? 'text-[var(--success)]' : 'text-[var(--danger)]'
                }`}
              >
                {m.quantityDelta >= 0 ? `+${m.quantityDelta}` : m.quantityDelta}
              </span>
            </div>
          ))}
        </div>
      </FinancialCard>

      {/* Add / Edit Product Dialog */}
      <Dialog
        open={newOpen}
        onClose={() => {
          setNewOpen(false);
          setEditingProduct(null);
        }}
        title={editingProduct ? `Edit ${editingProduct.name}` : t('action.addProduct')}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSaveProduct} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Product Name
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Basmati Rice 50kg"
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">SKU</label>
              <input
                required
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="RICE-50"
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Category
              </label>
              <input
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Unit</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as ProductUnit)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm capitalize"
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            {unit === 'custom' && (
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Custom Unit
                </label>
                <input
                  required
                  value={customUnit}
                  onChange={(e) => setCustomUnit(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Purchase Cost
              </label>
              <input
                type="number"
                required
                min="0"
                step="any"
                value={purchaseCost}
                onChange={(e) => setPurchaseCost(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Selling Price
              </label>
              <input
                type="number"
                required
                min="0"
                step="any"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Opening Stock
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={openingStock}
                onChange={(e) => setOpeningStock(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Min Stock
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={minStock}
                onChange={(e) => setMinStock(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Supplier
              </label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              >
                <option value="">None</option>
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Location / Shelf
              </label>
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Aisle A1"
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Batch Number (Optional)
              </label>
              <input
                value={batchNumber}
                onChange={(e) => setBatchNumber(e.target.value)}
                placeholder="BATCH-01"
                className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Expiry Date (Optional)
              </label>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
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

      {/* Adjust Stock Dialog */}
      <Dialog
        open={!!adjustProduct}
        onClose={() => setAdjustProduct(null)}
        title={`Adjust Stock — ${adjustProduct?.name || ''}`}
      >
        <form onSubmit={handleAdjustStock} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Movement Type
            </label>
            <select
              value={adjType}
              onChange={(e) => setAdjType(e.target.value as 'adjustment' | 'damage')}
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
            >
              <option value="adjustment">Stock Adjustment (+/-)</option>
              <option value="damage">Damage / Loss (-)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Quantity Change
            </label>
            <input
              type="number"
              required
              step="any"
              value={adjDelta}
              onChange={(e) => setAdjDelta(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Reason
            </label>
            <input
              required
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
              placeholder="Physical count variance or damaged bag"
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAdjustProduct(null)}>
              {t('action.cancel')}
            </Button>
            <Button type="submit">{t('action.save')}</Button>
          </div>
        </form>
      </Dialog>

      {/* Bulk Adjust Items Dialog */}
      <Dialog
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        title="Bulk Adjust Items (Physical Count)"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleBulkAdjust} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Adjustment Reason
            </label>
            <input
              required
              value={bulkReason}
              onChange={(e) => setBulkReason(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] text-sm"
            />
          </div>

          <div className="max-h-[50vh] overflow-y-auto divide-y divide-[var(--border)] border border-[var(--border)] rounded-xl px-3">
            {valuations.map((v) => (
              <div key={v.product.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <div className="font-medium truncate">{v.product.name}</div>
                  <div className="text-xs text-[var(--text-muted)]">
                    Current: {v.currentStock} {v.product.customUnit || v.product.unit}
                  </div>
                </div>
                <div className="w-28 shrink-0">
                  <input
                    type="number"
                    step="any"
                    value={bulkCounts[v.product.id] ?? String(v.currentStock)}
                    onChange={(e) =>
                      setBulkCounts((prev) => ({ ...prev, [v.product.id]: e.target.value }))
                    }
                    className="w-full h-9 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] text-sm text-end tabular-nums"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setBulkOpen(false)}>
              {t('action.cancel')}
            </Button>
            <Button type="submit">Apply Adjustments</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
