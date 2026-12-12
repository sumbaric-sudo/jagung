import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateFarmEconomics,
  calculatePrePlantingRab,
  simulateWetVsDrySale,
} from './economicsEngine';
import { calculateCornFertilizationPlan } from './agronomyEngine';
import type { BlockProfile } from '../types/agronomy';

const SAMPLE_BLOCK: BlockProfile = {
  id: 'blk-test-1',
  farmer_name: 'Pak Budi',
  village_name: 'Desa Sukamaju',
  farmer_group_code: 'KT-01',
  treatment_cohort: 'PERLAKUAN_BUDIDAYA_TERPADU',
  block_name: 'Petak Sawah Utara',
  area_ha: 1.5,
  planting_date: '2026-01-10',
  planting_spacing: '75x20',
  variety_type: 'hibrida',
  variety_code: 'BISI_18',
  variety_name: 'BISI-18 (Hibrida)',
  total_plants: 100000,
  soil_type: 'mineral_fertile',
  topography: 'flat',
  seed_status: 'certified',
  center_lat: null,
  center_lng: null,
  active_season: 1,
  created_at: '2026-01-10T00:00:00Z',
};

test('calculateFarmEconomics computes BEP, R/C, B/C, ROI accurately for profitable harvest', () => {
  const res = calculateFarmEconomics({
    totalIncomeIdr: 54_000_000,
    totalExpenseIdr: 27_000_000,
    dryGrainKg: 9_000,
    areaHa: 1.5,
  });

  assert.equal(res.hppPerKgDryIdr, 3000);
  assert.equal(res.avgPricePerKgDryIdr, 6000);
  assert.equal(res.bepPriceIdrPerKg, 3000);
  assert.equal(res.bepYieldKg, 4500);
  assert.equal(res.bepYieldTonHa, 3);
  assert.equal(res.rcRatio, 2);
  assert.equal(res.bcRatio, 1);
  assert.equal(res.roiPct, 100);
  assert.equal(res.marginPerHaIdr, 18_000_000);
  assert.equal(res.feasibilityStatus, 'LAYAK_UNTUNG');
});

test('calculateFarmEconomics handles zero-harvest growing season safely without NaN', () => {
  const res = calculateFarmEconomics({
    totalIncomeIdr: 0,
    totalExpenseIdr: 11_000_000,
    dryGrainKg: 0,
    areaHa: 1.0,
    referencePricePerKgIdr: 5500,
  });

  assert.equal(res.hppPerKgDryIdr, 0);
  assert.equal(res.bepYieldKg, 2000);
  assert.equal(res.bepYieldTonHa, 2);
  assert.equal(res.rcRatio, 0);
  assert.equal(res.feasibilityStatus, 'BELUM_PANEN');
});

test('calculateFarmEconomics flags unprofitable season accurately', () => {
  const res = calculateFarmEconomics({
    totalIncomeIdr: 12_000_000,
    totalExpenseIdr: 15_000_000,
    dryGrainKg: 3_000,
    areaHa: 1.0,
  });

  assert.equal(res.rcRatio, 0.8);
  assert.equal(res.bcRatio, -0.2);
  assert.equal(res.roiPct, -20);
  assert.equal(res.feasibilityStatus, 'RUGI_EVALUASI');
});

test('simulateWetVsDrySale recommends JEMUR_14 when dry 14% net beats wet sale', () => {
  const res = simulateWetVsDrySale({
    wetWeightKg: 5000,
    wetMoisturePct: 26,
    harvestForm: 'pipilan',
    wetPricePerKgIdr: 4100,
    dry14PricePerKgIdr: 5600,
    dryingShellingCostPerKgWetIdr: 300,
    extraTransportIdr: 200_000,
  });

  // 5000 * (74/86) = 4302.3 kg dry 14%
  assert.equal(res.dry14EquivalentKg, 4302.3);
  assert.equal(res.wetGrossRevenueIdr, 20_500_000);
  assert.equal(res.totalDryingProcessCostIdr, 1_700_000);
  assert.ok(res.netAdvantageDryIdr > 1_500_000);
  assert.equal(res.recommendation, 'JEMUR_14');
});

test('simulateWetVsDrySale recommends JUAL_BASAH when wet price is high relative to dry price', () => {
  const res = simulateWetVsDrySale({
    wetWeightKg: 4000,
    wetMoisturePct: 30,
    harvestForm: 'tongkol_kupas',
    wetPricePerKgIdr: 3800,
    dry14PricePerKgIdr: 5200,
    dryingShellingCostPerKgWetIdr: 400,
    extraTransportIdr: 250_000,
  });

  assert.ok(res.netAdvantageDryIdr < -50_000);
  assert.equal(res.recommendation, 'JUAL_BASAH');
  assert.ok(res.minDry14PriceToBeatWetIdr > 5200);
});

test('calculatePrePlantingRab scales seed, Balitsereal fertilizer plan, and BEP by area and preset', () => {
  const plan = calculateCornFertilizationPlan(SAMPLE_BLOCK, { referenceDate: '2026-01-15' });
  const subsidiRab = calculatePrePlantingRab({
    block: SAMPLE_BLOCK,
    plan,
    pricePreset: 'subsidi',
    seedPricePerKgIdr: 115_000,
    landPrepCostPerHaIdr: 1_800_000,
    laborCostPerHaIdr: 3_200_000,
    pestMaintenanceCostPerHaIdr: 1_200_000,
    targetSellingPricePerKgIdr: 5500,
  });
  const nonSubsidiRab = calculatePrePlantingRab({
    block: SAMPLE_BLOCK,
    plan,
    pricePreset: 'non_subsidi',
    seedPricePerKgIdr: 115_000,
    landPrepCostPerHaIdr: 1_800_000,
    laborCostPerHaIdr: 3_200_000,
    pestMaintenanceCostPerHaIdr: 1_200_000,
    targetSellingPricePerKgIdr: 5500,
  });

  assert.ok(subsidiRab.seedKgPerHa >= 16 && subsidiRab.seedKgPerHa <= 20);
  assert.equal(subsidiRab.seedKgBlock, Math.round(subsidiRab.seedKgPerHa * 1.5 * 10) / 10);
  assert.ok(nonSubsidiRab.fertilizerTotalIdr > subsidiRab.fertilizerTotalIdr);
  assert.ok(subsidiRab.totalRabPerHaIdr > 0);
  assert.ok(subsidiRab.breakEvenYieldTonHa > 1 && subsidiRab.breakEvenYieldTonHa < 6);
  assert.ok(subsidiRab.projectedRcRatio > 1.5);
});
