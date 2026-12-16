import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  type Auth,
  type User as FirebaseUser,
} from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyAgtCsFMq946byuK56SQnqvPLIHLgSWZMc',
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'sample-firebase-ai-app-212bc.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'sample-firebase-ai-app-212bc',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'sample-firebase-ai-app-212bc.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '682972069089',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:682972069089:web:6652532fa350bd24040ba0',
};

export const firebaseProjectId = firebaseConfig.projectId;

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let googleProvider: GoogleAuthProvider | null = null;

if (isFirebaseConfigured) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  googleProvider = new GoogleAuthProvider();
  googleProvider.setCustomParameters({ prompt: 'select_account' });
}

export async function getFirebaseIdToken(): Promise<string> {
  if (!auth?.currentUser) {
    throw new Error('Please sign in with Google first.');
  }
  return auth.currentUser.getIdToken();
}

export function formatFirebaseError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing.';
    case 'auth/cancelled-popup-request':
      return 'A Google sign-in window is already open. Please finish or close it.';
    case 'auth/popup-blocked':
      return 'Popup was blocked by the browser. Redirecting to Google...';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized in Firebase Console → Authentication → Settings → Authorized domains.';
    case 'auth/operation-not-allowed':
      return 'Google Sign-In is not enabled in Firebase Console → Authentication → Sign-in method.';
    case 'auth/network-request-failed':
      return 'Network error while connecting to Google. Check your internet connection.';
    case 'permission-denied':
      return 'Firestore permission denied. In Firebase Console → Firestore Database → Rules, allow authenticated users to read/write users/{uid}.';
    case 'not-found':
    case 'failed-precondition':
      return 'Firestore Database is not created yet. Open Firebase Console → Build → Firestore Database → Create database.';
    case 'unavailable':
      return 'Cloud Firestore is unreachable. Check your internet connection and verify Firestore is enabled in Firebase Console.';
    default: {
      const msg = err instanceof Error ? err.message : String(err || 'Firebase request failed.');
      if (Capacitor.isNativePlatform()) {
        const lower = msg.toLowerCase();
        if (lower.includes('cancel') || lower.includes('dismiss')) {
          return 'Google sign-in was cancelled.';
        }
        if (
          lower.includes('no credential') ||
          lower.includes('developer_error') ||
          lower.includes('10:') ||
          lower.includes('default firebaseapp') ||
          lower.includes('not initialized') ||
          lower.includes('client id')
        ) {
          return 'Android Google Sign-In needs google-services.json (with package com.ibrahimcowke.hisaably and your SHA-1) in android/app/google-services.json.';
        }
      }
      return msg;
    }
  }
}

export async function signInWithGooglePopup(): Promise<FirebaseUser | null> {
  if (!auth || !googleProvider) {
    throw new Error('Firebase is not configured.');
  }

  // Native Android / iOS: use native Google Sign-In (Android WebView blocks web OAuth)
  if (Capacitor.isNativePlatform()) {
    const nativeResult = await FirebaseAuthentication.signInWithGoogle();
    const idToken = nativeResult.credential?.idToken;
    if (!idToken) {
      throw new Error(
        'Native Google Sign-In did not return an ID token. Verify google-services.json and SHA-1 in Firebase Console.'
      );
    }
    const credential = GoogleAuthProvider.credential(idToken);
    const jsResult = await signInWithCredential(auth, credential);
    if (!jsResult.user.photoURL && nativeResult.user?.photoUrl) {
      await updateProfile(jsResult.user, { photoURL: nativeResult.user.photoUrl }).catch(() => {});
    }
    return jsResult.user;
  }

  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    throw err;
  }
}

export async function completeGoogleRedirect(): Promise<FirebaseUser | null> {
  if (!auth || Capacitor.isNativePlatform()) return null;
  const result = await getRedirectResult(auth);
  return result?.user ?? null;
}

export async function updateFirebaseDisplayName(displayName: string): Promise<void> {
  if (!auth?.currentUser) return;
  await updateProfile(auth.currentUser, { displayName: displayName.trim() });
}

export async function signOutFromFirebase(): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await FirebaseAuthentication.signOut().catch(() => {});
  }
  if (!auth) return;
  await signOut(auth);
}

export function subscribeFirebaseAuth(cb: (user: FirebaseUser | null) => void): () => void {
  if (!auth) {
    cb(null);
    return () => {};
  }
  return onAuthStateChanged(auth, cb);
}
