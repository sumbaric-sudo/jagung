import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { resolveStoredTheme } from './useTheme.ts';

describe('useTheme.resolveStoredTheme', () => {
  it('defaults to light mode when storage is empty or null', () => {
    assert.equal(resolveStoredTheme(null), 'light');
    assert.equal(resolveStoredTheme(undefined), 'light');
    assert.equal(resolveStoredTheme(''), 'light');
  });

  it('returns dark mode only when explicitly stored as dark', () => {
    assert.equal(resolveStoredTheme('dark'), 'dark');
    assert.equal(resolveStoredTheme('light'), 'light');
    assert.equal(resolveStoredTheme('system'), 'light');
    assert.equal(resolveStoredTheme('invalid'), 'light');
  });
});
