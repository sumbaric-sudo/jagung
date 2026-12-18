export type AppLockMethod = 'pin' | 'fingerprint' | 'face_id';
export type AutoLockMinutes = 0 | 1 | 5 | 15;

export interface StoredAppLockConfig {
  version: 1;
  enabled: boolean;
  preferredMethod: AppLockMethod;
  pinSalt: string;
  pinHash: string;
  biometricCredentialId?: string;
  biometricMethod?: 'fingerprint' | 'face_id';
  autoLockMinutes: AutoLockMinutes;
  failedAttempts: number;
  lockedUntil: number;
  updatedAt: string;
}

const APP_LOCK_STORAGE_PREFIX = 'jagung_pintar_app_lock_v1';
const PBKDF2_ITERATIONS = 100_000;
const PIN_REGEX = /^\d{4}$/;
const HEX_REGEX = /^[0-9a-f]+$/i;
const VALID_AUTO_LOCK_MINUTES: AutoLockMinutes[] = [0, 1, 5, 15];

export const MAX_PIN_ATTEMPTS_BEFORE_LOCKOUT = 5;
export const LOCKOUT_BASE_SECONDS = 30;
export const LOCKOUT_EXTENDED_SECONDS = 60;

export function getAppLockStorageKey(uid: string): string {
  return `${APP_LOCK_STORAGE_PREFIX}_${uid}`;
}

export function isValidFourDigitPin(pin: string): boolean {
  return PIN_REGEX.test(pin);
}

export function sanitizePinInput(value: string): string {
  return value.replace(/\D/g, '').slice(0, 4);
}

export function normalizeAutoLockMinutes(val: unknown): AutoLockMinutes {
  if (typeof val === 'number' && VALID_AUTO_LOCK_MINUTES.includes(val as AutoLockMinutes)) {
    return val as AutoLockMinutes;
  }
  return 5;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array {
  if (!HEX_REGEX.test(hex) || hex.length % 2 !== 0) {
    return new Uint8Array(0);
  }
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function getCryptoSubtle(): SubtleCrypto {
  if (typeof globalThis.crypto === 'undefined' || !globalThis.crypto.subtle) {
    throw new Error('Perangkat atau konteks browser tidak mendukung enkripsi Web Crypto.');
  }
  return globalThis.crypto.subtle;
}

export function generateSaltHex(byteLen = 16): string {
  if (typeof globalThis.crypto === 'undefined' || !globalThis.crypto.getRandomValues) {
    throw new Error('Generator acak kriptografis tidak tersedia pada perangkat ini.');
  }
  const bytes = new Uint8Array(byteLen);
  globalThis.crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

export async function hashPinWithSalt(
  pin: string,
  providedSaltHex?: string
): Promise<{ salt: string; hash: string }> {
  if (!isValidFourDigitPin(pin)) {
    throw new Error('PIN harus terdiri dari tepat 4 angka.');
  }
  const saltHex =
    providedSaltHex && HEX_REGEX.test(providedSaltHex) && providedSaltHex.length >= 16
      ? providedSaltHex
      : generateSaltHex(16);

  const subtle = getCryptoSubtle();
  const encoder = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    'raw',
    encoder.encode(pin),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );

  const saltBytes = hexToBytes(saltHex);
  const derivedBits = await subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer.slice(saltBytes.byteOffset, saltBytes.byteOffset + saltBytes.byteLength) as ArrayBuffer,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );

  return {
    salt: saltHex,
    hash: bytesToHex(new Uint8Array(derivedBits)),
  };
}

export async function verifyPinHash(
  pin: string,
  saltHex: string,
  expectedHashHex: string
): Promise<boolean> {
  if (!isValidFourDigitPin(pin)) return false;
  if (!HEX_REGEX.test(saltHex) || !HEX_REGEX.test(expectedHashHex)) return false;
  try {
    const derived = await hashPinWithSalt(pin, saltHex);
    return timingSafeEqualHex(derived.hash, expectedHashHex);
  } catch {
    return false;
  }
}

function getLocalStorageSafely(): Storage | null {
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      return globalThis.localStorage;
    }
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function readAppLockConfig(uid: string): StoredAppLockConfig | null {
  if (!uid) return null;
  const storage = getLocalStorageSafely();
  if (!storage) return null;
  try {
    const raw = storage.getItem(getAppLockStorageKey(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredAppLockConfig>;
    if (
      parsed.version !== 1 ||
      typeof parsed.enabled !== 'boolean' ||
      (parsed.preferredMethod !== 'pin' &&
        parsed.preferredMethod !== 'fingerprint' &&
        parsed.preferredMethod !== 'face_id') ||
      typeof parsed.pinSalt !== 'string' ||
      !HEX_REGEX.test(parsed.pinSalt) ||
      typeof parsed.pinHash !== 'string' ||
      !HEX_REGEX.test(parsed.pinHash)
    ) {
      return null;
    }
    return {
      version: 1,
      enabled: parsed.enabled,
      preferredMethod: parsed.preferredMethod,
      pinSalt: parsed.pinSalt,
      pinHash: parsed.pinHash,
      biometricCredentialId:
        typeof parsed.biometricCredentialId === 'string' && parsed.biometricCredentialId.length > 0
          ? parsed.biometricCredentialId
          : undefined,
      biometricMethod:
        parsed.biometricMethod === 'fingerprint' || parsed.biometricMethod === 'face_id'
          ? parsed.biometricMethod
          : undefined,
      autoLockMinutes: normalizeAutoLockMinutes(parsed.autoLockMinutes),
      failedAttempts:
        typeof parsed.failedAttempts === 'number' && parsed.failedAttempts >= 0
          ? Math.floor(parsed.failedAttempts)
          : 0,
      lockedUntil:
        typeof parsed.lockedUntil === 'number' && Number.isFinite(parsed.lockedUntil)
          ? parsed.lockedUntil
          : 0,
      updatedAt:
        typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function writeAppLockConfig(uid: string, config: StoredAppLockConfig): void {
  if (!uid) return;
  const storage = getLocalStorageSafely();
  if (!storage) return;
  storage.setItem(getAppLockStorageKey(uid), JSON.stringify(config));
}

export function clearAppLockConfig(uid: string): void {
  if (!uid) return;
  const storage = getLocalStorageSafely();
  if (!storage) return;
  storage.removeItem(getAppLockStorageKey(uid));
}

export function getLockoutRemainingSeconds(
  config: StoredAppLockConfig | null,
  nowMs = Date.now()
): number {
  if (!config || !config.lockedUntil || config.lockedUntil <= nowMs) return 0;
  return Math.ceil((config.lockedUntil - nowMs) / 1000);
}

export function registerFailureAttempt(
  uid: string,
  nowMs = Date.now()
): { config: StoredAppLockConfig | null; lockedSecondsRemaining: number } {
  const existing = readAppLockConfig(uid);
  if (!existing) {
    return { config: null, lockedSecondsRemaining: 0 };
  }
  const nextFailures = existing.failedAttempts + 1;
  let nextLockedUntil = existing.lockedUntil;
  if (nextFailures >= MAX_PIN_ATTEMPTS_BEFORE_LOCKOUT) {
    const durationSec =
      nextFailures >= MAX_PIN_ATTEMPTS_BEFORE_LOCKOUT + 3
        ? LOCKOUT_EXTENDED_SECONDS
        : LOCKOUT_BASE_SECONDS;
    nextLockedUntil = Math.max(nextLockedUntil, nowMs + durationSec * 1000);
  }
  const updated: StoredAppLockConfig = {
    ...existing,
    failedAttempts: nextFailures,
    lockedUntil: nextLockedUntil,
    updatedAt: new Date(nowMs).toISOString(),
  };
  writeAppLockConfig(uid, updated);
  return {
    config: updated,
    lockedSecondsRemaining: getLockoutRemainingSeconds(updated, nowMs),
  };
}

export function resetFailureAttempts(
  uid: string,
  nowMs = Date.now()
): StoredAppLockConfig | null {
  const existing = readAppLockConfig(uid);
  if (!existing) return null;
  if (existing.failedAttempts === 0 && existing.lockedUntil === 0) {
    return existing;
  }
  const updated: StoredAppLockConfig = {
    ...existing,
    failedAttempts: 0,
    lockedUntil: 0,
    updatedAt: new Date(nowMs).toISOString(),
  };
  writeAppLockConfig(uid, updated);
  return updated;
}

export function shouldAutoLock(
  lastActiveMs: number,
  autoLockMinutes: AutoLockMinutes,
  nowMs = Date.now()
): boolean {
  if (autoLockMinutes <= 0) return false;
  return nowMs - lastActiveMs >= autoLockMinutes * 60 * 1000;
}

function bufferToBase64Url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBuffer(base64Url: string): ArrayBuffer {
  const padLen = (4 - (base64Url.length % 4)) % 4;
  const base64 = (base64Url + '='.repeat(padLen)).replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export interface BiometricSupportInfo {
  available: boolean;
  reason?: string;
}

export async function detectBiometricSupport(): Promise<BiometricSupportInfo> {
  if (typeof window === 'undefined') {
    return { available: false, reason: 'Lingkungan browser tidak terdeteksi.' };
  }
  if (!window.isSecureContext) {
    return {
      available: false,
      reason: 'Sensor biometrik hanya aktif pada koneksi aman (HTTPS).',
    };
  }
  if (typeof window.PublicKeyCredential === 'undefined' || !navigator.credentials) {
    return {
      available: false,
      reason: 'Browser perangkat ini belum mendukung autentikasi biometrik WebAuthn.',
    };
  }
  try {
    const hasPlatform =
      await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    if (!hasPlatform) {
      return {
        available: false,
        reason:
          'Sensor Face ID / Sidik Jari belum aktif di perangkat ini. Gunakan PIN 4 Digit sebagai kunci utama.',
      };
    }
    return { available: true };
  } catch {
    return {
      available: false,
      reason: 'Sensor biometrik tidak dapat diakses pada mode browser saat ini.',
    };
  }
}

function formatWebAuthnError(err: unknown, method: 'fingerprint' | 'face_id'): string {
  const label = method === 'face_id' ? 'Face ID' : 'Sidik Jari';
  const name = err instanceof DOMException || err instanceof Error ? err.name : '';
  const msg = err instanceof Error ? err.message : '';
  if (name === 'NotAllowedError') {
    if (/permissions policy|not enabled|iframe|cross-origin/i.test(msg)) {
      return `${label} diblokir oleh jendela pratinjau (iframe). Buka aplikasi langsung di browser perangkat / PWA, atau gunakan PIN 4 Digit.`;
    }
    return `Verifikasi ${label} dibatalkan atau belum mendapat izin perangkat. Silakan coba lagi atau gunakan PIN 4 Digit.`;
  }
  if (name === 'SecurityError') {
    return `Domain atau konteks saat ini belum mendukung pendaftaran ${label}. Gunakan PIN 4 Digit atau buka di PWA perangkat.`;
  }
  if (name === 'NotSupportedError' || name === 'InvalidStateError') {
    return `Perangkat belum memiliki kunci biometrik ${label} yang aktif. Aktifkan biometrik di pengaturan HP atau gunakan PIN 4 Digit.`;
  }
  return `Gagal memverifikasi ${label}. Silakan gunakan PIN 4 Digit cadangan.`;
}

export async function registerBiometricCredential(params: {
  uid: string;
  displayName: string;
  email: string;
  method: 'fingerprint' | 'face_id';
}): Promise<{ ok: true; credentialId: string } | { ok: false; error: string }> {
  const support = await detectBiometricSupport();
  if (!support.available) {
    return { ok: false, error: support.reason || 'Biometrik perangkat tidak tersedia.' };
  }

  try {
    const challenge = new Uint8Array(32);
    window.crypto.getRandomValues(challenge);
    const userIdBytes = new TextEncoder().encode(params.uid).slice(0, 64);

    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: {
          name: 'Jagung Pintar',
        },
        user: {
          id: userIdBytes,
          name: params.email || params.uid,
          displayName: params.displayName || 'Petani Jagung Pintar',
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          residentKey: 'preferred',
          userVerification: 'required',
        },
        timeout: 60_000,
        attestation: 'none',
      },
    })) as PublicKeyCredential | null;

    if (!credential || !credential.rawId) {
      return {
        ok: false,
        error: 'Pendaftaran sensor biometrik dibatalkan sebelum selesai.',
      };
    }

    return {
      ok: true,
      credentialId: bufferToBase64Url(credential.rawId),
    };
  } catch (err) {
    return {
      ok: false,
      error: formatWebAuthnError(err, params.method),
    };
  }
}

export async function verifyBiometricCredential(
  credentialIdBase64Url: string,
  method: 'fingerprint' | 'face_id'
): Promise<{ ok: true } | { ok: false; error: string }> {
  const support = await detectBiometricSupport();
  if (!support.available) {
    return { ok: false, error: support.reason || 'Biometrik tidak tersedia.' };
  }
  try {
    const challenge = new Uint8Array(32);
    window.crypto.getRandomValues(challenge);
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [
          {
            type: 'public-key',
            id: base64UrlToBuffer(credentialIdBase64Url),
            transports: ['internal'],
          },
        ],
        userVerification: 'required',
        timeout: 60_000,
      },
    });
    if (!assertion) {
      return { ok: false, error: 'Verifikasi biometrik tidak selesai.' };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: formatWebAuthnError(err, method),
    };
  }
}
