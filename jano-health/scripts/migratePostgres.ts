import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { getDatabasePool } from '../server/database';

async function main(): Promise<void> {
  const migrationPath = path.join(process.cwd(), 'db', 'migrations', '0001_postgres_core.sql');
  const migration = await readFile(migrationPath, 'utf8');
  const pool = getDatabasePool();

  try {
    await pool.query(migration);
    const result = await pool.query<{ migration_id: string; applied_at: Date }>(
      'SELECT migration_id, applied_at FROM jano_schema_migrations ORDER BY applied_at DESC'
    );
    console.log('[Jano PostgreSQL] Database schema is ready.');
    for (const row of result.rows) {
      console.log(`- ${row.migration_id}: ${row.applied_at.toISOString()}`);
    }
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error('[Jano PostgreSQL] Migration failed:', error instanceof Error ? error.message : 'Unknown error');
  process.exitCode = 1;
});
