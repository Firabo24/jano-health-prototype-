/**
 * Jano Health - Scale Decision Engine & Expansion Gates Service (V24)
 * Fail-closed scale governance. No pilot or scale approval is represented without independent evidence.
 */
import { idbEngine } from '../storage/indexedDbEngine';
import {
  DomainReadinessScorecard,
  ExpansionGateEvaluation,
  ScaleDecisionRecord,
  ExpansionGateScope,
  ScaleDecisionType,
} from '../../domain/v24MultiSiteEvidenceTypes';

export class ScaleDecisionService {
  private scorecards = new Map<string, DomainReadinessScorecard>();
  private gates = new Map<string, ExpansionGateEvaluation>();
  private decisions = new Map<string, ScaleDecisionRecord>();

  public async evaluateScorecard(programId: string): Promise<DomainReadinessScorecard> {
    const blockingReasons = [
      'No independently verified multi-site pilot or real facility deployment exists.',
      'No independently verified site risk assessment or operational evidence is available.',
      'No independently verified multi-site AI evaluation or clinical validation is available.',
      'No verified workforce competency, training, or adoption evidence is available.',
      'No verified data-quality baseline or external interoperability partner connection exists.',
      'Ethiopian regulatory mapping and government approvals remain pending.',
      'Fayda and Ministry of Health integrations are not configured.',
    ];
    const scorecard: DomainReadinessScorecard = {
      technical: 'BLOCKING',
      clinicalWorkflow: 'BLOCKING',
      userAdoption: 'BLOCKING',
      dataQuality: 'BLOCKING',
      aiGovernance: 'BLOCKING',
      operations: 'BLOCKING',
      externalInteroperability: 'BLOCKING',
      blockingReasons,
    };
    this.scorecards.set(programId, scorecard);
    return scorecard;
  }

  public async evaluateExpansionGate(params: {
    programId: string;
    scope: ExpansionGateScope;
    targetCandidateSiteId?: string;
    evaluatorId: string;
    technicalPrerequisites: boolean;
    clinicalSafetyPrerequisites: boolean;
    governancePrerequisites: boolean;
    workforceTrainingPrerequisites: boolean;
  }): Promise<ExpansionGateEvaluation> {
    const scorecard = await this.evaluateScorecard(params.programId);
    const rejectionReasons = [
      ...scorecard.blockingReasons,
      'Expansion and production-pilot gates are disabled in this prototype until independent evidence and external authorization exist.',
    ];
    const gate: ExpansionGateEvaluation = {
      gateId: `gate-${params.scope.toLowerCase()}-${Date.now().toString(16)}`,
      programId: params.programId,
      scope: params.scope,
      targetCandidateSiteId: params.targetCandidateSiteId,
      technicalPrerequisitesSatisfied: false,
      clinicalSafetyPrerequisitesSatisfied: false,
      governancePrerequisitesSatisfied: false,
      workforceTrainingPrerequisitesSatisfied: false,
      status: 'REJECTED',
      rejectionReasons,
      evaluatedBy: params.evaluatorId,
      evaluatedAt: new Date().toISOString(),
    };
    this.gates.set(gate.gateId, gate);
    await idbEngine.put('expansionGateEvaluations', gate);
    return gate;
  }

  public async recordScaleDecision(params: {
    programId: string;
    participatingSiteIds: string[];
    decisionType: ScaleDecisionType;
    evidenceQualitySummary: string;
    unresolvedRiskIds: string[];
    decisionRationale: string;
    conditionsForExpansion?: string[];
    approvingAuthorityName: string;
    approvingAuthorityRole: string;
  }): Promise<ScaleDecisionRecord> {
    if (params.decisionType !== 'HOLD') {
      throw new Error('Only an internal HOLD decision can be recorded in this prototype. Expansion, pilot continuation, and production decisions require independently verified evidence and authorized governance.');
    }
    const scorecard = await this.evaluateScorecard(params.programId);
    const record: ScaleDecisionRecord = {
      decisionId: `dec-scale-hold-${Date.now().toString(16)}`,
      programId: params.programId,
      participatingSiteIds: [],
      decisionType: 'HOLD',
      scorecard,
      evidenceQualitySummary: 'E0_NO_EVIDENCE — no independently verified multi-site evidence is available.',
      unresolvedRiskIds: [],
      decisionRationale: 'Scale remains on HOLD. Synthetic prototype tests do not establish clinical, operational, or regulatory readiness.',
      conditionsForExpansion: scorecard.blockingReasons,
      approvingAuthorityName: 'Jano Health prototype state — no external approval',
      approvingAuthorityRole: 'Internal readiness guard',
      decidedAt: new Date().toISOString(),
      integrityHash: 'NOT_GENERATED',
    };
    this.decisions.set(record.decisionId, record);
    await idbEngine.put('scaleDecisionRecords', record);
    return record;
  }

  public async getDecision(decisionId: string): Promise<ScaleDecisionRecord | null> {
    return this.decisions.get(decisionId) || null;
  }

  public async listDecisions(programId: string): Promise<ScaleDecisionRecord[]> {
    return Array.from(this.decisions.values()).filter((decision) => decision.programId === programId);
  }

  public async listGates(programId: string): Promise<ExpansionGateEvaluation[]> {
    return Array.from(this.gates.values()).filter((gate) => gate.programId === programId);
  }
}

export const scaleDecisionService = new ScaleDecisionService();
