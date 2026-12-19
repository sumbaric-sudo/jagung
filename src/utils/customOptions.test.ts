import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateCustomSpacingPopulation,
  clampCustomAutoLockMinutes,
  clampCustomNutrientPct,
  clampCustomRendemenPct,
  computeCustomSingleFertilizerConversion,
  formatCustomCashDescription,
  formatTaggedNote,
} from './customOptions';

test('calculateCustomSpacingPopulation computes real plants/ha and nearest schema enum', () => {
  const res = calculateCustomSpacingPopulation(1.5, 80, 25, 1);
  assert.ok(res);
  assert.equal(res.plantsPerHa, 50000);
  assert.equal(res.totalPlants, 75000);
  assert.equal(res.nearestEnum, '75x25');

  const doubleSeed = calculateCustomSpacingPopulation(1, 100, 40, 2);
  assert.ok(doubleSeed);
  assert.equal(doubleSeed.plantsPerHa, 50000);
  assert.equal(doubleSeed.totalPlants, 50000);

  assert.equal(calculateCustomSpacingPopulation(1, 0, 20, 1), null);
});

test('clampCustomRendemenPct and clampCustomNutrientPct enforce safe bounds', () => {
  assert.equal(clampCustomRendemenPct(72.5), 72.5);
  assert.equal(clampCustomRendemenPct(150), 100);
  assert.equal(clampCustomRendemenPct(2), 10);
  assert.equal(clampCustomRendemenPct(Number.NaN, 78), 78);

  assert.equal(clampCustomNutrientPct(16), 16);
  assert.equal(clampCustomNutrientPct(120), 100);
  assert.equal(clampCustomNutrientPct(-5), 0);
});

test('formatTaggedNote and formatCustomCashDescription preserve real custom labels safely', () => {
  const note = formatTaggedNote(
    [
      { label: 'Pupuk', value: 'KNO3 Putih' },
      { label: 'Kemasan', value: '25 kg/sak' },
    ],
    'Dibeli di Kios Sumber Tani'
  );
  assert.equal(note, '[Pupuk: KNO3 Putih] [Kemasan: 25 kg/sak] Dibeli di Kios Sumber Tani');

  assert.equal(
    formatTaggedNote([{ label: 'A', value: 'x'.repeat(600) }], 'tail', 120).length,
    120
  );

  assert.equal(
    formatCustomCashDescription('Sewa Lahan', 'Kontrak 1 musim'),
    '[Sewa Lahan] Kontrak 1 musim'
  );
  assert.equal(
    formatCustomCashDescription('Sewa Lahan', '[Sewa Lahan] Kontrak 1 musim'),
    '[Sewa Lahan] Kontrak 1 musim'
  );
});

test('clampCustomAutoLockMinutes and computeCustomSingleFertilizerConversion work accurately', () => {
  assert.equal(clampCustomAutoLockMinutes(10), 10);
  assert.equal(clampCustomAutoLockMinutes(0), 1);
  assert.equal(clampCustomAutoLockMinutes(500), 120);

  const conv = computeCustomSingleFertilizerConversion({
    sourceKg: 100,
    sourcePct: 46,
    targetPct: 21,
    targetSackKg: 50,
  });
  assert.equal(conv.pureNutrientKg, 46);
  assert.equal(conv.targetKg, 219);
  assert.equal(conv.targetSacks, 4.38);
});
