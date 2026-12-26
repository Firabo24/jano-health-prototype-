/**
 * Jano Health - Real-World Evidence (RWE) Collection & Integrity Service (Clinical Core V23)
 * 
 * Rules:
 * - Captures structured operational and clinical observations.
 * - Strict provenance tagging: PILOT_OBSERVED vs SYNTHETIC vs DERIVED vs EXTERNAL_REFERENCE.
 * - INVARIANT: Synthetic validation data is NEVER represented as pilot-observed real patient evidence.
 * - Every evidence artifact is cryptographically sealed with a SHA-256 integrity hash.
 */

import { idbEngine } from '../storage/indexedDbEngine';
import {
  PilotEvidenceArtifact,
  PilotEvidenceProvenance,
} from '../../domain/v23ControlledPilotTypes';

export class PilotRealWorldEvidenceService {
  private static instance: PilotRealWorldEvidenceService;

  private constructor() {}

  public static getInstance(): PilotRealWorldEvidenceService {
    if (!PilotRealWorldEvidenceService.instance) {
      PilotRealWorldEvidenceService.instance = new PilotRealWorldEvidenceService();
    }
    return PilotRealWorldEvidenceService.instance;
  }

  /**
   * Computes a real SHA-256 digest using the browser Web Crypto API.
   * This is an integrity checksum only; it is not a digital signature,
   * independent verification, or proof that the underlying observation is true.
   */
  private async computeHash(content: string): Promise<string> {
    if (!globalThis.crypto?.subtle) {
      throw new Error('Web Crypto SHA-256 is unavailable in this runtime.');
    }
    const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(content));
    const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
    return `sha256_${hex}`;
  }

  /**
   * Records a structured evidence artifact with verified provenance
   */
  public async recordEvidenceArtifact(
    siteId: string,
    category: PilotEvidenceArtifact['category'],
    provenance: PilotEvidenceProvenance,
    title: string,
    metrics: Record<string, number | string | boolean>,
    recordedBy: string,
    _verifiedAgainstSafetyCase: boolean = false
  ): Promise<PilotEvidenceArtifact> {
    if (provenance !== 'SYNTHETIC') {
      throw new Error('Only SYNTHETIC evidence provenance is supported in this prototype. PILOT_OBSERVED and EXTERNAL_REFERENCE require independently verified evidence ingestion, which is not configured.');
    }

    const artifactId = `rwe-${siteId}-${category.toLowerCase()}-${Date.now()}`;
    const timestamp = new Date().toISOString();

    const rawPayload = JSON.stringify({ artifactId, siteId, category, provenance, title, metrics, timestamp });
    const integrityHash = await this.computeHash(rawPayload);

    const artifact: PilotEvidenceArtifact = {
      artifactId,
      siteId,
      category,
      provenance,
      title,
      metrics,
      recordedAt: timestamp,
      recordedBy,
      integrityHash,
      verifiedAgainstSafetyCase: false,
    };

    await idbEngine.put('pilotEvidenceArtifacts', artifact);
    return artifact;
  }

  /**
   * Lists evidence artifacts for a site, with optional filtering by provenance
   */
  public async listArtifacts(
    siteId?: string,
    provenance?: PilotEvidenceProvenance
  ): Promise<PilotEvidenceArtifact[]> {
    const all = await idbEngine.list<PilotEvidenceArtifact>('pilotEvidenceArtifacts');
    return all.filter((a) => {
      const matchSite = !siteId || a.siteId === siteId;
      const matchProv = !provenance || a.provenance === provenance;
      return matchSite && matchProv;
    });
  }

  /**
   * Recomputes the SHA-256 integrity checksum.
   * A successful result validates byte integrity only, not clinical truth or provenance.
   */
  public async verifyArtifactIntegrity(artifact: PilotEvidenceArtifact): Promise<boolean> {
    try {
      const rawPayload = JSON.stringify({
        artifactId: artifact.artifactId,
        siteId: artifact.siteId,
        category: artifact.category,
        provenance: artifact.provenance,
        title: artifact.title,
        metrics: artifact.metrics,
        timestamp: artifact.recordedAt,
      });
      return (await this.computeHash(rawPayload)) === artifact.integrityHash;
    } catch {
      return false;
    }
  }
}

export const pilotRealWorldEvidenceService = PilotRealWorldEvidenceService.getInstance();
