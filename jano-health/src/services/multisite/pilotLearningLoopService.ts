/**
 * Jano Health - Pilot Learning Loop Service (V24)
 * Governs the evidence-based improvement cycle across pilot sites:
 * OBSERVE -> ANALYZE -> REVIEW -> DECIDE -> CHANGE -> REVALIDATE -> MEASURE
 * Prevents unverified changes from impacting clinical safety.
 */

import { idbEngine } from '../storage/indexedDbEngine';
import {
  PilotLearningRecord,
  LearningLoopPhase,
} from '../../domain/v24MultiSiteEvidenceTypes';

export class PilotLearningLoopService {
  private records: Map<string, PilotLearningRecord> = new Map();

  constructor() {}

  public async getLearningRecord(learningId: string): Promise<PilotLearningRecord | null> {
    return this.records.get(learningId) || null;
  }

  public async listLearningRecords(programId: string): Promise<PilotLearningRecord[]> {
    return Array.from(this.records.values()).filter((r) => r.programId === programId);
  }

  public async createLearningRecord(
    params: Omit<PilotLearningRecord, 'learningId' | 'createdAt' | 'updatedAt'>
  ): Promise<PilotLearningRecord> {
    const now = new Date().toISOString();
    const record: PilotLearningRecord = {
      ...params,
      phase: 'OBSERVE',
      evidenceReferenceIds: [],
      revalidationStatus: 'PENDING',
      postChangeMeasurementId: undefined,
      evidenceProvenance: 'SYNTHETIC',
      analysisFindings: 'Not assessed — no independently verified site evidence is available.',
      decisionRationale: 'No real-world pilot or site observations are connected to this prototype.',
      learningId: `lrn-${Date.now().toString(16)}`,
      createdAt: now,
      updatedAt: now,
    };

    this.records.set(record.learningId, record);
    await idbEngine.put('pilotLearningRecords', record);
    return record;
  }

  public async advancePhase(
    learningId: string,
    nextPhase: LearningLoopPhase,
    actorId: string,
    updates: Partial<PilotLearningRecord> = {}
  ): Promise<PilotLearningRecord> {
    const existing = await this.getLearningRecord(learningId);
    if (!existing) {
      throw new Error(`Learning record ${learningId} not found`);
    }

    // Safety constraint: Cannot jump to MEASURE without REVALIDATE being VALIDATED
    if (nextPhase === 'MEASURE' && (existing.revalidationStatus !== 'VALIDATED' || existing.evidenceProvenance !== 'INDEPENDENTLY_VERIFIED')) {
      throw new Error('Cannot advance to MEASURE phase: independently verified real-site evidence and revalidation are required; synthetic prototype records cannot authorize measurement.');
    }

    const updated: PilotLearningRecord = {
      ...existing,
      ...updates,
      phase: nextPhase,
      responsibleLeadId: actorId,
      evidenceProvenance: 'SYNTHETIC',
      updatedAt: new Date().toISOString(),
    };

    this.records.set(updated.learningId, updated);
    await idbEngine.put('pilotLearningRecords', updated);
    return updated;
  }
}

export const pilotLearningLoopService = new PilotLearningLoopService();
