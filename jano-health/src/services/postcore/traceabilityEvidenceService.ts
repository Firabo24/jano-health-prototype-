/**
 * Jano Health — Traceability Matrix & Evidence Artifacts Service
 * Post-Core Track 2
 *
 * Governs bidirectional requirement traceability links, tamper-evident SHA-256 digests,
 * and empirical test observation linkage.
 *
 * HARD INVARIANTS:
 * - Evidence artifacts must maintain tamper-evident SHA-256 digests.
 * - Traceability matrix must identify orphaned requirements that lack verification evidence.
 * - Claims of conformity require direct trace links to automated tests or empirical observation logs.
 */

import {
  TraceabilityMatrix,
  EvidenceArtifact,
  TraceLink,
  AssuranceScopeType,
} from '../../domain/postCoreTrack2Types';

class TraceabilityEvidenceService {
  private artifacts: Map<string, EvidenceArtifact> = new Map();
  private traceLinks: Map<string, TraceLink> = new Map();
  private requirements: Set<string> = new Set();

  constructor() {
    this.seedBaselineEvidence();
  }

  private seedBaselineEvidence(): void {
    // Requirements are seeded as a planning checklist only. No test artifact,
    // external review, verified digest, or traceability link is fabricated.
    const baseRequirements = [
      'REQ-OFFLINE-01: Offline clinical encounter documentation without network',
      'REQ-SAFETY-01: Fail-closed emergency clinical care preservation',
      'REQ-AI-01: Advisory-only behavior and no autonomous state mutation',
      'REQ-SEC-01: Authentication, authorization, and encrypted storage controls',
      'REQ-INTEROP-01: HL7 FHIR R4 Patient/Encounter exchange conformance',
      'REQ-PRIVACY-01: Determine applicable Ethiopian health-data retention and privacy requirements',
    ];
    baseRequirements.forEach((requirement) => this.requirements.add(requirement));
  }

  public getArtifacts(): EvidenceArtifact[] {
    return Array.from(this.artifacts.values());
  }

  public getArtifactById(id: string): EvidenceArtifact | undefined {
    return this.artifacts.get(id);
  }

  public registerEvidenceArtifact(data: {
    title: string;
    scopeType: AssuranceScopeType;
    artifactType: EvidenceArtifact['artifactType'];
    sha256Digest: string;
    collectedBy: string;
    uri: string;
  }): EvidenceArtifact {
    // Validate SHA-256 format
    const isValidSha256 = /^[a-fA-F0-9]{64}$/.test(data.sha256Digest);
    if (!isValidSha256) {
      throw new Error(`Invalid SHA-256 digest format: ${data.sha256Digest}`);
    }

    const id = `ev-${Date.now()}`;
    const artifact: EvidenceArtifact = {
      id,
      title: data.title,
      scopeType: data.scopeType,
      artifactType: data.artifactType,
      sha256Digest: data.sha256Digest,
      collectedAt: new Date().toISOString(),
      collectedBy: data.collectedBy,
      uri: data.uri,
      isTamperEvident: false,
    };

    this.artifacts.set(id, artifact);
    return artifact;
  }

  public addTraceLink(linkData: Omit<TraceLink, 'id' | 'verifiedBy' | 'verifiedAt'>): TraceLink {
    const id = `trace-${Date.now()}`;
    const link: TraceLink = {
      ...linkData,
      id,
    };
    this.traceLinks.set(id, link);
    return link;
  }

  public generateTraceabilityMatrix(programId: string): TraceabilityMatrix {
    const allLinks = Array.from(this.traceLinks.values());
    const coveredReqs = new Set<string>();

    allLinks.forEach((link) => {
      if (link.sourceType === 'REQUIREMENT' && link.verifiedBy && link.verifiedAt) {
        coveredReqs.add(link.sourceId);
      }
    });

    const orphanedReqs: string[] = [];
    this.requirements.forEach((req) => {
      if (!coveredReqs.has(req)) {
        orphanedReqs.push(req);
      }
    });

    const totalRequirements = this.requirements.size;
    const coveredRequirements = coveredReqs.size;
    const completenessPercentage =
      totalRequirements > 0 ? Math.round((coveredRequirements / totalRequirements) * 100) : 100;

    return {
      id: `tm-${programId}-${Date.now()}`,
      programId,
      totalRequirements,
      coveredRequirements,
      traceLinks: allLinks,
      orphanedRequirements: orphanedReqs,
      completenessPercentage,
      generatedAt: new Date().toISOString(),
    };
  }
}

export const traceabilityEvidenceService = new TraceabilityEvidenceService();
