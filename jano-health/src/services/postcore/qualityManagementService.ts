/**
 * Jano Health — Quality Management System (QMS) & CAPA Service
 * Post-Core Track 1
 *
 * Governs internal software quality objectives, audits, findings,
 * and the complete Corrective and Preventive Action (CAPA) lifecycle:
 * INITIATED -> INVESTIGATION -> ROOT_CAUSE_IDENTIFIED -> ACTION_PLAN_APPROVED -> IMPLEMENTING -> EFFECTIVENESS_VERIFICATION -> CLOSED
 *
 * HARD INVARIANTS:
 * - Quality management records strictly separated from regulatory certification.
 *   The existence of a quality record NEVER implies certification or statutory clearance.
 * - CAPA cannot transition to CLOSED without empirical evidence of verified effectiveness.
 */

import {
  QualityObjective,
  QualityAudit,
  QualityFinding,
  CapaRecord,
  CapaState,
} from '../../domain/postCoreTrack1Types';

export class QualityManagementService {
  private objectives: Map<string, QualityObjective> = new Map();
  private audits: Map<string, QualityAudit> = new Map();
  private capas: Map<string, CapaRecord> = new Map();

  constructor() {
    this.seedBaseline();
  }

  private seedBaseline() {
    // No measured quality objectives, completed audits, or CAPA closures are
    // seeded. Records must be created from actual, reviewable evidence.
  }

  // --- Quality Objectives & Audits ---

  public getAllObjectives(): QualityObjective[] {
    return Array.from(this.objectives.values());
  }

  public getAllAudits(): QualityAudit[] {
    return Array.from(this.audits.values());
  }

  public recordAudit(audit: QualityAudit): void {
    // Invariant: QMS records never claim external regulatory certification
    audit.regulatoryCertificationClaimed = false;
    this.audits.set(audit.auditId, audit);
  }

  // --- CAPA Lifecycle ---

  public getAllCapas(): CapaRecord[] {
    return Array.from(this.capas.values());
  }

  public getCapa(capaId: string): CapaRecord | undefined {
    return this.capas.get(capaId);
  }

  public createCapa(
    input: Omit<CapaRecord, 'state' | 'isEffectivenessVerified' | 'correctiveActions' | 'preventiveActions'>
  ): CapaRecord {
    const capa: CapaRecord = {
      ...input,
      correctiveActions: [],
      preventiveActions: [],
      state: 'INITIATED',
      isEffectivenessVerified: false,
    };
    this.capas.set(capa.capaId, capa);
    return capa;
  }

  public verifyCapaEffectiveness(
    capaId: string,
    evidence: { evidenceReference: string; sha256Digest: string; verifiedBy: string }
  ): { success: boolean; reason?: string } {
    const capa = this.capas.get(capaId);
    if (!capa) return { success: false, reason: 'CAPA not found' };
    if (capa.state !== 'EFFECTIVENESS_VERIFICATION') {
      return { success: false, reason: 'CAPA must be in EFFECTIVENESS_VERIFICATION before effectiveness can be recorded.' };
    }
    if (!evidence.evidenceReference.trim() || !/^([a-f0-9]{64})$/i.test(evidence.sha256Digest) || !evidence.verifiedBy.trim()) {
      return { success: false, reason: 'A non-empty evidence reference, 64-character SHA-256 digest, and verifier ID are required.' };
    }
    capa.effectivenessEmpiricalEvidence = evidence.evidenceReference;
    capa.effectivenessEvidenceRef = evidence.sha256Digest.toLowerCase();
    capa.effectivenessVerifiedBy = evidence.verifiedBy;
    capa.effectivenessVerifiedAt = new Date().toISOString();
    capa.isEffectivenessVerified = true;
    this.capas.set(capaId, capa);
    return { success: true };
  }

  public advanceCapaLifecycle(
    capaId: string,
    targetState: CapaState,
    actorRole: string,
    empiricalEvidence?: string
  ): { success: boolean; capa?: CapaRecord; reason?: string } {
    const capa = this.capas.get(capaId);
    if (!capa) return { success: false, reason: 'CAPA not found' };

    if (empiricalEvidence) {
      // Narrative evidence references are recorded as notes only; they do not
      // establish verified effectiveness or permit CAPA closure.
      capa.effectivenessEmpiricalEvidence = empiricalEvidence;
    }

    // HARD INVARIANT: Cannot CLOSE without verified empirical evidence of effectiveness
    if (targetState === 'CLOSED') {
      if (!capa.isEffectivenessVerified || !capa.effectivenessEmpiricalEvidence || !capa.effectivenessEvidenceRef || !capa.effectivenessVerifiedBy || !capa.effectivenessVerifiedAt) {
        return {
          success: false,
          reason: 'REJECTED: CAPA cannot be closed without empirical verification of effectiveness.',
        };
      }
      capa.closedAt = new Date().toISOString();
      capa.qualityManagerSignOff = actorRole;
    }

    capa.state = targetState;
    this.capas.set(capaId, capa);
    return { success: true, capa };
  }
}

export const qualityManagementService = new QualityManagementService();
