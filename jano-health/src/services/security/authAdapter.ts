/**
 * Jano Health - Authentication adapter boundary.
 * Development uses synthetic identities only. Production uses Firebase Authentication
 * for identity and the Jano API for server-authoritative tenant/role/facility resolution.
 */
import { User, RoleType, Facility } from '../../domain/types';
import { CANONICAL_DEMO_USERS } from '../../config/demoUsers';
import { resolveJanoFirebaseWebConfig } from './firebaseConfig';
import { getApps, initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  onIdTokenChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import type { Auth, User as FirebaseIdentity } from 'firebase/auth';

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
  facility?: Facility;
  facilities?: Facility[];
  roles?: RoleType[];
  tenantId?: string;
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

/** Synthetic demo-only adapter. It never restores a browser-stored demo identity. */
export class LocalDevelopmentAuthAdapter implements IAuthAdapter {
  public readonly providerName = 'local_development' as const;
  public readonly isDevelopmentOnly = true;
  private currentSession: AuthSession | null = null;
  private listeners = new Set<AuthStateCallback>();

  constructor() {
    this.currentSession = null;
  }

  public isConfigured(): boolean { return true; }

  public async signIn(credentials: AuthCredentials): Promise<AuthSession> {
    const normalizedEmail = credentials.email.trim().toLowerCase();
    const matched = CANONICAL_DEMO_USERS.find(
      (user) => user.email.toLowerCase() === normalizedEmail
        && user.isDevelopmentOnly && user.enabled !== false && user.isActive !== false
    );
    const passwordMatches = Boolean(credentials.password && matched?.developmentCredentialHint === credentials.password);
    const pinMatches = Boolean(credentials.pin && matched?.developmentPin === credentials.pin);
    if (!matched || (!passwordMatches && !pinMatches)) throw new Error('Invalid development demo credentials.');

    this.currentSession = {
      user: matched,
      token: `dev-offline-token-${matched.id}`,
      provider: 'local_development',
    };
    this.notify();
    return this.currentSession;
  }

  public async signOut(): Promise<void> {
    this.currentSession = null;
    this.notify();
  }

  public getCurrentSession(): AuthSession | null { return this.currentSession; }
  public async getAuthToken(): Promise<string | null> { return this.currentSession?.token || null; }

  public onAuthStateChanged(callback: AuthStateCallback): () => void {
    this.listeners.add(callback);
    callback(this.currentSession);
    return () => this.listeners.delete(callback);
  }

  private notify(): void {
    this.listeners.forEach((listener) => {
      try { listener(this.currentSession); } catch (error) {
        console.error('[Jano Auth] Auth-state listener failed:', error);
      }
    });
  }
}

interface FirebaseSessionResponse {
  user: User;
  facility: Facility;
  facilities: Facility[];
  roles: RoleType[];
  tenantId: string;
}

const FIREBASE_APP_NAME = 'jano-health-production-auth';

/**
 * Firebase verifies credentials. Jano separately verifies the Firebase ID token
 * and resolves an active authorization-directory profile before granting a session.
 */
export class FirebaseAuthAdapter implements IAuthAdapter {
  public readonly providerName = 'firebase_auth' as const;
  private currentSession: AuthSession | null = null;
  private currentFirebaseUser: FirebaseIdentity | null = null;
  private listeners = new Set<AuthStateCallback>();
  private authInstance: Auth | null = null;
  private persistenceReady: Promise<void> | null = null;
  private observerVersion = 0;

  private getFirebaseConfig() {
    // Vite provides import.meta.env in browser builds; Node-based tests use the
    // approved default Firebase project unless an explicit test override is passed.
    const environment = (import.meta as ImportMeta & { env?: ImportMetaEnv }).env || {};
    return resolveJanoFirebaseWebConfig(environment);
  }

  public isConfigured(): boolean {
    const config = this.getFirebaseConfig();
    return Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);
  }

  private getAuthInstance(): Auth {
    if (this.authInstance) return this.authInstance;
    if (!this.isConfigured()) {
      throw new Error('PRODUCTION_AUTH_NOT_CONFIGURED: production authentication will fail closed because Firebase web configuration is missing. Contact the Jano deployment administrator.');
    }
    const config = this.getFirebaseConfig();
    const existingApp = getApps().find((app) => app.name === FIREBASE_APP_NAME);
    if (existingApp && existingApp.options.projectId !== config.projectId) {
      throw new Error('FIREBASE_PROJECT_MISMATCH: existing Firebase app does not match the configured Jano project.');
    }
    const app = existingApp || initializeApp(config, FIREBASE_APP_NAME);
    this.authInstance = getAuth(app);
    this.persistenceReady = setPersistence(this.authInstance, browserLocalPersistence);
    return this.authInstance;
  }

  private async readyAuth(): Promise<Auth> {
    const auth = this.getAuthInstance();
    if (this.persistenceReady) await this.persistenceReady;
    return auth;
  }

  private toSafeError(error: any): Error {
    const code = String(error?.code || '');
    const serverCode = String(error?.serverCode || '');
    if (['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found'].includes(code)) {
      return new Error('Email or password is incorrect.');
    }
    if (code === 'auth/too-many-requests') return new Error('Sign-in is temporarily rate limited. Please try again later.');
    if (code === 'auth/network-request-failed') return new Error('Authentication service could not be reached. Check the connection and try again.');
    if (serverCode === 'UNAUTHORIZED_PRINCIPAL' || serverCode === 'TENANT_MEMBERSHIP_MISSING') {
      return new Error('Your Firebase identity is valid, but no active Jano staff account is provisioned for it.');
    }
    if (serverCode === 'ROLE_ASSIGNMENT_REQUIRED') {
      return new Error('Your Jano account does not have a valid active role assignment. Ask an authorized Jano administrator to review it.');
    }
    if (serverCode === 'FACILITY_MEMBERSHIP_REQUIRED' || serverCode === 'FACILITY_PROFILE_INCOMPLETE') {
      return new Error('Your Jano account does not have a complete active facility assignment. Ask an authorized Jano administrator to review it.');
    }
    if (serverCode === 'TENANT_IDENTITY_MISSING') {
      return new Error('Your Jano account belongs to more than one tenant. A tenant context must be configured before sign-in.');
    }
    if (error instanceof Error && (
      error.message.startsWith('PRODUCTION_AUTH_NOT_CONFIGURED') ||
      error.message.startsWith('Email or password is incorrect.') ||
      error.message.startsWith('Sign-in is temporarily rate limited.') ||
      error.message.startsWith('Authentication service could not be reached.') ||
      error.message.startsWith('Your Firebase identity is valid') ||
      error.message.startsWith('Your Jano account does not have') ||
      error.message.startsWith('Your Jano account belongs to') ||
      error.message.startsWith('Jano returned an incomplete authorization profile')
    )) return error;
    return new Error('Jano production authentication failed; access remains blocked. Verify Firebase configuration and Jano staff provisioning with an administrator.');
  }

  private async resolveAuthorizedSession(firebaseUser: FirebaseIdentity): Promise<AuthSession> {
    const token = await firebaseUser.getIdToken();
    const response = await fetch('/api/auth/session', {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      cache: 'no-store',
      credentials: 'same-origin',
    });
    const body = await response.json().catch(() => ({} as any));
    if (!response.ok) {
      const error = new Error(String(body?.message || 'Jano authorization could not be verified.'));
      (error as any).serverCode = String(body?.error || '');
      throw this.toSafeError(error);
    }

    const profile = body as FirebaseSessionResponse;
    if (
      !profile?.user?.id || !profile?.user?.facilityId || !profile?.facility?.id ||
      !Array.isArray(profile.facilities) || profile.facilities.length === 0 ||
      !Array.isArray(profile.roles) || profile.roles.length === 0
    ) {
      throw new Error('Jano returned an incomplete authorization profile. Access remains blocked.');
    }

    const tokenResult = await firebaseUser.getIdTokenResult();
    return {
      user: profile.user,
      facility: profile.facility,
      facilities: profile.facilities,
      roles: profile.roles,
      tenantId: profile.tenantId,
      token,
      provider: 'firebase_auth',
      expiresAt: tokenResult.expirationTime,
    };
  }

  public async signIn(credentials: AuthCredentials): Promise<AuthSession> {
    const email = credentials.email.trim().toLowerCase();
    const password = credentials.password || '';
    if (!email || !password) throw new Error('Enter your work email and password.');
    let auth: Auth | null = null;
    try {
      // Firebase initialization is part of the guarded production sign-in path too.
      auth = await this.readyAuth();
      const credential = await signInWithEmailAndPassword(auth, email, password);
      this.currentFirebaseUser = credential.user;
      const session = await this.resolveAuthorizedSession(credential.user);
      this.currentSession = session;
      this.notify();
      return session;
    } catch (error: any) {
      this.currentSession = null;
      this.currentFirebaseUser = null;
      if (auth) await firebaseSignOut(auth).catch(() => undefined);
      this.notify();
      throw this.toSafeError(error);
    }
  }

  public async signOut(): Promise<void> {
    this.observerVersion++;
    const auth = this.authInstance;
    this.currentSession = null;
    this.currentFirebaseUser = null;
    this.notify();
    if (auth) await firebaseSignOut(auth);
  }

  public getCurrentSession(): AuthSession | null { return this.currentSession; }

  public async getAuthToken(): Promise<string | null> {
    const user = this.authInstance?.currentUser || this.currentFirebaseUser;
    if (!user) return null;
    try { return await user.getIdToken(); } catch { return null; }
  }

  public onAuthStateChanged(callback: AuthStateCallback): () => void {
    this.listeners.add(callback);
    callback(this.currentSession);

    let closed = false;
    let unsubscribe: (() => void) | null = null;
    void this.readyAuth().then((auth) => {
      if (closed) return;
      unsubscribe = onIdTokenChanged(auth, async (firebaseUser) => {
        const version = ++this.observerVersion;
        if (!firebaseUser) {
          this.currentFirebaseUser = null;
          this.currentSession = null;
          this.notify();
          return;
        }
        this.currentFirebaseUser = firebaseUser;
        try {
          const session = await this.resolveAuthorizedSession(firebaseUser);
          if (closed || version !== this.observerVersion) return;
          this.currentSession = session;
          this.notify();
        } catch {
          if (closed || version !== this.observerVersion) return;
          this.currentSession = null;
          this.notify();
          await firebaseSignOut(auth).catch(() => undefined);
          console.warn('[Jano Auth] Stored Firebase identity did not pass Jano authorization.');
        }
      });
    }).catch((error) => {
      if (!closed) {
        this.currentSession = null;
        this.notify();
        console.error('[Jano Auth] Firebase initialization failed:', error);
      }
    });

    return () => {
      closed = true;
      this.listeners.delete(callback);
      unsubscribe?.();
    };
  }

  private notify(): void {
    this.listeners.forEach((listener) => {
      try { listener(this.currentSession); } catch (error) {
        console.error('[Jano Auth] Auth-state listener failed:', error);
      }
    });
  }
}

/** Provider selection is one-way: production bundles can never fall back to demo auth. */
let activeAdapter: IAuthAdapter | null = null;

export function getAuthAdapter(): IAuthAdapter {
  if (!activeAdapter) {
    const viteProd = typeof import.meta !== 'undefined' && import.meta.env?.PROD === true;
    const nodeMode = typeof process !== 'undefined' ? process.env?.NODE_ENV : undefined;
    const configuredMode = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_AUTH_MODE)
      || (typeof process !== 'undefined' && process.env?.VITE_AUTH_MODE);
    const isProduction = viteProd || nodeMode === 'production' || configuredMode === 'production';
    activeAdapter = isProduction ? new FirebaseAuthAdapter() : new LocalDevelopmentAuthAdapter();
  }
  return activeAdapter;
}

export function resetAuthAdapterForTesting(adapter: IAuthAdapter | null = null): void {
  activeAdapter = adapter;
}
