import { createRequire } from 'node:module';
import type { Express } from 'express';

type ServerBundle = {
  app?: Express;
  default?: Express;
  startServer?: () => Promise<unknown>;
};

const require = createRequire(import.meta.url);
const serverBundle = require('./dist/server.cjs') as ServerBundle;

const app = serverBundle.app ?? serverBundle.default;
if (!app || !serverBundle.startServer) {
  throw new Error('Jano Health server bundle is missing its Express app or startup function.');
}

export { app };
export const startServer = serverBundle.startServer;
export default app;
