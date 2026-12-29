import type { Express, Request, Response, NextFunction } from 'express';
import path from 'node:path';

/**
 * Register the built single-page application's HTML fallback on the Express
 * app itself. Vercel imports the exported app without calling startServer(),
 * so frontend routes must not be installed only from the local listen path.
 *
 * Static files are published under public/ and served by Vercel's CDN. The
 * index document is included from dist/ in the Express function bundle.
 */
export function registerProductionFrontendRoutes(
  app: Express,
  distDirectory = path.resolve(process.cwd(), 'dist')
): void {
  const indexFile = path.join(distDirectory, 'index.html');

  app.get('*', (req: Request, res: Response, next: NextFunction) => {
    // Leave API requests and file-like paths to their own handlers/404s.
    if (req.path === '/healthz' || req.path === '/api' || req.path.startsWith('/api/')) {
      next();
      return;
    }
    if (path.extname(req.path)) {
      next();
      return;
    }

    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.sendFile(indexFile, (error) => {
      if (error) next(error);
    });
  });
}
