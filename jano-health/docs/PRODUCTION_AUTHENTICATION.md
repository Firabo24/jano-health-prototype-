# Jano Health — Production Authentication

## Current architecture

Jano production identity is managed by Jano itself. Firebase Authentication, Firebase Admin, and Firestore are not part of the active production authentication or synchronization path.

Production sign-in uses:
- Email and password credentials stored in PostgreSQL.
- Password hashes generated with Node.js scrypt; plaintext passwords are never stored.
- Random opaque session tokens stored as SHA-256 hashes in `jano_sessions`.
- A `Secure; HttpOnly; SameSite=Strict` cookie named `__Host-jano_session` in production.
- A separate CSRF token required for state-changing requests.
- Server-side tenant, role, capability, facility, account-status and revocation checks on each authenticated request.

A browser-supplied user ID, role, facility, bearer token, or development demo identity never establishes a production identity.

## Deployment prerequisites

Configure these server-only Vercel Production environment variables:

- `JANO_DATABASE_URL`: TLS-enabled PostgreSQL connection string stored as a secret.
- `JANO_LEDGER_BACKEND=postgres`.
- `JANO_DEPLOYMENT_ID`: stable identifier for this production environment.

Do not prefix database credentials with `VITE_`. Production never falls back to the local JSON ledger. If the database, schema, session store, or authorization directory is unavailable, access fails closed.

See [POSTGRES_DEPLOYMENT.md](./POSTGRES_DEPLOYMENT.md) for the migration, bootstrap and operational procedure.

## Account provisioning

There is no public self-registration and no automatically-created administrator. The first administrator and the first real facility are created together by the one-time, audited PostgreSQL bootstrap. Further accounts and memberships require an authorized administrator using the PostgreSQL directory service.

A valid email/password account alone does not grant access. The user must also have an active tenant membership, a recognized server-side role, and at least one active facility membership. Multi-role users require an explicit `metadata.primaryRole`.

## Session and authorization behavior

- Session lifetime: 12 hours.
- Session IDs: 256-bit random opaque values; only SHA-256 hashes are persisted.
- Password hashing: scrypt with per-password random salt.
- Login failures: tracked by a keyed hash of normalized email and network identity; repeated failures temporarily lock that identity/network combination.
- Logout: revokes the server-side session and expires the HttpOnly cookie.
- Account suspension/revocation: increments the account revocation version and revokes that user's active sessions.
- Tenant and facility membership changes: are read from PostgreSQL on subsequent authorization checks.
- Clinical and administrative permissions remain server controlled; the client cannot grant itself capabilities.

## Migration status and data integrity

This code change does not import any historic Firebase Authentication users, Firestore records, patient records, facility directories, or audit trails. No production tenant, facility, or administrator has been invented or provisioned by this change. Before any existing records are moved, take a verified export, map fields and identifiers, verify provenance and checksums, and approve the migration separately.

The application is still a prototype. Passing software tests does not constitute clinical validation, regulatory approval, or authorization to process live patient data.
