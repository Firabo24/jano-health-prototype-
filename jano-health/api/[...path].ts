/**
 * Vercel catch-all Function for Jano's Express API.
 *
 * The Vite preset continues to serve the built frontend from dist/.
 * This single function forwards every /api/* request to the existing Express
 * application so its authentication, authorization, and domain routes remain
 * the sole source of API behavior.
 */
import { app } from '../server.ts';

export default app;
