import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getLowStockProducts } from '../../lib/accounting/inventory';
import { getReceivablesAging } from '../../lib/accounting/receivables';
import { formatMoney } from '../../lib/formatting/money';
import { processSyncQueue } from '../../services/database/backup';
import { db } from '../../services/database/db';
import type {
  Account,
  AuditLogEntry,
  CheckRecord,
  Customer,
  JournalEntry,
  NotificationItem,
  Product,
  StockMovement,
  SyncQueueItem,
  Transaction,
  Vendor,
} from '../../types/domain';
import { useAuth } from './AuthProvider';

interface WorkspaceContextValue {
  accounts: Account[];
  products: Product[];
  stockMovements: StockMovement[];
  customers: Customer[];
  vendors: Vendor[];
  transactions: Transaction[];
  journalEntries: JournalEntry[];
  auditLogs: AuditLogEntry[];
  syncQueue: SyncQueueItem[];
  checks: CheckRecord[];
  notifications: NotificationItem[];
  isOnline: boolean;
  pendingSyncCount: number;
  loading: boolean;
  refresh: () => Promise<void>;
  syncNow: () => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceDataProvider({ children }: { children: React.ReactNode }) {
  const { activeBusiness } = useAuth();
  const businessId = activeBusiness?.id;

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [stockMovements, setStockMovements] = useState<StockMovement[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [syncQueue, setSyncQueue] = useState<SyncQueueItem[]>([]);
  const [checks, setChecks] = useState<CheckRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const refresh = useCallback(async () => {
    if (!businessId) {
      setAccounts([]);
      setProducts([]);
      setStockMovements([]);
      setCustomers([]);
      setVendors([]);
      setTransactions([]);
      setJournalEntries([]);
      setAuditLogs([]);
      setSyncQueue([]);
      setChecks([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [accs, prods, moves, custs, vens, txs, jes, audits, queue, chks] = await Promise.all([
        db.accounts.where('businessId').equals(businessId).toArray(),
        db.products.where('businessId').equals(businessId).toArray(),
        db.stockMovements.where('businessId').equals(businessId).toArray(),
        db.customers.where('businessId').equals(businessId).toArray(),
        db.vendors.where('businessId').equals(businessId).toArray(),
        db.transactions.where('businessId').equals(businessId).toArray(),
        db.journalEntries.where('businessId').equals(businessId).toArray(),
        db.auditLogs.where('businessId').equals(businessId).toArray(),
        db.syncQueue.where('businessId').equals(businessId).toArray(),
        db.checks.where('businessId').equals(businessId).toArray(),
      ]);

      txs.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
      audits.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      chks.sort((a, b) => b.dueDate.localeCompare(a.dueDate));

      setAccounts(accs);
      setProducts(prods);
      setStockMovements(moves);
      setCustomers(custs);
      setVendors(vens);
      setTransactions(txs);
      setJournalEntries(jes);
      setAuditLogs(audits);
      setSyncQueue(queue);
      setChecks(chks);
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const onOnline = async () => {
      setIsOnline(true);
      if (businessId) {
        await processSyncQueue(businessId);
        await refresh();
      }
    };
    const onOffline = () => setIsOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [businessId, refresh]);

  const syncNow = useCallback(async () => {
    if (!businessId) return;
    await processSyncQueue(businessId);
    await refresh();
  }, [businessId, refresh]);

  const pendingSyncCount = useMemo(
    () => syncQueue.filter((q) => q.status === 'pending' || q.status === 'failed').length,
    [syncQueue]
  );

  const notifications = useMemo<NotificationItem[]>(() => {
    if (!activeBusiness) return [];
    const items: NotificationItem[] = [];

    const lowStock = getLowStockProducts(products, stockMovements);
    if (lowStock.length > 0) {
      items.push({
        id: 'notif_low_stock',
        type: 'low_stock',
        titleKey: 'section.lowStock',
        message: `${lowStock.length} product(s) below minimum stock (${lowStock
          .slice(0, 2)
          .map((l) => l.product.name)
          .join(', ')})`,
        severity: 'warning',
        link: '/inventory',
        createdAt: new Date().toISOString(),
        read: false,
      });
    }

    const aging = getReceivablesAging(customers, transactions);
    const overdue = aging.buckets['31_60'] + aging.buckets['61_90'] + aging.buckets['90_plus'];
    if (overdue > 0) {
      items.push({
        id: 'notif_overdue',
        type: 'customer_overdue',
        titleKey: 'nav.receivables',
        message: `${formatMoney(overdue, activeBusiness.currency)} in customer balances older than 30 days.`,
        severity: 'danger',
        link: '/receivables',
        createdAt: new Date().toISOString(),
        read: false,
      });
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    const overdueInvoices = transactions.filter(
      (tx) =>
        tx.type === 'sale' &&
        tx.remainingAmount > 0 &&
        tx.dueDate &&
        tx.dueDate < todayStr &&
        tx.status !== 'cancelled' &&
        tx.status !== 'draft'
    );
    if (overdueInvoices.length > 0) {
      items.push({
        id: 'notif_overdue_inv',
        type: 'customer_overdue',
        titleKey: 'nav.sales',
        message: `${overdueInvoices.length} invoice(s) past due date.`,
        severity: 'danger',
        link: '/sales',
        createdAt: new Date().toISOString(),
        read: false,
      });
    }

    const soonDate = new Date();
    soonDate.setDate(soonDate.getDate() + 30);
    const soonStr = soonDate.toISOString().slice(0, 10);
    const expiring = products.filter((p) => p.expiryDate && p.expiryDate <= soonStr);
    if (expiring.length > 0) {
      items.push({
        id: 'notif_expiring',
        type: 'low_stock',
        titleKey: 'nav.inventory',
        message: `${expiring.length} product(s) expiring within 30 days (${expiring[0].name}).`,
        severity: 'warning',
        link: '/inventory',
        createdAt: new Date().toISOString(),
        read: false,
      });
    }

    if (pendingSyncCount > 0) {
      items.push({
        id: 'notif_sync',
        type: 'sync_failed',
        titleKey: 'status.pending',
        message: `${pendingSyncCount} transaction(s) queued offline for sync.`,
        severity: 'info',
        link: '/settings',
        createdAt: new Date().toISOString(),
        read: false,
      });
    }

    return items;
  }, [activeBusiness, products, stockMovements, customers, transactions, pendingSyncCount]);

  return (
    <WorkspaceContext.Provider
      value={{
        accounts,
        products,
        stockMovements,
        customers,
        vendors,
        transactions,
        journalEntries,
        auditLogs,
        syncQueue,
        checks,
        notifications,
        isOnline,
        pendingSyncCount,
        loading,
        refresh,
        syncNow,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used within WorkspaceDataProvider');
  return ctx;
}
