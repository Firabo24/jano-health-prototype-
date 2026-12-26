/**
 * Jano Health - AI Population Intelligence Service
 * Clinical Core V14: Governed Population Summarization, Trend Explanation, and Intelligence Briefs
 * 
 * CRITICAL ARCHITECTURAL INVARIANTS:
 * 1. AI Output ≠ Policy Decision.
 * 2. AI Output ≠ Clinical Order.
 * 3. AI must NOT diagnose outbreaks autonomously.
 * 4. AI must NOT order medicines or change inventory.
 * 5. AI must NOT change clinical records or suppress alerts.
 * 6. Clinician / Intelligence Officer review is strictly required.
 * 7. Every narrative must cite underlying source metrics and time periods.
 */

import {
  AICapability,
  AIRequest,
  AIResponse,
} from '../../domain/aiTypes';
import { RoleType } from '../../domain/types';
import { sha256 } from '../../domain/eventIntegrity';

export interface PopulationAIResult {
  request: AIRequest;
  response: AIResponse;
  citedMetrics: string[];
  scope: string;
  period: string;
  dataCompletenessPercent: number;
  evidenceProvenance: 'SYNTHETIC';
}

export class AIPopulationIntelligenceService {
  private static instance: AIPopulationIntelligenceService;

  private constructor() {}

  public static getInstance(): AIPopulationIntelligenceService {
    if (!AIPopulationIntelligenceService.instance) {
      AIPopulationIntelligenceService.instance = new AIPopulationIntelligenceService();
    }
    return AIPopulationIntelligenceService.instance;
  }

  /**
   * Generates a governed population intelligence summary or brief.
   */
  public async generatePopulationInsight(params: {
    capability: AICapability;
    facilityId: string;
    reportingPeriod: string;
    actorId: string;
    actorRole: RoleType;
    contextMetrics: Record<string, number>;
  }): Promise<PopulationAIResult> {
    const validCapabilities: AICapability[] = [
      'population.summary',
      'population.signal.explain',
      'population.trend.interpret',
      'facility.performance.summary',
      'referral.network.summary',
      'supply.forecast.explain',
      'data.quality.explain',
      'public.health.brief',
    ];

    if (!validCapabilities.includes(params.capability)) {
      throw new Error(`UNAUTHORIZED_CAPABILITY: '${params.capability}' is not a valid population AI capability.`);
    }

    const now = new Date().toISOString();
    const requestId = `ai_req_pop_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
    const responseId = `ai_resp_pop_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;

    const cited = Object.keys(params.contextMetrics);

    const metricSummary = Object.entries(params.contextMetrics)
      .map(([metric, value]) => `${metric}: ${value}`)
      .join('; ') || 'No metric values supplied';

    const narrative = `Prototype-generated summary for ${params.facilityId} during ${params.reportingPeriod}. Caller-supplied values: ${metricSummary}. These values are not connected to an independently verified facility data source and may be synthetic. This output is not an epidemiological finding, confirmed public-health signal, clinical diagnosis, or operational performance report. Source verification and qualified human review are required.`;

    const request: AIRequest = {
      id: requestId,
      capability: params.capability,
      facilityId: params.facilityId,
      clinicianId: params.actorId,
      clinicianName: 'Intelligence Officer',
      clinicianRole: params.actorRole,
      patientId: 'aggregate_population',
      inputDataSummary: `Period: ${params.reportingPeriod}, Scope: ${params.facilityId}, Metrics: ${cited.join(', ')}`,
      requestedAt: now,
      status: 'COMPLETED',
      disclaimerAcknowledged: false,
      clinicianReviewRequired: true,
      isAutonomousMutationAllowed: false,
      provenance: {
        recordedAt: now,
        recordedById: params.actorId,
        facilityId: params.facilityId,
      },
    };

    const response: AIResponse = {
      id: responseId,
      requestId,
      capability: params.capability,
      modelUsed: 'DEMO_TEMPLATE_ENGINE',
      generatedContent: narrative,
      generatedAt: now,
      safetyStatus: 'SAFE_FOR_REVIEW',
      validationFindings: ['No independently verified facility data source is connected; all supplied metrics are treated as synthetic or unverified.'],
      citationSources: cited,
      structuredOutput: {
        summary: narrative,
        citedMetrics: cited,
        period: params.reportingPeriod,
        scope: params.facilityId,
        evidenceProvenance: 'SYNTHETIC',
      },
      provenance: {
        recordedAt: now,
        recordedById: params.actorId,
        facilityId: params.facilityId,
      },
      integrityHash: sha256(narrative),
    };

    return {
      request,
      response,
      citedMetrics: cited,
      scope: params.facilityId,
      period: params.reportingPeriod,
      dataCompletenessPercent: 0,
      evidenceProvenance: 'SYNTHETIC',
    };
  }
}

export const aiPopulationIntelligenceService = AIPopulationIntelligenceService.getInstance();
