/**
 * Jano Health - PostgreSQL Tenant, Facility & User Authorization Directory.
 * All access decisions are server-side and fail closed when records are absent.
 */
import { getDatabasePool, type PoolClient } from './database';

export interface DirectoryTenant {
  tenantId: string;
  status: 'active' | 'suspended';
  createdAt: string;
  updatedAt: string;
  policyMetadata?: Record<string, unknown>;
}
export interface DirectoryFacility {
  facilityId: string;
  tenantId: string;
  status: 'active' | 'decommissioned';
  createdAt: string;
  updatedAt: string;
  facilityMetadata?: Record<string, unknown>;
}
export interface DirectoryUserAccount {
  uid: string;
  accountStatus: 'active' | 'suspended' | 'revoked';
  createdAt: string;
  updatedAt: string;
  revocationVersion: number;
  metadata?: Record<string, unknown>;
}
export interface DirectoryTenantMembership {
  tenantId: string;
  status: 'active' | 'suspended' | 'revoked';
  roles: string[];
  capabilities: string[];
  membershipVersion: number;
  createdAt: string;
  updatedAt: string;
}
export interface DirectoryFacilityMembership {
  facilityId: string;
  tenantId: string;
  status: 'active' | 'suspended' | 'revoked';
  capabilities: string[];
  membershipVersion: number;
  createdAt: string;
  updatedAt: string;
}
export type DirectoryDenialCode =
  | 'UNAUTHORIZED_PRINCIPAL' | 'ACCOUNT_NOT_FOUND' | 'ACCOUNT_SUSPENDED' | 'ACCOUNT_REVOKED'
  | 'TENANT_IDENTITY_MISSING' | 'TENANT_NOT_FOUND' | 'TENANT_SUSPENDED'
  | 'TENANT_MEMBERSHIP_MISSING' | 'TENANT_MEMBERSHIP_INACTIVE'
  | 'TENANT_MEMBERSHIP_SUSPENDED' | 'TENANT_MEMBERSHIP_REVOKED'
  | 'FACILITY_NOT_FOUND' | 'FACILITY_DECOMMISSIONED' | 'FACILITY_TENANT_MISMATCH'
  | 'FACILITY_MEMBERSHIP_MISSING' | 'FACILITY_MEMBERSHIP_INACTIVE'
  | 'FACILITY_MEMBERSHIP_SUSPENDED' | 'FACILITY_MEMBERSHIP_REVOKED'
  | 'FACILITY_UNAUTHORIZED' | 'CAPABILITY_DENIED' | 'CROSS_FACILITY_ACCESS_DENIED'
  | 'DIRECTORY_UNAVAILABLE';

export interface TenantContextResult {
  authorized: boolean;
  tenantId?: string;
  account?: DirectoryUserAccount;
  tenantMembership?: DirectoryTenantMembership;
  code?: DirectoryDenialCode;
  message?: string;
}
export interface FacilityAccessResult {
  authorized: boolean;
  facility?: DirectoryFacility;
  facilityMembership?: DirectoryFacilityMembership;
  code?: DirectoryDenialCode;
  message?: string;
}
export interface TransactionalBatchAuthResult {
  authorized: boolean;
  code?: DirectoryDenialCode;
  reason?: string;
  account?: DirectoryUserAccount;
  tenant?: DirectoryTenant;
  tenantMembership?: DirectoryTenantMembership;
  facilityMemberships?: Map<string, DirectoryFacilityMembership>;
}

type DbRow = Record<string, any>;

function mapAccount(row: DbRow): DirectoryUserAccount {
  return {
    uid: row.user_id,
    accountStatus: row.account_status,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
    revocationVersion: Number(row.revocation_version || 0),
    metadata: row.metadata || {},
  };
}
function mapTenant(row: DbRow): DirectoryTenant {
  return {
    tenantId: row.tenant_id,
    status: row.status,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
    policyMetadata: row.policy_metadata || {},
  };
}
function mapFacility(row: DbRow): DirectoryFacility {
  return {
    facilityId: row.facility_id,
    tenantId: row.tenant_id,
    status: row.status,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
    facilityMetadata: row.facility_metadata || {},
  };
}
function mapTenantMembership(row: DbRow): DirectoryTenantMembership {
  return {
    tenantId: row.tenant_id,
    status: row.status,
    roles: Array.isArray(row.roles) ? row.roles : [],
    capabilities: Array.isArray(row.capabilities) ? row.capabilities : [],
    membershipVersion: Number(row.membership_version || 1),
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}
function mapFacilityMembership(row: DbRow): DirectoryFacilityMembership {
  return {
    facilityId: row.facility_id,
    tenantId: row.tenant_id,
    status: row.status,
    capabilities: Array.isArray(row.capabilities) ? row.capabilities : [],
    membershipVersion: Number(row.membership_version || 1),
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

export class AuthorizationDirectory {
  public async getAccount(uid: string): Promise<DirectoryUserAccount | null> {
    if (!uid?.trim()) return null;
    const r = await getDatabasePool().query(
      'SELECT user_id, account_status, created_at, updated_at, revocation_version, metadata FROM jano_users WHERE user_id = $1',
      [uid.trim()]
    );
    return r.rows[0] ? mapAccount(r.rows[0]) : null;
  }

  public async getTenant(tenantId: string): Promise<DirectoryTenant | null> {
    if (!tenantId?.trim()) return null;
    const r = await getDatabasePool().query(
      'SELECT tenant_id, status, created_at, updated_at, policy_metadata FROM jano_tenants WHERE tenant_id = $1',
      [tenantId.trim()]
    );
    return r.rows[0] ? mapTenant(r.rows[0]) : null;
  }

  public async getFacility(facilityId: string): Promise<DirectoryFacility | null> {
    if (!facilityId?.trim()) return null;
    const r = await getDatabasePool().query(
      'SELECT facility_id, tenant_id, status, created_at, updated_at, facility_metadata FROM jano_facilities WHERE facility_id = $1',
      [facilityId.trim()]
    );
    return r.rows[0] ? mapFacility(r.rows[0]) : null;
  }

  public async getTenantMembership(uid: string, tenantId: string): Promise<DirectoryTenantMembership | null> {
    if (!uid || !tenantId) return null;
    const r = await getDatabasePool().query(
      'SELECT tenant_id, status, roles, capabilities, membership_version, created_at, updated_at FROM jano_tenant_memberships WHERE user_id = $1 AND tenant_id = $2',
      [uid.trim(), tenantId.trim()]
    );
    return r.rows[0] ? mapTenantMembership(r.rows[0]) : null;
  }

  public async getFacilityMembership(uid: string, tenantId: string, facilityId: string): Promise<DirectoryFacilityMembership | null> {
    if (!uid || !tenantId || !facilityId) return null;
    const r = await getDatabasePool().query(
      'SELECT facility_id, tenant_id, status, capabilities, membership_version, created_at, updated_at FROM jano_facility_memberships WHERE user_id = $1 AND tenant_id = $2 AND facility_id = $3',
      [uid.trim(), tenantId.trim(), facilityId.trim()]
    );
    return r.rows[0] ? mapFacilityMembership(r.rows[0]) : null;
  }

  public async getUserTenantMemberships(uid: string): Promise<DirectoryTenantMembership[]> {
    if (!uid?.trim()) return [];
    const r = await getDatabasePool().query(
      'SELECT tenant_id, status, roles, capabilities, membership_version, created_at, updated_at FROM jano_tenant_memberships WHERE user_id = $1 ORDER BY tenant_id',
      [uid.trim()]
    );
    return r.rows.map(mapTenantMembership);
  }

  public async getUserFacilityMemberships(uid: string, tenantId: string): Promise<DirectoryFacilityMembership[]> {
    if (!uid || !tenantId) return [];
    const r = await getDatabasePool().query(
      'SELECT facility_id, tenant_id, status, capabilities, membership_version, created_at, updated_at FROM jano_facility_memberships WHERE user_id = $1 AND tenant_id = $2 ORDER BY facility_id',
      [uid.trim(), tenantId.trim()]
    );
    return r.rows.map(mapFacilityMembership);
  }

  public async resolveActiveTenantContext(uid: string, explicitTenantId?: string): Promise<TenantContextResult> {
    if (!uid?.trim()) return { authorized: false, code: 'UNAUTHORIZED_PRINCIPAL', message: 'Missing authenticated user identifier.' };
    const account = await this.getAccount(uid);
    if (!account) return { authorized: false, code: 'UNAUTHORIZED_PRINCIPAL', message: 'User is not registered in the Jano directory.' };
    if (account.accountStatus !== 'active') {
      return {
        authorized: false, account,
        code: account.accountStatus === 'suspended' ? 'ACCOUNT_SUSPENDED' : account.accountStatus === 'revoked' ? 'ACCOUNT_REVOKED' : 'UNAUTHORIZED_PRINCIPAL',
        message: 'The Jano user account is not active.',
      };
    }

    if (explicitTenantId?.trim()) {
      const tenantId = explicitTenantId.trim();
      const tenant = await this.getTenant(tenantId);
      if (!tenant) return { authorized: false, account, code: 'TENANT_NOT_FOUND', message: 'Tenant was not found.' };
      if (tenant.status !== 'active') return { authorized: false, account, code: 'TENANT_SUSPENDED', message: 'Tenant is not active.' };
      const membership = await this.getTenantMembership(uid, tenantId);
      if (!membership) return { authorized: false, account, code: 'TENANT_MEMBERSHIP_MISSING', message: 'User has no membership in this tenant.' };
      if (membership.status !== 'active') {
        const code = membership.status === 'suspended' ? 'TENANT_MEMBERSHIP_SUSPENDED' : membership.status === 'revoked' ? 'TENANT_MEMBERSHIP_REVOKED' : 'TENANT_MEMBERSHIP_INACTIVE';
        return { authorized: false, account, code, message: 'Tenant membership is not active.' };
      }
      return { authorized: true, tenantId, account, tenantMembership: membership };
    }

    const active = (await this.getUserTenantMemberships(uid)).filter((m) => m.status === 'active');
    if (active.length === 0) return { authorized: false, account, code: 'TENANT_MEMBERSHIP_MISSING', message: 'User has no active tenant membership.' };
    if (active.length > 1) return { authorized: false, account, code: 'TENANT_IDENTITY_MISSING', message: 'Select an explicit tenant before access can be granted.' };
    const membership = active[0]!;
    const tenant = await this.getTenant(membership.tenantId);
    if (!tenant || tenant.status !== 'active') return { authorized: false, account, code: 'TENANT_SUSPENDED', message: 'Tenant is not active.' };
    return { authorized: true, tenantId: tenant.tenantId, account, tenantMembership: membership };
  }

  public async validateFacilityAccess(uid: string, tenantId: string, facilityId: string): Promise<FacilityAccessResult> {
    if (!uid || !tenantId || !facilityId) return { authorized: false, code: 'FACILITY_UNAUTHORIZED', message: 'User, tenant and facility are required.' };
    const facility = await this.getFacility(facilityId);
    if (!facility) return { authorized: false, code: 'FACILITY_NOT_FOUND', message: 'Facility was not found in the Jano directory.' };
    if (facility.status !== 'active') return { authorized: false, facility, code: facility.status === 'decommissioned' ? 'FACILITY_DECOMMISSIONED' : 'FACILITY_UNAUTHORIZED', message: 'Facility is not active.' };
    if (facility.tenantId !== tenantId) return { authorized: false, facility, code: 'FACILITY_TENANT_MISMATCH', message: 'Facility belongs to a different tenant.' };

    const tenantMembership = await this.getTenantMembership(uid, tenantId);
    if (!tenantMembership || tenantMembership.status !== 'active') {
      return { authorized: false, facility, code: 'TENANT_MEMBERSHIP_INACTIVE', message: 'Active tenant membership is required.' };
    }

    const facilityMembership = await this.getFacilityMembership(uid, tenantId, facilityId);
    if (facilityMembership && facilityMembership.status !== 'active') {
      const code = facilityMembership.status === 'suspended' ? 'FACILITY_MEMBERSHIP_SUSPENDED' : facilityMembership.status === 'revoked' ? 'FACILITY_MEMBERSHIP_REVOKED' : 'FACILITY_MEMBERSHIP_INACTIVE';
      return { authorized: false, facility, facilityMembership, code, message: 'An explicitly suspended or revoked facility membership blocks access, including through cross-facility capability.' };
    }
    if (facilityMembership?.status === 'active') return { authorized: true, facility, facilityMembership };
    if (tenantMembership.capabilities.includes('sync:cross_facility')) return { authorized: true, facility };
    return { authorized: false, facility, code: 'FACILITY_MEMBERSHIP_MISSING', message: 'Facility membership is required.' };
  }

  public async hasCrossFacilityCapability(uid: string, tenantId: string): Promise<boolean> {
    const membership = await this.getTenantMembership(uid, tenantId);
    return Boolean(membership?.status === 'active' && membership.capabilities.includes('sync:cross_facility'));
  }

  public async getActiveFacilitiesForTenant(tenantId: string): Promise<DirectoryFacility[]> {
    if (!tenantId) return [];
    const r = await getDatabasePool().query(
      `SELECT facility_id, tenant_id, status, created_at, updated_at, facility_metadata
         FROM jano_facilities WHERE tenant_id = $1 AND status = 'active' ORDER BY facility_id`,
      [tenantId]
    );
    return r.rows.map(mapFacility);
  }

  public async resolvePermittedFacilityIds(uid: string, tenantId: string): Promise<string[]> {
    if (await this.hasCrossFacilityCapability(uid, tenantId)) return ['*'];
    return (await this.getUserFacilityMemberships(uid, tenantId))
      .filter((m) => m.status === 'active')
      .map((m) => m.facilityId);
  }

  /** Must run inside the caller's PostgreSQL transaction before ledger mutations. */
  public async readAndValidateBatchAuthorization(
    txn: PoolClient,
    uid: string,
    tenantId: string,
    facilityIds: string[]
  ): Promise<TransactionalBatchAuthResult> {
    const accountResult = await txn.query(
      'SELECT user_id, account_status, created_at, updated_at, revocation_version, metadata FROM jano_users WHERE user_id = $1 FOR SHARE',
      [uid]
    );
    if (!accountResult.rows[0]) return { authorized: false, code: 'UNAUTHORIZED_PRINCIPAL', reason: 'User account does not exist.' };
    const account = mapAccount(accountResult.rows[0]);
    if (account.accountStatus !== 'active') return { authorized: false, code: account.accountStatus === 'suspended' ? 'ACCOUNT_SUSPENDED' : 'ACCOUNT_REVOKED', reason: 'User account is not active.' };

    const tenantResult = await txn.query(
      'SELECT tenant_id, status, created_at, updated_at, policy_metadata FROM jano_tenants WHERE tenant_id = $1 FOR SHARE',
      [tenantId]
    );
    if (!tenantResult.rows[0]) return { authorized: false, account, code: 'TENANT_NOT_FOUND', reason: 'Tenant was not found.' };
    const tenant = mapTenant(tenantResult.rows[0]);
    if (tenant.status !== 'active') return { authorized: false, account, tenant, code: 'TENANT_SUSPENDED', reason: 'Tenant is not active.' };

    const tenantMembershipResult = await txn.query(
      'SELECT tenant_id, status, roles, capabilities, membership_version, created_at, updated_at FROM jano_tenant_memberships WHERE user_id = $1 AND tenant_id = $2 FOR SHARE',
      [uid, tenantId]
    );
    if (!tenantMembershipResult.rows[0]) return { authorized: false, account, tenant, code: 'TENANT_MEMBERSHIP_MISSING', reason: 'Active tenant membership is required.' };
    const tenantMembership = mapTenantMembership(tenantMembershipResult.rows[0]);
    if (tenantMembership.status !== 'active') return { authorized: false, account, tenant, tenantMembership, code: 'TENANT_MEMBERSHIP_INACTIVE', reason: 'Tenant membership is not active.' };

    const facilityMemberships = new Map<string, DirectoryFacilityMembership>();
    const crossFacility = tenantMembership.capabilities.includes('sync:cross_facility');
    for (const facilityId of Array.from(new Set(facilityIds))) {
      const facilityResult = await txn.query(
        'SELECT facility_id, tenant_id, status, created_at, updated_at, facility_metadata FROM jano_facilities WHERE facility_id = $1 FOR SHARE',
        [facilityId]
      );
      if (!facilityResult.rows[0]) return { authorized: false, account, tenant, tenantMembership, code: 'FACILITY_NOT_FOUND', reason: `Facility '${facilityId}' is not registered.` };
      const facility = mapFacility(facilityResult.rows[0]);
      if (facility.status !== 'active' || facility.tenantId !== tenantId) {
        return { authorized: false, account, tenant, tenantMembership, code: 'FACILITY_UNAUTHORIZED', reason: `Facility '${facilityId}' is inactive or belongs to another tenant.` };
      }
      const membershipResult = await txn.query(
        'SELECT facility_id, tenant_id, status, capabilities, membership_version, created_at, updated_at FROM jano_facility_memberships WHERE user_id = $1 AND tenant_id = $2 AND facility_id = $3 FOR SHARE',
        [uid, tenantId, facilityId]
      );
      if (membershipResult.rows[0]) {
        const membership = mapFacilityMembership(membershipResult.rows[0]);
        if (membership.status !== 'active') {
          return { authorized: false, account, tenant, tenantMembership, code: membership.status === 'suspended' ? 'FACILITY_MEMBERSHIP_SUSPENDED' : membership.status === 'revoked' ? 'FACILITY_MEMBERSHIP_REVOKED' : 'FACILITY_MEMBERSHIP_INACTIVE', reason: `Facility membership for '${facilityId}' is not active.` };
        }
        facilityMemberships.set(facilityId, membership);
      } else if (!crossFacility) {
        return { authorized: false, account, tenant, tenantMembership, code: 'FACILITY_MEMBERSHIP_MISSING', reason: `Facility membership for '${facilityId}' is missing.` };
      }
    }
    return { authorized: true, account, tenant, tenantMembership, facilityMemberships };
  }
}

let singleton: AuthorizationDirectory | null = null;
export function getAuthorizationDirectory(): AuthorizationDirectory {
  if (!singleton) singleton = new AuthorizationDirectory();
  return singleton;
}
export function setAuthorizationDirectoryForTesting(value: AuthorizationDirectory | null): void {
  singleton = value;
}
