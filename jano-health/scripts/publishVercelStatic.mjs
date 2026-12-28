import { cp, mkdir, stat } from 'node:fs/promises';
import path from 'node:path';

const projectRoot = process.cwd();
const distDirectory = path.join(projectRoot, 'dist');
const publicDirectory = path.join(projectRoot, 'public');

try {
  const distInfo = await stat(distDirectory);
  if (!distInfo.isDirectory()) {
    throw new Error('The Vite output path exists but is not a directory.');
  }

  await mkdir(publicDirectory, { recursive: true });
  await cp(distDirectory, publicDirectory, {
    recursive: true,
    force: true,
    errorOnExist: false,
  });

  console.log('[Jano Vercel] Published Vite output into public/ for CDN delivery.');
} catch (error) {
  console.error('[Jano Vercel] Failed to publish static frontend assets:', error);
  process.exitCode = 1;
}
