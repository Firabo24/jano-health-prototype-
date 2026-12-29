import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  authenticateRequest,
  requireClinicalAIAuth,
  resolvePrimaryAuthorizedRole,
  DEVELOPMENT_PRINCIPALS,
} from '../server/authMiddleware';

function mockResponse() {
  return {
    statusCode: 200,
    body: null as any,
    status(code: number) { this.statusCode = code; return this; },
    json(body: any) { this.body = body; return this; },
  };
}

async function run(): Promise<void> {
  let passed = 0;
  const test = async (name: string, assertion: () => void | Promise<void>) => {
    await assertion();
    passed++;
    console.log(`PASS: ${name}`);
  };

  const oldNodeEnv = process.env.NODE_ENV;
  const oldAllowDev = process.env.JANO_ALLOW_DEVELOPMENT_AUTH;
  const oldMode = process.env.VITE_AUTH_MODE;

  process.env.NODE_ENV = 'production';
  process.env.VITE_AUTH_MODE = 'production';
  delete process.env.JANO_ALLOW_DEVELOPMENT_AUTH;

  await test('production rejects missing Jano session cookie', async () => {
    const req: any = { method: 'GET', path: '/api/protected', headers: {}, query: {}, body: {}, socket: {} };
    const res = mockResponse();
    let nextCalled = false;
    await authenticateRequest(req, res as any, () => { nextCalled = true; });
    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 401);
    assert.equal(res.body.error, 'UNAUTHENTICATED');
  });

  await test('production ignores spoofed identity and role headers', async () => {
    const req: any = {
      method: 'GET', path: '/api/protected',
      headers: { 'x-user-id': 'usr-fake-admin', 'x-role': 'system_administrator' },
      query: {}, body: {}, socket: {},
    };
    const res = mockResponse();
    let nextCalled = false;
    await authenticateRequest(req, res as any, () => { nextCalled = true; });
    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 401);
  });

  await test('production rejects development bearer tokens', async () => {
    const req: any = {
      method: 'GET', path: '/api/protected',
      headers: { authorization: 'Bearer dev-offline-token-usr-sysadmin-amanuel' },
      query: {}, body: {}, socket: {},
    };
    const res = mockResponse();
    let nextCalled = false;
    await authenticateRequest(req, res as any, () => { nextCalled = true; });
    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 401);
  });

  process.env.NODE_ENV = 'test';
  process.env.JANO_ALLOW_DEVELOPMENT_AUTH = 'true';
  delete process.env.VITE_AUTH_MODE;

  await test('local synthetic development token remains available only in explicit development mode', async () => {
    const req: any = {
      method: 'GET', path: '/api/protected',
      headers: { authorization: 'Bearer dev-offline-token-usr-physician-sarah' },
      query: {}, body: {}, socket: {},
    };
    const res = mockResponse();
    let nextCalled = false;
    await authenticateRequest(req, res as any, () => { nextCalled = true; });
    assert.equal(nextCalled, true);
    assert.equal(req.authenticatedPrincipal.userId, 'usr-physician-sarah');
    assert.equal(req.authenticatedPrincipal.provider, 'local_development');
  });

  await test('unknown development token is rejected', async () => {
    const req: any = {
      method: 'GET', path: '/api/protected',
      headers: { authorization: 'Bearer dev-offline-token-unknown-user' },
      query: {}, body: {}, socket: {},
    };
    const res = mockResponse();
    let nextCalled = false;
    await authenticateRequest(req, res as any, () => { nextCalled = true; });
    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 401);
  });

  await test('multi-role Jano accounts require an explicit primary role', () => {
    assert.equal(resolvePrimaryAuthorizedRole(['physician', 'nurse']), null);
    assert.equal(resolvePrimaryAuthorizedRole(['physician', 'nurse'], 'nurse')?.primaryRole, 'nurse');
    assert.equal(resolvePrimaryAuthorizedRole(['physician'], 'system_administrator'), null);
  });

  await test('clinical AI authorization denies anonymous and non-clinical principals', () => {
    const anonymousRes = mockResponse();
    let anonymousNext = false;
    requireClinicalAIAuth({ body: {}, headers: {} } as any, anonymousRes as any, () => { anonymousNext = true; });
    assert.equal(anonymousNext, false);
    assert.equal(anonymousRes.statusCode, 401);

    const receptionRes = mockResponse();
    let receptionNext = false;
    requireClinicalAIAuth({
      authenticatedPrincipal: {
        userId: 'usr-test-reception', provider: 'local_development', roles: ['receptionist'],
        facilityIds: ['fac-shambu-demo-hc'], accountStatus: 'active',
      },
      body: {}, headers: {},
    } as any, receptionRes as any, () => { receptionNext = true; });
    assert.equal(receptionNext, false);
    assert.equal(receptionRes.statusCode, 403);
  });

  await test('authorized clinical roles may request decision support', () => {
    const req: any = {
      authenticatedPrincipal: {
        userId: 'usr-test-physician', provider: 'local_development', roles: ['physician'],
        facilityIds: ['fac-shambu-demo-hc'], accountStatus: 'active',
      },
      body: {}, headers: {},
    };
    const res = mockResponse();
    let nextCalled = false;
    requireClinicalAIAuth(req, res as any, () => { nextCalled = true; });
    assert.equal(nextCalled, true);
  });

  await test('clinical AI route remains protected by Jano auth and clinical authorization', async () => {
    const serverCode = await readFile('./server-entry.ts', 'utf8');
    assert.ok(serverCode.includes("app.post('/api/ai/clinical-assist', authenticateRequest, requireClinicalAIAuth"));
    assert.ok(serverCode.includes('ALLOWED_AI_TASK_TYPES'));
  });

  await test('all canonical development identities are explicitly marked as development principals', () => {
    for (const principal of Object.values(DEVELOPMENT_PRINCIPALS)) {
      assert.equal(principal.provider, 'local_development');
    }
  });

  if (oldNodeEnv === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = oldNodeEnv;
  if (oldAllowDev === undefined) delete process.env.JANO_ALLOW_DEVELOPMENT_AUTH; else process.env.JANO_ALLOW_DEVELOPMENT_AUTH = oldAllowDev;
  if (oldMode === undefined) delete process.env.VITE_AUTH_MODE; else process.env.VITE_AUTH_MODE = oldMode;

  console.log(`ALL ${passed} JANO AUTHENTICATION AND CLINICAL AI SECURITY TESTS PASSED`);
}

run().catch((error) => {
  console.error('Jano auth security tests failed:', error);
  process.exit(1);
});
