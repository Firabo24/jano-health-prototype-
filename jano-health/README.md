<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/961f1abf-6a9e-4bbd-8a03-4a2fb623ed0f

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`


## Ethiopia demo configuration

The development demo fixtures are localized to Ethiopian example facilities, regions, +251 phone formats, and Amharic/Afaan Oromoo language labels. All records remain synthetic and must not be treated as real patient data.

Jano-local patient references are not Fayda identifiers. The default national identity adapter remains `NOT_CONFIGURED`; no live Fayda or Ministry of Health connection is claimed. Configure an authorized integration before relying on national identity verification in any real workflow.

Brand direction: matte black and warm gold. Tagline: **Care. Connected. Intelligent. Anywhere.**
