/**
 * Jano Health — Post-Deployment Clinical Safety Surveillance Service
 * Post-Core Track 1
 *
 * Governs active clinical safety surveillance, hazard logs, post-deployment clinical
 * incident reporting, and mandatory separation from ordinary IT support.
 *
 * HARD INVARIANTS:
 * - Clinical safety incidents can NEVER be downgraded, redirected to, or hidden in technical support tickets.
 * - AI capabilities remain strictly advisory; autonomous clinical mutations remain PROHIBITED.
 * - Emergency care access must never be blocked by surveillance actions or administrative pauses.
 * - Clinical incident closure requires explicit Clinical Safety Officer evaluation.
 */

import { traceabilityEvidenceService } from './traceabilityEvidenceService';

import {
  ClinicalHazardLogEntry,
  ClinicalIncidentReport,
  ClinicalSafetySeverity,
  IncidentDisposition,
} from '../../domain/postCoreTrack1Types';

export class ClinicalSafetySurveillanceService {
  private hazards: Map<string, ClinicalHazardLogEntry> = new Map();
  private incidents: Map<string, ClinicalIncidentReport> = new Map();

  constructor() {
    this.seedBaseline();
  }

  private seedBaseline() {
    // No site-specific hazards or clinical incidents are seeded. Empty registers
    // mean no reports have been entered, not that the product is clinically safe.
  }

  public getAllHazards(): ClinicalHazardLogEntry[] {
    return Array.from(this.hazards.values());
  }

  public getAllIncidents(): ClinicalIncidentReport[] {
    return Array.from(this.incidents.values());
  }

  public reportClinicalIncident(
    input: Omit<ClinicalIncidentReport, 'incidentId' | 'isSeparatedFromTechSupport' | 'clinicianReviewRequired' | 'disposition'>
  ): ClinicalIncidentReport {
    // HARD INVARIANT: Always strictly separated from tech support & clinician review required
    const incident: ClinicalIncidentReport = {
      ...input,
      incidentId: `inc-clin-${Date.now()}`,
      isSeparatedFromTechSupport: true,
      clinicianReviewRequired: true,
      disposition: 'UNDER_INVESTIGATION',
    };
    this.incidents.set(incident.incidentId, incident);
    return incident;
  }

  public closeClinicalIncident(
    incidentId: string,
    safetyOfficerId: string,
    disposition: IncidentDisposition,
    correctiveCapaId?: string,
    authorizationEvidenceRef?: string,
    closureEvidenceRef?: string
  ): { success: boolean; incident?: ClinicalIncidentReport; error?: string } {
    const inc = this.incidents.get(incidentId);
    if (!inc) return { success: false, error: 'Incident not found' };

    const appointmentArtifact = authorizationEvidenceRef
      ? traceabilityEvidenceService.getArtifactById(authorizationEvidenceRef)
      : undefined;
    const closureArtifact = closureEvidenceRef
      ? traceabilityEvidenceService.getArtifactById(closureEvidenceRef)
      : undefined;
    if (
      !safetyOfficerId ||
      !appointmentArtifact || !appointmentArtifact.isTamperEvident || !appointmentArtifact.verifiedByAssessorId || !appointmentArtifact.verifiedAt ||
      !closureArtifact || !closureArtifact.isTamperEvident || !closureArtifact.verifiedByAssessorId || !closureArtifact.verifiedAt
    ) {
      return {
        success: false,
        error: 'REJECTED: Incident closure requires independently verified CSO appointment evidence and a verified incident-review/closure artifact.',
      };
    }

    inc.disposition = disposition;
    inc.closedBySafetyOfficer = safetyOfficerId;
    inc.clinicalSafetyOfficerAuthorizationEvidenceRef = authorizationEvidenceRef;
    inc.closureEvidenceRef = closureEvidenceRef;
    inc.closedAt = new Date().toISOString();
    if (correctiveCapaId) {
      inc.correctiveCapaId = correctiveCapaId;
    }

    this.incidents.set(incidentId, inc);
    return { success: true, incident: inc };
  }
}

export const clinicalSafetySurveillanceService = new ClinicalSafetySurveillanceService();
