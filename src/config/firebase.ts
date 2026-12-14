import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getFirestore, Firestore } from 'firebase/firestore';
import { getAuth, Auth } from 'firebase/auth';
import { getAnalytics, isSupported } from 'firebase/analytics';

export const FIREBASE_PROJECT_ID = 'orel-ev-30759';

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyBHctG83GjkrxsaAVsAOOQQI9BjuJS-0P8',
  authDomain: 'orel-ev-30759.firebaseapp.com',
  projectId: 'orel-ev-30759',
  storageBucket: 'orel-ev-30759.firebasestorage.app',
  messagingSenderId: '343235419280',
  appId: '1:343235419280:web:414d1ddc89a47c71c08c15',
  measurementId: 'G-YZ13FTYW2M',
};

let appInstance: FirebaseApp | null = null;
let dbInstance: Firestore | null = null;
let authInstance: Auth | null = null;
let analyticsInitialized = false;

export function getFirebaseApp(): FirebaseApp {
  if (!appInstance) {
    appInstance = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  }
  if (!analyticsInitialized && typeof window !== 'undefined') {
    analyticsInitialized = true;
    isSupported()
      .then((ok) => {
        if (ok && appInstance) {
          getAnalytics(appInstance);
        }
      })
      .catch(() => {
        // Ignore analytics initialization failures in restricted environments
      });
  }
  return appInstance;
}

export function getFirebaseFirestore(): Firestore {
  if (!dbInstance) {
    dbInstance = getFirestore(getFirebaseApp());
  }
  return dbInstance;
}

export function getFirebaseAuth(): Auth {
  if (!authInstance) {
    authInstance = getAuth(getFirebaseApp());
  }
  return authInstance;
}
