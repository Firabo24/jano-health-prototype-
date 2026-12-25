/**
 * Jano Health — Assurance Program & Scope Management Service
 * Post-Core Track 2
 *
 * Governs independent assurance programs across 12 distinct technical/clinical scopes,
 * milestone tracking, and strict closure gating based on empirical evidence.
 *
 * HARD INVARIANTS:
 * - Program status cannot transition to CLOSED without documented closure evidence.
 * - Closure requires all open CRITICAL and MAJOR findings to be fully verified as closed.
 * - Evaluation of one scope does not validate or imply conformity of other scopes.
 */

import {
  AssuranceProgram,
  AssuranceScope,
  AssuranceScopeType,
  AssuranceProgramStatus,
  TRACK2_STATUTORY_DISCLAIMER,
} from '../../domain/postCoreTrack2Types';

export const ALL_ASSURANCE_SCOPES: AssuranceScopeType[] = [
  'SOFTWARE_QUALITY',
  'CLINICAL_SAFETY',
  'CYBERSECURITY',
  'PRIVACY',
  'INTEROPERABILITY',
  'AI_ASSURANCE',
  'DEPLOYMENT',
  'BUSINESS_CONTINUITY',
  'DATA_GOVERNANCE',
  'USABILITY',
  'INFRASTRUCTURE',
  'SUPPLY_CHAIN',
];

class AssuranceProgramService {
  private programs: Map<string, AssuranceProgram> = new Map();

  constructor() {
    this.seedDefaultProgram();
  }

  private seedDefaultProgram(): void {
    const defaultScopes: AssuranceScope[] = ALL_ASSURANCE_SCOPES.map((scopeType) => ({
      id: `scope-${scopeType.toLowerCase()}-01`,
      scopeType,
      title: `${scopeType.replace(/_/g, ' ')} Readiness Scope`,
      objective: `Define evidence required before any ${scopeType} assessment can begin.`,
      boundaries: [`Subsystem: ${scopeType}`, 'Prototype repository only', 'No facility deployment or external service assumed'],
      applicableStandards: [
        scopeType === 'CLINICAL_SAFETY' ? 'ISO 14971 reference only' :
        scopeType === 'CYBERSECURITY' ? 'OWASP ASVS reference only' :
        scopeType === 'INTEROPERABILITY' ? 'HL7 FHIR R4 reference only' :
        scopeType === 'AI_ASSURANCE' ? 'WHO AI health guidance / ISO 42001 reference only' :
        'Relevant standards to be confirmed with qualified reviewers',
      ],
      exclusions: ['No external facility assessment', 'No clinical validation', 'No government or certification-body endorsement'],
      evidenceIds: [],
      status: 'PENDING',
      limitations: 'Planning scope only. No evidence is attached and no independent assessment has started.',
    }));

    const now = new Date().toISOString();
    const program: AssuranceProgram = {
      id: 'prg-et-prototype-assurance-plan',
      programCode: 'AP-ET-PROTOTYPE-PLAN',
      title: 'Jano Health Ethiopia Prototype Assurance Planning Register',
      organizationId: 'org-jano-health-prototype',
      targetRelease: 'prototype-not-released',
      status: 'PLANNED',
      complianceOfficerId: 'UNASSIGNED',
      clinicalSafetyOfficerId: 'UNASSIGNED',
      scopes: defaultScopes,
      milestones: [
        { id: 'ms-01', title: 'Map applicable Ethiopian legal and regulatory requirements', targetDate: 'TBD', status: 'PENDING', deliverables: ['Authoritative legal sources', 'Qualified local legal review'] },
        { id: 'ms-02', title: 'Select and authorize a pilot facility', targetDate: 'TBD', status: 'PENDING', deliverables: ['Facility authorization', 'Named clinical owner'] },
        { id: 'ms-03', title: 'Commission independent technical and clinical safety assessment', targetDate: 'TBD', status: 'PENDING', deliverables: ['Verified evidence pack', 'Independent assessor engagement', 'Clinical safety sign-off'] },
      ],
      createdAt: now,
      updatedAt: now,
      disclaimer: TRACK2_STATUTORY_DISCLAIMER,
    };
    this.programs.set(program.id, program);
  }

  public getPrograms(): AssuranceProgram[] {
    return Array.from(this.programs.values());
  }

  public getProgramById(id: string): AssuranceProgram | undefined {
    return this.programs.get(id);
  }

  public createProgram(data: {
    programCode: string;
    title: string;
    organizationId: string;
    targetRelease: string;
    complianceOfficerId: string;
    clinicalSafetyOfficerId: string;
  }): AssuranceProgram {
    const id = `prg-${Date.now()}`;
    const scopes: AssuranceScope[] = ALL_ASSURANCE_SCOPES.map((scopeType) => ({
      id: `scope-${scopeType.toLowerCase()}-${Date.now()}`,
      scopeType,
      title: `${scopeType.replace(/_/g, ' ')} Scope`,
      objective: `Assessment of ${scopeType}`,
      boundaries: ['Facility scope', 'Offline edge devices'],
      applicableStandards: ['IEC 62304 / ISO 14971 Reference'],
      exclusions: ['External telecommunication infrastructure'],
      evidenceIds: [],
      status: 'PENDING',
      limitations: 'Strictly bounded to declared software versions.',
    }));

    const program: AssuranceProgram = {
      id,
      programCode: data.programCode,
      title: data.title,
      organizationId: data.organizationId,
      targetRelease: data.targetRelease,
      status: 'PLANNED',
      complianceOfficerId: data.complianceOfficerId,
      clinicalSafetyOfficerId: data.clinicalSafetyOfficerId,
      scopes,
      milestones: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      disclaimer: TRACK2_STATUTORY_DISCLAIMER,
    };

    this.programs.set(id, program);
    return program;
  }

  public updateProgramStatus(
    programId: string,
    newStatus: AssuranceProgramStatus,
    options?: {
      closureEvidenceId?: string;
      closureSummary?: string;
      openCriticalFindingsCount?: number;
      openMajorFindingsCount?: number;
    }
  ): { success: boolean; error?: string; program?: AssuranceProgram } {
    const program = this.programs.get(programId);
    if (!program) {
      return { success: false, error: `Assurance program ${programId} not found.` };
    }

    // Closure is deliberately disabled until verified artifacts and an independent assessor registry exist.
    if (newStatus === 'CLOSED') {
      return { success: false, error: 'Closure is disabled in this prototype until independently verified evidence and an appointed external assessor are recorded.' };
    }

    if (newStatus === 'UNDER_REVIEW' && !program.leadAssessorId) {
      return { success: false, error: 'An appointed lead assessor is required before a program can enter independent review.' };
    }

    if (newStatus === 'READY_FOR_REVIEW' && program.scopes.some((scope) => scope.evidenceIds.length === 0)) {
      return { success: false, error: 'Every scope must have linked evidence before the program can be marked ready for review.' };
    }

    if (newStatus === 'CLOSED') {
      if (!options?.closureEvidenceId || !options.closureSummary) {
        return {
          success: false,
          error: 'INVARIANT VIOLATION: Program cannot be marked CLOSED without closureEvidenceId and closureSummary.',
        };
      }
      if ((options.openCriticalFindingsCount ?? 0) > 0 || (options.openMajorFindingsCount ?? 0) > 0) {
        return {
          success: false,
          error: `INVARIANT VIOLATION: Program cannot be CLOSED while open CRITICAL (${options.openCriticalFindingsCount}) or MAJOR (${options.openMajorFindingsCount}) findings remain.`,
        };
      }

      program.closureEvidenceId = options.closureEvidenceId;
      program.closureSummary = options.closureSummary;
      program.closedAt = new Date().toISOString();
    }

    program.status = newStatus;
    program.updatedAt = new Date().toISOString();
    this.programs.set(program.id, program);
    return { success: true, program };
  }

  public updateScopeStatus(
    programId: string,
    scopeId: string,
    status: AssuranceScope['status'],
    limitations?: string
  ): { success: boolean; error?: string; scope?: AssuranceScope } {
    const program = this.programs.get(programId);
    if (!program) return { success: false, error: 'Program not found' };

    const scope = program.scopes.find((s) => s.id === scopeId);
    if (!scope) return { success: false, error: 'Scope not found' };

    scope.status = status;
    if (limitations) {
      scope.limitations = limitations;
    }
    program.updatedAt = new Date().toISOString();
    return { success: true, scope };
  }
}

export const assuranceProgramService = new AssuranceProgramService();
