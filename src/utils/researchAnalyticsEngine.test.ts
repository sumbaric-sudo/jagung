import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateVarietyPerformance,
  aggregateVillagePerformance,
  buildResearchWhatsAppSummary,
  extractBlockYear,
  filterAndSortResearchRows,
  listBlockSeasonNumbers,
  listBlockYears,
  paginateItems,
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

test('paginateItems handles 1,200+ rows cleanly and clamps out-of-range pages', () => {
  const items = Array.from({ length: 1205 }, (_, i) => `petak-${i + 1}`);
  const first = paginateItems(items, 1, 20);
  assert.equal(first.page, 1);
  assert.equal(first.totalPages, 61);
  assert.equal(first.items.length, 20);
  assert.equal(first.items[0], 'petak-1');
  assert.equal(first.startIndex, 0);
  assert.equal(first.endIndex, 20);

  const last = paginateItems(items, 999, 20);
  assert.equal(last.page, 61);
  assert.equal(last.items.length, 5);
  assert.equal(last.items[0], 'petak-1201');
  assert.equal(last.items[4], 'petak-1205');

  const empty = paginateItems([], 3, 20);
  assert.equal(empty.page, 1);
  assert.equal(empty.totalPages, 1);
  assert.equal(empty.items.length, 0);
});

test('extractBlockYear, listBlockYears, listBlockSeasonNumbers, and multi-year aggregation work accurately', () => {
  const multiSeasonBlock: BlockProfile = {
    ...BLOCK_A,
    id: 'blk-multi',
    planting_date: '2027-02-10',
    active_season: 2,
    season_archives: [
      {
        season_number: 1,
        planting_date: '2025-10-01',
        closed_at: '2026-01-20',
        variety_type: 'komposit',
        variety_name: 'Lamuru',
        final_yield_ton_ha: 6.4,
        final_compliance_pct: 80,
        final_net_margin_idr: 14_000_000,
      },
    ],
  };

  assert.equal(extractBlockYear(BLOCK_A), '2026');
  assert.deepEqual(listBlockYears([BLOCK_A, multiSeasonBlock]), ['2027', '2026', '2025']);
  assert.deepEqual(listBlockSeasonNumbers([BLOCK_A, multiSeasonBlock]), [1, 2]);

  const harvestMt1: HarvestLog = {
    ...HARVESTS[0],
    id: 'h-multi-1',
    block_id: 'blk-multi',
    season_number: 1,
    dry_shelled_14_kg: 6400,
  };

  const agg2025 = aggregateResearchMetrics(
    [BLOCK_A, multiSeasonBlock],
    [...HARVESTS, harvestMt1],
    FERTS,
    CASH,
    DIAGS,
    {
      village_name: 'ALL',
      farmer_group_code: 'ALL',
      treatment_cohort: 'ALL',
      planting_year: '2025',
    },
    '2027-05-01'
  );
  assert.equal(agg2025.totalFarmers, 1);
  assert.equal(agg2025.rows[0].metrics.activeSeasonNumber, 1);
  assert.equal(agg2025.rows[0].block.variety_name, 'Lamuru');
  assert.equal(agg2025.rows[0].metrics.yieldTonHa, 6.4);
});

