/**
 * Jano Health authentication adapters.
 * Production credentials and sessions are managed by Jano against PostgreSQL.
 * Synthetic identities remain isolated to local development only.
 */
import { User, RoleType, Facility } from '../../domain/types';
import { CANONICAL_DEMO_USERS } from '../../config/demoUsers';

export interface AuthCredentials {
  email: string;
  password?: string;
  pin?: string;
}
export interface AuthSession {
  user: User;
  token: string | null; // CSRF token only; the authentication cookie is HttpOnly.
  csrfToken?: string | null;
  provider: 'local_development' | 'jano_postgres';
  expiresAt?: string;
  facility?: Facility;
  facilities?: Facility[];
  roles?: RoleType[];
  tenantId?: string;
}
export type AuthStateCallback = (session: AuthSession | null) => void;

export interface IAuthAdapter {
  readonly providerName: 'local_development' | 'jano_postgres';
  isConfigured(): boolean;
  signIn(credentials: AuthCredentials): Promise<AuthSession>;
  signOut(): Promise<void>;
  getCurrentSession(): AuthSession | null;
  getAuthToken(): Promise<string | null>;
  onAuthStateChanged(callback: AuthStateCallback): () => void;
}

/** Synthetic demo adapter. It never restores a browser-stored demo identity. */
export class LocalDevelopmentAuthAdapter implements IAuthAdapter {
  public readonly providerName = 'local_development' as const;
  public readonly isDevelopmentOnly = true;
  private currentSession: AuthSession | null = null;
  private listeners = new Set<AuthStateCallback>();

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

interface JanoSessionResponse {
  user: User;
  facility: Facility;
  facilities: Facility[];
  roles: RoleType[];
  tenantId: string;
  csrfToken: string;
  expiresAt: string;
}

async function readJson(response: Response): Promise<any> {
  return response.json().catch(() => ({}));
}

function explainAuthError(code: string, message: string): Error {
  if (code === 'INVALID_CREDENTIALS') return new Error('Email or password is incorrect.');
  if (code === 'AUTH_RATE_LIMITED') return new Error(message || 'Too many sign-in attempts. Try again later.');
  if (code === 'ACCOUNT_INACTIVE' || code === 'ACCOUNT_SUSPENDED' || code === 'ACCOUNT_REVOKED') {
    return new Error('This Jano account is not active. Contact an authorized Jano administrator.');
  }
  if (code === 'TENANT_MEMBERSHIP_MISSING' || code === 'UNAUTHORIZED_PRINCIPAL') {
    return new Error('Your account is not yet assigned to an active Jano tenant.');
  }
  if (code === 'ROLE_ASSIGNMENT_REQUIRED') {
    return new Error('Your Jano account does not have a valid active role assignment.');
  }
  if (code === 'FACILITY_MEMBERSHIP_REQUIRED' || code === 'FACILITY_PROFILE_INCOMPLETE') {
    return new Error('Your Jano account does not have a complete active facility assignment.');
  }
  if (code === 'AUTH_SERVICE_UNAVAILABLE' || code === 'DATABASE_NOT_CONFIGURED') {
    return new Error('Jano authentication is temporarily unavailable. Contact the deployment administrator.');
  }
  return new Error(message || 'Jano could not verify the account. Access remains blocked.');
}

/** Server-managed email/password auth. Session credentials never enter localStorage. */
export class PostgresAuthAdapter implements IAuthAdapter {
  public readonly providerName = 'jano_postgres' as const;
  private currentSession: AuthSession | null = null;
  private listeners = new Set<AuthStateCallback>();
  private observerVersion = 0;
  private restorePromise: Promise<void> | null = null;

  public isConfigured(): boolean { return true; }

  private async readSession(): Promise<AuthSession> {
    const response = await fetch('/api/auth/session', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      credentials: 'same-origin',
      cache: 'no-store',
    });
    const body = await readJson(response);
    if (!response.ok) {
      throw explainAuthError(String(body?.error || ''), String(body?.message || ''));
    }
    const profile = body as JanoSessionResponse;
    if (
      !profile?.user?.id || !profile.user.facilityId ||
      !profile.facility?.id || !Array.isArray(profile.facilities) ||
      profile.facilities.length === 0 || !Array.isArray(profile.roles) ||
      profile.roles.length === 0 || !profile.csrfToken
    ) {
      throw new Error('Jano returned an incomplete session profile. Access remains blocked.');
    }
    return {
      user: profile.user,
      facility: profile.facility,
      facilities: profile.facilities,
      roles: profile.roles,
      tenantId: profile.tenantId,
      csrfToken: profile.csrfToken,
      token: profile.csrfToken,
      provider: 'jano_postgres',
      expiresAt: profile.expiresAt,
    };
  }

  public async signIn(credentials: AuthCredentials): Promise<AuthSession> {
    this.observerVersion++;
    const email = credentials.email.trim().toLowerCase();
    const password = credentials.password || '';
    if (!email || !password) throw new Error('Enter your work email and password.');

    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      credentials: 'same-origin',
      cache: 'no-store',
      body: JSON.stringify({ email, password }),
    });
    const body = await readJson(response);
    if (!response.ok) {
      throw explainAuthError(String(body?.error || ''), String(body?.message || ''));
    }

    try {
      const session = await this.readSession();
      this.currentSession = session;
      this.notify();
      return session;
    } catch (error) {
      const csrfToken = String(body?.csrfToken || '');
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: csrfToken ? { 'X-Jano-CSRF': csrfToken } : {},
        credentials: 'same-origin',
      }).catch(() => undefined);
      this.currentSession = null;
      this.notify();
      throw error;
    }
  }

  public async signOut(): Promise<void> {
    this.observerVersion++;
    const csrfToken = this.currentSession?.csrfToken || this.currentSession?.token || '';
    this.currentSession = null;
    this.notify();
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: csrfToken ? { 'X-Jano-CSRF': csrfToken } : {},
      credentials: 'same-origin',
      cache: 'no-store',
    }).catch(() => undefined);
  }

  public getCurrentSession(): AuthSession | null { return this.currentSession; }
  public async getAuthToken(): Promise<string | null> {
    return this.currentSession?.csrfToken || this.currentSession?.token || null;
  }

  public onAuthStateChanged(callback: AuthStateCallback): () => void {
    this.listeners.add(callback);
    callback(this.currentSession);

    if (!this.restorePromise) {
      const restoreVersion = this.observerVersion;
      this.restorePromise = this.readSession()
        .then((session) => {
          if (restoreVersion !== this.observerVersion) return;
          this.currentSession = session;
          this.notify();
        })
        .catch(() => {
          if (restoreVersion !== this.observerVersion) return;
          this.currentSession = null;
          this.notify();
        })
        .finally(() => { this.restorePromise = null; });
    }

    return () => {
      this.listeners.delete(callback);
      if (this.listeners.size === 0) this.observerVersion++;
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

/** Production builds can never fall back to synthetic demo authentication. */
let activeAdapter: IAuthAdapter | null = null;

export function getAuthAdapter(): IAuthAdapter {
  if (!activeAdapter) {
    const viteProd = typeof import.meta !== 'undefined' && import.meta.env?.PROD === true;
    const nodeMode = typeof process !== 'undefined' ? process.env?.NODE_ENV : undefined;
    const configuredMode = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_AUTH_MODE)
      || (typeof process !== 'undefined' && process.env?.VITE_AUTH_MODE);
    const isProduction = viteProd || nodeMode === 'production' || configuredMode === 'production';
    activeAdapter = isProduction ? new PostgresAuthAdapter() : new LocalDevelopmentAuthAdapter();
  }
  return activeAdapter;
}

export function resetAuthAdapterForTesting(adapter: IAuthAdapter | null = null): void {
  activeAdapter = adapter;
}
