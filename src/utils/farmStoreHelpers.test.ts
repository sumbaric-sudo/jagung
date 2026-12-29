import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_WEATHER,
  LOCATION_FLAG_PREFIX,
  STORAGE_KEY_PREFIX,
  getFreshEmptyState,
  getInitialState,
  getLocationFlagKey,
  getStorageKeyForUid,
  makeUniqueId,
  mergeById,
} from '../store/farmStoreHelpers';

describe('farmStoreHelpers', () => {
  it('builds scoped localStorage keys only when uid is provided', () => {
    assert.equal(getStorageKeyForUid(null), null);
    assert.equal(getStorageKeyForUid(undefined), null);
    assert.equal(getStorageKeyForUid(''), null);
    assert.equal(getStorageKeyForUid('uid-123'), `${STORAGE_KEY_PREFIX}_uid-123`);

    assert.equal(getLocationFlagKey(null), null);
    assert.equal(getLocationFlagKey('uid-123'), `${LOCATION_FLAG_PREFIX}_uid-123`);
  });

  it('generates distinct prefixed IDs sequentially', () => {
    const first = makeUniqueId('blk');
    const second = makeUniqueId('blk');
    assert.match(first, /^blk-\d+-\d+-[a-z0-9]+$/);
    assert.match(second, /^blk-\d+-\d+-[a-z0-9]+$/);
    assert.notEqual(first, second);
  });

  it('merges arrays by id while keeping preferred entries first', () => {
    const preferred = [
      { id: 'b', value: 'new-b' },
      { id: 'c', value: 'new-c' },
    ];
    const existing = [
      { id: 'a', value: 'old-a' },
      { id: 'b', value: 'old-b' },
    ];
    assert.deepEqual(mergeById(preferred, existing), [
      { id: 'b', value: 'new-b' },
      { id: 'c', value: 'new-c' },
      { id: 'a', value: 'old-a' },
    ]);
  });

  it('creates clean empty farm state defaults', () => {
    const state = getFreshEmptyState();
    assert.equal(state.role, 'farmer_binaan');
    assert.equal(state.farmerMode, 'sederhana');
    assert.equal(state.activeTab, 'beranda');
    assert.equal(state.selectedBlockId, '');
    assert.deepEqual(state.ownedBlockIds, []);
    assert.deepEqual(state.blocks, []);
    assert.deepEqual(state.harvests, []);
    assert.deepEqual(state.fertilizations, []);
    assert.deepEqual(state.cashbook, []);
    assert.deepEqual(state.diagnostics, []);
    assert.deepEqual(state.outbox, []);
    assert.deepEqual(state.weather, DEFAULT_WEATHER);
  });

  it('falls back to fresh empty state in non-browser environment', () => {
    const state = getInitialState('uid-abc');
    assert.equal(state.role, 'farmer_binaan');
    assert.equal(state.selectedBlockId, '');
    assert.deepEqual(state.blocks, []);
  });
});
