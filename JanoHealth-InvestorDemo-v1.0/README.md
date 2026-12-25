# Jano Health Investor Demo — legacy presentation artifact

> **Archive notice:** this standalone HTML/CSS/JavaScript presentation is retained for historical comparison. The active application is the React/TypeScript workstation in `../jano-health/`. This page uses synthetic presentation data only and is not a production clinical service.

A self-contained, static investor demonstration of Jano Health, using the official Jano brand direction: matte black, warm gold, and the tagline **Care. Connected. Intelligent. Anywhere.**

## Important provenance note

This is a new investor-demo edition informed by review of the public prototype repository and its documented workflows. It is **not** a direct Git clone, a commit to the original repository, or a replacement for the EAII workstation build. Direct cloning was unavailable in the editing environment. The original repository remains untouched:

- https://github.com/Firabo24/jano-health-prototype-

The interface preserves the demonstration concepts for patient registry, duplicate review, patient timeline, local queue simulation, identity boundaries, architecture and AI governance. It is a purpose-built front-end demonstration, not the full production system.

## Deploy to Vercel

This is a static website. No build tool or package installation is required.

1. Extract the ZIP file.
2. Upload the contents of this folder to a new GitHub repository, or deploy the folder with Vercel CLI.
3. In Vercel, select **Other** as the framework preset.
4. Leave the Build Command empty (or use `echo Static demo - no build required`).
5. Set Output Directory to `.`.
6. Deploy.

The site loads from `index.html` and the `assets/` directory.

## Local preview

Open `index.html` in a modern browser. For best results, serve the folder from a local static server:

```bash
python -m http.server 8080
```

Then visit `http://localhost:8080`.

## Included functionality

- Matte-black and gold Jano branding.
- Overview dashboard.
- Ethiopian-context fictional synthetic patient registry.
- Registration form with duplicate candidate checks.
- Patient record view and local continuity timeline.
- Identity/provenance explanation and explicit Fayda `NOT CONFIGURED` status.
- Browser-local offline-mode and queue simulation.
- Architecture overview with external integration status marked pending.
- Hakim AI governance page; no AI service is called or connected.
- Engineering evidence and outstanding validation gates.
- Local browser persistence and reset-to-sample function.

## Safety and product boundaries

- Every displayed patient is fictional synthetic demo data.
- Data is stored only in the browser's `localStorage`.
- There is no server, database service, authentication service, Fayda connection, hospital connection, FHIR exchange, cloud synchronization or AI model connection.
- The synchronization control changes browser-local demo state only. It does not transmit patient data.
- The registry uses fictional Jano-local references. They are not Fayda IDs.
- No clinical diagnosis, recommendation or treatment advice is generated.
- The architecture page represents an intended design direction, not a proof of deployed integrations.
- The 47/47 result is described only as the focused result recorded in JH-BUILD-AUDIT-006 for a separate engineering increment, not as a full product test result.

## Files

```text
index.html
assets/
  app.js
  styles.css
  jano-mark.svg
README.md
vercel.json
```
