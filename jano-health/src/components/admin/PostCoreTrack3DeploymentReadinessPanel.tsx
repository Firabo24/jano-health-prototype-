/**
 * Jano Health — Post-Core Execution Track 3
 * First-Site Readiness Planning Center
 *
 * Operational Command Center for:
 * 1. Repository Reality Audit & Capability Matrix
 * 2. First-Site Dossier & Selection Lifecycle
 * 3. 5-Domain Facility Readiness Assessment
 * 4. 15-Phase Deployment Plan & Rollback Protections
 * 5. 17-Category Site Acceptance Testing (Synthetic vs On-Site)
 * 6. Clinical Safety, Offline & Fail-Closed Emergency Gates
 * 7. Human-Authorized Go/No-Go Decision & 20-Point Readiness Package
 */

import React, { useState } from 'react';
import {
  firstSiteReadinessService,
} from '../../services/postcore';
import {
  TRACK3_STATUTORY_DISCLAIMER,
  FirstSiteDeploymentReadinessPackage,
  SatCategory,
  GoNoGoOutcome,
} from '../../domain/postCoreTrack3Types';
import {
  ShieldAlert,
  Building,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FileCheck2,
  Lock,
  Layers,
  Cpu,
  Fingerprint,
  FileText,
  Activity,
  Download,
  Terminal,
  Clock,
  Sparkles,
} from 'lucide-react';

export const PostCoreTrack3DeploymentReadinessPanel: React.FC = () => {
  const [activeTab, setActiveTab] = useState<
    'audit' | 'dossier' | 'readiness' | 'plan' | 'sat' | 'gates' | 'decision_package'
  >('audit');

  const [dossier, setDossier] = useState(firstSiteReadinessService.getDossier());
  const [capabilityMatrix] = useState(firstSiteReadinessService.getCapabilityMatrix());
  const [deploymentPlan] = useState(firstSiteReadinessService.getDeploymentPlan());
  const [satExecutions, setSatExecutions] = useState(firstSiteReadinessService.getSatExecutions());
  const [readiness] = useState(firstSiteReadinessService.getReadinessAssessment());
  const [clinicalGates] = useState(firstSiteReadinessService.evaluateClinicalSafetyGates());
  const [securityGates] = useState(firstSiteReadinessService.evaluateProductionSecurityGates());
  const [decision, setDecision] = useState(firstSiteReadinessService.getDecisionDossier());
  const [readinessPkg, setReadinessPkg] = useState<FirstSiteDeploymentReadinessPackage | null>(null);
  const [runbookOpen, setRunbookOpen] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // Form states for recording On-Site SAT
  const [selectedSatCat, setSelectedSatCat] = useState<SatCategory>('OFFLINE');
  const [satOperator, setSatOperator] = useState('');
  const [satActualObs, setSatActualObs] = useState('');

  const handleRecordOnSiteSat = () => {
    setActionMessage('NOT RUN. No pilot facility has been selected or authorized. The prototype does not accept supplied text or hashes as on-site SAT evidence.');
  };

  const handleGeneratePackage = () => {
    try {
      const pkg = firstSiteReadinessService.generateReadinessPackage();
      setReadinessPkg(pkg);
      setActionMessage('Unsealed planning package generated. No cryptographic seal or go-live approval is claimed.');
    } catch (err: unknown) {
      setActionMessage(`Error: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleUpdateDecision = (outcome: GoNoGoOutcome) => {
    const res = firstSiteReadinessService.recordGoNoGoDecision({
      outcome,
      reviewerName: 'Not assigned',
      reviewerRole: 'No authorized facility reviewer appointed',
      licenseOrCredential: 'Not provided',
      rationale: 'No facility is selected or authorized; no site-readiness, clinical, legal, or independent evidence has been verified.',
    });
    if (res.success && res.dossier) {
      setDecision(res.dossier);
      setActionMessage('NOT_READY recorded. Human authorization is not verified and no go-live decision is issued.');
    } else {
      setActionMessage(`Decision update rejected: ${res.error}`);
    }
  };

  return (
    <div className="space-y-6 text-slate-100">
      {/* Statutory & Reality Banner */}
      <div className="bg-slate-900 border border-teal-500/40 rounded-lg p-4 bg-gradient-to-r from-slate-900 via-teal-950/20 to-slate-900">
        <div className="flex items-start gap-3">
          <Building className="w-5 h-5 text-teal-400 mt-0.5 shrink-0" />
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold tracking-wide text-emerald-300 uppercase">
                Post-Core Track 3 — First-Site Readiness Planning — No Site Selected
              </span>
              <span className="text-xs text-slate-400">· Site State:</span>
              <span className="text-xs font-mono font-bold text-amber-300 bg-amber-950/60 border border-amber-800 px-2 py-0.5 rounded">
                {dossier.siteSelectionState}
              </span>
              <span className="text-xs text-slate-400">· Readiness Outcome:</span>
              <span className="text-xs font-mono font-bold text-amber-300 bg-amber-950/60 border border-amber-800 px-2 py-0.5 rounded">
                {decision.outcome}
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed font-mono">
              {TRACK3_STATUTORY_DISCLAIMER}
            </p>
          </div>
        </div>
      </div>

      {actionMessage && (
        <div className="bg-slate-800 border border-emerald-500/50 text-emerald-300 px-4 py-2.5 rounded text-xs flex items-center justify-between">
          <span>{actionMessage}</span>
          <button
            onClick={() => setActionMessage(null)}
            className="text-slate-400 hover:text-white ml-4 text-xs font-mono"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Navigation Sub-Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        <button
          onClick={() => setActiveTab('audit')}
          className={`px-3 py-1.5 rounded text-xs font-medium transition-colors flex items-center gap-1.5 ${
            activeTab === 'audit'
              ? 'bg-teal-500 text-slate-950 font-bold'
              : 'text-slate-400 hover:text-white bg-slate-800/60'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          Reality Audit Matrix
        </button>
        <button
          onClick={() => setActiveTab('dossier')}
          className={`px-3 py-1.5 rounded text-xs font-medium transition-colors flex items-center gap-1.5 ${
            activeTab === 'dossier'
              ? 'bg-emerald-500 text-slate-950 font-bold'
              : 'text-slate-400 hover:text-white bg-slate-800/60'
          }`}
        >
          <Building className="w-3.5 h-3.5" />
          Candidate Site Dossier
        </button>
        <button
          onClick={() => setActiveTab('readiness')}
          className={`px-3 py-1.5 rounded text-xs font-medium transition-colors flex items-center gap-1.5 ${
            activeTab === 'readiness'
              ? 'bg-emerald-500 text-slate-950 font-bold'
              : 'text-slate-400 hover:text-white bg-slate-800/60'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          5-Domain Readiness Assessment
        </button>
        <button
          onClick={() => setActiveTab('plan')}
          className={`px-3 py-1.5 rounded text-xs font-medium transition-colors flex items-center gap-1.5 ${
            activeTab === 'plan'
              ? 'bg-emerald-500 text-slate-950 font-bold'
              : 'text-slate-400 hover:text-white bg-slate-800/60'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          15-Phase Deployment Plan
        </button>
        <button
          onClick={() => setActiveTab('sat')}
          className={`px-3 py-1.5 rounded text-xs font-medium transition-colors flex items-center gap-1.5 ${
            activeTab === 'sat'
              ? 'bg-emerald-500 text-slate-950 font-bold'
              : 'text-slate-400 hover:text-white bg-slate-800/60'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          SAT 17 Categories — Not Run
        </button>
        <button
          onClick={() => setActiveTab('gates')}
          className={`px-3 py-1.5 rounded text-xs font-medium transition-colors flex items-center gap-1.5 ${
            activeTab === 'gates'
              ? 'bg-emerald-500 text-slate-950 font-bold'
              : 'text-slate-400 hover:text-white bg-slate-800/60'
          }`}
        >
          <Lock className="w-3.5 h-3.5" />
          Clinical Safety & Security Gates
        </button>
        <button
          onClick={() => setActiveTab('decision_package')}
          className={`px-3 py-1.5 rounded text-xs font-medium transition-colors flex items-center gap-1.5 ${
            activeTab === 'decision_package'
              ? 'bg-emerald-500 text-slate-950 font-bold'
              : 'text-slate-400 hover:text-white bg-slate-800/60'
          }`}
        >
          <FileCheck2 className="w-3.5 h-3.5" />
          NOT_READY Dossier & Planning Package
        </button>
      </div>

      {/* TAB 1: REALITY AUDIT MATRIX */}
      {activeTab === 'audit' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
              <div>
                <h3 className="text-sm font-semibold text-white">Repository Reality Audit Matrix</h3>
                <p className="text-xs text-slate-400">
                  Separates internal software test verification from genuine on-site facility verification and third-party regulatory certification.
                </p>
              </div>
              <div className="text-xs font-mono text-emerald-400 bg-emerald-950/40 border border-emerald-800/50 px-2.5 py-1 rounded">
                362 IndexedDB stores in source schema — not field validated
              </div>
            </div>

            <div className="space-y-3">
              {capabilityMatrix.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 bg-slate-950/60 border border-slate-800 rounded text-xs space-y-2"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="font-semibold text-white">{item.capabilityName}</div>
                    <div className="flex items-center gap-2 text-[10px] font-mono">
                      <span className="text-slate-400">Category: {item.category}</span>
                      <span>·</span>
                      <span className="text-emerald-400 bg-emerald-950/50 border border-emerald-800/60 px-1.5 py-0.5 rounded">
                        {item.classification}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px] pt-1 border-t border-slate-900">
                    <div className="p-1.5 bg-slate-900/80 rounded border border-slate-800">
                      <span className="text-slate-500 block text-[10px]">Implemented</span>
                      <span className={item.implemented ? "text-teal-300 font-medium" : "text-slate-400 font-medium"}>{item.implemented ? "YES — CODE PRESENT" : "NO — NOT CONFIGURED"}</span>
                    </div>
                    <div className="p-1.5 bg-slate-900/80 rounded border border-slate-800">
                      <span className="text-slate-500 block text-[10px]">Internal Tests</span>
                      <span className={item.internallyVerified ? "text-teal-300 font-medium" : "text-amber-300 font-medium"}>{item.internallyVerified ? "VERIFIED" : "NOT VERIFIED IN THIS DOSSIER"}</span>
                    </div>
                    <div className="p-1.5 bg-slate-900/80 rounded border border-slate-800">
                      <span className="text-slate-500 block text-[10px]">On-Site Tested</span>
                      <span className="text-amber-300 font-medium">{item.siteVerified ? "VERIFIED" : "NOT VERIFIED"}</span>
                    </div>
                    <div className="p-1.5 bg-slate-900/80 rounded border border-slate-800">
                      <span className="text-slate-500 block text-[10px]">External Assessed</span>
                      <span className="text-slate-400 font-medium">{item.externallyAssessed ? "ASSESSED" : "NOT ASSESSED"}</span>
                    </div>
                    <div className="p-1.5 bg-slate-900/80 rounded border border-slate-800">
                      <span className="text-slate-500 block text-[10px]">Prod Configured</span>
                      <span className="text-slate-400 font-medium">{item.productionConfigured ? "CONFIGURED" : "NOT CONFIGURED"}</span>
                    </div>
                  </div>

                  <div className="text-[10px] text-slate-400 space-y-0.5 pt-1">
                    <div>Evidence: <span className="font-mono text-slate-300">{item.evidenceReference}</span></div>
                    {item.discrepanciesOrGaps.map((gap, gIdx) => (
                      <div key={gIdx} className="text-amber-400/90 font-mono">
                        · Reality Boundary: {gap}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CANDIDATE SITE DOSSIER */}
      {activeTab === 'dossier' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4 border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-white">First-Site Candidate Profile Dossier</h3>
                <p className="text-xs text-slate-400">
                  Target Country: {dossier.targetCountry} · Fields requiring on-site evidence are tagged explicitly.
                </p>
              </div>
              <div className="text-xs font-mono text-amber-300 bg-amber-950/60 border border-amber-800 px-2 py-0.5 rounded">
                State: {dossier.siteSelectionState}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-slate-950/60 border border-slate-800 rounded space-y-1">
                <span className="text-[10px] text-slate-500 uppercase tracking-wider block">Facility Name</span>
                <div className="font-medium text-white">{dossier.facilityName.value}</div>
                <div className="text-[10px] font-mono text-amber-400">{dossier.facilityName.status}</div>
              </div>

              <div className="p-3 bg-slate-950/60 border border-slate-800 rounded space-y-1">
                <span className="text-[10px] text-slate-500 uppercase tracking-wider block">Facility Location</span>
                <div className="font-medium text-white">{dossier.facilityLocation.value}</div>
                <div className="text-[10px] font-mono text-amber-400">{dossier.facilityLocation.status}</div>
              </div>

              <div className="p-3 bg-slate-950/60 border border-slate-800 rounded space-y-1">
                <span className="text-[10px] text-slate-500 uppercase tracking-wider block">Clinical Safety Officer</span>
                <div className="font-medium text-white">{dossier.clinicalSafetyOfficer.value}</div>
                <div className="text-[10px] font-mono text-amber-400">{dossier.clinicalSafetyOfficer.status}</div>
              </div>

              <div className="p-3 bg-slate-950/60 border border-slate-800 rounded space-y-1">
                <span className="text-[10px] text-slate-500 uppercase tracking-wider block">Technical Deployment Lead</span>
                <div className="font-medium text-white">{dossier.technicalDeploymentOwner.value}</div>
                <div className="text-[10px] font-mono text-emerald-400">{dossier.technicalDeploymentOwner.status}</div>
              </div>

              <div className="p-3 bg-slate-950/60 border border-slate-800 rounded space-y-1">
                <span className="text-[10px] text-slate-500 uppercase tracking-wider block">Power & Backup Continuity</span>
                <div className="font-medium text-white">{dossier.powerAndBackupPower.value}</div>
                <div className="text-[10px] font-mono text-amber-400">{dossier.powerAndBackupPower.status}</div>
              </div>

              <div className="p-3 bg-slate-950/60 border border-slate-800 rounded space-y-1">
                <span className="text-[10px] text-slate-500 uppercase tracking-wider block">Hardware Device Inventory</span>
                <div className="font-medium text-white">{dossier.hardwareDeviceInventory.value.join(' · ')}</div>
                <div className="text-[10px] font-mono text-amber-400">{dossier.hardwareDeviceInventory.status}</div>
              </div>

              <div className="p-3 bg-slate-950/60 border border-slate-800 rounded space-y-1">
                <span className="text-[10px] text-slate-500 uppercase tracking-wider block">Intended User Roles</span>
                <div className="font-medium text-white">{dossier.intendedUserRoles.value.join(', ')}</div>
                <div className="text-[10px] font-mono text-emerald-400">{dossier.intendedUserRoles.status}</div>
              </div>

              <div className="p-3 bg-slate-950/60 border border-slate-800 rounded space-y-1">
                <span className="text-[10px] text-slate-500 uppercase tracking-wider block">Intended Modules</span>
                <div className="font-medium text-white">{dossier.intendedModules.value.join(', ')}</div>
                <div className="text-[10px] font-mono text-emerald-400">{dossier.intendedModules.status}</div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-800">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                Documented Site Limitations & Risks
              </h4>
              <div className="space-y-1">
                {dossier.knownLimitationsAndRisks.map((risk, rIdx) => (
                  <div key={rIdx} className="text-xs text-slate-300 flex items-center gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>{risk}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: 5-DOMAIN READINESS ASSESSMENT */}
      {activeTab === 'readiness' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
            <h3 className="text-sm font-semibold text-white mb-1">
              5-Domain Facility Readiness Assessment
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Comprehensive readiness audit across Infrastructure, Clinical, Workforce, Governance, and Integration.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Infrastructure */}
              <div className="p-4 bg-slate-950/70 border border-slate-800 rounded text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">1. Infrastructure Readiness</span>
                  <span className="text-[10px] font-mono text-amber-300 bg-amber-950/50 border border-amber-800 px-1.5 py-0.5 rounded">
                    {readiness.infrastructure.status}
                  </span>
                </div>
                <ul className="text-slate-300 space-y-1 text-[11px]">
                  <li>· Hardware compatibility: Not assessed — no site or device selected</li>
                  <li>· Source schema: 362 IndexedDB stores; no facility storage qualification</li>
                  <li>· Power and backup: Not assessed — site survey required</li>
                  <li>· Offline workflow: Code is present; current CI status and facility behavior are not asserted here</li>
                </ul>
              </div>

              {/* Clinical */}
              <div className="p-4 bg-slate-950/70 border border-slate-800 rounded text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">2. Clinical Readiness</span>
                  <span className="text-[10px] font-mono text-amber-300 bg-amber-950/50 border border-amber-800 px-1.5 py-0.5 rounded">
                    {readiness.clinical.status}
                  </span>
                </div>
                <ul className="text-slate-300 space-y-1 text-[11px]">
                  <li>· Intended workflows: Triage, Outpatient SOAP, Dispense</li>
                  <li>· Emergency care protection: Not clinically validated or site verified</li>
                  <li>· Medication formulary: Not loaded or verified for an authorized facility</li>
                  <li>· Clinical Safety Officer: Not appointed</li>
                </ul>
              </div>

              {/* Workforce */}
              <div className="p-4 bg-slate-950/70 border border-slate-800 rounded text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">3. Workforce Readiness</span>
                  <span className="text-[10px] font-mono text-slate-400 bg-slate-900 border border-slate-800 px-1.5 py-0.5 rounded">
                    {readiness.workforce.status}
                  </span>
                </div>
                <ul className="text-slate-300 space-y-1 text-[11px]">
                  <li>· Staff accounts: No facility roster or provisioning evidence</li>
                  <li>· Training curriculum: Planning template only; no staff trained</li>
                  <li>· Competency assessments: No records present</li>
                  <li>· Escalation contacts: Not assigned; support agreement pending</li>
                </ul>
              </div>

              {/* Governance */}
              <div className="p-4 bg-slate-950/70 border border-slate-800 rounded text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">4. Governance Readiness</span>
                  <span className="text-[10px] font-mono text-amber-300 bg-amber-950/50 border border-amber-800 px-1.5 py-0.5 rounded">
                    {readiness.governance.status}
                  </span>
                </div>
                <ul className="text-slate-300 space-y-1 text-[11px]">
                  <li>· Site acceptance criteria: Draft; facility approval not recorded</li>
                  <li>· Medical-record retention: Not configured; authoritative Ethiopian source pending</li>
                  <li>· Incident procedures: Not adopted by a pilot facility</li>
                  <li>· Facility authorization: Not obtained</li>
                </ul>
              </div>
            </div>

            {/* Integration */}
            <div className="mt-4 p-4 bg-slate-950/70 border border-slate-800 rounded text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white">5. External Integration Readiness</span>
                <span className="text-[10px] font-mono text-amber-300 bg-amber-950/50 border border-amber-800 px-1.5 py-0.5 rounded">
                  {readiness.integration.status}
                </span>
              </div>
              <div className="space-y-1.5">
                {readiness.integration.integrations.map((int, iIdx) => (
                  <div
                    key={iIdx}
                    className="p-2.5 bg-slate-900 rounded border border-slate-800 flex items-center justify-between text-[11px]"
                  >
                    <div>
                      <div className="font-semibold text-slate-200">{int.systemName}</div>
                      <div className="text-[10px] text-slate-400">{int.purpose} · {int.testNotes}</div>
                    </div>
                    <span className="text-[10px] font-mono text-amber-400 bg-amber-950/40 px-2 py-0.5 rounded">
                      {int.state}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Unresolved Blockers */}
            <div className="mt-4 pt-3 border-t border-slate-800">
              <h4 className="text-xs font-bold text-rose-400 uppercase tracking-wider mb-2">
                Active Go-Live Blockers ({readiness.unresolvedBlockers.length})
              </h4>
              <div className="space-y-1.5">
                {readiness.unresolvedBlockers.map((b, bIdx) => (
                  <div
                    key={bIdx}
                    className="p-2 bg-rose-950/30 border border-rose-900/50 rounded text-xs text-rose-300 flex items-start gap-2"
                  >
                    <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <span>{b}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: 15-PHASE DEPLOYMENT PLAN */}
      {activeTab === 'plan' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
            <h3 className="text-sm font-semibold text-white mb-1">
              15-Phase Facility Deployment & Onboarding Plan
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Standardized progression with explicit gates, responsible roles, criteria, and rollback contingencies.
            </p>

            <div className="space-y-2">
              {deploymentPlan.map((phase) => (
                <div
                  key={phase.phaseNumber}
                  className="p-3 bg-slate-950/60 border border-slate-800 rounded text-xs flex flex-col md:flex-row md:items-center justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-amber-400 font-bold text-[11px]">
                        Phase {phase.phaseNumber}
                      </span>
                      <span className="font-semibold text-white">{phase.name}</span>
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                          phase.status === 'COMPLETED'
                            ? 'text-emerald-400 bg-emerald-950/50'
                            : phase.status === 'IN_PROGRESS'
                            ? 'text-amber-400 bg-amber-950/50'
                            : 'text-slate-400 bg-slate-900'
                        }`}
                      >
                        {phase.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Criteria: {phase.acceptanceCriteria} · Role: {phase.responsibleRole}
                    </div>
                  </div>
                  <div className="text-right shrink-0 text-[10px] text-slate-500">
                    Rollback: {phase.rollbackArrangement}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: SAT 17 CATEGORIES */}
      {activeTab === 'sat' && (
        <div className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
              <div>
                <h3 className="text-sm font-semibold text-white">Site Acceptance Testing (SAT) — 17 Categories</h3>
                <p className="text-xs text-slate-400">
                  Clearly distinguishes locally executed synthetic tests from tests actually performed on physical tablets at the facility.
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-400">Synthetic Passing:</span>
                <span className="font-mono text-amber-300 font-bold">{satExecutions.filter((t) => t.environment === 'LOCAL_SYNTHETIC' && t.result === 'PASS').length}/17</span>
                <span className="text-slate-500">|</span>
                <span className="text-slate-400">On-Site Verified:</span>
                <span className="font-mono text-amber-400 font-bold">
                  {satExecutions.filter((t) => t.environment === 'FACILITY_ON_SITE' && t.result === 'PASS').length}/17
                </span>
              </div>
            </div>

            {/* Test Execution Recorder Form */}
            <div className="p-4 bg-slate-950 rounded border border-slate-800 text-xs space-y-3 mb-5">
              <span className="font-semibold text-emerald-400 block">
                On-Site SAT is disabled until a facility and evidence verifier exist
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">SAT Category</label>
                  <select
                    value={selectedSatCat}
                    onChange={(e) => setSelectedSatCat(e.target.value as SatCategory)}
                    className="w-full bg-slate-900 border border-slate-700 text-xs rounded p-1.5 text-slate-200"
                  >
                    <option value="IDENTITY">IDENTITY</option>
                    <option value="ENCOUNTER">ENCOUNTER</option>
                    <option value="CLINICAL">CLINICAL</option>
                    <option value="LABORATORY">LABORATORY</option>
                    <option value="RADIOLOGY">RADIOLOGY</option>
                    <option value="MEDICATION">MEDICATION</option>
                    <option value="PHARMACY">PHARMACY</option>
                    <option value="EMERGENCY">EMERGENCY</option>
                    <option value="REFERRAL">REFERRAL</option>
                    <option value="OFFLINE">OFFLINE</option>
                    <option value="SYNCHRONIZATION">SYNCHRONIZATION</option>
                    <option value="SECURITY">SECURITY</option>
                    <option value="INTEROPERABILITY">INTEROPERABILITY</option>
                    <option value="BACKUP">BACKUP</option>
                    <option value="RESTORE">RESTORE</option>
                    <option value="REPORTING">REPORTING</option>
                    <option value="AI_GOVERNANCE">AI_GOVERNANCE</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Test Operator</label>
                  <input
                    type="text"
                    value={satOperator}
                    disabled
                    placeholder="Not available — no facility selected"
                    onChange={(e) => setSatOperator(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 text-xs rounded p-1.5 text-slate-200"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 block mb-1">Observed Behavior</label>
                  <input
                    type="text"
                    value={satActualObs}
                    disabled
                    placeholder="No site execution has occurred"
                    onChange={(e) => setSatActualObs(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 text-xs rounded p-1.5 text-slate-200"
                  />
                </div>
              </div>
              <button
                disabled
                onClick={handleRecordOnSiteSat}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-teal-500 text-white rounded text-xs font-semibold transition-colors"
              >
                SAT NOT RUN — facility not selected
              </button>
            </div>

            {/* List of 17 SAT tests */}
            <div className="space-y-2">
              {satExecutions.map((t) => (
                <div
                  key={t.testId}
                  className="p-3 bg-slate-950/60 border border-slate-800 rounded text-xs flex flex-col md:flex-row md:items-center justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-amber-400 font-bold">{t.category}</span>
                      <span className="text-slate-300">{t.description}</span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Observed: {t.actualObservedBehavior} · Operator: {t.testOperator ?? 'Not assigned'}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                        t.environment === 'FACILITY_ON_SITE'
                          ? 'text-emerald-300 bg-emerald-950/60 border border-emerald-800 font-bold'
                          : 'text-slate-400 bg-slate-900 border border-slate-800'
                      }`}
                    >
                      {t.environment}
                    </span>
                    <span className="text-amber-300 font-mono font-bold">{t.result}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: CLINICAL SAFETY & SECURITY GATES */}
      {activeTab === 'gates' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
            <h3 className="text-sm font-semibold text-white mb-1">
              Clinical Safety & Fail-Closed Emergency Gates
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Hard architectural invariants protecting emergency patient care, offline documentation, and human clinician review.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-slate-950/60 border border-slate-800 rounded space-y-1">
                <span className="text-slate-500 block text-[10px]">Clinician Review Required</span>
                <span className="text-teal-300 font-bold">{clinicalGates.clinicianReviewRequired ? "TRUE — REQUIRED" : "NOT VERIFIED"}</span>
                <p className="text-[10px] text-slate-400">No clinical AI model is configured; clinician review remains a required design constraint.</p>
              </div>

              <div className="p-3 bg-slate-950/60 border border-slate-800 rounded space-y-1">
                <span className="text-slate-500 block text-[10px]">Autonomous Mutation Allowed</span>
                <span className="text-teal-300 font-bold">{clinicalGates.isAutonomousMutationAllowed ? "TRUE — NOT ACCEPTABLE" : "FALSE — PROHIBITED"}</span>
                <p className="text-[10px] text-slate-400">Zero automated database mutations permitted.</p>
              </div>

              <div className="p-3 bg-slate-950/60 border border-slate-800 rounded space-y-1">
                <span className="text-slate-500 block text-[10px]">Emergency Triage Protection</span>
                <span className="text-amber-300 font-bold">{clinicalGates.emergencyTriageProtectionActive ? "VERIFIED" : "NOT VERIFIED"}</span>
                <p className="text-[10px] text-slate-400">Requires clinical and site validation before live use.</p>
              </div>

              <div className="p-3 bg-slate-950/60 border border-slate-800 rounded space-y-1">
                <span className="text-slate-500 block text-[10px]">Wrong-Patient Prevention</span>
                <span className="text-amber-300 font-bold">{clinicalGates.wrongPatientPreventionVerified ? "VERIFIED" : "NOT VERIFIED"}</span>
                <p className="text-[10px] text-slate-400">Identity workflow has not been validated at a facility.</p>
              </div>

              <div className="p-3 bg-slate-950/60 border border-slate-800 rounded space-y-1">
                <span className="text-slate-500 block text-[10px]">Offline Mesh Synchronization</span>
                <span className="text-amber-300 font-bold">{clinicalGates.queueRecoveryAndSyncVerified ? "VERIFIED" : "NOT VERIFIED"}</span>
                <p className="text-[10px] text-slate-400">No site synchronization or data-loss validation has been performed.</p>
              </div>

              <div className="p-3 bg-slate-950/60 border border-slate-800 rounded space-y-1">
                <span className="text-slate-500 block text-[10px]">Medical Data Retention</span>
                <span className="text-amber-300 font-bold">{readiness.governance.statutoryRetentionPolicyEnacted ? "VERIFIED" : "NOT CONFIGURED"}</span>
                <p className="text-[10px] text-slate-400">No statutory retention duration has been verified or configured.</p>
              </div>
            </div>
            <div className="mt-5 pt-4 border-t border-slate-800">
              <h4 className="text-xs font-bold text-white mb-3">Production Security Readiness — Not Verified</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 text-[11px]">
                {[
                  ['Fail-closed authentication', securityGates.failClosedAuthEnforced],
                  ['Facility / tenant isolation', securityGates.tenantFacilityIsolationEnforced],
                  ['Production credentials sanitized', securityGates.zeroDevCredentialsInProd],
                  ['Audit logging active', securityGates.auditLoggingActive],
                  ['Privacy-preserving telemetry', securityGates.privacyPreservingTelemetryEnforced],
                  ['Backup encryption', securityGates.backupEncryptionEnforced],
                  ['Dependency integrity', securityGates.dependencyIntegrityVerified],
                ].map(([label, verified]) => (
                  <div key={String(label)} className="p-2 bg-slate-950 border border-slate-800 rounded flex items-center justify-between gap-2">
                    <span className="text-slate-300">{String(label)}</span>
                    <span className="text-amber-300 font-mono">{verified ? 'VERIFIED' : 'NOT VERIFIED'}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: GO/NO-GO DOSSIER & READINESS PACKAGE */}
      {activeTab === 'decision_package' && (
        <div className="space-y-6">
          {/* Decision Dossier */}
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
              <div>
                <h3 className="text-sm font-semibold text-white">Go/No-Go Governance Decision</h3>
                <p className="text-xs text-slate-400">
                  This prototype can record NOT_READY only. No human authorization or go-live decision can be verified here.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Outcome:</span>
                <span
                  className={`text-xs font-mono font-bold px-2.5 py-1 rounded ${
                    decision.outcome === 'READY_FOR_AUTHORIZED_GO_LIVE'
                      ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                      : decision.outcome === 'READY_WITH_BLOCKERS'
                      ? 'bg-amber-950 text-amber-300 border border-amber-800'
                      : 'bg-rose-950 text-rose-300 border border-rose-800'
                  }`}
                >
                  {decision.outcome}
                </span>
              </div>
            </div>

            <div className="p-4 bg-slate-950 rounded border border-slate-800 text-xs space-y-2.5">
              <div>
                <span className="text-slate-500 block text-[10px]">Decision Rationale</span>
                <p className="text-slate-300 leading-relaxed">{decision.decisionRationale}</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-900 text-[11px]">
                <div>
                  <span className="text-slate-500">Authorized Reviewer: </span>
                  <span className="text-white font-medium">{decision.authorizedReviewer.name}</span>
                </div>
                <div>
                  <span className="text-slate-500">Reviewer Credential: </span>
                  <span className="text-slate-300">{decision.authorizedReviewer.licenseOrCredential ?? 'Not provided'}</span>
                </div>
                <div>
                  <span className="text-slate-500">Signoff Timestamp: </span>
                  <span className="text-slate-300 font-mono">{decision.signoffTimestamp ?? 'Not signed'}</span>
                </div>
                <div>
                  <span className="text-slate-500">Human Authorization: </span>
                  <span className="text-amber-300 font-mono">{decision.humanAuthorizationVerified ? "VERIFIED" : "NOT VERIFIED / NOT SIGNED"}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 mt-4 pt-3 border-t border-slate-800">
              <button
                onClick={() => handleUpdateDecision('NOT_READY')}
                className="px-3 py-1.5 bg-rose-700/80 hover:bg-rose-700 text-white rounded text-xs font-medium"
              >
                Record NOT_READY
              </button>
            </div>          </div>

          {/* 20-Point Readiness Package Generator */}
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
              <div>
                <h3 className="text-sm font-semibold text-white">First-Site Readiness Planning Package</h3>
                <p className="text-xs text-slate-400">
                  Compiles a 20-section planning record with explicit evidence gaps. The package is not sealed and is not a deployment approval.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setRunbookOpen(!runbookOpen)}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded text-xs font-medium flex items-center gap-1.5"
                >
                  <Terminal className="w-3.5 h-3.5" />
                  {runbookOpen ? 'Hide Runbook' : 'View Planning Checklist'}
                </button>
                <button
                  onClick={handleGeneratePackage}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-semibold flex items-center gap-1.5 shadow-sm"
                >
                  <FileCheck2 className="w-3.5 h-3.5" />
                  Generate Unsealed Planning Package
                </button>
              </div>
            </div>

            {runbookOpen && (
              <pre className="p-4 bg-slate-950 border border-slate-800 rounded text-[11px] font-mono text-emerald-400/90 overflow-x-auto whitespace-pre-wrap mb-4">
                {firstSiteReadinessService.generateExecutableRunbook()}
              </pre>
            )}

            {readinessPkg && (
              <div className="p-4 bg-slate-950 border border-emerald-500/40 rounded text-xs space-y-3 font-mono">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <span className="font-bold text-emerald-400">
                    20-SECTION PLANNING PACKAGE — NOT SEALED
                  </span>
                  <span className="text-slate-400 text-[11px]">{readinessPkg.generatedAt}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  <div>Target Release: {readinessPkg.targetReleaseVersion}</div>
                  <div>IDB Stores: {readinessPkg.databaseStoreCount}</div>
                  <div>SAT Synthetic: {readinessPkg.section6_acceptanceTestMatrixSummary.passedSynthetic}/17</div>
                  <div>SAT Not Run: {readinessPkg.section6_acceptanceTestMatrixSummary.notRun}/17</div>
                  <div>SAT On-Site: {readinessPkg.section6_acceptanceTestMatrixSummary.passedOnSite}/17</div>
                </div>
                <div className="p-2.5 bg-slate-900 rounded border border-slate-800 text-[11px] space-y-1">
                  <span className="text-amber-400 font-bold block">Section 20: Explicit Unverified Statements</span>
                  {readinessPkg.section20_explicitUnverifiedStatements.map((stmt, sIdx) => (
                    <div key={sIdx} className="text-slate-300">· {stmt}</div>
                  ))}
                </div>
                <div className="pt-2 border-t border-slate-800 text-[11px] text-emerald-300 break-all">
                  PACKAGE SEAL STATUS: {readinessPkg.packageSealStatus}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
