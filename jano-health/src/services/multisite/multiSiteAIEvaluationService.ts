/**
 * Jano Health - Multi-Site AI Advisory Evaluation Service (V24)
 * Monitors, compares, and audits advisory-only clinical AI performance across sites.
 * 
 * HARD INVARIANTS:
 * - clinicianReviewRequired: true (AI is strictly advisory)
 * - isAutonomousMutationAllowed: false (No autonomous clinical state changes permitted)
 */

import { idbEngine } from '../storage/indexedDbEngine';
import { MultiSiteAIEvaluation } from '../../domain/v24MultiSiteEvidenceTypes';

export class MultiSiteAIEvaluationService {
  private evaluations: Map<string, MultiSiteAIEvaluation> = new Map();

  constructor() {}

  public async getEvaluation(siteId: string): Promise<MultiSiteAIEvaluation | null> {
    return this.evaluations.get(siteId) || null;
  }

  public async listEvaluations(programId: string): Promise<MultiSiteAIEvaluation[]> {
    return Array.from(this.evaluations.values()).filter((e) => e.programId === programId);
  }

  public async recordEvaluation(
    _params: Omit<MultiSiteAIEvaluation, 'evaluationId' | 'clinicianReviewRequired' | 'isAutonomousMutationAllowed'>
  ): Promise<MultiSiteAIEvaluation> {
    throw new Error('Multi-site AI evaluation recording is disabled. No independently verified multi-site clinical evaluation telemetry is connected to this prototype.');
  }


  /**
   * Asserts and certifies that all pilot sites adhere to the advisory-only AI invariants.
   */
  public async verifyAIGovernanceCompliance(programId: string): Promise<{
    compliant: boolean;
    totalEvaluations: number;
    violations: string[];
  }> {
    const evals = await this.listEvaluations(programId);
    const violations: string[] = [];

    if (evals.length === 0) violations.push('No independently verified multi-site AI evaluation evidence exists.');

    for (const e of evals) {
      if (!e.clinicianReviewRequired) {
        violations.push(`Site ${e.siteId} breached invariant: clinicianReviewRequired is false`);
      }
      if (e.isAutonomousMutationAllowed) {
        violations.push(`Site ${e.siteId} breached invariant: autonomous clinical mutation is enabled`);
      }
    }

    return {
      compliant: false,
      totalEvaluations: evals.length,
      violations,
    };
  }
}

export const multiSiteAIEvaluationService = new MultiSiteAIEvaluationService();
