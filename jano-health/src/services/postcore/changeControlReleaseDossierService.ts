/**
 * Jano Health — Engineering Change Control & Release Dossier Service
 * Post-Core Track 1
 *
 * Governs Engineering Change Orders (ECO / ECN), multi-stakeholder impact assessments,
 * cryptographically sealed Release Evidence Dossiers, and audit inspection readiness.
 *
 * HARD INVARIANTS:
 * - Changes with clinical safety impact require explicit Clinical Safety Officer approval.
 * - Release Evidence Dossiers and Audit Packets must contain a SHA-256 tamper-evident digest.
 * - Mandatory statutory disclaimer: Internal engineering evidence does not constitute
 *   statutory marketing clearance, ISO certification, or medical device license.
 */

import { traceabilityEvidenceService } from './traceabilityEvidenceService';

import {
  EngineeringChangeOrder,
  ReleaseEvidenceDossier,
} from '../../domain/postCoreTrack1Types';

export class ChangeControlReleaseDossierService {
  private changeOrders: Map<string, EngineeringChangeOrder> = new Map();
  private dossiers: Map<string, ReleaseEvidenceDossier> = new Map();

  constructor() {
    this.seedBaseline();
  }

  private seedBaseline() {
    // No approved engineering changes or release dossiers are seeded.
    // Records must be created from actual, reviewable change and CI evidence.
  }

  // --- Change Orders ---

  public getAllChangeOrders(): EngineeringChangeOrder[] {
    return Array.from(this.changeOrders.values());
  }

  public getChangeOrder(id: string): EngineeringChangeOrder | undefined {
    return this.changeOrders.get(id);
  }

  public createChangeOrder(order: EngineeringChangeOrder): { success: boolean; order?: EngineeringChangeOrder; error?: string } {
    // Approval states require explicit evidence references; boolean flags alone are not proof.
    if (
      order.impactAssessment.clinicalSafetyImpact === 'REQUIRES_CLINICAL_SAFETY_OFFICER_SIGN_OFF' &&
      !order.clinicalSafetyOfficerApproved &&
      (order.status === 'APPROVED' || order.status === 'DEPLOYED')
    ) {
      return {
        success: false,
        error: 'REJECTED: Change with clinical safety impact requires explicit Clinical Safety Officer approval.',
      };
    }

    if (order.status === 'APPROVED' || order.status === 'DEPLOYED' || order.status === 'VERIFIED') {
      const requiresCso = order.impactAssessment.clinicalSafetyImpact === 'REQUIRES_CLINICAL_SAFETY_OFFICER_SIGN_OFF';
      const evidenceRefs = [
        ...(requiresCso ? [order.clinicalSafetyOfficerApprovalEvidenceRef] : []),
        order.qualityManagerApprovalEvidenceRef,
        order.engineeringLeadApprovalEvidenceRef,
        ...(order.status === 'VERIFIED' ? [order.verificationEvidenceRef] : []),
      ];
      const evidenceVerified = evidenceRefs.every((ref) => {
        if (!ref) return false;
        const artifact = traceabilityEvidenceService.getArtifactById(ref);
        return Boolean(artifact && artifact.isTamperEvident && artifact.verifiedByAssessorId && artifact.verifiedAt);
      });
      if (
        (requiresCso && !order.clinicalSafetyOfficerApproved) ||
        !order.qualityManagerApproved || !order.engineeringLeadApproved ||
        !order.rollbackPlanDocumented || !evidenceVerified
      ) {
        return {
          success: false,
          error: 'REJECTED: Approval requires evidence references for all required reviewers, a documented rollback plan, and verification evidence before VERIFIED status.',
        };
      }
    }

    this.changeOrders.set(order.changeOrderId, order);
    return { success: true, order };
  }

  // --- Release Dossiers ---

  public getAllDossiers(): ReleaseEvidenceDossier[] {
    return Array.from(this.dossiers.values());
  }

  public getDossier(id: string): ReleaseEvidenceDossier | undefined {
    return this.dossiers.get(id);
  }

  public generateDossier(
    input: Omit<ReleaseEvidenceDossier, 'statutoryDisclaimer' | 'tamperEvidentSha256Digest' | 'dossierSealStatus'>
  ): ReleaseEvidenceDossier {
    const dossier: ReleaseEvidenceDossier = {
      ...input,
      verificationSummary: {
        totalTestAssertions: 0,
        passedTestAssertions: 0,
        failedTestAssertions: 0,
        testSuiteReports: ['No CI execution evidence is linked or independently verified by this service.'],
      },
      residualRiskAcceptance: {
        acceptedBy: 'Not accepted',
        role: 'Not assigned',
        statement: 'No residual clinical or operational risk has been formally accepted.',
      },
      dossierSealStatus: 'NOT_SEALED',
      statutoryDisclaimer:
        'Jano Health internal release-planning draft. Test results and risk acceptance are not verified by this service. This document is not a cryptographic seal, statutory marketing authorization, regulatory clearance, or third-party certification.',
    };
    this.dossiers.set(dossier.dossierId, dossier);
    return dossier;
  }
}

export const changeControlReleaseDossierService = new ChangeControlReleaseDossierService();
