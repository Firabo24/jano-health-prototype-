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
    // No SBOM, build digest, vulnerability review, penetration test, or security sign-off
    // is asserted until source artifacts and an actual assessment are supplied.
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
