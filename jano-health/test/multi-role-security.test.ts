/**
 * Jano Health - Multi-Role Security & Identity Boundary Test Suite
 *
 * Verifies that:
 * 1. Production authentication fails closed (no synthetic demo identity without explicit dev config).
 * 2. Role capabilities are authoritatively derived from ROLE_DEFINITIONS via getRoleCapabilities.
 * 3. Strict separation of clinical, diagnostic, dispensary, and administrative duties.
 * 4. Development auth adapter cannot forge production credentials or bypass server authMiddleware.
 * 5. Role checking functions correctly support both dot and colon capability notations.
 */

import assert from 'node:assert';
import { CANONICAL_DEMO_USERS, DEMO_FACILITY_REGISTRY } from '../src/config/demoUsers';
import { DEVELOPMENT_PRINCIPALS } from '../server/authMiddleware';
import {
  ROLE_DEFINITIONS,
  getRoleCapabilities,
  hasCapability,
  canUserPerform,
  isPhysician,
  isNurse,
  isPharmacist,
  isLaboratoryScientist,
  isRadiographer,
  isFacilityAdmin,
} from '../src/domain/permissions';
import { authenticateRequest, isProductionMode } from '../server/authMiddleware';
import { LocalDevelopmentAuthAdapter, FirebaseAuthAdapter } from '../src/services/security/authAdapter';
import { resolveJanoFirebaseWebConfig } from '../src/services/security/firebaseConfig';
import { FirestoreCloudRepository, HttpCloudRepository } from '../src/services/cloud/cloudRepository';

async function runMultiRoleSecurityTestSuite() {
  console.log('\n=============================================================');
  console.log('JANO HEALTH - MULTI-ROLE SECURITY & IDENTITY BOUNDARY TESTS');
  console.log('=============================================================\n');

  let passed = 0;

  // -------------------------------------------------------------------------
  // Test 1: Canonical Demo Users capabilities derived from getRoleCapabilities
  // -------------------------------------------------------------------------
  console.log('Test 1: Verifying canonical demo users match getRoleCapabilities...');
  for (const user of CANONICAL_DEMO_USERS) {
    const expectedCaps = getRoleCapabilities(user.role);
    assert.deepStrictEqual(
      new Set(user.capabilities),
      new Set(expectedCaps),
      `User ${user.fullName} (${user.role}) capabilities do not match getRoleCapabilities`
    );
  }
  passed++;
  console.log('  ✓ Passed Test 1: All demo users correctly inherit role capabilities.');

  // -------------------------------------------------------------------------
  // Test 2: Doctor (Clinical Officer / Physician) Authorization Boundary
  // -------------------------------------------------------------------------
  console.log('Test 2: Verifying Doctor clinical capabilities and boundaries...');
  const doctor = CANONICAL_DEMO_USERS.find((u) => u.role === 'physician')!;
  assert.ok(doctor, 'Doctor must exist in demo users');
  assert.ok(isPhysician(doctor.role), 'Doctor role check must pass');
  assert.ok(!isPharmacist(doctor.role), 'Doctor must not be flagged as pharmacist');

  // Doctor permissions
  assert.ok(canUserPerform(doctor, 'medication.prescribe'), 'Doctor must have medication.prescribe');
  assert.ok(canUserPerform(doctor, 'clinical:prescribe'), 'Doctor must have clinical:prescribe (colon notation)');
  assert.ok(canUserPerform(doctor, 'diagnosis.write'), 'Doctor must have diagnosis.write');
  assert.ok(canUserPerform(doctor, 'laboratory.order'), 'Doctor must have laboratory.order');
  assert.ok(canUserPerform(doctor, 'radiology.order'), 'Doctor must have radiology.order');
  assert.ok(canUserPerform(doctor, 'vitals.write'), 'Doctor must have vitals.write');
  assert.ok(canUserPerform(doctor, 'encounter.write'), 'Doctor must have encounter.write');

  // Boundaries: Doctor must NOT dispense medication, record lab results, or perform administrative overrides
  assert.ok(!canUserPerform(doctor, 'medication.dispense'), 'Doctor must NOT have medication.dispense');
  assert.ok(!canUserPerform(doctor, 'laboratory.result.write'), 'Doctor must NOT have laboratory.result.write');
  assert.ok(!canUserPerform(doctor, 'radiology.result.write'), 'Doctor must NOT have radiology.result.write');
  assert.ok(!canUserPerform(doctor, 'system.admin'), 'Doctor must NOT have system.admin');
  passed++;
  console.log('  ✓ Passed Test 2: Doctor clinical boundary verified.');

  // -------------------------------------------------------------------------
  // Test 3: Nurse Authorization Boundary
  // -------------------------------------------------------------------------
  console.log('Test 3: Verifying Nurse triage and bedside recording boundaries...');
  const nurse = CANONICAL_DEMO_USERS.find((u) => u.role === 'nurse')!;
  assert.ok(nurse, 'Nurse must exist');
  assert.ok(isNurse(nurse.role), 'Nurse role check must pass');

  // Nurse permissions
  assert.ok(canUserPerform(nurse, 'vitals.write'), 'Nurse must have vitals.write');
  assert.ok(canUserPerform(nurse, 'vitals:record'), 'Nurse must have vitals:record');
  assert.ok(canUserPerform(nurse, 'encounter.write'), 'Nurse must have encounter.write');
  assert.ok(canUserPerform(nurse, 'encounter.read'), 'Nurse must have encounter.read');

  // Boundaries: Nurse must NOT prescribe, diagnose, order radiology, or dispense
  assert.ok(!canUserPerform(nurse, 'medication.prescribe'), 'Nurse must NOT have medication.prescribe');
  assert.ok(!canUserPerform(nurse, 'clinical:prescribe'), 'Nurse must NOT have clinical:prescribe');
  assert.ok(!canUserPerform(nurse, 'diagnosis.write'), 'Nurse must NOT have diagnosis.write');
  assert.ok(!canUserPerform(nurse, 'radiology.order'), 'Nurse must NOT have radiology.order');
  assert.ok(!canUserPerform(nurse, 'medication.dispense'), 'Nurse must NOT have medication.dispense');
  assert.ok(!canUserPerform(nurse, 'system.admin'), 'Nurse must NOT have system.admin');
  passed++;
  console.log('  ✓ Passed Test 3: Nurse clinical boundary verified.');

  // -------------------------------------------------------------------------
  // Test 4: Pharmacist Authorization Boundary
  // -------------------------------------------------------------------------
  console.log('Test 4: Verifying Pharmacist dispensary boundary...');
  const pharmacist = CANONICAL_DEMO_USERS.find((u) => u.role === 'pharmacist')!;
  assert.ok(pharmacist, 'Pharmacist must exist');
  assert.ok(isPharmacist(pharmacist.role), 'Pharmacist role check must pass');

  // Pharmacist permissions
  assert.ok(canUserPerform(pharmacist, 'medication.dispense'), 'Pharmacist must have medication.dispense');
  assert.ok(canUserPerform(pharmacist, 'pharmacy:dispense'), 'Pharmacist must have pharmacy:dispense');

  // Boundaries: Pharmacist must NOT prescribe or write clinical SOAP notes
  assert.ok(!canUserPerform(pharmacist, 'medication.prescribe'), 'Pharmacist must NOT have medication.prescribe');
  assert.ok(!canUserPerform(pharmacist, 'encounter.write'), 'Pharmacist must NOT have encounter.write');
  assert.ok(!canUserPerform(pharmacist, 'diagnosis.write'), 'Pharmacist must NOT have diagnosis.write');
  passed++;
  console.log('  ✓ Passed Test 4: Pharmacist dispensary boundary verified.');

  // -------------------------------------------------------------------------
  // Test 5: Laboratory Technician Authorization Boundary
  // -------------------------------------------------------------------------
  console.log('Test 5: Verifying Laboratory Technician result entry boundary...');
  const labTech = CANONICAL_DEMO_USERS.find((u) => u.role === 'laboratory_staff')!;
  assert.ok(labTech, 'Lab tech must exist');
  assert.ok(isLaboratoryScientist(labTech.role), 'Lab scientist check must pass');

  // Lab tech permissions
  assert.ok(canUserPerform(labTech, 'laboratory.result.write'), 'Lab tech must have laboratory.result.write');
  assert.ok(canUserPerform(labTech, 'laboratory.result.read'), 'Lab tech must have laboratory.result.read');

  // Boundaries: Lab tech must NOT order lab tests, prescribe, or diagnose
  assert.ok(!canUserPerform(labTech, 'laboratory.order'), 'Lab tech must NOT order tests');
  assert.ok(!canUserPerform(labTech, 'medication.prescribe'), 'Lab tech must NOT prescribe');
  assert.ok(!canUserPerform(labTech, 'diagnosis.write'), 'Lab tech must NOT diagnose');
  passed++;
  console.log('  ✓ Passed Test 5: Laboratory technician boundary verified.');

  // -------------------------------------------------------------------------
  // Test 6: Radiographer Authorization Boundary
  // -------------------------------------------------------------------------
  console.log('Test 6: Verifying Radiographer reporting boundary...');
  const radiographer = CANONICAL_DEMO_USERS.find((u) => u.role === 'radiology_staff')!;
  assert.ok(radiographer, 'Radiologist must exist');
  assert.ok(isRadiographer(radiographer.role), 'Radiographer check must pass');

  // Radiographer permissions
  assert.ok(canUserPerform(radiographer, 'radiology.result.write'), 'Radiographer must have radiology.result.write');
  assert.ok(canUserPerform(radiographer, 'radiology.result.read'), 'Radiographer must have radiology.result.read');

  // Boundaries: Radiographer must NOT order imaging or prescribe medication
  assert.ok(!canUserPerform(radiographer, 'radiology.order'), 'Radiographer must NOT order imaging');
  assert.ok(!canUserPerform(radiographer, 'medication.prescribe'), 'Radiographer must NOT prescribe');
  passed++;
  console.log('  ✓ Passed Test 6: Radiographer boundary verified.');

  // -------------------------------------------------------------------------
  // Test 7: Facility Administrator Boundary
  // -------------------------------------------------------------------------
  console.log('Test 7: Verifying Facility Administrator governance boundary...');
  const admin = CANONICAL_DEMO_USERS.find((u) => u.role === 'facility_administrator')!;
  assert.ok(admin, 'Admin must exist');
  assert.ok(isFacilityAdmin(admin.role), 'Admin check must pass');

  // Admin permissions
  assert.ok(canUserPerform(admin, 'facility.manage'), 'Admin must have facility.manage');
  assert.ok(canUserPerform(admin, 'audit.read'), 'Admin must have audit.read');
  assert.ok(canUserPerform(admin, 'sync.manage'), 'Admin must have sync.manage');

  // Boundaries: Admin must NOT perform clinical care (prescribe, diagnose, enter lab results)
  assert.ok(!canUserPerform(admin, 'medication.prescribe'), 'Admin must NOT prescribe');
  assert.ok(!canUserPerform(admin, 'diagnosis.write'), 'Admin must NOT diagnose');
  assert.ok(!canUserPerform(admin, 'laboratory.result.write'), 'Admin must NOT record lab results');
  passed++;
  console.log('  ✓ Passed Test 7: Facility administrator boundary verified.');

  // -------------------------------------------------------------------------
  // Test 8: Dot and Colon capability normalization in canUserPerform
  // -------------------------------------------------------------------------
  console.log('Test 8: Verifying dual-notation normalization in canUserPerform...');
  assert.ok(canUserPerform(doctor, 'medication.prescribe'), 'Should match medication.prescribe');
  assert.ok(canUserPerform(doctor, 'medication:prescribe'), 'Should match medication:prescribe');
  assert.ok(canUserPerform(doctor, 'clinical:prescribe'), 'Should match clinical:prescribe');
  assert.ok(canUserPerform(doctor, 'clinical.prescribe'), 'Should match clinical.prescribe');
  assert.ok(canUserPerform(nurse, 'vitals.write'), 'Should match vitals.write');
  assert.ok(canUserPerform(nurse, 'vitals:record'), 'Should match vitals:record');
  passed++;
  console.log('  ✓ Passed Test 8: Capability normalization verified.');

  // -------------------------------------------------------------------------
  // Test 9: Production Auth fail-closed on unauthenticated requests
  // -------------------------------------------------------------------------
  console.log('Test 9: Verifying production auth fails closed on unauthorized requests...');
  process.env.NODE_ENV = 'production';
  const mockReq: any = {
    headers: {
      'x-user-id': 'usr-sarah-alemu',
      'x-facility-id': 'fac-arba-minch-general',
      authorization: 'Bearer dev-token-fake',
    },
    method: 'POST',
    path: '/api/v1/sync/push',
    query: {},
    body: {},
  };
  const mockRes: any = {
    statusCode: 200,
    body: null,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(data: any) {
      this.body = data;
      return this;
    },
  };
  let nextInvoked = false;

  await authenticateRequest(mockReq, mockRes, () => {
    nextInvoked = true;
  });

  assert.strictEqual(nextInvoked, false, 'Next MUST NOT be called for unverified request in production');
  assert.strictEqual(mockRes.statusCode, 401, 'Dev tokens MUST be rejected with 401 in production');
  assert.ok(
    mockRes.body?.error === 'INVALID_CREDENTIALS' || mockRes.body?.error === 'PRODUCTION_AUTH_FAIL_CLOSED',
    'Must fail closed with invalid credentials or production auth fail-closed'
  );
  process.env.NODE_ENV = 'development';
  passed++;
  console.log('  ✓ Passed Test 9: Production auth rejects dev tokens fail-closed.');

  // -------------------------------------------------------------------------
  // Test 10: Explicit demo authentication and rejection of unknown credentials
  // -------------------------------------------------------------------------
  console.log('Test 10: Verifying development demo authentication requires valid credentials...');
  const originalStorageDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const storedValues = new Map<string, string>([
    ['jano_ui_session_user', JSON.stringify({ id: 'usr-sysadmin-amanuel' })],
  ]);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => storedValues.get(key) ?? null,
      setItem: (key: string, value: string) => storedValues.set(key, value),
      removeItem: (key: string) => storedValues.delete(key),
    },
  });
  const demoAdapter = new LocalDevelopmentAuthAdapter();
  assert.strictEqual(demoAdapter.getCurrentSession(), null, 'A client-stored administrator ID must not restore an authenticated session');
  await assert.rejects(
    () => demoAdapter.signIn({ email: 'unknown@janohealth.org', password: 'demo123' }),
    /Invalid development demo credentials/,
    'Unknown email must not fall back to a privileged demo identity'
  );
  await assert.rejects(
    () => demoAdapter.signIn({ email: doctor.email, password: 'wrong-password' }),
    /Invalid development demo credentials/,
    'A known email with a wrong password must be rejected'
  );
  const validDemoSession = await demoAdapter.signIn({
    email: doctor.email,
    password: doctor.developmentCredentialHint,
  });
  assert.strictEqual(validDemoSession.user.id, doctor.id);
  assert.ok(validDemoSession.token, 'Valid development session must return a scoped development token');
  await demoAdapter.signOut();
  assert.strictEqual(demoAdapter.getCurrentSession(), null);
  if (originalStorageDescriptor) {
    Object.defineProperty(globalThis, 'localStorage', originalStorageDescriptor);
  } else {
    delete (globalThis as any).localStorage;
  }
  passed++;
  console.log('  ✓ Passed Test 10: Demo authentication requires explicit valid credentials.');

  // -------------------------------------------------------------------------
  // Test 11: Server demo principals match canonical Ethiopian facility identities
  // -------------------------------------------------------------------------
  console.log('Test 11: Verifying server principals match canonical demo accounts and facility scope...');
  for (const user of CANONICAL_DEMO_USERS) {
    const principal = DEVELOPMENT_PRINCIPALS[user.id];
    assert.ok(principal, `Server principal missing for ${user.id}`);
    assert.strictEqual(principal.email, user.email, `Email drift for ${user.id}`);
    assert.ok(principal.roles.includes(user.role), `Role drift for ${user.id}`);
    const expectedFacilities = [...(user.allowedFacilities || [user.facilityId])].sort();
    assert.deepStrictEqual([...principal.facilityIds].sort(), expectedFacilities, `Facility scope drift for ${user.id}`);
    for (const facilityId of expectedFacilities) {
      assert.ok(DEMO_FACILITY_REGISTRY[facilityId], `Unknown demonstration facility ${facilityId} for ${user.id}`);
    }
  }
  passed++;
  console.log('  ✓ Passed Test 11: Server-side demo identity and facility scopes match the canonical directory.');

  // -------------------------------------------------------------------------
  // Test 12: Unimplemented browser Firestore transport must never fake success
  // -------------------------------------------------------------------------
  console.log('Test 12: Verifying the legacy browser Firestore transport fails closed...');
  const firestoreTransport = new FirestoreCloudRepository();
  await assert.rejects(
    () => firestoreTransport.pushEvents({ deviceId: 'test-device', events: [] } as any),
    /FIRESTORE_TRANSPORT_UNAVAILABLE/,
    'Unconfigured Firestore transport must not acknowledge a write'
  );
  await assert.rejects(
    () => firestoreTransport.pullEvents('0'),
    /FIRESTORE_TRANSPORT_UNAVAILABLE/,
    'Unimplemented Firestore transport must not return an empty successful pull'
  );
  assert.strictEqual((await firestoreTransport.checkHealth()).online, false);
  passed++;
  console.log('  ✓ Passed Test 12: Unimplemented Firestore transport fails closed.');

  // -------------------------------------------------------------------------
  // Test 13: Server authentication is production-default and demo auth is explicit
  // -------------------------------------------------------------------------
  console.log('Test 13: Verifying server authentication defaults to production unless explicitly opted in...');
  const originalNodeEnv = process.env.NODE_ENV;
  const originalAuthMode = process.env.VITE_AUTH_MODE;
  const originalDemoOptIn = process.env.JANO_ALLOW_DEVELOPMENT_AUTH;
  delete process.env.NODE_ENV;
  delete process.env.VITE_AUTH_MODE;
  delete process.env.JANO_ALLOW_DEVELOPMENT_AUTH;
  assert.strictEqual(isProductionMode(), true, 'Missing environment configuration must default to production auth');
  process.env.JANO_ALLOW_DEVELOPMENT_AUTH = 'true';
  assert.strictEqual(isProductionMode(), false, 'Local demo auth requires the explicit server opt-in');
  process.env.NODE_ENV = 'production';
  assert.strictEqual(isProductionMode(), true, 'Production NODE_ENV must override the local demo opt-in');
  if (originalNodeEnv === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = originalNodeEnv;
  if (originalAuthMode === undefined) delete process.env.VITE_AUTH_MODE; else process.env.VITE_AUTH_MODE = originalAuthMode;
  if (originalDemoOptIn === undefined) delete process.env.JANO_ALLOW_DEVELOPMENT_AUTH; else process.env.JANO_ALLOW_DEVELOPMENT_AUTH = originalDemoOptIn;
  passed++;
  console.log('  ✓ Passed Test 13: Server auth defaults to production and requires explicit local demo opt-in.');

  // -------------------------------------------------------------------------
  // Test 14: HTTP cloud transport cannot use synthetic tokens outside test mode
  // -------------------------------------------------------------------------
  console.log('Test 14: Verifying HTTP cloud sync requires a real adapter token outside tests...');
  const previousNodeEnvForCloud = process.env.NODE_ENV;
  const previousTestFallback = process.env.JANO_TEST_CLOUD_TRANSPORT_FALLBACK;
  process.env.NODE_ENV = 'production';
  process.env.JANO_TEST_CLOUD_TRANSPORT_FALLBACK = 'false';
  const httpTransport = new HttpCloudRepository();
  await assert.rejects(
    () => httpTransport.pushEvents({ deviceId: 'test-device', events: [] } as any),
    /AUTH_REQUIRED/,
    'Production Node transport must reject writes without an authenticated token'
  );
  await assert.rejects(
    () => httpTransport.pullEvents('0'),
    /AUTH_REQUIRED/,
    'Production Node transport must reject pulls without an authenticated token'
  );
  if (previousNodeEnvForCloud === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = previousNodeEnvForCloud;
  if (previousTestFallback === undefined) delete process.env.JANO_TEST_CLOUD_TRANSPORT_FALLBACK;
  else process.env.JANO_TEST_CLOUD_TRANSPORT_FALLBACK = previousTestFallback;
  passed++;
  console.log('  ✓ Passed Test 14: HTTP cloud transport fails closed outside isolated test mode.');

  // -------------------------------------------------------------------------
  // Test 15: Production Firebase authentication uses the selected Jano web project
  // -------------------------------------------------------------------------
  console.log('Test 15: Verifying production Firebase authentication is configured for my-jano-mvp...');
  const firebaseAdapter = new FirebaseAuthAdapter();
  const firebaseWebConfig = resolveJanoFirebaseWebConfig();
  assert.strictEqual(firebaseAdapter.isConfigured(), true, 'The selected Jano Firebase Web App configuration must be available by default');
  assert.strictEqual(firebaseWebConfig.projectId, 'my-jano-mvp', 'Production Firebase auth must target the selected Jano Firebase project');
  assert.strictEqual(firebaseWebConfig.authDomain, 'my-jano-mvp.firebaseapp.com', 'Production Firebase auth domain must match the selected project');
  assert.strictEqual(firebaseAdapter.getCurrentSession(), null, 'Configured Firebase settings alone must never create an authenticated session');
  passed++;
  console.log('  ✓ Passed Test 15: Production Firebase auth uses my-jano-mvp and does not invent a signed-in user.');

  console.log('\n=============================================================');
  console.log(`ALL ${passed} MULTI-ROLE SECURITY TESTS PASSED PERFECTLY!`);
  console.log('=============================================================\n');
}

runMultiRoleSecurityTestSuite().catch((err) => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
