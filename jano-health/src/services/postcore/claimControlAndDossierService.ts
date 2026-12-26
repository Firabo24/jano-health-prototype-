/**
 * Jano Health — Claim Control & Sealed Audit Dossier Service
 * Post-Core Track 2
 *
 * Governs truth-in-advertising, regulatory claim verification states,
 * strict anti-fabrication gates, and fail-closed handling of independent audit dossier requests.
 *
 * HARD INVARIANTS:
 * - Commercial or regulatory claims cannot be SUBSTANTIATED without verifiable empirical artifacts.
 * - Claims of official statutory certification (e.g. "FDA Cleared", "CE Marked") without accredited certificate are marked PROHIBITED.
 * - Independent audit dossiers remain disabled until a verified external assessor and cryptographic signing service are configured.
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
    const claim1: RegulatoryClaimRecord = {
      id: 'claim-offline-01',
      claimText: 'The prototype is designed around offline-capable workflows; no real-facility offline operation has been demonstrated.',
      targetStandardOrRegulation: 'Internal architecture objective — not a certification',
      jurisdiction: 'Ethiopia prototype context',
      state: 'ASPIRATIONAL_UNVERIFIED',
      substantiatingArtifactIds: [],
      auditorComments: 'Local software tests are not evidence of facility-level operation or clinical effectiveness.',
    };

    const claim2: RegulatoryClaimRecord = {
      id: 'claim-iec-62304-alignment',
      claimText: 'Architecture documentation references IEC 62304 concepts; no formal conformity assessment or certification has been completed.',
      targetStandardOrRegulation: 'IEC 62304 — reference only, not a conformity claim',
      jurisdiction: 'International standards reference',
      state: 'ASPIRATIONAL_UNVERIFIED',
      substantiatingArtifactIds: [],
      auditorComments: 'No independent standards assessment or certification is claimed.',
    };

    const claim3: RegulatoryClaimRecord = {
      id: 'claim-fda-unsubstantiated',
      claimText: 'Jano Health is an FDA 510(k) Cleared Medical Device Software.',
      targetStandardOrRegulation: 'US FDA 21 CFR 820 / 510(k)',
      jurisdiction: 'United States',
      state: 'PROHIBITED',
      substantiatingArtifactIds: [],
      prohibitedReason: 'UNSUBSTANTIATED / PROHIBITED CLAIM: No formal 510(k) clearance or formal submission has occurred. Aspirational or untrue regulatory claims are prohibited by quality governance.',
    };

    this.claims.set(claim1.id, claim1);
    this.claims.set(claim2.id, claim2);
    this.claims.set(claim3.id, claim3);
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

    if (data.state === 'SUBSTANTIATED') {
      const verifiedArtifacts = data.substantiatingArtifactIds.map((id) => traceabilityEvidenceService.getArtifactById(id));
      if (verifiedArtifacts.length === 0 || verifiedArtifacts.some((artifact) => !artifact || artifact.verificationStatus !== 'VERIFIED' || !artifact.isTamperEvident)) {
        return { success: false, error: 'INVARIANT VIOLATION: Claims cannot be substantiated without independently verified, tamper-evident evidence artifacts.' };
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

    const hasIndependentAssessor = false; // No independently verified external assessor is configured in this prototype.
    if (!hasIndependentAssessor || program.status !== 'CLOSED') {
      throw new Error('Independent audit dossier generation is disabled: no independently verified external assessor or closed assurance program is available.');
    }

    throw new Error('Independent audit dossier generation requires a verified evidence and cryptographic signing service that is not configured.');
  }
}

export const claimControlAndDossierService = new ClaimControlAndDossierService();
