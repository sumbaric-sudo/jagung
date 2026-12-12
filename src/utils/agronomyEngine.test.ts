import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCornFertilizationPlan,
  calculateCornHst,
  checkFertilizerIncompatibility,
  classifyLand,
  convertSingleFertilizerByOption,
  convertToCompoundNpk,
  getCornPhase,
} from './agronomyEngine';
import {
  aggregateResearchMetrics,
  buildMonthlyChartData,
  calculateDryShelled14Kg,
  calculateHarvestPreview,
  computeBlockMetrics,
} from './farmMetrics';
import {
  evaluateHaraScreening,
  evaluateOptScreening,
} from './diagnosticEngine';
import {
  SEED_BLOCKS,
  SEED_CASHBOOK,
  SEED_DIAGNOSTICS,
  SEED_FERTILIZATIONS,
  SEED_HARVESTS,
} from '../data/seedData';
import {
  CORN_VARIETY_CATALOG,
  getVarietyCatalogItem,
} from '../data/fertilizerKnowledge';
import type { BlockProfile, FertilizationLog } from '../types/agronomy';

test('CORN_VARIETY_CATALOG includes researched active Indonesian corn varieties across all 4 categories with strengths & weaknesses', () => {
  assert.ok(CORN_VARIETY_CATALOG.length >= 25);
  const categories = new Set(CORN_VARIETY_CATALOG.map((item) => item.category));
  assert.ok(categories.has('hibrida'));
  assert.ok(categories.has('komposit'));
  assert.ok(categories.has('jagung_manis'));
  assert.ok(categories.has('jagung_pulut'));

  for (const variety of CORN_VARIETY_CATALOG) {
    assert.ok(variety.code.length > 0);
    assert.ok(variety.name.length > 0);
    assert.ok(variety.strengths.length >= 2, `${variety.code} must list strengths`);
    assert.ok(variety.weaknesses.length >= 2, `${variety.code} must list weaknesses`);
    assert.ok(variety.potentialTonHa > 0);
  }

  assert.equal(getVarietyCatalogItem('PIONEER_P32').category, 'hibrida');
  assert.equal(getVarietyCatalogItem('LAMURU').category, 'komposit');
  assert.equal(getVarietyCatalogItem('BONANZA_F1').category, 'jagung_manis');
  assert.equal(getVarietyCatalogItem('PULUT_URI_1').category, 'jagung_pulut');
});

test('classifyLand classifies corn land classes including PASANG_SURUT', () => {
  assert.equal(classifyLand('mineral_fertile', 'flat'), 'S1');
  assert.equal(classifyLand('pmk', 'undulating'), 'S2');
  assert.equal(classifyLand('sandy', 'flat'), 'S3');
  assert.equal(classifyLand('mineral_fertile', 'hilly'), 'S3');
  assert.equal(classifyLand('tidal_swamp', 'flat'), 'PASANG_SURUT');
});

test('calculateCornHst and getCornPhase compute accurate HST & vegetative/reproductive phases', () => {
  assert.equal(calculateCornHst('2026-03-01', '2026-03-01'), 0);
  assert.equal(calculateCornHst('2026-03-01', '2026-03-26'), 25);

  assert.equal(getCornPhase('2026-03-01', '2026-03-01').phaseCode, 'PRA_TANAM');
  assert.equal(getCornPhase('2026-03-01', '2026-03-16').phaseCode, 'V1_V5');
  assert.equal(getCornPhase('2026-03-01', '2026-03-31').phaseCode, 'V6_VT');
  assert.equal(getCornPhase('2026-03-01', '2026-05-05').phaseCode, 'R1_R3');
  assert.equal(getCornPhase('2026-03-01', '2026-06-05').phaseCode, 'R4_R6');
});

test('calculateCornFertilizationPlan handles 2x vs 3x splits, jagung_pulut, variety_code scaling, BWD/PUTK & K-Mg antagonism', () => {
  const hybridBlock: BlockProfile = {
    ...SEED_BLOCKS[0],
    variety_type: 'hibrida',
    variety_code: 'NK_7328_SUMO',
    soil_type: 'mineral_fertile',
    topography: 'flat',
    seed_status: 'certified',
    lab_correction: {
      bwdScore: 3.1,
      earLeafKPercent: 2.6,
      earLeafMgPercent: 0.16,
    },
  };

  const hybridPlan = calculateCornFertilizationPlan(hybridBlock, {
    referenceDate: '2026-03-26',
    applyLabCorrection: true,
  });
  assert.equal(hybridPlan.landClass, 'S1');
  assert.equal(hybridPlan.splitsPerSeason, 3);
  assert.equal(hybridPlan.isHypotheticalBlanket, false);
  assert.ok(hybridPlan.labAdjustmentNotes.some((n) => n.includes('BWD rendah')));
  assert.ok(hybridPlan.antagonismAlerts.some((a) => a.includes('Antagonisme K–Mg')));

  const kompositFlat: BlockProfile = {
    ...hybridBlock,
    variety_type: 'komposit',
    variety_code: 'LAMURU',
    seed_status: 'non_certified',
    lab_correction: undefined,
  };
  const kompositPlan = calculateCornFertilizationPlan(kompositFlat, {
    referenceDate: '2026-03-26',
  });
  assert.equal(kompositPlan.splitsPerSeason, 2);
  assert.equal(kompositPlan.isHypotheticalBlanket, true);
  assert.equal(kompositPlan.calibrationFactor, 0.75);
  assert.ok(kompositPlan.targetDryGrainTonHa < hybridPlan.targetDryGrainTonHa);

  const pulutFlat: BlockProfile = {
    ...hybridBlock,
    variety_type: 'jagung_pulut',
    variety_code: 'PULUT_URI_1',
    seed_status: 'certified',
    lab_correction: undefined,
  };
  const pulutPlan = calculateCornFertilizationPlan(pulutFlat, {
    referenceDate: '2026-03-26',
  });
  assert.equal(pulutPlan.splitsPerSeason, 2);
  const pulutUrea = pulutPlan.doses.find((d) => d.type === 'UREA')!.kgPerHaSeason;
  const hybridUrea = hybridPlan.doses.find((d) => d.type === 'UREA')!.kgPerHaSeason;
  assert.ok(pulutUrea < hybridUrea);
});

test('checkFertilizerIncompatibility enforces 21d HIGH_BLOCK Dolomit-Urea, 14d MEDIUM_WARN Dolomit-SP36, and 0d NO_PHYSICAL_MIX Urea+ZnSO4', () => {
  const dolomitLog: FertilizationLog[] = [
    {
      id: 'f-dol-1',
      block_id: 'blk-1',
      date: '2026-03-01',
      fertilizer_type: 'DOLOMIT',
      total_kg: 300,
      sacks_used: 6,
      fertilizer_cost_idr: 480000,
      labor_cost_idr: 150000,
      split_phase: 'Dasar (0–7 HST)',
      risk_override_confirmed: false,
    },
  ];

  // 10 days apart -> HIGH_BLOCK (min 21 days)
  const ureaConflict = checkFertilizerIncompatibility('UREA', '2026-03-11', dolomitLog);
  assert.equal(ureaConflict.hasConflict, true);
  assert.equal(ureaConflict.riskLevel, 'HIGH_BLOCK');
  assert.equal(ureaConflict.requiredMinGapDays, 21);

  // 21 days apart -> Safe
  const ureaSafe = checkFertilizerIncompatibility('UREA', '2026-03-22', dolomitLog);
  assert.equal(ureaSafe.hasConflict, false);

  // 7 days apart SP36 vs Dolomit -> MEDIUM_WARN (min 14 days)
  const sp36Conflict = checkFertilizerIncompatibility('SP36', '2026-03-08', dolomitLog);
  assert.equal(sp36Conflict.hasConflict, true);
  assert.equal(sp36Conflict.riskLevel, 'MEDIUM_WARN');
  assert.equal(sp36Conflict.requiredMinGapDays, 14);

  // 0 days apart Urea + ZnSO4 -> NO_PHYSICAL_MIX notice (not blocking)
  const znLog: FertilizationLog[] = [
    {
      id: 'f-zn-1',
      block_id: 'blk-1',
      date: '2026-03-22',
      fertilizer_type: 'ZNSO4',
      total_kg: 15,
      sacks_used: 1,
      fertilizer_cost_idr: 277500,
      labor_cost_idr: 50000,
      split_phase: 'Dasar (0–7 HST)',
      risk_override_confirmed: false,
    },
  ];
  const ureaZn = checkFertilizerIncompatibility('UREA', '2026-03-22', znLog);
  assert.equal(ureaZn.hasConflict, false);
  assert.equal(ureaZn.riskLevel, 'NO_PHYSICAL_MIX');
  assert.ok(ureaZn.noPhysicalMixNotices.some((n) => n.includes('NO_PHYSICAL_MIX')));
});

test('convertSingleFertilizerByOption converts Urea <-> ZA and SP-36 <-> TSP accurately and blocks cross-group', () => {
  const ureaToZa = convertSingleFertilizerByOption('UREA_46', 'ZA_21', 100);
  assert.equal(ureaToZa.isCompatibleGroup, true);
  assert.equal(ureaToZa.pureNutrientKg, 46);
  assert.equal(ureaToZa.targetKg, 219.05);

  const sp36ToTsp = convertSingleFertilizerByOption('SP36_36', 'TSP_46', 100);
  assert.equal(sp36ToTsp.isCompatibleGroup, true);
  assert.equal(sp36ToTsp.pureNutrientKg, 36);
  assert.equal(sp36ToTsp.targetKg, 78.26);

  const invalid = convertSingleFertilizerByOption('UREA_46', 'TSP_46', 100);
  assert.equal(invalid.isCompatibleGroup, false);
  assert.equal(invalid.targetKg, 0);
});

test('convertToCompoundNpk distinguishes NPK Phonska 15-10-12 Subsidi (50kg) vs Phonska Plus 15-15-15+9%S+0.2%Zn Non-Subsidi (25kg)', () => {
  const subsidiRes = convertToCompoundNpk(
    { ureaKg: 350, sp36Kg: 200, kclKg: 150 },
    'NPK_PHONSKA_15_10_12'
  );
  assert.equal(subsidiRes.limitingNutrient, 'P₂O₅');
  assert.equal(subsidiRes.npkKg, 720);
  assert.equal(subsidiRes.subsidyStatus, 'SUBSIDI');
  assert.equal(subsidiRes.sackWeightKg, 50);
  assert.ok(subsidiRes.suppliedByNpkKg.S > 0);
  assert.equal(subsidiRes.suppliedByNpkKg.Zn, 0);
  assert.equal(subsidiRes.topUpSingleKg.SP36, 0);
  assert.ok(subsidiRes.topUpSingleKg.UREA > 0);

  const plusRes = convertToCompoundNpk(
    { ureaKg: 350, sp36Kg: 200, kclKg: 150 },
    'NPK_PHONSKA_PLUS_15_15_15'
  );
  assert.equal(plusRes.subsidyStatus, 'NON_SUBSIDI');
  assert.equal(plusRes.sackWeightKg, 25);
  assert.ok(plusRes.suppliedByNpkKg.Zn > 0);
});

test('calculateDryShelled14Kg and calculateHarvestPreview apply SNI 14% moisture & form rendemen', () => {
  // 1000 kg pipilan at 14% KA -> exact 1000 kg
  assert.equal(calculateDryShelled14Kg(1000, 14, 'pipilan'), 1000);
  // 1000 kg pipilan at 26% KA -> 1000 * (74 / 86) = 860.5 kg
  assert.equal(calculateDryShelled14Kg(1000, 26, 'pipilan'), 860.5);
  // 1000 kg tongkol_kupas at 20% KA -> 1000 * 0.78 * (80 / 86) = 725.6 kg
  assert.equal(calculateDryShelled14Kg(1000, 20, 'tongkol_kupas'), 725.6);

  const preview = calculateHarvestPreview({
    grossWeightKg: 2000,
    moisturePct: 18,
    harvestForm: 'tongkol_klobot',
    pricePerKgIdr: 4200,
    plantingDate: '2026-01-01',
    harvestDate: '2026-04-16',
  });
  assert.ok(preview.dryShelled14Kg > 0 && preview.dryShelled14Kg < 2000);
  assert.equal(preview.grossRevenueIdr, 8400000);
  assert.equal(preview.hstAtHarvest, 105);
});

test('evaluateHaraScreening and evaluateOptScreening enforce red flags & required key signs', () => {
  // N screening with confirming checks -> VERIFIED_FIELD_SCREENING
  const haraOk = evaluateHaraScreening('N', [0, 1, 2], 'simple');
  assert.equal(haraOk.treatmentUnlocked, true);
  assert.equal(haraOk.gateTier, 'VERIFIED_FIELD_SCREENING');

  // N screening with red flag (flooding index 4) -> locks treatment even with positive checks
  const haraRedFlag = evaluateHaraScreening('N', [0, 1, 2, 4], 'simple');
  assert.equal(haraRedFlag.treatmentUnlocked, false);
  assert.ok(haraRedFlag.redScore > 0);

  // Bulai without required key sign (indices 2 and 3 only, requiredAny is [0, 1]) -> chemicalUnlocked false
  const bulaiNoKey = evaluateOptScreening('bulai', [2, 3], 'simple');
  assert.equal(bulaiNoKey.hasRequired, false);
  assert.equal(bulaiNoKey.chemicalUnlocked, false);

  // Bulai with key signs (0 & 1, weight 2 + 3 = 5 >= minSimple 5) -> chemicalUnlocked true
  const bulaiVerified = evaluateOptScreening('bulai', [0, 1], 'simple');
  assert.equal(bulaiVerified.hasRequired, true);
  assert.equal(bulaiVerified.chemicalUnlocked, true);
  assert.equal(bulaiVerified.gateTier, 'VERIFIED_FIELD_SCREENING');
});

test('computeBlockMetrics, buildMonthlyChartData, and aggregateResearchMetrics work across seed dataset', () => {
  const firstBlock = SEED_BLOCKS[0];
  const m = computeBlockMetrics(
    firstBlock,
    SEED_HARVESTS,
    SEED_FERTILIZATIONS,
    SEED_CASHBOOK,
    SEED_DIAGNOSTICS
  );
  assert.equal(m.blockId, firstBlock.id);
  assert.ok(m.targetYieldTonHa > 0);
  assert.ok(m.compliancePct >= 0 && m.compliancePct <= 100);

  const chart = buildMonthlyChartData(firstBlock.id, SEED_HARVESTS, SEED_CASHBOOK);
  assert.ok(chart.length > 0);

  const aggAll = aggregateResearchMetrics(
    SEED_BLOCKS,
    SEED_HARVESTS,
    SEED_FERTILIZATIONS,
    SEED_CASHBOOK,
    SEED_DIAGNOSTICS,
    { village_name: 'ALL', farmer_group_code: 'ALL', treatment_cohort: 'ALL' }
  );
  assert.equal(aggAll.totalFarmers, SEED_BLOCKS.length);
  assert.equal(aggAll.cohortSummaries.length, 3);
  assert.ok(aggAll.totalAreaHa > 0);
});

test('computeBlockMetrics measures elemental N/P/K compliance rather than raw kg and isolates planting seasons & resolved OPT', () => {
  const testBlock: BlockProfile = {
    ...SEED_BLOCKS[0],
    id: 'blk-nutrient-test',
    area_ha: 1,
    soil_type: 'mineral_fertile',
    topography: 'flat',
    seed_status: 'certified',
    variety_type: 'hibrida',
    variety_code: 'PIONEER_P32',
    active_season: 2,
  };
  const plan = calculateCornFertilizationPlan(testBlock, { referenceDate: '2026-04-01' });
  const targetN = plan.targetNutrientsBlock.N;
  const zaKgExactForTargetN = Math.round((targetN / 0.21) * 10) / 10;

  // Season 1 old logs must NOT pollute Season 2 KPIs, while ZA in Season 2 hits 100% N compliance (not inflated >100%)
  const logs: FertilizationLog[] = [
    {
      id: 'f-s1',
      block_id: testBlock.id,
      season_number: 1,
      date: '2026-01-10',
      fertilizer_type: 'SP36',
      total_kg: 500,
      sacks_used: 10,
      fertilizer_cost_idr: 2000000,
      labor_cost_idr: 150000,
      split_phase: 'Dasar (0–7 HST)',
      risk_override_confirmed: false,
    },
    {
      id: 'f-s2-za',
      block_id: testBlock.id,
      season_number: 2,
      date: '2026-03-10',
      fertilizer_type: 'ZA',
      total_kg: zaKgExactForTargetN,
      sacks_used: Math.ceil(zaKgExactForTargetN / 50),
      fertilizer_cost_idr: 1200000,
      labor_cost_idr: 100000,
      split_phase: 'Susulan I (21–25 HST)',
      risk_override_confirmed: false,
    },
  ];

  const metricsS2 = computeBlockMetrics(
    testBlock,
    [],
    logs,
    [],
    [
      {
        id: 'd-resolved',
        block_id: testBlock.id,
        season_number: 2,
        date: '2026-03-20',
        zone: 'whorl_young_leaves',
        symptom: 'faw_whorl_damage',
        severity_level: 'critical',
        spread_pattern: 'clustered',
        has_gps_photo: true,
        has_fertilizer_history_12m: true,
        differential_checks_verified: ['0', '1'],
        evidence_score: 7,
        gate_tier: 'VERIFIED_FIELD_SCREENING',
        recheck_date: '2026-03-27',
        resolution_status: 'resolved',
        resolved_at: '2026-03-28',
      },
    ],
    { referenceDate: '2026-03-25', seasonNumber: 2 }
  );

  assert.equal(metricsS2.activeSeasonNumber, 2);
  // P and K from Season 1 were isolated out -> 0% P and 0% K in Season 2, while N hit 100%
  assert.equal(metricsS2.complianceBreakdown.nPct, 100);
  assert.equal(metricsS2.complianceBreakdown.pPct, 0);
  assert.equal(metricsS2.complianceBreakdown.kPct, 0);
  assert.ok(metricsS2.compliancePct < 100 && metricsS2.compliancePct >= 45);
  // Resolved FAW alert no longer forces healthStatus to MERAH
  assert.notEqual(metricsS2.healthStatus, 'MERAH');
});

