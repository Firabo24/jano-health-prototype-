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
      overallStatus: 'PENDING',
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

  public getSatPlan(planId: string): SiteAcceptancePlan | undefined {
    return this.satPlans.get(planId);
  }

  public getAllSatPlans(): SiteAcceptancePlan[] {
    return Array.from(this.satPlans.values());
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
    targetState: RealSiteDeployment['state'],
    _actorId: string,
    _evidenceArtifact?: string
  ): { success: boolean; reason?: string; deployment?: RealSiteDeployment } {
    const dep = this.deployments.get(deploymentId);
    if (!dep) return { success: false, reason: 'Deployment not found' };
    if (targetState === 'PLANNED') return { success: true, deployment: dep };
    return {
      success: false,
      reason: 'Deployment lifecycle advancement is disabled. No facility is selected or authorized, and this prototype has no independently verified site-evidence workflow.',
    };
  }

  public recordCriterionResult(
    planId: string,
    criterionId: string,
    _result: {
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
    if (!plan.criteria.some((criterion) => criterion.criterionId === criterionId)) {
      return { success: false, error: 'Criterion not found' };
    }

    return {
      success: false,
      error: 'SAT execution is blocked: no facility is selected or authorized, and no verified on-site evidence workflow is configured. Local automated tests cannot be promoted to site acceptance.',
    };
  }

}

export const realSiteDeploymentService = new RealSiteDeploymentService();
