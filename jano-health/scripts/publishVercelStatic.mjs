import { cp, mkdir, readdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';

const projectRoot = process.cwd();
const distDirectory = path.join(projectRoot, 'dist');
const publicDirectory = path.join(projectRoot, 'public');

try {
  const distInfo = await stat(distDirectory);
  if (!distInfo.isDirectory()) {
    throw new Error('The Vite output path exists but is not a directory.');
  }

  const indexPath = path.join(distDirectory, 'index.html');
  const indexInfo = await stat(indexPath);
  if (!indexInfo.isFile()) {
    throw new Error('The Vite frontend document is missing from dist/.');
  }

  await mkdir(publicDirectory, { recursive: true });
  const entries = await readdir(distDirectory, { withFileTypes: true });

  for (const entry of entries) {
    // Never publish the Express server bundle or its source map as CDN assets.
    if (entry.name.startsWith('server.')) continue;

    await cp(
      path.join(distDirectory, entry.name),
      path.join(publicDirectory, entry.name),
      {
        recursive: true,
        force: true,
        errorOnExist: false,
      }
    );
  }

  // Remove any stale server artifacts left by an earlier build.
  await Promise.all([
    rm(path.join(publicDirectory, 'server.cjs'), { force: true }),
    rm(path.join(publicDirectory, 'server.cjs.map'), { force: true }),
  ]);

  console.log('[Jano Vercel] Published frontend-only Vite assets into public/.');
  console.log('[Jano Vercel] Verified the Express server bundle is excluded from public assets.');
} catch (error) {
  console.error('[Jano Vercel] Failed to publish static frontend assets:', error);
  process.exitCode = 1;
}
