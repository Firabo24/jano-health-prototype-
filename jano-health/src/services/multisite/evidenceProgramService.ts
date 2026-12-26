/**
 * Jano Health - Evidence Program Service (V24)
 * Manages multi-site evidence programs, site groups, and independent site enrollments.
 */

import { idbEngine } from '../storage/indexedDbEngine';
import {
  EvidenceProgram,
  PilotSiteGroup,
  SiteEnrollment,
  ProgramMilestone,
  ProgramLifecycleStatus,
} from '../../domain/v24MultiSiteEvidenceTypes';

export class EvidenceProgramService {
  private memoryPrograms: Map<string, EvidenceProgram> = new Map();
  private memoryGroups: Map<string, PilotSiteGroup> = new Map();
  private memoryEnrollments: Map<string, SiteEnrollment> = new Map();
  private memoryMilestones: Map<string, ProgramMilestone> = new Map();

  constructor() {
    this.seedBaseline();
  }

  private seedBaseline(): void {
    const defaultProg: EvidenceProgram = {
      programId: 'prog-jano-ethiopia-demo-v24',
      name: 'Jano Ethiopia Multi-Site Readiness Plan — Synthetic Only',
      protocolNumber: 'JANO-ET-DEMO-2026-001',
      protocolVersion: '0.1.0-demo',
      sponsor: 'Jano Health prototype team — no external sponsor or pilot agreement',
      status: 'PLANNING',
      leadCoordinatorId: 'NOT_ASSIGNED',
      safetyOfficerId: 'NOT_APPOINTED',
      participatingSiteIds: [],
      governanceModel: 'CENTRALIZED_COORDINATION',
      startDate: 'NOT_SCHEDULED',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      integrityHash: 'NOT_GENERATED',
    };
    this.memoryPrograms.set(defaultProg.programId, defaultProg);
  }

  public async getProgram(programId: string): Promise<EvidenceProgram | null> {
    if (programId === 'prog-multisite-east-africa') return null; // Retired fabricated pilot fixture.
    const fromIdb = await idbEngine.get<EvidenceProgram>('evidencePrograms', programId);
    if (fromIdb) return fromIdb;
    return this.memoryPrograms.get(programId) || null;
  }

  public async listPrograms(): Promise<EvidenceProgram[]> {
    const list = Array.from(this.memoryPrograms.values());
    return list;
  }

  public async createProgram(
    input: Omit<EvidenceProgram, 'programId' | 'createdAt' | 'updatedAt' | 'integrityHash'>
  ): Promise<EvidenceProgram> {
    const programId = `prog-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();
    const hash = 'NOT_GENERATED';

    const program: EvidenceProgram = {
      ...input,
      status: 'PLANNING',
      participatingSiteIds: [],
      governanceModel: 'CENTRALIZED_COORDINATION',
      programId,
      createdAt: now,
      updatedAt: now,
      integrityHash: hash,
    };

    this.memoryPrograms.set(programId, program);
    await idbEngine.put('evidencePrograms', program);
    return program;
  }

  public async updateProgramStatus(
    programId: string,
    status: ProgramLifecycleStatus,
    justification: string
  ): Promise<EvidenceProgram> {
    const prog = await this.getProgram(programId);
    if (!prog) throw new Error(`Program not found: ${programId}`);
    if (status === 'ACTIVE' || status === 'COMPLETED') {
      throw new Error('Pilot activation and completion are disabled in this prototype until independently verified facility evidence and external authorization exist.');
    }

    prog.status = status;
    prog.updatedAt = new Date().toISOString();
    prog.integrityHash = 'NOT_GENERATED';

    this.memoryPrograms.set(programId, prog);
    await idbEngine.put('evidencePrograms', prog);
    return prog;
  }

  public async enrollSite(
    programId: string,
    siteId: string,
    facilityName: string,
    governanceLeadId: string,
    enabledModules: string[],
    groupId?: string
  ): Promise<SiteEnrollment> {
    const prog = await this.getProgram(programId);
    if (!prog) throw new Error(`Program not found: ${programId}`);
    throw new Error('Site enrollment is disabled in this prototype. No live pilot facility or external site agreement is configured.');

    const enrollmentId = `enr-${siteId}-${Date.now().toString(36)}`;
    const enrollment: SiteEnrollment = {
      enrollmentId,
      programId,
      siteId,
      facilityName,
      phase: 'PREPARATION',
      groupId,
      enrolledAt: new Date().toISOString(),
      isSuspended: false,
      isLocallyGoverned: true,
      governanceLeadId,
      enabledModules,
    };

    if (!prog.participatingSiteIds.includes(siteId)) {
      prog.participatingSiteIds.push(siteId);
      prog.updatedAt = new Date().toISOString();
      await idbEngine.put('evidencePrograms', prog);
    }

    this.memoryEnrollments.set(enrollmentId, enrollment);
    await idbEngine.put('siteEnrollments', enrollment);
    return enrollment;
  }

  /**
   * INVARIANT: Independent site governance.
   * Suspending a site updates ONLY that site's enrollment, and does NOT suspend
   * other enrolled sites or the overall program.
   */
  public async suspendSite(
    siteId: string,
    reason: string
  ): Promise<SiteEnrollment> {
    const enrollment = Array.from(this.memoryEnrollments.values()).find((e) => e.siteId === siteId);
    if (!enrollment) throw new Error(`Enrollment not found for site: ${siteId}`);

    enrollment.isSuspended = true;
    enrollment.suspensionReason = reason;
    enrollment.suspendedAt = new Date().toISOString();

    this.memoryEnrollments.set(enrollment.enrollmentId, enrollment);
    await idbEngine.put('siteEnrollments', enrollment);
    return enrollment;
  }

  public async resumeSite(siteId: string): Promise<SiteEnrollment> {
    const enrollment = Array.from(this.memoryEnrollments.values()).find((e) => e.siteId === siteId);
    if (!enrollment) throw new Error(`Enrollment not found for site: ${siteId}`);

    enrollment.isSuspended = false;
    delete enrollment.suspensionReason;
    delete enrollment.suspendedAt;

    this.memoryEnrollments.set(enrollment.enrollmentId, enrollment);
    await idbEngine.put('siteEnrollments', enrollment);
    return enrollment;
  }

  public async listSiteEnrollments(programId: string): Promise<SiteEnrollment[]> {
    return Array.from(this.memoryEnrollments.values()).filter((e) => e.programId === programId);
  }

  public async listSiteGroups(programId: string): Promise<PilotSiteGroup[]> {
    return Array.from(this.memoryGroups.values()).filter((g) => g.programId === programId);
  }
}

export const evidenceProgramService = new EvidenceProgramService();
