import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateSprayCalibration,
  computePracticalMeasure,
  getRecommendedSprayVolumeLHa,
} from './sprayCalibrationEngine.ts';

test('getRecommendedSprayVolumeLHa scales spray volume by corn growth stage', () => {
  assert.equal(getRecommendedSprayVolumeLHa('V1_V5').volumeLHa, 250);
  assert.equal(getRecommendedSprayVolumeLHa('V6_VT').volumeLHa, 400);
  assert.equal(getRecommendedSprayVolumeLHa('R1_R3').volumeLHa, 500);
});

test('calculateSprayCalibration converts ml/L label concentration into per-tank, practical measures, and total plot product', () => {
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
  // Practical measures for 24 ml: 1.6 sdm, 4.8 sdt, 2.4 cap10ml
  assert.equal(res.practicalPerTank.sdmExact, 1.6);
  assert.equal(res.practicalPerTank.sdtExact, 4.8);
  assert.equal(res.practicalPerTank.cap10mlExact, 2.4);
  assert.match(res.practicalPerTank.summary, /sdm/i);
  assert.match(res.practicalPerTank.summary, /tutup botol/i);
});

test('calculateSprayCalibration converts per-hectare solid dosage into per-tank and spoon measures accurately', () => {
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
  assert.equal(res.practicalPerTank.sdmExact, 2); // 20g / 10g = 2 sdm peres
  assert.equal(res.practicalPerTank.sdtExact, 5); // 20g / 4g = 5 sdt peres
  assert.equal(res.practicalPerTank.cap10mlExact, null);
});

test('computePracticalMeasure handles zero safely', () => {
  const zero = computePracticalMeasure(0, 'ml');
  assert.equal(zero.sdmExact, 0);
  assert.equal(zero.sdtExact, 0);
  assert.equal(zero.cap10mlExact, 0);
});
