export interface ParsedFirestoreErrorPayload {
  error?: string;
  operationType?: string;
  path?: string | null;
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
    return `Operasi ${parsed.operationType ?? 'database'} ditolak (${parsed.path ?? 'Firestore'}): ${parsed.error}`;
  }

  return raw;
}
