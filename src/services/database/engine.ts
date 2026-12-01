import { buildJournalEntryForTransaction } from '../../lib/accounting/journal';
import { calculateProductStock, computeWeightedAverageCost } from '../../lib/accounting/inventory';
import { multiplyMinor } from '../../lib/formatting/money';
import type {
  AuditLogEntry,
  ExpenseCategory,
  Product,
  StockMovement,
  StockMovementType,
  Transaction,
  TransactionLineItem,
  TransactionStatus,
} from '../../types/domain';
import { db } from './db';

export function uid(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

async function nextRef(businessId: string, prefix: string): Promise<string> {
  const count = await db.transactions.where('businessId').equals(businessId).count();
  return `${prefix}-${1001 + count}`;
}

async function recordAudit(entry: Omit<AuditLogEntry, 'id' | 'createdAt'>) {
  await db.auditLogs.add({
    id: uid('aud'),
    createdAt: new Date().toISOString(),
    ...entry,
  });
}

async function enqueueSync(
  businessId: string,
  entityType: 'transaction' | 'product' | 'customer' | 'vendor' | 'account',
  entityId: string,
  operation: 'create' | 'update'
) {
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  await db.syncQueue.add({
    id: uid('sync'),
    businessId,
    entityType,
    entityId,
    operation,
    status: isOnline ? 'synced' : 'pending',
    attempts: isOnline ? 1 : 0,
    createdAt: new Date().toISOString(),
  });
}

async function commitTransactionWithAccounting(
  tx: Transaction,
  auditAction: string,
  user: { id: string; name: string },
  extraOps?: () => Promise<void>
): Promise<Transaction> {
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  const finalTx: Transaction = {
    ...tx,
    syncStatus: isOnline ? 'synced' : 'pending',
  };

  await db.transaction(
    'rw',
    [db.transactions, db.journalEntries, db.stockMovements, db.products, db.auditLogs, db.syncQueue],
    async () => {
      await db.transactions.add(finalTx);
      const je = buildJournalEntryForTransaction(finalTx);
      if (je) {
        await db.journalEntries.add(je);
      }
      if (extraOps) {
        await extraOps();
      }
      await recordAudit({
        businessId: finalTx.businessId,
        userId: user.id,
        userName: user.name,
        action: auditAction,
        entityType: 'transaction',
        entityId: finalTx.id,
        referenceNumber: finalTx.referenceNumber,
        newValue: `${finalTx.type} ${finalTx.total}`,
      });
      await enqueueSync(finalTx.businessId, 'transaction', finalTx.id, 'create');
    }
  );

  return finalTx;
}

export interface CreateSaleInput {
  businessId: string;
  date: string;
  dueDate?: string;
  customerId: string;
  customerName: string;
  items: Array<{
    productId: string;
    quantity: number;
    unitPrice: number; // minor units
  }>;
  discount: number; // minor units
  paidAmount: number; // minor units
  accountId: string;
  accountName: string;
  notes?: string;
  isDraft?: boolean;
  user: { id: string; name: string };
}

export async function createSaleTransaction(input: CreateSaleInput): Promise<Transaction> {
  const txId = uid('tx');
  const referenceNumber = await nextRef(input.businessId, 'INV');

  const allProducts = await db.products.where('businessId').equals(input.businessId).toArray();
  const productMap = new Map<string, Product>(allProducts.map((p) => [p.id, p]));

  const lineItems: TransactionLineItem[] = [];
  let subtotal = 0;
  let cogsTotal = 0;

  for (const item of input.items) {
    const prod = productMap.get(item.productId);
    if (!prod) continue;
    const lineTotal = multiplyMinor(item.unitPrice, item.quantity);
    const lineCogs = multiplyMinor(prod.purchaseCost, item.quantity);
    subtotal += lineTotal;
    cogsTotal += lineCogs;

    lineItems.push({
      productId: prod.id,
      productName: prod.name,
      unit: prod.unit === 'custom' && prod.customUnit ? prod.customUnit : prod.unit,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      unitCost: prod.purchaseCost,
      total: lineTotal,
    });
  }

  const total = Math.max(0, subtotal - input.discount);
  const paidAmount = Math.min(total, Math.max(0, input.paidAmount));
  const remainingAmount = Math.max(0, total - paidAmount);

  let status: TransactionStatus = 'paid';
  if (input.isDraft) status = 'draft';
  else if (remainingAmount === 0) status = 'paid';
  else if (paidAmount > 0) status = 'partially_paid';
  else status = 'credit';

  const tx: Transaction = {
    id: txId,
    businessId: input.businessId,
    type: 'sale',
    referenceNumber,
    date: input.date,
    dueDate: input.dueDate,
    customerId: input.customerId,
    customerName: input.customerName,
    accountId: input.accountId,
    accountName: input.accountName,
    items: lineItems,
    subtotal,
    discount: input.discount,
    additionalCosts: 0,
    total,
    paidAmount,
    remainingAmount,
    cogsTotal,
    status,
    notes: input.notes,
    createdBy: input.user.id,
    createdAt: new Date().toISOString(),
    syncStatus: 'pending',
  };

  return commitTransactionWithAccounting(tx, 'Sale Created', input.user, async () => {
    if (!input.isDraft) {
      for (const li of lineItems) {
        await db.stockMovements.add({
          id: uid('sm'),
          businessId: input.businessId,
          productId: li.productId,
          productName: li.productName,
          type: 'sale',
          quantityDelta: -li.quantity,
          unitCost: li.unitCost,
          totalCost: multiplyMinor(li.unitCost, li.quantity),
          referenceId: txId,
          referenceNumber,
          reason: `Sale to ${input.customerName}`,
          date: input.date,
          createdAt: new Date().toISOString(),
        });
      }
    }
  });
}

export async function recordCustomerPayment(input: {
  businessId: string;
  date: string;
  customerId: string;
  customerName: string;
  amount: number;
  accountId: string;
  accountName: string;
  linkedTransactionId?: string;
  notes?: string;
  user: { id: string; name: string };
}): Promise<Transaction> {
  const tx: Transaction = {
    id: uid('tx'),
    businessId: input.businessId,
    type: 'customer_payment',
    referenceNumber: await nextRef(input.businessId, 'PAY'),
    date: input.date,
    customerId: input.customerId,
    customerName: input.customerName,
    accountId: input.accountId,
    accountName: input.accountName,
    subtotal: input.amount,
    discount: 0,
    additionalCosts: 0,
    total: input.amount,
    paidAmount: input.amount,
    remainingAmount: 0,
    cogsTotal: 0,
    status: 'paid',
    linkedTransactionId: input.linkedTransactionId,
    notes: input.notes,
    createdBy: input.user.id,
    createdAt: new Date().toISOString(),
    syncStatus: 'pending',
  };

  return commitTransactionWithAccounting(tx, 'Payment Received', input.user);
}

export interface CreatePurchaseInput {
  businessId: string;
  date: string;
  vendorId: string;
  vendorName: string;
  items: Array<{
    productId: string;
    quantity: number;
    unitCost: number; // minor units
  }>;
  additionalCosts: number;
  paidAmount: number;
  accountId: string;
  accountName: string;
  notes?: string;
  user: { id: string; name: string };
}

export async function createPurchaseTransaction(input: CreatePurchaseInput): Promise<Transaction> {
  const txId = uid('tx');
  const referenceNumber = await nextRef(input.businessId, 'PUR');

  const allProducts = await db.products.where('businessId').equals(input.businessId).toArray();
  const productMap = new Map<string, Product>(allProducts.map((p) => [p.id, p]));
  const movements = await db.stockMovements.where('businessId').equals(input.businessId).toArray();

  const lineItems: TransactionLineItem[] = [];
  let subtotal = 0;

  for (const item of input.items) {
    const prod = productMap.get(item.productId);
    if (!prod) continue;
    const lineTotal = multiplyMinor(item.unitCost, item.quantity);
    subtotal += lineTotal;
    lineItems.push({
      productId: prod.id,
      productName: prod.name,
      unit: prod.unit === 'custom' && prod.customUnit ? prod.customUnit : prod.unit,
      quantity: item.quantity,
      unitPrice: item.unitCost,
      unitCost: item.unitCost,
      total: lineTotal,
    });
  }

  const total = subtotal + input.additionalCosts;
  const paidAmount = Math.min(total, Math.max(0, input.paidAmount));
  const remainingAmount = Math.max(0, total - paidAmount);
  const status: TransactionStatus =
    remainingAmount === 0 ? 'paid' : paidAmount > 0 ? 'partially_paid' : 'credit';

  const tx: Transaction = {
    id: txId,
    businessId: input.businessId,
    type: 'purchase',
    referenceNumber,
    date: input.date,
    vendorId: input.vendorId,
    vendorName: input.vendorName,
    accountId: input.accountId,
    accountName: input.accountName,
    items: lineItems,
    subtotal,
    discount: 0,
    additionalCosts: input.additionalCosts,
    total,
    paidAmount,
    remainingAmount,
    cogsTotal: 0,
    status,
    notes: input.notes,
    createdBy: input.user.id,
    createdAt: new Date().toISOString(),
    syncStatus: 'pending',
  };

  return commitTransactionWithAccounting(tx, 'Purchase Created', input.user, async () => {
    for (const li of lineItems) {
      const prod = productMap.get(li.productId);
      if (prod) {
        const currentStock = calculateProductStock(prod.id, movements);
        const newAvgCost = computeWeightedAverageCost(
          currentStock,
          prod.purchaseCost,
          li.quantity,
          li.unitCost
        );
        await db.products.update(prod.id, {
          purchaseCost: newAvgCost,
          updatedAt: new Date().toISOString(),
        });
      }

      await db.stockMovements.add({
        id: uid('sm'),
        businessId: input.businessId,
        productId: li.productId,
        productName: li.productName,
        type: 'purchase',
        quantityDelta: li.quantity,
        unitCost: li.unitCost,
        totalCost: li.total,
        referenceId: txId,
        referenceNumber,
        reason: `Purchase from ${input.vendorName}`,
        date: input.date,
        createdAt: new Date().toISOString(),
      });
    }
  });
}

export async function recordVendorPayment(input: {
  businessId: string;
  date: string;
  vendorId: string;
  vendorName: string;
  amount: number;
  accountId: string;
  accountName: string;
  linkedTransactionId?: string;
  notes?: string;
  user: { id: string; name: string };
}): Promise<Transaction> {
  const tx: Transaction = {
    id: uid('tx'),
    businessId: input.businessId,
    type: 'vendor_payment',
    referenceNumber: await nextRef(input.businessId, 'VPAY'),
    date: input.date,
    vendorId: input.vendorId,
    vendorName: input.vendorName,
    accountId: input.accountId,
    accountName: input.accountName,
    subtotal: input.amount,
    discount: 0,
    additionalCosts: 0,
    total: input.amount,
    paidAmount: input.amount,
    remainingAmount: 0,
    cogsTotal: 0,
    status: 'paid',
    linkedTransactionId: input.linkedTransactionId,
    notes: input.notes,
    createdBy: input.user.id,
    createdAt: new Date().toISOString(),
    syncStatus: 'pending',
  };

  return commitTransactionWithAccounting(tx, 'Vendor Payment', input.user);
}

export async function recordExpense(input: {
  businessId: string;
  date: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
  accountId: string;
  accountName: string;
  notes?: string;
  attachmentName?: string;
  recurring?: 'none' | 'weekly' | 'monthly';
  user: { id: string; name: string };
}): Promise<Transaction> {
  const tx: Transaction = {
    id: uid('tx'),
    businessId: input.businessId,
    type: 'expense',
    referenceNumber: await nextRef(input.businessId, 'EXP'),
    date: input.date,
    expenseCategory: input.category,
    accountId: input.accountId,
    accountName: input.accountName,
    subtotal: input.amount,
    discount: 0,
    additionalCosts: 0,
    total: input.amount,
    paidAmount: input.amount,
    remainingAmount: 0,
    cogsTotal: 0,
    status: 'paid',
    notes: input.description + (input.notes ? ` — ${input.notes}` : ''),
    attachmentName: input.attachmentName,
    recurring: input.recurring || 'none',
    createdBy: input.user.id,
    createdAt: new Date().toISOString(),
    syncStatus: 'pending',
  };

  return commitTransactionWithAccounting(tx, 'Expense Added', input.user);
}

export async function recordTransfer(input: {
  businessId: string;
  date: string;
  fromAccountId: string;
  fromAccountName: string;
  toAccountId: string;
  toAccountName: string;
  amount: number;
  notes?: string;
  user: { id: string; name: string };
}): Promise<Transaction> {
  const tx: Transaction = {
    id: uid('tx'),
    businessId: input.businessId,
    type: 'transfer',
    referenceNumber: await nextRef(input.businessId, 'TRF'),
    date: input.date,
    accountId: input.fromAccountId,
    accountName: input.fromAccountName,
    toAccountId: input.toAccountId,
    toAccountName: input.toAccountName,
    subtotal: input.amount,
    discount: 0,
    additionalCosts: 0,
    total: input.amount,
    paidAmount: input.amount,
    remainingAmount: 0,
    cogsTotal: 0,
    status: 'paid',
    notes: input.notes || `${input.fromAccountName} → ${input.toAccountName}`,
    createdBy: input.user.id,
    createdAt: new Date().toISOString(),
    syncStatus: 'pending',
  };

  return commitTransactionWithAccounting(tx, 'Account Transfer', input.user);
}

export async function recordCapitalMovement(input: {
  businessId: string;
  date: string;
  kind: 'capital_investment' | 'owner_withdrawal';
  amount: number;
  accountId: string;
  accountName: string;
  notes?: string;
  user: { id: string; name: string };
}): Promise<Transaction> {
  const tx: Transaction = {
    id: uid('tx'),
    businessId: input.businessId,
    type: input.kind,
    referenceNumber: await nextRef(input.businessId, input.kind === 'capital_investment' ? 'CAP' : 'DRW'),
    date: input.date,
    accountId: input.accountId,
    accountName: input.accountName,
    subtotal: input.amount,
    discount: 0,
    additionalCosts: 0,
    total: input.amount,
    paidAmount: input.amount,
    remainingAmount: 0,
    cogsTotal: 0,
    status: 'paid',
    notes: input.notes,
    createdBy: input.user.id,
    createdAt: new Date().toISOString(),
    syncStatus: 'pending',
  };

  return commitTransactionWithAccounting(
    tx,
    input.kind === 'capital_investment' ? 'Capital Added' : 'Owner Withdrawal',
    input.user
  );
}

export async function recordStockAdjustment(input: {
  businessId: string;
  date: string;
  product: Product;
  movementType: Extract<StockMovementType, 'damage' | 'adjustment' | 'opening'>;
  quantityDelta: number;
  reason: string;
  user: { id: string; name: string };
}): Promise<StockMovement> {
  const unitCost = input.product.purchaseCost;
  const totalCost = multiplyMinor(unitCost, Math.abs(input.quantityDelta));
  const ref = await nextRef(input.businessId, 'ADJ');
  const movementId = uid('sm');

  if (input.quantityDelta < 0 && input.movementType === 'damage') {
    const tx: Transaction = {
      id: uid('tx'),
      businessId: input.businessId,
      type: 'inventory_adjustment',
      referenceNumber: ref,
      date: input.date,
      subtotal: totalCost,
      discount: 0,
      additionalCosts: 0,
      total: totalCost,
      paidAmount: 0,
      remainingAmount: 0,
      cogsTotal: 0,
      status: 'paid',
      notes: `${input.product.name}: ${input.reason}`,
      createdBy: input.user.id,
      createdAt: new Date().toISOString(),
      syncStatus: 'pending',
    };
    await commitTransactionWithAccounting(tx, 'Stock Adjusted', input.user);
  } else {
    await recordAudit({
      businessId: input.businessId,
      userId: input.user.id,
      userName: input.user.name,
      action: 'Stock Adjusted',
      entityType: 'product',
      entityId: input.product.id,
      referenceNumber: ref,
      newValue: `${input.quantityDelta > 0 ? '+' : ''}${input.quantityDelta} (${input.reason})`,
    });
  }

  const sm: StockMovement = {
    id: movementId,
    businessId: input.businessId,
    productId: input.product.id,
    productName: input.product.name,
    type: input.movementType,
    quantityDelta: input.quantityDelta,
    unitCost,
    totalCost,
    referenceId: movementId,
    referenceNumber: ref,
    reason: input.reason,
    date: input.date,
    createdAt: new Date().toISOString(),
  };

  await db.stockMovements.add(sm);
  return sm;
}

export async function createCustomerReturn(input: {
  businessId: string;
  date: string;
  originalSale: Transaction;
  refundCash: boolean;
  accountId?: string;
  accountName?: string;
  notes?: string;
  user: { id: string; name: string };
}): Promise<Transaction> {
  const orig = input.originalSale;
  const txId = uid('tx');
  const referenceNumber = await nextRef(input.businessId, 'RET');

  const paidAmount = input.refundCash ? orig.total : 0;
  const remainingAmount = input.refundCash ? 0 : orig.total;

  const tx: Transaction = {
    id: txId,
    businessId: input.businessId,
    type: 'customer_return',
    referenceNumber,
    date: input.date,
    customerId: orig.customerId,
    customerName: orig.customerName,
    accountId: input.accountId || orig.accountId,
    accountName: input.accountName || orig.accountName,
    items: orig.items,
    subtotal: orig.total,
    discount: 0,
    additionalCosts: 0,
    total: orig.total,
    paidAmount,
    remainingAmount,
    cogsTotal: orig.cogsTotal,
    status: 'returned',
    linkedTransactionId: orig.id,
    notes: input.notes || `Return for ${orig.referenceNumber}`,
    createdBy: input.user.id,
    createdAt: new Date().toISOString(),
    syncStatus: 'pending',
  };

  return commitTransactionWithAccounting(tx, 'Return Created', input.user, async () => {
    await db.transactions.update(orig.id, { status: 'returned' });
    for (const li of orig.items || []) {
      await db.stockMovements.add({
        id: uid('sm'),
        businessId: input.businessId,
        productId: li.productId,
        productName: li.productName,
        type: 'customer_return',
        quantityDelta: li.quantity,
        unitCost: li.unitCost,
        totalCost: multiplyMinor(li.unitCost, li.quantity),
        referenceId: txId,
        referenceNumber,
        reason: `Customer return (${orig.referenceNumber})`,
        date: input.date,
        createdAt: new Date().toISOString(),
      });
    }
  });
}

export async function cancelTransaction(
  tx: Transaction,
  user: { id: string; name: string },
  reason = 'Cancelled by user'
): Promise<void> {
  await db.transaction('rw', [db.transactions, db.journalEntries, db.stockMovements, db.auditLogs], async () => {
    await db.transactions.update(tx.id, {
      status: 'cancelled',
      notes: tx.notes ? `${tx.notes} [Cancelled: ${reason}]` : `Cancelled: ${reason}`,
    });
    await db.journalEntries.where('transactionId').equals(tx.id).delete();
    await db.stockMovements.where('referenceId').equals(tx.id).delete();
    await recordAudit({
      businessId: tx.businessId,
      userId: user.id,
      userName: user.name,
      action: 'Invoice Cancelled',
      entityType: 'transaction',
      entityId: tx.id,
      referenceNumber: tx.referenceNumber,
      previousValue: tx.status,
      newValue: 'cancelled',
    });
  });
}

export async function convertQuoteToSale(
  quote: Transaction,
  user: { id: string; name: string }
): Promise<Transaction> {
  if (quote.status !== 'draft' || quote.type !== 'sale') return quote;
  const newStatus: TransactionStatus =
    quote.remainingAmount === 0 ? 'paid' : quote.paidAmount > 0 ? 'partially_paid' : 'credit';

  const updated: Transaction = {
    ...quote,
    status: newStatus,
    syncStatus: typeof navigator !== 'undefined' && !navigator.onLine ? 'pending' : 'synced',
  };

  await db.transaction(
    'rw',
    [db.transactions, db.journalEntries, db.stockMovements, db.auditLogs],
    async () => {
      await db.transactions.put(updated);
      const je = buildJournalEntryForTransaction(updated);
      if (je) await db.journalEntries.add(je);
      for (const li of updated.items || []) {
        await db.stockMovements.add({
          id: uid('sm'),
          businessId: updated.businessId,
          productId: li.productId,
          productName: li.productName,
          type: 'sale',
          quantityDelta: -li.quantity,
          unitCost: li.unitCost,
          totalCost: multiplyMinor(li.unitCost, li.quantity),
          referenceId: updated.id,
          referenceNumber: updated.referenceNumber,
          reason: `Quote converted to sale (${updated.customerName})`,
          date: updated.date,
          createdAt: new Date().toISOString(),
        });
      }
      await recordAudit({
        businessId: updated.businessId,
        userId: user.id,
        userName: user.name,
        action: 'Quote Converted to Sale',
        entityType: 'transaction',
        entityId: updated.id,
        referenceNumber: updated.referenceNumber,
        previousValue: 'draft',
        newValue: newStatus,
      });
    }
  );

  return updated;
}
