import { multiplyMinor } from '../formatting/money';
import type { Product, StockMovement, Transaction } from '../../types/domain';

export interface ProductValuation {
  product: Product;
  currentStock: number;
  averageCost: number;
  inventoryValue: number;
  sellingValue: number;
  potentialGrossProfit: number;
  isLowStock: boolean;
}

/**
 * Computes current stock purely from movement history (never overwritten).
 */
export function calculateProductStock(productId: string, movements: StockMovement[]): number {
  let stock = 0;
  for (const m of movements) {
    if (m.productId === productId) {
      stock += m.quantityDelta;
    }
  }
  return Math.round(stock * 1000) / 1000;
}

/**
 * Weighted average unit cost calculation on new stock intake.
 */
export function computeWeightedAverageCost(
  currentStock: number,
  currentAvgCost: number,
  addedQty: number,
  addedUnitCost: number
): number {
  if (addedQty <= 0) return currentAvgCost;
  const safeStock = Math.max(0, currentStock);
  const totalQty = safeStock + addedQty;
  if (totalQty <= 0) return addedUnitCost;
  const currentTotalVal = multiplyMinor(currentAvgCost, safeStock);
  const addedTotalVal = multiplyMinor(addedUnitCost, addedQty);
  return Math.round((currentTotalVal + addedTotalVal) / totalQty);
}

export function getProductValuation(product: Product, movements: StockMovement[]): ProductValuation {
  const currentStock = calculateProductStock(product.id, movements);
  const averageCost = product.purchaseCost;
  const inventoryValue = multiplyMinor(averageCost, Math.max(0, currentStock));
  const sellingValue = multiplyMinor(product.sellingPrice, Math.max(0, currentStock));
  const potentialGrossProfit = sellingValue - inventoryValue;

  return {
    product,
    currentStock,
    averageCost,
    inventoryValue,
    sellingValue,
    potentialGrossProfit,
    isLowStock: currentStock <= product.minStock,
  };
}

export function calculateInventoryValue(products: Product[], movements: StockMovement[]): number {
  let total = 0;
  for (const p of products) {
    total += getProductValuation(p, movements).inventoryValue;
  }
  return total;
}

export function getInventoryValuationList(products: Product[], movements: StockMovement[]): ProductValuation[] {
  return products.map((p) => getProductValuation(p, movements));
}

export function getLowStockProducts(products: Product[], movements: StockMovement[]): ProductValuation[] {
  return getInventoryValuationList(products, movements).filter((v) => v.isLowStock);
}

export function getBestSellingProducts(
  products: Product[],
  transactions: Transaction[],
  from?: string,
  to?: string
): Array<{
  productId: string;
  productName: string;
  quantitySold: number;
  revenue: number;
  cogs: number;
  grossProfit: number;
}> {
  const map = new Map<
    string,
    { productId: string; productName: string; quantitySold: number; revenue: number; cogs: number }
  >();

  for (const tx of transactions) {
    if (tx.type !== 'sale' || tx.status === 'cancelled' || tx.status === 'draft') continue;
    if (from && tx.date < from) continue;
    if (to && tx.date > to) continue;

    for (const item of tx.items || []) {
      const existing = map.get(item.productId) || {
        productId: item.productId,
        productName: item.productName,
        quantitySold: 0,
        revenue: 0,
        cogs: 0,
      };
      existing.quantitySold += item.quantity;
      existing.revenue += item.total;
      existing.cogs += multiplyMinor(item.unitCost, item.quantity);
      map.set(item.productId, existing);
    }
  }

  // Ensure product names stay fresh if renamed
  const nameById = new Map(products.map((p) => [p.id, p.name]));

  return Array.from(map.values())
    .map((row) => ({
      ...row,
      productName: nameById.get(row.productId) || row.productName,
      grossProfit: row.revenue - row.cogs,
    }))
    .sort((a, b) => b.revenue - a.revenue);
}
