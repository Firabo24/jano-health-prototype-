/**
 * Jano Health - Pilot Go-Live Gate Service (Clinical Core V23)
 * 
 * Strict go-live gate integrating:
 * - V21 Production Hardening (fail-closed, auth, backup, restore drill, DR RPO/RTO)
 * - V22 Clinical Validation & Safety (safety cases, hazards, workflow matrices, AI governance)
 * - V23 Pilot Readiness (training, competency, support coverage, escalation protocol)
 */

import { idbEngine } from '../storage/indexedDbEngine';
import {
  PilotProgram,
  PilotGoLiveGate,
  PilotGoLiveGateCheck,
  PilotLifecyclePhase,
} from '../../domain/v23ControlledPilotTypes';
import { pilotFacilityReadinessService } from './pilotFacilityReadinessService';
import { pilotConfigurationService } from './pilotConfigurationService';

export class PilotGoLiveGateService {
  private static instance: PilotGoLiveGateService;

  private constructor() {}

  public static getInstance(): PilotGoLiveGateService {
    if (!PilotGoLiveGateService.instance) {
      PilotGoLiveGateService.instance = new PilotGoLiveGateService();
    }
    return PilotGoLiveGateService.instance;
  }

  /**
   * Evaluates all go-live criteria for a site and target phase
   */
  public async evaluateGoLiveGate(
    siteId: string,
    targetPhase: PilotLifecyclePhase,
    reviewerId?: string
  ): Promise<PilotGoLiveGate> {
    const gateId = `gate-${siteId}-${targetPhase}`;

    const assessment = await pilotFacilityReadinessService.getLatestAssessment(siteId);
    const site = await idbEngine.get<any>('pilotSites', siteId);
    const program = site ? await idbEngine.get<PilotProgram>('pilotPrograms', site.programId) : null;
    const config = await pilotConfigurationService.getOrCreateSiteConfiguration(siteId);
    const independentlyVerified = assessment?.evidenceProvenance === 'INDEPENDENTLY_VERIFIED' && program?.status === 'ACTIVE';

    const checks: PilotGoLiveGateCheck[] = [
      {
        category: 'INFRASTRUCTURE',
        description: 'Device RAM, local storage, and intranet offline LAN topology verified',
        passed: independentlyVerified && !!assessment?.infrastructure.ramStorageClassOk && !!assessment?.infrastructure.localNetworkOk,
        evidenceRef: assessment ? 'SYNTHETIC_ONLY — no independent facility evidence' : 'MISSING',
      },
      {
        category: 'AUTHENTICATION_RBAC',
        description: 'Multi-role authentication, separation of duties, and least-privilege RBAC active',
        passed: false,
        evidenceRef: 'NOT_CONFIGURED — no independently verified site RBAC evidence',
      },
      {
        category: 'OFFLINE_SYNCHRONIZATION',
        description: 'Offline queue integrity, conflict resolution, and peer synchronization verified',
        passed: false,
        evidenceRef: 'NOT_CONFIGURED — no independently verified site synchronization evidence',
      },
      {
        category: 'BACKUP_AND_RESTORE',
        description: 'Cryptographic SHA-256 backup created and non-destructive dry-run restore drilled',
        passed: false,
        evidenceRef: 'NOT_CONFIGURED — no facility backup/restore drill evidence',
      },
      {
        category: 'DISASTER_RECOVERY',
        description: 'Disaster recovery RPO/RTO targets defined and facility runbook verified',
        passed: false,
        evidenceRef: 'NOT_CONFIGURED — no facility disaster-recovery evidence',
      },
      {
        category: 'CLINICAL_VALIDATION',
        description: 'V22 Clinical validation gates satisfied across active clinical subsystems',
        passed: false,
        evidenceRef: 'NOT_VALIDATED — no clinical validation evidence exists',
      },
      {
        category: 'SAFETY_HAZARD_REVIEW',
        description: 'All 9 core clinical hazard domains reviewed; residual risks documented and accepted',
        passed: false,
        evidenceRef: 'NOT_SIGNED — no independent clinical safety approval exists',
      },
      {
        category: 'LIMITATIONS_DISCLOSURE',
        description: 'Material clinical limitations explicitly recorded and visible in UI workflow',
        passed: false,
        evidenceRef: 'NOT_ACKNOWLEDGED — no facility-level limitation acknowledgement exists',
      },
      {
        category: 'WORKFORCE_TRAINING',
        description: 'Staff initial pilot training completion verified at >= 80% threshold',
        passed: independentlyVerified && !!assessment && assessment.workforce.trainingCompletionRate >= 80,
        evidenceRef: assessment ? 'SYNTHETIC_ONLY — training records not independently verified' : 'MISSING',
      },
      {
        category: 'COMPETENCY_ASSESSMENT',
        description: 'Staff objective clinical workflow competency independently confirmed at >= 80%',
        passed: independentlyVerified && !!assessment && assessment.workforce.competencyVerifiedRate >= 80,
        evidenceRef: assessment ? 'SYNTHETIC_ONLY — competency records not independently verified' : 'MISSING',
      },
      {
        category: 'SUPPORT_AND_ESCALATION',
        description: 'Operational support coverage and emergency incident escalation protocol active',
        passed: false,
        evidenceRef: 'NOT_VERIFIED — no operational support roster is assigned',
      },
      {
        category: 'GOVERNED_CONFIGURATION',
        description: 'Site configuration approved; critical alert suppression strictly disabled',
        passed: false,
        evidenceRef: 'NOT_APPROVED — no facility governance approval exists',
      },
    ];

    checks.push({
      category: 'PILOT_PROGRAM_AUTHORIZATION',
      description: 'A pilot program and facility authorization must be explicitly approved before any live phase.',
      passed: program?.status === 'ACTIVE' && independentlyVerified,
      evidenceRef: program?.status === 'ACTIVE' ? 'INDEPENDENT_VERIFICATION_REQUIRED' : 'PROGRAM_PLANNED_ONLY',
    });

    const failedChecks = checks.filter((c) => !c.passed);
    const isApproved = failedChecks.length === 0;

    const gate: PilotGoLiveGate = {
      gateId,
      siteId,
      targetPhase,
      status: isApproved ? 'APPROVED' : 'BLOCKED',
      checks,
      reviewedBy: reviewerId || 'SYSTEM_GATING_ENGINE',
      reviewedAt: new Date().toISOString(),
      rejectionReasons: failedChecks.map((f) => `[${f.category}] ${f.description}`),
    };

    await idbEngine.put('pilotGoLiveGates', gate);
    return gate;
  }

  /**
   * Retrieves an existing go-live gate
   */
  public async getGate(siteId: string, targetPhase: PilotLifecyclePhase): Promise<PilotGoLiveGate | null> {
    return (await idbEngine.get<PilotGoLiveGate>('pilotGoLiveGates', `gate-${siteId}-${targetPhase}`)) || null;
  }
}

export const pilotGoLiveGateService = PilotGoLiveGateService.getInstance();
