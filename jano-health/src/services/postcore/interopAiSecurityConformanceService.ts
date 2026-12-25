/**
 * Jano Health — Interoperability, AI & Cybersecurity Assurance Service
 * Post-Core Track 2
 *
 * Governs external interoperability conformance suites, AI algorithmic transparency,
 * STRIDE threat modeling, vulnerability management SLAs, and privacy impact assessments.
 *
 * HARD INVARIANTS:
 * - Synthetic test passage NEVER implies bilateral government clearance or production sign-off.
 * - AI remains strictly advisory; autonomous mutation of patient or clinical records is forbidden.
 * - A caller-supplied digest is not treated as verified artifact integrity or a statutory digital signature.
 * - No medical-record retention period is asserted without an authoritative jurisdictional source.
 */

import {
  ExternalInteroperabilityConformanceRecord,
  AIAssuranceRecord,
  CybersecurityAssuranceRecord,
  PrivacyImpactAssessmentRecord,
  InteropProtocolType,
} from '../../domain/postCoreTrack2Types';

class InteropAiSecurityConformanceService {
  private interopRecords: Map<string, ExternalInteroperabilityConformanceRecord> = new Map();
  private aiRecords: Map<string, AIAssuranceRecord> = new Map();
  private cyberRecords: Map<string, CybersecurityAssuranceRecord> = new Map();
  private privacyRecords: Map<string, PrivacyImpactAssessmentRecord> = new Map();

  constructor() {
    this.seedDefaults();
  }

  private seedDefaults(): void {
    const fhirRecord: ExternalInteroperabilityConformanceRecord = {
      id: 'interop-fhir-r4-prototype-plan',
      protocol: 'FHIR_R4',
      specVersion: '4.0.1',
      testCases: [
        {
          id: 'tc-fhir-01',
          protocol: 'FHIR_R4',
          testCode: 'TC-FHIR-PATIENT-BUNDLE',
          description: 'FHIR R4 Patient resource mapping — planned, not executed against an external counterpart',
          standardProfile: 'http://hl7.org/fhir/StructureDefinition/Patient',
          result: 'NOT_RUN',
          payloadErrors: ['No external counterpart endpoint or independent conformance environment is configured.'],
        },
        {
          id: 'tc-fhir-02',
          protocol: 'FHIR_R4',
          testCode: 'TC-FHIR-ENCOUNTER-OFFLINE-SYNC',
          description: 'FHIR R4 Encounter bundle and offline idempotency mapping — planned, not executed',
          standardProfile: 'http://hl7.org/fhir/StructureDefinition/Encounter',
          result: 'NOT_RUN',
          payloadErrors: ['No external counterpart endpoint or independent conformance environment is configured.'],
        },
      ],
      syntheticConformancePassed: false,
      bilateralGovernmentSignoffRecorded: false,
      disclaimer: 'Planning record only. No external conformance test has been run and no bilateral government integration, agreement, accreditation, or production authorization is claimed.',
    };
    this.interopRecords.set(fhirRecord.id, fhirRecord);

    const aiRecord: AIAssuranceRecord = {
      id: 'ai-assurance-not-configured',
      modelIdentifier: 'NOT_CONFIGURED',
      version: 'prototype-not-released',
      clinicalDomain: 'No clinical AI model is configured in this application',
      advisoryOnly: true,
      autonomousMutationAllowed: false,
      clinicianReviewRequired: true,
      offlineDeterministicFallback: false,
      demographicEvaluations: [],
      explainabilityMethod: 'NOT_ASSESSED',
      clinicalSafetySignoff: false,
      disclaimer: 'No clinical model is deployed or clinically validated in this application. Any separate research prototype or local model evaluation is not integrated here and does not constitute clinical validation or safety sign-off.',
    };
    this.aiRecords.set(aiRecord.id, aiRecord);

    const cyberRecord: CybersecurityAssuranceRecord = {
      id: 'cyber-assurance-not-assessed',
      threatModelMethod: 'STRIDE',
      offlineMeshSecurityVerified: false,
      localHubMtlsVerified: false,
      penetrationTestStatus: 'NOT_CONDUCTED',
      rawDigestDistinguishedFromDigitalSignature: false,
      vulnerabilities: [],
    };
    this.cyberRecords.set(cyberRecord.id, cyberRecord);

    const privacyRecord: PrivacyImpactAssessmentRecord = {
      id: 'pia-et-prototype-not-assessed',
      facilityScope: 'NO_SITE_SELECTED — prototype only',
      dataResidencyCountry: 'Ethiopia (intended initial jurisdiction; synthetic demo data only)',
      crossBorderTransferAllowed: false,
      statutoryRetentionYears: null,
      rightToErasureBalancedWithMedicalLegalRetention: false,
      pseudonymizationForSecondaryAnalyticsVerified: false,
      assessmentResult: 'NOT_ASSESSED',
      reviewedByDataOfficer: false,
      assessmentNotes: 'No facility or Data Protection Officer has been appointed. No Ethiopian statutory retention period has been verified. No live patient data is processed by this demo.',
    };
    this.privacyRecords.set(privacyRecord.id, privacyRecord);
  }

  public getInteropRecords(): ExternalInteroperabilityConformanceRecord[] {
    return Array.from(this.interopRecords.values());
  }

  public getAIAssuranceRecords(): AIAssuranceRecord[] {
    return Array.from(this.aiRecords.values());
  }

  public getCybersecurityRecords(): CybersecurityAssuranceRecord[] {
    return Array.from(this.cyberRecords.values());
  }

  public getPrivacyRecords(): PrivacyImpactAssessmentRecord[] {
    return Array.from(this.privacyRecords.values());
  }

  public recordBilateralSignoff(
    interopId: string,
    hasOfficialGovernmentSignoff: boolean,
    officialCertificateNumber?: string
  ): { success: boolean; error?: string } {
    const record = this.interopRecords.get(interopId);
    if (!record) return { success: false, error: 'Interop record not found' };

    // This prototype cannot independently verify official government certificates.
    if (hasOfficialGovernmentSignoff) {
      return {
        success: false,
        error: 'Official government sign-off cannot be recorded by this prototype. A certificate number alone is not verification; keep this state false until an authoritative verification workflow exists.',
      };
    }

    record.bilateralGovernmentSignoffRecorded = hasOfficialGovernmentSignoff;
    return { success: true };
  }

  public validateAIGovernanceInvariants(record: AIAssuranceRecord): {
    valid: boolean;
    violations: string[];
  } {
    const violations: string[] = [];

    if (!record.advisoryOnly) {
      violations.push('AI must be strictly advisory-only (advisoryOnly must be true).');
    }
    if (record.autonomousMutationAllowed) {
      violations.push('Autonomous mutation of clinical state is strictly prohibited.');
    }
    if (!record.clinicianReviewRequired) {
      violations.push('Mandatory clinician review is required for all clinical suggestions.');
    }
    if (record.modelIdentifier !== 'NOT_CONFIGURED' && !record.offlineDeterministicFallback) {
      violations.push('An offline deterministic fallback must be verified before a clinical model can be enabled.');
    }

    return {
      valid: violations.length === 0,
      violations,
    };
  }
}

export const interopAiSecurityConformanceService = new InteropAiSecurityConformanceService();
