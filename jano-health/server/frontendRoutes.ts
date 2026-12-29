import type { Express, Request, Response, NextFunction } from 'express';

export interface BundledFrontendAsset {
  contentType: string;
  bodyBase64: string;
}

export type BundledFrontendAssets = Readonly<Record<string, BundledFrontendAsset>>;

/**
 * Register the built SPA document and its generated asset files on the Express
 * app. The document and assets are embedded in the server bundle at build time,
 * so serving the frontend does not depend on Vercel preserving build folders.
 */
export function registerProductionFrontendRoutes(
  app: Express,
  frontendDocument: string,
  frontendAssets: BundledFrontendAssets = {}
): void {
  const document = frontendDocument.trim();

  // Asset paths are exact keys from the build-generated manifest. This route
  // returns the correct MIME type and never sends the SPA HTML for a missing
  // CSS/JS file.
  app.get('/assets/*', (req: Request, res: Response) => {
    const asset = frontendAssets[req.path];
    if (!asset) {
      res.status(404).type('text/plain').send('Frontend asset not found.');
      return;
    }

    res.setHeader('Content-Type', asset.contentType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.status(200).end(Buffer.from(asset.bodyBase64, 'base64'));
  });

  app.get('*', (req: Request, res: Response, next: NextFunction) => {
    // Leave API requests and file-like paths to their own handlers/404s.
    if (req.path === '/healthz' || req.path === '/api' || req.path.startsWith('/api/')) {
      next();
      return;
    }
    if (pathHasExtension(req.path)) {
      next();
      return;
    }

    if (!document) {
      console.error('[Vercel SPA] Built frontend document is missing from the server bundle.');
      res.status(503).type('text/plain').send('Jano frontend is not available in this deployment.');
      return;
    }

    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.status(200).type('html').send(document);
  });
}

function pathHasExtension(requestPath: string): boolean {
  const lastSegment = requestPath.slice(requestPath.lastIndexOf('/') + 1);
  return lastSegment.includes('.');
}
