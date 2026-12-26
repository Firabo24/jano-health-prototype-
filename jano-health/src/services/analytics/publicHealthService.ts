/**
 * Jano Health - Public Health Intelligence & Report Packaging Service
 * Clinical Core V14: Disease Surveillance, Health Equity, and Governed Packages
 * 
 * CRITICAL ARCHITECTURAL INVARIANTS:
 * 1. Independent of the clinical chart: NEVER writes diagnoses, encounters,
 *    or prescriptions into the clinical system.
 * 2. PublicHealthReportPackage lifecycle: DRAFT -> VALIDATED -> REVIEW_REQUIRED -> APPROVED -> EXPORTED.
 * 3. Unapproved reports must NEVER appear as official government/HMIS submissions.
 * 4. SHA-256 digests identify draft package contents; they are not digital signatures or official approvals.
 */

import {
  AggregationLevel,
  IntelligenceReport,
  PublicHealthReportPackage,
  ReportApprovalStatus,
} from '../../domain/analyticsTypes';
import { sha256 } from '../../domain/eventIntegrity';


export class PublicHealthIntelligenceService {
  private static instance: PublicHealthIntelligenceService;
  private packages: Map<string, PublicHealthReportPackage> = new Map();
  private reports: Map<string, IntelligenceReport> = new Map();

  private constructor() {}

  public static getInstance(): PublicHealthIntelligenceService {
    if (!PublicHealthIntelligenceService.instance) {
      PublicHealthIntelligenceService.instance = new PublicHealthIntelligenceService();
    }
    return PublicHealthIntelligenceService.instance;
  }

  /**
   * Generates a canonical PublicHealthReportPackage.
   */
  public async generateReportPackage(params: {
    title: string;
    reportingPeriod: string;
    level: AggregationLevel;
    scopeId: string;
    generatedBy: string;
  }): Promise<PublicHealthReportPackage> {
    const packageId = `pkg_${params.reportingPeriod}_${params.scopeId}_${Date.now().toString(36)}`;
    const pkg: PublicHealthReportPackage = {
      evidenceProvenance: 'SYNTHETIC',
      packageId,
      title: params.title,
      reportingPeriod: params.reportingPeriod,
      geographicScope: {
        level: params.level,
        scopeId: params.scopeId,
        facilitiesCount: 0,
      },
      indicatorDefinitions: [
        { code: 'IND_OPD_TOTAL', name: 'Total Outpatient Encounters', version: 1 },
        { code: 'IND_EMG_TOTAL', name: 'Emergency Presentations', version: 1 },
        { code: 'IND_LAB_TOTAL', name: 'Laboratory Investigations', version: 1 },
        { code: 'IND_REF_TOTAL', name: 'Referrals Outbound', version: 1 },
      ],
      indicatorValues: {
        IND_OPD_TOTAL: 0,
        IND_EMG_TOTAL: 0,
        IND_LAB_TOTAL: 0,
        IND_REF_TOTAL: 0,
      },
      dataQualitySummary: {
        overallCompletenessPercent: 0,
        reportingFacilitiesRatio: '0/0 — no independently verified reporting facilities',
        dataLimitationsNotes: ['Synthetic draft only. No live facility reporting feed or verified source data is connected.'],
      },
      provenance: {
        generatedBy: params.generatedBy,
        generatedAt: new Date().toISOString(),
        systemVersion: 'Jano Health Prototype — synthetic analytics draft',
      },
      approvalStatus: 'DRAFT',
      integrityHash: '',
    };

    pkg.integrityHash = sha256(JSON.stringify({ ...pkg, integrityHash: '' }));
    this.packages.set(packageId, pkg);
    return pkg;
  }

  /**
   * Approves and attests an official public health report package.
   */
  public approveReportPackage(
    _packageId: string,
    _approvedBy: string
  ): PublicHealthReportPackage {
    throw new Error('Official public-health report approval is disabled. No government/HMIS authority integration or authorized external sign-off is configured.');
  }

  public getPackage(packageId: string): PublicHealthReportPackage | undefined {
    return this.packages.get(packageId);
  }

  public listPackages(): PublicHealthReportPackage[] {
    return Array.from(this.packages.values()).sort(
      (a, b) => new Date(b.provenance.generatedAt).getTime() - new Date(a.provenance.generatedAt).getTime()
    );
  }

  /**
   * Generates a comprehensive, human-readable IntelligenceReport.
   */
  public async generateIntelligenceReport(params: {
    title: string;
    reportingPeriod: string;
    level: AggregationLevel;
    scopeId: string;
  }): Promise<IntelligenceReport> {
    const reportId = `rep-${params.reportingPeriod}-${params.scopeId}-${Date.now().toString(36)}`;
    const report: IntelligenceReport = {
      evidenceProvenance: 'SYNTHETIC',
      reportId,
      title: params.title,
      reportingPeriod: params.reportingPeriod,
      scope: { level: params.level, scopeId: params.scopeId },
      executiveSummary: `Draft prototype template for ${params.reportingPeriod}. No live facility data, verified reporting coverage, or public-health outcomes are connected.`,
      majorIndicators: {
        totalEncounters: 0,
        emergencyArrivals: 0,
        laboratoryTests: 0,
        referralsCompleted: 0,
      },
      dataQualityNotes: [
        'No independently verified facility data source is connected.',
        'All indicator values are intentionally unassessed; zero is not a claim of zero cases.',
      ],
      signals: [],
      operationalConstraints: ['No live emergency-load feed is configured.'],
      supplyRisks: ['No verified inventory feed is configured.'],
      aiNarrative: {
        summary: 'Template narrative only. No outbreak, referral, supply, or facility-performance finding is generated from unverified data.',
        citedMetrics: [],
        generatedAt: new Date().toISOString(),
        model: 'DEMO_TEMPLATE_ENGINE',
      },
      approvalStatus: 'DRAFT',
      version: 1,
      integrityHash: '',
      createdAt: new Date().toISOString(),
    };

    report.integrityHash = sha256(JSON.stringify({ ...report, integrityHash: '' }));
    this.reports.set(reportId, report);
    return report;
  }

  public getReport(reportId: string): IntelligenceReport | undefined {
    return this.reports.get(reportId);
  }
}

export const publicHealthIntelligenceService = PublicHealthIntelligenceService.getInstance();
