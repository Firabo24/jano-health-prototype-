import { spawnSync } from 'node:child_process';

const regressionSuites = [
  'test/offline-architecture.test.ts',
  'test/failure-recovery.test.ts',
  'test/security-hardening.test.ts',
  'test/multi-role-security.test.ts',
  'test/clinical-core-patient.test.ts',
  'test/clinical-core-encounters.test.ts',
  'test/clinical-core-assessment.test.ts',
  'test/clinical-core-laboratory.test.ts',
  'test/clinical-core-radiology.test.ts',
  'test/clinical-core-medication.test.ts',
  'test/clinical-core-pharmacy.test.ts',
  'test/fhir-interoperability.test.ts',
  'test/fhir-gateway.test.ts',
  'test/network-foundation.test.ts',
  'test/v15-identity-consent-financing.test.ts',
  'test/v16-workforce.test.ts',
  'test/v17-supply-chain.test.ts',
  'test/v18-research.test.ts',
  'test/v19-national-ecosystem.test.ts',
  'test/v20-system-intelligence.test.ts',
  'test/v21-production-readiness.test.ts',
  'test/v22-clinical-validation-safety.test.ts',
  'test/v23-controlled-pilot.test.ts',
  'test/stage-1-auth-ai-security.test.ts',
  'test/stage-2-sync-facility-isolation.test.ts',
  'test/stage-3-persistence-durability.test.ts',
  'test/stage-3-2-corruption-recovery-gate.test.ts',
  'test/stage-3-2-2-recovery-completeness.test.ts',
  'test/stage-3-2-4-data-loss-override-safety.test.ts',
  'test/stage-3-2-4-2-recovery-audit-preservation.test.ts',
  'test/stage-3-2-4-2-2-transaction-safety.test.ts',
  'test/stage-3-2-4-2-4-2-2-preservation-consistency.test.ts',
  'test/stage-3-2-4-3-verified-recovery-authorization.test.ts',
  'test/stage-3-2-5-1-indexeddb-write-acknowledgement.test.ts',
  'test/stage-3-2-5-2-pharmacy-v7-durability.test.ts',
  'test/stage-3-2-5-3-atomic-dispense-reversal.test.ts',
  'test/stage-3-2-5-4-inventory-bridge-cache-integrity.test.ts',
  'test/stage-3-2-5-7-inventory-event-durability.test.ts',
  'test/stage-3-2-5-8-clinical-storage-fallback-security.test.ts',
  'test/stage-3-2-5-8-1-2-write-ack-and-migration-race.test.ts',
  'test/stage-3-2-5-8-1-4-cleanup-safety-and-admin-acks.test.ts',
  'test/stage-3-2-5-8-1-12-runtime-protection-and-readiness.test.ts',
  'test/stage-3-2-5-8-1-13-firestore-backend.test.ts',
  'test/stage-3-2-5-8-1-13-2-unified-backend-routing.test.ts',
  'test/test-all-flows.ts',
];

const env: NodeJS.ProcessEnv = {
  ...process.env,
  // Explicit test-only controls; do not inherit deployment mode into isolated test processes.
  JANO_ALLOW_DEVELOPMENT_AUTH: 'true',
  JANO_DISABLE_AUTO_LISTEN: 'true',
  JANO_TEST_CLOUD_TRANSPORT_FALLBACK: 'true',
};
delete env.NODE_ENV;

for (const suite of regressionSuites) {
  console.log(`\n===== Running ${suite} =====\n`);
  const result = spawnSync(process.execPath, ['run', 'tsx', suite], {
    stdio: 'inherit',
    env,
  });
  if (result.error) {
    console.error(result.error);
    process.exit(1);
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}
console.log(`\nAll ${regressionSuites.length} regression suites passed.\n`);
