/**
 * Jano Health - Authoritative PostgreSQL Directory Provisioning Service
 * 
 * Production-ready administrative provisioning engine:
 * 1. Provision a tenant.
 * 2. Provision a facility under an existing tenant.
 * 3. Provision a user account.
 * 4. Create an active tenant membership.
 * 5. Create an active facility membership.
 * 6. Update membership roles and capabilities.
 * 7. Suspend or revoke a user account.
 * 8. Suspend or revoke a tenant membership.
 * 9. Suspend or revoke a facility membership.
 * 10. Inspect existing directory records and provisioning status.
 * 11. Secure first-administrator bootstrap with environment & replay guards.
 * 
 * Security Invariants:
 * - Read-before-write inside atomic PostgreSQL transactions.
 * - Monotonic version increments (membershipVersion, revocationVersion).
 * - Comprehensive immutable audit trail (directory_audit_logs/{logId}) committed in same transaction.
 * - Strict tenant and facility boundary enforcement (anti-cross-tenant).
 * - Zero self-provisioning or self-elevation.
 * - Fails closed in production mode (no synthetic development principals).
 */

import { isProductionMode } from './authMiddleware';
import { randomUUID } from 'node:crypto';
import { withDatabaseTransaction, getDatabasePool } from './database';
import { hashPassword } from './passwordSecurity';
import {
  AuthorizationDirectory,
  getAuthorizationDirectory,
  DirectoryTenant,
  DirectoryFacility,
  DirectoryUserAccount,
  DirectoryTenantMembership,
  DirectoryFacilityMembership,
} from './authorizationDirectory';

// -----------------------------------------------------------------------------
// Canonical Roles & Capabilities Whitelists
// -----------------------------------------------------------------------------

export const VALID_PROVISIONING_ROLES = [
  'system_administrator',
  'tenant_administrator',
  'facility_administrator',
  'clinical_supervisor',
  'supervisor',
  'physician',
  'clinician',
  'nurse',
  'pharmacist',
  'laboratory_staff',
  'radiology_staff',
  'receptionist',
  'health_officer',
  'system_interoperability_admin',
  'network_administrator',
  'terminology_administrator',
  'facility_interoperability_admin',
  'facility_intelligence_user',
  'network_intelligence_user',
  'public_health_intelligence_user',
  'system_intelligence_admin',
  'national_interoperability_officer',
  'ecosystem_data_steward',
  'system_intelligence_governor',
] as const;

export type ValidProvisioningRole = typeof VALID_PROVISIONING_ROLES[number];

export const VALID_PROVISIONING_CAPABILITIES = [
  'sync:facility',
  'sync:cross_facility',
  'sync:delegation',
  'sync:manage',
  'directory:provision',
  'directory:read',
] as const;

export type ValidProvisioningCapability = typeof VALID_PROVISIONING_CAPABILITIES[number];

/**
 * Capabilities reserved exclusively for global system administrators.
 * Scoped tenant or facility administrators cannot grant or assign these.
 */
export const GLOBALLY_PRIVILEGED_CAPABILITIES = [
  'directory:provision',
  'sync:manage',
] as const;

export type GloballyPrivilegedCapability = typeof GLOBALLY_PRIVILEGED_CAPABILITIES[number];

/**
 * Authoritatively determines whether an administrative operator holds valid,
 * active global system administration authority.
 */
export function isAuthorizedGlobalAdmin(operator: AdministrativeOperator): boolean {
  if (!operator || typeof operator !== 'object') return false;
  if (operator.accountStatus && operator.accountStatus !== 'active') return false;
  if (isProductionMode() && operator.provider === 'local_development') return false;
  const roles = Array.isArray(operator.roles) ? operator.roles : [];
  return roles.includes('system_administrator');
}

// -----------------------------------------------------------------------------
// Operator & Input Interfaces
// -----------------------------------------------------------------------------

export interface AdministrativeOperator {
  userId: string;
  provider?: 'local_development' | 'jano_postgres';
  roles: string[];
  tenantId?: string;
  facilityIds?: string[];
  accountStatus?: 'active' | 'suspended' | 'revoked';
  capabilities?: string[];
  syncCapabilities?: string[];
  isBootstrapOperator?: boolean;
}

export type DirectoryProvisioningOperation =
  | 'PROVISION_TENANT'
  | 'PROVISION_FACILITY'
  | 'PROVISION_USER'
  | 'CREATE_TENANT_MEMBERSHIP'
  | 'CREATE_FACILITY_MEMBERSHIP'
  | 'UPDATE_MEMBERSHIP'
  | 'SET_USER_STATUS'
  | 'SET_TENANT_MEMBERSHIP_STATUS'
  | 'SET_FACILITY_MEMBERSHIP_STATUS'
  | 'BOOTSTRAP_FIRST_ADMIN';

export interface DirectoryAuditRecord {
  logId: string;
  actorUid: string;
  actorIdentityVerified?: boolean;
  executionPrincipal?: string | null;
  executionPrincipalVerified?: boolean;
  executionCredentialSource?: string;
  actorTenantId?: string;
  actorRoles: string[];
  operation: DirectoryProvisioningOperation;
  targetType: 'tenant' | 'facility' | 'user' | 'tenant_membership' | 'facility_membership' | 'bootstrap';
  targetId: string;
  targetTenantId?: string;
  targetFacilityId?: string;
  previousState: Record<string, unknown> | null;
  newState: Record<string, unknown> | null;
  reason: string;
  timestamp: string;
  status: 'SUCCESS' | 'FAILED';
  details?: Record<string, unknown>;
}

export interface ProvisioningResult<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  auditLogId?: string;
}

export interface ProvisionTenantInput {
  tenantId: string;
  policyMetadata?: Record<string, unknown>;
  reason?: string;
}

export interface ProvisionFacilityInput {
  facilityId: string;
  tenantId: string;
  facilityMetadata?: Record<string, unknown>;
  reason?: string;
}

export interface ProvisionUserInput {
  uid: string;
  email: string;
  password: string;
  metadata?: Record<string, unknown>;
  reason?: string;
}

export interface CreateTenantMembershipInput {
  uid: string;
  tenantId: string;
  roles: string[];
  capabilities: string[];
  reason?: string;
}

export interface CreateFacilityMembershipInput {
  uid: string;
  tenantId: string;
  facilityId: string;
  capabilities: string[];
  reason?: string;
}

export interface UpdateMembershipInput {
  type: 'tenant' | 'facility';
  uid: string;
  tenantId: string;
  facilityId?: string;
  roles?: string[];
  capabilities?: string[];
  reason?: string;
}

export interface SetUserAccountStatusInput {
  uid: string;
  newStatus: 'active' | 'suspended' | 'revoked';
  reason: string;
}

export interface SetTenantMembershipStatusInput {
  uid: string;
  tenantId: string;
  newStatus: 'active' | 'suspended' | 'revoked';
  reason: string;
}

export interface SetFacilityMembershipStatusInput {
  uid: string;
  tenantId: string;
  facilityId: string;
  newStatus: 'active' | 'suspended' | 'revoked';
  reason: string;
}

export interface InspectDirectoryQuery {
  tenantId?: string;
  facilityId?: string;
  uid?: string;
  includeAuditLogs?: boolean;
  auditLogLimit?: number;
}

export interface DirectoryInspectionResult {
  tenant?: DirectoryTenant | null;
  tenants?: DirectoryTenant[];
  facility?: DirectoryFacility | null;
  facilities?: DirectoryFacility[];
  user?: DirectoryUserAccount | null;
  tenantMemberships?: DirectoryTenantMembership[];
  facilityMemberships?: DirectoryFacilityMembership[];
  auditLogs?: DirectoryAuditRecord[];
  summary?: {
    totalTenants: number;
    totalFacilities: number;
    totalUsers: number;
  };
}

export interface BootstrapFirstAdminParams {
  expectedProjectId: string;
  tenantId: string;
  adminUid: string;
  adminEmail?: string;
  adminPassword?: string;
  firstFacilityId?: string;
  firstFacilityMetadata?: Record<string, unknown>;
  reason?: string;
  initiatingOperator?: {
    operatorId?: string;
    executionPrincipal?: string | null;
    executionPrincipalVerified?: boolean;
    executionCredentialSource?: string;
    method?: string;
  };
}

export function resolveAuthoritativeProjectId(): string | undefined {
  const deploymentId = process.env.JANO_DEPLOYMENT_ID?.trim();
  return deploymentId || undefined;
}

export interface BootstrapResult {
  bootstrappedAt: string;
  projectId: string;
  tenant: DirectoryTenant;
  adminUser: DirectoryUserAccount;
  adminTenantMembership: DirectoryTenantMembership;
  auditLogId: string;
}

// -----------------------------------------------------------------------------
// Helper ID Format Validator
// -----------------------------------------------------------------------------
const ID_PATTERN = /^[a-zA-Z0-9_-]{3,64}$/;

function isValidIdentifier(id: string): boolean {
  return typeof id === 'string' && ID_PATTERN.test(id.trim());
}

// -----------------------------------------------------------------------------
// Directory Provisioning Service
// -----------------------------------------------------------------------------

export class DirectoryProvisioningService {
  private authDirectory: AuthorizationDirectory;
  private simulatedAuditFailure = false;
  private projectIdResolver: (() => string | undefined) | null = null;

  constructor(options?: { authDirectory?: AuthorizationDirectory }) {
    this.authDirectory = options?.authDirectory || getAuthorizationDirectory();
  }

  public setSimulatedAuditFailureForTesting(enabled: boolean): void {
    this.simulatedAuditFailure = enabled;
  }

  public setAuthoritativeProjectIdResolverForTesting(resolver: (() => string | undefined) | null): void {
    this.projectIdResolver = resolver;
  }

  private verifyOperator(
    operator: AdministrativeOperator,
    scope: 'global' | 'tenant' | 'facility',
    targetTenantId?: string,
    targetFacilityId?: string,
    targetUid?: string
  ): { valid: boolean; error?: string; message?: string } {
    if (!operator?.userId?.trim()) return { valid: false, error: 'UNAUTHORIZED_OPERATOR', message: 'An authenticated operator is required.' };
    if (isProductionMode() && operator.provider === 'local_development') {
      return { valid: false, error: 'DEVELOPMENT_PRINCIPALS_FORBIDDEN_IN_PRODUCTION', message: 'Synthetic development users cannot administer production.' };
    }
    if (operator.accountStatus && operator.accountStatus !== 'active') {
      return { valid: false, error: 'OPERATOR_ACCOUNT_INACTIVE', message: 'Operator account is not active.' };
    }
    if (targetUid && operator.userId === targetUid) {
      return { valid: false, error: 'SELF_PROVISIONING_FORBIDDEN', message: 'Operators cannot modify their own identity or memberships.' };
    }

    const roles = Array.isArray(operator.roles) ? operator.roles : [];
    const capabilities = Array.isArray(operator.capabilities)
      ? operator.capabilities
      : Array.isArray((operator as any).syncCapabilities) ? (operator as any).syncCapabilities : [];
    const globalAdmin = roles.includes('system_administrator');
    if (scope === 'global' && !globalAdmin) {
      return { valid: false, error: 'GLOBAL_ADMIN_REQUIRED', message: 'Only an active system administrator can perform this operation.' };
    }
    if (scope === 'tenant' && !globalAdmin) {
      if (!targetTenantId || operator.tenantId !== targetTenantId ||
          !(roles.includes('tenant_administrator') || capabilities.includes('directory:provision'))) {
        return { valid: false, error: 'TENANT_ADMIN_REQUIRED', message: 'An authorized administrator for the target tenant is required.' };
      }
    }
    if (scope === 'facility' && !globalAdmin) {
      if (!targetTenantId || operator.tenantId !== targetTenantId ||
          !(roles.includes('tenant_administrator') || roles.includes('facility_administrator') || capabilities.includes('directory:provision'))) {
        return { valid: false, error: 'FACILITY_ADMIN_REQUIRED', message: 'An authorized administrator for the target facility is required.' };
      }
      if (roles.includes('facility_administrator') && !operator.facilityIds?.includes(targetFacilityId || '')) {
        return { valid: false, error: 'FACILITY_SCOPE_FORBIDDEN', message: 'Operator is outside the target facility scope.' };
      }
    }
    return { valid: true };
  }

  private async recordAudit(
    client: import('pg').PoolClient,
    operator: AdministrativeOperator | null,
    action: DirectoryProvisioningOperation,
    targetType: DirectoryAuditRecord['targetType'],
    targetId: string,
    tenantId: string | undefined,
    previousState: Record<string, unknown> | null,
    newState: Record<string, unknown> | null,
    reason: string,
    details: Record<string, unknown> = {}
  ): Promise<string> {
    if (this.simulatedAuditFailure) throw new Error('AUDIT_PERSISTENCE_FAILED: Simulated audit write failure.');
    const logId = randomUUID();
    await client.query(
      `INSERT INTO jano_auth_audit_logs
         (audit_id, actor_user_id, target_user_id, action, reason, details)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
      [logId, operator?.userId || null, targetType === 'user' ? targetId : null, action, reason,
        JSON.stringify({ targetType, targetId, tenantId, previousState, newState, actorRoles: operator?.roles || [], ...details })]
    );
    return logId;
  }

  public async provisionTenant(operator: AdministrativeOperator, input: ProvisionTenantInput): Promise<ProvisioningResult<DirectoryTenant>> {
    const tenantId = input.tenantId?.trim();
    if (!isValidIdentifier(tenantId)) return { success: false, error: 'INVALID_TENANT_ID' };
    const check = this.verifyOperator(operator, 'global');
    if (!check.valid) return { success: false, error: check.error, message: check.message };
    const reason = input.reason?.trim() || 'Tenant provisioned by authorized administrator.';
    try {
      return await withDatabaseTransaction(async (client) => {
        const inserted = await client.query(
          `INSERT INTO jano_tenants (tenant_id, status, policy_metadata)
           VALUES ($1, 'active', $2::jsonb)
           ON CONFLICT (tenant_id) DO NOTHING
           RETURNING tenant_id, status, created_at, updated_at, policy_metadata`,
          [tenantId, JSON.stringify(input.policyMetadata || {})]
        );
        if (!inserted.rows[0]) throw new Error('TENANT_ALREADY_EXISTS');
        const tenant = mapTenantRow(inserted.rows[0]);
        const auditLogId = await this.recordAudit(client, operator, 'PROVISION_TENANT', 'tenant', tenantId, tenantId, null, { status: tenant.status }, reason);
        return { success: true, data: tenant, auditLogId };
      });
    } catch (error: any) {
      return { success: false, error: safeErrorCode(error, 'TENANT_PROVISIONING_FAILED'), message: error.message };
    }
  }

  public async provisionFacility(operator: AdministrativeOperator, input: ProvisionFacilityInput): Promise<ProvisioningResult<DirectoryFacility>> {
    const facilityId = input.facilityId?.trim();
    const tenantId = input.tenantId?.trim();
    if (!isValidIdentifier(facilityId) || !isValidIdentifier(tenantId)) return { success: false, error: 'INVALID_IDENTIFIER' };
    const check = this.verifyOperator(operator, 'tenant', tenantId);
    if (!check.valid) return { success: false, error: check.error, message: check.message };
    try {
      return await withDatabaseTransaction(async (client) => {
        const tenant = await client.query("SELECT status FROM jano_tenants WHERE tenant_id = $1 FOR SHARE", [tenantId]);
        if (!tenant.rows[0] || tenant.rows[0].status !== 'active') throw new Error('TENANT_NOT_ACTIVE');
        const inserted = await client.query(
          `INSERT INTO jano_facilities (facility_id, tenant_id, status, facility_metadata)
           VALUES ($1, $2, 'active', $3::jsonb)
           ON CONFLICT (facility_id) DO NOTHING
           RETURNING facility_id, tenant_id, status, created_at, updated_at, facility_metadata`,
          [facilityId, tenantId, JSON.stringify(input.facilityMetadata || {})]
        );
        if (!inserted.rows[0]) throw new Error('FACILITY_ALREADY_EXISTS');
        const facility = mapFacilityRow(inserted.rows[0]);
        const auditLogId = await this.recordAudit(client, operator, 'PROVISION_FACILITY', 'facility', facilityId, tenantId, null, { status: facility.status }, input.reason?.trim() || 'Facility provisioned.');
        return { success: true, data: facility, auditLogId };
      });
    } catch (error: any) {
      return { success: false, error: safeErrorCode(error, 'FACILITY_PROVISIONING_FAILED'), message: error.message };
    }
  }

  public async provisionUser(operator: AdministrativeOperator, input: ProvisionUserInput): Promise<ProvisioningResult<DirectoryUserAccount>> {
    const uid = input.uid?.trim();
    const email = String(input.email || input.metadata?.email || '').trim();
    const password = String(input.password || '');
    if (!isValidIdentifier(uid) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { success: false, error: 'INVALID_USER_INPUT', message: 'A valid user ID and email address are required.' };
    const check = this.verifyOperator(operator, 'global', undefined, undefined, uid);
    if (!check.valid) return { success: false, error: check.error, message: check.message };
    if (!password) return { success: false, error: 'INITIAL_PASSWORD_REQUIRED', message: 'A one-time initial password is required when creating a Jano user.' };
    const configuredPrimaryRole = input.metadata?.primaryRole;
    if (configuredPrimaryRole !== undefined && !VALID_PROVISIONING_ROLES.includes(configuredPrimaryRole as any)) {
      return { success: false, error: 'INVALID_PRIMARY_ROLE', message: 'metadata.primaryRole must be a recognized Jano role.' };
    }
    try {
      const passwordHash = await hashPassword(password);
      return await withDatabaseTransaction(async (client) => {
        const inserted = await client.query(
          `INSERT INTO jano_users (user_id, email, email_normalized, display_name, account_status, metadata)
           VALUES ($1, $2, $3, $4, 'active', $5::jsonb)
           ON CONFLICT (user_id) DO NOTHING
           RETURNING user_id, account_status, created_at, updated_at, revocation_version, metadata`,
          [uid, email, email.toLowerCase(), String(input.metadata?.displayName || input.metadata?.fullName || ''), JSON.stringify(input.metadata || {})]
        );
        if (!inserted.rows[0]) throw new Error('USER_ALREADY_EXISTS');
        await client.query(
          'INSERT INTO jano_user_credentials (user_id, password_hash) VALUES ($1, $2)',
          [uid, passwordHash]
        );
        const user = mapUserRow(inserted.rows[0]);
        const auditLogId = await this.recordAudit(client, operator, 'PROVISION_USER', 'user', uid, operator.tenantId, null, { accountStatus: user.accountStatus, email: email.toLowerCase() }, input.reason?.trim() || 'Jano user provisioned.');
        return { success: true, data: user, auditLogId };
      });
    } catch (error: any) {
      return { success: false, error: safeErrorCode(error, 'USER_PROVISIONING_FAILED'), message: error.message };
    }
  }

  public async createTenantMembership(operator: AdministrativeOperator, input: CreateTenantMembershipInput): Promise<ProvisioningResult<DirectoryTenantMembership>> {
    const uid = input.uid?.trim();
    const tenantId = input.tenantId?.trim();
    if (!uid || !tenantId) return { success: false, error: 'INVALID_IDENTIFIER' };
    const check = this.verifyOperator(operator, 'tenant', tenantId, undefined, uid);
    if (!check.valid) return { success: false, error: check.error, message: check.message };
    const roles = Array.from(new Set(input.roles || []));
    const capabilities = Array.from(new Set(input.capabilities || []));
    if (!roles.length || roles.some((v) => !VALID_PROVISIONING_ROLES.includes(v as any)) ||
        capabilities.some((v) => !VALID_PROVISIONING_CAPABILITIES.includes(v as any))) {
      return { success: false, error: 'INVALID_ROLE_OR_CAPABILITY' };
    }
    const globalAdmin = operator.roles.includes('system_administrator');
    if (!globalAdmin && (roles.includes('system_administrator') || capabilities.some((c) => GLOBALLY_PRIVILEGED_CAPABILITIES.includes(c as any)))) {
      return { success: false, error: 'PRIVILEGE_ELEVATION_FORBIDDEN' };
    }
    try {
      return await withDatabaseTransaction(async (client) => {
        const tenant = await client.query("SELECT status FROM jano_tenants WHERE tenant_id = $1 FOR SHARE", [tenantId]);
        const user = await client.query("SELECT account_status, metadata FROM jano_users WHERE user_id = $1 FOR SHARE", [uid]);
        if (tenant.rows[0]?.status !== 'active') throw new Error('TENANT_NOT_ACTIVE');
        if (user.rows[0]?.account_status !== 'active') throw new Error('USER_NOT_ACTIVE');
        const configuredPrimaryRole = user.rows[0]?.metadata?.primaryRole;
        if (roles.length > 1 && (!configuredPrimaryRole || !roles.includes(configuredPrimaryRole))) {
          throw new Error('PRIMARY_ROLE_METADATA_REQUIRED');
        }
        if (configuredPrimaryRole && !roles.includes(configuredPrimaryRole)) {
          throw new Error('PRIMARY_ROLE_NOT_IN_MEMBERSHIP');
        }
        const inserted = await client.query(
          `INSERT INTO jano_tenant_memberships (user_id, tenant_id, status, roles, capabilities)
           VALUES ($1, $2, 'active', $3::text[], $4::text[])
           ON CONFLICT (user_id, tenant_id) DO NOTHING
           RETURNING tenant_id, status, roles, capabilities, membership_version, created_at, updated_at`,
          [uid, tenantId, roles, capabilities]
        );
        if (!inserted.rows[0]) throw new Error('TENANT_MEMBERSHIP_ALREADY_EXISTS');
        const membership = mapTenantMembershipRow(inserted.rows[0]);
        const auditLogId = await this.recordAudit(client, operator, 'CREATE_TENANT_MEMBERSHIP', 'tenant_membership', uid, tenantId, null, { roles, capabilities }, input.reason?.trim() || 'Tenant membership created.');
        return { success: true, data: membership, auditLogId };
      });
    } catch (error: any) {
      return { success: false, error: safeErrorCode(error, 'TENANT_MEMBERSHIP_CREATE_FAILED'), message: error.message };
    }
  }

  public async createFacilityMembership(operator: AdministrativeOperator, input: CreateFacilityMembershipInput): Promise<ProvisioningResult<DirectoryFacilityMembership>> {
    const uid = input.uid?.trim();
    const tenantId = input.tenantId?.trim();
    const facilityId = input.facilityId?.trim();
    const check = this.verifyOperator(operator, 'facility', tenantId, facilityId, uid);
    if (!check.valid) return { success: false, error: check.error, message: check.message };
    const capabilities = Array.from(new Set(input.capabilities || []));
    if (capabilities.some((v) => !VALID_PROVISIONING_CAPABILITIES.includes(v as any))) return { success: false, error: 'INVALID_CAPABILITY' };
    try {
      return await withDatabaseTransaction(async (client) => {
        const tenantMem = await client.query("SELECT status FROM jano_tenant_memberships WHERE user_id=$1 AND tenant_id=$2 FOR SHARE", [uid, tenantId]);
        const facility = await client.query("SELECT status, tenant_id FROM jano_facilities WHERE facility_id=$1 FOR SHARE", [facilityId]);
        if (tenantMem.rows[0]?.status !== 'active') throw new Error('TENANT_MEMBERSHIP_NOT_ACTIVE');
        if (facility.rows[0]?.status !== 'active' || facility.rows[0]?.tenant_id !== tenantId) throw new Error('FACILITY_TENANT_MISMATCH');
        const inserted = await client.query(
          `INSERT INTO jano_facility_memberships (user_id, tenant_id, facility_id, status, capabilities)
           VALUES ($1, $2, $3, 'active', $4::text[])
           ON CONFLICT (user_id, tenant_id, facility_id) DO NOTHING
           RETURNING facility_id, tenant_id, status, capabilities, membership_version, created_at, updated_at`,
          [uid, tenantId, facilityId, capabilities]
        );
        if (!inserted.rows[0]) throw new Error('FACILITY_MEMBERSHIP_ALREADY_EXISTS');
        const membership = mapFacilityMembershipRow(inserted.rows[0]);
        const auditLogId = await this.recordAudit(client, operator, 'CREATE_FACILITY_MEMBERSHIP', 'facility_membership', uid, tenantId, null, { facilityId, capabilities }, input.reason?.trim() || 'Facility membership created.');
        return { success: true, data: membership, auditLogId };
      });
    } catch (error: any) {
      return { success: false, error: safeErrorCode(error, 'FACILITY_MEMBERSHIP_CREATE_FAILED'), message: error.message };
    }
  }

  public async updateMembership(operator: AdministrativeOperator, input: UpdateMembershipInput): Promise<ProvisioningResult> {
    const { type, uid, tenantId, facilityId } = input;
    const check = this.verifyOperator(operator, type === 'facility' ? 'facility' : 'tenant', tenantId, facilityId, uid);
    if (!check.valid) return { success: false, error: check.error, message: check.message };
    const globalAdmin = operator.roles.includes('system_administrator');
    const roles = input.roles ? Array.from(new Set(input.roles)) : undefined;
    const capabilities = input.capabilities ? Array.from(new Set(input.capabilities)) : undefined;
    if (roles?.some((v) => !VALID_PROVISIONING_ROLES.includes(v as any)) ||
        capabilities?.some((v) => !VALID_PROVISIONING_CAPABILITIES.includes(v as any))) return { success: false, error: 'INVALID_ROLE_OR_CAPABILITY' };
    if (!globalAdmin && (roles?.includes('system_administrator') || capabilities?.some((c) => GLOBALLY_PRIVILEGED_CAPABILITIES.includes(c as any)))) {
      return { success: false, error: 'PRIVILEGE_ELEVATION_FORBIDDEN' };
    }
    try {
      return await withDatabaseTransaction(async (client) => {
        const table = type === 'facility' ? 'jano_facility_memberships' : 'jano_tenant_memberships';
        const where = type === 'facility'
          ? [uid, tenantId, facilityId]
          : [uid, tenantId];
        const sqlWhere = type === 'facility'
          ? 'user_id=$1 AND tenant_id=$2 AND facility_id=$3'
          : 'user_id=$1 AND tenant_id=$2';
        const prior = await client.query(`SELECT * FROM ${table} WHERE ${sqlWhere} FOR UPDATE`, where);
        if (!prior.rows[0]) throw new Error('MEMBERSHIP_NOT_FOUND');
        const oldRow = prior.rows[0];
        const result = type === 'facility'
          ? await client.query(
              `UPDATE jano_facility_memberships SET
                 capabilities = COALESCE($4::text[], capabilities),
                 membership_version = membership_version + 1,
                 updated_at = NOW()
               WHERE user_id=$1 AND tenant_id=$2 AND facility_id=$3
               RETURNING *`,
              [uid, tenantId, facilityId, capabilities || null]
            )
          : await client.query(
              `UPDATE jano_tenant_memberships SET
                 roles = COALESCE($3::text[], roles),
                 capabilities = COALESCE($4::text[], capabilities),
                 membership_version = membership_version + 1,
                 updated_at = NOW()
               WHERE user_id=$1 AND tenant_id=$2
               RETURNING *`,
              [uid, tenantId, roles || null, capabilities || null]
            );
        const auditLogId = await this.recordAudit(client, operator, 'UPDATE_MEMBERSHIP', type === 'facility' ? 'facility_membership' : 'tenant_membership', uid, tenantId, oldRow, result.rows[0], input.reason?.trim() || 'Membership updated.');
        return { success: true, data: result.rows[0], auditLogId };
      });
    } catch (error: any) {
      return { success: false, error: safeErrorCode(error, 'MEMBERSHIP_UPDATE_FAILED'), message: error.message };
    }
  }

  public async setUserAccountStatus(operator: AdministrativeOperator, input: SetUserAccountStatusInput): Promise<ProvisioningResult> {
    const check = this.verifyOperator(operator, 'global', undefined, undefined, input.uid);
    if (!check.valid) return { success: false, error: check.error, message: check.message };
    if (!['active', 'suspended', 'revoked'].includes(input.newStatus)) return { success: false, error: 'INVALID_STATUS' };
    try {
      return await withDatabaseTransaction(async (client) => {
        const prior = await client.query('SELECT * FROM jano_users WHERE user_id=$1 FOR UPDATE', [input.uid]);
        if (!prior.rows[0]) throw new Error('USER_NOT_FOUND');
        const updated = await client.query(
          `UPDATE jano_users SET account_status=$2, revocation_version=revocation_version+1, updated_at=NOW()
           WHERE user_id=$1 RETURNING *`,
          [input.uid, input.newStatus]
        );
        await client.query('UPDATE jano_sessions SET revoked_at=NOW() WHERE user_id=$1 AND revoked_at IS NULL', [input.uid]);
        const auditLogId = await this.recordAudit(client, operator, 'SET_USER_STATUS', 'user', input.uid, undefined, prior.rows[0], updated.rows[0], input.reason);
        return { success: true, data: { uid: input.uid, accountStatus: input.newStatus }, auditLogId };
      });
    } catch (error: any) {
      return { success: false, error: safeErrorCode(error, 'USER_STATUS_UPDATE_FAILED'), message: error.message };
    }
  }

  public async setTenantMembershipStatus(operator: AdministrativeOperator, input: SetTenantMembershipStatusInput): Promise<ProvisioningResult> {
    const check = this.verifyOperator(operator, 'tenant', input.tenantId, undefined, input.uid);
    if (!check.valid) return { success: false, error: check.error, message: check.message };
    if (!['active', 'suspended', 'revoked'].includes(input.newStatus)) return { success: false, error: 'INVALID_STATUS' };
    try {
      return await withDatabaseTransaction(async (client) => {
        const prior = await client.query('SELECT * FROM jano_tenant_memberships WHERE user_id=$1 AND tenant_id=$2 FOR UPDATE', [input.uid, input.tenantId]);
        if (!prior.rows[0]) throw new Error('MEMBERSHIP_NOT_FOUND');
        const updated = await client.query(
          `UPDATE jano_tenant_memberships SET status=$3, membership_version=membership_version+1, updated_at=NOW()
           WHERE user_id=$1 AND tenant_id=$2 RETURNING *`,
          [input.uid, input.tenantId, input.newStatus]
        );
        if (input.newStatus !== 'active') {
          await client.query('UPDATE jano_sessions SET revoked_at=NOW() WHERE user_id=$1 AND revoked_at IS NULL', [input.uid]);
        }
        const auditLogId = await this.recordAudit(client, operator, 'SET_TENANT_MEMBERSHIP_STATUS', 'tenant_membership', input.uid, input.tenantId, prior.rows[0], updated.rows[0], input.reason);
        return { success: true, data: updated.rows[0], auditLogId };
      });
    } catch (error: any) {
      return { success: false, error: safeErrorCode(error, 'TENANT_MEMBERSHIP_STATUS_FAILED'), message: error.message };
    }
  }

  public async setFacilityMembershipStatus(operator: AdministrativeOperator, input: SetFacilityMembershipStatusInput): Promise<ProvisioningResult> {
    const check = this.verifyOperator(operator, 'facility', input.tenantId, input.facilityId, input.uid);
    if (!check.valid) return { success: false, error: check.error, message: check.message };
    if (!['active', 'suspended', 'revoked'].includes(input.newStatus)) return { success: false, error: 'INVALID_STATUS' };
    try {
      return await withDatabaseTransaction(async (client) => {
        const prior = await client.query('SELECT * FROM jano_facility_memberships WHERE user_id=$1 AND tenant_id=$2 AND facility_id=$3 FOR UPDATE', [input.uid, input.tenantId, input.facilityId]);
        if (!prior.rows[0]) throw new Error('MEMBERSHIP_NOT_FOUND');
        const updated = await client.query(
          `UPDATE jano_facility_memberships SET status=$4, membership_version=membership_version+1, updated_at=NOW()
           WHERE user_id=$1 AND tenant_id=$2 AND facility_id=$3 RETURNING *`,
          [input.uid, input.tenantId, input.facilityId, input.newStatus]
        );
        if (input.newStatus !== 'active') {
          await client.query('UPDATE jano_sessions SET revoked_at=NOW() WHERE user_id=$1 AND revoked_at IS NULL', [input.uid]);
        }
        const auditLogId = await this.recordAudit(client, operator, 'SET_FACILITY_MEMBERSHIP_STATUS', 'facility_membership', input.uid, input.tenantId, prior.rows[0], updated.rows[0], input.reason);
        return { success: true, data: updated.rows[0], auditLogId };
      });
    } catch (error: any) {
      return { success: false, error: safeErrorCode(error, 'FACILITY_MEMBERSHIP_STATUS_FAILED'), message: error.message };
    }
  }

  public async inspectDirectory(operator: AdministrativeOperator, query: InspectDirectoryQuery): Promise<ProvisioningResult<DirectoryInspectionResult>> {
    const globalAdmin = operator?.roles?.includes('system_administrator');
    const tenantAdmin = operator?.roles?.includes('tenant_administrator');
    const facilityAdmin = operator?.roles?.includes('facility_administrator') && !tenantAdmin && !globalAdmin;
    if (!operator?.userId || (!globalAdmin && !tenantAdmin && !facilityAdmin && !operator.capabilities?.includes('directory:read') && !operator.syncCapabilities?.includes('directory:read'))) {
      return { success: false, error: 'DIRECTORY_READ_FORBIDDEN' };
    }
    if (!globalAdmin && query.tenantId && operator.tenantId !== query.tenantId) {
      return { success: false, error: 'CROSS_TENANT_INSPECTION_FORBIDDEN' };
    }
    const tenantId = query.tenantId || operator.tenantId;
    if (!globalAdmin && !tenantId) return { success: false, error: 'TENANT_SCOPE_REQUIRED' };

    if (facilityAdmin) {
      const permitted = operator.facilityIds || [];
      if (!query.facilityId || !permitted.includes(query.facilityId)) {
        return { success: false, error: 'FACILITY_SCOPE_REQUIRED', message: 'Facility administrators must specify a facility within their active facility memberships.' };
      }
      if (query.includeAuditLogs) {
        return { success: false, error: 'FACILITY_AUDIT_SCOPE_UNAVAILABLE', message: 'Facility-scoped audit export is not enabled until facility-tagged audit records are available.' };
      }
    }

    try {
      const pool = getDatabasePool();
      const result: DirectoryInspectionResult = {};
      if (!facilityAdmin) {
        const tenantQuery = tenantId
          ? await pool.query('SELECT * FROM jano_tenants WHERE tenant_id=$1', [tenantId])
          : await pool.query('SELECT * FROM jano_tenants ORDER BY tenant_id');
        if (tenantId) result.tenant = tenantQuery.rows[0] ? mapTenantRow(tenantQuery.rows[0]) : null;
        else result.tenants = tenantQuery.rows.map(mapTenantRow);
      }

      if (facilityAdmin) {
        const facility = await pool.query(
          "SELECT * FROM jano_facilities WHERE facility_id=$1 AND tenant_id=$2 AND status='active'",
          [query.facilityId, tenantId]
        );
        result.facility = facility.rows[0] ? mapFacilityRow(facility.rows[0]) : null;
        if (!result.facility) return { success: false, error: 'FACILITY_NOT_FOUND' };
      } else if (query.facilityId) {
        const facility = await pool.query('SELECT * FROM jano_facilities WHERE facility_id=$1', [query.facilityId]);
        if (facility.rows[0] && tenantId && facility.rows[0].tenant_id !== tenantId) return { success: false, error: 'CROSS_TENANT_INSPECTION_FORBIDDEN' };
        result.facility = facility.rows[0] ? mapFacilityRow(facility.rows[0]) : null;
      } else {
        const facilities = tenantId
          ? await pool.query('SELECT * FROM jano_facilities WHERE tenant_id=$1 ORDER BY facility_id', [tenantId])
          : await pool.query('SELECT * FROM jano_facilities ORDER BY facility_id');
        result.facilities = facilities.rows.map(mapFacilityRow);
      }

      if (query.uid) {
        if (facilityAdmin) {
          const membership = await pool.query(
            "SELECT 1 FROM jano_facility_memberships WHERE user_id=$1 AND tenant_id=$2 AND facility_id=$3 AND status='active'",
            [query.uid, tenantId, query.facilityId]
          );
          if (!membership.rows[0] && query.uid !== operator.userId) {
            return { success: false, error: 'FACILITY_USER_SCOPE_FORBIDDEN' };
          }
        }
        const user = await pool.query('SELECT * FROM jano_users WHERE user_id=$1', [query.uid]);
        result.user = user.rows[0] ? mapUserRow(user.rows[0]) : null;
        if (facilityAdmin) {
          const facilityMemberships = await pool.query(
            'SELECT * FROM jano_facility_memberships WHERE user_id=$1 AND tenant_id=$2 AND facility_id=$3',
            [query.uid, tenantId, query.facilityId]
          );
          result.facilityMemberships = facilityMemberships.rows.map(mapFacilityMembershipRow);
        } else {
          const tenantMemberships = tenantId
            ? await pool.query('SELECT * FROM jano_tenant_memberships WHERE user_id=$1 AND tenant_id=$2', [query.uid, tenantId])
            : await pool.query('SELECT * FROM jano_tenant_memberships WHERE user_id=$1', [query.uid]);
          result.tenantMemberships = tenantMemberships.rows.map(mapTenantMembershipRow);
          const facilityMemberships = tenantId
            ? await pool.query('SELECT * FROM jano_facility_memberships WHERE user_id=$1 AND tenant_id=$2', [query.uid, tenantId])
            : await pool.query('SELECT * FROM jano_facility_memberships WHERE user_id=$1', [query.uid]);
          result.facilityMemberships = facilityMemberships.rows.map(mapFacilityMembershipRow);
        }
      }

      if (query.includeAuditLogs) {
        const audit = tenantId
          ? await pool.query("SELECT * FROM jano_auth_audit_logs WHERE details->>'tenantId'=$1 ORDER BY created_at DESC LIMIT $2", [tenantId, Math.min(query.auditLogLimit || 50, 200)])
          : await pool.query('SELECT * FROM jano_auth_audit_logs ORDER BY created_at DESC LIMIT $1', [Math.min(query.auditLogLimit || 50, 200)]);
        result.auditLogs = audit.rows.map((row) => ({
          logId: row.audit_id,
          actorUid: row.actor_user_id || '',
          actorRoles: row.details?.actorRoles || [],
          operation: row.action,
          targetType: row.details?.targetType,
          targetId: row.details?.targetId,
          targetTenantId: row.details?.tenantId,
          previousState: row.details?.previousState ?? null,
          newState: row.details?.newState ?? null,
          reason: row.reason,
          timestamp: new Date(row.created_at).toISOString(),
          status: 'SUCCESS' as const,
          details: row.details || {},
        }));
      }

      if (facilityAdmin) {
        const count = await pool.query(
          "SELECT COUNT(DISTINCT user_id)::int AS count FROM jano_facility_memberships WHERE tenant_id=$1 AND facility_id=$2",
          [tenantId, query.facilityId]
        );
        result.summary = { totalTenants: 0, totalFacilities: 1, totalUsers: count.rows[0].count };
      } else {
        const counts = await Promise.all([
          pool.query('SELECT COUNT(*)::int AS count FROM jano_tenants'),
          pool.query('SELECT COUNT(*)::int AS count FROM jano_facilities WHERE tenant_id = COALESCE($1, tenant_id)', [tenantId || null]),
          pool.query('SELECT COUNT(*)::int AS count FROM jano_users u WHERE $1::text IS NULL OR EXISTS (SELECT 1 FROM jano_tenant_memberships m WHERE m.user_id=u.user_id AND m.tenant_id=$1)', [tenantId || null]),
        ]);
        result.summary = { totalTenants: globalAdmin ? counts[0].rows[0].count : (tenantId ? 1 : 0), totalFacilities: counts[1].rows[0].count, totalUsers: counts[2].rows[0].count };
      }
      return { success: true, data: result };
    } catch (error: any) {
      return { success: false, error: 'DIRECTORY_INSPECTION_FAILED', message: error.message };
    }
  }

  public async bootstrapFirstAdministrator(params: BootstrapFirstAdminParams & {
    adminPassword?: string;
    firstFacilityId?: string;
    firstFacilityMetadata?: Record<string, unknown>;
  }): Promise<ProvisioningResult<BootstrapResult>> {
    const deploymentId = this.projectIdResolver?.() || process.env.JANO_DEPLOYMENT_ID || '';
    if (!params.expectedProjectId || !deploymentId || params.expectedProjectId !== deploymentId) {
      return { success: false, error: 'DEPLOYMENT_IDENTITY_MISMATCH', message: 'Bootstrap requires an explicit expected deployment ID matching JANO_DEPLOYMENT_ID.' };
    }
    if (!isValidIdentifier(params.tenantId) || !isValidIdentifier(params.adminUid) || !isValidIdentifier(String(params.firstFacilityId || ''))) {
      return { success: false, error: 'INVALID_BOOTSTRAP_IDENTIFIER' };
    }
    if (!params.adminEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(params.adminEmail) || !params.adminPassword) {
      return { success: false, error: 'ADMIN_CREDENTIALS_REQUIRED', message: 'Admin email and initial password are required.' };
    }
    if (!params.initiatingOperator?.operatorId?.trim()) return { success: false, error: 'EXECUTION_PRINCIPAL_REQUIRED' };

    try {
      const passwordHash = await hashPassword(params.adminPassword);
      return await withDatabaseTransaction(async (client) => {
        await client.query("SELECT pg_advisory_xact_lock(hashtext('jano-first-admin-bootstrap'))");
        const marker = await client.query("SELECT state_value FROM jano_system_state WHERE state_key='bootstrap_marker' FOR UPDATE");
        if (marker.rows[0]) throw new Error('BOOTSTRAP_ALREADY_COMPLETED');
        // A PostgreSQL PoolClient must execute one query at a time; keep the
        // emptiness check sequential inside the advisory-locked transaction.
        const tenantCount = await client.query('SELECT COUNT(*)::int AS count FROM jano_tenants');
        const userCount = await client.query('SELECT COUNT(*)::int AS count FROM jano_users');
        const facilityCount = await client.query('SELECT COUNT(*)::int AS count FROM jano_facilities');
        if (
          tenantCount.rows[0].count > 0 ||
          userCount.rows[0].count > 0 ||
          facilityCount.rows[0].count > 0
        ) throw new Error('BOOTSTRAP_REFUSED_DIRECTORY_NOT_EMPTY');

        const tenantRow = await client.query(
          "INSERT INTO jano_tenants (tenant_id, status, policy_metadata) VALUES ($1, 'active', '{}'::jsonb) RETURNING *",
          [params.tenantId]
        );
        const facilityMetadata = params.firstFacilityMetadata || {};
        const facilityRow = await client.query(
          "INSERT INTO jano_facilities (facility_id, tenant_id, status, facility_metadata) VALUES ($1, $2, 'active', $3::jsonb) RETURNING *",
          [params.firstFacilityId, params.tenantId, JSON.stringify(facilityMetadata)]
        );
        const adminRow = await client.query(
          `INSERT INTO jano_users (user_id, email, email_normalized, display_name, account_status, metadata)
           VALUES ($1, $2, $3, $4, 'active', $5::jsonb) RETURNING *`,
          [params.adminUid, params.adminEmail, params.adminEmail.toLowerCase(), String(facilityMetadata.adminDisplayName || params.adminEmail), JSON.stringify({ displayName: String(facilityMetadata.adminDisplayName || params.adminEmail), primaryRole: 'system_administrator' })]
        );
        await client.query('INSERT INTO jano_user_credentials (user_id, password_hash) VALUES ($1, $2)', [params.adminUid, passwordHash]);
        const tenantMembershipRow = await client.query(
          `INSERT INTO jano_tenant_memberships (user_id, tenant_id, status, roles, capabilities)
           VALUES ($1, $2, 'active', $3::text[], $4::text[]) RETURNING *`,
          [params.adminUid, params.tenantId, ['system_administrator'], ['directory:provision', 'directory:read', 'sync:manage', 'sync:cross_facility']]
        );
        const facilityMembershipRow = await client.query(
          `INSERT INTO jano_facility_memberships (user_id, tenant_id, facility_id, status, capabilities)
           VALUES ($1, $2, $3, 'active', $4::text[]) RETURNING *`,
          [params.adminUid, params.tenantId, params.firstFacilityId, ['sync:facility']]
        );
        const bootstrappedAt = new Date().toISOString();
        await client.query(
          "INSERT INTO jano_system_state (state_key, state_value) VALUES ('bootstrap_marker', $1::jsonb)",
          [JSON.stringify({ bootstrappedAt, deploymentId, tenantId: params.tenantId, adminUid: params.adminUid })]
        );
        const auditLogId = await this.recordAudit(client, {
          userId: params.initiatingOperator.operatorId,
          roles: ['bootstrap_operator'],
          isBootstrapOperator: true,
        }, 'BOOTSTRAP_FIRST_ADMIN', 'bootstrap', params.adminUid, params.tenantId, null, { adminUid: params.adminUid, facilityId: params.firstFacilityId }, params.reason?.trim() || 'First administrator bootstrap.', {
          deploymentId,
          executionPrincipal: params.initiatingOperator.executionPrincipal || null,
          credentialSource: params.initiatingOperator.executionCredentialSource || 'interactive',
        });
        return {
          success: true,
          auditLogId,
          data: {
            bootstrappedAt,
            projectId: deploymentId,
            tenant: mapTenantRow(tenantRow.rows[0]),
            adminUser: mapUserRow(adminRow.rows[0]),
            adminTenantMembership: mapTenantMembershipRow(tenantMembershipRow.rows[0]),
            auditLogId,
          },
        };
      });
    } catch (error: any) {
      return { success: false, error: safeErrorCode(error, 'BOOTSTRAP_FAILED'), message: error.message };
    }
  }
}

function mapTenantRow(row: any): DirectoryTenant {
  return { tenantId: row.tenant_id, status: row.status, createdAt: new Date(row.created_at).toISOString(), updatedAt: new Date(row.updated_at).toISOString(), policyMetadata: row.policy_metadata || {} };
}
function mapFacilityRow(row: any): DirectoryFacility {
  return { facilityId: row.facility_id, tenantId: row.tenant_id, status: row.status, createdAt: new Date(row.created_at).toISOString(), updatedAt: new Date(row.updated_at).toISOString(), facilityMetadata: row.facility_metadata || {} };
}
function mapUserRow(row: any): DirectoryUserAccount {
  return { uid: row.user_id, accountStatus: row.account_status, createdAt: new Date(row.created_at).toISOString(), updatedAt: new Date(row.updated_at).toISOString(), revocationVersion: Number(row.revocation_version || 0), metadata: row.metadata || {} };
}
function mapTenantMembershipRow(row: any): DirectoryTenantMembership {
  return { tenantId: row.tenant_id, status: row.status, roles: row.roles || [], capabilities: row.capabilities || [], membershipVersion: Number(row.membership_version || 1), createdAt: new Date(row.created_at).toISOString(), updatedAt: new Date(row.updated_at).toISOString() };
}
function mapFacilityMembershipRow(row: any): DirectoryFacilityMembership {
  return { facilityId: row.facility_id, tenantId: row.tenant_id, status: row.status, capabilities: row.capabilities || [], membershipVersion: Number(row.membership_version || 1), createdAt: new Date(row.created_at).toISOString(), updatedAt: new Date(row.updated_at).toISOString() };
}
function safeErrorCode(error: any, fallback: string): string {
  const message = String(error?.message || '');
  return /^[A-Z_]+$/.test(message) ? message : fallback;
}

export function getDirectoryProvisioningService(): DirectoryProvisioningService {
  return testService || new DirectoryProvisioningService();
}

let testService: DirectoryProvisioningService | null = null;
export function setDirectoryProvisioningServiceForTesting(service: DirectoryProvisioningService | null): void {
  testService = service;
}
