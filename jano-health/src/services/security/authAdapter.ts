/**
 * Jano Health - Pluggable Authentication Adapter (Hardened v1.1)
 * 
 * Provides an enterprise authentication boundary separating UI components
 * from underlying identity providers (Local Offline Development vs. Firebase Auth).
 * 
 * Responsibilities:
 * 1. Keep UI components independent from the identity-provider implementation.
 * 2. Provide explicitly selected synthetic identities for local development only.
 * 3. Fail closed in production until a real provider session and token are available.
 */

import { User, RoleType } from '../../domain/types';
import { CANONICAL_DEMO_USERS, findDemoUser } from '../../config/demoUsers';

export interface AuthCredentials {
  email: string;
  password?: string;
  pin?: string;
}

export interface AuthSession {
  user: User;
  token: string | null;
  provider: 'local_development' | 'firebase_auth';
  expiresAt?: string;
}

export type AuthStateCallback = (session: AuthSession | null) => void;

export interface IAuthAdapter {
  readonly providerName: 'local_development' | 'firebase_auth';
  isConfigured(): boolean;
  signIn(credentials: AuthCredentials): Promise<AuthSession>;
  signOut(): Promise<void>;
  getCurrentSession(): AuthSession | null;
  getAuthToken(): Promise<string | null>;
  onAuthStateChanged(callback: AuthStateCallback): () => void;
}

/**
 * Synthetic demo-only adapter. Local storage retains a canonical demo identity ID,
 * never a real patient identity or a production credential.
 */
export class LocalDevelopmentAuthAdapter implements IAuthAdapter {
  public readonly providerName = 'local_development' as const;
  public readonly isDevelopmentOnly = true;
  private currentSession: AuthSession | null = null;
  private listeners = new Set<AuthStateCallback>();

  constructor() {
    this.restoreSession();
  }

  private restoreSession(): void {
    try {
      const savedUser = typeof localStorage !== 'undefined' ? localStorage.getItem('jano_ui_session_user') : null;
      if (savedUser) {
        const parsed = JSON.parse(savedUser);
        const user = findDemoUser(parsed.id);
        if (!user || !user.isDevelopmentOnly) {
          localStorage.removeItem('jano_ui_session_user');
          throw new Error('Stored demo identity is not recognized.');
        }
        this.currentSession = {
          user,
          token: `dev-offline-token-${user.id}`,
          provider: 'local_development',
        };
      } else {
        // No implicit/default identity: an explicit demo selection is required.
        this.currentSession = null;
      }
    } catch {
      this.currentSession = null;
    }
  }

  public isConfigured(): boolean {
    return true; // Available only when explicit development mode selects this adapter.
  }

  public async signIn(credentials: AuthCredentials): Promise<AuthSession> {
    const normalizedEmail = credentials.email.trim().toLowerCase();
    const matched = CANONICAL_DEMO_USERS.find(
      (user) => user.email.toLowerCase() === normalizedEmail && user.isDevelopmentOnly
    );
    const passwordMatches = Boolean(credentials.password && matched?.developmentCredentialHint === credentials.password);
    const pinMatches = Boolean(credentials.pin && matched?.developmentPin === credentials.pin);

    if (!matched || (!passwordMatches && !pinMatches)) {
      throw new Error('Invalid development demo credentials.');
    }

    this.currentSession = {
      user: matched,
      token: `dev-offline-token-${matched.id}`,
      provider: 'local_development',
    };

    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('jano_ui_session_user', JSON.stringify({ id: matched.id }));
    }
    this.notify();
    return this.currentSession;
  }

  public async signOut(): Promise<void> {
    this.currentSession = null;
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('jano_ui_session_user');
    }
    this.notify();
  }

  public getCurrentSession(): AuthSession | null {
    return this.currentSession;
  }

  public async getAuthToken(): Promise<string | null> {
    return this.currentSession?.token || null;
  }

  public onAuthStateChanged(callback: AuthStateCallback): () => void {
    this.listeners.add(callback);
    callback(this.currentSession);
    return () => this.listeners.delete(callback);
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn(this.currentSession));
  }
}

/**
 * Firebase Authentication adapter.
 * Strict fail-closed boundary in production: if unconfigured or unavailable,
 * fails closed without falling back to synthetic development identities.
 */
export class FirebaseAuthAdapter implements IAuthAdapter {
  public readonly providerName = 'firebase_auth' as const;
  private currentSession: AuthSession | null = null;
  private listeners = new Set<AuthStateCallback>();

  public isConfigured(): boolean {
    const hasClientConfig = typeof import.meta !== 'undefined' && Boolean(import.meta.env?.VITE_FIREBASE_CONFIG);
    const hasProcessConfig = typeof process !== 'undefined' && Boolean(process.env?.FIREBASE_CONFIG);
    return hasClientConfig || hasProcessConfig;
  }

  public async signIn(credentials: AuthCredentials): Promise<AuthSession> {
    if (!this.isConfigured()) {
      throw new Error('PRODUCTION_AUTH_FAIL_CLOSED: Firebase Authentication is unconfigured or unavailable in production. Privileged access denied.');
    }

    // In a fully provisioned Firebase environment, this delegates to signInWithEmailAndPassword(auth, ...)
    throw new Error('Firebase Auth service unavailable. Please check credentials or network.');
  }

  public async signOut(): Promise<void> {
    this.currentSession = null;
    this.notify();
  }

  public getCurrentSession(): AuthSession | null {
    return this.currentSession;
  }

  public async getAuthToken(): Promise<string | null> {
    return this.currentSession?.token || null;
  }

  public onAuthStateChanged(callback: AuthStateCallback): () => void {
    this.listeners.add(callback);
    callback(this.currentSession);
    return () => this.listeners.delete(callback);
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn(this.currentSession));
  }
}

/**
 * Auth Adapter Singleton resolver
 */
let activeAdapter: IAuthAdapter | null = null;

export function getAuthAdapter(): IAuthAdapter {
  if (!activeAdapter) {
    const viteDev = typeof import.meta !== 'undefined' && import.meta.env?.DEV === true;
    const viteProd = typeof import.meta !== 'undefined' && import.meta.env?.PROD === true;
    const nodeMode = typeof process !== 'undefined' ? process.env?.NODE_ENV : undefined;
    const defaultMode = viteDev || (!viteProd && nodeMode !== 'production') ? 'development' : 'production';
    const configuredMode = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_AUTH_MODE)
      || (typeof process !== 'undefined' && process.env?.VITE_AUTH_MODE);
    const authMode = configuredMode === 'development' || configuredMode === 'production'
      ? configuredMode
      : defaultMode;

    if (authMode === 'production') {
      // Production MUST fail closed: Never fall back to local development adapter!
      activeAdapter = new FirebaseAuthAdapter();
    } else {
      activeAdapter = new LocalDevelopmentAuthAdapter();
    }
  }
  return activeAdapter;
}

export function resetAuthAdapterForTesting(adapter: IAuthAdapter | null = null): void {
  activeAdapter = adapter;
}
