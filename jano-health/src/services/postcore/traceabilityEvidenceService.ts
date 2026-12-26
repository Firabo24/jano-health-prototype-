/**
 * Jano Health — Traceability Matrix & Evidence Artifacts Service
 * Post-Core Track 2
 *
 * Governs bidirectional requirement traceability links and records whether evidence has actually been verified.
 *
 * HARD INVARIANTS:
 * - Caller-supplied digest strings are never treated as verified or tamper-evident.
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
    const baseRequirements = [
      'REQ-OFFLINE-01: Offline clinical encounter documentation without network',
      'REQ-SAFETY-01: Fail-closed emergency clinical care preservation',
      'REQ-AI-01: AI advisory-only mode with zero autonomous state mutation',
      'REQ-SEC-01: Distributed node mTLS authentication and encrypted storage',
      'REQ-INTEROP-01: HL7 FHIR R4 Patient/Encounter export conformance',
      'REQ-PRIVACY-01: Jurisdiction-specific retention policy requires qualified Ethiopian legal review',
    ];

    baseRequirements.forEach((r) => this.requirements.add(r));

    const artifact1: EvidenceArtifact = {
      id: 'ev-software_quality-test-suite',
      title: 'Automated Vitest / Tsx Test Suite Execution Logs',
      scopeType: 'SOFTWARE_QUALITY',
      artifactType: 'AUTOMATED_TEST_RUN',
      sha256Digest: 'NOT_GENERATED',
      collectedAt: '2026-10-01T12:00:00Z',
      collectedBy: 'synthetic-fixture — no CI artifact attached',
      uri: 'NOT_ATTACHED — synthetic evidence fixture only',
      isTamperEvident: false,
      verificationStatus: 'UNVERIFIED',
    };

    const artifact2: EvidenceArtifact = {
      id: 'ev-clinical_safety-test-suite',
      title: 'Clinical Hazard Log & Fail-Closed Emergency Verification Log',
      scopeType: 'CLINICAL_SAFETY',
      artifactType: 'BENCHMARK_OBSERVATION',
      sha256Digest: 'NOT_GENERATED',
      collectedAt: '2026-10-01T13:00:00Z',
      collectedBy: 'synthetic-fixture — no clinical safety review attached',
      uri: 'NOT_ATTACHED — no clinical safety review artifact exists',
      isTamperEvident: false,
      verificationStatus: 'UNVERIFIED',
    };

    this.artifacts.set(artifact1.id, artifact1);
    this.artifacts.set(artifact2.id, artifact2);

    const link1: TraceLink = {
      id: 'trace-link-01',
      sourceId: 'REQ-OFFLINE-01: Offline clinical encounter documentation without network',
      sourceType: 'REQUIREMENT',
      targetId: 'src/services/localRepository.ts',
      targetType: 'CODE',
      relationship: 'REQUIREMENT_TO_DESIGN',
      verificationStatus: 'UNVERIFIED',
    };

    const link2: TraceLink = {
      id: 'trace-link-02',
      sourceId: 'src/services/localRepository.ts',
      sourceType: 'CODE',
      targetId: 'test/offline-architecture.test.ts',
      targetType: 'TEST',
      relationship: 'IMPLEMENTATION_TO_TEST',
      verificationStatus: 'UNVERIFIED',
    };

    const link3: TraceLink = {
      id: 'trace-link-03',
      sourceId: 'REQ-AI-01: AI advisory-only mode with zero autonomous state mutation',
      sourceType: 'REQUIREMENT',
      targetId: 'src/services/intelligenceService.ts',
      targetType: 'CODE',
      relationship: 'REQUIREMENT_TO_DESIGN',
      verificationStatus: 'UNVERIFIED',
    };

    this.traceLinks.set(link1.id, link1);
    this.traceLinks.set(link2.id, link2);
    this.traceLinks.set(link3.id, link3);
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
      verificationStatus: 'UNVERIFIED',
    };

    this.artifacts.set(id, artifact);
    return artifact;
  }

  public addTraceLink(linkData: Omit<TraceLink, 'id' | 'verificationStatus' | 'verifiedBy' | 'verifiedAt'>): TraceLink {
    const id = `trace-${Date.now()}`;
    const link: TraceLink = {
      ...linkData,
      id,
      verificationStatus: 'UNVERIFIED',
    };
    this.traceLinks.set(id, link);
    return link;
  }

  public generateTraceabilityMatrix(programId: string): TraceabilityMatrix {
    const allLinks = Array.from(this.traceLinks.values());
    const coveredReqs = new Set<string>();

    allLinks.forEach((link) => {
      if (link.sourceType === 'REQUIREMENT' && link.verificationStatus === 'VERIFIED') {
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
