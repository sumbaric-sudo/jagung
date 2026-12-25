export interface ParsedFirestoreErrorPayload {
  error?: string;
  operationType?: string;
  path?: string | null;
  diagnostic?: Record<string, unknown>;
}

function formatCompactPermissionDiag(diag: Record<string, unknown> | undefined): string {
  if (!diag || typeof diag !== 'object') return '';
  const parts: string[] = [];
  if (typeof diag.stage === 'string' && diag.stage) parts.push(`s=${diag.stage}`);
  if (typeof diag.repairMethod === 'string' && diag.repairMethod) parts.push(`m=${diag.repairMethod}`);
  if (typeof diag.errCode === 'string' && diag.errCode) parts.push(`c=${diag.errCode}`);
  if (typeof diag.initialErrCode === 'string' && diag.initialErrCode) {
    parts.push(`c0=${diag.initialErrCode}`);
  }
  if (typeof diag.minimalAttemptErrCode === 'string' && diag.minimalAttemptErrCode) {
    parts.push(`cm=${diag.minimalAttemptErrCode}`);
  }
  if (typeof diag.fromCache === 'boolean') parts.push(`cache=${diag.fromCache ? 1 : 0}`);

  const auth = diag.authTokenDiag as Record<string, unknown> | undefined;
  if (auth && typeof auth === 'object') {
    parts.push(
      `auth=${auth.tokenEmailVerified ? 'v' : 'u'}${auth.emailMatchesAdminList ? 'a' : ''}${auth.hasAdminDoc ? 'd' : ''}`
    );
  }

  const schema = diag.existingSchema as Record<string, unknown> | undefined;
  if (schema && typeof schema === 'object') {
    const flags = [
      schema.exists ? 'e' : '!e',
      schema.idMatchesDoc ? 'id' : '!id',
      schema.ownerMatchesAuth ? 'ow' : '!ow',
      schema.hasValidCreatedAtStr ? 'cs' : '!cs',
      schema.hasTimestampCreatedAt ? 'ct' : '!ct',
    ];
    parts.push(`ex=${flags.join(',')}`);
    if (typeof schema.updatedAtType === 'string' && schema.updatedAtType && schema.updatedAtType !== 'ts') {
      parts.push(`ut=${schema.updatedAtType}`);
    }
    if (Array.isArray(schema.unknownKeys) && schema.unknownKeys.length > 0) {
      parts.push(`uk=${schema.unknownKeys.slice(0, 4).map(String).join(',')}`);
    }
    if (Array.isArray(schema.missingRequiredKeys) && schema.missingRequiredKeys.length > 0) {
      parts.push(`mk=${schema.missingRequiredKeys.slice(0, 4).map(String).join(',')}`);
    }
  }

  if (Array.isArray(diag.existingRuleFailures) && diag.existingRuleFailures.length > 0) {
    parts.push(`ef=${diag.existingRuleFailures.slice(0, 5).map(String).join(',')}`);
  }
  if (Array.isArray(diag.incomingRuleFailures) && diag.incomingRuleFailures.length > 0) {
    parts.push(`if=${diag.incomingRuleFailures.slice(0, 5).map(String).join(',')}`);
  }

  const imm = diag.immutability as Record<string, unknown> | undefined;
  if (imm && typeof imm === 'object') {
    const badImm = Object.entries(imm)
      .filter(([, v]) => v === false)
      .map(([k]) => k);
    if (badImm.length > 0) parts.push(`imm!=${badImm.join(',')}`);
  }

  if (Array.isArray(diag.changedKeys) && diag.changedKeys.length > 0) {
    parts.push(`chg=${diag.changedKeys.slice(0, 8).map(String).join(',')}`);
  }

  return parts.length > 0 ? ` [${parts.join('; ')}]` : '';
}

function extractRawErrorText(error: unknown): { code: string; message: string } {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '').toLowerCase()
      : '';
  const rawMessage = error instanceof Error ? error.message : String(error ?? '');

  // Unwrap JSON-encoded FirestoreErrorInfo if already wrapped by handleFirestoreError
  try {
    const parsed = JSON.parse(rawMessage) as ParsedFirestoreErrorPayload;
    if (typeof parsed?.error === 'string') {
      return { code, message: parsed.error.toLowerCase() };
    }
  } catch {
    // Plain message
  }

  return { code, message: rawMessage.toLowerCase() };
}

export function isFirestoreOfflineError(error: unknown): boolean {
  const { code, message } = extractRawErrorText(error);
  if (code === 'unavailable' || code === 'deadline-exceeded') {
    return true;
  }
  return (
    message.includes('client is offline') ||
    message.includes('could not reach cloud firestore backend') ||
    message.includes('network-request-failed') ||
    message.includes('failed to fetch') ||
    message.includes("backend didn't respond") ||
    message.includes('unavailable')
  );
}

export function isFirestorePermissionError(error: unknown): boolean {
  const { code, message } = extractRawErrorText(error);
  return (
    code === 'permission-denied' ||
    message.includes('missing or insufficient permissions') ||
    message.includes('permission_denied')
  );
}

export function isFirestoreInternalAssertionError(error: unknown): boolean {
  const { message } = extractRawErrorText(error);
  return message.includes('internal assertion failed') || message.includes('unexpected state (id:');
}

export function formatUserFacingFirestoreError(
  err: Error | null,
  fallbackText: string
): string {
  if (!err && !fallbackText) return '';
  const raw = err?.message ?? fallbackText;
  if (!raw) return '';

  let parsed: ParsedFirestoreErrorPayload | null = null;
  try {
    const obj = JSON.parse(raw) as ParsedFirestoreErrorPayload;
    if (obj && typeof obj.error === 'string') {
      parsed = obj;
    }
  } catch {
    // plain message
  }

  const innerMsg = parsed?.error ?? raw;
  const innerLower = innerMsg.toLowerCase();

  if (isFirestoreOfflineError(err ?? innerMsg)) {
    return 'Koneksi ke server cloud sedang terganggu sementara. Data Anda tetap aman tersimpan di perangkat dan akan tersinkron otomatis saat koneksi stabil.';
  }

  if (isFirestoreInternalAssertionError(err ?? innerMsg)) {
    return 'Sesi sinkronisasi cloud perlu disegarkan. Data Anda aman tersimpan di perangkat — silakan muat ulang halaman untuk melanjutkan sinkronisasi.';
  }

  if (innerLower.includes('quota exceeded') || innerLower.includes('resource-exhausted')) {
    return 'Batas kuota harian database cloud tercapai. Data sementara disimpan di perangkat Anda dan kuota akan pulih otomatis pada hari berikutnya.';
  }

  if (parsed?.error) {
    const diagSuffix = isFirestorePermissionError(err ?? innerMsg)
      ? formatCompactPermissionDiag(parsed.diagnostic)
      : '';
    return `Operasi ${parsed.operationType ?? 'database'} ditolak (${parsed.path ?? 'Firestore'}): ${parsed.error}${diagSuffix}`;
  }

  return raw;
}
