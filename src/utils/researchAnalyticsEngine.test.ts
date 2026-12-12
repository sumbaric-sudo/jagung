import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateVarietyPerformance,
  aggregateVillagePerformance,
  buildResearchWhatsAppSummary,
  filterAndSortResearchRows,
} from './researchAnalyticsEngine';
import { aggregateResearchMetrics } from './farmMetrics';
import type { BlockProfile, CashbookEntry, DiagnosticReport, FertilizationLog, HarvestLog } from '../types/agronomy';

const BLOCK_A: BlockProfile = {
  id: 'blk-a',
  farmer_name: 'Pak Adi',
  village_name: 'Desa Sukamaju',
  farmer_group_code: 'KT-01',
  treatment_cohort: 'PERLAKUAN_BUDIDAYA_TERPADU',
  block_name: 'Petak Utara',
  area_ha: 1.0,
  planting_date: '2026-01-01',
  planting_spacing: '75x20',
  variety_type: 'hibrida',
  variety_code: 'BISI_18',
  variety_name: 'BISI-18 (Hibrida)',
  total_plants: 66667,
  soil_type: 'mineral_fertile',
  topography: 'flat',
  seed_status: 'certified',
  center_lat: -7.54,
  center_lng: 111.65,
  active_season: 1,
  created_at: '2026-01-01T00:00:00Z',
};

const BLOCK_B: BlockProfile = {
  ...BLOCK_A,
  id: 'blk-b',
  farmer_name: 'Bu Rina',
  village_name: 'Desa Makmur',
  farmer_group_code: 'KT-02',
  treatment_cohort: 'BLOK_KONTROL_SWADAYA',
  block_name: 'Petak Selatan',
  area_ha: 2.0,
  planting_date: '2026-02-01',
  variety_code: 'NK_212',
  variety_name: 'NK 212',
  total_plants: 133334,
};

const HARVESTS: HarvestLog[] = [
  {
    id: 'h1',
    block_id: 'blk-a',
    season_number: 1,
    date: '2026-04-15',
    gross_weight_kg: 9200,
    moisture_pct: 14,
    harvest_form: 'pipilan',
    dry_shelled_14_kg: 9200,
    price_per_kg_idr: 5500,
    hst_at_harvest: 104,
    gross_revenue_idr: 50_600_000,
  },
  {
    id: 'h2',
    block_id: 'blk-b',
    season_number: 1,
    date: '2026-05-15',
    gross_weight_kg: 13000,
    moisture_pct: 14,
    harvest_form: 'pipilan',
    dry_shelled_14_kg: 13000,
    price_per_kg_idr: 5200,
    hst_at_harvest: 103,
    gross_revenue_idr: 67_600_000,
  },
];

const FERTS: FertilizationLog[] = [
  {
    id: 'f1',
    block_id: 'blk-a',
    season_number: 1,
    date: '2026-01-07',
    fertilizer_type: 'UREA',
    total_kg: 300,
    sacks_used: 6,
    fertilizer_cost_idr: 675_000,
    labor_cost_idr: 200_000,
    split_phase: 'Dasar',
    risk_override_confirmed: false,
  },
];

const CASH: CashbookEntry[] = [
  {
    id: 'c1',
    block_id: 'blk-a',
    season_number: 1,
    date: '2026-04-15',
    type: 'income',
    category: 'harvest',
    description: 'Jual Panen A',
    amount_idr: 50_600_000,
  },
  {
    id: 'c2',
    block_id: 'blk-a',
    season_number: 1,
    date: '2026-01-07',
    type: 'expense',
    category: 'fertilizer',
    description: 'Biaya A',
    amount_idr: 20_000_000,
  },
  {
    id: 'c3',
    block_id: 'blk-b',
    season_number: 1,
    date: '2026-05-15',
    type: 'income',
    category: 'harvest',
    description: 'Jual Panen B',
    amount_idr: 67_600_000,
  },
  {
    id: 'c4',
    block_id: 'blk-b',
    season_number: 1,
    date: '2026-02-07',
    type: 'expense',
    category: 'fertilizer',
    description: 'Biaya B',
    amount_idr: 38_000_000,
  },
];

const DIAGS: DiagnosticReport[] = [
  {
    id: 'd1',
    block_id: 'blk-b',
    season_number: 1,
    date: '2026-03-01',
    zone: 'whorl_young_leaves',
    symptom: 'faw_whorl_damage',
    source_module: 'hama',
    condition_title: 'Ulat Grayak FAW',
    severity_level: 'critical',
    spread_pattern: 'clustered',
    has_gps_photo: true,
    has_fertilizer_history_12m: true,
    differential_checks_verified: ['c1'],
    evidence_score: 85,
    gate_tier: 'VERIFIED_FIELD_SCREENING',
    recheck_date: '2026-03-05',
    resolution_status: 'active',
  },
];

test('aggregateVarietyPerformance ranks varieties by yield and computes attainment & HPP', () => {
  const agg = aggregateResearchMetrics(
    [BLOCK_A, BLOCK_B],
    HARVESTS,
    FERTS,
    CASH,
    DIAGS,
    { village_name: 'ALL', farmer_group_code: 'ALL', treatment_cohort: 'ALL' },
    '2026-05-20'
  );

  const varieties = aggregateVarietyPerformance(agg.rows);
  assert.equal(varieties.length, 2);
  assert.equal(varieties[0].varietyName, 'BISI-18 (Hibrida)');
  assert.equal(varieties[0].avgYieldTonHa, 9.2);
  assert.equal(varieties[0].isTopYield, true);
  assert.equal(varieties[1].varietyName, 'NK 212');
  assert.equal(varieties[1].avgYieldTonHa, 6.5);
  assert.equal(varieties[1].isTopYield, false);
});

test('aggregateVillagePerformance surfaces villages with critical OPT first', () => {
  const agg = aggregateResearchMetrics(
    [BLOCK_A, BLOCK_B],
    HARVESTS,
    FERTS,
    CASH,
    DIAGS,
    { village_name: 'ALL', farmer_group_code: 'ALL', treatment_cohort: 'ALL' },
    '2026-05-20'
  );

  const villages = aggregateVillagePerformance(agg.rows);
  assert.equal(villages.length, 2);
  assert.equal(villages[0].villageName, 'Desa Makmur');
  assert.equal(villages[0].healthCounts.MERAH, 1);
  assert.equal(villages[1].villageName, 'Desa Sukamaju');
});

test('filterAndSortResearchRows filters by search query & health status and sorts accurately', () => {
  const agg = aggregateResearchMetrics(
    [BLOCK_A, BLOCK_B],
    HARVESTS,
    FERTS,
    CASH,
    DIAGS,
    { village_name: 'ALL', farmer_group_code: 'ALL', treatment_cohort: 'ALL' },
    '2026-05-20'
  );

  const onlyRed = filterAndSortResearchRows(agg.rows, {
    searchQuery: '',
    healthStatus: 'MERAH',
    sortBy: 'yield_desc',
  });
  assert.equal(onlyRed.length, 1);
  assert.equal(onlyRed[0].block.farmer_name, 'Bu Rina');

  const searchBisi = filterAndSortResearchRows(agg.rows, {
    searchQuery: 'bisi',
    healthStatus: 'ALL',
    sortBy: 'name_asc',
  });
  assert.equal(searchBisi.length, 1);
  assert.equal(searchBisi[0].block.id, 'blk-a');
});

test('buildResearchWhatsAppSummary produces structured summary with top variety', () => {
  const agg = aggregateResearchMetrics(
    [BLOCK_A, BLOCK_B],
    HARVESTS,
    FERTS,
    CASH,
    DIAGS,
    { village_name: 'ALL', farmer_group_code: 'ALL', treatment_cohort: 'ALL' },
    '2026-05-20'
  );
  const varieties = aggregateVarietyPerformance(agg.rows);
  const text = buildResearchWhatsAppSummary(agg, varieties, 'Semua Desa', '2026-05-20');

  assert.ok(text.includes('*REKAP MONITORING RISET — BUKU PINTAR JAGUNG*'));
  assert.ok(text.includes('BISI-18 (Hibrida)'));
  assert.ok(text.includes('Kasus OPT Kritis Aktif: 1 kasus'));
});
