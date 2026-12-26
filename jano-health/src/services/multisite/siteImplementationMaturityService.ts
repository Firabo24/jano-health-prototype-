/**
 * Jano Health - Site Implementation Maturity Service (V24)
 * Tracks and evaluates multi-dimensional site maturity (Levels 0-5)
 * across workflow adoption, safety adherence, technical stability, data quality, and training.
 */

import { idbEngine } from '../storage/indexedDbEngine';
import {
  SiteImplementationMaturity,
  SiteImplementationMaturityLevel,
} from '../../domain/v24MultiSiteEvidenceTypes';

export class SiteImplementationMaturityService {
  private maturities: Map<string, SiteImplementationMaturity> = new Map();

  constructor() {}

  public async getMaturity(siteId: string): Promise<SiteImplementationMaturity | null> {
    return this.maturities.get(siteId) || null;
  }

  public async listMaturities(): Promise<SiteImplementationMaturity[]> {
    return Array.from(this.maturities.values());
  }

  public async recordMaturityAssessment(
    params: Omit<SiteImplementationMaturity, 'maturityId' | 'assessedAt'>
  ): Promise<SiteImplementationMaturity> {
    const record: SiteImplementationMaturity = {
      ...params,
      currentLevel: 'LEVEL_0_NOT_DEPLOYED',
      workflowAdoptionScore: 0,
      safetyAdherenceScore: 0,
      technicalStabilityScore: 0,
      dataQualityScore: 0,
      trainingMaturityScore: 0,
      gapsIdentified: ['No real facility deployment or independently verified site assessment exists.'],
      assessedBy: 'NOT_VERIFIED',
      evidenceProvenance: 'SYNTHETIC',
      maturityId: `mat-${params.siteId}-${Date.now().toString(16)}`,
      assessedAt: new Date().toISOString(),
      nextMilestonePrerequisites: ['Complete an independently observed facility assessment before any maturity claim.'],
    };
    this.maturities.set(record.siteId, record);
    await idbEngine.put('siteImplementationMaturities', record);
    return record;
  }

  /**
   * Evaluates if a site is ready to progress to a target maturity level
   */
  public async evaluateMaturityProgression(
    siteId: string,
    targetLevel: SiteImplementationMaturityLevel
  ): Promise<{ eligible: boolean; score: number; blockers: string[] }> {
    const current = await this.getMaturity(siteId);
    const blockers = [
      'No independently verified site implementation evidence exists; maturity progression is disabled in this prototype.',
      `Requested target level ${targetLevel} cannot be substantiated from synthetic or missing site evidence.`,
    ];
    if (!current) blockers.unshift('No site maturity profile exists.');
    return { eligible: false, score: 0, blockers };
  }
}

export const siteImplementationMaturityService = new SiteImplementationMaturityService();
