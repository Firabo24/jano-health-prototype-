# Jano Health — PostgreSQL Deployment

## Required production settings

In Vercel Project → Settings → Environment Variables → Production, configure:

- `JANO_DATABASE_URL`: managed PostgreSQL connection string, stored as a server-side secret and using TLS.
- `JANO_LEDGER_BACKEND=postgres`.
- `JANO_DEPLOYMENT_ID`: stable identifier for the production environment.

Optional: `JANO_DATABASE_POOL_MAX` (default 3, hard cap 5). The server requires PostgreSQL TLS in production. Do not put the database URL in a `VITE_` variable.

Redeploy after changing the environment. A Vercel build becoming Ready does not mean the database is configured; use `/api/ready` to verify database and schema readiness.

## Database setup

1. Provision a managed PostgreSQL database, restricted to the Jano API and migration operator.
2. Ensure TLS is enabled and backups/recovery are configured.
3. Provide `JANO_DATABASE_URL` securely to an operator workstation.
4. From `jano-health`, run `bun install` and `bun run migrate:db`.
5. Verify that `jano_schema_migrations` contains `0001_postgres_core`.
6. Configure the same connection string in Vercel Production, set `JANO_LEDGER_BACKEND=postgres`, and set `JANO_DEPLOYMENT_ID`.
7. Deploy and check `https://<production-domain>/api/ready`.

## Initial directory setup

Follow [PROVISIONING_OPERATIONS.md](./PROVISIONING_OPERATIONS.md) for the one-time bootstrap. It requires explicit real IDs and facility details and prompts for the initial password. It cannot run twice or when the directory is non-empty.

## No Firebase dependency

The active production authentication, authorization directory, and synchronization ledger use PostgreSQL and Jano-managed sessions. The browser never connects directly to the database. Remove obsolete Firebase environment variables from the Vercel project once the new deployment is verified; this code does not read them.

## Migration statement

No historic Firebase user records, Firestore collections, patient data, facility registry or audit logs have been imported. Any required data movement must be a separate approved and verified operation. Do not assume the new database contains legacy records.

## Operational checks

- `/healthz`: liveness of the Express process only.
- `/api/ready`: PostgreSQL initialization and schema readiness.
- `/api/auth/session`: returns a Jano profile only for a valid HttpOnly session and active directory memberships.
- Login and state-changing APIs fail closed if the database or authorization directory cannot be reached.
