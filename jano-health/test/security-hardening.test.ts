import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { hashPassword, verifyPassword } from '../server/passwordSecurity';
import {
  LocalDevelopmentAuthAdapter,
  PostgresAuthAdapter,
  getAuthAdapter,
  resetAuthAdapterForTesting,
} from '../src/services/security/authAdapter';
import { resolvePrimaryAuthorizedRole, authenticateRequest } from '../server/authMiddleware';
import { generateAIRequestId, isValidIdentifier } from '../src/domain/identifiers';

async function run(): Promise<void> {
  let assertions = 0;
  const check = (condition: unknown, message: string) => {
    assert.ok(condition, message);
    assertions++;
    console.log(`PASS: ${message}`);
  };

  const password = 'Jano-Security-Test-Password-2026!';
  const encoded = await hashPassword(password);
  check(encoded.startsWith('scrypt$'), 'new passwords use the scrypt password-hash format');
  check(await verifyPassword(password, encoded), 'correct password verifies');
  check(!(await verifyPassword('wrong password', encoded)), 'incorrect password is rejected');

  await assert.rejects(() => hashPassword('tiny'), /PASSWORD_POLICY/);
  assertions++;

  check(resolvePrimaryAuthorizedRole([]) === null, 'empty role assignments fail closed');
  check(resolvePrimaryAuthorizedRole(['physician'])?.primaryRole === 'physician', 'single recognized role resolves');
  check(resolvePrimaryAuthorizedRole(['physician', 'nurse']) === null, 'multiple roles require explicit primary role');
  check(resolvePrimaryAuthorizedRole(['physician', 'nurse'], 'nurse')?.primaryRole === 'nurse', 'primary role must belong to membership');

  resetAuthAdapterForTesting(null);
  process.env.NODE_ENV = 'production';
  const productionAdapter = getAuthAdapter();
  check(productionAdapter instanceof PostgresAuthAdapter, 'production authentication selects the Jano PostgreSQL adapter');
  check(!(productionAdapter instanceof LocalDevelopmentAuthAdapter), 'production can never fall back to synthetic demo authentication');
  check(await productionAdapter.getAuthToken() === null, 'an unauthenticated browser has no CSRF session token');
  await productionAdapter.signOut(); // Clears only the Jano session cookie; no external identity provider.

  const req: any = {
    method: 'GET', path: '/api/protected',
    headers: { 'x-user-id': 'usr-spoofed-admin', 'x-role': 'system_administrator' },
    query: {}, body: {}, socket: {},
  };
  const res: any = {
    statusCode: 200,
    status(code: number) { this.statusCode = code; return this; },
    json(body: any) { this.body = body; return this; },
  };
  let nextCalled = false;
  await authenticateRequest(req, res, () => { nextCalled = true; });
  check(!nextCalled && res.statusCode === 401, 'client identity headers never create an authenticated session');
  check(res.body.error === 'UNAUTHENTICATED', 'missing Jano session fails closed');

  const adapterSource = await readFile('./src/services/security/authAdapter.ts', 'utf8');
  const middlewareSource = await readFile('./server/authMiddleware.ts', 'utf8');
  const provisioningSource = await readFile('./server/directoryProvisioning.ts', 'utf8');
  check(!/from ['"]firebase(?:\/|['"])/i.test(adapterSource), 'browser auth has no Firebase SDK dependency');
  check(!/firebase-admin|verifyIdToken|firebaseConfig/i.test(middlewareSource), 'server auth verifies Jano database sessions, not Firebase tokens');
  check(!/firebase-admin|firebase\/firestore|firebaseAuthValidator/i.test(provisioningSource), 'directory provisioning has no Firebase Admin dependency');

  const aiRequestId = generateAIRequestId();
  check(isValidIdentifier(aiRequestId) && aiRequestId.startsWith('air_'), 'AI request identifiers remain collision-resistant and valid');
  console.log(`ALL ${assertions} JANO SECURITY ASSERTIONS PASSED`);
}

run().catch((error) => {
  console.error('Jano security tests failed:', error);
  process.exit(1);
});
