import type { Express, Request, Response, NextFunction } from 'express';

/**
 * Register the built SPA document on the Express app itself.
 *
 * Vercel bundles the document into the server function at build time. This
 * avoids relying on a runtime filesystem path for dist/index.html, which can
 * be omitted by serverless file tracing.
 */
export function registerProductionFrontendRoutes(
  app: Express,
  frontendDocument: string
): void {
  const document = frontendDocument.trim();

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
