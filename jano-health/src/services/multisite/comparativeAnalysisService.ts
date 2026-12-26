/**
 * Jano Health - Comparative Analysis Engine Service (V24)
 * Fail-closed descriptive analysis. Synthetic inputs are never promoted to observed site evidence.
 */
import { idbEngine } from '../storage/indexedDbEngine';
import {
  PilotMetricObservation,
  NormalizedMetricMeasurement,
  ComparativeAnalysis,
} from '../../domain/v24MultiSiteEvidenceTypes';

export class ComparativeAnalysisService {
  private observations = new Map<string, PilotMetricObservation>();
  private measurements = new Map<string, NormalizedMetricMeasurement>();
  private analyses = new Map<string, ComparativeAnalysis>();

  public async recordObservation(input: Omit<PilotMetricObservation, 'observationId'>): Promise<PilotMetricObservation> {
    const observation: PilotMetricObservation = {
      ...input,
      observationId: `obs-synthetic-${Date.now().toString(36)}`,
      provenance: {
        ...input.provenance,
        collectionSource: 'SYNTHETIC_INPUT',
        collectorId: 'NOT_VERIFIED',
        dataHash: 'NOT_GENERATED',
        evidenceProvenance: 'SYNTHETIC',
      },
    };
    this.observations.set(observation.observationId, observation);
    await idbEngine.put('pilotMetricObservations', observation);
    return observation;
  }

  public async normalizeMeasurement(
    observationId: string,
    _normalizationBasis: 'PER_100_ENCOUNTERS' | 'PER_ACTIVE_CLINICIAN' | 'PER_DEVICE_DAY' | 'PER_1000_HOURS',
    _scalingFactor = 1.0,
    _caveats: string[] = []
  ): Promise<NormalizedMetricMeasurement> {
    const obs = this.observations.get(observationId);
    if (!obs) throw new Error(`Observation not found: ${observationId}`);
    if (obs.provenance.evidenceProvenance !== 'INDEPENDENTLY_VERIFIED') {
      throw new Error('Normalization is disabled for synthetic observations. Independently verified source data is required.');
    }
    throw new Error('No independently verified normalization pipeline is configured in this prototype.');
  }

  public async executeComparativeAnalysis(
    programId: string,
    metricId: string,
    analysisType: 'SITE_A_VS_SITE_B' | 'BASELINE_VS_PILOT' | 'BEFORE_AFTER_CHANGE' | 'OFFLINE_VS_CONNECTED',
    baseEntityId: string,
    comparisonEntityId: string,
    _baseValue: number | null,
    _comparisonValue: number,
    _sampleSize: number,
    analystId: string
  ): Promise<ComparativeAnalysis> {
    const analysis: ComparativeAnalysis = {
      analysisId: `cmp-anl-unassessed-${Date.now().toString(36)}`,
      programId,
      metricId,
      analysisType,
      baseEntityId,
      comparisonEntityId,
      comparabilityStatus: 'INSUFFICIENT_DATA',
      baseValue: 0,
      comparisonValue: 0,
      absoluteDifference: 0,
      relativeDifferencePercent: 0,
      trend: 'NO_COMPARISON',
      interpretation: 'INSUFFICIENT_DATA',
      nonCausalDisclaimer: 'No independently verified site observations or baseline data are available. No performance comparison or causal interpretation is made.',
      missingDataRate: 1,
      sampleSize: 0,
      statisticalAssumptions: ['No verified observations available; caller-supplied values are not accepted as site evidence.'],
      analystId,
      analyzedAt: new Date().toISOString(),
      integrityHash: 'NOT_GENERATED',
    };
    this.analyses.set(analysis.analysisId, analysis);
    await idbEngine.put('comparativeAnalyses', analysis);
    return analysis;
  }

  public async getAnalysis(analysisId: string): Promise<ComparativeAnalysis | null> {
    const fromIdb = await idbEngine.get<ComparativeAnalysis>('comparativeAnalyses', analysisId);
    if (fromIdb) return fromIdb;
    return this.analyses.get(analysisId) || null;
  }

  public async listAnalyses(programId: string): Promise<ComparativeAnalysis[]> {
    return Array.from(this.analyses.values()).filter((analysis) => analysis.programId === programId);
  }

  public async listObservations(programId: string, siteId?: string): Promise<PilotMetricObservation[]> {
    const list = Array.from(this.observations.values()).filter((observation) => observation.programId === programId);
    return siteId ? list.filter((observation) => observation.siteId === siteId) : list;
  }
}

export const comparativeAnalysisService = new ComparativeAnalysisService();
