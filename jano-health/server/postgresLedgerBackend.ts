import { randomUUID } from 'node:crypto';
import type { AuthenticatedPrincipal } from './authMiddleware';
import { getDatabasePool, withDatabaseTransaction, type PoolClient } from './database';
import { getAuthorizationDirectory } from './authorizationDirectory';
import type {
  IServerLedgerBackend,
  LedgerBackendHealth,
  LedgerStats,
  PushBatchResult,
  PullChangesResult,
} from './ledgerBackend';
import type { ServerAggregateRecord } from './serverLedger';

const MAX_EVENTS_PER_BATCH = 250;
const MAX_EVENT_BYTES = 128 * 1024;
const MAX_BATCH_BYTES = 1024 * 1024;
const MAX_PULL_EVENTS = 1000;

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function emptyPushResult(status: PushBatchResult['status'], receivedAt: string, error?: string, message?: string): PushBatchResult {
  return {
    status,
    receivedAt,
    processedCount: 0,
    acknowledgedEventIds: [],
    duplicateEventIds: [],
    rejectedEvents: [],
    conflicts: [],
    ...(error ? { error } : {}),
    ...(message ? { message } : {}),
  };
}

export class PostgresServerLedgerBackend implements IServerLedgerBackend {
  public readonly backendType = 'postgres' as const;
  private initialized = false;

  public async init(): Promise<void> {
    const result = await getDatabasePool().query<{ migration_id: string }>(
      "SELECT migration_id FROM jano_schema_migrations WHERE migration_id = '0001_postgres_core'"
    );
    if (result.rowCount !== 1) {
      throw new Error('POSTGRES_SCHEMA_NOT_MIGRATED: Run the Jano PostgreSQL migration before enabling the ledger backend.');
    }
    await getDatabasePool().query('SELECT 1');
    this.initialized = true;
  }

  public async getHealth(): Promise<LedgerBackendHealth> {
    if (!this.initialized) {
      return {
        backendType: 'postgres',
        operationalStatus: 'CONFIGURED_NOT_INITIALIZED',
        sdkInitialized: false,
        authenticated: false,
        canRead: false,
        canWrite: false,
        transactionCapable: true,
        migrationCompleted: false,
        cutoverAuthorized: false,
        timestamp: new Date().toISOString(),
      };
    }
    const result = await getDatabasePool().query<{ migration_id: string }>(
      "SELECT migration_id FROM jano_schema_migrations WHERE migration_id = '0001_postgres_core'"
    );
    const healthy = result.rowCount === 1;
    return {
      backendType: 'postgres',
      operationalStatus: healthy ? 'OPERATIONAL' : 'MIGRATION_PENDING',
      sdkInitialized: true,
      authenticated: true,
      canRead: healthy,
      canWrite: healthy,
      transactionCapable: true,
      migrationCompleted: healthy,
      cutoverAuthorized: healthy,
      details: { engine: 'PostgreSQL', connectionPool: 'ready' },
      timestamp: new Date().toISOString(),
    };
  }

  public async getOperationalState(): Promise<'NORMAL' | 'RECOVERY_REQUIRED' | 'RECOVERY_BLOCKED'> {
    return this.initialized ? 'NORMAL' : 'RECOVERY_BLOCKED';
  }

  public async processPushBatch(
    deviceId: string,
    batchTimestamp: string,
    events: any[],
    principal: AuthenticatedPrincipal | any
  ): Promise<PushBatchResult> {
    const receivedAt = new Date().toISOString();
    if (!this.initialized) return emptyPushResult('error', receivedAt, 'BACKEND_NOT_READY', 'PostgreSQL ledger is not initialized.');
    if (!isNonEmptyString(deviceId)) return emptyPushResult('rejected', receivedAt, 'INVALID_DEVICE_ID', 'A valid device identifier is required.');
    if (!principal || !isNonEmptyString(principal.userId) || !isNonEmptyString(principal.tenantId) || principal.accountStatus !== 'active') {
      return emptyPushResult('rejected', receivedAt, 'UNAUTHORIZED_PRINCIPAL', 'An active authenticated tenant principal is required.');
    }

    const eventList = Array.isArray(events) ? events : [];
    if (eventList.length === 0) return { ...emptyPushResult('acknowledged', receivedAt), status: 'acknowledged' };
    if (eventList.length > MAX_EVENTS_PER_BATCH) {
      return emptyPushResult('rejected', receivedAt, 'BATCH_SIZE_EXCEEDS_TRANSACTION_LIMIT', `Batch exceeds ${MAX_EVENTS_PER_BATCH} events.`);
    }

    let batchBytes = 0;
    const facilityIds = new Set<string>();
    for (const event of eventList) {
      if (!event || typeof event !== 'object' || !isNonEmptyString(event.eventId) ||
          !isNonEmptyString(event.aggregateType) || !isNonEmptyString(event.aggregateId) ||
          !isNonEmptyString(event.eventType) || !isNonEmptyString(event.facilityId) ||
          !event.payload || typeof event.payload !== 'object') {
        return emptyPushResult('rejected', receivedAt, 'MALFORMED_EVENT', 'Every event must include eventId, eventType, aggregateType, aggregateId and facilityId.');
      }
      const bytes = Buffer.byteLength(JSON.stringify(event), 'utf8');
      if (bytes > MAX_EVENT_BYTES) return emptyPushResult('rejected', receivedAt, 'PAYLOAD_TOO_LARGE', 'An event payload exceeds the 128 KiB limit.');
      batchBytes += bytes;
      facilityIds.add(event.facilityId);
    }
    if (batchBytes > MAX_BATCH_BYTES) return emptyPushResult('rejected', receivedAt, 'BATCH_PAYLOAD_TOO_LARGE', 'The synchronization batch exceeds the 1 MiB limit.');

    try {
      return await withDatabaseTransaction(async (client) => {
        const auth = await getAuthorizationDirectory().readAndValidateBatchAuthorization(
          client as PoolClient,
          principal.userId,
          principal.tenantId,
          Array.from(facilityIds)
        );
        if (!auth.authorized) {
          return emptyPushResult('rejected', receivedAt, auth.code || 'FACILITY_ACCESS_FORBIDDEN', auth.reason || 'Tenant or facility authorization failed.');
        }

        await client.query(
          'INSERT INTO jano_ledger_sequences (tenant_id, last_server_sequence) VALUES ($1, 0) ON CONFLICT (tenant_id) DO NOTHING',
          [principal.tenantId]
        );
        const sequenceRow = await client.query<{ last_server_sequence: string }>(
          'SELECT last_server_sequence FROM jano_ledger_sequences WHERE tenant_id=$1 FOR UPDATE',
          [principal.tenantId]
        );
        let nextSequence = Number(sequenceRow.rows[0]?.last_server_sequence || 0);

        const result = emptyPushResult('acknowledged', receivedAt);
        for (const event of eventList) {
          const processed = await client.query(
            'SELECT server_sequence FROM jano_ledger_processed_events WHERE tenant_id=$1 AND event_id=$2',
            [principal.tenantId, event.eventId]
          );
          if (processed.rows[0]) {
            result.duplicateEventIds.push(event.eventId);
            result.acknowledgedEventIds.push(event.eventId);
            continue;
          }

          const aggregateResult = await client.query(
            `SELECT version, data, facility_id, last_event_id, last_modified
               FROM jano_ledger_aggregates
              WHERE tenant_id=$1 AND aggregate_type=$2 AND aggregate_id=$3
              FOR UPDATE`,
            [principal.tenantId, event.aggregateType, event.aggregateId]
          );
          const aggregate = aggregateResult.rows[0];
          const serverVersion = Number(aggregate?.version || 0);
          let baseVersion = 0;
          if (typeof event.baseVersion === 'number') baseVersion = event.baseVersion;
          else if (typeof event.expectedVersion === 'number') baseVersion = event.expectedVersion;
          else if (typeof event.clientBaseVersion === 'number') baseVersion = event.clientBaseVersion;
          else if (typeof event.version === 'number') baseVersion = aggregate ? event.version - 1 : 0;
          if (!Number.isInteger(baseVersion) || baseVersion < 0) {
            result.rejectedEvents.push({
              eventId: event.eventId,
              reason: 'Event base version must be a non-negative integer.',
              code: 'INVALID_BASE_VERSION',
            });
            continue;
          }

          if (baseVersion !== serverVersion) {
            const conflictId = randomUUID();
            const reason = `Version conflict: client baseVersion ${baseVersion} does not match server version ${serverVersion}.`;
            await client.query(
              `INSERT INTO jano_ledger_conflicts
                 (conflict_id, tenant_id, event_id, aggregate_type, aggregate_id, server_version, server_state, reason)
               VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)`,
              [conflictId, principal.tenantId, event.eventId, event.aggregateType, event.aggregateId, serverVersion, JSON.stringify(aggregate?.data || {}), reason]
            );
            result.conflicts.push({
              eventId: event.eventId,
              aggregateType: event.aggregateType,
              aggregateId: event.aggregateId,
              serverVersion,
              serverState: aggregate?.data || {},
              reason,
            });
            continue;
          }

          nextSequence += 1;
          const newVersion = serverVersion + 1;
          const clientTimestamp = Number.isFinite(Date.parse(event.timestamp || batchTimestamp))
            ? new Date(event.timestamp || batchTimestamp).toISOString()
            : receivedAt;
          const payload = event.payload as Record<string, unknown>;
          const newData = { ...(aggregate?.data || {}), ...payload };
          const assertedActor = event.actorId || event.metadata?.actorId;
          const systemDelegation = principal.roles?.includes('system_administrator') === true
            || principal.syncCapabilities?.includes('sync:delegation') === true;
          const committedActorId = systemDelegation && isNonEmptyString(assertedActor)
            ? assertedActor
            : principal.userId;
          const record = {
            ...event,
            eventId: event.eventId,
            eventType: event.eventType,
            aggregateType: event.aggregateType,
            aggregateId: event.aggregateId,
            facilityId: event.facilityId,
            tenantId: principal.tenantId,
            deviceId,
            actorId: committedActorId,
            sequence: nextSequence,
            serverSequence: nextSequence,
            version: newVersion,
            serverVersion: newVersion,
            payload,
            clientTimestamp,
            serverReceivedAt: receivedAt,
            serverCommittedAt: receivedAt,
            receivedAt,
            timestamp: receivedAt,
            syncStatus: 'SYNCED',
          };

          await client.query(
            `INSERT INTO jano_ledger_events
               (tenant_id, server_sequence, event_id, event_type, aggregate_type, aggregate_id,
                facility_id, device_id, actor_id, event_timestamp, payload, event_record)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::jsonb)`,
            [principal.tenantId, nextSequence, event.eventId, event.eventType, event.aggregateType,
              event.aggregateId, event.facilityId, deviceId, committedActorId, clientTimestamp,
              JSON.stringify(payload), JSON.stringify(record)]
          );
          await client.query(
            `INSERT INTO jano_ledger_aggregates
               (tenant_id, aggregate_type, aggregate_id, version, data, last_modified, facility_id, last_event_id)
             VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8)
             ON CONFLICT (tenant_id, aggregate_type, aggregate_id) DO UPDATE SET
               version=EXCLUDED.version, data=EXCLUDED.data, last_modified=EXCLUDED.last_modified,
               facility_id=EXCLUDED.facility_id, last_event_id=EXCLUDED.last_event_id`,
            [principal.tenantId, event.aggregateType, event.aggregateId, newVersion, JSON.stringify(newData), receivedAt, event.facilityId, event.eventId]
          );
          await client.query(
            'INSERT INTO jano_ledger_processed_events (tenant_id, event_id, server_sequence) VALUES ($1,$2,$3)',
            [principal.tenantId, event.eventId, nextSequence]
          );
          result.acknowledgedEventIds.push(event.eventId);
          result.processedCount += 1;
        }

        if (nextSequence !== Number(sequenceRow.rows[0]?.last_server_sequence || 0)) {
          await client.query(
            'UPDATE jano_ledger_sequences SET last_server_sequence=$2, updated_at=NOW() WHERE tenant_id=$1',
            [principal.tenantId, nextSequence]
          );
        }
        result.status = result.conflicts.length > 0 ? 'partial' : 'acknowledged';
        return result;
      });
    } catch (error: any) {
      console.error('[PostgresLedger] Push transaction failed:', error?.message || 'Unknown error');
      return emptyPushResult('error', receivedAt, 'TRANSACTION_FAILED', 'The synchronization batch could not be committed.');
    }
  }

  public async pullChanges(
    cursor: string | null,
    facilityId?: string,
    deviceId?: string,
    callerTenantId?: string,
    authorizedFacilityIds: string[] = [],
    allowCrossFacility = false
  ): Promise<PullChangesResult> {
    if (!this.initialized || !callerTenantId) throw new Error('BACKEND_NOT_READY: PostgreSQL ledger or caller tenant is not ready.');
    const since = Math.max(0, Number.parseInt(String(cursor || '0'), 10) || 0);
    const cross = allowCrossFacility && authorizedFacilityIds.includes('*');
    const allowed = cross ? null : (facilityId && facilityId !== 'all' ? [facilityId] : authorizedFacilityIds.filter((id) => id !== '*'));
    if (facilityId && facilityId !== 'all' && allowed && !allowed.includes(facilityId)) {
      throw new Error('FACILITY_ACCESS_FORBIDDEN: Requested facility is outside the authenticated facility scope.');
    }

    const query = allowed && allowed.length > 0
      ? await getDatabasePool().query(
          `SELECT event_record, server_sequence FROM jano_ledger_events
            WHERE tenant_id=$1 AND server_sequence > $2
              AND facility_id = ANY($3::text[])
              AND ($4::text IS NULL OR device_id <> $4)
            ORDER BY server_sequence ASC LIMIT $5`,
          [callerTenantId, since, allowed, deviceId || null, MAX_PULL_EVENTS]
        )
      : allowed && allowed.length === 0
        ? { rows: [] as any[] }
        : await getDatabasePool().query(
            `SELECT event_record, server_sequence FROM jano_ledger_events
              WHERE tenant_id=$1 AND server_sequence > $2
                AND ($3::text IS NULL OR device_id <> $3)
              ORDER BY server_sequence ASC LIMIT $4`,
            [callerTenantId, since, deviceId || null, MAX_PULL_EVENTS]
          );

    const deltas = query.rows.map((row: any) => row.event_record);
    // Match the global tenant sequence so cursors advance even when all events
    // since the last pull originated from this device or another facility.
    const sequenceResult = await getDatabasePool().query(
      'SELECT COALESCE(MAX(server_sequence), 0)::bigint AS max_sequence FROM jano_ledger_events WHERE tenant_id=$1',
      [callerTenantId]
    );
    const observedGlobalSequence = Number(sequenceResult.rows[0]?.max_sequence || 0);
    // If the page is full, stop at the last returned row. Advancing directly
    // to the global high-water mark would skip eligible rows beyond the limit.
    const lastSequence = query.rows.length >= MAX_PULL_EVENTS
      ? Number(query.rows[query.rows.length - 1].server_sequence)
      : Math.max(since, observedGlobalSequence);
    if (deviceId && facilityId) {
      await getDatabasePool().query(
        `INSERT INTO jano_ledger_device_cursors (tenant_id, device_id, facility_id, last_pulled_sequence)
         VALUES ($1,$2,$3,$4)
         ON CONFLICT (tenant_id, device_id, facility_id) DO UPDATE SET
           last_pulled_sequence=GREATEST(jano_ledger_device_cursors.last_pulled_sequence, EXCLUDED.last_pulled_sequence),
           updated_at=NOW()`,
        [callerTenantId, deviceId, facilityId, lastSequence]
      );
    }
    return {
      status: 'ok',
      facilityId: facilityId || (cross ? 'all' : allowed?.[0] || 'none'),
      serverTimestamp: new Date().toISOString(),
      cursor: String(lastSequence),
      deltas,
    };
  }

  public async getStats(tenantId?: string): Promise<LedgerStats> {
    if (!tenantId) return { processedEventsCount: 0, aggregatesCount: 0, eventsLogCount: 0, conflictsCount: 0 };
    const r = await getDatabasePool().query(
      `SELECT
         (SELECT COUNT(*)::int FROM jano_ledger_processed_events WHERE tenant_id=$1) AS processed,
         (SELECT COUNT(*)::int FROM jano_ledger_aggregates WHERE tenant_id=$1) AS aggregates,
         (SELECT COUNT(*)::int FROM jano_ledger_events WHERE tenant_id=$1) AS events,
         (SELECT COUNT(*)::int FROM jano_ledger_conflicts WHERE tenant_id=$1) AS conflicts`,
      [tenantId]
    );
    const row = r.rows[0];
    return {
      processedEventsCount: row.processed,
      aggregatesCount: row.aggregates,
      eventsLogCount: row.events,
      conflictsCount: row.conflicts,
    };
  }

  public async getAggregate(aggregateType: string, aggregateId: string, tenantId?: string): Promise<ServerAggregateRecord | null> {
    if (!tenantId) return null;
    const r = await getDatabasePool().query(
      'SELECT * FROM jano_ledger_aggregates WHERE tenant_id=$1 AND aggregate_type=$2 AND aggregate_id=$3',
      [tenantId, aggregateType, aggregateId]
    );
    if (!r.rows[0]) return null;
    const row = r.rows[0];
    return {
      aggregateType: row.aggregate_type,
      aggregateId: row.aggregate_id,
      version: Number(row.version),
      data: row.data || {},
      lastModified: new Date(row.last_modified).toISOString(),
      facilityId: row.facility_id,
      tenantId: row.tenant_id,
      lastEventId: row.last_event_id,
    } as ServerAggregateRecord;
  }

  public async authoritativeVersion(aggregateType: string, aggregateId: string, tenantId?: string): Promise<number> {
    if (!tenantId) return 0;
    const r = await getDatabasePool().query(
      'SELECT version FROM jano_ledger_aggregates WHERE tenant_id=$1 AND aggregate_type=$2 AND aggregate_id=$3',
      [tenantId, aggregateType, aggregateId]
    );
    return Number(r.rows[0]?.version || 0);
  }

  public async isAuthorizedForFacility(userId: string, facilityId: string, tenantId?: string): Promise<boolean> {
    if (!tenantId) return false;
    const result = await getAuthorizationDirectory().validateFacilityAccess(userId, tenantId, facilityId);
    return result.authorized;
  }

  public async hasCrossFacilitySyncCapability(userId: string, tenantId?: string): Promise<boolean> {
    return tenantId ? getAuthorizationDirectory().hasCrossFacilityCapability(userId, tenantId) : false;
  }

  public async getDiagnostics(tenantId?: string): Promise<Record<string, unknown>> {
    const stats = await this.getStats(tenantId);
    return {
      system: 'Jano Health Central Synchronization Gateway (PostgreSQL)',
      timestamp: new Date().toISOString(),
      tenantId: tenantId || 'unspecified',
      operationalState: this.initialized ? 'NORMAL' : 'UNAVAILABLE',
      health: this.initialized ? 'HEALTHY' : 'UNAVAILABLE',
      backend: 'postgresql',
      ledger: stats,
    };
  }

  public async getRecoveryStatus(): Promise<any> {
    return {
      operationalState: this.initialized ? 'NORMAL' : 'RECOVERY_BLOCKED',
      recoveryInfo: { state: this.initialized ? 'NOT_REQUIRED' : 'RECOVERY_BLOCKED', reason: 'PostgreSQL transaction durability and WAL replace the local file recovery journal.' },
      completeness: { verified: this.initialized, status: this.initialized ? 'VERIFIED_COMPLETE' : 'UNVERIFIED_INCOMPLETE_EVIDENCE' },
    };
  }

  public async reset(): Promise<{ status: string; timestamp: string }> {
    throw new Error('OPERATION_UNSUPPORTED: PostgreSQL ledger reset is disabled outside controlled database maintenance.');
  }

  public async reconcileAndResume(): Promise<any> {
    throw new Error('OPERATION_UNSUPPORTED: PostgreSQL recovery is managed by transactional rollback and database recovery; manual file-ledger reconciliation is not applicable.');
  }
}
