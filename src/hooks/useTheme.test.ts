import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APP_THEMES,
  getNextTheme,
  getNextThemeMode,
  getThemeOption,
  resolveStoredTheme,
  resolveStoredThemeMode,
} from './useTheme';

test('APP_THEMES defines 3 unique creative themes with both light and dark meta colors', () => {
  assert.equal(APP_THEMES.length, 3);
  const ids = APP_THEMES.map((t) => t.id);
  assert.deepEqual(ids, ['ladang', 'senja', 'malam']);

  for (const theme of APP_THEMES) {
    assert.ok(theme.metaThemeColors.light.startsWith('#'));
    assert.ok(theme.metaThemeColors.dark.startsWith('#'));
    assert.equal(theme.swatches.light.length, 3);
    assert.equal(theme.swatches.dark.length, 3);
    assert.ok(theme.concept.length > 0);
    assert.ok(theme.layoutLabel.length > 0);
  }
});

test('resolveStoredTheme maps valid keys, legacy aliases, and invalid defaults cleanly', () => {
  assert.equal(resolveStoredTheme('ladang'), 'ladang');
  assert.equal(resolveStoredTheme('senja'), 'senja');
  assert.equal(resolveStoredTheme('malam'), 'malam');
  assert.equal(resolveStoredTheme('dark'), 'malam');
  assert.equal(resolveStoredTheme('light'), 'ladang');
  assert.equal(resolveStoredTheme(null), 'ladang');
  assert.equal(resolveStoredTheme('unknown'), 'ladang');
});

test('resolveStoredThemeMode respects explicit mode and migrates legacy theme values', () => {
  assert.equal(resolveStoredThemeMode('dark', 'ladang'), 'dark');
  assert.equal(resolveStoredThemeMode('light', 'malam'), 'light');
  assert.equal(resolveStoredThemeMode(null, 'dark'), 'dark');
  assert.equal(resolveStoredThemeMode(null, 'malam'), 'dark');
  assert.equal(resolveStoredThemeMode(null, 'senja'), 'light');
  assert.equal(resolveStoredThemeMode(null, 'light'), 'light');
  assert.equal(resolveStoredThemeMode(null, null), 'light');
  assert.equal(resolveStoredThemeMode('invalid', 'ladang'), 'light');
});

test('getNextTheme and getNextThemeMode cycle predictably', () => {
  assert.equal(getNextTheme('ladang'), 'senja');
  assert.equal(getNextTheme('senja'), 'malam');
  assert.equal(getNextTheme('malam'), 'ladang');
  assert.equal(getNextThemeMode('light'), 'dark');
  assert.equal(getNextThemeMode('dark'), 'light');
});

test('getThemeOption returns exact option or default ladang fallback', () => {
  assert.equal(getThemeOption('senja').label, 'Panen Senja');
  assert.equal(getThemeOption('malam').label, 'Radar Malam');
  assert.equal(getThemeOption('ladang').label, 'Pagi Ladang');
});
