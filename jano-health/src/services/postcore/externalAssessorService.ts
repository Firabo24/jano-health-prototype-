/**
 * Jano Health — External Assessor & Independence Service
 * Post-Core Track 2
 *
 * Governs external independent assessors, accredited organizations,
 * conflict of interest declarations, and strict independence enforcement.
 *
 * HARD INVARIANTS:
 * - Assessors cannot evaluate components, subsystems, or code they authored.
 * - Assessor with declared conflict of interest cannot perform review without approved mitigation.
 * - Independence status must be explicitly classified and verified.
 */

import { traceabilityEvidenceService } from './traceabilityEvidenceService';

import {
  ExternalAssessor,
  AssessorIndependenceStatus,
  EngagementState,
  AssuranceScopeType,
} from '../../domain/postCoreTrack2Types';

class ExternalAssessorService {
  private assessors: Map<string, ExternalAssessor> = new Map();

  constructor() {
    this.seedDefaultAssessors();
  }

  private seedDefaultAssessors(): void {
    // No external assessor has been appointed. Do not seed fictitious people,
    // credentials, accreditation bodies, contracts, or independence claims.
  }

  public getAssessors(): ExternalAssessor[] {
    return Array.from(this.assessors.values());
  }

  public getAssessorById(id: string): ExternalAssessor | undefined {
    return this.assessors.get(id);
  }

  public registerAssessor(data: {
    fullName: string;
    organizationName: string;
    accreditationBody?: string;
    credentials: string[];
    specialties: AssuranceScopeType[];
    independenceStatus: AssessorIndependenceStatus;
    declaredConflict: boolean;
    conflictDetails?: string;
    authoredComponentIds?: string[];
    independenceEvidenceRef?: string;
  }): ExternalAssessor {
    const id = `assessor-${Date.now()}`;
    const assessor: ExternalAssessor = {
      id,
      fullName: data.fullName,
      organizationName: data.organizationName,
      accreditationBody: data.accreditationBody,
      credentials: data.credentials,
      specialties: data.specialties,
      independenceStatus: data.independenceStatus === 'INDEPENDENT_THIRD_PARTY' && data.independenceEvidenceRef?.trim()
        ? 'INDEPENDENT_THIRD_PARTY'
        : 'AFFILIATED_DISCLOSED',
      conflictOfInterest: {
        declared: data.declaredConflict,
        details: data.conflictDetails,
        approvedByComplianceOfficer: !data.declaredConflict, // Requires explicit sign-off if declared
      },
      engagementState: 'PLANNED',
      contractStartDate: new Date().toISOString().split('T')[0],
      authoredComponentIds: data.authoredComponentIds || [],
      independenceEvidenceRef: data.independenceEvidenceRef?.trim() || undefined,
    };

    this.assessors.set(id, assessor);
    return assessor;
  }

  public checkEvaluationEligibility(
    assessorId: string,
    targetComponentId: string,
    targetScope: AssuranceScopeType
  ): { eligible: boolean; rejectionReason?: string } {
    const assessor = this.assessors.get(assessorId);
    if (!assessor) {
      return { eligible: false, rejectionReason: 'Assessor not registered.' };
    }

    // HARD INVARIANT: Assessor cannot evaluate components they authored
    if (assessor.authoredComponentIds.includes(targetComponentId)) {
      return {
        eligible: false,
        rejectionReason: `INVARIANT VIOLATION: Conflict of interest! Assessor ${assessor.fullName} authored component ${targetComponentId} and cannot evaluate their own work.`,
      };
    }

    // Conflict of interest check
    if (assessor.conflictOfInterest.declared && !assessor.conflictOfInterest.approvedByComplianceOfficer) {
      return {
        eligible: false,
        rejectionReason: 'Assessor has unapproved conflict of interest; review cannot proceed without compliance sign-off.',
      };
    }

    // Independence evidence must be explicitly referenced; self-declared status alone is insufficient.
    const independenceArtifact = assessor.independenceEvidenceRef
      ? traceabilityEvidenceService.getArtifactById(assessor.independenceEvidenceRef)
      : undefined;
    if (assessor.independenceStatus !== 'INDEPENDENT_THIRD_PARTY' || !independenceArtifact || !independenceArtifact.isTamperEvident || !independenceArtifact.verifiedByAssessorId || !independenceArtifact.verifiedAt) {
      return { eligible: false, rejectionReason: 'Independence evidence is not present as an independently verified artifact.' };
    }

    // Independence verification
    if (assessor.independenceStatus === 'NON_INDEPENDENT_PROHIBITED') {
      return {
        eligible: false,
        rejectionReason: 'Assessor is classified as NON_INDEPENDENT_PROHIBITED for third-party assurance.',
      };
    }

    // A planned or uncontracted assessor is not eligible to perform an assessment.
    if (assessor.engagementState !== 'ACTIVE' && assessor.engagementState !== 'CONTRACTED') {
      return { eligible: false, rejectionReason: 'Assessor engagement is not active or contracted.' };
    }

    // Specialty alignment
    if (!assessor.specialties.includes(targetScope)) {
      return {
        eligible: false,
        rejectionReason: `Assessor is not certified or specialized in scope ${targetScope}.`,
      };
    }

    return { eligible: true };
  }

  public updateEngagementState(assessorId: string, newState: EngagementState): boolean {
    const assessor = this.assessors.get(assessorId);
    if (!assessor) return false;
    if (newState === 'ACTIVE' || newState === 'CONTRACTED') {
      const artifact = assessor.independenceEvidenceRef ? traceabilityEvidenceService.getArtifactById(assessor.independenceEvidenceRef) : undefined;
      if (assessor.independenceStatus !== 'INDEPENDENT_THIRD_PARTY' || !artifact || !artifact.isTamperEvident || !artifact.verifiedByAssessorId || !artifact.verifiedAt) return false;
    }
    assessor.engagementState = newState;
    return true;
  }
}

export const externalAssessorService = new ExternalAssessorService();
