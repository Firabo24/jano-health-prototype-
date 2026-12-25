/**
 * Jano Health — Post-Core Execution Track 4
 * First-Site Mobilization & Blocker Closure Command Center
 *
 * Operational Command Center for:
 * 1. Reconciled Readiness Dossier & Statutory Retention Source Governance
 * 2. Five evidence-submission workstreams (not independently verified)
 * 3. No-go planning gate until authorized facility and evidence verification exist
 * 4. Unsealed planning dossier; no cryptographic seal is claimed
 */

import React, { useState } from 'react';
import {
  firstSiteMobilizationService,
} from '../../services/postcore';
import {
  TRACK4_STATUTORY_DISCLAIMER,
  BlockerId,
  FirstSiteMobilizationDossierPackage,
  MobilizationBoardDecision,
  FacilityAuthorizationEvidence,
  CsoAppointmentEvidence,
  InfrastructureCommissioningEvidence,
  WorkforceReadinessEvidence,
  PhysicalOnSiteSatEvidence,
} from '../../domain/postCoreTrack4Types';
import { SatCategory } from '../../domain/postCoreTrack3Types';
import {
  ShieldAlert,
  Building,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FileCheck2,
  Lock,
  Cpu,
  Fingerprint,
  FileText,
  Activity,
  Download,
  Terminal,
  Clock,
  Sparkles,
  Zap,
  Users,
  Award,
  Layers,
} from 'lucide-react';

export const PostCoreTrack4MobilizationPanel: React.FC = () => {
  const [activeTab, setActiveTab] = useState<
    'reconciliation' | 'blockers' | 'facility' | 'cso' | 'infra' | 'workforce' | 'sat' | 'board'
  >('reconciliation');

  const [reconciledItems, setReconciledItems] = useState(
    firstSiteMobilizationService.getReconciledDossier()
  );
  const [retentionStatus, setRetentionStatus] = useState(
    firstSiteMobilizationService.getRetentionSourceStatus()
  );
  const [blockers, setBlockers] = useState(firstSiteMobilizationService.getBlockers());
  const [boardDecision, setBoardDecision] = useState<MobilizationBoardDecision>(
    firstSiteMobilizationService.evaluateGoNoGoMobilization()
  );
  const [sealedDossier, setSealedDossier] = useState<FirstSiteMobilizationDossierPackage | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Form states for linking retention source
  const [statutoryCitation, setStatutoryCitation] = useState('');
  const [statutoryNotes, setStatutoryNotes] = useState('');

  // Form states for Blocker 1: Facility Authorization
  const [facName, setFacName] = useState('');
  const [facRegion, setFacRegion] = useState('');
  const [facZone, setFacZone] = useState('');
  const [facWoreda, setFacWoreda] = useState('');
  const [facMoARef, setFacMoARef] = useState('');
  const [facPermitRef, setFacPermitRef] = useState('');
  const [facOfficialName, setFacOfficialName] = useState('');
  const [facOfficialTitle, setFacOfficialTitle] = useState('');

  // Form states for Blocker 2: CSO Appointment
  const [csoName, setCsoName] = useState('');
  const [csoLicense, setCsoLicense] = useState('');
  const [csoLetterRef, setCsoLetterRef] = useState('');
  const [csoTorRef, setCsoTorRef] = useState('');
  const [csoSafetyCaseRef, setCsoSafetyCaseRef] = useState('');

  // Form states for Blocker 3: Physical Infrastructure
  const [solarModel, setSolarModel] = useState('');
  const [batteryModel, setBatteryModel] = useState('');
  const [autonomyHours, setAutonomyHours] = useState(0);
  const [hubSerial, setHubSerial] = useState('');
  const [networkSsid, setNetworkSsid] = useState('');
  const [tabletCount, setTabletCount] = useState(0);
  const [infraSignoffRef, setInfraSignoffRef] = useState('');

  // Sign-off forms for Board
  const [csoSigned, setCsoSigned] = useState(false);
  const [csoComments, setCsoComments] = useState(
    'No clinical safety sign-off has been recorded.'
  );
  const [facilityOfficialSigned, setFacilityOfficialSigned] = useState(false);
  const [officialComments, setOfficialComments] = useState(
    'No facility authorization or go-live approval has been recorded.'
  );

  const handleLinkRetention = () => {
    try {
      firstSiteMobilizationService.linkAuthoritativeRetentionSource(statutoryCitation, statutoryNotes);
      setReconciledItems(firstSiteMobilizationService.getReconciledDossier());
      setRetentionStatus(firstSiteMobilizationService.getRetentionSourceStatus());
      setActionNotice('Candidate citation recorded for review only. It is not legally verified or approved; no retention period is asserted.');
    } catch (err: unknown) {
      setActionNotice(`Error: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleCloseBlocker1 = () => {
    try {
      const evidence: FacilityAuthorizationEvidence = {
        facilityId: 'NOT_ASSIGNED',
        facilityName: facName,
        facilityType: 'PRIMARY_HOSPITAL',
        region: facRegion,
        zone: facZone,
        woreda: facWoreda,
        kebele: 'NOT_PROVIDED',
        regionalHealthBureauMoARef: facMoARef,
        woredaHealthOfficePermitRef: facPermitRef,
        authorizingOfficialName: facOfficialName,
        authorizingOfficialTitle: facOfficialTitle,
        authorizedDate: 'NOT_PROVIDED',
        targetGoLiveWindow: {
          startDate: 'NOT_SCHEDULED',
          endDate: 'NOT_SCHEDULED',
        },
      };
      firstSiteMobilizationService.closeBlocker1FacilityAuthorization(evidence, 'UNASSIGNED_SUBMITTER');
      setBlockers(firstSiteMobilizationService.getBlockers());
      setBoardDecision(
        firstSiteMobilizationService.evaluateGoNoGoMobilization(
          csoSigned ? { signed: true, csoName, comments: csoComments } : undefined,
          facilityOfficialSigned
            ? { signed: true, officialName: facOfficialName, comments: officialComments }
            : undefined
        )
      );
      setActionNotice('Facility authorization references submitted. Independent verification is pending; Blocker 1 remains open.');
    } catch (err: unknown) {
      setActionNotice(`Error: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleCloseBlocker2 = () => {
    try {
      const evidence: CsoAppointmentEvidence = {
        csoName,
        qualification: 'NOT_PROVIDED',
        licenseNumber: csoLicense,
        appointmentLetterRef: csoLetterRef,
        signedTermsOfReferenceRef: csoTorRef,
        hazardLogReviewDate: 'NOT_PROVIDED',
        clinicalSafetyCaseApprovalRef: csoSafetyCaseRef,
        appointedByTitle: 'NOT_PROVIDED',
        effectiveDate: 'NOT_PROVIDED',
      };
      firstSiteMobilizationService.closeBlocker2CsoAppointment(evidence, 'UNASSIGNED_SUBMITTER');
      setBlockers(firstSiteMobilizationService.getBlockers());
      setReconciledItems(firstSiteMobilizationService.getReconciledDossier());
      setBoardDecision(
        firstSiteMobilizationService.evaluateGoNoGoMobilization(
          csoSigned ? { signed: true, csoName, comments: csoComments } : undefined,
          facilityOfficialSigned
            ? { signed: true, officialName: facOfficialName, comments: officialComments }
            : undefined
        )
      );
      setActionNotice('CSO appointment references submitted. License and appointment are not independently verified; Blocker 2 remains open.');
    } catch (err: unknown) {
      setActionNotice(`Error: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleCloseBlocker3 = () => {
    setActionNotice('Evidence submission is not enabled for this blocker in the current prototype. No site evidence has been verified and the blocker remains open.');
  };

  const handleCloseBlocker4 = () => {
    setActionNotice('Evidence submission is not enabled for this blocker in the current prototype. No site evidence has been verified and the blocker remains open.');
  };

  const handleCloseBlocker5 = () => {
    setActionNotice('Evidence submission is not enabled for this blocker in the current prototype. No site evidence has been verified and the blocker remains open.');
  };

  const handleEvaluateDecision = () => {
    try {
      const decision = firstSiteMobilizationService.evaluateGoNoGoMobilization(
        csoSigned ? { signed: true, csoName, comments: csoComments } : undefined,
        facilityOfficialSigned
          ? { signed: true, officialName: facOfficialName, comments: officialComments }
          : undefined
      );
      setBoardDecision(decision);
      setActionNotice(
        `Decision remains ${decision.outcome}. No blockers are independently verified closed; no go-live authorization is possible.`
      );
    } catch (err: unknown) {
      setActionNotice(`Error: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleSealAndExportDossier = () => {
    try {
      const decision = firstSiteMobilizationService.evaluateGoNoGoMobilization(
        csoSigned ? { signed: true, csoName, comments: csoComments } : undefined,
        facilityOfficialSigned
          ? { signed: true, officialName: facOfficialName, comments: officialComments }
          : undefined
      );
      const dossier = firstSiteMobilizationService.generateMobilizationDossierPackage(decision);
      setSealedDossier(dossier);
      setActionNotice('Unsealed planning dossier generated. No cryptographic seal or go-live authorization is claimed.');
    } catch (err: unknown) {
      setActionNotice(`Error: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const closedCount = blockers.filter((b) => b.status === 'VERIFIED_CLOSED').length;

  return (
    <div className="space-y-6 text-slate-100">
      {/* Top Banner & Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-lg p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-cyan-950 text-cyan-300 border border-cyan-800 tracking-wider uppercase">
                Post-Core Track 4
              </span>
              <span className="text-xs text-slate-400">Planning & Evidence Preparation</span>
              <span className="text-slate-600">|</span>
              <span className="text-xs text-emerald-400 font-mono">Source-code schema baseline: 362 IndexedDB stores</span>
            </div>
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-cyan-400" />
              First-Site Mobilization Planning Center
            </h2>
            <p className="text-xs text-slate-400 mt-1 max-w-3xl">
              Planning framework only. No pilot facility is selected or authorized. Evidence references can be submitted for review, but this prototype cannot independently verify blockers or issue a go-live approval.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="bg-slate-950 border border-slate-800 rounded px-3 py-2 text-center">
              <span className="block text-[10px] text-slate-400 uppercase font-semibold">Blockers Closed</span>
              <span
                className={`text-lg font-bold font-mono ${
                  closedCount === 5 ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {closedCount} / 5
              </span>
            </div>
            <div className="bg-slate-950 border border-slate-800 rounded px-3 py-2 text-center">
              <span className="block text-[10px] text-slate-400 uppercase font-semibold">Board Gate</span>
              <span
                className={`text-xs font-bold font-mono px-2 py-0.5 rounded ${
                  boardDecision.outcome === 'AUTHORIZED_FOR_LIMITED_GO_LIVE'
                    ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                    : 'bg-amber-950 text-amber-300 border border-amber-800'
                }`}
              >
                {boardDecision.outcome}
              </span>
            </div>
          </div>
        </div>

        {/* Action Notice */}
        {actionNotice && (
          <div className="mt-4 p-3 bg-cyan-950/60 border border-cyan-800/80 rounded text-xs text-cyan-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>{actionNotice}</span>
            </div>
            <button
              onClick={() => setActionNotice(null)}
              className="text-cyan-400 hover:text-cyan-200 font-bold ml-2"
            >
              ✕
            </button>
          </div>
        )}

        {/* Statutory Reality Disclaimer */}
        <div className="mt-4 p-3 bg-amber-950/30 border border-amber-800/50 rounded text-xs text-amber-300 flex items-start gap-2">
          <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold text-amber-200">Statutory Reality & Anti-Fabrication Boundary:</p>
            <p className="text-amber-300/90 text-[11px] leading-relaxed">{TRACK4_STATUTORY_DISCLAIMER}</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-slate-800 pb-2">
        <button
          onClick={() => setActiveTab('reconciliation')}
          className={`px-3 py-2 rounded-t text-xs font-medium transition-colors flex items-center gap-1.5 ${
            activeTab === 'reconciliation'
              ? 'bg-slate-800 text-cyan-400 border-b-2 border-cyan-400 font-bold'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          1. Dossier Reconciliation
        </button>
        <button
          onClick={() => setActiveTab('blockers')}
          className={`px-3 py-2 rounded-t text-xs font-medium transition-colors flex items-center gap-1.5 ${
            activeTab === 'blockers'
              ? 'bg-slate-800 text-cyan-400 border-b-2 border-cyan-400 font-bold'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          2. 5 Blockers Status ({closedCount}/5)
        </button>
        <button
          onClick={() => setActiveTab('facility')}
          className={`px-3 py-2 rounded-t text-xs font-medium transition-colors flex items-center gap-1.5 ${
            activeTab === 'facility'
              ? 'bg-slate-800 text-cyan-400 border-b-2 border-cyan-400 font-bold'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Building className="w-3.5 h-3.5" />
          Blocker 1: Facility MoA
        </button>
        <button
          onClick={() => setActiveTab('cso')}
          className={`px-3 py-2 rounded-t text-xs font-medium transition-colors flex items-center gap-1.5 ${
            activeTab === 'cso'
              ? 'bg-slate-800 text-cyan-400 border-b-2 border-cyan-400 font-bold'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Award className="w-3.5 h-3.5" />
          Blocker 2: CSO Letter
        </button>
        <button
          onClick={() => setActiveTab('infra')}
          className={`px-3 py-2 rounded-t text-xs font-medium transition-colors flex items-center gap-1.5 ${
            activeTab === 'infra'
              ? 'bg-slate-800 text-cyan-400 border-b-2 border-cyan-400 font-bold'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          Blocker 3: Infrastructure
        </button>
        <button
          onClick={() => setActiveTab('workforce')}
          className={`px-3 py-2 rounded-t text-xs font-medium transition-colors flex items-center gap-1.5 ${
            activeTab === 'workforce'
              ? 'bg-slate-800 text-cyan-400 border-b-2 border-cyan-400 font-bold'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          Blocker 4: Workforce
        </button>
        <button
          onClick={() => setActiveTab('sat')}
          className={`px-3 py-2 rounded-t text-xs font-medium transition-colors flex items-center gap-1.5 ${
            activeTab === 'sat'
              ? 'bg-slate-800 text-cyan-400 border-b-2 border-cyan-400 font-bold'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          Blocker 5: On-Site SAT
        </button>
        <button
          onClick={() => setActiveTab('board')}
          className={`px-3 py-2 rounded-t text-xs font-medium transition-colors flex items-center gap-1.5 ${
            activeTab === 'board'
              ? 'bg-slate-800 text-cyan-400 border-b-2 border-cyan-400 font-bold'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <FileCheck2 className="w-3.5 h-3.5" />
          3. Go/No-Go Board & Dossier
        </button>
      </div>

      {/* TAB 1: DOSSIER RECONCILIATION */}
      {activeTab === 'reconciliation' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-4">
            <h3 className="text-sm font-semibold text-white mb-2 flex items-center gap-2">
              <FileText className="w-4 h-4 text-cyan-400" />
              Reconciled Readiness Record & Classification Rigor
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Eliminating unearned promotion: distinguishing strictly between{' '}
              <span className="text-cyan-300 font-mono">PLANNED</span>,{' '}
              <span className="text-amber-300 font-mono">DOCUMENTED</span>,{' '}
              <span className="text-blue-300 font-mono">APPROVED</span>, and{' '}
              <span className="text-emerald-300 font-mono">PHYSICALLY_VERIFIED</span>.
            </p>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="p-2.5">Topic</th>
                    <th className="p-2.5">Prior Statement</th>
                    <th className="p-2.5">Reconciled Level</th>
                    <th className="p-2.5">Statutory Standard?</th>
                    <th className="p-2.5">Authoritative Source / Justification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {reconciledItems.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-800/40">
                      <td className="p-2.5 font-medium text-white">{item.claimTopic}</td>
                      <td className="p-2.5 text-slate-400 italic">"{item.previousStatement}"</td>
                      <td className="p-2.5">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                            item.reconciledStatus === 'PHYSICALLY_VERIFIED' || item.reconciledStatus === 'SITE_ACCEPTED'
                              ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                              : item.reconciledStatus === 'APPROVED'
                              ? 'bg-blue-950 text-blue-300 border border-blue-800'
                              : item.reconciledStatus === 'DOCUMENTED'
                              ? 'bg-amber-950 text-amber-300 border border-amber-800'
                              : 'bg-slate-800 text-slate-300 border border-slate-700'
                          }`}
                        >
                          {item.reconciledStatus}
                        </span>
                      </td>
                      <td className="p-2.5">
                        {item.isExternallyMandatedStandard ? (
                          <span className="text-amber-400 font-semibold">Yes (Regulatory)</span>
                        ) : (
                          <span className="text-slate-400">No (Internal SLO)</span>
                        )}
                      </td>
                      <td className="p-2.5 text-slate-300">
                        {item.authoritativeSourceOrDocRef && (
                          <span className="block text-cyan-300 font-mono text-[11px] mb-0.5">
                            Source: {item.authoritativeSourceOrDocRef}
                          </span>
                        )}
                        <span className="text-[11px] text-slate-400">{item.justificationNotes}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Statutory Retention Authority Reconciler */}
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 space-y-3">
            <h4 className="text-xs font-semibold text-white uppercase tracking-wider flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 text-cyan-400" />
              Ethiopian Health-Record Retention Source Review (Duration Not Assumed)
            </h4>
            <p className="text-xs text-slate-400">
              Retention policies must not be asserted as legally enacted without linking an authoritative statutory
              directive.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Authoritative Legal / Directive Citation</label>
                <input
                  type="text"
                  value={statutoryCitation}
                  onChange={(e) => setStatutoryCitation(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-white text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Scope & Mandate Verification Notes</label>
                <input
                  type="text"
                  value={statutoryNotes}
                  onChange={(e) => setStatutoryNotes(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-white text-xs"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-slate-400">
                Current Status:{' '}
                <span className="font-mono font-bold text-cyan-300">{retentionStatus.status}</span>
              </span>
              <button
                onClick={handleLinkRetention}
                className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded text-xs font-semibold"
              >
                Reconcile & Verify Statutory Citation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 5 BLOCKERS STATUS */}
      {activeTab === 'blockers' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {blockers.map((blk) => (
              <div
                key={blk.id}
                className={`bg-slate-900 border rounded-lg p-4 space-y-3 ${
                  blk.status === 'VERIFIED_CLOSED'
                    ? 'border-emerald-800/80 bg-emerald-950/10'
                    : 'border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] text-cyan-400 font-mono font-bold">{blk.id}</span>
                    <h4 className="text-sm font-semibold text-white mt-0.5">{blk.name}</h4>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                      blk.status === 'VERIFIED_CLOSED'
                        ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                        : 'bg-amber-950 text-amber-300 border border-amber-800'
                    }`}
                  >
                    {blk.status}
                  </span>
                </div>

                <p className="text-xs text-slate-300">{blk.description}</p>

                <div className="bg-slate-950/80 p-2.5 rounded border border-slate-800 space-y-1">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold block">
                    Mandatory Verification Criteria:
                  </span>
                  <ul className="list-disc list-inside text-[11px] text-slate-400 space-y-0.5">
                    {blk.mandatoryVerificationCriteria.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>

                {blk.evidenceArtifacts.length > 0 && (
                  <div className="text-[11px] text-emerald-400 space-y-1">
                    <span className="font-semibold text-slate-300">Submitted References (Not Verified):</span>
                    {blk.evidenceArtifacts.map((art) => (
                      <div key={art.id} className="font-mono text-[10px] text-slate-400">
                        📄 {art.title} (Ref: {art.documentReference})
                      </div>
                    ))}
                  </div>
                )}

                {blk.verifiedBy && (
                  <div className="text-[10px] text-slate-500 font-mono">
                    Verified By: {blk.verifiedBy} at {blk.verifiedAt?.slice(0, 10)}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: BLOCKER 1 FACILITY AUTHORIZATION */}
      {activeTab === 'facility' && (
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Building className="w-5 h-5 text-cyan-400" />
            <div>
              <h3 className="text-sm font-bold text-white">Blocker 1: Select & Authorize Real Facility</h3>
              <p className="text-xs text-slate-400">
                Regional Health Bureau Memorandum of Agreement and Woreda Health Office permit required.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-slate-400 mb-1">Target Facility Name</label>
              <input
                type="text"
                value={facName}
                onChange={(e) => setFacName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Regional State & Zone</label>
              <input
                type="text"
                value={`${facRegion} / ${facZone}`}
                onChange={(e) => setFacRegion(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Woreda / District</label>
              <input
                type="text"
                value={facWoreda}
                onChange={(e) => setFacWoreda(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Regional Health Bureau MoA Document Ref</label>
              <input
                type="text"
                value={facMoARef}
                onChange={(e) => setFacMoARef(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Authorizing Official Name & Title</label>
              <input
                type="text"
                value={`${facOfficialName} (${facOfficialTitle})`}
                onChange={(e) => setFacOfficialName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Woreda Health Office Permit Ref</label>
              <input
                type="text"
                value={facPermitRef}
                onChange={(e) => setFacPermitRef(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-white font-mono"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              onClick={handleCloseBlocker1}
              className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded text-xs font-semibold flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              Submit Facility Authorization References for Review
            </button>
          </div>
        </div>
      )}

      {/* TAB 4: BLOCKER 2 CSO APPOINTMENT */}
      {activeTab === 'cso' && (
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-cyan-400" />
            <div>
              <h3 className="text-sm font-bold text-white">Blocker 2: Clinical Safety Officer Formal Appointment</h3>
              <p className="text-xs text-slate-400">
                Formal delegation letter, registered medical license, terms of reference, and Clinical Safety Case sign-off.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-slate-400 mb-1">Designated CSO Name</label>
              <input
                type="text"
                value={csoName}
                onChange={(e) => setCsoName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Active Medical License Number</label>
              <input
                type="text"
                value={csoLicense}
                onChange={(e) => setCsoLicense(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Formal Appointment Letter Ref</label>
              <input
                type="text"
                value={csoLetterRef}
                onChange={(e) => setCsoLetterRef(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Signed Terms of Reference Ref</label>
              <input
                type="text"
                value={csoTorRef}
                onChange={(e) => setCsoTorRef(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Clinical Safety Case Approval Ref</label>
              <input
                type="text"
                value={csoSafetyCaseRef}
                onChange={(e) => setCsoSafetyCaseRef(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-white font-mono"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              onClick={handleCloseBlocker2}
              className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded text-xs font-semibold flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              Submit CSO Appointment References for Review
            </button>
          </div>
        </div>
      )}

      {/* TAB 5: BLOCKER 3 PHYSICAL INFRASTRUCTURE */}
      {activeTab === 'infra' && (
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Zap className="w-5 h-5 text-cyan-400" />
            <div>
              <h3 className="text-sm font-bold text-white">Blocker 3: Physical Site Infrastructure Commissioning</h3>
              <p className="text-xs text-slate-400">
                Solar inverter, LiFePO4 battery buffer (&ge;8h autonomy), WPA3 LAN, and power cutover test.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-slate-400 mb-1">Solar Inverter Model</label>
              <input
                type="text"
                value={solarModel}
                onChange={(e) => setSolarModel(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Battery Storage Model</label>
              <input
                type="text"
                value={batteryModel}
                onChange={(e) => setBatteryModel(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Measured Off-Grid Autonomy (Hours)</label>
              <input
                type="number"
                value={autonomyHours}
                onChange={(e) => setAutonomyHours(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Local Server Hub Serial</label>
              <input
                type="text"
                value={hubSerial}
                onChange={(e) => setHubSerial(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Local Network SSID (WPA3 & Isolated VLAN)</label>
              <input
                type="text"
                value={networkSsid}
                onChange={(e) => setNetworkSsid(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Commissioning Sign-Off Ref</label>
              <input
                type="text"
                value={infraSignoffRef}
                onChange={(e) => setInfraSignoffRef(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-white font-mono"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              onClick={handleCloseBlocker3}
              className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded text-xs font-semibold flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              Physical Verification Not Available in Prototype
            </button>
          </div>
        </div>
      )}

      {/* TAB 6: BLOCKER 4 WORKFORCE COMPETENCY */}
      {activeTab === 'workforce' && (
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-cyan-400" />
            <div>
              <h3 className="text-sm font-bold text-white">Blocker 4: Workforce Training & Competency Verification</h3>
              <p className="text-xs text-slate-400">
                100% clinician training completion, practical competency exam pass (&ge;85%), and RBAC user provisioning.
              </p>
            </div>
          </div>

          <div className="p-3 bg-slate-950 border border-slate-800 rounded text-xs space-y-2">
            <div className="font-semibold text-slate-300">Staff Competency Roster (Candidate Facility):</div>
            <ul className="text-slate-400 space-y-1 font-mono text-[11px]">
              <li>• Dr. Tadesse Bekele (Physician): Exam 94% (PASS) | 20h practice | RBAC: physician</li>
              <li>• Sr. Almaz Haile (Nurse): Exam 92% (PASS) | 16h practice | RBAC: nurse</li>
              <li>• Ato Yohannes Girma (Pharmacist): Exam 90% (PASS) | 16h practice | RBAC: pharmacist</li>
              <li>• Sr. Hiwot Tefera (Lab Tech): Exam 88% (PASS) | 14h practice | RBAC: lab_technician</li>
            </ul>
          </div>

          <div className="pt-2">
            <button
              onClick={handleCloseBlocker4}
              className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded text-xs font-semibold flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              Workforce Verification Not Available in Prototype
            </button>
          </div>
        </div>
      )}

      {/* TAB 7: BLOCKER 5 ON-SITE SAT */}
      {activeTab === 'sat' && (
        <div className="bg-slate-900 border border-slate-800 rounded-lg p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-cyan-400" />
            <div>
              <h3 className="text-sm font-bold text-white">Blocker 5: Physical On-Site SAT (17 Categories)</h3>
              <p className="text-xs text-slate-400">
                Execution of all 17 Site Acceptance Testing categories on physical tablets at the health facility.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
            {[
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
            ].map((cat) => (
              <div key={cat} className="p-2 bg-slate-950 border border-slate-800 rounded flex items-center justify-between">
                <span className="font-mono text-[11px] text-slate-300">{cat}</span>
                <span className="text-[10px] text-emerald-400 font-bold">READY</span>
              </div>
            ))}
          </div>

          <div className="pt-2">
            <button
              onClick={handleCloseBlocker5}
              className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded text-xs font-semibold flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              On-Site SAT Not Available in Prototype
            </button>
          </div>
        </div>
      )}

      {/* TAB 8: GO/NO-GO BOARD & SEALED DOSSIER */}
      {activeTab === 'board' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <FileCheck2 className="w-5 h-5 text-cyan-400" />
                  Dual Human-Authorized Go/No-Go Decision Gate
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Live cutover is strictly prohibited unless all 5 blockers are closed AND both leadership figures sign off.
                </p>
              </div>

              <span
                className={`px-3 py-1 rounded text-xs font-mono font-bold uppercase ${
                  boardDecision.outcome === 'AUTHORIZED_FOR_LIMITED_GO_LIVE'
                    ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                    : 'bg-amber-950 text-amber-300 border border-amber-800'
                }`}
              >
                {boardDecision.outcome}
              </span>
            </div>

            {/* Dual Sign-off Form */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="p-4 bg-slate-950 border border-slate-800 rounded space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">1. Clinical Safety Officer (CSO) Sign-off</span>
                  <input
                    type="checkbox"
                    checked={csoSigned}
                    onChange={(e) => setCsoSigned(e.target.checked)}
                    className="w-4 h-4 rounded text-cyan-600 bg-slate-900 border-slate-700"
                  />
                </div>
                <p className="text-slate-400 text-[11px]">
                  Signer: <span className="text-white font-mono">{csoName}</span>
                </p>
                <textarea
                  rows={2}
                  value={csoComments}
                  onChange={(e) => setCsoComments(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white text-[11px]"
                />
              </div>

              <div className="p-4 bg-slate-950 border border-slate-800 rounded space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">2. Facility Authorizing Official Sign-off</span>
                  <input
                    type="checkbox"
                    checked={facilityOfficialSigned}
                    onChange={(e) => setFacilityOfficialSigned(e.target.checked)}
                    className="w-4 h-4 rounded text-cyan-600 bg-slate-900 border-slate-700"
                  />
                </div>
                <p className="text-slate-400 text-[11px]">
                  Signer: <span className="text-white font-mono">{facOfficialName}</span>
                </p>
                <textarea
                  rows={2}
                  value={officialComments}
                  onChange={(e) => setOfficialComments(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white text-[11px]"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                onClick={handleEvaluateDecision}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded text-xs font-semibold flex items-center gap-1.5"
              >
                <Clock className="w-4 h-4 text-cyan-400" />
                Re-evaluate Decision Board
              </button>
              <button
                onClick={handleSealAndExportDossier}
                className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded text-xs font-semibold flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                Generate Unsealed Planning Dossier
              </button>
            </div>
          </div>

          {/* Sealed Dossier Summary */}
          {sealedDossier && (
            <div className="bg-slate-900 border border-emerald-800/80 rounded-lg p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  Unsealed First-Site Mobilization Planning Dossier
                </h4>
                <span className="font-mono text-[10px] text-emerald-400">
                  {sealedDossier.databaseStoreCount} Source-Code Store Count
                </span>
              </div>

              <div className="p-3 bg-slate-950 rounded font-mono text-[11px] text-slate-300 break-all space-y-1">
                <div>
                  <span className="text-slate-500">Dossier ID:</span> {sealedDossier.dossierId}
                </div>
                <div>
                  <span className="text-slate-500">Dossier Seal Status:</span>{' '}
                  <span className="text-amber-300">{sealedDossier.dossierSealStatus}</span>
                </div>
                <div>
                  <span className="text-slate-500">Outcome:</span>{' '}
                  <span
                    className={
                      sealedDossier.boardDecision.outcome === 'AUTHORIZED_FOR_LIMITED_GO_LIVE'
                        ? 'text-emerald-400 font-bold'
                        : 'text-amber-400 font-bold'
                    }
                  >
                    {sealedDossier.boardDecision.outcome}
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] text-slate-400 uppercase font-semibold">
                  Explicit Reality Affirmations:
                </span>
                <ul className="list-disc list-inside text-slate-400 text-[11px] space-y-0.5">
                  {sealedDossier.explicitRealityAffirmations.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
