/**
 * Jano Health — First-Site Deployment Readiness & Go-Live Execution Service
 * Post-Core Track 3
 *
 * Governs the First-Site Dossier, Reality Audit Capability Matrix, 5-Domain Facility Readiness,
 * 15-Phase Deployment Plan, 17-Category SAT Verification, and Human-Authorized Go/No-Go Decisions.
 *
 * HARD INVARIANTS:
 * - If no real facility has been authorized, site selection defaults to SITE_NOT_SELECTED.
 * - Software tests in local/lab environments NEVER count as facility on-site acceptance.
 * - AI remains strictly advisory (clinicianReviewRequired = true, isAutonomousMutationAllowed = false).
 * - Emergency triage and critical care workflows cannot be disabled.
 * - Live activation requires explicit authorized human decision and real on-site verification.
 * - Exact 362 IndexedDB stores baseline preserved.
 */

import {
  FirstSiteDossier,
  SiteSelectionState,
  CapabilityAuditItem,
  FacilityReadinessAssessment,
  DeploymentPhaseItem,
  SatTestCaseExecution,
  SatCategory,
  ClinicalSafetyOfflineGate,
  ProductionSecurityGate,
  TrainingSupportPlan,
  OperationalMetricDefinition,
  GoNoGoDecisionDossier,
  GoNoGoOutcome,
  FirstSiteDeploymentReadinessPackage,
  TRACK3_STATUTORY_DISCLAIMER,
} from '../../domain/postCoreTrack3Types';

class FirstSiteReadinessService {
  private dossier: FirstSiteDossier;
  private capabilityMatrix: CapabilityAuditItem[] = [];
  private deploymentPlan: DeploymentPhaseItem[] = [];
  private satExecutions: SatTestCaseExecution[] = [];
  private readinessAssessment: FacilityReadinessAssessment;
  private trainingPlan: TrainingSupportPlan;
  private operationalMetrics: OperationalMetricDefinition[] = [];
  private decisionDossier: GoNoGoDecisionDossier;

  constructor() {
    this.dossier = this.initializeDefaultDossier();
    this.initializeCapabilityMatrix();
    this.initializeDeploymentPlan();
    this.initializeSatExecutions();
    this.readinessAssessment = this.initializeReadinessAssessment();
    this.trainingPlan = this.initializeTrainingPlan();
    this.initializeOperationalMetrics();
    this.decisionDossier = this.initializeDefaultDecision();
  }

  // --------------------------------------------------------------------------
  // 1. FIRST-SITE DEFINITION & DOSSIER
  // --------------------------------------------------------------------------
  private initializeDefaultDossier(): FirstSiteDossier {
    return {
      id: 'site-dossier-eth-candidate-01', siteSelectionState: 'SITE_NOT_SELECTED', targetCountry: 'Ethiopia',
      facilityName: { value: 'Not selected — pilot facility to be agreed with an authorized partner', status: 'EVIDENCE_REQUIRED' },
      facilityLocation: { value: 'Ethiopia — region, zone, woreda, and facility not selected', status: 'EVIDENCE_REQUIRED' },
      facilityType: { value: 'Not assessed — target facility type to be defined with the pilot partner', status: 'EVIDENCE_REQUIRED' },
      authorizedFacilityOwner: { value: 'Not appointed — facility owner authorization not supplied', status: 'NOT_ASSESSED' },
      clinicalLead: { value: 'Not appointed — clinical lead to be named by an authorized facility', status: 'EVIDENCE_REQUIRED' },
      clinicalSafetyOfficer: { value: 'Not appointed — no clinical safety appointment evidence supplied', status: 'EVIDENCE_REQUIRED' },
      technicalDeploymentOwner: { value: 'Not assigned — deployment owner to be appointed', status: 'EVIDENCE_REQUIRED' },
      intendedUserRoles: { value: ['physician', 'nurse', 'health_officer', 'pharmacist', 'laboratory_staff', 'facility_administrator'], status: 'CONFIRMED' },
      intendedModules: { value: ['TRIAGE_EMERGENCY', 'OUTPATIENT_SOAP', 'LAB_ORDERS', 'PHARMACY_DISPENSE', 'OFFLINE_SYNC'], status: 'CONFIRMED' },
      hardwareDeviceInventory: { value: ['No facility hardware inventory recorded; device selection and procurement pending'], status: 'EVIDENCE_REQUIRED' },
      powerAndBackupPower: { value: 'Not assessed — on-site power survey and backup sizing required', status: 'EVIDENCE_REQUIRED' },
      localNetworkTopology: { value: 'Not assessed — local network survey and commissioning required', status: 'EVIDENCE_REQUIRED' },
      internetConnectivityProfile: { value: 'Not assessed — connectivity survey required; offline-first remains a design objective', status: 'EVIDENCE_REQUIRED' },
      existingDigitalSystems: { value: ['Not assessed — confirm current HMIS, DHIS2, and other facility systems with the selected partner'], status: 'EVIDENCE_REQUIRED' },
      referralAndLabWorkflows: { value: 'Not assessed — map referral, laboratory, and result workflows with facility clinicians', status: 'EVIDENCE_REQUIRED' },
      pharmacyAndMedicationWorkflows: { value: 'Not assessed — verify the applicable Ethiopian formulary and facility dispensing workflow with authorized sources', status: 'EVIDENCE_REQUIRED' },
      trainingNeeds: { value: 'Curriculum, supervised hours, and competency thresholds to be agreed with the clinical partner', status: 'EVIDENCE_REQUIRED' },
      supportArrangements: { value: 'Not assigned — support ownership, escalation channels, and service levels to be agreed', status: 'EVIDENCE_REQUIRED' },
      governanceApprovals: { value: ['Facility authorization', 'Applicable ethics/IRB review if required', 'Data-protection and clinical governance review'], status: 'EVIDENCE_REQUIRED' },
      externalIntegrationRequirements: { value: ['Assess Fayda adapter requirements', 'Assess DHIS2 exchange requirements', 'Assess National Master Facility List requirements; none are configured'], status: 'EVIDENCE_REQUIRED' },
      knownLimitationsAndRisks: [
        'No pilot facility has been selected or authorized.',
        'No on-site infrastructure, power, network, or hardware survey has been completed.',
        'No clinical workforce training or competency assessment has been recorded.',
        'No on-site SAT or clinical validation has been performed.',
        'No live Fayda, Ministry of Health, DHIS2, or facility-registry integration is configured.',
        'Applicable Ethiopian privacy, retention, and digital-health requirements have not received qualified legal review.',
      ],
      lastUpdated: new Date().toISOString(),
    };
  }

  // --------------------------------------------------------------------------
  // 2. CAPABILITY AUDIT MATRIX (PHASE A REALITY AUDIT)
  // --------------------------------------------------------------------------
  private initializeCapabilityMatrix(): void {
    this.capabilityMatrix = [
      { id: 'cap-offline-clinical', capabilityName: 'Offline Clinical Documentation (Encounters, Vitals, SOAP)', category: 'OFFLINE', implemented: true, internallyVerified: false, siteVerified: false, externallyAssessed: false, productionConfigured: false, classification: 'IMPLEMENTED', evidenceReference: 'test/offline-architecture.test.ts (test source only; execution not asserted here)', discrepanciesOrGaps: ['Offline code paths are present. No current CI result is embedded in this dossier and no facility field test has occurred.'] },
      { id: 'cap-emergency-failclosed', capabilityName: 'Emergency Triage Protection & Fail-Closed Behavior', category: 'CLINICAL', implemented: true, internallyVerified: false, siteVerified: false, externallyAssessed: false, productionConfigured: false, classification: 'IMPLEMENTED', evidenceReference: 'test/stage-3-2-4-3-verified-recovery-authorization.test.ts (test source only)', discrepanciesOrGaps: ['Safety-related code and tests exist; no clinical validation, clinician sign-off, or on-site observation has occurred.'] },
      { id: 'cap-ai-advisory', capabilityName: 'Clinical AI Advisory', category: 'AI_GOVERNANCE', implemented: false, internallyVerified: false, siteVerified: false, externallyAssessed: false, productionConfigured: false, classification: 'NOT_VERIFIED', evidenceReference: 'NOT_CONFIGURED', discrepanciesOrGaps: ['No clinical AI model is configured in this application. Separate research prototypes are not integrated and have no clinical validation claim here.'] },
      { id: 'cap-fhir-r4', capabilityName: 'HL7 FHIR R4 Patient & Encounter Exchange', category: 'INTEROPERABILITY', implemented: true, internallyVerified: false, siteVerified: false, externallyAssessed: false, productionConfigured: false, classification: 'IMPLEMENTED', evidenceReference: 'test/fhir-interoperability.test.ts (test source only)', discrepanciesOrGaps: ['FHIR mapping code is present; no external counterpart, independent conformance run, bilateral agreement, or production credentials are configured.'] },
      { id: 'cap-rbac-isolation', capabilityName: 'Role-Based Separation of Duties & Facility Isolation', category: 'SECURITY', implemented: true, internallyVerified: false, siteVerified: false, externallyAssessed: false, productionConfigured: false, classification: 'IMPLEMENTED', evidenceReference: 'src/domain/permissions.ts and test/stage-1-auth-ai-security.test.ts', discrepanciesOrGaps: ['Authorization code is present; production identity provisioning and independent security assessment have not occurred.'] },
      { id: 'cap-backup-restore', capabilityName: 'Backup and Disaster-Recovery Workflow', category: 'INFRASTRUCTURE', implemented: true, internallyVerified: false, siteVerified: false, externallyAssessed: false, productionConfigured: false, classification: 'IMPLEMENTED', evidenceReference: 'test/offline-architecture.test.ts (test source only)', discrepanciesOrGaps: ['Software-level backup and recovery code is present; no physical facility restore drill or hardware validation has occurred.'] },
    ];
  }

  // --------------------------------------------------------------------------
  // 3. 15-PHASE DEPLOYMENT PLAN
  // --------------------------------------------------------------------------
  private initializeDeploymentPlan(): void {
    const phases: Array<{ name: string; criteria: string; role: string }> = [
      { name: 'Discovery and Site Authorization', criteria: 'Select a facility and verify authorization documents with the issuing authority', role: 'Pilot Partner / Facility Owner' },
      { name: 'Infrastructure and Hardware Assessment', criteria: 'Complete on-site power, network, device, and environment survey', role: 'Deployment Engineer' },
      { name: 'Environment and Configuration Preparation', criteria: 'Prepare a site-specific configuration and review secrets, keys, and backup policy', role: 'DevOps / Security Reviewer' },
      { name: 'Authentication and Role Provisioning', criteria: 'Provision authorized staff identities and verify role/facility permissions', role: 'Facility Administrator' },
      { name: 'Approved Module Selection', criteria: 'Approve intended clinical modules with facility clinical leadership', role: 'Clinical Lead' },
      { name: 'Terminology and Medication Knowledge Configuration', criteria: 'Verify applicable Ethiopian terminology and medication sources with authorized partners', role: 'Clinical / Pharmacy Lead' },
      { name: 'Offline and Synchronization Setup', criteria: 'Test local storage, sync, conflict handling, and recovery on selected devices', role: 'Technical Lead' },
      { name: 'Backup and Restore Verification', criteria: 'Perform and document a facility-specific backup and restore drill', role: 'Data Governance Officer' },
      { name: 'Site Acceptance Testing (SAT)', criteria: 'Execute and independently review all 17 SAT categories at the authorized facility', role: 'Independent Test Lead / Clinical Reviewer' },
      { name: 'Workforce Training and Competency', criteria: 'Train intended staff and verify supervised competency using approved criteria', role: 'Training Coordinator' },
      { name: 'Shadow or Dry-Run Phase', criteria: 'Run an approved non-live shadow phase and reconcile discrepancies with clinicians', role: 'Clinical Safety Lead' },
      { name: 'Limited-Live Approval', criteria: 'Obtain documented approval from the authorized facility owner and appointed clinical safety lead', role: 'Go/No-Go Board' },
      { name: 'Controlled Activation', criteria: 'Activate only after all evidence and authorization gates are independently verified', role: 'Deployment Lead' },
      { name: 'Post-Activation Monitoring', criteria: 'Operate an approved monitoring and incident-escalation process', role: 'Safety Surveillance Lead' },
      { name: 'Handover and Ongoing Support', criteria: 'Complete a documented handover and support agreement with the facility', role: 'Facility Owner' },
    ];
    this.deploymentPlan = phases.map((phase, index) => ({
      phaseNumber: index + 1, name: phase.name, status: 'PENDING', responsibleRole: phase.role,
      acceptanceCriteria: phase.criteria,
      evidenceRequirement: 'Evidence must be attached and independently reviewed; no phase is completed by this planning template.',
      failureCondition: 'Stop progression if evidence, authorization, or safety criteria are incomplete.',
      rollbackArrangement: 'Maintain existing approved paper workflows; do not cut over until all gates are satisfied.',
    }));
  }

  // --------------------------------------------------------------------------
  // 4. SITE ACCEPTANCE TESTING (17 CATEGORIES)
  // --------------------------------------------------------------------------
  private initializeSatExecutions(): void {
    const categories: SatCategory[] = ['IDENTITY', 'ENCOUNTER', 'CLINICAL', 'LABORATORY', 'RADIOLOGY', 'MEDICATION', 'PHARMACY', 'EMERGENCY', 'REFERRAL', 'OFFLINE', 'SYNCHRONIZATION', 'SECURITY', 'INTEROPERABILITY', 'BACKUP', 'RESTORE', 'REPORTING', 'AI_GOVERNANCE'];
    this.satExecutions = categories.map((category, index) => ({
      testId: `SAT-TC-${String(index + 1).padStart(2, '0')}-${category}`,
      category,
      description: `Planned validation of ${category} workflow, data integrity, and error boundaries`,
      expectedBehavior: `${category} workflow must be validated in the approved facility environment`,
      actualObservedBehavior: 'NOT RUN — no facility has been selected or authorized.',
      environment: 'LOCAL_SYNTHETIC',
      softwareVersion: 'prototype-not-released',
      configurationVersion: 'not-configured',
      result: 'NOT_RUN',
    }));
  }

  // --------------------------------------------------------------------------
  // 5. 5-DOMAIN FACILITY READINESS ASSESSMENT
  // --------------------------------------------------------------------------
  private initializeReadinessAssessment(): FacilityReadinessAssessment {
    return {
      id: 'fra-no-site-selected', siteId: 'site-not-selected', overallStatus: 'NOT_ASSESSED',
      infrastructure: {
        status: 'NOT_ASSESSED', hardwareCompatibilityVerified: false, operatingEnvironmentValidated: false, storageCapacityQualified: false,
        powerContinuityDocumented: false, offlineOperationProven: false, localNetworkArrangementsConfirmed: false, syncTopologyConfigured: false,
        backupArrangementsTested: false, supportAccessEstablished: false,
        findings: ['No facility or device environment has been selected; infrastructure survey and verification have not been performed.'],
      },
      clinical: {
        status: 'NOT_ASSESSED', intendedWorkflowsIdentified: ['EMERGENCY_TRIAGE', 'OUTPATIENT_SOAP', 'MEDICATION_DISPENSE'],
        workflowValidationEvidenceLinked: false, identifiedClinicalOwner: 'Not appointed', medicationFormularyLoaded: false,
        clinicalSafetyOfficerAssigned: false, emergencyCareProtectionConfirmed: false,
        findings: ['Workflow list represents product scope only. No facility workflow mapping, clinical validation, or Clinical Safety Officer appointment is recorded.'],
      },
      workforce: {
        status: 'NOT_ASSESSED', userAccountsProvisioned: false, rbacRolesAssigned: false, trainingCurriculumCompleted: false,
        clinicalCompetencyVerified: false, supervisionArrangementsActive: false, escalationContactsDisseminated: false,
        findings: ['No facility workforce roster, training attendance, competency evidence, or supervision records are present.'],
      },
      governance: {
        status: 'NOT_ASSESSED', siteAcceptanceCriteriaApproved: false, dataGovernanceResponsibilitiesAssigned: false,
        incidentProceduresAdopted: false, clinicalSafetyGovernanceChartered: false, statutoryRetentionPolicyEnacted: false,
        findings: ['No facility governance approvals or qualified Ethiopian legal review are recorded. No statutory retention period is asserted.'],
      },
      integration: {
        status: 'NOT_ASSESSED', failClosedBehaviorPreserved: false,
        integrations: [
          { systemName: 'Fayda National ID', purpose: 'National identity verification adapter', state: 'NOT_CONFIGURED', isProductionAuthorized: false, testNotes: 'Adapter not configured; no live Fayda verification or government connection.' },
          { systemName: 'Ethiopian Ministry of Health / DHIS2', purpose: 'Authorized health information exchange', state: 'NOT_CONFIGURED', isProductionAuthorized: false, testNotes: 'No endpoint, credentials, agreement, or production exchange configured.' },
          { systemName: 'National Master Facility List', purpose: 'Facility registry lookup', state: 'NOT_CONFIGURED', isProductionAuthorized: false, testNotes: 'No live national facility-registry connection configured.' },
        ],
        findings: ['All government and external integrations remain unconfigured. No bilateral approval or production exchange is claimed.'],
      },
      unresolvedBlockers: [
        'No pilot facility selected or authorized.', 'No site power, network, hardware, or environment survey completed.',
        'No facility owner, clinical lead, or Clinical Safety Officer appointed.', 'No Ethiopian legal and data-protection review completed.',
        'No workforce training or competency records exist.', 'No on-site SAT has been run.',
        'Fayda, Ministry of Health, DHIS2, and facility-registry integrations are not configured.',
        'No facility backup/restore drill or independent security assessment has been completed.',
      ],
    };
  }

  // --------------------------------------------------------------------------
  // 6. TRAINING & SUPPORT PLAN
  // --------------------------------------------------------------------------
  private initializeTrainingPlan(): TrainingSupportPlan {
    return {
      id: 'tsp-pilot-planning-template', siteId: 'site-not-selected',
      requiredRoleTraining: [
        { roleName: 'Physician / Health Officer', curriculumModule: 'Emergency triage, clinical notes, and advisory safeguards', passingScorePercentage: 85, supervisedHoursRequired: 16 },
        { roleName: 'Nurse', curriculumModule: 'Vitals, bedside documentation, and offline workflow', passingScorePercentage: 85, supervisedHoursRequired: 12 },
        { roleName: 'Pharmacist', curriculumModule: 'Medication reconciliation, allergy checks, and dispensing workflow', passingScorePercentage: 90, supervisedHoursRequired: 8 },
      ],
      escalationPaths: [
        { category: 'IT_SUPPORT_TECHNICAL', primaryOwnerRole: 'Not assigned — facility and technical owners to be appointed', targetResponseHours: 4, contactChannel: 'To be agreed with the pilot facility', slaDescription: 'Proposed planning target only; no support agreement or SLA exists.' },
        { category: 'CLINICAL_SAFETY_INCIDENT', primaryOwnerRole: 'Not assigned — Clinical Safety Officer appointment pending', targetResponseHours: 1, contactChannel: 'To be agreed with the authorized clinical partner', slaDescription: 'Proposed planning target only; no clinical escalation service is active.' },
        { category: 'CYBERSECURITY_PRIVACY', primaryOwnerRole: 'Not assigned — data-protection and security owners to be appointed', targetResponseHours: 2, contactChannel: 'To be agreed with the pilot facility', slaDescription: 'Proposed planning target only; no incident response agreement exists.' },
      ],
      handoverConditions: [
        'Facility IT owner independently completes a documented backup and restore drill.',
        'Clinical lead approves training curriculum and competency criteria.',
        'Facility owner signs a formal handover and support agreement.',
      ],
    };
  }

  // --------------------------------------------------------------------------
  // 7. OPERATIONAL METRICS BASELINE
  // --------------------------------------------------------------------------
  private initializeOperationalMetrics(): void {
    this.operationalMetrics = [
      { metricId: 'METRIC-OFFLINE-AVAILABILITY', name: 'Offline Workflow Availability', category: 'RELIABILITY', numerator: 'Time the approved offline workflow is available during observation', denominator: 'Total approved observation time', dataSource: 'Facility-approved monitoring and incident log', collectionMethod: 'AUTOMATED_TELEMETRY', observationPeriod: 'To be defined with the pilot facility', limitations: 'No facility baseline has been collected; no availability percentage is asserted.', ownerRole: 'Unassigned' },
      { metricId: 'METRIC-SYNC-LATENCY', name: 'Local Synchronization Latency', category: 'SYNC', numerator: 'Elapsed time from offline commit to verified peer acknowledgement', denominator: 'Total successfully synchronized events', dataSource: 'Verified synchronization ledger', collectionMethod: 'AUTOMATED_TELEMETRY', observationPeriod: 'To be defined with the pilot facility', limitations: 'No peer hub or facility network has been configured; no latency baseline is asserted.', ownerRole: 'Unassigned' },
      { metricId: 'METRIC-CLIN-SAFETY-INCIDENTS', name: 'Clinical Safety Incident Count', category: 'CLINICAL_SAFETY', numerator: 'Confirmed clinical safety incidents and near misses', denominator: 'Total approved patient encounters during the observation period', dataSource: 'Facility-approved incident and audit records', collectionMethod: 'INCIDENT_LOG', observationPeriod: 'To be agreed with clinical governance', limitations: 'No live patient encounters or incident baseline are recorded by this prototype.', ownerRole: 'Unassigned' },
      { metricId: 'METRIC-AI-CLINICIAN-REVIEW', name: 'Advisory Review Compliance', category: 'CLINICAL_SAFETY', numerator: 'Advisory outputs reviewed by an authorized clinician', denominator: 'Total advisory outputs generated', dataSource: 'Future authorized clinical audit log', collectionMethod: 'AUTOMATED_TELEMETRY', observationPeriod: 'Only after a clinically approved pilot', limitations: 'No clinical AI model is configured in this application; no metric is currently measurable.', ownerRole: 'Unassigned' },
    ];
  }

  // --------------------------------------------------------------------------
  // 8. GO/NO-GO DECISION DOSSIER
  // --------------------------------------------------------------------------
  private initializeDefaultDecision(): GoNoGoDecisionDossier {
    return {
      id: 'decision-no-site-selected', siteId: 'site-not-selected', siteConfirmationState: 'SITE_NOT_SELECTED', outcome: 'NOT_READY',
      reviewedEvidenceIds: [],
      failedCriteria: ['No pilot facility selected or authorized.', 'No site survey or facility configuration evidence.', 'No appointed clinical lead or Clinical Safety Officer.', 'No Ethiopian legal and data-protection review.', 'No workforce training or competency evidence.', 'No on-site SAT or independent security assessment.', 'No verified backup/restore drill or government integration.'],
      openHazardsAndResidualRisks: ['Facility and clinical workflow risks have not been assessed.', 'Power, connectivity, hardware, and operational risks have not been surveyed.', 'Privacy, retention, and regulatory obligations require qualified Ethiopian review.'],
      approvedLimitations: [],
      externalIntegrationStatus: 'NOT_CONFIGURED — no live Fayda, Ministry of Health, DHIS2, or facility-registry integration.',
      trainingAndSupportReadiness: 'NOT_ASSESSED — no workforce training or support agreement is recorded.',
      backupAndRecoveryReadiness: 'NOT_ASSESSED — no facility backup/restore drill evidence is recorded.',
      decisionRationale: 'NOT READY. No facility is selected or authorized, and no on-site, clinical, legal, or independent assurance evidence has been verified. Repository tests, when passing, do not establish clinical validation or site readiness.',
      authorizedReviewer: { name: 'Not assigned', role: 'No authorized facility reviewer appointed' },
      humanAuthorizationVerified: false,
    };
  }

  // --------------------------------------------------------------------------
  // PUBLIC API & LIFECYCLE CONTROLS
  // --------------------------------------------------------------------------

  public getDossier(): FirstSiteDossier {
    return this.dossier;
  }

  public getCapabilityMatrix(): CapabilityAuditItem[] {
    return this.capabilityMatrix;
  }

  public getDeploymentPlan(): DeploymentPhaseItem[] {
    return this.deploymentPlan;
  }

  public getSatExecutions(): SatTestCaseExecution[] {
    return this.satExecutions;
  }

  public getReadinessAssessment(): FacilityReadinessAssessment {
    return this.readinessAssessment;
  }

  public getTrainingPlan(): TrainingSupportPlan {
    return this.trainingPlan;
  }

  public getOperationalMetrics(): OperationalMetricDefinition[] {
    return this.operationalMetrics;
  }

  public getDecisionDossier(): GoNoGoDecisionDossier {
    return this.decisionDossier;
  }

  public updateSiteSelectionState(
    newState: SiteSelectionState,
    options?: { authorizedBy: string; authorizationDocumentRef?: string }
  ): { success: boolean; error?: string } {
    if (newState === 'SITE_NOT_SELECTED') {
      this.dossier.siteSelectionState = newState;
      this.dossier.lastUpdated = new Date().toISOString();
      return { success: true };
    }
    if (newState === 'SITE_UNDER_ASSESSMENT') {
      if (!options?.authorizedBy?.trim()) {
        return { success: false, error: 'A named partner representative is required to record a candidate site assessment.' };
      }
      this.dossier.siteSelectionState = newState;
      this.dossier.lastUpdated = new Date().toISOString();
      return { success: true };
    }
    return { success: false, error: 'Site selection, approval, acceptance, and activation transitions are disabled until facility documents and evidence can be independently verified.' };
  }


  public recordOnSiteSatExecution(_data: {
    category: SatCategory; testOperator: string; actualBehavior: string; result: SatTestCaseExecution['result']; sha256EvidenceHash: string;
  }): SatTestCaseExecution {
    return {
      testId: 'SAT-EXECUTION-BLOCKED', category: _data.category,
      description: 'On-site SAT execution is not enabled in this prototype.',
      expectedBehavior: 'A selected and authorized facility must execute and independently verify this test.',
      actualObservedBehavior: 'NOT RUN — no facility selected or authorized; supplied text and hashes are not accepted as site evidence.',
      environment: 'LOCAL_SYNTHETIC', softwareVersion: 'prototype-not-released', configurationVersion: 'not-configured', result: 'NOT_RUN',
    };
  }


  public evaluateClinicalSafetyGates(): ClinicalSafetyOfflineGate {
    return {
      clinicianReviewRequired: true, isAutonomousMutationAllowed: false, emergencyTriageProtectionActive: false,
      wrongPatientPreventionVerified: false, roleAndFacilityAuthorizationVerified: false,
      medicationAllergyConflictAlertsVerified: false, criticalLabRadiologyAlertsActive: false,
      offlineDocumentationVerified: false, localPersistenceAfterDisconnectionVerified: false,
      queueRecoveryAndSyncVerified: false, conflictDetectionQuarantineVerified: false, backupRestoreVerified: false,
      aiAdvisoryOnlyEnforced: true,
    };
  }


  public evaluateProductionSecurityGates(): ProductionSecurityGate {
    return {
      failClosedAuthEnforced: false, tenantFacilityIsolationEnforced: false, zeroDevCredentialsInProd: false,
      auditLoggingActive: false, privacyPreservingTelemetryEnforced: false, backupEncryptionEnforced: false,
      dependencyIntegrityVerified: false,
    };
  }


  public recordGoNoGoDecision(data: {
    outcome: GoNoGoOutcome; reviewerName: string; reviewerRole: string; licenseOrCredential: string; rationale: string;
  }): { success: boolean; error?: string; dossier?: GoNoGoDecisionDossier } {
    if (data.outcome !== 'NOT_READY') {
      return { success: false, error: 'Only NOT_READY can be recorded. This prototype cannot verify human authority or issue a go-live decision.' };
    }
    this.decisionDossier = {
      id: `decision-${Date.now()}`, siteId: this.dossier.id, siteConfirmationState: this.dossier.siteSelectionState,
      outcome: 'NOT_READY', reviewedEvidenceIds: [], failedCriteria: this.readinessAssessment.unresolvedBlockers,
      openHazardsAndResidualRisks: ['Facility and clinical workflow risks have not been assessed.', 'No verified on-site infrastructure, training, or SAT evidence exists.', 'Applicable Ethiopian legal and data-protection obligations remain unreviewed.'],
      approvedLimitations: [], externalIntegrationStatus: 'NOT_CONFIGURED', trainingAndSupportReadiness: 'NOT_ASSESSED',
      backupAndRecoveryReadiness: 'NOT_ASSESSED',
      decisionRationale: `NOT READY. ${data.rationale} Submitted reviewer details (${data.reviewerName} / ${data.reviewerRole}) are not verified authorization.`,
      authorizedReviewer: { name: 'Not assigned', role: 'No authorized facility reviewer appointed' },
      humanAuthorizationVerified: false,
    };
    return { success: true, dossier: this.decisionDossier };
  }


  // --------------------------------------------------------------------------
  // 9. FIRST-SITE DEPLOYMENT READINESS PACKAGE EXPORT (20 POINTS)
  // --------------------------------------------------------------------------
  public generateReadinessPackage(): FirstSiteDeploymentReadinessPackage {
    const totalTests = this.satExecutions.length;
    const passedSynthetic = this.satExecutions.filter((test) => test.environment === 'LOCAL_SYNTHETIC' && test.result === 'PASS').length;
    const passedOnSite = this.satExecutions.filter((test) => test.environment === 'FACILITY_ON_SITE' && test.result === 'PASS').length;
    const blockedOrFailed = this.satExecutions.filter((test) => test.result === 'FAIL' || test.result === 'BLOCKED').length;
    const notRun = this.satExecutions.filter((test) => test.result === 'NOT_RUN').length;
    return {
      id: `fs-readiness-pkg-${Date.now()}`, generatedAt: new Date().toISOString(),
      targetSiteState: this.dossier.siteSelectionState, targetReleaseVersion: 'prototype-not-released', databaseStoreCount: 362,
      section1_executiveSummary: 'Internal planning package only. No pilot facility has been selected or authorized; facility readiness has not been assessed; no clinical validation or go-live approval is claimed.',
      section2_repositoryVerificationStatus: 'This package does not embed CI results. Consult the current verified CI run for build and automated-test status. Software tests do not establish clinical validation, regulatory compliance, or facility readiness.',
      section3_confirmedSiteInformation: this.dossier, section4_infrastructureAssessment: this.readinessAssessment.infrastructure,
      section5_deploymentConfiguration: { env: 'NOT_CONFIGURED', dbVersion: 25, topology: 'PLANNED_NOT_CONFIGURED' },
      section6_acceptanceTestMatrixSummary: { totalTests, passedSynthetic, passedOnSite, blockedOrFailed, notRun },
      section7_clinicalSafetyReview: this.evaluateClinicalSafetyGates(), section8_securityPrivacyReadiness: this.evaluateProductionSecurityGates(),
      section9_integrationStatus: this.readinessAssessment.integration.integrations,
      section10_trainingCompetencyStatus: 'No workforce training, attendance, competency, or supervised-access records are present.',
      section11_backupRecoveryEvidence: 'No facility backup/restore drill has been performed. Software-level tests, if passing in CI, are not physical site evidence.',
      section12_operationalMetricsPlan: this.operationalMetrics, section13_knownLimitations: this.dossier.knownLimitationsAndRisks,
      section14_openIssuesAndCapa: this.readinessAssessment.unresolvedBlockers,
      section15_siteAcceptanceStatus: 'NOT RUN — no facility selected or authorized.',
      section16_goNoGoDecision: this.decisionDossier, section17_signoffHistory: [], packageSealStatus: 'NOT_SEALED',
      section19_exactExternalDependencies: [
        'Facility authorization and site survey — not obtained',
        'Hardware, power, and local network — not selected or commissioned',
        'Fayda, Ministry of Health, DHIS2, and facility-registry endpoints — not configured',
        'Independent clinical, security, and regulatory reviewers — not appointed',
      ],
      section20_explicitUnverifiedStatements: [
        'No physical site deployment has occurred.', 'No live patient care is provided by this prototype.',
        'No Fayda or Ethiopian Ministry of Health production credentials or integration are configured.',
        'No external certification, government approval, or independent clinical validation is claimed.',
        'No statutory health-record retention period has been verified.', 'No on-site SAT, workforce training, or facility restore drill has been completed.',
      ],
      statutoryDisclaimer: TRACK3_STATUTORY_DISCLAIMER,
    };
  }


  // --------------------------------------------------------------------------
  // 10. EXECUTABLE GO-LIVE RUNBOOK
  // --------------------------------------------------------------------------
  public generateExecutableRunbook(): string {
    return `
================================================================================
  JANO HEALTH — FIRST-SITE PLANNING CHECKLIST (NOT A GO-LIVE RUNBOOK)
================================================================================

STOP: This prototype is not approved for live clinical use. No pilot facility has
been selected or authorized. Do not use this checklist as deployment approval.

BEFORE ANY PILOT:
1. Identify a willing Ethiopian health facility and obtain written authorization
   from the legally authorized facility and relevant health authority.
2. Complete an on-site survey covering power, network, devices, environment,
   staffing, existing HMIS/DHIS2 systems, referrals, laboratory, and pharmacy.
3. Obtain qualified Ethiopian legal review of privacy, health records, retention,
   consent, national identity, and digital-health obligations. Do not assume a
   statutory retention period.
4. Appoint a facility clinical lead, a qualified Clinical Safety Officer, a
   technical deployment owner, and a data-protection/security owner.
5. Agree the pilot scope, intended users, training curriculum, support model,
   incident escalation, and rollback to existing approved workflows.
6. Configure integrations only after written authorization, official credentials,
   and endpoint verification. Fayda and Ministry of Health integrations are
   currently NOT_CONFIGURED.
7. Complete independent security review and facility-specific backup/restore tests.
8. Execute all 17 SAT categories at the authorized facility and attach verifiable
   source evidence. Local automated tests are not site acceptance.
9. Train and assess each intended user under an approved clinical governance plan.
10. Convene a documented go/no-go review. Do not activate while any blocker remains.

ROLLBACK PRINCIPLE:
Maintain the facility's existing approved clinical workflow. If safety, identity,
data integrity, or synchronization is uncertain, stop the software workflow and
revert to the facility-approved process while the issue is investigated.

CURRENT STATE: NOT_READY — planning only; no site selection, authorization,
clinical validation, external assessment, or production integration is recorded.
================================================================================
`;
  }

}

export const firstSiteReadinessService = new FirstSiteReadinessService();
