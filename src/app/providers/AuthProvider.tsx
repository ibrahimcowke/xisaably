import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { toMinorUnits } from '../../lib/formatting/money';
import { db } from '../../services/database/db';
import { uid } from '../../services/database/engine';
import { ensureSeeded } from '../../services/database/seed';
import type { Business, CurrencyCode, User, UserRole } from '../../types/domain';

interface AuthContextValue {
  user: User | null;
  businesses: Business[];
  activeBusiness: Business | null;
  loading: boolean;
  switchRole: (role: UserRole) => Promise<void>;
  switchBusiness: (businessId: string) => Promise<void>;
  createBusiness: (input: {
    name: string;
    businessType: string;
    phone: string;
    address: string;
    currency: CurrencyCode;
    openingCash?: number;
  }) => Promise<Business>;
  updateBusiness: (patch: Partial<Business>) => Promise<void>;
  refreshAuth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const ACTIVE_UID_KEY = 'hisaably_active_uid';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [activeBusiness, setActiveBusiness] = useState<Business | null>(null);
  const [loading, setLoading] = useState(true);

  const loadSession = useCallback(async () => {
    setLoading(true);
    try {
      await ensureSeeded();
      const preferredUid = localStorage.getItem(ACTIVE_UID_KEY) || 'usr_owner_1';
      let foundUser = await db.users.get(preferredUid);
      if (!foundUser) {
        foundUser = await db.users.toCollection().first();
      }
      if (!foundUser) return;

      setUser(foundUser);
      let userBusinesses: Business[] = [];
      if (foundUser.role === 'owner') {
        userBusinesses = await db.businesses.where('ownerId').equals(foundUser.id).toArray();
      } else if (foundUser.activeBusinessId) {
        const b = await db.businesses.get(foundUser.activeBusinessId);
        if (b) userBusinesses = [b];
      }
      if (userBusinesses.length === 0) {
        userBusinesses = await db.businesses.toArray();
      }

      setBusinesses(userBusinesses);
      const currentBiz =
        userBusinesses.find((b) => b.id === foundUser.activeBusinessId) || userBusinesses[0] || null;
      setActiveBusiness(currentBiz);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  const switchRole = async (role: UserRole) => {
    if (role === 'staff') {
      const existingStaff = await db.users.where('role').equals('staff').first();
      if (!existingStaff) {
        const staffUser: User = {
          id: 'usr_staff_1',
          name: 'Halima Cashier',
          email: 'cashier@hisaably.com',
          passwordHash: '',
          role: 'staff',
          activeBusinessId: activeBusiness?.id || 'biz_baraka_1',
          createdAt: new Date().toISOString(),
        };
        await db.users.put(staffUser);
      }
      localStorage.setItem(ACTIVE_UID_KEY, 'usr_staff_1');
      await loadSession();
      return;
    }
    const target = await db.users.where('role').equals(role).first();
    if (target) {
      localStorage.setItem(ACTIVE_UID_KEY, target.id);
      await loadSession();
    }
  };

  const switchBusiness = async (businessId: string) => {
    if (!user) return;
    await db.users.update(user.id, { activeBusinessId: businessId });
    await loadSession();
  };

  const createBusiness = async (input: {
    name: string;
    businessType: string;
    phone: string;
    address: string;
    currency: CurrencyCode;
    openingCash?: number;
  }): Promise<Business> => {
    if (!user) throw new Error('Workspace not ready');
    const bizId = uid('biz');
    const biz: Business = {
      id: bizId,
      ownerId: user.id,
      name: input.name.trim(),
      businessType: input.businessType.trim(),
      phone: input.phone.trim(),
      address: input.address.trim(),
      currency: input.currency,
      valuationMethod: 'weighted_average',
      createdAt: new Date().toISOString(),
    };

    await db.transaction('rw', [db.businesses, db.accounts, db.users], async () => {
      await db.businesses.add(biz);
      await db.accounts.add({
        id: uid('acc'),
        businessId: bizId,
        name: 'Main Cash Register',
        type: 'cash',
        openingBalance: toMinorUnits(input.openingCash || 0, input.currency),
        isDefault: true,
        createdAt: new Date().toISOString(),
      });
      await db.users.update(user.id, { activeBusinessId: bizId });
    });

    await loadSession();
    return biz;
  };

  const updateBusiness = async (patch: Partial<Business>) => {
    if (!activeBusiness) return;
    await db.businesses.update(activeBusiness.id, patch);
    await loadSession();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        businesses,
        activeBusiness,
        loading,
        switchRole,
        switchBusiness,
        createBusiness,
        updateBusiness,
        refreshAuth: loadSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
