/**
 * Jano Health - Firebase Web App configuration.
 *
 * Firebase Web App options are public client configuration, not credentials.
 * The default project is the Firebase project selected for Jano's production
 * authentication. Vite environment variables may override it for a deliberately
 * separate staging environment.
 */
import type { FirebaseOptions } from 'firebase/app';

export const JANO_FIREBASE_PROJECT_ID = 'my-jano-mvp' as const;

const DEFAULT_JANO_FIREBASE_WEB_CONFIG: FirebaseOptions = {
  apiKey: 'AIzaSyDZ4EAKSvA0sIg0b4SGwX73pKxA6zZMy9o',
  authDomain: 'my-jano-mvp.firebaseapp.com',
  projectId: JANO_FIREBASE_PROJECT_ID,
  storageBucket: 'my-jano-mvp.firebasestorage.app',
  messagingSenderId: '520045908966',
  appId: '1:520045908966:web:aa2a8eccd7746aeb9ebc27',
  measurementId: 'G-2RVCS2DVVW',
};

export interface FirebaseWebEnvironment {
  VITE_FIREBASE_API_KEY?: string;
  VITE_FIREBASE_AUTH_DOMAIN?: string;
  VITE_FIREBASE_PROJECT_ID?: string;
  VITE_FIREBASE_STORAGE_BUCKET?: string;
  VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  VITE_FIREBASE_APP_ID?: string;
  VITE_FIREBASE_MEASUREMENT_ID?: string;
}

/**
 * Resolve the configured Firebase Web App. Explicit environment values take
 * precedence; otherwise the approved Jano Firebase project is used.
 */
export function resolveJanoFirebaseWebConfig(
  environment: FirebaseWebEnvironment = {}
): FirebaseOptions {
  return {
    apiKey: environment.VITE_FIREBASE_API_KEY?.trim() || DEFAULT_JANO_FIREBASE_WEB_CONFIG.apiKey,
    authDomain: environment.VITE_FIREBASE_AUTH_DOMAIN?.trim() || DEFAULT_JANO_FIREBASE_WEB_CONFIG.authDomain,
    projectId: environment.VITE_FIREBASE_PROJECT_ID?.trim() || DEFAULT_JANO_FIREBASE_WEB_CONFIG.projectId,
    storageBucket: environment.VITE_FIREBASE_STORAGE_BUCKET?.trim() || DEFAULT_JANO_FIREBASE_WEB_CONFIG.storageBucket,
    messagingSenderId: environment.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || DEFAULT_JANO_FIREBASE_WEB_CONFIG.messagingSenderId,
    appId: environment.VITE_FIREBASE_APP_ID?.trim() || DEFAULT_JANO_FIREBASE_WEB_CONFIG.appId,
    measurementId: environment.VITE_FIREBASE_MEASUREMENT_ID?.trim() || DEFAULT_JANO_FIREBASE_WEB_CONFIG.measurementId,
  };
}
