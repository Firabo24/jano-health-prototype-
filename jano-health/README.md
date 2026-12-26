# Jano Health

**Care. Connected. Intelligent. Anywhere.**

Jano Health is an offline-first healthcare infrastructure prototype. This repository contains a React and TypeScript clinical workstation, local persistence and synchronization modules, patient identity workflows, interoperability components, and governed AI capabilities.

## Run locally

Prerequisites: Bun (recommended) or Node.js LTS with npm.

```bash
cd jano-health
bun install --frozen-lockfile
cp .env.example .env
bun run dev
```

On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`.

The development server is started by `tsx server.ts`. Configure only the environment variables required by the features you intend to exercise. Keep API keys and credentials out of Git.

## Useful project commands

```bash
bun run lint
bun run test
bun run build
```

The test command runs the project's existing offline, security, clinical-core, interoperability, identity, and recovery suites. A passing unit or integration test suite is not clinical validation, regulatory approval, or authorization for live patient care.

## Ethiopia demo configuration

The development fixtures use explicitly synthetic Ethiopian example facilities and locations, +251 phone formats, and Amharic / Afaan Oromoo language labels. Facility names include **Demonstration** to avoid implying real institutional deployment. Demo patient names and records are fictional.

Jano-local patient identifiers are not Fayda identifiers. Fayda is the designated national identity anchor for an Ethiopian production workflow, but the default adapter in this repository remains `NOT_CONFIGURED`. The registration screen therefore disables national-ID entry and labels the integration status; it does not collect or claim to verify Fayda numbers. Do not enable real Fayda collection until an authorized integration, secure handling, privacy review, and appropriate approval are in place.

No live Fayda, Ministry of Health, hospital, or national exchange connection is claimed by these demo fixtures. A configured adapter is not the same as approved production access.

## Prototype security boundary

This repository is a software prototype, not a deployable clinical system. Do not enter real patient data or use it to make clinical decisions.

- The demo uses browser-local persistence (localStorage / IndexedDB) and does not yet provide an approved, production-grade encryption-at-rest and key-management boundary for protected health information.
- The production authentication adapter is a fail-closed stub. Development demo identities are synthetic and are not proof of a real user's identity.
- Role and facility checks in the client and local domain services are defense-in-depth for the prototype; they do not replace server-side authorization, tenant isolation, secure hosting, or an independently reviewed security architecture.
- Fayda, Ministry of Health, hospital, and national exchange adapters remain unconfigured. No identity verification or government connection is live.
- Clinical workflows, AI outputs, and generated records have not undergone clinical validation, regulatory approval, or operational safety assessment.

A production deployment requires, at minimum, an approved identity and access system, server-enforced facility and consent policies, encrypted storage and transport with managed keys, privacy/security threat modelling, audit and incident-response controls, data governance, and clinical validation.

## Product boundaries

- Development accounts, patient records, and facility entries are synthetic demo data.
- Local demo references are not official national identifiers or real clinical records.
- AI and clinical workflow features remain subject to independent safety validation, clinical governance, and deployment authorization.
- A software test result alone is not evidence of clinical effectiveness or safe use in patient care.

## Brand

The application uses the owner-approved Jano Health family identity: mother in a headwrap, father with textured hair, newborn centered between them, and the flowing gold embrace. Use the supplied family-emblem artwork for compact placements and the complete supplied primary lockup for brand signatures. Do not substitute a monogram, redraw the family symbol, or retype the custom `jano` wordmark.

Approved digital palette: Onyx Black `#0A0A0A`, Charcoal `#1F1F1F`, Antique Gold `#C6A15B`, Champagne Gold `#D8BC78`, Warm Ivory `#F4EFE5`, and Warm Sand `#E8DCC6`. Interface typography uses Inter; the logo lettering remains artwork.

Official tagline: **Care. Connected. Intelligent. Anywhere.** The SVG files in this repository are supplied raster-trace artwork, not a manually approved production vector master. Preserve that limitation in any external or print handoff.
