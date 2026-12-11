import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getLowStockProducts } from '../../lib/accounting/inventory';
import { getReceivablesAging } from '../../lib/accounting/receivables';
import { formatMoney } from '../../lib/formatting/money';
import { processSyncQueue } from '../../services/database/backup';
import { db } from '../../services/database/db';
import { uid } from '../../services/database/engine';
import { DEFAULT_BOOK_ID, ensurePersonalSeeded } from '../../services/database/seedPersonal';
import {
  initializeCloudSessionForUser,
  pullCloudToLocal,
  pullIfCloudNewer,
  pushLocalToCloud,
  syncAndMergeWithCloud,
} from '../../services/firebase/cloudSync';
import { formatFirebaseError } from '../../services/firebase/firebase';
import type {
  Account,
  AuditLogEntry,
  CashBook,
  CheckRecord,
  Customer,
  JournalEntry,
  NotificationItem,
  PersonalBudget,
  PersonalDebt,
  PersonalGoal,
  PersonalTransaction,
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
  personalTransactions: PersonalTransaction[];
  personalBudgets: PersonalBudget[];
  personalGoals: PersonalGoal[];
  personalDebts: PersonalDebt[];
  cashBooks: CashBook[];
  activeBookId: string;
  activeBook: CashBook | null;
  setActiveBookId: (id: string) => void;
  createBook: (name: string, description?: string, color?: string) => Promise<CashBook>;
  renameBook: (id: string, name: string, description?: string) => Promise<void>;
  deleteBook: (id: string) => Promise<void>;
  cloudSyncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  lastCloudSyncAt: string | null;
  cloudSyncError: string | null;
  syncCloudNow: () => Promise<void>;
  pushCloudNow: () => Promise<void>;
  pullCloudNow: () => Promise<void>;
  notifications: NotificationItem[];
  isOnline: boolean;
  pendingSyncCount: number;
  loading: boolean;
  refresh: () => Promise<void>;
  syncNow: () => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceDataProvider({ children }: { children: React.ReactNode }) {
  const { activeBusiness, firebaseUser, refreshAuth } = useAuth();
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
  const [personalTransactions, setPersonalTransactions] = useState<PersonalTransaction[]>([]);
  const [personalBudgets, setPersonalBudgets] = useState<PersonalBudget[]>([]);
  const [personalGoals, setPersonalGoals] = useState<PersonalGoal[]>([]);
  const [personalDebts, setPersonalDebts] = useState<PersonalDebt[]>([]);
  const [cashBooks, setCashBooks] = useState<CashBook[]>([]);
  const [activeBookId, setActiveBookIdState] = useState<string>(() => {
    try {
      return localStorage.getItem('hisaably_active_book_id') || DEFAULT_BOOK_ID;
    } catch {
      return DEFAULT_BOOK_ID;
    }
  });
  const [loading, setLoading] = useState(true);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [lastCloudSyncAt, setLastCloudSyncAt] = useState<string | null>(() => {
    try {
      return localStorage.getItem('hisaably_last_cloud_sync') || null;
    } catch {
      return null;
    }
  });
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const autoSyncedUidRef = useRef<string | null>(null);
  const skipAutoPushRef = useRef(true);
  const isSyncingRef = useRef(false);
  const lastCloudSyncRef = useRef<string | null>(lastCloudSyncAt);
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
      await ensurePersonalSeeded();
      const [
        accs,
        prods,
        moves,
        custs,
        vens,
        txs,
        jes,
        audits,
        queue,
        chks,
        pTxs,
        pBuds,
        pGoals,
        pDebts,
        books,
      ] = await Promise.all([
        db.accounts.toArray(),
        db.products.where('businessId').equals(businessId).toArray(),
        db.stockMovements.where('businessId').equals(businessId).toArray(),
        db.customers.where('businessId').equals(businessId).toArray(),
        db.vendors.where('businessId').equals(businessId).toArray(),
        db.transactions.where('businessId').equals(businessId).toArray(),
        db.journalEntries.where('businessId').equals(businessId).toArray(),
        db.auditLogs.where('businessId').equals(businessId).toArray(),
        db.syncQueue.where('businessId').equals(businessId).toArray(),
        db.checks.where('businessId').equals(businessId).toArray(),
        db.personalTransactions.toArray(),
        db.personalBudgets.toArray(),
        db.personalGoals.toArray(),
        db.personalDebts.toArray(),
        db.cashBooks.toArray(),
      ]);

      txs.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
      audits.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      chks.sort((a, b) => b.dueDate.localeCompare(a.dueDate));
      pTxs.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
      books.sort((a, b) => (a.isDefault ? -1 : b.isDefault ? 1 : a.createdAt.localeCompare(b.createdAt)));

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
      setPersonalTransactions(pTxs);
      setPersonalBudgets(pBuds);
      setPersonalGoals(pGoals);
      setPersonalDebts(pDebts);
      setCashBooks(books);
      setActiveBookIdState((prev) => {
        if (prev === 'all' || books.some((b) => b.id === prev)) return prev;
        return books[0]?.id ?? DEFAULT_BOOK_ID;
      });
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

  const setActiveBookId = useCallback((id: string) => {
    setActiveBookIdState(id);
    try {
      localStorage.setItem('hisaably_active_book_id', id);
    } catch {
      // ignore storage quota errors
    }
  }, []);

  const createBook = useCallback(
    async (name: string, description?: string, color?: string): Promise<CashBook> => {
      const book: CashBook = {
        id: uid('book'),
        name: name.trim() || 'New Book',
        description: description?.trim() || undefined,
        color: color || '#0E5A43',
        createdAt: new Date().toISOString(),
      };
      await db.cashBooks.add(book);
      setActiveBookId(book.id);
      await refresh();
      return book;
    },
    [refresh, setActiveBookId]
  );

  const renameBook = useCallback(
    async (id: string, name: string, description?: string): Promise<void> => {
      await db.cashBooks.update(id, {
        name: name.trim(),
        description: description?.trim() || undefined,
      });
      await refresh();
    },
    [refresh]
  );

  const deleteBook = useCallback(
    async (id: string): Promise<void> => {
      const all = await db.cashBooks.toArray();
      if (all.length <= 1) return;
      const target = all.find((b) => b.id === id);
      if (!target) return;

      const txs = await db.personalTransactions.toArray();
      const idsToDelete = txs
        .filter((t) => (t.bookId ?? DEFAULT_BOOK_ID) === id)
        .map((t) => t.id);
      if (idsToDelete.length > 0) {
        await db.personalTransactions.bulkDelete(idsToDelete);
      }
      await db.cashBooks.delete(id);

      const remaining = all.filter((b) => b.id !== id);
      if (activeBookId === id && remaining[0]) {
        setActiveBookId(remaining[0].id);
      }
      await refresh();
    },
    [activeBookId, refresh, setActiveBookId]
  );

  const activeBook = useMemo(
    () => (activeBookId === 'all' ? null : cashBooks.find((b) => b.id === activeBookId) ?? cashBooks[0] ?? null),
    [activeBookId, cashBooks]
  );

  const recordSyncSuccess = useCallback(
    (ts: string) => {
      lastCloudSyncRef.current = ts;
      setCloudSyncStatus('synced');
      setCloudSyncError(null);
      setLastCloudSyncAt(ts);
      try {
        if (firebaseUser?.uid) {
          localStorage.setItem(`hisaably_last_cloud_sync_${firebaseUser.uid}`, ts);
        }
      } catch {
        // ignore storage quota errors
      }
    },
    [firebaseUser?.uid]
  );

  const checkCloudUpdatesNow = useCallback(async () => {
    if (!firebaseUser || !isOnline || isSyncingRef.current) return;
    isSyncingRef.current = true;
    try {
      const newerTs = await pullIfCloudNewer(firebaseUser.uid, lastCloudSyncRef.current);
      if (newerTs) {
        skipAutoPushRef.current = true;
        recordSyncSuccess(newerTs);
        await refreshAuth();
        await refresh();
      }
    } catch {
      // silent background check; manual sync surfaces full error
    } finally {
      isSyncingRef.current = false;
    }
  }, [firebaseUser, isOnline, recordSyncSuccess, refresh, refreshAuth]);

  const syncCloudNow = useCallback(async () => {
    if (!firebaseUser || isSyncingRef.current) return;
    isSyncingRef.current = true;
    setCloudSyncStatus('syncing');
    setCloudSyncError(null);
    try {
      skipAutoPushRef.current = true;
      const ts = await syncAndMergeWithCloud(firebaseUser.uid);
      recordSyncSuccess(ts);
      await refreshAuth();
      await refresh();
    } catch (err) {
      setCloudSyncStatus('error');
      setCloudSyncError(formatFirebaseError(err));
    } finally {
      isSyncingRef.current = false;
    }
  }, [firebaseUser, recordSyncSuccess, refresh, refreshAuth]);

  const pushCloudNow = useCallback(async () => {
    if (!firebaseUser || isSyncingRef.current) return;
    isSyncingRef.current = true;
    setCloudSyncStatus('syncing');
    setCloudSyncError(null);
    try {
      const ts = await pushLocalToCloud(firebaseUser.uid);
      recordSyncSuccess(ts);
    } catch (err) {
      setCloudSyncStatus('error');
      setCloudSyncError(formatFirebaseError(err));
    } finally {
      isSyncingRef.current = false;
    }
  }, [firebaseUser, recordSyncSuccess]);

  const pullCloudNow = useCallback(async () => {
    if (!firebaseUser || isSyncingRef.current) return;
    isSyncingRef.current = true;
    setCloudSyncStatus('syncing');
    setCloudSyncError(null);
    try {
      skipAutoPushRef.current = true;
      const ts = await pullCloudToLocal(firebaseUser.uid);
      if (ts) {
        recordSyncSuccess(ts);
        await refreshAuth();
        await refresh();
      } else {
        setCloudSyncStatus('idle');
        setCloudSyncError('No cloud backup found for this Google account yet.');
      }
    } catch (err) {
      setCloudSyncStatus('error');
      setCloudSyncError(formatFirebaseError(err));
    } finally {
      isSyncingRef.current = false;
    }
  }, [firebaseUser, recordSyncSuccess, refresh, refreshAuth]);

  useEffect(() => {
    if (!firebaseUser) {
      if (autoSyncedUidRef.current) {
        autoSyncedUidRef.current = null;
        setCloudSyncStatus('idle');
        setCloudSyncError(null);
        setLastCloudSyncAt(null);
        void refresh();
      }
      return;
    }

    try {
      const savedTs = localStorage.getItem(`hisaably_last_cloud_sync_${firebaseUser.uid}`);
      lastCloudSyncRef.current = savedTs || null;
      setLastCloudSyncAt(savedTs || null);
    } catch {
      lastCloudSyncRef.current = null;
      setLastCloudSyncAt(null);
    }

    if (!isOnline || autoSyncedUidRef.current === firebaseUser.uid) return;
    autoSyncedUidRef.current = firebaseUser.uid;

    const initForUser = async () => {
      if (isSyncingRef.current) return;
      isSyncingRef.current = true;
      setCloudSyncStatus('syncing');
      setCloudSyncError(null);
      try {
        skipAutoPushRef.current = true;
        const ts = await initializeCloudSessionForUser(firebaseUser.uid, {
          name: firebaseUser.displayName || undefined,
          email: firebaseUser.email || undefined,
        });
        recordSyncSuccess(ts);
        await refreshAuth();
        await refresh();
      } catch (err) {
        setCloudSyncStatus('error');
        setCloudSyncError(formatFirebaseError(err));
      } finally {
        isSyncingRef.current = false;
      }
    };

    void initForUser();
  }, [firebaseUser, isOnline, recordSyncSuccess, refresh, refreshAuth]);

  // Auto-push local changes to Firestore (debounced 1.5s) when signed in & online
  useEffect(() => {
    if (!firebaseUser || !isOnline || loading) return;
    if (skipAutoPushRef.current) {
      skipAutoPushRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      void pushCloudNow();
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [
    firebaseUser,
    isOnline,
    loading,
    accounts,
    activeBusiness?.name,
    activeBusiness?.phone,
    activeBusiness?.currency,
    personalTransactions,
    cashBooks,
    personalBudgets,
    personalGoals,
    personalDebts,
    pushCloudNow,
  ]);

  // Auto-pull newer cloud changes when returning to the app/tab (throttled to 30s)
  const lastFocusPullRef = useRef<number>(0);
  useEffect(() => {
    if (!firebaseUser || !isOnline) return;
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastFocusPullRef.current < 30_000) return;
      if (isSyncingRef.current) return;
      lastFocusPullRef.current = now;
      void pullIfCloudNewer(firebaseUser.uid, lastCloudSyncRef.current).then(async (pulledTs) => {
        if (pulledTs) {
          skipAutoPushRef.current = true;
          recordSyncSuccess(pulledTs);
          await refreshAuth();
          await refresh();
        }
      }).catch(() => {});
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [firebaseUser, isOnline, recordSyncSuccess, refresh, refreshAuth]);

  // Live cross-device sync: auto-pull when returning to app/tab, reconnecting, or every 15s while visible
  useEffect(() => {
    if (!firebaseUser || !isOnline) return;

    const handleResume = () => {
      if (document.visibilityState === 'visible') {
        void checkCloudUpdatesNow();
      }
    };

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void checkCloudUpdatesNow();
      }
    }, 15000);

    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('focus', handleResume);
    window.addEventListener('online', handleResume);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('focus', handleResume);
      window.removeEventListener('online', handleResume);
    };
  }, [firebaseUser, isOnline, checkCloudUpdatesNow]);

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
        personalTransactions,
        personalBudgets,
        personalGoals,
        personalDebts,
        cashBooks,
        activeBookId,
        activeBook,
        setActiveBookId,
        createBook,
        renameBook,
        deleteBook,
        cloudSyncStatus,
        lastCloudSyncAt,
        cloudSyncError,
        syncCloudNow,
        pushCloudNow,
        pullCloudNow,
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
