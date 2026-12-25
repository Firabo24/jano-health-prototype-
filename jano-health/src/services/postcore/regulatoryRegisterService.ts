/**
 * Jano Health — External Requirements & Regulatory Evidence Register Service
 * Post-Core Track 1
 *
 * Governs tracking of external standards, jurisdictional guidelines,
 * applicability assessments, and empirical compliance evidence vs documented gaps.
 *
 * HARD INVARIANTS:
 * - Do not claim compliance without verifiable empirical evidence.
 * - Software quality/validation evidence NEVER constitutes statutory marketing clearance,
 *   government licensing, CE Mark, or official ISO accreditation.
 * - Unsubstantiated requirements must remain UNASSESSED or GAP_IDENTIFIED.
 */

import {
  ExternalRequirement,
  RequirementApplicability,
  ComplianceEvidenceStatus,
} from '../../domain/postCoreTrack1Types';

export class RegulatoryRegisterService {
  private requirements: Map<string, ExternalRequirement> = new Map();

  constructor() {
    this.seedBaseline();
  }

  private seedBaseline() {
    const requirements: ExternalRequirement[] = [
      {
        requirementId: 'req-et-health-data-governance-source-pending',
        sourceAuthority: 'Authoritative Ethiopian source not yet identified',
        jurisdiction: 'Federal Democratic Republic of Ethiopia',
        publicationVersion: 'Not verified',
        requirementSection: 'Not mapped to an authoritative Ethiopian provision',
        requirementText: 'No statutory obligation is asserted in this placeholder. Identify and map applicable Ethiopian requirements for health-data privacy, medical-record retention, digital health, national identity, and interoperability with qualified local legal review before any pilot or production deployment.',
        applicability: 'UNDER_EVALUATION',
        applicabilityRationale: 'Ethiopia is the intended initial jurisdiction; no qualified legal review or authoritative citation has been recorded.',
        evidenceStatus: 'UNASSESSED',
        internalEvidenceLinks: [],
        knownGaps: ['No authoritative Ethiopian legal citation linked.', 'No qualified Ethiopian legal review completed.', 'No retention period or data-protection interpretation approved.'],
        reviewedBy: 'Not reviewed — no qualified reviewer assigned',
        lastReviewedAt: 'Not reviewed',
        disclaimer: 'Research placeholder only. Not legal advice and not a statement of Ethiopian legal compliance.',
      },
      {
        requirementId: 'req-who-digital-health-interop',
        sourceAuthority: 'World Health Organization (WHO)',
        jurisdiction: 'Global technical reference',
        publicationVersion: 'Reference version not independently checked',
        requirementSection: 'Terminology and interoperability — clause mapping pending',
        requirementText: 'Consider relevant WHO digital-health guidance and international terminology standards when designing interoperability. No conformity, endorsement, or implementation completeness is asserted.',
        applicability: 'UNDER_EVALUATION',
        applicabilityRationale: 'Potentially relevant to product architecture; no independent standards mapping or conformance assessment has been completed.',
        evidenceStatus: 'UNASSESSED',
        internalEvidenceLinks: [],
        knownGaps: ['No independent standards mapping.', 'No external conformance testing.', 'No WHO endorsement or approval.'],
        reviewedBy: 'Not reviewed — no qualified reviewer assigned',
        lastReviewedAt: 'Not reviewed',
        disclaimer: 'Technical reference only. Does not constitute WHO endorsement or certification.',
      },
      {
        requirementId: 'req-iso-14971-clinical-risk',
        sourceAuthority: 'International Organization for Standardization (ISO)',
        jurisdiction: 'International standard reference',
        publicationVersion: 'ISO 14971:2019 — reference only; current edition to be confirmed',
        requirementSection: 'Risk-management clause mapping pending independent review',
        requirementText: 'Use ISO 14971 as a reference when establishing a future medical-device risk-management process. No compliance, certification, or clinical safety validation is asserted.',
        applicability: 'UNDER_EVALUATION',
        applicabilityRationale: 'Potentially relevant to a clinical software risk-management framework; no independent review or formal clinical safety sign-off has occurred.',
        evidenceStatus: 'UNASSESSED',
        internalEvidenceLinks: [],
        knownGaps: ['No independent clinical risk-management audit.', 'No appointed Clinical Safety Officer sign-off.', 'No clinical validation or site acceptance evidence.'],
        reviewedBy: 'Not reviewed — no qualified reviewer assigned',
        lastReviewedAt: 'Not reviewed',
        disclaimer: 'Reference only. Does not constitute ISO certification or third-party conformity assessment.',
      },
    ];
    requirements.forEach((requirement) => this.requirements.set(requirement.requirementId, requirement));
  }

  public getAllRequirements(): ExternalRequirement[] {
    return Array.from(this.requirements.values());
  }

  public getRequirement(id: string): ExternalRequirement | undefined {
    return this.requirements.get(id);
  }

  public registerRequirement(
    req: Omit<ExternalRequirement, 'disclaimer'>
  ): ExternalRequirement {
    // HARD INVARIANT: Always attach mandatory statutory disclaimer
    const requirement: ExternalRequirement = {
      ...req,
      disclaimer: 'Internal engineering evidence tracking only. Does not constitute regulatory clearance, certification, or legal representation.',
    };

    // HARD INVARIANT: Cannot claim THIRD_PARTY_AUDITED without verified external links
    if (requirement.evidenceStatus === 'THIRD_PARTY_AUDITED') {
      requirement.evidenceStatus = 'GAP_IDENTIFIED';
      requirement.knownGaps.push('Third-party audit status cannot be verified by this prototype; attach an independently verifiable certificate before making this claim.');
    }

    this.requirements.set(requirement.requirementId, requirement);
    return requirement;
  }

  public updateRequirementAssessment(
    requirementId: string,
    updates: {
      applicability?: RequirementApplicability;
      evidenceStatus?: ComplianceEvidenceStatus;
      evidenceLinks?: string[];
      knownGaps?: string[];
      reviewedBy: string;
    }
  ): { success: boolean; requirement?: ExternalRequirement; error?: string } {
    const req = this.requirements.get(requirementId);
    if (!req) return { success: false, error: 'Requirement not found' };

    if (updates.applicability) req.applicability = updates.applicability;
    if (updates.evidenceStatus) req.evidenceStatus = updates.evidenceStatus;
    if (updates.evidenceLinks) req.internalEvidenceLinks = updates.evidenceLinks;
    if (updates.knownGaps) req.knownGaps = updates.knownGaps;
    req.reviewedBy = updates.reviewedBy;
    req.lastReviewedAt = new Date().toISOString();

    // HARD INVARIANT: Cannot claim third-party audit without verifiable links
    if (req.evidenceStatus === 'THIRD_PARTY_AUDITED') {
      req.evidenceStatus = 'GAP_IDENTIFIED';
      req.knownGaps.push('Third-party audit status cannot be verified by this prototype; attach an independently verifiable certificate before making this claim.');
    }

    this.requirements.set(requirementId, req);
    return { success: true, requirement: req };
  }
}

export const regulatoryRegisterService = new RegulatoryRegisterService();
