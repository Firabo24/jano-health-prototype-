import assert from 'node:assert/strict';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { registerProductionFrontendRoutes } from '../server/frontendRoutes';

async function withServer(app: express.Express, run: (origin: string) => Promise<void>): Promise<void> {
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });

  try {
    const address = server.address() as AddressInfo;
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
}

async function run(): Promise<void> {
  const indexHtml = '<!doctype html><html><body><div id="root">Jano frontend test</div></body></html>';
  const css = 'body{background:#000}';
  const js = 'console.log("Jano asset test");';
  const app = express();

  app.get('/api/ready', (_req, res) => res.status(200).json({ ready: true }));
  registerProductionFrontendRoutes(app, indexHtml, {
    '/assets/index-test.css': {
      contentType: 'text/css; charset=utf-8',
      bodyBase64: Buffer.from(css).toString('base64'),
    },
    '/assets/index-test.js': {
      contentType: 'text/javascript; charset=utf-8',
      bodyBase64: Buffer.from(js).toString('base64'),
    },
    '/jano-mark.svg': {
      contentType: 'image/svg+xml',
      bodyBase64: Buffer.from('<svg/>').toString('base64'),
    },
  });

  await withServer(app, async (origin) => {
    const root = await fetch(origin + '/');
    assert.equal(root.status, 200, 'GET / must return the bundled SPA document');
    assert.ok((root.headers.get('content-type') || '').startsWith('text/html'));
    assert.equal(await root.text(), indexHtml);

    const clientRoute = await fetch(origin + '/dashboard/patients');
    assert.equal(clientRoute.status, 200, 'Client-side routes must fall back to the bundled document');
    assert.equal(await clientRoute.text(), indexHtml);

    const cssResponse = await fetch(origin + '/assets/index-test.css');
    assert.equal(cssResponse.status, 200, 'CSS assets must be served from the generated bundle manifest');
    assert.ok((cssResponse.headers.get('content-type') || '').startsWith('text/css'));
    assert.equal(await cssResponse.text(), css);
    assert.ok((cssResponse.headers.get('cache-control') || '').includes('immutable'));
    assert.equal(cssResponse.headers.get('x-content-type-options'), 'nosniff');

    const jsResponse = await fetch(origin + '/assets/index-test.js');
    assert.equal(jsResponse.status, 200, 'JavaScript assets must be served from the generated bundle manifest');
    assert.ok((jsResponse.headers.get('content-type') || '').includes('javascript'));
    assert.equal(await jsResponse.text(), js);

    const logoResponse = await fetch(origin + '/jano-mark.svg');
    assert.equal(logoResponse.status, 200, 'Root-level public assets must also be served');
    assert.ok((logoResponse.headers.get('content-type') || '').includes('image/svg+xml'));

    const readiness = await fetch(origin + '/api/ready');
    assert.equal(readiness.status, 200, 'API routes must remain ahead of the SPA fallback');
    assert.deepEqual(await readiness.json(), { ready: true });

    const missingAsset = await fetch(origin + '/assets/does-not-exist.js');
    assert.equal(missingAsset.status, 404, 'Missing assets must return 404, not index.html');
    assert.ok((missingAsset.headers.get('content-type') || '').startsWith('text/plain'));
    assert.doesNotMatch(await missingAsset.text(), /Jano frontend test/);
  });

  const missingDocumentApp = express();
  registerProductionFrontendRoutes(missingDocumentApp, '');
  await withServer(missingDocumentApp, async (origin) => {
    const response = await fetch(origin + '/');
    assert.equal(response.status, 503, 'A missing build document must fail explicitly, not throw ENOENT');
    assert.ok((response.headers.get('content-type') || '').startsWith('text/plain'));
    assert.match(await response.text(), /frontend is not available/i);
  });

  console.log('PASS: Vercel Express root route serves the bundled SPA document');
  console.log('PASS: Client-side routes fall back to the bundled document');
  console.log('PASS: CSS, JavaScript, and root-level static assets return correct MIME types');
  console.log('PASS: Asset responses have immutable cache headers and nosniff protection');
  console.log('PASS: API endpoints are not intercepted by frontend routes');
  console.log('PASS: Missing assets return 404 and missing HTML returns controlled 503');
  console.log('ALL VERCEL FRONTEND ROUTE TESTS PASSED');
}

run().catch((error) => {
  console.error('Vercel frontend route test failed:', error);
  process.exit(1);
});
