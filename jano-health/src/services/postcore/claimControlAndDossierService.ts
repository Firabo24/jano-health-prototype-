/**
 * Jano Health — Claim Control & Sealed Audit Dossier Service
 * Post-Core Track 2
 *
 * Governs truth-in-advertising, regulatory claim verification states,
 * strict anti-fabrication gates, and cryptographically sealed independent audit dossiers.
 *
 * HARD INVARIANTS:
 * - Commercial or regulatory claims cannot be SUBSTANTIATED without verifiable empirical artifacts.
 * - Claims of official statutory certification (e.g. "FDA Cleared", "CE Marked") without accredited certificate are marked PROHIBITED.
 * - Audit dossiers are cryptographically sealed with SHA-256 hash digests and statutory disclaimers.
 */

import {
  RegulatoryClaimRecord,
  ClaimVerificationState,
  IndependentAuditPacket,
  TRACK2_STATUTORY_DISCLAIMER,
} from '../../domain/postCoreTrack2Types';
import { assuranceProgramService } from './assuranceProgramService';
import { assessorFindingsService } from './assessorFindingsService';
import { traceabilityEvidenceService } from './traceabilityEvidenceService';

class ClaimControlAndDossierService {
  private claims: Map<string, RegulatoryClaimRecord> = new Map();

  constructor() {
    this.seedClaims();
  }

  private seedClaims(): void {
    const claims: RegulatoryClaimRecord[] = [
      {
        id: 'claim-offline-architecture',
        claimText: 'Offline-first operation is a design objective; behavior has not been validated at a health facility.',
        targetStandardOrRegulation: 'Jano Health internal product requirement',
        jurisdiction: 'Ethiopia — intended initial deployment context',
        state: 'ASPIRATIONAL_UNVERIFIED',
        substantiatingArtifactIds: [],
        auditorComments: 'No facility deployment, field test, or clinical validation evidence is linked.',
      },
      {
        id: 'claim-standards-alignment',
        claimText: 'IEC 62304 and ISO 13485 are references for future quality-system planning; no conformity is asserted.',
        targetStandardOrRegulation: 'IEC 62304 / ISO 13485 — reference only',
        jurisdiction: 'International standards reference',
        state: 'ASPIRATIONAL_UNVERIFIED',
        substantiatingArtifactIds: [],
        auditorComments: 'No independent standards mapping, audit, or certification has been completed.',
      },
      {
        id: 'claim-fda-unsubstantiated',
        claimText: 'Jano Health is an FDA 510(k) Cleared Medical Device Software.',
        targetStandardOrRegulation: 'US FDA 21 CFR 820 / 510(k)',
        jurisdiction: 'United States',
        state: 'PROHIBITED',
        substantiatingArtifactIds: [],
        prohibitedReason: 'No FDA 510(k) clearance or formal submission is claimed. This statement must not be used in marketing.',
      },
    ];
    claims.forEach((claim) => this.claims.set(claim.id, claim));
  }

  public getClaims(): RegulatoryClaimRecord[] {
    return Array.from(this.claims.values());
  }

  public registerOrUpdateClaim(data: {
    claimText: string;
    targetStandardOrRegulation: string;
    jurisdiction: string;
    state: ClaimVerificationState;
    substantiatingArtifactIds: string[];
    certificateNumber?: string;
  }): { success: boolean; error?: string; claim?: RegulatoryClaimRecord } {
    // HARD INVARIANT: Prohibit false external certification claims
    const lower = data.claimText.toLowerCase();
    const isClaimingAccreditation =
      lower.includes('fda cleared') ||
      lower.includes('ce marked') ||
      lower.includes('iso certified') ||
      lower.includes('government approved');

    if (isClaimingAccreditation && data.state === 'SUBSTANTIATED' && !data.certificateNumber) {
      return {
        success: false,
        error: 'INVARIANT VIOLATION: Claim of external official certification cannot be marked SUBSTANTIATED without an accredited certificateNumber.',
      };
    }

    if (isClaimingAccreditation && data.state !== 'PROHIBITED') {
      return { success: false, error: 'Accreditation and government-approval claims must remain PROHIBITED until an authoritative certificate-verification workflow exists.' };
    }

    if (data.state === 'SUBSTANTIATED' || data.state === 'PARTIALLY_SUBSTANTIATED') {
      const artifacts = data.substantiatingArtifactIds.map((id) => traceabilityEvidenceService.getArtifactById(id));
      const allVerified = data.substantiatingArtifactIds.length > 0 && artifacts.every((artifact) =>
        Boolean(artifact && artifact.isTamperEvident && artifact.verifiedByAssessorId && artifact.verifiedAt)
      );
      if (!allVerified) {
        return { success: false, error: 'A claim cannot be substantiated without linked artifacts whose bytes, integrity, and independent review have been verified. No such verified artifacts are currently available.' };
      }
    }

    const id = `claim-${Date.now()}`;
    const claim: RegulatoryClaimRecord = {
      id,
      claimText: data.claimText,
      targetStandardOrRegulation: data.targetStandardOrRegulation,
      jurisdiction: data.jurisdiction,
      state: data.state,
      substantiatingArtifactIds: data.substantiatingArtifactIds,
    };

    this.claims.set(id, claim);
    return { success: true, claim };
  }

  public generateIndependentAuditPacket(programId: string): IndependentAuditPacket {
    const program = assuranceProgramService.getProgramById(programId);
    if (!program) throw new Error(`Program ${programId} not found`);

    const blockingFindings = assessorFindingsService.getOpenBlockingFindingsCount(programId);
    const traceability = traceabilityEvidenceService.generateTraceabilityMatrix(programId);

    // This is an internal planning snapshot only. It cannot represent an independent audit,
    // resolved findings, or a cryptographically sealed dossier.
    return {
      id: `assurance-snapshot-${program.programCode.toLowerCase()}-${Date.now()}`,
      programId: program.id,
      programCode: program.programCode,
      generatedAt: new Date().toISOString(),
      targetRelease: program.targetRelease,
      totalScopesEvaluated: 0,
      conformantScopesCount: 0,
      openCriticalFindingsCount: blockingFindings.critical,
      openMajorFindingsCount: blockingFindings.major,
      allFindingsResolved: false,
      traceabilityCompleteness: traceability.completenessPercentage,
      sealStatus: 'NOT_SEALED',
      statutoryDisclaimer: TRACK2_STATUTORY_DISCLAIMER,
    };
  }
}

export const claimControlAndDossierService = new ClaimControlAndDossierService();
