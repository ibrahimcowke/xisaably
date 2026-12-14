import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import { db } from '../../services/database/db';
import { ensureSeeded } from '../../services/database/seed';
import { ensurePersonalSeeded } from '../../services/database/seedPersonal';
import {
  deleteCloudSnapshot,
  LOCAL_OWNER_KEY,
  pushLocalToCloud,
  resetLocalUserWorkspace,
} from '../../services/firebase/cloudSync';
import {
  completeGoogleRedirect,
  formatFirebaseError,
  isFirebaseConfigured,
  signInWithGooglePopup,
  signOutFromFirebase,
  subscribeFirebaseAuth,
  updateFirebaseDisplayName,
} from '../../services/firebase/firebase';
import type { Business, CurrencyCode, User } from '../../types/domain';

interface AuthContextValue {
  user: User | null;
  firebaseUser: FirebaseUser | null;
  isFirebaseReady: boolean;
  authLoading: boolean;
  authError: string | null;
  activeBusiness: Business | null;
  loading: boolean;
  signInWithGoogle: () => Promise<boolean>;
  signOutGoogle: () => Promise<void>;
  switchGoogleAccount: () => Promise<void>;
  deleteAccountAndData: () => Promise<void>;
  updatePreferences: (patch: Partial<Business>) => Promise<void>;
  updateUserProfile: (profile: { name: string; phone?: string; businessName?: string }) => Promise<void>;
  refreshAuth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [activeBusiness, setActiveBusiness] = useState<Business | null>(null);
  const [loading, setLoading] = useState(true);

  const loadSession = useCallback(async () => {
    setLoading(true);
    try {
      await ensureSeeded();
      await ensurePersonalSeeded();

      let personalUser = await db.users.get('usr_personal_1');
      if (!personalUser) {
        personalUser = {
          id: 'usr_personal_1',
          name: 'Personal Cashbook',
          email: 'personal@hisaably.com',
          passwordHash: '',
          role: 'personal',
          activeBusinessId: 'biz_personal_1',
          createdAt: new Date().toISOString(),
        };
        await db.users.put(personalUser);
      }

      setUser(personalUser);
      const biz =
        (personalUser.activeBusinessId
          ? await db.businesses.get(personalUser.activeBusinessId)
          : undefined) || (await db.businesses.toCollection().first());

      if (biz) {
        setActiveBusiness(biz);
      } else {
        const fallback: Business = {
          id: 'biz_personal_1',
          ownerId: personalUser.id,
          name: 'Hisaably Personal',
          businessType: 'Personal',
          phone: '',
          address: '',
          currency: 'USD' as CurrencyCode,
          valuationMethod: 'weighted_average',
          createdAt: new Date().toISOString(),
        };
        await db.businesses.put(fallback);
        setActiveBusiness(fallback);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  useEffect(() => {
    void completeGoogleRedirect().catch((err) => {
      setAuthError(formatFirebaseError(err));
    });
    const unsub = subscribeFirebaseAuth(async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        await db.users.update('usr_personal_1', {
          name: fbUser.displayName || 'Personal Cashbook',
          email: fbUser.email || 'personal@hisaably.com',
        });
        const updated = await db.users.get('usr_personal_1');
        if (updated) setUser(updated);
      }
    });
    return unsub;
  }, []);

  const signInWithGoogle = async (): Promise<boolean> => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const signedInUser = await signInWithGooglePopup();
      return Boolean(signedInUser);
    } catch (err) {
      setAuthError(formatFirebaseError(err));
      return false;
    } finally {
      setAuthLoading(false);
    }
  };

  const signOutGoogle = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      if (firebaseUser) {
        // Best-effort final cloud backup before clearing local workspace for the next user
        await pushLocalToCloud(firebaseUser.uid).catch(() => {});
      }
      await signOutFromFirebase();
      await resetLocalUserWorkspace();
      try {
        localStorage.removeItem(LOCAL_OWNER_KEY);
        localStorage.removeItem('hisaably_active_book_id');
      } catch {
        // ignore storage errors
      }
      await loadSession();
    } finally {
      setAuthLoading(false);
    }
  };

  const switchGoogleAccount = async () => {
    await signOutGoogle();
    await signInWithGoogle();
  };

  const deleteAccountAndData = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      if (firebaseUser) {
        await deleteCloudSnapshot(firebaseUser.uid).catch(() => {});
        await signOutFromFirebase().catch(() => {});
      }
      await resetLocalUserWorkspace();
      try {
        localStorage.removeItem(LOCAL_OWNER_KEY);
        localStorage.removeItem('hisaably_active_book_id');
        localStorage.removeItem('hisaably_custom_categories_v1');
        localStorage.removeItem('hisaably_custom_wallet_types_v1');
        localStorage.removeItem('hisaably_wallet_counterparty_rules_v1');
        localStorage.removeItem('hisaably_recycle_bin_v1');
      } catch {
        // ignore storage errors
      }
      await loadSession();
    } finally {
      setAuthLoading(false);
    }
  };

  const updatePreferences = async (patch: Partial<Business>) => {
    if (!activeBusiness) return;
    await db.businesses.update(activeBusiness.id, patch);
    await loadSession();
  };

  const updateUserProfile = async (profile: {
    name: string;
    phone?: string;
    businessName?: string;
  }) => {
    const cleanName = profile.name.trim();
    if (cleanName) {
      await db.users.update('usr_personal_1', { name: cleanName });
      if (firebaseUser) {
        await updateFirebaseDisplayName(cleanName).catch(() => {});
      }
    }
    if (activeBusiness) {
      await db.businesses.update(activeBusiness.id, {
        ...(profile.businessName !== undefined ? { name: profile.businessName.trim() || activeBusiness.name } : {}),
        ...(profile.phone !== undefined ? { phone: profile.phone.trim() } : {}),
      });
    }
    await loadSession();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        isFirebaseReady: isFirebaseConfigured,
        authLoading,
        authError,
        activeBusiness,
        loading,
        signInWithGoogle,
        signOutGoogle,
        switchGoogleAccount,
        deleteAccountAndData,
        updatePreferences,
        updateUserProfile,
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
