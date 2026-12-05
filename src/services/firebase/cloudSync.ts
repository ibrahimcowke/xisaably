import { doc, getDoc, setDoc } from 'firebase/firestore';
import type {
  Account,
  CashBook,
  CurrencyCode,
  PersonalBudget,
  PersonalDebt,
  PersonalGoal,
  PersonalTransaction,
} from '../../types/domain';
import { db } from '../database/db';
import { ensureDefaultCashBook } from '../database/seedPersonal';
import { firestore } from './firebase';

export interface CloudCashbookSnapshot {
  version: number;
  updatedAt: string;
  cashBooks: CashBook[];
  accounts?: Account[];
  personalTransactions: PersonalTransaction[];
  personalBudgets: PersonalBudget[];
  personalGoals: PersonalGoal[];
  personalDebts: PersonalDebt[];
  profile?: {
    name?: string;
    phone?: string;
    businessName?: string;
    currency?: CurrencyCode;
  };
}

function getSnapshotRef(uid: string) {
  if (!firestore) throw new Error('Firestore is not initialized.');
  return doc(firestore, 'users', uid, 'cashbook', 'snapshot');
}

function sanitizeForFirestore<T>(data: T): T {
  return JSON.parse(JSON.stringify(data)) as T;
}

function mergeById<T extends { id: string }>(localItems: T[], cloudItems: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of localItems) map.set(item.id, item);
  for (const item of cloudItems) map.set(item.id, item);
  return Array.from(map.values());
}

export async function buildLocalSnapshot(): Promise<CloudCashbookSnapshot> {
  const [
    cashBooks,
    accounts,
    personalTransactions,
    personalBudgets,
    personalGoals,
    personalDebts,
    user,
    business,
  ] = await Promise.all([
    db.cashBooks.toArray(),
    db.accounts.toArray(),
    db.personalTransactions.toArray(),
    db.personalBudgets.toArray(),
    db.personalGoals.toArray(),
    db.personalDebts.toArray(),
    db.users.get('usr_personal_1'),
    db.businesses.toCollection().first(),
  ]);

  return sanitizeForFirestore({
    version: 3,
    updatedAt: new Date().toISOString(),
    cashBooks,
    accounts,
    personalTransactions,
    personalBudgets,
    personalGoals,
    personalDebts,
    profile: {
      name: user?.name,
      phone: business?.phone,
      businessName: business?.name,
      currency: business?.currency,
    },
  });
}

async function applySnapshotToLocal(snapshot: CloudCashbookSnapshot): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.cashBooks,
      db.accounts,
      db.personalTransactions,
      db.personalBudgets,
      db.personalGoals,
      db.personalDebts,
    ],
    async () => {
      await Promise.all([
        db.cashBooks.clear(),
        db.personalTransactions.clear(),
        db.personalBudgets.clear(),
        db.personalGoals.clear(),
        db.personalDebts.clear(),
      ]);
      if (snapshot.cashBooks?.length) {
        await db.cashBooks.bulkPut(snapshot.cashBooks);
      } else {
        await ensureDefaultCashBook();
      }
      if (snapshot.accounts?.length) {
        await db.accounts.bulkPut(snapshot.accounts);
      }
      if (snapshot.personalTransactions?.length) {
        await db.personalTransactions.bulkPut(snapshot.personalTransactions);
      }
      if (snapshot.personalBudgets?.length) {
        await db.personalBudgets.bulkPut(snapshot.personalBudgets);
      }
      if (snapshot.personalGoals?.length) {
        await db.personalGoals.bulkPut(snapshot.personalGoals);
      }
      if (snapshot.personalDebts?.length) {
        await db.personalDebts.bulkPut(snapshot.personalDebts);
      }
    }
  );

  if (snapshot.profile) {
    if (snapshot.profile.name) {
      await db.users.update('usr_personal_1', { name: snapshot.profile.name });
    }
    const biz = await db.businesses.toCollection().first();
    if (biz) {
      await db.businesses.update(biz.id, {
        ...(snapshot.profile.businessName ? { name: snapshot.profile.businessName } : {}),
        ...(snapshot.profile.phone !== undefined ? { phone: snapshot.profile.phone } : {}),
        ...(snapshot.profile.currency ? { currency: snapshot.profile.currency } : {}),
      });
    }
  }
}

const SYNC_TIMEOUT_MS = 10000;

function withTimeout<T>(promise: Promise<T>, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(
        new Error(
          `${label} timed out. Check your internet connection and verify Cloud Firestore is enabled in Firebase Console.`
        )
      );
    }, SYNC_TIMEOUT_MS);

    promise.then(
      (val) => {
        window.clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function withRetry<T>(fn: () => Promise<T>, label: string): Promise<T> {
  try {
    return await withTimeout(fn(), label);
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (code === 'unavailable') {
      await new Promise((r) => setTimeout(r, 800));
      return await withTimeout(fn(), label);
    }
    throw err;
  }
}

export async function pushLocalToCloud(uid: string): Promise<string> {
  const snapshot = await buildLocalSnapshot();
  await withRetry(
    () => setDoc(getSnapshotRef(uid), sanitizeForFirestore(snapshot)),
    'Cloud push'
  );
  return snapshot.updatedAt;
}

export async function pullCloudToLocal(uid: string): Promise<string | null> {
  const snap = await withRetry(() => getDoc(getSnapshotRef(uid)), 'Cloud pull');
  if (!snap.exists()) return null;
  const data = snap.data() as CloudCashbookSnapshot;
  await applySnapshotToLocal(data);
  return data.updatedAt || new Date().toISOString();
}

export async function syncAndMergeWithCloud(uid: string): Promise<string> {
  const ref = getSnapshotRef(uid);
  const local = await buildLocalSnapshot();
  const snap = await withRetry(() => getDoc(ref), 'Cloud sync');

  if (!snap.exists()) {
    await withRetry(() => setDoc(ref, sanitizeForFirestore(local)), 'Cloud sync');
    return local.updatedAt;
  }

  const cloud = snap.data() as CloudCashbookSnapshot;
  const merged: CloudCashbookSnapshot = sanitizeForFirestore({
    version: 3,
    updatedAt: new Date().toISOString(),
    cashBooks: mergeById(local.cashBooks, cloud.cashBooks || []),
    accounts: mergeById(local.accounts || [], cloud.accounts || []),
    personalTransactions: mergeById(local.personalTransactions, cloud.personalTransactions || []),
    personalBudgets: mergeById(local.personalBudgets, cloud.personalBudgets || []),
    personalGoals: mergeById(local.personalGoals, cloud.personalGoals || []),
    personalDebts: mergeById(local.personalDebts, cloud.personalDebts || []),
    profile: {
      name: cloud.profile?.name || local.profile?.name,
      phone: cloud.profile?.phone || local.profile?.phone,
      businessName: cloud.profile?.businessName || local.profile?.businessName,
      currency: cloud.profile?.currency || local.profile?.currency,
    },
  });

  await applySnapshotToLocal(merged);
  await withRetry(() => setDoc(ref, merged), 'Cloud sync');
  return merged.updatedAt;
}
