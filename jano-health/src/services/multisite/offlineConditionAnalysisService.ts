/**
 * Jano Health - Offline Condition Analysis Service (V24)
 * Analyzes multi-site performance under real-world disconnected operations,
 * store pressure, sync latency, and local conflict resolution.
 */

import { idbEngine } from '../storage/indexedDbEngine';
import { OfflineConditionAnalysis } from '../../domain/v24MultiSiteEvidenceTypes';

export class OfflineConditionAnalysisService {
  private analyses: Map<string, OfflineConditionAnalysis> = new Map();

  constructor() {}

  public async getAnalysis(siteId: string): Promise<OfflineConditionAnalysis | null> {
    return this.analyses.get(siteId) || null;
  }

  public async listAnalyses(): Promise<OfflineConditionAnalysis[]> {
    return Array.from(this.analyses.values());
  }

  public async recordOfflineAnalysis(
    _params: Omit<OfflineConditionAnalysis, 'analysisId'>
  ): Promise<OfflineConditionAnalysis> {
    throw new Error('Offline performance analysis is disabled until independently verified facility telemetry is connected. No offline hours, sync latency, or resilience score is asserted by this prototype.');
  }
}

export const offlineConditionAnalysisService = new OfflineConditionAnalysisService();
