/**
 * Jano Health — Cybersecurity Evidence, SBOM & Provenance Service
 * Post-Core Track 1
 *
 * Governs software bill of materials (SBOM), vulnerability disclosure tracking,
 * and empirical build provenance.
 *
 * HARD INVARIANTS:
 * - Raw cryptographic digests (e.g. SHA-256) are strictly distinguished from legal/statutory
 *   digital signatures or PKI certificate authorities.
 * - Zero claims of certified compliance without verifiable external audit artifacts.
 */

import {
  CybersecurityEvidenceRecord,
  SbomComponent,
  VulnerabilityRecord,
} from '../../domain/postCoreTrack1Types';

export class CybersecurityEvidenceService {
  private evidenceRecords: Map<string, CybersecurityEvidenceRecord> = new Map();

  constructor() {
    this.seedBaseline();
  }

  private seedBaseline() {
    // No SBOM, build digest, penetration test, or independent security sign-off has been generated.
    // The empty record prevents synthetic values from being mistaken for security evidence.
    const record: CybersecurityEvidenceRecord = {
      recordId: 'cyber-evidence-not-assessed',
      buildDigestSha256: 'NOT_GENERATED',
      rawDigestDistinguishedFromDigitalSignature: true,
      pkiSignaturePresent: false,
      sbomComponents: [],
      vulnerabilities: [],
      penetrationTestingCompleted: false,
      securityOfficerSignOff: 'NOT_SIGNED — no independent security review has been completed',
      timestamp: new Date().toISOString(),
    };

    this.evidenceRecords.set(record.recordId, record);
  }

  public getCybersecurityEvidence(id: string): CybersecurityEvidenceRecord | undefined {
    return this.evidenceRecords.get(id);
  }

  public getAllEvidenceRecords(): CybersecurityEvidenceRecord[] {
    return Array.from(this.evidenceRecords.values());
  }

  public registerVulnerability(recordId: string, vuln: VulnerabilityRecord): boolean {
    const rec = this.evidenceRecords.get(recordId);
    if (!rec) return false;
    rec.vulnerabilities.push(vuln);
    return true;
  }
}

export const cybersecurityEvidenceService = new CybersecurityEvidenceService();
