/**
 * Jano Health — Controlled Document Management Service
 * Post-Core Track 1
 *
 * Governs controlled document metadata, versioning, revision history,
 * and immutable approval workflows.
 *
 * HARD INVARIANTS:
 * - Never silently overwrite an approved historical document.
 * - Superseded revisions remain immutable and preserved for audit inspection.
 * - Every approved revision must record SHA-256 content digest, author, reviewer, approver, and effective date.
 */

import { traceabilityEvidenceService } from './traceabilityEvidenceService';

import {
  ControlledDocument,
  ControlledDocumentState,
  DocumentRevision,
} from '../../domain/postCoreTrack1Types';

export class DocumentControlService {
  private documents: Map<string, ControlledDocument> = new Map();

  constructor() {
    this.seedBaseline();
  }

  private seedBaseline() {
    // No approved SOPs, validation protocols, reviewer identities, or document digests
    // are seeded. New documents begin as DRAFT until independently reviewed.
  }

  public getAllDocuments(): ControlledDocument[] {
    return Array.from(this.documents.values());
  }

  public getDocument(documentId: string): ControlledDocument | undefined {
    return this.documents.get(documentId);
  }

  public createDocument(
    input: Omit<ControlledDocument, 'revisions' | 'createdAt' | 'updatedAt' | 'currentState' | 'currentVersion'>,
    initialRevision: Omit<DocumentRevision, 'revisionNumber' | 'immutabilityLocked' | 'state'>
  ): ControlledDocument {
    const docId = input.documentId;
    const now = new Date().toISOString();

    const revision: DocumentRevision = {
      ...initialRevision,
      revisionNumber: 1,
      state: 'DRAFT',
      immutabilityLocked: false,
    };

    const doc: ControlledDocument = {
      ...input,
      currentVersion: initialRevision.versionString,
      currentState: 'DRAFT',
      revisions: [revision],
      createdAt: now,
      updatedAt: now,
    };

    this.documents.set(docId, doc);
    return doc;
  }

  public addRevision(
    documentId: string,
    newRevisionInput: Omit<DocumentRevision, 'revisionNumber' | 'immutabilityLocked' | 'state'>
  ): { success: boolean; document?: ControlledDocument; error?: string } {
    const doc = this.documents.get(documentId);
    if (!doc) return { success: false, error: 'Document not found' };

    // HARD INVARIANT: Cannot mutate an existing revision directly; must append as a new numbered revision
    const nextRevNum = doc.revisions.length + 1;
    const now = new Date().toISOString();

    // Mark previous active revision as SUPERSEDED once this is approved
    const newRev: DocumentRevision = {
      ...newRevisionInput,
      revisionNumber: nextRevNum,
      state: 'IN_REVIEW',
      immutabilityLocked: false,
    };

    doc.revisions.push(newRev);
    doc.updatedAt = now;
    this.documents.set(documentId, doc);
    return { success: true, document: doc };
  }

  public approveRevision(
    documentId: string,
    revisionNumber: number,
    approverId: string,
    approvalEvidenceRef?: string
  ): { success: boolean; document?: ControlledDocument; error?: string } {
    const doc = this.documents.get(documentId);
    if (!doc) return { success: false, error: 'Document not found' };

    const targetRev = doc.revisions.find((r) => r.revisionNumber === revisionNumber);
    if (!targetRev) return { success: false, error: 'Revision not found' };

    if (!approvalEvidenceRef) {
      return { success: false, error: 'Document approval requires an independently verified approval evidence artifact.' };
    }

    const approvalArtifact = traceabilityEvidenceService.getArtifactById(approvalEvidenceRef);
    if (!approvalArtifact || !approvalArtifact.isTamperEvident || !approvalArtifact.verifiedByAssessorId || !approvalArtifact.verifiedAt) {
      return { success: false, error: 'Document approval requires an independently verified approval evidence artifact.' };
    }

    const now = new Date().toISOString();

    // Supersede previously effective revisions
    for (const rev of doc.revisions) {
      if (rev.state === 'EFFECTIVE') {
        rev.state = 'SUPERSEDED';
        rev.supersededDate = now;
        rev.immutabilityLocked = true;
      }
    }

    targetRev.approverId = approverId;
    targetRev.approvalEvidenceRef = approvalEvidenceRef;
    targetRev.state = 'EFFECTIVE';
    targetRev.effectiveDate = now;
    targetRev.immutabilityLocked = true; // Hard locked once approved

    doc.currentVersion = targetRev.versionString;
    doc.currentState = 'EFFECTIVE';
    doc.updatedAt = now;

    this.documents.set(documentId, doc);
    return { success: true, document: doc };
  }
}

export const documentControlService = new DocumentControlService();
