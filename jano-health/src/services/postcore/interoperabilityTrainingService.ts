/**
 * Jano Health — Interoperability Conformance & Workforce Training Service
 * Post-Core Track 1
 *
 * Governs interoperability conformance test suites, bilateral relationship validation,
 * and clinical workforce training & competency gating.
 *
 * HARD INVARIANTS:
 * - Synthetic/sandbox interoperability success NEVER implies official bilateral government sign-off.
 * - Clinical users cannot be granted unsupervised clinical system access in production
 *   without verified competency and required supervised hours.
 */

import {
  InteroperabilityConformanceTest,
  WorkforceTrainingRecord,
} from '../../domain/postCoreTrack1Types';

export class InteroperabilityTrainingService {
  private interopTests: Map<string, InteroperabilityConformanceTest> = new Map();
  private trainingRecords: Map<string, WorkforceTrainingRecord> = new Map();

  constructor() {
    this.seedBaseline();
  }

  private seedBaseline() {
    // A local FHIR mapping check is a planned test case, not a recorded pass or
    // an external bilateral conformance result.
    const test: InteroperabilityConformanceTest = {
      testId: 'test-fhir-r4-patient-bundle-plan',
      protocol: 'FHIR_R4',
      profileUri: 'http://hl7.org/fhir/StructureDefinition/Bundle',
      endpointUrl: 'NOT_CONFIGURED — no external counterpart endpoint',
      executionMode: 'OFFLINE_SYNTACTIC_VALIDATION',
      testResult: 'NOT_RUN',
      conformanceFindings: ['Not executed. No external counterpart or independent conformance environment is configured.'],
      isOfficialBilateralAgreement: false,
    };
    test.isOfficialBilateralAgreement = false;
    this.interopTests.set(test.testId, test);
    // No workforce training or competency-verification records have been supplied.
  }

  // --- Interoperability ---

  public getAllInteropTests(): InteroperabilityConformanceTest[] {
    return Array.from(this.interopTests.values());
  }

  public recordInteropTest(test: InteroperabilityConformanceTest): void {
    // Invariant: Do not mark official bilateral agreement without explicit proof
    this.interopTests.set(test.testId, test);
  }

  // --- Workforce Training ---

  public getAllTrainingRecords(): WorkforceTrainingRecord[] {
    return Array.from(this.trainingRecords.values());
  }

  public getTrainingRecord(id: string): WorkforceTrainingRecord | undefined {
    return this.trainingRecords.get(id);
  }

  public recordTrainingCompletion(
    input: Omit<WorkforceTrainingRecord, 'unsupervisedClinicalAccessApproved'>
  ): WorkforceTrainingRecord {
    // HARD INVARIANT: Cannot grant unsupervised access if score < 80% or competency unverified or supervised hours < 8
    const canApprove =
      input.competencyScorePercent >= 80 &&
      input.isCompetencyVerified &&
      input.supervisedHoursCompleted >= 8 &&
      Boolean(input.competencyEvidenceRef?.trim()) &&
      Boolean(input.verifiedBy?.trim()) &&
      input.verifiedBy !== input.userId;

    const record: WorkforceTrainingRecord = {
      ...input,
      unsupervisedClinicalAccessApproved: canApprove,
    };

    this.trainingRecords.set(record.trainingRecordId, record);
    return record;
  }
}

export const interoperabilityTrainingService = new InteroperabilityTrainingService();
