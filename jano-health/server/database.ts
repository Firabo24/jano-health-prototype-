import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from 'pg';

let pool: Pool | null = null;

function resolveDatabaseUrl(): string {
  const value = process.env.JANO_DATABASE_URL || process.env.DATABASE_URL || '';
  if (!value.trim()) {
    throw new Error('DATABASE_NOT_CONFIGURED: Set JANO_DATABASE_URL to the managed PostgreSQL connection string.');
  }
  if (!/^postgres(?:ql)?:\/\//i.test(value)) {
    throw new Error('DATABASE_URL_INVALID: JANO_DATABASE_URL must use the postgres:// or postgresql:// scheme.');
  }
  return value;
}

function createPool(): Pool {
  const connectionString = resolveDatabaseUrl();
  const isProduction = process.env.NODE_ENV === 'production';
  const sslDisabled = process.env.JANO_DATABASE_SSL === 'false';
  if (isProduction && sslDisabled) {
    throw new Error('DATABASE_TLS_REQUIRED: TLS cannot be disabled for production PostgreSQL connections.');
  }

  return new Pool({
    connectionString,
    max: Math.max(1, Math.min(Number(process.env.JANO_DATABASE_POOL_MAX) || 3, 5)),
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 8_000,
    allowExitOnIdle: process.env.NODE_ENV === 'test',
    keepAlive: true,
    ...(sslDisabled ? { ssl: false } : isProduction ? { ssl: { rejectUnauthorized: true } } : {}),
    application_name: 'jano-health-api',
  });
}

export function getDatabasePool(): Pool {
  if (!pool) {
    pool = createPool();
    pool.on('error', (error) => {
      console.error('[Jano PostgreSQL] Idle client error:', error.message);
    });
  }
  return pool;
}

export async function withDatabaseTransaction<T>(
  operation: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await getDatabasePool().connect();
  try {
    await client.query('BEGIN');
    const result = await operation(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function databaseHealthCheck(): Promise<{
  ready: boolean;
  database: 'postgresql';
  latencyMs?: number;
  schemaVersion?: string;
}> {
  const started = Date.now();
  const result = await getDatabasePool().query<{ migration_id: string }>(
    "SELECT migration_id FROM jano_schema_migrations ORDER BY applied_at DESC LIMIT 1"
  );
  return {
    ready: true,
    database: 'postgresql',
    latencyMs: Date.now() - started,
    schemaVersion: result.rows[0]?.migration_id || 'unknown',
  };
}

export async function closeDatabasePool(): Promise<void> {
  if (!pool) return;
  const current = pool;
  pool = null;
  await current.end();
}

export function setDatabasePoolForTesting(nextPool: Pool | null): void {
  pool = nextPool;
}

export type { Pool, PoolClient, QueryResult, QueryResultRow };
