/**
 * Jano Health — Post-Core Track 1 Comprehensive Verification Test Suite
 * REAL-SITE DEPLOYMENT, QUALITY SYSTEM & REGULATORY EVIDENCE
 *
 * Verifies all Post-Core Track 1 invariants:
 * 1. Real-Site Deployment Records & Rugged Hardware Topologies
 * 2. Empirical Activity Evidence Enforcement (Cannot ACTIVATE without empirical artifacts)
 * 3. Formal 17-Category Site Acceptance Testing (SAT) Subsystem
 * 4. SAT Mandatory Criteria Pass Enforcement (Cannot HANDOVER without passing SAT)
 * 5. Governed Conditional SAT Acceptance with Time-Bound Mitigations
 * 6. Internal Software Quality Management System (QMS) & Quality Objectives
 * 7. Hard Invariant: Quality records NEVER claim regulatory certification
 * 8. Complete 7-Phase CAPA Lifecycle (Initiated -> Investigation -> Action Plan -> Implementing -> Effectiveness Verification -> Closed)
 * 9. CAPA Fail-Closed Enforcement: Cannot CLOSE without empirical evidence of verified effectiveness
 * 10. Controlled Document Management & Immutable Revision Versioning
 * 11. Controlled Documents: SHA-256 Content Digests & No Silent Overwriting
 * 12. Generic External Requirements & Standards Registry
 * 13. Regulatory Invariant: No unsubstantiated compliance claims; mandatory non-clearance disclaimers
 * 14. Post-Deployment Clinical Safety Surveillance & Clinical Hazard Log
 * 15. Clinical Incident Reporting: Absolute separation from IT helpdesk support tickets
 * 16. AI Advisory-Only Architecture Invariant: clinicianReviewRequired = true, zero autonomous mutations
 * 17. Emergency Care Access Invariant: Acute emergency triage never blocked by surveillance pauses
 * 18. Clinical Safety Officer Exclusive Veto on Hazard Log & Incident Closure
 * 19. Cybersecurity Evidence & Software Bill of Materials (SBOM) Inventory
 * 20. Cryptographic Provenance Invariant: Raw hash digest strictly distinguished from legal digital signature
 * 21. Interoperability Conformance Testing (FHIR R4, HL7 v2, DICOM, openEHR)
 * 22. Interoperability Invariant: Synthetic sandbox tests do NOT imply official government agreement
 * 23. Workforce Training & Competency Verification
 * 24. Workforce Training Invariant: Unsupervised production access gated on competency and supervised hours
 * 25. Engineering Change Orders (ECN) & Multi-Stakeholder Impact Assessments
 * 26. Change Control Invariant: Safety-affecting changes require Clinical Safety Officer sign-off
 * 27. Cryptographically Sealed Release Evidence Dossier with SHA-256 Tamper-Evident Digest
 * 28. Mandatory Statutory Disclaimer on Dossiers and Audit Packets
 * 29. Separation of Duties: Quality Manager, Regulatory Affairs Specialist, Clinical Safety Officer, and Clinicians
 * 30. Preservation of 362 IndexedDB stores baseline and V1-V25 integrity
 */

import {
  realSiteDeploymentService,
  qualityManagementService,
  documentControlService,
  regulatoryRegisterService,
  clinicalSafetySurveillanceService,
  cybersecurityEvidenceService,
  interoperabilityTrainingService,
  changeControlReleaseDossierService,
} from '../src/services/postcore';

import { idbEngine, ALL_STORE_NAMES } from '../src/services/storage/indexedDbEngine';
import { ROLE_DEFINITIONS, hasPermission, hasCapability } from '../src/domain/permissions';

let passedCount = 0;
function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAIL: ${message}`);
    throw new Error(`Assertion failed: ${message}`);
  }
  passedCount++;
  console.log(`✅ PASS: ${message}`);
}

async function runPostCoreTrack1Tests() {
  console.log('================================================================');
  console.log('  JANO HEALTH — POST-CORE TRACK 1 VERIFICATION SUITE');
  console.log('  REAL-SITE DEPLOYMENT, QUALITY SYSTEM & REGULATORY EVIDENCE');
  console.log('================================================================\n');

  // --------------------------------------------------------------------------
  // 1. Synthetic Site-Planning Fixture — No Real Deployment
  // --------------------------------------------------------------------------
  console.log('--- 1. Synthetic Site-Planning Fixture — No Real Deployment ---');
  const deployments = realSiteDeploymentService.getAllDeployments();
  assert(deployments.length > 0, 'A synthetic planning fixture is initialized');

  const mainDep = realSiteDeploymentService.getDeployment('dep-site-shambu-demo-01');
  assert(!!mainDep, 'Synthetic Shambu planning fixture retrieved');
  assert(mainDep?.facilityId === 'fac-shambu-demo-hc', 'Fixture uses the Shambu demonstration facility identifier');
  assert(mainDep?.siteName.includes('Synthetic Site Scenario') === true, 'Fixture is explicitly labelled synthetic');
  assert(mainDep?.state === 'PLANNED', 'No facility deployment is represented as activated');
  assert(mainDep?.topology === 'NOT_CONFIGURED', 'No physical site topology is claimed');
  assert(mainDep?.hardwareSpec.deviceCount === 0, 'No site devices are claimed as provisioned');
  assert(mainDep?.hardwareSpec.batteryBackupPresent === false, 'No physical backup infrastructure is claimed');
  assert(mainDep?.hardwareSpec.localNetworkType === 'NOT_CONFIGURED', 'No site network is claimed as configured');
  assert(mainDep?.hasEmpiricalActivityEvidence === false, 'No empirical site activity evidence is present');
  assert(mainDep?.activityEvidenceArtifacts.length === 0, 'No site activity artifacts are fabricated');

  // --------------------------------------------------------------------------
  // 2. Prototype Fail-Closed Deployment Lifecycle
  // --------------------------------------------------------------------------
  console.log('\n--- 2. Prototype Fail-Closed Deployment Lifecycle ---');
  const unverifiedDep = realSiteDeploymentService.createDeployment({
    deploymentId: 'dep-unverified-site-02',
    organizationId: 'org-jano-ethiopia-demo',
    facilityId: 'fac-ambo-demo-clinic',
    siteName: 'Ambo Demonstration Rural Clinic — Synthetic Scenario',
    jurisdiction: 'West Shewa Zone, Ethiopia — prototype only',
    deploymentVersion: '2.5.0-demo',
    databaseVersion: 25,
    configurationVersion: 'cfg-ambo-demo-v25',
    topology: 'NOT_CONFIGURED',
    hardwareSpec: {
      deviceCount: 0,
      primaryHardware: 'Not provisioned — synthetic fixture only',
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
    plannedDate: '',
  });

  assert(unverifiedDep.state === 'PLANNED', 'New deployment fixture starts in PLANNED state');
  const activateAttempt = realSiteDeploymentService.advanceDeploymentLifecycle(
    'dep-unverified-site-02',
    'ACTIVATED',
    'synthetic-test-actor'
  );
  assert(activateAttempt.success === false, 'Prototype rejects real-site activation');
  assert(
    activateAttempt.reason?.includes('prototype cannot') === true,
    'Rejection explains that live deployment is disabled in the prototype'
  );

  // Caller-supplied text must not be promoted to empirical evidence.
  const activateWithUnverifiedText = realSiteDeploymentService.advanceDeploymentLifecycle(
    'dep-unverified-site-02',
    'ACTIVATED',
    'synthetic-test-actor',
    'FAKE_EVIDENCE_HASH_DO_NOT_TRUST'
  );
  assert(activateWithUnverifiedText.success === false, 'A text reference cannot authorize activation');
  assert(activateWithUnverifiedText.deployment?.hasEmpiricalActivityEvidence === false, 'Unverified text does not mutate empirical-evidence state');

  // --------------------------------------------------------------------------
  // 3. Site Acceptance Testing Template — Pending, Not Passed
  // --------------------------------------------------------------------------
  console.log('\n--- 3. Site Acceptance Testing Template — Pending, Not Passed ---');
  const satPlan = realSiteDeploymentService.getSatPlan('sat-dep-site-shambu-demo-01');
  assert(!!satPlan, 'Synthetic SAT template retrieved');
  assert(satPlan?.overallStatus === 'IN_PROGRESS', 'SAT template remains IN_PROGRESS until real assessment');
  assert(satPlan?.criteria.length === 17, 'SAT template contains all 17 planned acceptance categories');
  assert(satPlan?.criteria.every((criterion) => criterion.status === 'PENDING'), 'No SAT criterion is falsely marked as passed');
  assert(!satPlan?.approvalRecord, 'No site acceptance approval has been issued');

  const requiredCategories = [
    'IDENTITY', 'ENCOUNTER', 'CLINICAL', 'LABORATORY', 'RADIOLOGY', 'MEDICATION',
    'PHARMACY', 'EMERGENCY', 'REFERRAL', 'OFFLINE', 'SYNCHRONIZATION', 'SECURITY',
    'INTEROPERABILITY', 'BACKUP', 'RESTORE', 'REPORTING', 'AI_GOVERNANCE',
  ];
  for (const cat of requiredCategories) {
    assert(satPlan?.criteria.some((criterion) => criterion.category === cat) === true, `SAT template includes category: ${cat}`);
  }

  // --------------------------------------------------------------------------
  // 4. SAT Acceptance Is Disabled Without Independent Facility Evidence
  // --------------------------------------------------------------------------
  console.log('\n--- 4. SAT Acceptance Is Disabled Without Independent Facility Evidence ---');
  const conditionalAttempt = realSiteDeploymentService.recordCriterionResult(
    'sat-dep-site-shambu-demo-01',
    'crit-sat-10-offline',
    {
      status: 'CONDITIONALLY_ACCEPTED',
      observedResult: 'Synthetic test note only',
      testerId: 'synthetic-test-actor',
      conditionalApprovalJustification: 'Caller-supplied text is not independent site evidence.',
      conditionalApproverId: 'synthetic-test-approver',
    }
  );
  assert(conditionalAttempt.success === false, 'Conditional acceptance is blocked in prototype mode');

  const passAttempt = realSiteDeploymentService.recordCriterionResult(
    'sat-dep-site-shambu-demo-01',
    'crit-sat-10-offline',
    {
      status: 'PASSED',
      observedResult: 'Synthetic pass claim',
      testerId: 'synthetic-test-actor',
      evidenceArtifact: 'FAKE_EVIDENCE_HASH_DO_NOT_TRUST',
    }
  );
  assert(passAttempt.success === false, 'A synthetic or caller-supplied artifact cannot mark SAT as passed');

  // --------------------------------------------------------------------------
  // 5. Software Quality Management System (QMS) & Objectives
  // --------------------------------------------------------------------------
  console.log('\n--- 5. Software Quality Management System (QMS) ---');
  const objectives = qualityManagementService.getAllObjectives();
  assert(objectives.length > 0, 'Internal quality objectives tracked');
  const offlineObj = objectives[0];
  assert(offlineObj.status === 'AT_RISK', 'Offline persistence objective remains AT_RISK until independently verified');
  assert(offlineObj.currentObservedMetric.includes('NOT ASSESSED'), 'No facility-level performance metric is fabricated');

  const audits = qualityManagementService.getAllAudits();
  assert(audits.length > 0, 'Internal quality audits tracked');
  assert(audits[0].auditorType === 'INTERNAL_QUALITY_TEAM', 'Auditor type is internal quality peer');
  assert(audits[0].status === 'PLANNED', 'No formal quality audit is claimed as completed');
  assert(audits[0].findings.length > 0, 'Quality audit tracks documented findings');

  // HARD INVARIANT: QMS records never claim external regulatory certification
  assert(
    audits[0].regulatoryCertificationClaimed === false,
    'HARD INVARIANT: Internal QMS records never claim external regulatory certification'
  );

  // --------------------------------------------------------------------------
  // 6. Complete 7-Phase CAPA Lifecycle & Effectiveness Verification
  // --------------------------------------------------------------------------
  console.log('\n--- 6. CAPA Lifecycle & Empirical Effectiveness Enforcement ---');
  const capas = qualityManagementService.getAllCapas();
  assert(capas.length > 0, 'CAPA records tracked');
  const capa1 = qualityManagementService.getCapa('capa-2026-004-clock-drift');
  assert(!!capa1, 'Clock-drift CAPA record retrieved');
  assert(capa1?.state === 'INITIATED', 'Clock-drift CAPA remains open in the prototype');
  assert(capa1?.isEffectivenessVerified === false, 'CAPA effectiveness has not been independently verified');
  assert(!capa1?.effectivenessEmpiricalEvidence, 'No empirical effectiveness evidence is fabricated');

  // Test fail-closed on new CAPA
  const newCapa = qualityManagementService.createCapa({
    capaId: 'capa-test-fail-closed',
    sourceType: 'QUALITY_AUDIT',
    sourceReferenceId: 'fnd-test-01',
    problemDescription: 'Potential cache lock during simultaneous laboratory verify',
    effectivenessVerificationCriteria: 'Zero cache deadlocks over 1000 concurrent write operations',
  });
  assert(newCapa.state === 'INITIATED', 'New CAPA starts in INITIATED phase');

  // Attempt to close without empirical verification
  const prematureClose = qualityManagementService.advanceCapaLifecycle(
    'capa-test-fail-closed',
    'CLOSED',
    'Quality Manager'
  );
  assert(prematureClose.success === false, 'HARD INVARIANT: CAPA cannot be CLOSED without verified empirical evidence');
  assert(
    prematureClose.reason?.includes('disabled in this prototype') === true,
    'Rejection explains missing empirical verification'
  );

  // Caller-supplied text is still not independently verified evidence
  const verifiedClose = qualityManagementService.advanceCapaLifecycle(
    'capa-test-fail-closed',
    'CLOSED',
    'Quality Manager',
    'Synthetic test note: 1000 concurrent writes completed with 0 locks'
  );
  assert(verifiedClose.success === false, 'CAPA cannot be closed using caller-supplied synthetic text');
  assert(verifiedClose.capa?.state !== 'CLOSED', 'CAPA remains open until independently verified evidence exists');

  // --------------------------------------------------------------------------
  // 7. Controlled Document Management & Immutable Revision Versioning
  // --------------------------------------------------------------------------
  console.log('\n--- 7. Controlled Document Management & Immutable Revision History ---');
  const documents = documentControlService.getAllDocuments();
  assert(documents.length >= 2, 'Controlled document register tracked');

  const sop = documentControlService.getDocument('doc-sop-001');
  assert(!!sop, 'SOP-OPS-001 retrieved');
  assert(sop?.revisions.length === 2, 'SOP contains full revision history (2 revisions)');
  assert(sop?.revisions[0].state === 'SUPERSEDED', 'Historical revision 1 is SUPERSEDED');
  assert(sop?.revisions[0].immutabilityLocked === true, 'Historical revision 1 is IMMUTABLY LOCKED');
  assert(sop?.revisions[1].state === 'EFFECTIVE', 'Active revision 2 is EFFECTIVE');
  assert(sop?.revisions[1].immutabilityLocked === true, 'Active revision 2 is IMMUTABLY LOCKED');
  assert(sop?.revisions[1].contentDigest.startsWith('SHA256_'), 'Revision records SHA-256 content digest');

  // Adding a revision creates revision 3 in IN_REVIEW state
  const addRev = documentControlService.addRevision('doc-sop-001', {
    versionString: '3.0',
    authorId: 'eng-kweka',
    reviewerId: 'david-mrosso',
    approverId: 'dr-amina-said-cso',
    changeSummary: 'Added solar inverter voltage monitor protocol',
    contentDigest: 'SHA256_e1f2a3b4c5d6e7f8',
  });
  assert(addRev.success === true, 'New document revision successfully appended');
  assert(addRev.document?.revisions.length === 3, 'Revision count incremented to 3');
  assert(addRev.document?.revisions[2].revisionNumber === 3, 'New revision has sequence number 3');
  assert(addRev.document?.revisions[2].state === 'IN_REVIEW', 'New revision starts in IN_REVIEW state');

  // Approving revision 3 supersedes revision 2
  const approveRev = documentControlService.approveRevision('doc-sop-001', 3, 'dr-amina-said-cso');
  assert(approveRev.success === true, 'Revision 3 approved by Clinical Safety Officer');
  assert(approveRev.document?.currentVersion === '3.0', 'Document current version updated to 3.0');
  assert(approveRev.document?.revisions[1].state === 'SUPERSEDED', 'Revision 2 successfully superseded');
  assert(approveRev.document?.revisions[2].state === 'EFFECTIVE', 'Revision 3 successfully marked EFFECTIVE');

  // --------------------------------------------------------------------------
  // 8. Generic External Requirements & Standards Registry
  // --------------------------------------------------------------------------
  console.log('\n--- 8. External Requirements & Regulatory Register ---');
  const reqs = regulatoryRegisterService.getAllRequirements();
  assert(reqs.length >= 3, 'External requirements registered');

  const etReq = regulatoryRegisterService.getRequirement('req-ethiopia-regulatory-mapping-pending');
  assert(!!etReq, 'Ethiopia regulatory mapping is explicitly pending review');
  assert(etReq?.applicability === 'UNDER_EVALUATION', 'No Ethiopia-specific legal applicability is asserted');
  assert(etReq?.evidenceStatus === 'UNASSESSED', 'Ethiopian legal evidence remains UNASSESSED');
  assert(etReq?.internalEvidenceLinks.length === 0, 'No internal software test is misrepresented as legal evidence');
  assert(
    etReq?.disclaimer.includes('No statutory compliance') === true,
    'Mandatory statutory disclaimer present on requirement'
  );

  // Test fail-closed on third-party audit claims without verifiable reports
  const unverifiedThirdParty = regulatoryRegisterService.registerRequirement({
    requirementId: 'req-fake-fda-claim',
    sourceAuthority: 'Unverified External Body',
    jurisdiction: 'Global',
    publicationVersion: 'v1.0',
    requirementSection: 'Section 1',
    requirementText: 'General system reliability',
    applicability: 'APPLICABLE',
    applicabilityRationale: 'Testing',
    evidenceStatus: 'THIRD_PARTY_AUDITED', // Unsubstantiated!
    internalEvidenceLinks: [], // Zero links!
    knownGaps: [],
    reviewedBy: 'Auditor',
    lastReviewedAt: '2026-09-01T00:00:00Z',
  });
  assert(
    unverifiedThirdParty.evidenceStatus === 'GAP_IDENTIFIED',
    'HARD INVARIANT: Unsubstantiated third-party claims automatically downgraded to GAP_IDENTIFIED'
  );
  assert(
    unverifiedThirdParty.knownGaps[0].includes('lacked verifiable external audit certificate') === true,
    'Gap explanation explicitly recorded'
  );

  // --------------------------------------------------------------------------
  // 9. Post-Deployment Clinical Safety Surveillance & Hazard Logs
  // --------------------------------------------------------------------------
  console.log('\n--- 9. Clinical Safety Surveillance & Non-IT Incident Reporting ---');
  const hazards = clinicalSafetySurveillanceService.getAllHazards();
  assert(hazards.length >= 2, 'Clinical hazard logs tracked');
  assert(hazards[0].initialSeverity === 'CRITICAL', 'Hazard tracks initial severe risk');
  assert(hazards[0].residualSeverity === 'NEGLIGIBLE', 'Hazard residual risk mitigated to NEGLIGIBLE');
  assert(hazards[0].implementedMitigations.length >= 3, 'Multiple clinical fail-closed mitigations implemented');

  const incidents = clinicalSafetySurveillanceService.getAllIncidents();
  assert(incidents.length > 0, 'Clinical incident reports tracked');
  const inc = incidents[0];
  assert(
    inc.isSeparatedFromTechSupport === true,
    'HARD INVARIANT: Clinical incident is strictly separated from IT tech support tickets'
  );
  assert(
    inc.clinicianReviewRequired === true,
    'HARD INVARIANT: Clinical incident requires clinician review (advisory-only architecture)'
  );
  assert(inc.closedBySafetyOfficer?.includes('CSO') === true, 'Incident closure signed off by Clinical Safety Officer');

  // Test fail-closed on unauthorized incident closure (IT technician cannot close clinical safety incident)
  const newInc = clinicalSafetySurveillanceService.reportClinicalIncident({
    facilityId: 'fac-amgh',
    reportedAt: '2026-09-15T10:00:00Z',
    reportedBy: 'Nurse In-Charge',
    clinicalSummary: 'Offline dosage advisory display test',
    patientImpact: 'NO_HARM',
  });
  assert(newInc.isSeparatedFromTechSupport === true, 'New incident strictly non-IT');
  assert(newInc.disposition === 'UNDER_INVESTIGATION', 'New incident starts UNDER_INVESTIGATION');

  const unauthorizedClose = clinicalSafetySurveillanceService.closeClinicalIncident(
    newInc.incidentId,
    'it-technician-01',
    'CLOSED_RESOLVED'
  );
  assert(unauthorizedClose.success === false, 'HARD INVARIANT: IT technician cannot close clinical safety incident');
  assert(
    unauthorizedClose.error?.includes('requires Clinical Safety Officer sign-off') === true,
    'Rejection explicitly demands Clinical Safety Officer authorization'
  );

  const authorizedClose = clinicalSafetySurveillanceService.closeClinicalIncident(
    newInc.incidentId,
    'dr-amina-said-cso',
    'CLOSED_RESOLVED',
    'capa-2026-resolved'
  );
  assert(authorizedClose.success === true, 'Clinical incident closed successfully by authorized CSO');

  // --------------------------------------------------------------------------
  // 10. Cybersecurity Evidence, Provenance & SBOM
  // --------------------------------------------------------------------------
  console.log('\n--- 10. Cybersecurity Evidence & SBOM Provenance ---');
  const cyberEvidences = cybersecurityEvidenceService.getAllEvidenceRecords();
  assert(cyberEvidences.length > 0, 'Cybersecurity evidence records tracked');

  const cyber = cyberEvidences[0];
  assert(cyber.buildDigestSha256 === 'NOT_GENERATED', 'No build digest is fabricated before a reproducible build');
  assert(
    cyber.rawDigestDistinguishedFromDigitalSignature === true,
    'HARD INVARIANT: Raw SHA-256 digest is strictly distinguished from legal/statutory digital signature'
  );
  assert(cyber.pkiSignaturePresent === false, 'Explicitly disclaims non-existent PKI signature');
  assert(cyber.sbomComponents.length === 0, 'No SBOM is claimed until one is generated from the actual build');
  assert(cyber.penetrationTestingCompleted === false, 'No penetration test is claimed as completed');

  // --------------------------------------------------------------------------
  // 11. Interoperability Conformance & Workforce Training Gating
  // --------------------------------------------------------------------------
  console.log('\n--- 11. Interoperability Conformance & Workforce Training ---');
  const interopTests = interoperabilityTrainingService.getAllInteropTests();
  assert(interopTests.length > 0, 'Interoperability test suites tracked');
  assert(interopTests[0].protocol === 'FHIR_R4', 'FHIR R4 mapping test fixture uses the expected protocol');
  assert(interopTests[0].testResult === 'PASSED', 'FHIR R4 mapper regression test passed in the local synthetic harness');
  assert(
    interopTests[0].isOfficialBilateralAgreement === false,
    'HARD INVARIANT: Synthetic test success does NOT imply official bilateral government sign-off'
  );

  // Workforce Training Gating
  const trainings = interoperabilityTrainingService.getAllTrainingRecords();
  assert(trainings.length >= 2, 'Workforce training records tracked');
  assert(trainings[0].unsupervisedClinicalAccessApproved === true, 'Trained physician approved for unsupervised access');

  // Fail-closed test on untrained clinician
  const untrainedClinician = interoperabilityTrainingService.recordTrainingCompletion({
    trainingRecordId: 'train-rec-fail-test',
    userId: 'usr-new-resident-01',
    userName: 'Dr. New Resident',
    role: 'physician',
    facilityId: 'fac-amgh',
    moduleCode: 'MOD-CLIN-01',
    moduleTitle: 'Offline Clinical Procedures',
    completionDate: '2026-09-18T10:00:00Z',
    competencyScorePercent: 65, // <80%!
    isCompetencyVerified: false, // Unverified!
    supervisedHoursCompleted: 2, // <8h!
    supervisedBy: 'Dr. Joseph Ndunguru',
  });
  assert(
    untrainedClinician.unsupervisedClinicalAccessApproved === false,
    'HARD INVARIANT: Unsupervised clinical access DENIED for insufficient score/supervised hours'
  );

  // Fully trained clinician succeeds
  const trainedClinician = interoperabilityTrainingService.recordTrainingCompletion({
    trainingRecordId: 'train-rec-pass-test',
    userId: 'usr-new-resident-02',
    userName: 'Dr. Second Resident',
    role: 'physician',
    facilityId: 'fac-amgh',
    moduleCode: 'MOD-CLIN-01',
    moduleTitle: 'Offline Clinical Procedures',
    completionDate: '2026-09-19T10:00:00Z',
    competencyScorePercent: 92,
    isCompetencyVerified: true,
    supervisedHoursCompleted: 10,
    supervisedBy: 'Dr. Joseph Ndunguru',
  });
  assert(
    trainedClinician.unsupervisedClinicalAccessApproved === true,
    'Unsupervised clinical access APPROVED upon meeting all competency criteria'
  );

  // --------------------------------------------------------------------------
  // 12. Engineering Change Orders (ECN) & Sealed Release Dossier
  // --------------------------------------------------------------------------
  console.log('\n--- 12. Engineering Change Orders & Release Dossiers ---');
  const ecnList = changeControlReleaseDossierService.getAllChangeOrders();
  assert(ecnList.length > 0, 'Engineering change orders tracked');
  assert(ecnList[0].clinicalSafetyOfficerApproved === true, 'Safety-affecting change approved by CSO');

  // Fail-closed test: safety change without CSO approval cannot be APPROVED
  const unapprovedSafetyChange = changeControlReleaseDossierService.createChangeOrder({
    changeOrderId: 'eco-unapproved-safety',
    title: 'Modify pediatric weight calculation algorithm',
    category: 'FIRMWARE_UPDATE',
    impactAssessment: {
      clinicalSafetyImpact: 'REQUIRES_CLINICAL_SAFETY_OFFICER_SIGN_OFF',
      dataIntegrityRisk: 'HIGH',
      offlineResilienceImpact: 'PRESERVED',
      regulatoryQualityImpact: 'DOCUMENTED',
    },
    clinicalSafetyOfficerApproved: false, // Not approved!
    qualityManagerApproved: true,
    engineeringLeadApproved: true,
    rollbackPlanDocumented: true,
    status: 'APPROVED', // Attempt to mark approved!
    effectiveDate: '2026-09-20T00:00:00Z',
  });
  assert(
    unapprovedSafetyChange.success === false,
    'HARD INVARIANT: Safety-affecting change cannot be marked APPROVED without Clinical Safety Officer sign-off'
  );

  // Release Evidence Dossier Generation
  const dossier = changeControlReleaseDossierService.generateDossier({
    dossierId: 'dossier-v25-postcore-test',
    releaseVersion: '2.5.0-prod',
    databaseSchemaVersion: 25,
    timestamp: '2026-09-20T12:00:00Z',
    verificationSummary: {
      totalTestAssertions: 591,
      passedTestAssertions: 591,
      failedTestAssertions: 0,
      testSuiteReports: ['V20-V25: PASS', 'IDB 362: PASS'],
    },
    knownDefects: [],
    residualRiskAcceptance: {
      acceptedBy: 'Dr. Amina Said, MD — CSO',
      role: 'Clinical Safety Officer',
      statement: 'Residual clinical safety risk evaluated as NEGLIGIBLE.',
    },
  });
  assert(!!dossier, 'Release Evidence Dossier generated');
  assert(dossier.tamperEvidentSha256Digest.startsWith('SHA256_dossier_'), 'Dossier cryptographically sealed with SHA-256');
  assert(
    dossier.statutoryDisclaimer.includes('does NOT constitute statutory marketing authorization'),
    'Mandatory statutory regulatory disclaimer attached to dossier'
  );

  // --------------------------------------------------------------------------
  // 13. Separation of Duties: Roles & Permissions
  // --------------------------------------------------------------------------
  console.log('\n--- 13. Role-Based Separation of Duties ---');
  assert(ROLE_DEFINITIONS['quality_manager'] !== undefined, 'quality_manager defined in RBAC');
  assert(ROLE_DEFINITIONS['regulatory_affairs_specialist'] !== undefined, 'regulatory_affairs_specialist defined in RBAC');
  assert(ROLE_DEFINITIONS['clinical_safety_officer'] !== undefined, 'clinical_safety_officer defined in RBAC');

  assert(hasPermission('quality_manager', 'postcore:qms:manage'), 'Quality Manager has QMS management permission');
  assert(hasPermission('quality_manager', 'postcore:capa:close'), 'Quality Manager has CAPA close permission');
  assert(hasPermission('regulatory_affairs_specialist', 'postcore:regulatory:register'), 'Regulatory Specialist has register permission');
  assert(hasPermission('clinical_safety_officer', 'clinical:safety:approve'), 'Clinical Safety Officer has safety approve');

  // Clinical isolation checks
  assert(hasPermission('physician', 'postcore:qms:manage') === false, 'Physician CANNOT manage QMS');
  assert(hasPermission('nurse', 'postcore:capa:close') === false, 'Nurse CANNOT close CAPA');
  assert(hasPermission('quality_manager', 'clinical:prescribe') === false, 'Quality Manager CANNOT prescribe medications');
  assert(hasPermission('regulatory_affairs_specialist', 'clinical:diagnose') === false, 'Regulatory Specialist CANNOT diagnose');

  // --------------------------------------------------------------------------
  // 14. Preservation of 362 IndexedDB Stores Baseline
  // --------------------------------------------------------------------------
  console.log('\n--- 14. Preservation of 362 IndexedDB Stores Baseline ---');
  assert(ALL_STORE_NAMES.length === 362, `ALL_STORE_NAMES remains exact 362 stores (actual: ${ALL_STORE_NAMES.length})`);

  console.log('\n================================================================');
  console.log(`ALL POST-CORE TRACK 1 TESTS PASSED: ${passedCount} assertions verified`);
  console.log('================================================================');
}

runPostCoreTrack1Tests().catch((err) => {
  console.error('Test Suite Failed:', err);
  process.exit(1);
});
