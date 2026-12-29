-- Jano Health PostgreSQL foundation.
-- Apply once with: bun run migrate:db
-- The application never creates privileged identities automatically.

CREATE TABLE IF NOT EXISTS jano_schema_migrations (
  migration_id TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS jano_system_state (
  state_key TEXT PRIMARY KEY,
  state_value JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS jano_tenants (
  tenant_id TEXT PRIMARY KEY,
  status TEXT NOT NULL CHECK (status IN ('active', 'suspended')),
  policy_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS jano_facilities (
  facility_id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES jano_tenants(tenant_id),
  status TEXT NOT NULL CHECK (status IN ('active', 'decommissioned')),
  facility_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS jano_facilities_tenant_status_idx
  ON jano_facilities (tenant_id, status);

CREATE TABLE IF NOT EXISTS jano_users (
  user_id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  email_normalized TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL DEFAULT '',
  account_status TEXT NOT NULL CHECK (account_status IN ('active', 'suspended', 'revoked')),
  revocation_version INTEGER NOT NULL DEFAULT 0 CHECK (revocation_version >= 0),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS jano_users_status_idx ON jano_users (account_status);

CREATE TABLE IF NOT EXISTS jano_user_credentials (
  user_id TEXT PRIMARY KEY REFERENCES jano_users(user_id) ON DELETE CASCADE,
  password_hash TEXT NOT NULL,
  password_changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS jano_tenant_memberships (
  user_id TEXT NOT NULL REFERENCES jano_users(user_id) ON DELETE CASCADE,
  tenant_id TEXT NOT NULL REFERENCES jano_tenants(tenant_id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('active', 'suspended', 'revoked')),
  roles TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  capabilities TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  membership_version INTEGER NOT NULL DEFAULT 1 CHECK (membership_version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, tenant_id)
);
CREATE INDEX IF NOT EXISTS jano_tenant_memberships_tenant_idx
  ON jano_tenant_memberships (tenant_id, status);

CREATE TABLE IF NOT EXISTS jano_facility_memberships (
  user_id TEXT NOT NULL,
  tenant_id TEXT NOT NULL,
  facility_id TEXT NOT NULL REFERENCES jano_facilities(facility_id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('active', 'suspended', 'revoked')),
  capabilities TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  membership_version INTEGER NOT NULL DEFAULT 1 CHECK (membership_version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, tenant_id, facility_id),
  FOREIGN KEY (user_id, tenant_id)
    REFERENCES jano_tenant_memberships(user_id, tenant_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS jano_facility_memberships_facility_idx
  ON jano_facility_memberships (tenant_id, facility_id, status);

CREATE TABLE IF NOT EXISTS jano_sessions (
  session_token_hash CHAR(64) PRIMARY KEY,
  csrf_token_hash CHAR(64) NOT NULL,
  user_id TEXT NOT NULL REFERENCES jano_users(user_id) ON DELETE CASCADE,
  user_revocation_version INTEGER NOT NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ,
  user_agent_hash CHAR(64),
  ip_hash CHAR(64)
);
CREATE INDEX IF NOT EXISTS jano_sessions_user_expiry_idx
  ON jano_sessions (user_id, expires_at DESC);
CREATE INDEX IF NOT EXISTS jano_sessions_expiry_idx
  ON jano_sessions (expires_at);

CREATE TABLE IF NOT EXISTS jano_login_attempts (
  identity_hash CHAR(64) PRIMARY KEY,
  failures INTEGER NOT NULL DEFAULT 0 CHECK (failures >= 0),
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  locked_until TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS jano_auth_audit_logs (
  audit_id UUID PRIMARY KEY,
  actor_user_id TEXT,
  target_user_id TEXT,
  action TEXT NOT NULL,
  reason TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS jano_auth_audit_actor_idx
  ON jano_auth_audit_logs (actor_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS jano_auth_audit_target_idx
  ON jano_auth_audit_logs (target_user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS jano_ledger_sequences (
  tenant_id TEXT PRIMARY KEY REFERENCES jano_tenants(tenant_id) ON DELETE CASCADE,
  last_server_sequence BIGINT NOT NULL DEFAULT 0 CHECK (last_server_sequence >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS jano_ledger_aggregates (
  tenant_id TEXT NOT NULL REFERENCES jano_tenants(tenant_id) ON DELETE CASCADE,
  aggregate_type TEXT NOT NULL,
  aggregate_id TEXT NOT NULL,
  version INTEGER NOT NULL CHECK (version >= 0),
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  last_modified TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  facility_id TEXT NOT NULL,
  last_event_id TEXT NOT NULL,
  PRIMARY KEY (tenant_id, aggregate_type, aggregate_id)
);
CREATE INDEX IF NOT EXISTS jano_ledger_aggregates_facility_idx
  ON jano_ledger_aggregates (tenant_id, facility_id);

CREATE TABLE IF NOT EXISTS jano_ledger_events (
  tenant_id TEXT NOT NULL REFERENCES jano_tenants(tenant_id) ON DELETE CASCADE,
  server_sequence BIGINT NOT NULL CHECK (server_sequence > 0),
  event_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  aggregate_type TEXT NOT NULL,
  aggregate_id TEXT NOT NULL,
  facility_id TEXT NOT NULL,
  device_id TEXT NOT NULL,
  actor_id TEXT,
  event_timestamp TIMESTAMPTZ NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  event_record JSONB NOT NULL,
  PRIMARY KEY (tenant_id, server_sequence),
  UNIQUE (tenant_id, event_id)
);
CREATE INDEX IF NOT EXISTS jano_ledger_events_facility_sequence_idx
  ON jano_ledger_events (tenant_id, facility_id, server_sequence);

CREATE TABLE IF NOT EXISTS jano_ledger_processed_events (
  tenant_id TEXT NOT NULL REFERENCES jano_tenants(tenant_id) ON DELETE CASCADE,
  event_id TEXT NOT NULL,
  server_sequence BIGINT,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, event_id)
);

CREATE TABLE IF NOT EXISTS jano_ledger_conflicts (
  conflict_id UUID PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES jano_tenants(tenant_id) ON DELETE CASCADE,
  event_id TEXT NOT NULL,
  aggregate_type TEXT NOT NULL,
  aggregate_id TEXT NOT NULL,
  server_version INTEGER NOT NULL,
  server_state JSONB NOT NULL DEFAULT '{}'::jsonb,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS jano_ledger_conflicts_tenant_idx
  ON jano_ledger_conflicts (tenant_id, created_at DESC);

CREATE TABLE IF NOT EXISTS jano_ledger_device_cursors (
  tenant_id TEXT NOT NULL REFERENCES jano_tenants(tenant_id) ON DELETE CASCADE,
  device_id TEXT NOT NULL,
  facility_id TEXT NOT NULL,
  last_pulled_sequence BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, device_id, facility_id)
);

INSERT INTO jano_schema_migrations (migration_id)
VALUES ('0001_postgres_core')
ON CONFLICT (migration_id) DO NOTHING;
