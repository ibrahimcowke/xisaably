import type {
  Account,
  CashBook,
  CurrencyCode,
  PersonalBudget,
  PersonalDebt,
  PersonalGoal,
  PersonalTransaction,
} from '../../types/domain';
import {
  CATEGORIES_CHANGED_EVENT,
  listCustomCategories,
  type CustomCategory,
} from '../database/customCategories';
import { listCustomWalletTypes } from '../../lib/accounting/walletTypes';
import { listCounterpartyRules } from '../../walletSync/counterpartyMapper';
import type { CounterpartyRule } from '../../walletSync/types';
import { db } from '../database/db';
import { ensureDefaultCashBook } from '../database/seedPersonal';
import { firebaseProjectId, getFirebaseIdToken } from './firebase';

export interface CloudCashbookSnapshot {
  version: number;
  updatedAt: string;
  cashBooks: CashBook[];
  accounts?: Account[];
  personalTransactions: PersonalTransaction[];
  personalBudgets: PersonalBudget[];
  personalGoals: PersonalGoal[];
  personalDebts: PersonalDebt[];
  customCategories?: CustomCategory[];
  customWalletTypes?: string[];
  walletAutoTagRules?: CounterpartyRule[];
  profile?: {
    name?: string;
    phone?: string;
    businessName?: string;
    currency?: CurrencyCode;
  };
}

const REQUEST_TIMEOUT_MS = 12000;
export const LOCAL_OWNER_KEY = 'hisaably_local_owner_uid';

export async function resetLocalUserWorkspace(userProfile?: {
  name?: string;
  email?: string;
}): Promise<void> {
  const now = new Date().toISOString();
  await db.transaction(
    'rw',
    [
      db.cashBooks,
      db.accounts,
      db.personalTransactions,
      db.personalBudgets,
      db.personalGoals,
      db.personalDebts,
      db.users,
      db.businesses,
    ],
    async () => {
      await Promise.all([
        db.cashBooks.clear(),
        db.accounts.clear(),
        db.personalTransactions.clear(),
        db.personalBudgets.clear(),
        db.personalGoals.clear(),
        db.personalDebts.clear(),
      ]);
      await ensureDefaultCashBook();

      const biz = await db.businesses.toCollection().first();
      const bizId = biz?.id || 'biz_personal_1';

      await db.accounts.put({
        id: 'acc_cash',
        businessId: bizId,
        name: 'Cash',
        type: 'cash',
        openingBalance: 0,
        isDefault: true,
        createdAt: now,
      });

      await db.users.update('usr_personal_1', {
        name: userProfile?.name || 'Personal Cashbook',
        email: userProfile?.email || 'personal@hisaably.com',
      });

      if (biz) {
        await db.businesses.update(biz.id, {
          name: 'Hisaably Personal',
          phone: '',
          currency: 'USD',
        });
      }
    }
  );
}

function getDocumentUrl(uid: string): string {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseProjectId
  )}/databases/(default)/documents/users/${encodeURIComponent(uid)}/cashbook/snapshot`;
}

function sanitize<T>(data: T): T {
  return JSON.parse(JSON.stringify(data)) as T;
}

function mergeById<T extends { id: string }>(localItems: T[], cloudItems: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of localItems) map.set(item.id, item);
  for (const item of cloudItems) map.set(item.id, item);
  return Array.from(map.values());
}

async function firestoreFetch(url: string, init: RequestInit): Promise<Response> {
  const token = await getFirebaseIdToken();
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...(init.headers || {}),
      },
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Cloud sync timed out. Check your internet connection.');
    }
    throw new Error('Network error while connecting to Cloud Sync.');
  } finally {
    window.clearTimeout(timer);
  }
}

async function parseFirestoreError(res: Response): Promise<Error> {
  let message = '';
  try {
    const body = (await res.json()) as { error?: { message?: string } };
    message = body?.error?.message || '';
  } catch {
    // ignore non-JSON body
  }

  if (res.status === 403) {
    return new Error(
      'Firestore permission denied. In Firebase Console → Firestore Database → Rules, allow signed-in users to read/write users/{userId}.'
    );
  }
  if (res.status === 404 && /database .* does not exist/i.test(message)) {
    return new Error(
      `Cloud Firestore is not created yet for project "${firebaseProjectId}". Open Firebase Console → Build → Firestore Database → Create database.`
    );
  }
  return new Error(message || `Cloud sync failed (HTTP ${res.status}).`);
}

async function fetchCloudSnapshot(uid: string): Promise<CloudCashbookSnapshot | null> {
  const res = await firestoreFetch(getDocumentUrl(uid), { method: 'GET' });
  if (res.status === 404) {
    const text = await res.clone().text();
    if (/database .* does not exist/i.test(text)) {
      throw await parseFirestoreError(res);
    }
    return null;
  }
  if (!res.ok) {
    throw await parseFirestoreError(res);
  }

  const doc = (await res.json()) as {
    fields?: { payload?: { stringValue?: string } };
  };
  const raw = doc.fields?.payload?.stringValue;
  if (!raw) return null;
  return JSON.parse(raw) as CloudCashbookSnapshot;
}

export async function deleteCloudSnapshot(uid: string): Promise<void> {
  const res = await firestoreFetch(getDocumentUrl(uid), { method: 'DELETE' });
  if (!res.ok && res.status !== 404) {
    throw await parseFirestoreError(res);
  }
}

async function saveCloudSnapshot(uid: string, snapshot: CloudCashbookSnapshot): Promise<void> {
  const clean = sanitize(snapshot);
  const res = await firestoreFetch(getDocumentUrl(uid), {
    method: 'PATCH',
    body: JSON.stringify({
      fields: {
        payload: { stringValue: JSON.stringify(clean) },
        updatedAt: { stringValue: clean.updatedAt },
        version: { integerValue: String(clean.version) },
      },
    }),
  });
  if (!res.ok) {
    throw await parseFirestoreError(res);
  }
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

  return sanitize({
    version: 4,
    updatedAt: new Date().toISOString(),
    cashBooks,
    accounts,
    personalTransactions,
    personalBudgets,
    personalGoals,
    personalDebts,
    customCategories: listCustomCategories(),
    customWalletTypes: listCustomWalletTypes(accounts),
    walletAutoTagRules: listCounterpartyRules(),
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
        ...(snapshot.accounts?.length ? [db.accounts.clear()] : []),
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

  if (snapshot.customCategories?.length) {
    try {
      localStorage.setItem(
        'hisaably_custom_categories_v1',
        JSON.stringify(snapshot.customCategories)
      );
      window.dispatchEvent(new Event(CATEGORIES_CHANGED_EVENT));
    } catch {
      // ignore storage errors
    }
  }

  if (snapshot.customWalletTypes?.length) {
    try {
      localStorage.setItem(
        'hisaably_custom_wallet_types_v1',
        JSON.stringify(snapshot.customWalletTypes)
      );
    } catch {
      // ignore storage errors
    }
  }

  if (snapshot.walletAutoTagRules?.length) {
    try {
      localStorage.setItem(
        'hisaably_wallet_counterparty_rules_v1',
        JSON.stringify(snapshot.walletAutoTagRules)
      );
    } catch {
      // ignore storage errors
    }
  }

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

export async function pushLocalToCloud(uid: string): Promise<string> {
  const snapshot = await buildLocalSnapshot();
  await saveCloudSnapshot(uid, snapshot);
  return snapshot.updatedAt;
}

export async function pullCloudToLocal(uid: string): Promise<string | null> {
  const cloud = await fetchCloudSnapshot(uid);
  if (!cloud) return null;
  await applySnapshotToLocal(cloud);
  return cloud.updatedAt || new Date().toISOString();
}

/**
 * Lightweight check used for live cross-device sync (mobile <-> desktop):
 * Pulls and applies cloud snapshot ONLY if another device saved a newer updatedAt.
 */
export async function pullIfCloudNewer(
  uid: string,
  lastKnownUpdatedAt: string | null
): Promise<string | null> {
  const cloud = await fetchCloudSnapshot(uid);
  if (!cloud || !cloud.updatedAt) return null;
  if (lastKnownUpdatedAt && cloud.updatedAt <= lastKnownUpdatedAt) {
    return null;
  }
  await applySnapshotToLocal(cloud);
  return cloud.updatedAt;
}

export async function syncAndMergeWithCloud(uid: string): Promise<string> {
  const local = await buildLocalSnapshot();
  const cloud = await fetchCloudSnapshot(uid);

  if (!cloud) {
    await saveCloudSnapshot(uid, local);
    return local.updatedAt;
  }

  const mergeStrings = (a: string[] = [], b: string[] = []) => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const s of [...a, ...b]) {
      const clean = (s || '').trim();
      const key = clean.toLowerCase();
      if (clean && !seen.has(key)) {
        seen.add(key);
        out.push(clean);
      }
    }
    return out;
  };

  const mergeRules = (a: CounterpartyRule[] = [], b: CounterpartyRule[] = []) => {
    const map = new Map<string, CounterpartyRule>();
    for (const r of [...a, ...b]) {
      const prev = map.get(r.key);
      if (!prev || r.updatedAt >= prev.updatedAt) {
        map.set(r.key, r);
      }
    }
    return [...map.values()];
  };

  const merged: CloudCashbookSnapshot = sanitize({
    version: 4,
    updatedAt: new Date().toISOString(),
    cashBooks: mergeById(local.cashBooks, cloud.cashBooks || []),
    accounts: mergeById(local.accounts || [], cloud.accounts || []),
    personalTransactions: mergeById(local.personalTransactions, cloud.personalTransactions || []),
    personalBudgets: mergeById(local.personalBudgets, cloud.personalBudgets || []),
    personalGoals: mergeById(local.personalGoals, cloud.personalGoals || []),
    personalDebts: mergeById(local.personalDebts, cloud.personalDebts || []),
    customCategories: mergeById(local.customCategories || [], cloud.customCategories || []),
    customWalletTypes: mergeStrings(local.customWalletTypes, cloud.customWalletTypes),
    walletAutoTagRules: mergeRules(local.walletAutoTagRules, cloud.walletAutoTagRules),
    profile: {
      name: cloud.profile?.name || local.profile?.name,
      phone: cloud.profile?.phone || local.profile?.phone,
      businessName: cloud.profile?.businessName || local.profile?.businessName,
      currency: cloud.profile?.currency || local.profile?.currency,
    },
  });

  await applySnapshotToLocal(merged);
  await saveCloudSnapshot(uid, merged);
  return merged.updatedAt;
}

export async function initializeCloudSessionForUser(
  uid: string,
  userProfile?: { name?: string; email?: string }
): Promise<string> {
  let prevOwner: string | null = null;
  try {
    prevOwner = localStorage.getItem(LOCAL_OWNER_KEY);
  } catch {
    prevOwner = null;
  }

  // Case 1: A different Google user previously used this device — wipe local data first so accounts never mix
  if (prevOwner && prevOwner !== uid) {
    await resetLocalUserWorkspace(userProfile);
    const pulledTs = await pullCloudToLocal(uid);
    const ts = pulledTs || (await pushLocalToCloud(uid));
    try {
      localStorage.setItem(LOCAL_OWNER_KEY, uid);
    } catch {
      // ignore storage errors
    }
    return ts;
  }

  // Case 2: Fresh device (first sign-in on mobile or desktop with same email)
  // If cloud already has data for this email and local has no transactions, pull cleanly from cloud!
  if (!prevOwner) {
    const localTxCount = await db.personalTransactions.count();
    if (localTxCount === 0) {
      const pulledTs = await pullCloudToLocal(uid);
      if (pulledTs) {
        try {
          localStorage.setItem(LOCAL_OWNER_KEY, uid);
        } catch {
          // ignore storage errors
        }
        return pulledTs;
      }
    }
  }

  const ts = await syncAndMergeWithCloud(uid);
  try {
    localStorage.setItem(LOCAL_OWNER_KEY, uid);
  } catch {
    // ignore storage errors
  }
  return ts;
}
