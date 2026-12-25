# Jano Health — product brand implementation

**Status:** implementation note for the active React application  
**Brand source:** owner-selected Jano Health primary artwork and current brand guide

## Identity rules

- Use the selected family emblem: mother with a headwrap on the left, father with textured hair on the right, newborn centered, enclosed by flowing protective gold curves.
- Use the official wordmark artwork: lowercase `jano` with spaced `HEALTH`.
- Use the official tagline verbatim: **Care. Connected. Intelligent. Anywhere.**
- Never substitute a literal J, generic medical cross, AI sparkle, stock healthcare icon, or newly generated family mark for the selected emblem.
- The emblem is a brand signature, not a patient avatar, alert icon, or AI-agent icon.

## Product palette

| Token | Value | Use |
|---|---|---|
| Onyx Black | `#0A0A0A` | Global shell and primary dark surfaces |
| Antique Gold | `#C6A15B` | Primary identity accent |
| Champagne Gold | `#D8BC78` | Secondary highlight and approved gold artwork |
| Warm Ivory | `#F4EFE5` | Main clinical workspace canvas |
| Charcoal | `#1F1F1F` | Supporting dark neutral and readable text |
| Warm Sand | `#E8DCC6` | Subtle surface and divider accent |
| Warm White | `#FFFCF5` | Cards, forms, and overlays on light surfaces |

Gold is an identity accent, not a clinical severity color. Clinical success, warning, critical, informational, and unknown states retain distinct semantic colors and text labels.

## Application composition

- Keep the global navigation and top shell dark.
- Use a warm-ivory clinical workspace with warm-white information surfaces by default.
- Keep full-dark workspace presentation optional; do not force clinical records into a dark canvas solely to make the gold brand visible.
- Use Inter/system sans-serif for working UI. Reserve an elegant serif fallback for editorial moments; do not typeset a substitute for the custom Jano wordmark.
- Preserve visible labels, keyboard focus, responsive behavior, and readable contrast. Never use Antique Gold as small body text on Warm Ivory.

## Asset provenance and limitations

The in-app SVG files in `public/brand/` are traced derivatives of the selected raster artwork. They preserve the selected composition for web display but are **not** final production vector masters. Manual designer cleanup and owner approval are still required before print production, foil stamping, embroidery, laser engraving, or trademark filing. The full primary lockup should be used when the tagline must appear; the family emblem and wordmark crops are compact UI variants derived from the same artwork.

## Product truth

This application is a prototype using synthetic demonstration identities and records. Local Vite development defaults to the development adapter; production builds default to production mode and remain fail-closed because the Firebase adapter is not yet implemented. Browser cloud sync requires a token-backed session. A visual treatment does not establish a live facility deployment, Fayda or Ministry of Health integration, clinical validation, or authorization for patient care. The Fayda adapter remains `NOT_CONFIGURED`.
