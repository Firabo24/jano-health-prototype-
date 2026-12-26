/**
 * Jano Health - Cross-Site Risk, Incident Correlation & Configuration Drift Service (V24)
 * Aggregates program-level risks, correlates cross-site incident patterns,
 * and detects configuration drift against golden baselines.
 */

import { idbEngine } from '../storage/indexedDbEngine';
import {
  ProgramRiskRegisterEntry,
  CrossSiteIncidentCorrelation,
  MultiSiteConfigurationDrift,
  ConfigDriftClassification,
  CrossSitePatternStatus,
} from '../../domain/v24MultiSiteEvidenceTypes';

export class CrossSiteRiskService {
  private risks: Map<string, ProgramRiskRegisterEntry> = new Map();
  private correlations: Map<string, CrossSiteIncidentCorrelation> = new Map();
  private drifts: Map<string, MultiSiteConfigurationDrift> = new Map();

  constructor() {}

  // --- Program Risks ---
  public async registerRisk(
    params: Omit<ProgramRiskRegisterEntry, 'riskId'>
  ): Promise<ProgramRiskRegisterEntry> {
    const risk: ProgramRiskRegisterEntry = {
      ...params,
      riskId: `risk-${Date.now().toString(16)}`,
    };
    this.risks.set(risk.riskId, risk);
    await idbEngine.put('programRiskRegisters', risk);
    return risk;
  }

  public async listRisks(programId: string): Promise<ProgramRiskRegisterEntry[]> {
    return Array.from(this.risks.values()).filter((r) => r.programId === programId);
  }

  // --- Cross-Site Incident Correlation ---
  public async correlateIncidents(
    params: Omit<CrossSiteIncidentCorrelation, 'correlationId' | 'updatedAt'>
  ): Promise<CrossSiteIncidentCorrelation> {
    const correlation: CrossSiteIncidentCorrelation = {
      ...params,
      correlationId: `corr-${Date.now().toString(16)}`,
      updatedAt: new Date().toISOString(),
    };
    this.correlations.set(correlation.correlationId, correlation);
    await idbEngine.put('crossSiteIncidentCorrelations', correlation);
    return correlation;
  }

  public async listCorrelations(programId: string): Promise<CrossSiteIncidentCorrelation[]> {
    return Array.from(this.correlations.values()).filter((c) => c.programId === programId);
  }

  // --- Configuration Drift ---
  public async recordConfigurationDrift(
    params: Omit<MultiSiteConfigurationDrift, 'driftId'>
  ): Promise<MultiSiteConfigurationDrift> {
    const drift: MultiSiteConfigurationDrift = {
      ...params,
      driftId: `drift-${Date.now().toString(16)}`,
    };
    this.drifts.set(drift.driftId, drift);
    await idbEngine.put('multiSiteConfigurationDrifts', drift);
    return drift;
  }

  public async listDrifts(programId: string): Promise<MultiSiteConfigurationDrift[]> {
    return Array.from(this.drifts.values()).filter((d) => d.programId === programId);
  }

  public async getUnresolvedSafetyRisks(programId: string): Promise<ProgramRiskRegisterEntry[]> {
    return Array.from(this.risks.values()).filter(
      (r) =>
        r.programId === programId &&
        (r.severity === 'MAJOR' || r.severity === 'CATASTROPHIC') &&
        r.status === 'OPEN'
    );
  }
}

export const crossSiteRiskService = new CrossSiteRiskService();
