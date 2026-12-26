/**
 * Jano Health — Real-Site Deployment & Site Acceptance Testing (SAT) Service
 * Post-Core Track 1
 *
 * Governs actual facility deployments, rugged hardware topologies,
 * empirical deployment activity evidence, and formal 17-category SAT workflows.
 *
 * HARD INVARIANTS:
 * - A deployment cannot be marked REAL/ACTIVATED without verified empirical activity evidence.
 * - A site cannot be marked ACCEPTED when mandatory criteria remain failed,
 *   unless explicitly conditionally accepted by authorized governance with documented justification.
 */

import {
  RealSiteDeployment,
  RealSiteDeploymentState,
  SiteAcceptancePlan,
  SiteAcceptanceCriterion,
  SatCategory,
  DeploymentTopologyType,
} from '../../domain/postCoreTrack1Types';

export class RealSiteDeploymentService {
  private deployments: Map<string, RealSiteDeployment> = new Map();
  private satPlans: Map<string, SiteAcceptancePlan> = new Map();

  constructor() {
    this.seedBaseline();
  }

  private seedBaseline() {
    // Synthetic planning fixture only — no real facility deployment exists.
    const depId = 'dep-site-shambu-demo-01';
    const siteDeployment: RealSiteDeployment = {
      deploymentId: depId,
      organizationId: 'org-jano-ethiopia-demo',
      facilityId: 'fac-shambu-demo-hc',
      siteName: 'Shambu Demonstration Health Centre — Synthetic Site Scenario',
      jurisdiction: 'Horo Guduru Wollega Zone, Ethiopia — prototype scenario only',
      deploymentVersion: '2.5.0-demo',
      databaseVersion: 25,
      configurationVersion: 'cfg-shambu-demo-v25',
      topology: 'NOT_CONFIGURED',
      hardwareSpec: {
        deviceCount: 0,
        primaryHardware: 'No site hardware provisioned — synthetic scenario only',
        batteryBackupPresent: false,
        localNetworkType: 'NOT_CONFIGURED',
      },
      enabledModules: [],
      enabledAiCapabilities: [],
      externalIntegrations: [],
      responsiblePersonnel: {
        siteLead: 'Not appointed — no live site deployment',
        deploymentEngineer: 'Not appointed — no live site deployment',
        clinicalSafetyOfficer: 'Not appointed — no live site deployment',
        qualityManager: 'Not appointed — no live site deployment',
      },
      state: 'PLANNED',
      hasEmpiricalActivityEvidence: false,
      activityEvidenceArtifacts: [],
      plannedDate: '',
      handoverNotes: 'No site deployment, activation, or handover has occurred. Synthetic planning fixture only.',
    };

    this.deployments.set(depId, siteDeployment);

    // SAT template is pending; no site acceptance testing has been performed.
    const satPlan: SiteAcceptancePlan = {
      planId: `sat-${depId}`,
      deploymentId: depId,
      facilityId: 'fac-shambu-demo-hc',
      softwareVersion: '2.5.0-demo',
      configurationVersion: 'cfg-shambu-demo-v25',
      overallStatus: 'IN_PROGRESS',
      criteria: this.generateStandardSatCriteria(),
    };

    this.satPlans.set(satPlan.planId, satPlan);
  }

  public generateStandardSatCriteria(): SiteAcceptanceCriterion[] {
    const categories: SatCategory[] = [
      'IDENTITY',
      'ENCOUNTER',
      'CLINICAL',
      'LABORATORY',
      'RADIOLOGY',
      'MEDICATION',
      'PHARMACY',
      'EMERGENCY',
      'REFERRAL',
      'OFFLINE',
      'SYNCHRONIZATION',
      'SECURITY',
      'INTEROPERABILITY',
      'BACKUP',
      'RESTORE',
      'REPORTING',
      'AI_GOVERNANCE',
    ];

    return categories.map((cat, idx) => ({
      criterionId: `crit-sat-${idx + 1}-${cat.toLowerCase()}`,
      category: cat,
      title: `${cat} Acceptance Verification`,
      description: `Formal verification of ${cat} subsystem operating according to clinical and offline specifications.`,
      isMandatory: true,
      expectedResult: `Subsystem operates reliably without data loss and complies with fail-closed requirements.`,
      observedResult: 'Not assessed — no real facility evidence supplied.',
      status: 'PENDING',
    }));
  }

  // --- Real-Site Deployment CRUD & Lifecycle ---

  public getDeployment(deploymentId: string): RealSiteDeployment | undefined {
    return this.deployments.get(deploymentId);
  }

  public getAllDeployments(): RealSiteDeployment[] {
    return Array.from(this.deployments.values());
  }

  public createDeployment(
    input: Omit<RealSiteDeployment, 'state' | 'hasEmpiricalActivityEvidence' | 'activityEvidenceArtifacts'>
  ): RealSiteDeployment {
    const deployment: RealSiteDeployment = {
      ...input,
      state: 'PLANNED',
      hasEmpiricalActivityEvidence: false,
      activityEvidenceArtifacts: [],
    };
    this.deployments.set(deployment.deploymentId, deployment);
    return deployment;
  }

  public advanceDeploymentLifecycle(
    deploymentId: string,
    targetState: RealSiteDeploymentState,
    actorId: string,
    evidenceArtifact?: string
  ): { success: boolean; deployment?: RealSiteDeployment; reason?: string } {
    const dep = this.deployments.get(deploymentId);
    if (!dep) {
      return { success: false, reason: 'Deployment not found' };
    }

    if (evidenceArtifact) {
      dep.activityEvidenceArtifacts.push(evidenceArtifact);
      dep.hasEmpiricalActivityEvidence = true;
    }

    // Prototype safety gate: live site lifecycle transitions are disabled until real evidence and governance controls are connected.
    if (targetState !== 'PLANNED') {
      return { success: false, reason: 'REJECTED: This prototype cannot approve, verify, activate, monitor, hand over, or close a real facility deployment. The site remains PLANNED.' };
    }

    // HARD INVARIANT: Cannot ACTIVATE without empirical activity evidence
    if (targetState === 'ACTIVATED' && !dep.hasEmpiricalActivityEvidence) {
      return {
        success: false,
        reason: 'REJECTED: Real-site activation requires empirical deployment activity evidence artifacts.',
      };
    }

    // HARD INVARIANT: Cannot HANDOVER or CLOSE without passing or conditionally accepted SAT
    if (targetState === 'HANDED_OVER' || targetState === 'CLOSED') {
      const satPlan = this.satPlans.get(`sat-${deploymentId}`);
      if (!satPlan || (satPlan.overallStatus !== 'PASSED' && satPlan.overallStatus !== 'CONDITIONALLY_ACCEPTED')) {
        return {
          success: false,
          reason: 'REJECTED: Handover/Closure requires verified Site Acceptance Testing (SAT) completion.',
        };
      }
      if (targetState === 'HANDED_OVER') {
        dep.handedOverDate = new Date().toISOString();
      }
      if (targetState === 'CLOSED') {
        dep.closedDate = new Date().toISOString();
      }
    }

    if (targetState === 'ACTIVATED') {
      dep.activatedDate = new Date().toISOString();
    }

    dep.state = targetState;
    this.deployments.set(deploymentId, dep);
    return { success: true, deployment: dep };
  }

  // --- Site Acceptance Testing ---

  public getSatPlan(planId: string): SiteAcceptancePlan | undefined {
    return this.satPlans.get(planId);
  }

  public getAllSatPlans(): SiteAcceptancePlan[] {
    return Array.from(this.satPlans.values());
  }

  public recordCriterionResult(
    planId: string,
    criterionId: string,
    result: {
      status: 'PASSED' | 'FAILED' | 'CONDITIONALLY_ACCEPTED';
      observedResult: string;
      testerId: string;
      evidenceArtifact?: string;
      deviationNotes?: string;
      conditionalApprovalJustification?: string;
      conditionalApproverId?: string;
    }
  ): { success: boolean; error?: string } {
    const plan = this.satPlans.get(planId);
    if (!plan) return { success: false, error: 'SAT Plan not found' };

    const crit = plan.criteria.find((c) => c.criterionId === criterionId);
    if (!crit) return { success: false, error: 'Criterion not found' };

    if (result.status === 'PASSED' || result.status === 'CONDITIONALLY_ACCEPTED') {
      return { success: false, error: 'SAT acceptance is disabled in this prototype. Passing criteria require independently verified evidence from a real facility.' };
    }

    if (result.status === 'CONDITIONALLY_ACCEPTED') {
      if (!result.conditionalApprovalJustification || !result.conditionalApproverId) {
        return {
          success: false,
          error: 'Conditional acceptance requires documented justification and authorized approver ID.',
        };
      }
      crit.conditionalApprovalJustification = result.conditionalApprovalJustification;
      crit.conditionalApproverId = result.conditionalApproverId;
    }

    crit.status = result.status;
    crit.observedResult = result.observedResult;
    crit.testerId = result.testerId;
    crit.testedAt = new Date().toISOString();
    crit.evidenceArtifact = result.evidenceArtifact;
    crit.deviationNotes = result.deviationNotes;

    this.recalculatePlanStatus(plan);
    return { success: true };
  }

  private recalculatePlanStatus(plan: SiteAcceptancePlan) {
    const hasFailedMandatory = plan.criteria.some((c) => c.isMandatory && c.status === 'FAILED');
    const hasPending = plan.criteria.some((c) => c.status === 'PENDING');
    const hasConditional = plan.criteria.some((c) => c.status === 'CONDITIONALLY_ACCEPTED');

    if (hasFailedMandatory) {
      plan.overallStatus = 'FAILED';
    } else if (hasPending) {
      plan.overallStatus = 'IN_PROGRESS';
    } else if (hasConditional) {
      plan.overallStatus = 'CONDITIONALLY_ACCEPTED';
    } else {
      plan.overallStatus = 'PASSED';
    }
  }
}

export const realSiteDeploymentService = new RealSiteDeploymentService();
