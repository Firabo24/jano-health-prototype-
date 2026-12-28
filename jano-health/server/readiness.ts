/**
 * Jano Health - Server Readiness & Cloud Run Persistence Guard
 * 
 * Implements truthful readiness evaluation and prevents unsafe synchronization
 * traffic from being accepted on Cloud Run instances that only have instance-local
 * filesystem persistence, or when shared durable persistence migration/cutover is pending.
 */

import { Request, Response, NextFunction } from 'express';
import { serverLedger } from './serverLedger';
import {
  getLedgerBackend,
  resolveConfiguredBackendType,
  LedgerBackendType,
  isBackendReady,
  getBackendInitError,
} from './ledgerBackend';

export interface PersistenceStatus {
  type: 'instance_local_filesystem' | 'cloud_sql_postgres' | 'unconfigured';
  sharedDurable: boolean;
  cloudRunSafe: boolean;
  statusText: string;
}

/**
 * Detects whether the current process is running in Google Cloud Run.
 * Uses official Cloud Run container environment variables:
 * - K_SERVICE (Service name)
 * - K_REVISION (Revision name)
 * - K_CONFIGURATION (Configuration name)
 */
export function isCloudRunEnvironment(): boolean {
  return Boolean(
    process.env.K_SERVICE ||
    process.env.K_REVISION ||
    process.env.K_CONFIGURATION ||
    process.env.VERCEL === '1'
  );
}

/**
 * Evaluates the active persistence backend configuration.
 * Resolves directly from the authoritative backend manager.
 */
export function getActiveBackendType(): LedgerBackendType {
  const backend = getLedgerBackend();
  return backend ? backend.backendType : resolveConfiguredBackendType();
}

export function getPersistenceStatus(): PersistenceStatus {
  const backendType = getActiveBackendType();
  if (backendType === 'postgres') {
    return {
      type: 'cloud_sql_postgres',
      sharedDurable: true,
      cloudRunSafe: true,
      statusText: 'PostgreSQL shared durable persistence configured; readiness requires a successful database initialization.',
    };
  }
  if (backendType === 'unconfigured') {
    return {
      type: 'unconfigured',
      sharedDurable: false,
      cloudRunSafe: false,
      statusText: 'Unconfigured persistence backend',
    };
  }
  return {
    type: 'instance_local_filesystem',
    sharedDurable: false,
    cloudRunSafe: false,
    statusText: 'Instance-local filesystem persistence (local development only)',
  };
}

export interface ReadinessResult {
  ready: boolean;
  statusCode: number;
  operationalState: string;
  reason?: string;
  error?: string;
  persistence: PersistenceStatus;
  environment: 'cloud_run' | 'local_development';
  timestamp: string;
}

export function evaluateServerReadiness(): ReadinessResult {
  const isHosted = isCloudRunEnvironment();
  const backend = getLedgerBackend();
  const backendType = backend.backendType;
  const persistence = getPersistenceStatus();
  const timestamp = new Date().toISOString();

  if (backendType === 'unconfigured') {
    return {
      ready: false,
      statusCode: 503,
      operationalState: 'UNAVAILABLE',
      error: 'BACKEND_CONFIGURATION_INVALID',
      reason: 'Set JANO_LEDGER_BACKEND=postgres and configure JANO_DATABASE_URL for hosted production.',
      persistence,
      environment: isHosted ? 'cloud_run' : 'local_development',
      timestamp,
    };
  }

  if (backendType === 'postgres') {
    if (!isBackendReady()) {
      const initError = getBackendInitError();
      return {
        ready: false,
        statusCode: 503,
        operationalState: 'UNAVAILABLE',
        error: 'POSTGRES_BACKEND_NOT_READY',
        reason: initError?.message || 'PostgreSQL has not completed its startup readiness checks.',
        persistence,
        environment: isHosted ? 'cloud_run' : 'local_development',
        timestamp,
      };
    }
    return {
      ready: true,
      statusCode: 200,
      operationalState: 'NORMAL',
      reason: 'Shared PostgreSQL persistence is initialized and accepting authorized operations.',
      persistence,
      environment: isHosted ? 'cloud_run' : 'local_development',
      timestamp,
    };
  }

  if (isHosted) {
    return {
      ready: false,
      statusCode: 503,
      operationalState: 'UNAVAILABLE',
      error: 'PERSISTENCE_NOT_DURABLE_FOR_CLOUD_RUN',
      reason: 'Local filesystem persistence is ephemeral and unsafe for multi-instance replication; hosted production requires shared PostgreSQL persistence.',
      persistence,
      environment: 'cloud_run',
      timestamp,
    };
  }

  let operationalState = 'NORMAL';
  try {
    operationalState = serverLedger.getOperationalState();
  } catch {
    operationalState = 'NORMAL';
  }
  if (operationalState !== 'NORMAL') {
    return {
      ready: false,
      statusCode: 503,
      operationalState,
      error: operationalState === 'RECOVERY_REQUIRED' ? 'LEDGER_RECOVERY_REQUIRED' : 'LEDGER_RECOVERY_BLOCKED',
      reason: 'The local development ledger requires operator reconciliation before serving traffic.',
      persistence,
      environment: 'local_development',
      timestamp,
    };
  }
  return {
    ready: true,
    statusCode: 200,
    operationalState: 'NORMAL',
    persistence,
    environment: 'local_development',
    timestamp,
  };
}

/**
 * Middleware: Guard authoritative synchronization routes against unsafe Cloud Run execution.
 * When Cloud Run is detected and only instance-local filesystem persistence is configured,
 * this guard immediately rejects the request with HTTP 503 and an explicit machine-readable error,
 * preventing split-brain commits, lost sync events, or divergent ledger reads.
 */
export function guardCloudRunSyncPersistence(req: Request, res: Response, next: NextFunction): void {
  if (!isCloudRunEnvironment()) {
    next();
    return;
  }
  const persistence = getPersistenceStatus();
  if (persistence.type === 'cloud_sql_postgres' && persistence.cloudRunSafe) {
    next();
    return;
  }
  res.status(503).json({
    status: 'error',
    error: 'UNSAFE_CLOUD_RUN_PERSISTENCE',
    code: 'PERSISTENCE_NOT_SHARED_DURABLE',
    message: 'Local filesystem persistence is ephemeral and unsafe for multi-instance replication. Hosted synchronization requires a ready shared PostgreSQL backend.',
    path: req.path,
    processedCount: 0,
    acknowledgedEventIds: [],
    timestamp: new Date().toISOString(),
  });
}
