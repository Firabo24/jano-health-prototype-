import assert from 'node:assert/strict';
import express from 'express';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { registerProductionFrontendRoutes } from '../server/frontendRoutes';

async function run(): Promise<void> {
  const temp = await mkdtemp(path.join(os.tmpdir(), 'jano-vercel-spa-'));
  const app = express();
  const indexHtml = '<!doctype html><html><body><div id="root">Jano frontend test</div></body></html>';

  try {
    await mkdir(temp, { recursive: true });
    await writeFile(path.join(temp, 'index.html'), indexHtml, 'utf8');

    app.get('/api/ready', (_req, res) => res.status(200).json({ ready: true }));
    registerProductionFrontendRoutes(app, temp);

    const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
      const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
    });

    try {
      const address = server.address() as AddressInfo;
      const origin = `http://127.0.0.1:${address.port}`;

      const root = await fetch(origin + '/');
      assert.equal(root.status, 200, 'GET / must return the built SPA document');
      assert.match(root.headers.get('content-type') || '', /text\/html/i);
      assert.equal(await root.text(), indexHtml);

      const clientRoute = await fetch(origin + '/dashboard/patients');
      assert.equal(clientRoute.status, 200, 'Client-side routes must fall back to index.html');
      assert.equal(await clientRoute.text(), indexHtml);

      const readiness = await fetch(origin + '/api/ready');
      assert.equal(readiness.status, 200, 'API routes must remain ahead of the SPA fallback');
      assert.deepEqual(await readiness.json(), { ready: true });

      const missingAsset = await fetch(origin + '/assets/does-not-exist.js');
      assert.equal(missingAsset.status, 404, 'Missing asset requests must not receive index.html');
      assert.doesNotMatch(await missingAsset.text(), /Jano frontend test/);

      console.log('PASS: Vercel Express root route serves index.html');
      console.log('PASS: Client-side routes fall back to index.html');
      console.log('PASS: API endpoints are not intercepted by the SPA fallback');
      console.log('PASS: Missing static assets remain 404');
      console.log('ALL VERCEL FRONTEND ROUTE TESTS PASSED');
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
    }
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

run().catch((error) => {
  console.error('Vercel frontend route test failed:', error);
  process.exit(1);
});
