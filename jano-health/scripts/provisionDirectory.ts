#!/usr/bin/env bun
/**
 * Jano Health PostgreSQL directory administration CLI.
 * Secrets are read interactively or from stdin; never pass passwords as CLI arguments.
 */
import readline from 'node:readline';
import { getDatabasePool } from '../server/database';
import { verifyPassword } from '../server/passwordSecurity';
import { getAuthorizationDirectory } from '../server/authorizationDirectory';
import { resolvePrimaryAuthorizedRole } from '../server/authMiddleware';
import {
  DirectoryProvisioningService,
  type AdministrativeOperator,
} from '../server/directoryProvisioning';

export function parseArguments(argv: string[]): { command: string; options: Record<string, string> } {
  const [command = 'help', ...args] = argv;
  const options: Record<string, string> = {};
  for (const arg of args) {
    if (!arg.startsWith('--')) continue;
    const separator = arg.indexOf('=');
    if (separator > 2) options[arg.slice(2, separator)] = arg.slice(separator + 1);
    else options[arg.slice(2)] = 'true';
  }
  return { command, options };
}

async function readHidden(prompt: string): Promise<string> {
  if (!process.stdin.isTTY) {
    const chunks: Buffer[] = [];
    for await (const chunk of process.stdin) chunks.push(Buffer.from(chunk));
    return Buffer.concat(chunks).toString('utf8').trim();
  }

  const input = process.stdin;
  const output = process.stdout;
  output.write(prompt);
  const wasRaw = Boolean(input.isRaw);
  input.setRawMode(true);
  input.resume();

  return await new Promise<string>((resolve, reject) => {
    let value = '';
    const finish = (error?: Error) => {
      input.removeListener('data', onData);
      input.setRawMode(wasRaw);
      output.write('\n');
      if (error) reject(error);
      else resolve(value);
    };
    const onData = (buffer: Buffer) => {
      for (const char of buffer.toString('utf8')) {
        if (char === '\u0003') return finish(new Error('Operation cancelled.'));
        if (char === '\r' || char === '\n') return finish();
        if (char === '\u007f' || char === '\b') {
          value = value.slice(0, -1);
          continue;
        }
        if (char >= ' ' && char !== '\u007f' && value.length < 256) value += char;
      }
    };
    input.on('data', onData);
  });
}

export async function readTokenFromStdin(): Promise<string> {
  return readHidden('Enter secret: ');
}
export async function readTokenInteractive(): Promise<string> {
  return readHidden('Enter secret: ');
}

function required(options: Record<string, string>, name: string): string {
  const value = options[name]?.trim();
  if (!value) throw new Error(`Missing required --${name}.`);
  return value;
}

function splitList(value: string | undefined): string[] {
  return (value || '').split(',').map((item) => item.trim()).filter(Boolean);
}

async function authenticateOperator(options: Record<string, string>): Promise<AdministrativeOperator> {
  const email = required(options, 'operator-email').toLowerCase();
  const password = await readHidden(`Password for ${email}: `);
  if (!password) throw new Error('An operator password is required.');

  const result = await getDatabasePool().query(
    `SELECT u.user_id, u.email, u.display_name, u.account_status, u.revocation_version, u.metadata,
            c.password_hash
       FROM jano_users u
       JOIN jano_user_credentials c ON c.user_id = u.user_id
      WHERE u.email_normalized = $1
      LIMIT 1`,
    [email]
  );
  const row = result.rows[0];
  const valid = row?.password_hash ? await verifyPassword(password, row.password_hash) : false;
  if (!row || !valid || row.account_status !== 'active') {
    throw new Error('Operator credentials are invalid or the account is inactive.');
  }

  const directory = getAuthorizationDirectory();
  const tenantId = options['tenant-id']?.trim();
  const tenantContext = await directory.resolveActiveTenantContext(row.user_id, tenantId || undefined);
  if (!tenantContext.authorized || !tenantContext.tenantMembership || !tenantContext.tenantId) {
    throw new Error(tenantContext.message || 'Operator has no active Jano tenant membership.');
  }
  const roleResolution = resolvePrimaryAuthorizedRole(
    tenantContext.tenantMembership.roles,
    tenantContext.account?.metadata?.primaryRole
  );
  if (!roleResolution) throw new Error('Operator has no unambiguous active primary role.');

  const facilityIds = await directory.resolvePermittedFacilityIds(row.user_id, tenantContext.tenantId);
  return {
    userId: row.user_id,
    provider: 'jano_postgres',
    roles: roleResolution.roles,
    tenantId: tenantContext.tenantId,
    facilityIds,
    accountStatus: 'active',
    capabilities: tenantContext.tenantMembership.capabilities,
  };
}

async function run(): Promise<void> {
  const { command, options } = parseArguments(process.argv.slice(2));
  const service = new DirectoryProvisioningService();

  switch (command) {
    case 'help':
      console.log(`Jano Health PostgreSQL directory administration

One-time bootstrap (only against a newly created, empty production database):
  JANO_BOOTSTRAP_ENABLED=true JANO_DEPLOYMENT_ID=<deployment-id> \\
  bun run scripts/provisionDirectory.ts bootstrap \\
    --tenant-id=<tenant-id> --admin-uid=<user-id> --admin-email=<email> \\
    --facility-id=<facility-id> --facility-name=<name> --facility-type=<hospital|health_center|rural_clinic|mobile_unit|district_hospital> \\
    --region=<region> --district=<district> --operator-id=<bootstrap-operator-id> --reason=<reason>

Administrative commands require --operator-email and an interactive password prompt:
  provision-tenant --tenant-id=<id> --operator-email=<email>
  provision-facility --facility-id=<id> --tenant-id=<id> --name=<name> --type=<type> --operator-email=<email>
  provision-user --uid=<id> --email=<email> --operator-email=<email>
  create-tenant-membership --uid=<id> --tenant-id=<id> --roles=physician,nurse --operator-email=<email>
  create-facility-membership --uid=<id> --tenant-id=<id> --facility-id=<id> --operator-email=<email>
  inspect --tenant-id=<id> [--uid=<id>] [--audit-logs=true] --operator-email=<email>
  set-user-status --uid=<id> --status=active|suspended|revoked --reason=<reason> --operator-email=<email>

Passwords are requested without echo and must never be supplied in command-line arguments.
`);
      break;

    case 'bootstrap': {
      if (process.env.JANO_BOOTSTRAP_ENABLED !== 'true') throw new Error('Bootstrap is disabled. Set JANO_BOOTSTRAP_ENABLED=true for this one-time operation.');
      const deploymentId = required(options, 'deployment-id') || process.env.JANO_DEPLOYMENT_ID?.trim();
      const configuredDeploymentId = process.env.JANO_DEPLOYMENT_ID?.trim();
      if (!configuredDeploymentId || deploymentId !== configuredDeploymentId) {
        throw new Error('The supplied deployment ID must match JANO_DEPLOYMENT_ID.');
      }
      const adminPassword = await readHidden('Create initial administrator password: ');
      const confirmation = await readHidden('Confirm initial administrator password: ');
      if (!adminPassword || adminPassword !== confirmation) throw new Error('Administrator passwords do not match.');
      const facilityId = required(options, 'facility-id');
      const facilityName = required(options, 'facility-name');
      const facilityType = required(options, 'facility-type');
      const allowedTypes = ['hospital', 'health_center', 'rural_clinic', 'mobile_unit', 'district_hospital'];
      if (!allowedTypes.includes(facilityType)) throw new Error('Unsupported facility type.');
      const result = await service.bootstrapFirstAdministrator({
        expectedProjectId: configuredDeploymentId,
        tenantId: required(options, 'tenant-id'),
        adminUid: required(options, 'admin-uid'),
        adminEmail: required(options, 'admin-email'),
        adminPassword,
        firstFacilityId: facilityId,
        firstFacilityMetadata: {
          name: facilityName,
          type: facilityType,
          region: options.region || '',
          district: options.district || '',
          code: options['facility-code'] || facilityId,
          offlineCapable: true,
        },
        reason: options.reason || 'Initial Jano production bootstrap.',
        initiatingOperator: {
          operatorId: required(options, 'operator-id'),
          executionPrincipal: process.env.USER || null,
          executionPrincipalVerified: false,
          executionCredentialSource: 'explicit_one_time_bootstrap',
          method: 'CLI',
        },
      });
      if (!result.success) throw new Error(`${result.error}: ${result.message || 'Bootstrap failed.'}`);
      console.log(JSON.stringify({
        success: true,
        bootstrappedAt: result.data?.bootstrappedAt,
        deploymentId: configuredDeploymentId,
        tenantId: result.data?.tenant.tenantId,
        facilityId: result.data?.adminTenantMembership.tenantId ? facilityId : undefined,
        adminUserId: result.data?.adminUser.uid,
        auditLogId: result.auditLogId,
      }, null, 2));
      break;
    }

    case 'provision-tenant': {
      const operator = await authenticateOperator(options);
      const result = await service.provisionTenant(operator, {
        tenantId: required(options, 'tenant-id'),
        reason: options.reason || 'Tenant provisioned by CLI.',
      });
      if (!result.success) throw new Error(`${result.error}: ${result.message || ''}`);
      console.log(JSON.stringify(result, null, 2));
      break;
    }

    case 'provision-facility': {
      const operator = await authenticateOperator(options);
      const facilityId = required(options, 'facility-id');
      const result = await service.provisionFacility(operator, {
        facilityId,
        tenantId: required(options, 'tenant-id'),
        facilityMetadata: {
          name: required(options, 'name'),
          type: required(options, 'type'),
          region: options.region || '',
          district: options.district || '',
          code: options.code || facilityId,
          offlineCapable: options['offline-capable'] === 'true',
        },
        reason: options.reason || 'Facility provisioned by CLI.',
      });
      if (!result.success) throw new Error(`${result.error}: ${result.message || ''}`);
      console.log(JSON.stringify(result, null, 2));
      break;
    }

    case 'provision-user': {
      const operator = await authenticateOperator(options);
      const password = await readHidden('Set initial user password: ');
      const confirmation = await readHidden('Confirm initial user password: ');
      if (!password || password !== confirmation) throw new Error('Passwords do not match.');
      const result = await service.provisionUser(operator, {
        uid: required(options, 'uid'),
        email: required(options, 'email'),
        password,
        metadata: { displayName: options['display-name'] || '' },
        reason: options.reason || 'User provisioned by CLI.',
      });
      if (!result.success) throw new Error(`${result.error}: ${result.message || ''}`);
      console.log(JSON.stringify(result, null, 2));
      break;
    }

    case 'create-tenant-membership': {
      const operator = await authenticateOperator(options);
      const result = await service.createTenantMembership(operator, {
        uid: required(options, 'uid'),
        tenantId: required(options, 'tenant-id'),
        roles: splitList(required(options, 'roles')),
        capabilities: splitList(options.capabilities),
        reason: options.reason || 'Tenant membership created by CLI.',
      });
      if (!result.success) throw new Error(`${result.error}: ${result.message || ''}`);
      console.log(JSON.stringify(result, null, 2));
      break;
    }

    case 'create-facility-membership': {
      const operator = await authenticateOperator(options);
      const result = await service.createFacilityMembership(operator, {
        uid: required(options, 'uid'),
        tenantId: required(options, 'tenant-id'),
        facilityId: required(options, 'facility-id'),
        capabilities: splitList(options.capabilities),
        reason: options.reason || 'Facility membership created by CLI.',
      });
      if (!result.success) throw new Error(`${result.error}: ${result.message || ''}`);
      console.log(JSON.stringify(result, null, 2));
      break;
    }

    case 'inspect': {
      const operator = await authenticateOperator(options);
      const result = await service.inspectDirectory(operator, {
        tenantId: options['tenant-id'],
        facilityId: options['facility-id'],
        uid: options.uid,
        includeAuditLogs: options['audit-logs'] === 'true',
        auditLogLimit: options['audit-limit'] ? Number(options['audit-limit']) : 50,
      });
      if (!result.success) throw new Error(`${result.error}: ${result.message || ''}`);
      console.log(JSON.stringify(result.data, null, 2));
      break;
    }

    case 'set-user-status': {
      const operator = await authenticateOperator(options);
      const result = await service.setUserAccountStatus(operator, {
        uid: required(options, 'uid'),
        newStatus: required(options, 'status') as 'active' | 'suspended' | 'revoked',
        reason: required(options, 'reason'),
      });
      if (!result.success) throw new Error(`${result.error}: ${result.message || ''}`);
      console.log(JSON.stringify(result, null, 2));
      break;
    }

    default:
      throw new Error(`Unknown command '${command}'. Run the CLI with help.`);
  }
}

run().catch((error) => {
  console.error('[Jano Directory CLI] Failed:', error instanceof Error ? error.message : 'Unknown error');
  process.exitCode = 1;
});
