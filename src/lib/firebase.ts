import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import { Analytics, getAnalytics, isSupported } from 'firebase/analytics';
import {
  Auth,
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { Firestore, getFirestore } from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyB26mSzI4J8RP7Arv2KBNL7ezo2eetGXXw',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || 'karya-nirvahak.firebaseapp.com',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'karya-nirvahak',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || 'karya-nirvahak.firebasestorage.app',
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '568253442040',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '1:568253442040:web:3694315133ff9695ca180d',
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || 'G-FD7DJSGVDV',
};

let cachedApp: FirebaseApp | undefined;
let cachedDb: Firestore | undefined;
let cachedAuth: Auth | undefined;
let cachedAnalytics: Analytics | null | undefined;

/**
 * Returns the singleton Firebase App instance for Karya Nirvahak.
 */
export function getFirebaseApp(): FirebaseApp {
  if (!cachedApp) {
    cachedApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  }
  return cachedApp;
}

/**
 * Returns the Cloud Firestore database instance connected to project `karya-nirvahak`.
 */
export function getFirestoreDb(): Firestore {
  if (!cachedDb) {
    cachedDb = getFirestore(getFirebaseApp());
  }
  return cachedDb;
}

/**
 * Returns the Firebase Auth instance for project `karya-nirvahak`.
 */
export function getFirebaseAuth(): Auth {
  if (!cachedAuth) {
    cachedAuth = getAuth(getFirebaseApp());
  }
  return cachedAuth;
}

/**
 * Links or creates an email/password account inside Firebase Authentication (`karya-nirvahak`) and returns its UID.
 */
export async function syncFirebaseAuthAccount(
  email: string,
  password: string,
  displayName?: string
): Promise<string | null> {
  if (!email || !email.includes('@') || password.length < 6) return null;
  const auth = getFirebaseAuth();
  try {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    if (displayName && cred.user.displayName !== displayName) {
      await updateProfile(cred.user, { displayName }).catch(() => {});
    }
    return cred.user.uid;
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    if (
      code === 'auth/user-not-found' ||
      code === 'auth/invalid-credential' ||
      code === 'auth/invalid-login-credentials'
    ) {
      try {
        const created = await createUserWithEmailAndPassword(auth, email, password);
        if (displayName) {
          await updateProfile(created.user, { displayName }).catch(() => {});
        }
        return created.user.uid;
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * Initializes Firebase Analytics in browser environments when supported.
 */
export async function getFirebaseAnalytics(): Promise<Analytics | null> {
  if (typeof window === 'undefined') return null;
  if (cachedAnalytics !== undefined) return cachedAnalytics;
  try {
    const supported = await isSupported();
    if (!supported) {
      cachedAnalytics = null;
      return null;
    }
    cachedAnalytics = getAnalytics(getFirebaseApp());
    return cachedAnalytics;
  } catch {
    cachedAnalytics = null;
    return null;
  }
}

export const firebaseApp = getFirebaseApp();
export const firestoreDb = getFirestoreDb();
export const firebaseAuth = getFirebaseAuth();
