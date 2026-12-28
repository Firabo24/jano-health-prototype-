# Jano Health — PostgreSQL Directory Provisioning

## Scope

This runbook describes the Jano-managed identity and authorization directory. PostgreSQL is the authoritative store for users, credentials, tenants, facilities, memberships, active sessions, login throttles, audit events and synchronization ledger records.

The application does not use Firebase Authentication, Firebase Admin, or Cloud Firestore.

## PostgreSQL schema

Apply `db/migrations/0001_postgres_core.sql` using the migration runner. It creates:
- `jano_users` and `jano_user_credentials`
- `jano_tenants` and `jano_facilities`
- `jano_tenant_memberships` and `jano_facility_memberships`
- `jano_sessions` and `jano_login_attempts`
- `jano_auth_audit_logs`
- `jano_ledger_sequences`, `jano_ledger_events`, `jano_ledger_aggregates`, `jano_ledger_processed_events`, `jano_ledger_conflicts`, and `jano_ledger_device_cursors`

Use a managed PostgreSQL service with encrypted connections, automated backups, point-in-time recovery where available, and restricted database credentials. Do not expose the database connection string to the browser.

## Environment configuration

Vercel Production requires:

| Variable | Purpose |
|---|---|
| `JANO_DATABASE_URL` | Server-only PostgreSQL connection string (secret, TLS enabled) |
| `JANO_LEDGER_BACKEND` | Must be `postgres` |
| `JANO_DEPLOYMENT_ID` | Stable production environment identity |

Optional pool sizing: `JANO_DATABASE_POOL_MAX` (default 3, capped at 5).

Hosted runtimes reject `JANO_LEDGER_BACKEND=file` and do not silently fall back to local filesystem storage. The `/api/ready` endpoint initializes the configured backend and returns ready only after the schema check succeeds.

## Apply the database migration

From the `jano-health` directory, with `JANO_DATABASE_URL` provided securely in the local operator environment:

```powershell
bun install
bun run migrate:db
```

The migration is idempotent. The application does not run schema changes during ordinary Vercel builds or requests. Run migrations intentionally and verify the result before deploying code that depends on them.

## One-time first administrator bootstrap

Bootstrap is allowed only when:
- `JANO_BOOTSTRAP_ENABLED=true` is set in the one-time operator terminal.
- `JANO_DEPLOYMENT_ID` matches the expected deployment identity.
- The PostgreSQL directory is empty and no bootstrap marker exists.
- The operator supplies a unique tenant ID, unique administrator user ID, email, unique facility ID, facility name, recognized facility type, region and district.
- An audit operator ID and reason are supplied.

Example PowerShell invocation (replace all angle-bracket placeholders with approved real values):

```powershell
$env:JANO_BOOTSTRAP_ENABLED = "true"
$env:JANO_DEPLOYMENT_ID = "<the-same-stable-id-configured-in-vercel>"

bun run scripts/provisionDirectory.ts bootstrap `
  --tenant-id="<approved-tenant-id>" `
  --admin-uid="<approved-admin-user-id>" `
  --admin-email="<administrator-work-email>" `
  --facility-id="<approved-facility-id>" `
  --facility-name="<real-facility-name>" `
  --facility-type="<hospital|health_center|rural_clinic|mobile_unit|district_hospital>" `
  --region="<real-region>" `
  --district="<real-district>" `
  --operator-id="<operator-audit-id>" `
  --reason="Initial production directory bootstrap"
Remove-Item Env:JANO_BOOTSTRAP_ENABLED
```

The CLI prompts for the administrator password twice without echoing it. Passwords must not be passed as command-line arguments or committed to source control. The administrator and first facility are created in the same PostgreSQL transaction, with active tenant and facility memberships and an audit record. The system never creates a placeholder facility or demo administrator.

The `operator-id` is an audit attribution string for the one-time bootstrap execution. The bootstrap CLI does not claim that this identifier was independently authenticated; the resulting audit record marks the execution principal as unverified.

After bootstrap, unset `JANO_BOOTSTRAP_ENABLED` and do not enable it again. The database-level bootstrap marker and empty-directory guard prevent replay.

## Later user and membership operations

The CLI requires an active Jano operator's email/password and resolves the operator's role and scope from PostgreSQL. Password entry is interactive and hidden.

Available commands:
- `provision-user`: creates a Jano user with a scrypt password hash.
- `provision-tenant`: creates a tenant (global system administrator only).
- `provision-facility`: creates a facility under an active tenant.
- `create-tenant-membership`: assigns approved tenant roles and capabilities.
- `create-facility-membership`: assigns a user to a facility.
- `set-user-status`: activates, suspends or revokes a Jano user.
- `inspect`: inspects directory records within the operator's authority scope.

Run `bun run scripts/provisionDirectory.ts help` for the current CLI syntax. Role and capability assignment is validated against server-side allowlists; scoped administrators cannot grant global system privileges or elevate themselves.

## Security invariants

1. User, tenant, facility, membership and audit mutations are performed inside PostgreSQL transactions.
2. Passwords are stored as scrypt hashes with random salts; plaintext passwords are not stored.
3. Session tokens are random opaque values; only SHA-256 hashes are stored.
4. Session cookies are HttpOnly, Secure in production, Path=/ and SameSite=Strict.
5. State-changing requests require the separate CSRF token.
6. Account suspension/revocation increments the revocation version and revokes active sessions.
7. Tenant and facility access is checked against the current PostgreSQL directory on each request.
8. Sync event authorization is rechecked under database row locks inside the same transaction that commits the ledger event.
9. Audit records are committed in the same transaction as directory changes. Audit write failure rolls the change back.
10. Production cannot select the local file ledger or synthetic development authentication.

## Legacy records and migration

No historic Firebase Authentication or Firestore data has been imported by this rebuild. Do not assume that a Firebase UID, directory record, facility record, password, session, patient record or audit item exists in PostgreSQL.

If historic records must be retained, export them under a separately approved data-migration plan. Validate source provenance, identifiers, facility ownership, consent/legal basis, row counts and cryptographic checksums before import. Do not import user passwords or active session tokens; issue new Jano credentials through the provisioning workflow.

This software has not been clinically validated. Do not connect live patient data or enable clinical operations until the required privacy, security, clinical safety, regulatory and pilot gates have been met.
