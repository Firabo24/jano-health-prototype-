/**
 * Jano Health — First-Site Mobilization & Blocker Closure Service
 * Post-Core Track 4
 *
 * Governs:
 * 1. Platform baseline freeze & 362 IndexedDB store protection
 * 2. Readiness dossier reconciliation (distinguishing PLANNED, DOCUMENTED,
 *    PHYSICALLY_VERIFIED, and tracking retention statutory authority)
 * 3. Formal 5-blocker closure lifecycle with evidence artifact linking
 * 4. Dual human-authorized Go/No-Go mobilization board decision
 * 5. Sealed first-site mobilization dossier export
 */

import {
  BlockerId,
  BlockerClosureRecord,
  ReconciledDossierItem,
  FacilityAuthorizationEvidence,
  CsoAppointmentEvidence,
  InfrastructureCommissioningEvidence,
  WorkforceReadinessEvidence,
  PhysicalOnSiteSatEvidence,
  MobilizationBoardDecision,
  FirstSiteMobilizationDossierPackage,
  TRACK4_STATUTORY_DISCLAIMER,
  EvidenceVerificationLevel,
  StatutoryRetentionSourceStatus,
} from '../../domain/postCoreTrack4Types';
import { SatCategory } from '../../domain/postCoreTrack3Types';
import { ALL_STORE_NAMES } from '../storage/indexedDbEngine';

export class FirstSiteMobilizationService {
  private reconciledDossier: ReconciledDossierItem[] = [];
  private retentionSourceStatus: StatutoryRetentionSourceStatus = 'SOURCE_REQUIRED';
  private retentionSourceRef?: string;
  private blockers: Map<BlockerId, BlockerClosureRecord> = new Map();

  // Attached evidence state
  private facilityAuthorization: FacilityAuthorizationEvidence | null = null;
  private csoAppointment: CsoAppointmentEvidence | null = null;
  private infrastructureCommissioning: InfrastructureCommissioningEvidence | null = null;
  private workforceReadiness: WorkforceReadinessEvidence | null = null;
  private onSiteSatSummary: PhysicalOnSiteSatEvidence | null = null;

  constructor() {
    this.initializeReconciledDossier();
    this.initializeBlockers();
  }

  // --------------------------------------------------------------------------
  // 1. RECONCILE READINESS DOSSIER (Section 2)
  // --------------------------------------------------------------------------
  private initializeReconciledDossier(): void {
    this.reconciledDossier = [
      {
        id: 'rec-cso-appointment',
        claimTopic: 'Clinical Safety Officer Appointment',
        previousStatement: 'A named Clinical Safety Officer was listed in an earlier draft without appointment evidence.',
        reconciledStatus: 'PLANNED', // Not promoted without formal appointment letter!
        justificationNotes:
          'No Clinical Safety Officer has been formally appointed or verified. ' +
          'A qualified clinician must be nominated by an authorized pilot facility and provide an executed appointment letter before any sign-off.',
        isExternallyMandatedStandard: true,
      },
      {
        id: 'rec-network-commissioning',
        claimTopic: 'Local Facility Network Readiness',
        previousStatement: 'A local network topology was proposed as a planning assumption.',
        reconciledStatus: 'PLANNED',
        justificationNotes:
          'No pilot facility has been selected and no network survey, installation, or commissioning has occurred. ' +
          'WPA3 and isolated-network options remain design considerations only.',
        isExternallyMandatedStandard: false,
      },
      {
        id: 'rec-retention-statutory-source',
        claimTopic: 'Ethiopian Health Record Retention Period — Source Required',
        previousStatement: 'A 20-year statutory retention period was previously asserted without an authoritative Ethiopian citation.',
        reconciledStatus: 'PLANNED',
        justificationNotes:
          'No statutory retention duration is asserted. The applicable Ethiopian legal and health-sector sources ' +
          'must be identified and reviewed by qualified local counsel or an authorized regulator before a retention ' +
          'period is configured. Current status remains SOURCE_REQUIRED.',
        isExternallyMandatedStandard: false,
      },
      {
        id: 'rec-hardware-solar-specs',
        claimTopic: 'Physical Hardware & Solar Backup Specifications',
        previousStatement: 'A 500W inverter and 1.2kWh battery were considered as an unvalidated planning assumption.',
        reconciledStatus: 'PLANNED', // Procurement and installation pending
        justificationNotes:
          'No hardware has been procured, selected, or installed. Engineering sizing and site power requirements ' +
          'must be verified before any procurement decision.',
        isExternallyMandatedStandard: false,
      },
      {
        id: 'rec-operational-metrics-targets',
        claimTopic: 'Operational Metrics & Service Availability Targets',
        previousStatement: '99.9% offline availability was listed as an internal target, not a measured result or external standard.',
        reconciledStatus: 'PLANNED',
        justificationNotes:
          'This is an aspirational internal target only. No facility baseline, uptime measurement, service-level ' +
          'agreement, or external accreditation supports it; it must not be represented as achieved availability.',
        isExternallyMandatedStandard: false,
      },
    ];
  }

  public getReconciledDossier(): ReconciledDossierItem[] {
    return [...this.reconciledDossier];
  }

  public getRetentionSourceStatus(): {
    status: StatutoryRetentionSourceStatus;
    citationRef?: string;
  } {
    return {
      status: this.retentionSourceStatus,
      citationRef: this.retentionSourceRef,
    };
  }

  /**
   * Reconcile authoritative statutory retention citation.
   */
  public linkAuthoritativeRetentionSource(citationRef: string, sourceNotes: string): void {
    if (!citationRef || citationRef.trim().length === 0 || !sourceNotes || sourceNotes.trim().length === 0) {
      throw new Error('A candidate citation reference and review notes are required.');
    }
    this.retentionSourceRef = citationRef;
    // A user-supplied reference is only a candidate; this service cannot independently verify legal authority.
    this.retentionSourceStatus = 'UNDER_REVIEW';

    const item = this.reconciledDossier.find((r) => r.id === 'rec-retention-statutory-source');
    if (item) {
      item.authoritativeSourceOrDocRef = citationRef;
      item.reconciledStatus = 'DOCUMENTED';
      item.isExternallyMandatedStandard = false;
      item.justificationNotes = `Candidate source recorded for qualified review; not independently verified or approved: ${citationRef}. ${sourceNotes}`;
    }
  }

  // --------------------------------------------------------------------------
  // 2. 5 BLOCKER DEFINITION & INITIALIZATION
  // --------------------------------------------------------------------------
  private initializeBlockers(): void {
    const list: BlockerClosureRecord[] = [
      {
        id: 'BLOCKER_1_FACILITY_AUTHORIZATION',
        name: 'Target Facility Selection & Government Authorization',
        category: 'GOVERNANCE',
        status: 'OPEN',
        description:
          'Formal execution of Memorandum of Agreement between Regional Health Bureau / Woreda Health Office ' +
          'and Jano Health deployment operations, designating the specific target health facility.',
        mandatoryVerificationCriteria: [
          'Designated facility name, woreda, and physical location recorded',
          'Executed Regional Health Bureau MoA reference or permit number provided',
          'Named authorizing government official and title documented',
          'Agreed go-live window and scope of clinical service defined',
        ],
        evidenceArtifacts: [],
      },
      {
        id: 'BLOCKER_2_CSO_APPOINTMENT',
        name: 'Clinical Safety Officer Formal Appointment & Hazard Log Sign-off',
        category: 'CLINICAL_SAFETY',
        status: 'OPEN',
        description:
          'Formal appointment of a registered clinician as Clinical Safety Officer, acceptance of terms of ' +
          'reference, review of clinical hazard logs, and formal sign-off of the Clinical Safety Case.',
        mandatoryVerificationCriteria: [
          'Clinician full name, qualification, and active medical license number recorded',
          'Executed CSO appointment letter reference provided',
          'Signed Terms of Reference covering clinical risk escalation provided',
          'Clinical Safety Case approval reference with zero unmitigated unacceptable hazards',
        ],
        evidenceArtifacts: [],
      },
      {
        id: 'BLOCKER_3_PHYSICAL_INFRASTRUCTURE',
        name: 'Physical Site Infrastructure & Environmental Commissioning',
        category: 'INFRASTRUCTURE',
        status: 'OPEN',
        description:
          'On-site installation and physical commissioning of solar inverter, LiFePO4 battery buffer, ' +
          'WPA3 local wireless network, local server hub, and rugged tablet fleet with cold-cutover power test.',
        mandatoryVerificationCriteria: [
          'Solar inverter and battery capacity physically inspected and documented',
          'Measured off-grid battery autonomy demonstrated (minimum 8 hours)',
          'Local WPA3 Wi-Fi network and isolated clinical VLAN configured',
          'Physical client tablets enrolled with mutual certificate credentials',
          'Cold mains power loss cutover test passed without database corruption',
        ],
        evidenceArtifacts: [],
      },
      {
        id: 'BLOCKER_4_WORKFORCE_COMPETENCY',
        name: 'Workforce Training Delivery, Competency Exams & RBAC Provisioning',
        category: 'WORKFORCE',
        status: 'OPEN',
        description:
          'Delivery of role-specific clinical training curriculum, administration of practical competency ' +
          'evaluations (minimum 85% passing score), and individual RBAC user credential provisioning.',
        mandatoryVerificationCriteria: [
          '100% of intended clinical staff roster completed training program',
          'Every staff member achieved >= 85% score on practical clinical competency exam',
          'Supervised clinical practice hours logged prior to independent usage',
          'Individual RBAC user accounts provisioned with zero shared credentials',
        ],
        evidenceArtifacts: [],
      },
      {
        id: 'BLOCKER_5_PHYSICAL_ONSITE_SAT',
        name: 'Physical On-Site Site Acceptance Testing (17 Categories)',
        category: 'TESTING',
        status: 'OPEN',
        description:
          'Execution and verification of all 17 Site Acceptance Testing (SAT) categories directly on ' +
          'enrolled physical tablets at the health facility with zero blockers or critical failures.',
        mandatoryVerificationCriteria: [
          'All 17 SAT categories executed in FACILITY_ON_SITE environment',
          'Zero FAIL or BLOCKED results across all categories',
          'Offline clinical record persistence physically verified on device',
          'SAT completion certificate signed by Lead Assessor and Clinical Lead',
        ],
        evidenceArtifacts: [],
      },
    ];

    for (const b of list) {
      this.blockers.set(b.id, b);
    }
  }

  public getBlockers(): BlockerClosureRecord[] {
    return Array.from(this.blockers.values());
  }

  public getBlocker(id: BlockerId): BlockerClosureRecord | undefined {
    return this.blockers.get(id);
  }

  // --------------------------------------------------------------------------
  // 3. BLOCKER CLOSURE ACTIONS (WITH EVIDENCE INGESTION)
  // --------------------------------------------------------------------------

  /**
   * Close Blocker 1: Target Facility Authorization
   */
  public closeBlocker1FacilityAuthorization(
    evidence: FacilityAuthorizationEvidence,
    closedBy: string
  ): void {
    if (!evidence.facilityName || evidence.facilityName.trim().length === 0) {
      throw new Error('Facility name must be specified for Blocker 1 closure.');
    }
    if (!evidence.regionalHealthBureauMoARef || evidence.regionalHealthBureauMoARef.trim().length === 0) {
      throw new Error('Regional Health Bureau MoA reference is required to close Blocker 1.');
    }
    if (!evidence.authorizingOfficialName || !evidence.authorizingOfficialTitle) {
      throw new Error('Authorizing government official name and title are required for Blocker 1 closure.');
    }

    this.facilityAuthorization = evidence;

    const blocker = this.blockers.get('BLOCKER_1_FACILITY_AUTHORIZATION')!;
    blocker.status = 'EVIDENCE_SUBMITTED';
    blocker.verificationNotes =
      `Facility authorization references submitted by ${closedBy}; document authenticity and authority have not been independently verified. Blocker remains open.`;

    blocker.evidenceArtifacts.push({
      id: `art-blk1-${Date.now()}`,
      title: `RHB MoA Execution Document - ${evidence.facilityName}`,
      documentReference: evidence.regionalHealthBureauMoARef,
      submittedBy: closedBy,
      submittedAt: new Date().toISOString(),
      verificationLevel: 'NOT_VERIFIED',
    });
  }

  /**
   * Close Blocker 2: Clinical Safety Officer Appointment
   */
  public closeBlocker2CsoAppointment(
    evidence: CsoAppointmentEvidence,
    closedBy: string
  ): void {
    if (!evidence.csoName || !evidence.licenseNumber) {
      throw new Error('CSO name and active license number are mandatory for Blocker 2 closure.');
    }
    if (!evidence.appointmentLetterRef || !evidence.signedTermsOfReferenceRef) {
      throw new Error('Appointment letter reference and signed ToR reference are required for Blocker 2.');
    }
    if (!evidence.clinicalSafetyCaseApprovalRef) {
      throw new Error('Clinical Safety Case approval reference is required for Blocker 2.');
    }

    this.csoAppointment = evidence;

    const blocker = this.blockers.get('BLOCKER_2_CSO_APPOINTMENT')!;
    blocker.status = 'EVIDENCE_SUBMITTED';
    blocker.verificationNotes =
      `CSO appointment references submitted by ${closedBy}; license, appointment, and clinical safety approval have not been independently verified. Blocker remains open.`;

    blocker.evidenceArtifacts.push({
      id: `art-blk2-${Date.now()}`,
      title: `CSO Appointment Letter & Terms of Reference - ${evidence.csoName}`,
      documentReference: evidence.appointmentLetterRef,
      submittedBy: closedBy,
      submittedAt: new Date().toISOString(),
      verificationLevel: 'NOT_VERIFIED',
    });

    // Update reconciled dossier item
    const recItem = this.reconciledDossier.find((r) => r.id === 'rec-cso-appointment');
    if (recItem) {
      recItem.reconciledStatus = 'DOCUMENTED';
      recItem.authoritativeSourceOrDocRef = evidence.appointmentLetterRef;
      recItem.justificationNotes = `Appointment reference submitted; no independent license or appointment verification has occurred: ${evidence.appointmentLetterRef}.`;
    }
  }

  /**
   * Close Blocker 3: Physical Infrastructure Commissioning
   */
  public closeBlocker3PhysicalInfrastructure(
    evidence: InfrastructureCommissioningEvidence,
    closedBy: string
  ): void {
    if (evidence.measuredOffGridAutonomyHours < 8) {
      throw new Error('Measured off-grid battery autonomy must be at least 8 hours for clinical resilience.');
    }
    if (!evidence.wpa3SecurityConfirmed) {
      throw new Error('WPA3 wireless security confirmation is mandatory for clinical network isolation.');
    }
    if (!evidence.powerFailureCutoverTestPassed) {
      throw new Error('Power failure cold cutover test must pass without data loss or corruption.');
    }
    if (!evidence.enrolledTabletSerials || evidence.enrolledTabletSerials.length === 0) {
      throw new Error('At least one physical enrolled tablet serial must be documented.');
    }

    this.infrastructureCommissioning = evidence;

    const blocker = this.blockers.get('BLOCKER_3_PHYSICAL_INFRASTRUCTURE')!;
    blocker.status = 'EVIDENCE_SUBMITTED';
    blocker.verificationNotes =
      `Infrastructure commissioning details submitted by ${closedBy}; physical installation, measurements, and test results have not been independently verified. Blocker remains open.`;

    blocker.evidenceArtifacts.push({
      id: `art-blk3-${Date.now()}`,
      title: `Site Infrastructure Commissioning Report - ${evidence.localNetworkSsid}`,
      documentReference: evidence.commissioningSignOffRef,
      submittedBy: closedBy,
      submittedAt: new Date().toISOString(),
      verificationLevel: 'NOT_VERIFIED',
    });

    // Update reconciled dossier items
    const recNet = this.reconciledDossier.find((r) => r.id === 'rec-network-commissioning');
    if (recNet) {
      recNet.reconciledStatus = 'DOCUMENTED';
      recNet.authoritativeSourceOrDocRef = evidence.commissioningSignOffRef;
      recNet.justificationNotes = `Network commissioning details submitted; no site inspection or independent verification has occurred.`;
    }
    const recHw = this.reconciledDossier.find((r) => r.id === 'rec-hardware-solar-specs');
    if (recHw) {
      recHw.reconciledStatus = 'DOCUMENTED';
      recHw.authoritativeSourceOrDocRef = evidence.commissioningSignOffRef;
      recHw.justificationNotes = `Hardware specifications submitted; procurement, installation, and measured autonomy have not been independently verified.`;
    }
  }

  /**
   * Close Blocker 4: Workforce Training & Competency Verification
   */
  public closeBlocker4WorkforceCompetency(
    evidence: WorkforceReadinessEvidence,
    closedBy: string
  ): void {
    if (evidence.staffRecords.length === 0) {
      throw new Error('Staff competency records are mandatory for Blocker 4 closure.');
    }

    const failedStaff = evidence.staffRecords.filter((s) => s.competencyExamScorePercentage < 85);
    if (failedStaff.length > 0) {
      throw new Error(
        `Cannot close Blocker 4: ${failedStaff.length} staff member(s) scored below the mandatory 85% competency threshold.`
      );
    }

    if (!evidence.allAccountsProvisionedWithRBAC) {
      throw new Error('All trained staff accounts must be provisioned with strictly separated RBAC roles.');
    }

    this.workforceReadiness = evidence;

    const blocker = this.blockers.get('BLOCKER_4_WORKFORCE_COMPETENCY')!;
    blocker.status = 'EVIDENCE_SUBMITTED';
    blocker.verificationNotes =
      `Workforce training and competency details submitted by ${closedBy}; staff records, scores, supervision, and RBAC provisioning have not been independently verified. Blocker remains open.`;

    blocker.evidenceArtifacts.push({
      id: `art-blk4-${Date.now()}`,
      title: `Workforce Competency Certification & Account Register`,
      documentReference: evidence.trainingDirectorSignoffRef,
      submittedBy: closedBy,
      submittedAt: new Date().toISOString(),
      verificationLevel: 'NOT_VERIFIED',
    });
  }

  /**
   * Close Blocker 5: Physical On-Site SAT (17 Categories)
   */
  public closeBlocker5PhysicalOnSiteSat(
    evidence: PhysicalOnSiteSatEvidence,
    closedBy: string
  ): void {
    const requiredCategories: SatCategory[] = [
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

    if (evidence.totalCategoryResults.length < 17) {
      throw new Error(
        `All 17 SAT categories must be physically executed on site (received ${evidence.totalCategoryResults.length}).`
      );
    }

    for (const cat of requiredCategories) {
      const rec = evidence.totalCategoryResults.find((r) => r.category === cat);
      if (!rec) {
        throw new Error(`Missing on-site SAT verification record for category: ${cat}`);
      }
      if (rec.testResult !== 'PASS') {
        throw new Error(
          `Cannot close Blocker 5: Category ${cat} result is ${rec.testResult}. All 17 categories must PASS.`
        );
      }
    }

    this.onSiteSatSummary = evidence;

    const blocker = this.blockers.get('BLOCKER_5_PHYSICAL_ONSITE_SAT')!;
    blocker.status = 'EVIDENCE_SUBMITTED';
    blocker.verificationNotes =
      `SAT results submitted by ${closedBy}; no facility, physical tablet execution, or independent test evidence has been verified. Blocker remains open.`;

    blocker.evidenceArtifacts.push({
      id: `art-blk5-${Date.now()}`,
      title: `On-Site SAT Completion Certificate - 17 Categories Verified`,
      documentReference: evidence.satCompletionCertificateRef,
      submittedBy: closedBy,
      submittedAt: new Date().toISOString(),
      verificationLevel: 'NOT_VERIFIED',
    });
  }

  // --------------------------------------------------------------------------
  // 4. GO/NO-GO MOBILIZATION BOARD EVALUATION & DUAL SIGN-OFF
  // --------------------------------------------------------------------------
  public evaluateGoNoGoMobilization(
    _csoSignoff?: { signed: boolean; csoName: string; comments: string },
    _facilityOfficialSignoff?: { signed: boolean; officialName: string; comments: string }
  ): MobilizationBoardDecision {
    const blockers = Array.from(this.blockers.values());
    const openBlockers = blockers.filter((blocker) => blocker.status !== 'VERIFIED_CLOSED');
    const closedCount = blockers.length - openBlockers.length;

    // Submitted references are not independently verified evidence. This prototype
    // cannot issue a mobilization authorization or accept caller-supplied sign-offs.
    return {
      decisionId: `mob-decision-${Date.now()}`,
      evaluatedAt: new Date().toISOString(),
      outcome: 'NOT_READY',
      allBlockersClosed: false,
      blockerSummary: {
        totalBlockers: 5,
        closedCount,
        openBlockerIds: openBlockers.map((blocker) => blocker.id),
      },
      reconciliationAuditConfirmed: false,
      clinicalSafetyOfficerSignoff: {
        signed: false,
        csoName: 'Not appointed',
        comments: 'No formally appointed and independently verified Clinical Safety Officer sign-off is recorded.',
      },
      facilityAuthorizingOfficialSignoff: {
        signed: false,
        officialName: 'Not appointed',
        comments: 'No authorized facility official or verified facility authorization is recorded.',
      },
      statutoryDisclaimer: TRACK4_STATUTORY_DISCLAIMER,
    };
  }

  // --------------------------------------------------------------------------
  // 5. UNSEALED MOBILIZATION PLANNING DOSSIER GENERATION
  // --------------------------------------------------------------------------
  public generateMobilizationDossierPackage(
    boardDecision: MobilizationBoardDecision
  ): FirstSiteMobilizationDossierPackage {
    const currentStores = ALL_STORE_NAMES.length;
    if (currentStores !== 362) {
      throw new Error(
        `PLATFORM BASELINE DRIFT DETECTED: Expected exactly 362 IndexedDB stores, found ${currentStores}.`
      );
    }

    return {
      dossierId: `mob-dossier-pkg-${Date.now()}`,
      generatedAt: new Date().toISOString(),
      databaseStoreCount: currentStores,
      baselineFrozen: true,
      facilityAuthorization: this.facilityAuthorization,
      csoAppointment: this.csoAppointment,
      infrastructureCommissioning: this.infrastructureCommissioning,
      workforceReadiness: this.workforceReadiness,
      onSiteSatSummary: this.onSiteSatSummary,
      reconciledReadinessAudit: [...this.reconciledDossier],
      blockerClosureRecords: Array.from(this.blockers.values()),
      boardDecision,
      dossierSealStatus: 'NOT_SEALED',
      explicitRealityAffirmations: [
        'This is a planning dossier only; no pilot facility has been selected or authorized.',
        'No operational blocker is independently verified closed; submitted references remain unverified.',
        'No on-site SAT has been performed; local automated tests are not site acceptance.',
        'No Clinical Safety Officer or facility authorizing official has been formally appointed in this record.',
        'No government approval, external certification, or go-live authorization is claimed.',
        'The 362 IndexedDB store count is a source-code baseline and does not imply field-device validation.',
        'No Ethiopian statutory medical-record retention period has been verified or configured.',
      ],
      statutoryDisclaimer: TRACK4_STATUTORY_DISCLAIMER,
    };
  }
}

export const firstSiteMobilizationService = new FirstSiteMobilizationService();
