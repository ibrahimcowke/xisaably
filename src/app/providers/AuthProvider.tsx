import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import { db } from '../../services/database/db';
import { ensureSeeded } from '../../services/database/seed';
import { ensurePersonalSeeded } from '../../services/database/seedPersonal';
import {
  isFirebaseConfigured,
  signInWithGooglePopup,
  signOutFromFirebase,
  subscribeFirebaseAuth,
} from '../../services/firebase/firebase';
import type { Business, CurrencyCode, User } from '../../types/domain';

interface AuthContextValue {
  user: User | null;
  firebaseUser: FirebaseUser | null;
  isFirebaseReady: boolean;
  authError: string | null;
  activeBusiness: Business | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  signOutGoogle: () => Promise<void>;
  updatePreferences: (patch: Partial<Business>) => Promise<void>;
  refreshAuth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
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
          activeBusinessId: 'biz_baraka_1',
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

  const signInWithGoogle = async () => {
    setAuthError(null);
    try {
      await signInWithGooglePopup();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setAuthError(msg);
      throw err;
    }
  };

  const signOutGoogle = async () => {
    setAuthError(null);
    await signOutFromFirebase();
  };

  const updatePreferences = async (patch: Partial<Business>) => {
    if (!activeBusiness) return;
    await db.businesses.update(activeBusiness.id, patch);
    await loadSession();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        isFirebaseReady: isFirebaseConfigured,
        authError,
        activeBusiness,
        loading,
        signInWithGoogle,
        signOutGoogle,
        updatePreferences,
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
