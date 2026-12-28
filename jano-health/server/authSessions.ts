import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';
import { getDatabasePool } from './database';
import { hashPassword, verifyPassword } from './passwordSecurity';

const SESSION_TTL_SECONDS = 12 * 60 * 60;
const LOGIN_FAILURE_WINDOW_MINUTES = 15;
const LOGIN_FAILURE_LIMIT = 8;
const LOGIN_LOCK_MINUTES = 15;

export interface PasswordIdentity {
  userId: string;
  email: string;
  displayName: string;
  accountStatus: 'active' | 'suspended' | 'revoked';
  revocationVersion: number;
  metadata: Record<string, unknown>;
}

export interface ActiveDatabaseSession {
  sessionTokenHash: string;
  csrfTokenHash: string;
  csrfToken?: string;
  userId: string;
  email: string;
  displayName: string;
  accountStatus: 'active' | 'suspended' | 'revoked';
  revocationVersion: number;
  expiresAt: string;
  metadata: Record<string, unknown>;
}

function sha256(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

function normalizeEmail(email: string): string {
  return String(email || '').trim().toLowerCase();
}

function cookieName(): string {
  return process.env.NODE_ENV === 'production' ? '__Host-jano_session' : 'jano_session';
}

function readCookie(req: Request, name: string): string | null {
  const header = req.headers.cookie || '';
  for (const item of header.split(';')) {
    const separator = item.indexOf('=');
    if (separator < 0) continue;
    const key = item.slice(0, separator).trim();
    if (key !== name) continue;
    const value = item.slice(separator + 1).trim();
    try { return decodeURIComponent(value); } catch { return null; }
  }
  return null;
}

function setSessionCookie(res: Response, token: string): void {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  const cookie = `${cookieName()}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_TTL_SECONDS}${secure}`;
  res.setHeader('Set-Cookie', cookie);
}

export function clearSessionCookie(res: Response): void {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${cookieName()}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure}`);
}

function clientNetworkHash(req: Request): string {
  // Vercel appends the actual client address to X-Forwarded-For. Use the last
  // hop rather than the first, which may be a caller-supplied spoofed value.
  const forwarded = req.headers['x-forwarded-for'];
  const forwardedList = Array.isArray(forwarded)
    ? forwarded.join(',').split(',')
    : String(forwarded || '').split(',');
  const forwardedAddress = forwardedList.map((item) => item.trim()).filter(Boolean).at(-1);
  const address = req.headers['x-real-ip'] || forwardedAddress || req.socket.remoteAddress || 'unknown';
  return sha256(String(address).trim());
}

function deriveCsrfToken(sessionToken: string): string {
  // The random 256-bit session token is HttpOnly and never exposed to browser
  // JavaScript. Use it as a per-session key so all tabs can restore one stable
  // CSRF token without persisting the raw token in PostgreSQL or localStorage.
  return createHmac('sha256', sessionToken).update('jano-csrf-v1', 'utf8').digest('base64url');
}

function loginIdentityHash(email: string, networkHash: string): string {
  return sha256(`${email}\u0000${networkHash}`);
}

async function isLoginLocked(identityHash: string): Promise<boolean> {
  const result = await getDatabasePool().query<{ locked_until: Date | null }>(
    'SELECT locked_until FROM jano_login_attempts WHERE identity_hash = $1',
    [identityHash]
  );
  const lockedUntil = result.rows[0]?.locked_until;
  return Boolean(lockedUntil && new Date(lockedUntil).getTime() > Date.now());
}

async function recordLoginFailure(identityHash: string): Promise<void> {
  await getDatabasePool().query(
    `INSERT INTO jano_login_attempts (identity_hash, failures, window_started_at, updated_at)
     VALUES ($1, 1, NOW(), NOW())
     ON CONFLICT (identity_hash) DO UPDATE SET
       failures = CASE
         WHEN jano_login_attempts.window_started_at < NOW() - ($2::text || ' minutes')::interval THEN 1
         ELSE jano_login_attempts.failures + 1
       END,
       window_started_at = CASE
         WHEN jano_login_attempts.window_started_at < NOW() - ($2::text || ' minutes')::interval THEN NOW()
         ELSE jano_login_attempts.window_started_at
       END,
       locked_until = CASE
         WHEN (
           CASE
             WHEN jano_login_attempts.window_started_at < NOW() - ($2::text || ' minutes')::interval THEN 1
             ELSE jano_login_attempts.failures + 1
           END
         ) >= $3 THEN NOW() + ($4::text || ' minutes')::interval
         ELSE jano_login_attempts.locked_until
       END,
       updated_at = NOW()`,
    [identityHash, LOGIN_FAILURE_WINDOW_MINUTES, LOGIN_FAILURE_LIMIT, LOGIN_LOCK_MINUTES]
  );
}

async function clearLoginFailures(identityHash: string): Promise<void> {
  await getDatabasePool().query('DELETE FROM jano_login_attempts WHERE identity_hash = $1', [identityHash]);
}

export async function authenticatePassword(
  emailInput: string,
  password: string,
  req: Request
): Promise<PasswordIdentity> {
  const email = normalizeEmail(emailInput);
  const networkHash = clientNetworkHash(req);
  const identityHash = loginIdentityHash(email, networkHash);

  if (!email || email.length > 254 || !password || password.length > 128) {
    throw new Error('INVALID_CREDENTIALS: Email or password is incorrect.');
  }
  if (await isLoginLocked(identityHash)) {
    throw new Error('AUTH_RATE_LIMITED: Too many sign-in attempts. Try again after the temporary lock expires.');
  }

  const result = await getDatabasePool().query<{
    user_id: string;
    email: string;
    display_name: string;
    account_status: 'active' | 'suspended' | 'revoked';
    revocation_version: number;
    metadata: Record<string, unknown>;
    password_hash: string | null;
  }>(
    `SELECT u.user_id, u.email, u.display_name, u.account_status, u.revocation_version, u.metadata,
            c.password_hash
       FROM jano_users u
       LEFT JOIN jano_user_credentials c ON c.user_id = u.user_id
      WHERE u.email_normalized = $1
      LIMIT 1`,
    [email]
  );

  const row = result.rows[0];
  const passwordMatches = row?.password_hash
    ? await verifyPassword(password, row.password_hash)
    : (await hashPassword('Jano dummy verification password')).length > 0 && false;

  if (!row || !passwordMatches || row.account_status !== 'active') {
    await recordLoginFailure(identityHash);
    throw new Error('INVALID_CREDENTIALS: Email or password is incorrect.');
  }

  await clearLoginFailures(identityHash);
  return {
    userId: row.user_id,
    email: row.email,
    displayName: row.display_name,
    accountStatus: row.account_status,
    revocationVersion: row.revocation_version,
    metadata: row.metadata || {},
  };
}

export async function createSessionForUser(
  user: PasswordIdentity,
  req: Request,
  res: Response
): Promise<{ csrfToken: string; expiresAt: string }> {
  if (user.accountStatus !== 'active') {
    throw new Error('ACCOUNT_INACTIVE: This account is not active.');
  }

  const sessionToken = randomBytes(32).toString('base64url');
  const csrfToken = deriveCsrfToken(sessionToken);
  const sessionTokenHash = sha256(sessionToken);
  const csrfTokenHash = sha256(csrfToken);
  const userAgentHash = sha256(String(req.headers['user-agent'] || 'unknown'));
  const networkHash = clientNetworkHash(req);

  const result = await getDatabasePool().query<{ expires_at: Date }>(
    `INSERT INTO jano_sessions (
       session_token_hash, csrf_token_hash, user_id, user_revocation_version,
       expires_at, user_agent_hash, ip_hash
     )
     SELECT $1, $2, user_id, revocation_version,
            NOW() + ($3::text || ' seconds')::interval, $4, $5
       FROM jano_users
      WHERE user_id = $6 AND account_status = 'active'
     RETURNING expires_at`,
    [sessionTokenHash, csrfTokenHash, SESSION_TTL_SECONDS, userAgentHash, networkHash, user.userId]
  );
  const row = result.rows[0];
  if (!row) throw new Error('ACCOUNT_INACTIVE: This account is no longer active.');

  setSessionCookie(res, sessionToken);
  res.setHeader('Cache-Control', 'no-store, private');
  return { csrfToken, expiresAt: new Date(row.expires_at).toISOString() };
}

export async function getActiveDatabaseSession(req: Request): Promise<ActiveDatabaseSession | null> {
  const rawToken = readCookie(req, cookieName());
  if (!rawToken || rawToken.length > 256) return null;
  const sessionTokenHash = sha256(rawToken);

  const result = await getDatabasePool().query<{
    csrf_token_hash: string;
    user_id: string;
    email: string;
    display_name: string;
    account_status: 'active' | 'suspended' | 'revoked';
    revocation_version: number;
    user_revocation_version: number;
    expires_at: Date;
    metadata: Record<string, unknown>;
  }>(
    `SELECT s.csrf_token_hash, s.user_id, u.email, u.display_name,
            u.account_status, u.revocation_version, s.user_revocation_version,
            s.expires_at, u.metadata
       FROM jano_sessions s
       JOIN jano_users u ON u.user_id = s.user_id
      WHERE s.session_token_hash = $1
        AND s.revoked_at IS NULL
        AND s.expires_at > NOW()
      LIMIT 1`,
    [sessionTokenHash]
  );

  const row = result.rows[0];
  if (
    !row || row.account_status !== 'active' ||
    row.revocation_version !== row.user_revocation_version
  ) return null;

  if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') {
    const submittedCsrf = String(req.headers['x-jano-csrf'] || '');
    if (!submittedCsrf || submittedCsrf.length > 256) return null;
    const actualHash = Buffer.from(sha256(submittedCsrf), 'hex');
    const expectedHash = Buffer.from(row.csrf_token_hash, 'hex');
    if (actualHash.length !== expectedHash.length || !timingSafeEqual(actualHash, expectedHash)) {
      return null;
    }
  }

  const csrfToken = deriveCsrfToken(rawToken);
  const csrfTokenHash = sha256(csrfToken);
  const expectedHash = Buffer.from(row.csrf_token_hash, 'hex');
  const derivedHash = Buffer.from(csrfTokenHash, 'hex');
  if (expectedHash.length !== derivedHash.length || !timingSafeEqual(expectedHash, derivedHash)) {
    return null;
  }

  // Throttle last_seen writes to avoid turning every API request into a write.
  await getDatabasePool().query(
    `UPDATE jano_sessions
        SET last_seen_at = NOW()
      WHERE session_token_hash = $1
        AND last_seen_at < NOW() - INTERVAL '5 minutes'`,
    [sessionTokenHash]
  ).catch(() => undefined);

  return {
    sessionTokenHash,
    csrfTokenHash,
    csrfToken,
    userId: row.user_id,
    email: row.email,
    displayName: row.display_name,
    accountStatus: row.account_status,
    revocationVersion: row.revocation_version,
    expiresAt: new Date(row.expires_at).toISOString(),
    metadata: row.metadata || {},
  };
}

export async function revokeCurrentSession(req: Request, res: Response): Promise<void> {
  const rawToken = readCookie(req, cookieName());
  if (rawToken && rawToken.length <= 256) {
    await getDatabasePool().query(
      'UPDATE jano_sessions SET revoked_at = NOW() WHERE session_token_hash = $1 AND revoked_at IS NULL',
      [sha256(rawToken)]
    ).catch(() => undefined);
  }
  clearSessionCookie(res);
  res.setHeader('Cache-Control', 'no-store, private');
}
