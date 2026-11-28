import { db } from './db';

export interface HisaablyBackupPayload {
  version: 1;
  app: 'Hisaably';
  exportedAt: string;
  businessId: string;
  data: {
    businesses: unknown[];
    accounts: unknown[];
    products: unknown[];
    stockMovements: unknown[];
    customers: unknown[];
    vendors: unknown[];
    transactions: unknown[];
    journalEntries: unknown[];
    auditLogs: unknown[];
  };
}

export async function exportBusinessBackup(businessId: string): Promise<HisaablyBackupPayload> {
  const [
    businesses,
    accounts,
    products,
    stockMovements,
    customers,
    vendors,
    transactions,
    journalEntries,
    auditLogs,
  ] = await Promise.all([
    db.businesses.where('id').equals(businessId).toArray(),
    db.accounts.where('businessId').equals(businessId).toArray(),
    db.products.where('businessId').equals(businessId).toArray(),
    db.stockMovements.where('businessId').equals(businessId).toArray(),
    db.customers.where('businessId').equals(businessId).toArray(),
    db.vendors.where('businessId').equals(businessId).toArray(),
    db.transactions.where('businessId').equals(businessId).toArray(),
    db.journalEntries.where('businessId').equals(businessId).toArray(),
    db.auditLogs.where('businessId').equals(businessId).toArray(),
  ]);

  const now = new Date().toISOString();
  await db.businesses.update(businessId, {
    lastBackupAt: now,
    lastBackupStatus: 'success',
  });

  return {
    version: 1,
    app: 'Hisaably',
    exportedAt: now,
    businessId,
    data: {
      businesses,
      accounts,
      products,
      stockMovements,
      customers,
      vendors,
      transactions,
      journalEntries,
      auditLogs,
    },
  };
}

export async function restoreBusinessBackup(rawJson: string): Promise<{ restoredCount: number; businessId: string }> {
  const parsed = JSON.parse(rawJson) as HisaablyBackupPayload;
  if (!parsed || parsed.app !== 'Hisaably' || parsed.version !== 1 || !parsed.data) {
    throw new Error('Invalid Hisaably backup file.');
  }

  const bId = parsed.businessId;
  await db.transaction(
    'rw',
    [
      db.businesses,
      db.accounts,
      db.products,
      db.stockMovements,
      db.customers,
      db.vendors,
      db.transactions,
      db.journalEntries,
      db.auditLogs,
    ],
    async () => {
      await Promise.all([
        db.businesses.where('id').equals(bId).delete(),
        db.accounts.where('businessId').equals(bId).delete(),
        db.products.where('businessId').equals(bId).delete(),
        db.stockMovements.where('businessId').equals(bId).delete(),
        db.customers.where('businessId').equals(bId).delete(),
        db.vendors.where('businessId').equals(bId).delete(),
        db.transactions.where('businessId').equals(bId).delete(),
        db.journalEntries.where('businessId').equals(bId).delete(),
        db.auditLogs.where('businessId').equals(bId).delete(),
      ]);

      const d = parsed.data;
      if (d.businesses.length) await db.businesses.bulkPut(d.businesses as never[]);
      if (d.accounts.length) await db.accounts.bulkPut(d.accounts as never[]);
      if (d.products.length) await db.products.bulkPut(d.products as never[]);
      if (d.stockMovements.length) await db.stockMovements.bulkPut(d.stockMovements as never[]);
      if (d.customers.length) await db.customers.bulkPut(d.customers as never[]);
      if (d.vendors.length) await db.vendors.bulkPut(d.vendors as never[]);
      if (d.transactions.length) await db.transactions.bulkPut(d.transactions as never[]);
      if (d.journalEntries.length) await db.journalEntries.bulkPut(d.journalEntries as never[]);
      if (d.auditLogs.length) await db.auditLogs.bulkPut(d.auditLogs as never[]);
    }
  );

  const d = parsed.data;
  const restoredCount =
    d.accounts.length +
    d.products.length +
    d.customers.length +
    d.vendors.length +
    d.transactions.length;

  return { restoredCount, businessId: bId };
}

export async function processSyncQueue(businessId: string): Promise<{ synced: number; failed: number }> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { synced: 0, failed: 0 };
  }

  const pending = await db.syncQueue
    .where('businessId')
    .equals(businessId)
    .filter((item) => item.status === 'pending' || item.status === 'failed')
    .toArray();

  let synced = 0;
  for (const item of pending) {
    await db.syncQueue.update(item.id, { status: 'synced', attempts: item.attempts + 1 });
    if (item.entityType === 'transaction') {
      await db.transactions.update(item.entityId, { syncStatus: 'synced' });
    }
    synced++;
  }

  return { synced, failed: 0 };
}
