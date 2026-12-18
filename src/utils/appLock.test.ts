import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearAppLockConfig,
  getLockoutRemainingSeconds,
  hashPinWithSalt,
  isValidFourDigitPin,
  MAX_PIN_ATTEMPTS_BEFORE_LOCKOUT,
  readAppLockConfig,
  registerFailureAttempt,
  resetFailureAttempts,
  sanitizePinInput,
  shouldAutoLock,
  verifyPinHash,
  writeAppLockConfig,
} from './appLock';

function installMemoryLocalStorage() {
  const store = new Map<string, string>();
  const mockStorage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
  return store;
}

test('isValidFourDigitPin and sanitizePinInput enforce exact 4 numeric digits', () => {
  assert.equal(isValidFourDigitPin('0429'), true);
  assert.equal(isValidFourDigitPin('1234'), true);
  assert.equal(isValidFourDigitPin('123'), false);
  assert.equal(isValidFourDigitPin('12345'), false);
  assert.equal(isValidFourDigitPin('12ab'), false);
  assert.equal(sanitizePinInput('1a2-3 456'), '1234');
});

test('hashPinWithSalt & verifyPinHash hash securely with random salt and never store plaintext PIN', async () => {
  const first = await hashPinWithSalt('2580');
  const second = await hashPinWithSalt('2580');

  assert.notEqual(first.salt, second.salt);
  assert.notEqual(first.hash, second.hash);
  assert.ok(first.hash.length === 64);
  assert.equal(first.hash.includes('2580'), false);

  assert.equal(await verifyPinHash('2580', first.salt, first.hash), true);
  assert.equal(await verifyPinHash('2581', first.salt, first.hash), false);
  assert.equal(await verifyPinHash('258', first.salt, first.hash), false);
});

test('per-UID storage isolation, failure lockout, and reset work accurately', async () => {
  installMemoryLocalStorage();
  const uidA = 'farmer_uid_a';
  const uidB = 'farmer_uid_b';
  const hashed = await hashPinWithSalt('4719');

  writeAppLockConfig(uidA, {
    version: 1,
    enabled: true,
    preferredMethod: 'fingerprint',
    pinSalt: hashed.salt,
    pinHash: hashed.hash,
    biometricMethod: 'fingerprint',
    autoLockMinutes: 5,
    failedAttempts: 0,
    lockedUntil: 0,
    updatedAt: '2026-12-18T00:00:00.000Z',
  });

  // Farmer B remains unaffected
  assert.equal(readAppLockConfig(uidB), null);
  const loaded = readAppLockConfig(uidA);
  assert.ok(loaded);
  assert.equal(loaded.preferredMethod, 'fingerprint');
  assert.equal(loaded.enabled, true);

  const t0 = 1_700_000_000_000;
  for (let i = 1; i < MAX_PIN_ATTEMPTS_BEFORE_LOCKOUT; i++) {
    const res = registerFailureAttempt(uidA, t0 + i * 100);
    assert.equal(res.lockedSecondsRemaining, 0);
  }
  const locked = registerFailureAttempt(uidA, t0 + 1000);
  assert.equal(locked.lockedSecondsRemaining, 30);
  assert.equal(getLockoutRemainingSeconds(locked.config, t0 + 10_000), 21);

  const cleared = resetFailureAttempts(uidA, t0 + 40_000);
  assert.ok(cleared);
  assert.equal(cleared.failedAttempts, 0);
  assert.equal(cleared.lockedUntil, 0);

  clearAppLockConfig(uidA);
  assert.equal(readAppLockConfig(uidA), null);
});

test('shouldAutoLock respects idle window and zero (manual/startup only)', () => {
  const t0 = 1_700_000_000_000;
  assert.equal(shouldAutoLock(t0, 0, t0 + 999_999), false);
  assert.equal(shouldAutoLock(t0, 5, t0 + 4 * 60_000), false);
  assert.equal(shouldAutoLock(t0, 5, t0 + 5 * 60_000), true);
});
