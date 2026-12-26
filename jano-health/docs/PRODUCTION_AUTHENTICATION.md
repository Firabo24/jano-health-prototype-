# Jano Health — Production Authentication Setup

## Scope

The browser authenticates with Firebase Authentication (email/password). Every Firebase ID token is verified by the Jano Express API using Firebase Admin with revocation checking enabled. Jano's Firestore Authorization Directory remains authoritative for account status, tenant membership, roles, capabilities and facility membership.

A Firebase account alone does not grant access to Jano. No demo identity or browser-supplied role is accepted in production.

## 1. Firebase project

The selected Jano Firebase project is **`my-jano-mvp`**. Its public Web App configuration is wired as the default in `src/services/security/firebaseConfig.ts` and may be overridden through `VITE_FIREBASE_*` variables only when deliberately targeting a separate environment.

Enable **Authentication → Sign-in method → Email/Password**. Add only the actual staging or production application hostnames under Authentication authorized domains. Do not authorize every preview deployment.

Create Cloud Firestore in Native mode. Configure Firestore Security Rules to deny browser access to all `directory_*` collections. The server uses Firebase Admin and a dedicated Google Cloud service account.

The supplied `measurementId` is included in the Firebase Web App options, but this application does **not** initialize Firebase Analytics. Analytics collection in a healthcare product requires a separate privacy, consent, and governance review; do not send patient or clinical information to analytics.

## 2. Vercel environment variables

The production web app is preconfigured with the public Firebase project details. Set these explicitly in the Vercel Production environment to make the deployment configuration auditable:

- `VITE_AUTH_MODE=production`
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN=my-jano-mvp.firebaseapp.com`
- `VITE_FIREBASE_PROJECT_ID=my-jano-mvp`
- `VITE_FIREBASE_STORAGE_BUCKET=my-jano-mvp.firebasestorage.app`
- `VITE_FIREBASE_MESSAGING_SENDER_ID=520045908966`
- `VITE_FIREBASE_APP_ID=1:520045908966:web:aa2a8eccd7746aeb9ebc27`
- `VITE_FIREBASE_MEASUREMENT_ID=G-2RVCS2DVVW` (configuration only; Analytics remains disabled)

The Web API key and other Firebase Web App values are public client configuration compiled into the browser bundle. They are not service-account credentials.

Set these server-only values:

- `FIREBASE_PROJECT_ID=my-jano-mvp`
- `FIREBASE_SERVICE_ACCOUNT`: complete service-account JSON, stored as a Vercel Secret.

Never prefix server secrets with `VITE_`. Never commit service-account JSON. Do not set `JANO_ALLOW_DEVELOPMENT_AUTH=true` in Vercel. After changing variables, redeploy so the new build and server environment take effect.

Use a dedicated service account with only the IAM roles required by the server's Firestore and Firebase Auth operations. The Admin verifier is pinned to `my-jano-mvp` by default and refuses a service account or Firebase config belonging to a different project. When intentionally using a separate staging project, configure the client and server project IDs and service-account credentials for that same staging project.

## 3. Authorization directory provisioning

Every production staff identity must be provisioned explicitly:

1. Create the account in Firebase Authentication.
2. Record its Firebase UID.
3. Create an active `directory_users/{uid}` record.
4. Create an active `directory_users/{uid}/tenant_memberships/{tenantId}` record with one or more recognized Jano roles.
5. Create active facility-membership records for the facilities the person may access, unless an approved tenant-wide `sync:cross_facility` capability is intentionally assigned.
6. Ensure every facility is active and belongs to the same tenant.

For accounts with one role, Jano selects that role automatically. For accounts with multiple roles, set `directory_users/{uid}.metadata.primaryRole` to one of the exact roles in the active tenant membership. Empty, unknown or ambiguous roles are denied.

Optional user metadata:

- `displayName` or `fullName`: staff display name.
- `primaryFacilityId`: default facility, which must be among the user's authorized facilities.
- `primaryRole`: required only when the user has multiple active roles.

Each `directory_facilities/{facilityId}.facilityMetadata` must include:

- `name` (or `displayName`)
- `type`: one of `hospital`, `health_center`, `rural_clinic`, `mobile_unit`, `district_hospital`

Optional fields: `code`, `region`, `district`, `offlineCapable`, `contactNumber`, and `departments` (string array). A facility lacking required display metadata is not offered as an authenticated workstation context.

Use the controlled bootstrap and provisioning commands in [PROVISIONING_OPERATIONS.md](./PROVISIONING_OPERATIONS.md). Do not create a hardcoded shared administrator or assign roles from client input.

## 4. Deployment layout

The application root directory in Vercel must be `jano-health`, matching the Express/Vite project root. Confirm the deployed server entrypoint serves both the SPA and `/api/auth/session`.

## 5. Smoke tests

Before inviting staff:

- `GET /api/auth/session` without a Bearer token must return HTTP 401.
- A fabricated, expired, revoked or disabled Firebase token must not establish a session.
- A valid Firebase identity without an active Jano directory account must return HTTP 403.
- An account with no recognized role or an ambiguous multi-role assignment must be denied.
- An account with no active facility assignment or incomplete facility metadata must be denied.
- A valid provisioned user must receive only their server-authorized facilities.
- Test sign-out, reload, expired-token refresh and suspended/revoked-account cases in staging.
- Confirm browser clients cannot read or write `directory_*` collections directly.

## 6. Clinical-data restriction

Successful authentication is not a clinical production-readiness approval. Do not load identifiable patient data or enable live clinical workflows until the separate persistence, audit, privacy, security, clinical governance and operational readiness gates have been completed and verified.
