# Jano Health

**Care. Connected. Intelligent. Anywhere.**

Jano Health is being developed as healthcare infrastructure for connected patient identity, information continuity, interoperability, and governed intelligence. This repository contains two distinct experiences; they must not be confused.

## Canonical application

The canonical React/TypeScript application is in **`jano-health/`**. It contains the clinical workstation prototype, local persistence and synchronization modules, identity workflows, interoperability components, and governed AI interfaces.

```bash
cd jano-health
bun install
bun run dev
```

Use `bun run lint`, `bun run test`, and `bun run build` for verification. The CI workflow runs typechecking, regression suites, and a production build.

## Investor demonstration

`JanoHealth-InvestorDemo-v1.0/` is a separate, browser-only presentation demo. It uses fictional sample data and browser storage. Its offline and synchronization controls are simulations only. It has no production API, no live hospital connection, and no Fayda or Ministry of Health integration.

**Never enter real patient information, Fayda numbers, credentials, or real clinical details into either demonstration experience.**

## Official identity

Use the owner-approved family identity: mother in a headwrap, father with textured hair, newborn centred between them, and the flowing gold embrace. The approved primary lockup includes the custom lowercase `jano` wordmark, spaced `HEALTH`, and the exact tagline. Do not substitute a generic monogram, redraw the family emblem, or recreate the wordmark with a typeface.

- Onyx Black: `#0A0A0A`
- Charcoal: `#1F1F1F`
- Antique Gold: `#C6A15B`
- Champagne Gold: `#D8BC78`
- Warm Ivory: `#F4EFE5`
- Warm Sand: `#E8DCC6`
- Interface type: Inter; logo lettering remains artwork.

The SVG artwork in the app is a raster-trace draft derived from the approved reference, not a manually refined production vector master. Use it for the prototype UI only; do not represent it as printer-ready, trademark-cleared, or final vector artwork.

## Integration and evidence boundaries

- Demo patients, accounts, and facilities are synthetic.
- Jano-local record references are not Fayda identifiers.
- The Fayda adapter remains `NOT_CONFIGURED`; no live national identity verification is claimed.
- No live Ministry of Health, hospital, or national exchange connection is claimed.
- A passing software test is not clinical validation, regulatory approval, or authorization for patient care.
