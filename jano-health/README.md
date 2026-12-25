# Jano Health

**Care. Connected. Intelligent. Anywhere.**

Jano Health is a healthcare infrastructure prototype exploring patient identity, continuity of care, local-first workflows, and governed medical intelligence. This repository contains a React and TypeScript clinical workstation, local persistence and synchronization modules, patient identity workflows, interoperability components, and governed AI capabilities.

## Run locally

Prerequisites: Node.js (LTS recommended) and npm.

```bash
cd jano-health
npm install
cp .env.example .env
npm run dev
```

On Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`.

The development server is started by `tsx server.ts`. Configure only the environment variables required by the features you intend to exercise. Keep API keys and credentials out of Git.

## Useful project commands

```bash
npm run lint
npm test
npm run build
```

The test command runs the project's existing offline, security, clinical-core, interoperability, identity, and recovery suites. A passing unit or integration test suite is not clinical validation, regulatory approval, or authorization for live patient care.

## Ethiopia demo configuration

The development fixtures use explicitly synthetic Ethiopian example facilities and locations, +251 phone formats, and Amharic / Afaan Oromoo language labels. Facility names include **Demonstration** to avoid implying real institutional deployment. Demo patient names and records are fictional.

Jano-local patient identifiers are not Fayda identifiers. Fayda is the designated national identity anchor for an Ethiopian production workflow, but the default adapter in this repository remains `NOT_CONFIGURED`. The registration screen therefore disables national-ID entry and labels the integration status; it does not collect or claim to verify Fayda numbers. Do not enable real Fayda collection until an authorized integration, secure handling, privacy review, and appropriate approval are in place.

No live Fayda, Ministry of Health, hospital, or national exchange connection is claimed by these demo fixtures. A configured adapter is not the same as approved production access.

## Product boundaries

- Development accounts, patient records, and facility entries are synthetic demo data.
- Local demo references are not official national identifiers or real clinical records.
- AI and clinical workflow features remain subject to independent safety validation, clinical governance, and deployment authorization.
- A software test result alone is not evidence of clinical effectiveness or safe use in patient care.

## Brand

The active application uses the selected Jano Health family emblem (mother in a headwrap, father with textured hair, newborn, and flowing protective gold curves), the lowercase `jano` wordmark with spaced `HEALTH`, and the official tagline: **Care. Connected. Intelligent. Anywhere.** The app assets in `public/brand/` are raster-derived SVG traces for web presentation, not final production vector masters. The selected raster reference remains authoritative. See `docs/brand/JANO_HEALTH_BRAND_IMPLEMENTATION.md`.


## Authentication modes

- Local Vite development defaults to `development` mode and exposes only explicitly labelled synthetic demo identities.
- Production builds default to `production` mode. The production Firebase adapter in this prototype is intentionally incomplete and fails closed; no production sign-in is available until the provider integration is implemented, configured, and tested.
- Set `VITE_AUTH_MODE=development` only for isolated local development or a controlled demo environment. Do not expose the demo identity directory on a public production deployment.
- Browser cloud synchronization requires a token-backed adapter session. It refuses to send requests when no active session token is available.
