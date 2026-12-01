import type { Account, Business, User } from '../../types/domain';
import { db } from './db';

export function hashPasswordSimple(password: string): string {
  // Deterministic lightweight client hash for local-first auth
  let hash = 2166136261;
  for (let i = 0; i < password.length; i++) {
    hash ^= password.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `h_${(hash >>> 0).toString(16)}`;
}

export async function ensureSeeded(): Promise<void> {
  const bizCount = await db.businesses.count();
  if (bizCount > 0) return;

  const personalUserId = 'usr_personal_1';
  const bizId = 'biz_personal_1';
  const now = new Date().toISOString();

  const existingUser = await db.users.get(personalUserId);
  if (!existingUser) {
    const personalUser: User = {
      id: personalUserId,
      name: 'Personal Cashbook',
      email: 'personal@hisaably.com',
      passwordHash: '',
      role: 'personal',
      activeBusinessId: bizId,
      createdAt: now,
    };
    await db.users.put(personalUser);
  }

  const business: Business = {
    id: bizId,
    ownerId: personalUserId,
    name: 'Hisaably Personal',
    businessType: 'Personal',
    phone: '',
    address: '',
    currency: 'USD',
    valuationMethod: 'weighted_average',
    createdAt: now,
  };

  const defaultAccount: Account = {
    id: 'acc_cash',
    businessId: bizId,
    name: 'Cash',
    type: 'cash',
    openingBalance: 0,
    isDefault: true,
    createdAt: now,
  };

  await db.businesses.put(business);
  const accCount = await db.accounts.count();
  if (accCount === 0) {
    await db.accounts.put(defaultAccount);
  }
}
