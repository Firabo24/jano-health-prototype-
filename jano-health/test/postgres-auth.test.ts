import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { getDatabasePool } from '../server/database';
import { DirectoryProvisioningService } from '../server/directoryProvisioning';
import { getAuthorizationDirectory } from '../server/authorizationDirectory';
import {
  authenticatePassword,
  createSessionForUser,
  getActiveDatabaseSession,
  revokeCurrentSession,
} from '../server/authSessions';
import { hashPassword, verifyPassword, validateNewPassword } from '../server/passwordSecurity';
import { PostgresServerLedgerBackend } from '../server/postgresLedgerBackend';
import { authenticateRequest } from '../server/authMiddleware';

function mockResponse() {
  const headers: Record<string, string> = {};
  return {
    headers,
    setHeader(name: string, value: string) { headers[name.toLowerCase()] = value; },
  } as any;
}

function request(method = 'GET', path = '/api/auth/session', cookie = '', csrfToken = ''): any {
  return {
    method,
    path,
    headers: {
      ...(cookie ? { cookie } : {}),
      ...(csrfToken ? { 'x-jano-csrf': csrfToken } : {}),
      'x-forwarded-for': '127.0.0.1',
      'user-agent': 'jano-postgres-regression-test',
    },
    socket: { remoteAddress: '127.0.0.1' },
    query: {},
    body: {},
  };
}

async function run(): Promise<void> {
  console.log('\n=== Jano PostgreSQL authentication, directory and ledger tests ===');

  const originalNodeEnv = process.env.NODE_ENV;
  const originalDeploymentId = process.env.JANO_DEPLOYMENT_ID;
  const deploymentId = `ci-test-${randomUUID()}`;
  process.env.NODE_ENV = 'test';
  process.env.JANO_DEPLOYMENT_ID = deploymentId;

  const db = getDatabasePool();
  await db.query(`
    TRUNCATE TABLE
      jano_sessions,
      jano_user_credentials,
      jano_login_attempts,
      jano_auth_audit_logs,
      jano_ledger_processed_events,
      jano_ledger_conflicts,
      jano_ledger_events,
      jano_ledger_aggregates,
      jano_ledger_sequences,
      jano_ledger_device_cursors,
      jano_facility_memberships,
      jano_tenant_memberships,
      jano_facilities,
      jano_users,
      jano_tenants,
      jano_system_state
    RESTART IDENTITY CASCADE
  `);

  const password = 'Jano-Postgres-Test-Password-2026!';
  const passwordHash = await hashPassword(password);
  assert.equal(await verifyPassword(password, passwordHash), true, 'scrypt verifies the correct password');
  assert.equal(await verifyPassword('incorrect-password', passwordHash), false, 'scrypt rejects an incorrect password');
  await assert.rejects(() => hashPassword('short'), /PASSWORD_POLICY/);
  assert.throws(() => validateNewPassword(''), /PASSWORD_POLICY/);
  console.log('PASS: password policy, scrypt hash and constant-time verification');

  const service = new DirectoryProvisioningService();
  const bootstrap = await service.bootstrapFirstAdministrator({
    expectedProjectId: deploymentId,
    tenantId: 'ci-test-tenant',
    adminUid: 'usr-ci-postgres-admin',
    adminEmail: 'postgres-admin@example.test',
    adminPassword: password,
    firstFacilityId: 'fac-ci-test-hospital',
    firstFacilityMetadata: {
      name: 'CI Synthetic Test Hospital',
      type: 'hospital',
      region: 'Test Region',
      district: 'Test District',
      code: 'CI-HOSPITAL',
      offlineCapable: true,
    },
    reason: 'Automated PostgreSQL security and transaction tests.',
    initiatingOperator: {
      operatorId: 'ci-bootstrap-runner',
      executionPrincipal: 'github-actions',
      executionPrincipalVerified: false,
      executionCredentialSource: 'isolated_ci_environment',
      method: 'CI',
    },
  });
  assert.equal(bootstrap.success, true, bootstrap.message || bootstrap.error);
  assert.equal(bootstrap.data?.tenant.tenantId, 'ci-test-tenant');
  assert.equal(bootstrap.data?.adminUser.uid, 'usr-ci-postgres-admin');
  const duplicateBootstrap = await service.bootstrapFirstAdministrator({
    expectedProjectId: deploymentId,
    tenantId: 'another-ci-tenant',
    adminUid: 'usr-ci-postgres-admin2',
    adminEmail: 'another-admin@example.test',
    adminPassword: password,
    firstFacilityId: 'fac-another-test-hospital',
    firstFacilityMetadata: { name: 'Another Test Hospital', type: 'hospital' },
    reason: 'Verify one-time bootstrap replay protection.',
    initiatingOperator: { operatorId: 'ci-bootstrap-runner' },
  });
  assert.equal(duplicateBootstrap.success, false);
  assert.equal(duplicateBootstrap.error, 'BOOTSTRAP_ALREADY_COMPLETED');
  console.log('PASS: atomic tenant, facility and administrator bootstrap; replay protection');

  const tenantContext = await getAuthorizationDirectory().resolveActiveTenantContext('usr-ci-postgres-admin');
  assert.equal(tenantContext.authorized, true);
  assert.equal(tenantContext.tenantId, 'ci-test-tenant');
  const facilityAccess = await getAuthorizationDirectory().validateFacilityAccess(
    'usr-ci-postgres-admin',
    'ci-test-tenant',
    'fac-ci-test-hospital'
  );
  assert.equal(facilityAccess.authorized, true);
  const unknownFacility = await getAuthorizationDirectory().validateFacilityAccess(
    'usr-ci-postgres-admin',
    'ci-test-tenant',
    'fac-not-registered'
  );
  assert.equal(unknownFacility.authorized, false);
  console.log('PASS: tenant membership and facility authorization fail-closed');

  // Start the auth database pool in test mode, then test production cookie policy.
  const identity = await authenticatePassword('POSTGRES-ADMIN@example.test', password, request('POST', '/api/auth/login'));
  assert.equal(identity.userId, 'usr-ci-postgres-admin');
  await assert.rejects(
    () => authenticatePassword('postgres-admin@example.test', 'wrong-password', request('POST', '/api/auth/login')),
    /INVALID_CREDENTIALS/
  );
  console.log('PASS: normalized email login and generic invalid-credential rejection');

  process.env.NODE_ENV = 'production';
  const response = mockResponse();
  const loginRequest = request('POST', '/api/auth/login');
  const createdSession = await createSessionForUser(identity, loginRequest, response);
  const setCookie = response.headers['set-cookie'];
  assert.ok(setCookie.includes('__Host-jano_session='));
  assert.ok(setCookie.includes('HttpOnly'));
  assert.ok(setCookie.includes('Secure'));
  assert.ok(setCookie.includes('SameSite=Strict'));
  const cookie = setCookie.split(';')[0];

  const restored = await getActiveDatabaseSession(request('GET', '/api/auth/session', cookie));
  assert.equal(restored?.userId, identity.userId);
  assert.ok(restored?.csrfToken);
  assert.equal(restored?.csrfToken, createdSession.csrfToken, 'session-bound CSRF token is stable across page restores and tabs');

  const missingCsrf = await getActiveDatabaseSession(request('POST', '/api/auth/logout', cookie));
  assert.equal(missingCsrf, null);
  const validCsrf = await getActiveDatabaseSession(request('POST', '/api/auth/logout', cookie, restored!.csrfToken!));
  assert.equal(validCsrf?.userId, identity.userId);
  console.log('PASS: HttpOnly secure session cookie, session restore and CSRF enforcement');

  const authReq = request('GET', '/api/auth/session', cookie);
  const authRes: any = {
    statusCode: 200,
    status(code: number) { this.statusCode = code; return this; },
    json(body: any) { this.body = body; return this; },
  };
  let nextCalled = false;
  await authenticateRequest(authReq, authRes, () => { nextCalled = true; });
  assert.equal(nextCalled, true);
  assert.equal(authReq.authenticatedPrincipal.provider, 'jano_postgres');
  assert.equal(authReq.authenticatedPrincipal.tenantId, 'ci-test-tenant');
  assert.ok(authReq.authenticatedPrincipal.facilityIds.includes('*'), 'the system administrator receives only the explicit server-granted cross-facility wildcard');
  console.log('PASS: production middleware resolves principal, role and facility from PostgreSQL');

  const ledger = new PostgresServerLedgerBackend();
  await ledger.init();
  const principal = authReq.authenticatedPrincipal;
  const event = {
    eventId: `evt-${randomUUID()}`,
    eventType: 'PATIENT_CREATED',
    aggregateType: 'Patient',
    aggregateId: `patient-${randomUUID()}`,
    facilityId: 'fac-ci-test-hospital',
    baseVersion: 0,
    timestamp: new Date().toISOString(),
    payload: { synthetic: true, firstName: 'Test', lastName: 'Patient' },
  };
  const firstPush = await ledger.processPushBatch('ci-test-device', new Date().toISOString(), [event], principal);
  assert.equal(firstPush.status, 'acknowledged');
  assert.deepEqual(firstPush.acknowledgedEventIds, [event.eventId]);
  const duplicatePush = await ledger.processPushBatch('ci-test-device', new Date().toISOString(), [event], principal);
  assert.equal(duplicatePush.status, 'acknowledged');
  assert.deepEqual(duplicatePush.duplicateEventIds, [event.eventId]);
  const conflict = await ledger.processPushBatch('ci-test-device', new Date().toISOString(), [{
    ...event,
    eventId: `evt-conflict-${randomUUID()}`,
    baseVersion: 0,
    payload: { synthetic: true, lastName: 'Conflict' },
  }], principal);
  assert.equal(conflict.status, 'partial');
  assert.equal(conflict.conflicts.length, 1);
  const selfPull = await ledger.pullChanges('0', 'all', 'ci-test-device', 'ci-test-tenant', ['*'], true);
  assert.equal(selfPull.deltas.some((item: any) => item.eventId === event.eventId), false, 'a device does not receive its own events');
  const pulled = await ledger.pullChanges('0', 'all', 'ci-test-other-device', 'ci-test-tenant', ['*'], true);
  assert.ok(pulled.deltas.some((item: any) => item.eventId === event.eventId));
  assert.equal(pulled.deltas.find((item: any) => item.eventId === event.eventId)?.sequence, 1);
  assert.equal(pulled.deltas.find((item: any) => item.eventId === event.eventId)?.version, 1);
  const stats = await ledger.getStats('ci-test-tenant');
  assert.equal(stats.processedEventsCount, 1);
  assert.equal(stats.conflictsCount, 1);
  console.log('PASS: PostgreSQL ledger atomic writes, idempotency, conflict detection and pull cursor');

  const logoutResponse = mockResponse();
  await revokeCurrentSession(request('POST', '/api/auth/logout', cookie, restored!.csrfToken!), logoutResponse as any);
  assert.ok(logoutResponse.headers['set-cookie'].includes('Max-Age=0'));
  assert.equal(await getActiveDatabaseSession(request('GET', '/api/auth/session', cookie)), null);
  console.log('PASS: server-side session revocation invalidates the cookie immediately');

  process.env.NODE_ENV = originalNodeEnv;
  if (originalDeploymentId === undefined) delete process.env.JANO_DEPLOYMENT_ID;
  else process.env.JANO_DEPLOYMENT_ID = originalDeploymentId;

  console.log('ALL POSTGRESQL AUTH, DIRECTORY AND LEDGER TESTS PASSED');
}

run().catch((error) => {
  console.error('PostgreSQL integration test failed:', error);
  process.exit(1);
});
