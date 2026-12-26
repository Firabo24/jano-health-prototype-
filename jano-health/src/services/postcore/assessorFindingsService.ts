/**
 * Jano Health — Assessor Findings & Non-Conformity Management Service
 * Post-Core Track 2
 *
 * Governs external assessor findings, root-cause analyses, CAPA remediations,
 * reassessments, and strict clinical safety sign-off requirements.
 *
 * HARD INVARIANTS:
 * - Findings affecting clinical safety CANNOT be closed without explicit sign-off by a Clinical Safety Officer.
 * - Software engineer who remediated a finding cannot verify closure; independent assessor must re-verify.
 * - Open CRITICAL or MAJOR findings block program closure.
 */

import { externalAssessorService } from './externalAssessorService';
import { traceabilityEvidenceService } from './traceabilityEvidenceService';
import {
  AssessorFinding,
  FindingSeverity,
  FindingStatus,
  AssuranceScopeType,
} from '../../domain/postCoreTrack2Types';

class AssessorFindingsService {
  private findings: Map<string, AssessorFinding> = new Map();

  constructor() {
    this.seedDefaultFindings();
  }

  private seedDefaultFindings(): void {
    // No independent assessor findings exist until an assessor is formally appointed
    // and records a finding against a specific assurance program.
  }

  public getFindings(programId?: string): AssessorFinding[] {
    const list = Array.from(this.findings.values());
    if (programId) {
      return list.filter((f) => f.programId === programId);
    }
    return list;
  }

  public getFindingById(id: string): AssessorFinding | undefined {
    return this.findings.get(id);
  }

  public raiseFinding(data: {
    programId: string;
    scopeType: AssuranceScopeType;
    assessorId: string;
    findingCode: string;
    severity: FindingSeverity;
    title: string;
    description: string;
    standardClause?: string;
    affectsClinicalSafety: boolean;
  }): AssessorFinding {
    const id = `fnd-${Date.now()}`;
    const raisingAssessor = externalAssessorService.getAssessorById(data.assessorId);
    if (!raisingAssessor || !['ACTIVE', 'CONTRACTED'].includes(raisingAssessor.engagementState) || raisingAssessor.independenceStatus !== 'INDEPENDENT_THIRD_PARTY' || !raisingAssessor.independenceEvidenceRef) {
      throw new Error('A finding can only be raised by an appointed external assessor with recorded independence evidence.');
    }

    const finding: AssessorFinding = {
      id,
      programId: data.programId,
      scopeType: data.scopeType,
      assessorId: data.assessorId,
      findingCode: data.findingCode,
      severity: data.severity,
      title: data.title,
      description: data.description,
      standardClause: data.standardClause,
      affectsClinicalSafety: data.affectsClinicalSafety,
      status: 'RAISED',
      raisedAt: new Date().toISOString(),
    };

    this.findings.set(id, finding);
    return finding;
  }

  public submitRemediation(
    findingId: string,
    data: {
      rootCause: string;
      remediationPlan: string;
      remediationArtifactId: string;
      remediatedBy: string;
    }
  ): { success: boolean; error?: string; finding?: AssessorFinding } {
    const finding = this.findings.get(findingId);
    if (!finding) return { success: false, error: 'Finding not found' };

    finding.rootCause = data.rootCause;
    finding.remediationPlan = data.remediationPlan;
    finding.remediationArtifactId = data.remediationArtifactId;
    finding.remediatedBy = data.remediatedBy;
    finding.remediatedAt = new Date().toISOString();
    finding.status = 'REMEDIATION_EXECUTED';

    return { success: true, finding };
  }

  public verifyAndCloseFinding(
    findingId: string,
    data: {
      assessorId: string;
      reassessmentNotes: string;
      csoSignoff?: {
        officerId: string;
        officerName: string;
        approved: boolean;
        authorizationEvidenceRef?: string;
      };
    }
  ): { success: boolean; error?: string; finding?: AssessorFinding } {
    const finding = this.findings.get(findingId);
    if (!finding) return { success: false, error: 'Finding not found' };

    const assessorEligibility = externalAssessorService.checkEvaluationEligibility(
      data.assessorId,
      finding.id,
      finding.scopeType
    );
    if (!assessorEligibility.eligible) {
      return { success: false, error: assessorEligibility.rejectionReason || 'Assessor is not eligible for this review.' };
    }

    // HARD INVARIANT: Remediator cannot verify their own finding
    if (finding.remediatedBy && finding.remediatedBy === data.assessorId) {
      return {
        success: false,
        error: 'INVARIANT VIOLATION: Separation of duties! The developer who remediated the finding cannot verify its closure.',
      };
    }

    // HARD INVARIANT: Clinical safety findings require Clinical Safety Officer sign-off
    if (finding.affectsClinicalSafety) {
      const csoArtifact = data.csoSignoff?.authorizationEvidenceRef
        ? traceabilityEvidenceService.getArtifactById(data.csoSignoff.authorizationEvidenceRef)
        : undefined;
      if (!data.csoSignoff || !data.csoSignoff.approved || !csoArtifact || !csoArtifact.isTamperEvident || !csoArtifact.verifiedByAssessorId || !csoArtifact.verifiedAt) {
        return {
          success: false,
          error: 'INVARIANT VIOLATION: Clinical safety finding CANNOT be closed without formal sign-off from a Clinical Safety Officer.',
        };
      }
      finding.clinicalSafetyOfficerSignoff = {
        officerId: data.csoSignoff.officerId,
        officerName: data.csoSignoff.officerName,
        authorizationEvidenceRef: data.csoSignoff.authorizationEvidenceRef,
        signedAt: new Date().toISOString(),
        approved: true,
      };
    }

    finding.reassessedByAssessorId = data.assessorId;
    finding.reassessmentNotes = data.reassessmentNotes;
    finding.status = 'VERIFIED_CLOSED';
    finding.closedAt = new Date().toISOString();

    return { success: true, finding };
  }

  public getOpenBlockingFindingsCount(programId: string): { critical: number; major: number } {
    const findings = this.getFindings(programId);
    let critical = 0;
    let major = 0;

    findings.forEach((f) => {
      if (f.status !== 'VERIFIED_CLOSED') {
        if (f.severity === 'CRITICAL') critical++;
        if (f.severity === 'MAJOR') major++;
      }
    });

    return { critical, major };
  }
}

export const assessorFindingsService = new AssessorFindingsService();
