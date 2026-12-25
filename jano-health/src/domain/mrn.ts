/**
 * Jano Health - Collision-Resistant MRN Strategy
 *
 * Standard format: JH-<FAC_CODE>-<YEAR>-<DEVICE_SIG>-<TIME_HEX><RANDOM_BASE36><CHECKSUM>
 *
 * Facility and device components reduce collision risk; a cryptographically random
 * suffix further separates registrations generated offline. This is not a mathematical
 * guarantee of global uniqueness: production persistence must still enforce a unique
 * constraint and reconcile collisions across disconnected facilities.
 */

const BASE36_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';



/**
 * Derives a deterministic 3-character base-36 device signature from a stable deviceId.
 * This signature partitions devices but is not, by itself, a globally unique identifier.
 */
export function deriveDeviceSignature(deviceId: string): string {
  if (!deviceId) return 'OFF';
  let hash = 0;
  for (let i = 0; i < deviceId.length; i++) {
    hash = ((hash << 5) - hash + deviceId.charCodeAt(i)) | 0;
  }
  const positiveHash = Math.abs(hash);
  const c1 = BASE36_CHARS[positiveHash % 36];
  const c2 = BASE36_CHARS[Math.floor(positiveHash / 36) % 36];
  const c3 = BASE36_CHARS[Math.floor(positiveHash / (36 * 36)) % 36];
  return `${c1}${c2}${c3}`;
}

/**
 * Normalizes a facility identifier to a standard 3-4 character uppercase facility code.
 */
export function extractFacilityCode(facilityIdOrCode: string): string {
  if (!facilityIdOrCode) return 'GEN1';
  
  // Known facility mappings
  const knownMappings: Record<string, string> = {
    // Current Ethiopia-local demonstration facilities (legacy IDs retained for persisted demo records).
    'fac-uvinza-hc': 'SHMB',
    'fac-rural-dispensary-01': 'SHMB',
    'fac-district-hospital-01': 'AARH',
    'fac-mobile-outreach-01': 'MOB2',
    'fac-kigoma-dh': 'AARH',
    'fac-nguruka-clinic': 'AMBO',
    'fac-mobile-unit-02': 'MOB2',

    // Other Ethiopia facility fixtures and generic test facilities.
    'fac-arba-minch-gh': 'AMGH',
    'fac-shebedino-hc': 'SCDC',
    'fac-bonga-rural-hp': 'BWHP',
    'fac-district-hospital-02': 'DH02',
    'fac-mobile-clinic-03': 'MC03',
  };

  if (knownMappings[facilityIdOrCode]) {
    return knownMappings[facilityIdOrCode];
  }

  // Extract clean code
  const clean = facilityIdOrCode.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean.length >= 4) {
    return clean.substring(0, 4);
  }
  return clean.padEnd(4, 'X');
}

/**
 * Computes a Modulo-36 Luhn-variant checksum character for transcription verification.
 */
export function calculateMRNChecksum(input: string): string {
  const clean = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  let sum = 0;
  for (let i = 0; i < clean.length; i++) {
    const charIndex = BASE36_CHARS.indexOf(clean[i]);
    const weight = (i % 2 === 0) ? 2 : 1;
    let val = charIndex * weight;
    if (val >= 36) {
      val = Math.floor(val / 36) + (val % 36);
    }
    sum += val;
  }
  const checkVal = (36 - (sum % 36)) % 36;
  return BASE36_CHARS[checkVal];
}

/**
 * Generates a collision-resistant Medical Record Number (MRN).
 * Suitable for offline generation across disconnected facilities; global uniqueness
 * still depends on server-side uniqueness enforcement during synchronization.
 */
function randomBase36(length: number): string {
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (value) => BASE36_CHARS[value % 36]).join('');
}

function createDeviceId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `device-${crypto.randomUUID()}`;
  }
  return `device-${Date.now()}-${randomBase36(16)}`;
}

/** Persist one random device identity per browser installation where storage is available. */
function getDefaultDeviceId(): string {
  if (typeof localStorage === 'undefined') return createDeviceId();
  try {
    const key = 'jano_device_identity_v1';
    const saved = localStorage.getItem(key);
    if (saved) return saved;
    const created = createDeviceId();
    localStorage.setItem(key, created);
    return created;
  } catch {
    return createDeviceId();
  }
}

/**
 * Generates an offline-friendly MRN. A stable per-installation device ID and
 * random base-36 suffix (Web Crypto when available) reduce collisions after reloads or concurrent tabs.
 * Backend uniqueness constraints remain mandatory when records synchronize.
 */
export function generateMRN(
  facilityIdOrCode: string,
  deviceId: string = getDefaultDeviceId(),
  year: number = new Date().getFullYear()
): string {
  const facCode = extractFacilityCode(facilityIdOrCode);
  const devSig = deriveDeviceSignature(deviceId);
  const timeHex = (Math.floor(Date.now() / 1000) % 4096).toString(16).padStart(3, '0').toUpperCase();
  const randomSuffix = randomBase36(6);
  const payload = `JH-${facCode}-${year}-${devSig}-${timeHex}${randomSuffix}`;
  const checksum = calculateMRNChecksum(payload);
  return `${payload}${checksum}`;
}

/**
 * Validates the format and checksum integrity of an MRN.
 */
export function validateMRN(mrn: string): {
  valid: boolean;
  facilityCode?: string;
  year?: number;
  deviceSignature?: string;
  reason?: string;
} {
  if (!mrn || typeof mrn !== 'string') {
    return { valid: false, reason: 'MRN is empty or not a string' };
  }

  const trimmed = mrn.trim().toUpperCase();
  
  // Format check: JH-<FAC>-<YEAR>-<DEV>-<SEQ+CHK>
  const parts = trimmed.split('-');
  if (parts.length !== 5 || parts[0] !== 'JH') {
    // Backwards compatibility for legacy demo MRNs like "JH-2026-48291"
    if (trimmed.startsWith('JH-')) {
      return { valid: true, facilityCode: 'LEGACY', year: parseInt(parts[1], 10) || 2026 };
    }
    return { valid: false, reason: 'MRN does not conform to JH clinical identifier schema' };
  }

  const facCode = parts[1];
  const year = parseInt(parts[2], 10);
  const devSig = parts[3];
  const seqWithCheck = parts[4];

  if (isNaN(year) || year < 2000 || year > 2100) {
    return { valid: false, reason: 'Invalid MRN year component' };
  }

  if (seqWithCheck.length < 2) {
    return { valid: false, reason: 'Invalid MRN sequence and checksum length' };
  }

  const payload = `${parts[0]}-${facCode}-${year}-${devSig}-${seqWithCheck.slice(0, -1)}`;
  const expectedCheck = calculateMRNChecksum(payload);
  const actualCheck = seqWithCheck.slice(-1);

  if (expectedCheck !== actualCheck) {
    return {
      valid: false,
      reason: `MRN checksum mismatch: expected ${expectedCheck}, got ${actualCheck}`,
    };
  }

  return {
    valid: true,
    facilityCode: facCode,
    year,
    deviceSignature: devSig,
  };
}
