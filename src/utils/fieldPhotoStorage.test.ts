import assert from 'node:assert/strict';
import test from 'node:test';
import {
  deleteFieldPhoto,
  getFieldPhoto,
  getStoredPhotoStats,
  MAX_STORED_PHOTOS,
  migrateFieldPhotoWithStatus,
  saveFieldPhoto,
  saveFieldPhotoWithStatus,
} from './fieldPhotoStorage';

const SAMPLE_JPEG_URL = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA==';

function installMockLocalStorage(opts?: { throwQuotaAfterWrites?: number }) {
  const store = new Map<string, string>();
  let writes = 0;

  const mockStorage: Storage = {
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
      writes += 1;
      if (
        opts?.throwQuotaAfterWrites !== undefined &&
        writes > opts.throwQuotaAfterWrites
      ) {
        const err = new Error('Storage quota exceeded');
        err.name = 'QuotaExceededError';
        throw err;
      }
      store.set(key, value);
    },
  };

  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    writable: true,
    value: { localStorage: mockStorage },
  });

  return mockStorage;
}

test('saveFieldPhotoWithStatus rejects 26th photo without silently evicting existing photos (BUG-05)', () => {
  installMockLocalStorage();

  for (let i = 1; i <= MAX_STORED_PHOTOS; i++) {
    const res = saveFieldPhotoWithStatus(`photo-${i}`, SAMPLE_JPEG_URL);
    assert.equal(res.ok, true);
    assert.equal(res.count, i);
  }

  // Attempting to save photo #26 must fail explicitly and preserve photo-1..25
  const overflow = saveFieldPhotoWithStatus('photo-26', SAMPLE_JPEG_URL);
  assert.equal(overflow.ok, false);
  assert.equal(overflow.quotaExceeded, true);
  assert.equal(overflow.count, MAX_STORED_PHOTOS);
  assert.ok(overflow.error && overflow.error.length > 0);
  assert.equal(saveFieldPhoto('photo-26', SAMPLE_JPEG_URL), false);

  // First photo was NOT evicted
  assert.equal(getFieldPhoto('photo-1'), SAMPLE_JPEG_URL);
  assert.equal(getFieldPhoto('photo-26'), null);
  assert.equal(getStoredPhotoStats().count, MAX_STORED_PHOTOS);

  // Overwriting an existing key still works at capacity
  const overwrite = saveFieldPhotoWithStatus('photo-1', SAMPLE_JPEG_URL);
  assert.equal(overwrite.ok, true);

  // Deleting one photo frees a slot cleanly
  const del = deleteFieldPhoto('photo-1');
  assert.equal(del.ok, true);
  assert.equal(del.count, MAX_STORED_PHOTOS - 1);
  assert.equal(saveFieldPhoto('photo-26', SAMPLE_JPEG_URL), true);
});

test('saveFieldPhotoWithStatus returns false and preserves existing photos on QuotaExceededError (BUG-05)', () => {
  installMockLocalStorage({ throwQuotaAfterWrites: 2 });

  assert.equal(saveFieldPhotoWithStatus('p-1', SAMPLE_JPEG_URL).ok, true);
  assert.equal(saveFieldPhotoWithStatus('p-2', SAMPLE_JPEG_URL).ok, true);

  // 3rd write throws QuotaExceededError
  const failed = saveFieldPhotoWithStatus('p-3', SAMPLE_JPEG_URL);
  assert.equal(failed.ok, false);
  assert.equal(failed.quotaExceeded, true);
  assert.equal(failed.count, 2);
  assert.ok(failed.error && /kuota/i.test(failed.error));

  // Existing photos p-1 and p-2 remain intact!
  assert.equal(getFieldPhoto('p-1'), SAMPLE_JPEG_URL);
  assert.equal(getFieldPhoto('p-2'), SAMPLE_JPEG_URL);
  assert.equal(getFieldPhoto('p-3'), null);
});

test('migrateFieldPhotoWithStatus moves draft key atomically and preserves source if storage write fails', () => {
  installMockLocalStorage({ throwQuotaAfterWrites: 1 });

  assert.equal(saveFieldPhotoWithStatus('draft-1', SAMPLE_JPEG_URL).ok, true);

  // Next write throws QuotaExceededError — migration fails explicitly, draft remains intact
  const failedMigrate = migrateFieldPhotoWithStatus('draft-1', 'report-1');
  assert.equal(failedMigrate.ok, false);
  assert.equal(getFieldPhoto('draft-1'), SAMPLE_JPEG_URL);
  assert.equal(getFieldPhoto('report-1'), null);

  // Normal migration succeeds
  installMockLocalStorage();
  saveFieldPhotoWithStatus('draft-2', SAMPLE_JPEG_URL);
  const okMigrate = migrateFieldPhotoWithStatus('draft-2', 'report-2');
  assert.equal(okMigrate.ok, true);
  assert.equal(getFieldPhoto('draft-2'), null);
  assert.equal(getFieldPhoto('report-2'), SAMPLE_JPEG_URL);
});
