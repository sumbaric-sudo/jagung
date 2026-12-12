import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateSprayCalibration,
  getRecommendedSprayVolumeLHa,
} from './sprayCalibrationEngine';

test('getRecommendedSprayVolumeLHa scales spray volume by corn growth stage', () => {
  assert.equal(getRecommendedSprayVolumeLHa('V1_V5').volumeLHa, 250);
  assert.equal(getRecommendedSprayVolumeLHa('V6_VT').volumeLHa, 400);
  assert.equal(getRecommendedSprayVolumeLHa('R1_R3').volumeLHa, 500);
});

test('calculateSprayCalibration converts ml/L label concentration into per-tank and total plot product', () => {
  const res = calculateSprayCalibration({
    areaHa: 1.5,
    tankVolumeL: 16,
    sprayVolumePerHaL: 400,
    doseMode: 'per_liter',
    doseValue: 1.5,
    unit: 'ml',
  });

  // 400 L/ha * 1.5 ha = 600 L water; 600 / 16 = 37.5 tanks -> 38 tanks rounded up
  assert.equal(res.totalWaterBlockL, 600);
  assert.equal(res.tanksNeededExact, 37.5);
  assert.equal(res.tanksNeededRoundedUp, 38);
  assert.equal(res.dosePerTank, 24); // 1.5 ml/L * 16 L = 24 ml
  assert.equal(res.totalProductBlock, 900); // 1.5 * 600 = 900 ml
  assert.equal(res.effectiveDosePerHa, 600);
});

test('calculateSprayCalibration converts per-hectare dosage into per-tank concentration accurately', () => {
  const res = calculateSprayCalibration({
    areaHa: 0.5,
    tankVolumeL: 16,
    sprayVolumePerHaL: 400,
    doseMode: 'per_ha',
    doseValue: 500,
    unit: 'gram',
  });

  // 500 g/ha / 400 L/ha = 1.25 g/L -> 20 g/tangki 16L -> 250 g for 0.5 ha
  assert.equal(res.effectiveConcentrationPerL, 1.25);
  assert.equal(res.dosePerTank, 20);
  assert.equal(res.totalProductBlock, 250);
  assert.equal(res.tanksNeededRoundedUp, 13); // 200 / 16 = 12.5 -> 13
});
