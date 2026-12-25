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
    // Planning placeholder only. No facility has been selected, authorized, or deployed.
    const depId = 'dep-et-prototype-planning-01';
    const siteDeployment: RealSiteDeployment = {
      deploymentId: depId,
      organizationId: 'org-jano-health-prototype',
      facilityId: 'facility-not-selected',
      siteName: 'Ethiopia pilot facility — not selected (synthetic planning record)',
      jurisdiction: 'Ethiopia — region and facility pending partner selection; no deployment authorization',
      deploymentVersion: 'prototype-not-released',
      databaseVersion: 25,
      configurationVersion: 'planning-template-v1',
      topology: 'FACILITY_LOCAL_HUB',
      hardwareSpec: {
        deviceCount: 0,
        primaryHardware: 'Not selected — hardware procurement and site survey pending',
        batteryBackupPresent: false,
        localNetworkType: 'LOCAL_WIFI',
      },
      enabledModules: [],
      enabledAiCapabilities: [],
      externalIntegrations: [],
      responsiblePersonnel: {
        siteLead: 'Unassigned — no facility owner appointed',
        deploymentEngineer: 'Unassigned — no deployment team appointed',
        clinicalSafetyOfficer: 'Unassigned — no Clinical Safety Officer appointed',
        qualityManager: 'Unassigned — no QMS owner appointed',
      },
      state: 'PLANNED',
      hasEmpiricalActivityEvidence: false,
      activityEvidenceArtifacts: [],
    };

    this.deployments.set(depId, siteDeployment);

    // A SAT plan is a checklist template, not an executed or approved site test.
    const satPlan: SiteAcceptancePlan = {
      planId: `sat-${depId}`,
      deploymentId: depId,
      facilityId: 'facility-not-selected',
      softwareVersion: 'prototype-not-released',
      configurationVersion: 'planning-template-v1',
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
      return {
        success: false,
        reason: 'REJECTED: A free-text artifact ID is not verified empirical evidence. This prototype has no evidence-verification registry; activation remains blocked.',
      };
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

    // Site SAT is not executable until an authorized facility and verified evidence workflow exist.
    // Local automated tests are tracked separately and cannot be promoted to on-site acceptance.
    return {
      success: false,
      error: 'SAT execution is blocked: no facility is selected or authorized, and no verified on-site evidence workflow is configured.',
    };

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
