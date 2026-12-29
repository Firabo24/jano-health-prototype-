# Jano Health MVP 0.1 — Build Baseline

**Status:** Scope baseline for implementation  
**Product:** Jano Health  
**Tagline:** Care. Connected. Intelligent. Anywhere.  
**Target:** Controlled, synthetic-data-first pilot preparation  
**Initial user language:** English (configurable; multilingual product capability deferred)  
**Backend direction:** Jano-managed API and PostgreSQL for shared authoritative services; IndexedDB for local/offline workspace. Firebase is not part of the MVP architecture.

## 1. Product promise

Jano Health MVP 0.1 helps an authorized healthcare worker identify and retrieve a patient's facility record, document an encounter, review a traceable continuity history, and use Hakim for:
1. concise summaries of existing patient encounter records;
2. bounded hypertension follow-up decision support;
3. bounded diabetes follow-up decision support.

The software assists the clinician. It does not autonomously diagnose, prescribe, place orders, sign records, or replace clinical judgement.

## 2. Build-now scope

### A. Identity and patient registry
- Facility-scoped patient registration, search, retrieval, demographic updates, and duplicate-candidate review.
- Generate a Jano local Medical Record Number (MRN) for the facility workflow.
- Fayda remains the intended national identity anchor. The adapter stays NOT_CONFIGURED until an authorized integration, security/privacy review, and operational approval exist.
- Do not request, store, infer, or display a real Fayda number in the synthetic prototype.
- No automatic merge of possible duplicate patients.

### B. Encounters and continuity
- Create, view, update, and close basic outpatient encounters.
- Capture chief complaint, clinician, facility, timestamps, encounter notes, vitals and relevant documented diagnoses.
- Patient timeline combining registration, encounters, notes, vitals, diagnoses, medications and available investigations.
- Show record provenance and timestamps; preserve amendments rather than silently overwriting clinical history.

### C. Hakim
- English-first UI and output for the initial pilot workflow.
- Encounter summary: concise summary from existing records only, with source record references, dates, missing fields and contradictions.
- Hypertension support: review documented measurements and history against a separately approved, versioned clinical protocol; expose criteria, evidence, missing data and uncertainty.
- Diabetes support: review documented glucose/HbA1c values, history and follow-up completeness against a separately approved, versioned clinical protocol; expose criteria, evidence, missing data and uncertainty.
- Deterministic rules are used for explicit criteria. The language model may extract, organize and explain information; it is not the source of clinical thresholds or treatment rules.
- Each request records actor, role, facility, task, model/rule version, protocol version, source record IDs, context fingerprint and review outcome.
- Clinician review is required. No autonomous mutation.

### D. Governance and security
- Server-verified authentication and role/capability authorization.
- Facility/tenant isolation on server-side reads and writes.
- Append-only, tamper-evident audit events for patient/encounter changes and AI access/review.
- Minimum-necessary patient context to Hakim; avoid PHI in logs and telemetry.
- Session, CSRF, secret management, transport security, backup/recovery and access review gates before real patient data.
- Synthetic demo accounts and records are clearly labelled and cannot be used as production credentials.

### E. Offline and sync
- Local persistence for explicitly synthetic development and controlled offline workflows.
- Durable pending-sync queue, idempotent replay, conflict preservation and clinician/admin resolution.
- Clear local-only, pending, synced and conflict states.
- No silent conflict overwrite.
- Offline capability must be tested under abrupt shutdown, quota/storage failure, interrupted sync and duplicate delivery.

### F. Basic operations
- Dashboard with small set of trustworthy operational counts.
- Basic audit viewer, sync status and system readiness indicators.
- Do not show simulated or fabricated analytics as real facility performance.

## 3. Explicitly deferred

- Zema speech and multilingual model training.
- Afaan Oromoo and Amharic generation in Hakim (architecture should allow future localization).
- National-scale registry, cross-facility exchange and nationwide integrations.
- Live Fayda, Ministry of Health or hospital-system integration without formal authorization.
- Broad differential diagnosis, autonomous triage, prescribing, medication selection and order placement.
- Additional diseases beyond the two bounded pilot pathways.
- Advanced analytics, population prediction, complex agent orchestration and advanced Gadaa intelligence.
- Production clinical deployment before clinical, security, privacy, regulatory and site governance requirements are met.

## 4. Clinical safety and evidence gates

Hypertension and diabetes decision-support modules are feature shells until all of the following are true:
1. The pilot clinical lead approves the intended use and exact workflow.
2. A current Ethiopia-applicable clinical protocol is identified, licensed/authorized for the intended use, versioned and reviewed by qualified clinicians.
3. Each executable rule has a source citation, effective date, inclusion/exclusion criteria, required inputs, boundary tests, missing-data behavior and abstention behavior.
4. Synthetic cases cover expected, boundary, missing, contradictory and high-risk conditions.
5. Qualified clinical reviewers approve evaluation cases and outputs.
6. The site and relevant authorities authorize the pilot use, data handling and oversight.

Until these gates pass, the modules may display protocol-independent data completeness and record summaries in synthetic testing, but must not issue patient-specific treatment advice or clinical recommendations.

## 5. Technical direction

- Frontend: existing React + TypeScript + Vite application.
- Local store: existing IndexedDB persistence layer, reviewed and narrowed for MVP needs.
- API: existing Express server.
- Shared authoritative store: PostgreSQL; no Firebase dependency.
- Interoperability: internal domain contracts first; FHIR export/import remains controlled and tested, not a reason to expand MVP UI.
- AI: governed Hakim service with structured output validation, server-side authorization, minimized context and explicit provenance.
- No real secrets or patient identifiers in source control.

## 6. Delivery sequence

1. Freeze scope and verify a reproducible local baseline.
2. Trim navigation and workflows to the agreed MVP.
3. Verify patient registry, encounter and timeline end-to-end.
4. Verify authentication, facility isolation, audit and persistence boundaries.
5. Implement Hakim encounter summarization with source traceability.
6. Add hypertension protocol framework (disabled until protocol approval).
7. Add diabetes protocol framework (disabled until protocol approval).
8. Verify offline persistence and controlled synchronization.
9. Run regression, security, data-integrity and usability tests using synthetic data.
10. Prepare site-specific pilot readiness evidence and governance approvals.

## 7. Definition of done

MVP 0.1 is a controlled pilot candidate only when:
- The full patient-to-encounter-to-timeline workflow works with synthetic records.
- A user can find the right patient within their authorized facility and cannot access another facility's records.
- Every important clinical fact shown by Hakim can be traced to an existing source record or a cited approved protocol.
- Hakim can explicitly say information is missing, conflicting, stale or outside its supported scope.
- The two disease-specific modules remain fail-closed unless their clinical protocol and validation gates are satisfied.
- Offline writes survive restart and sync conflicts are preserved.
- Audit records show who accessed/changed records and who reviewed AI outputs.
- Build, lint and automated regression tests pass.
- No README, UI, demo or pitch claims imply live Fayda, MoH, hospital integration, clinical validation or production authorization unless independently evidenced.

**Current status:** This document freezes the intended product scope. It does not claim that the listed capabilities are already implemented, validated or authorized for clinical use.
