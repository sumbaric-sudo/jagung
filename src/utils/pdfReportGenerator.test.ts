import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFarmerSeasonPdfModel,
  buildResearchReportPdfModel,
  normalizePdfText,
  sanitizePdfFilename,
} from './pdfReportGenerator';
import type { BlockMetrics, BlockProfile, CashbookEntry, HarvestLog } from '../types/agronomy';
import type { FarmEconomicsResult } from './economicsEngine';
import type { ResearchAggregationResult } from './farmMetrics';
import type { VarietyPerformanceSummary } from './researchAnalyticsEngine';

test('normalizePdfText converts special agronomic symbols cleanly for Helvetica PDF rendering', () => {
  assert.equal(
    normalizePdfText('BISI-18 · 100–105 HST · ≥21 hari · 3× Split · P₂O₅'),
    'BISI-18 | 100-105 HST | >=21 hari | 3x Split | P2O5'
  );
});

test('sanitizePdfFilename creates safe lowercase filenames', () => {
  assert.equal(sanitizePdfFilename('Petak Sawah Utara #1 / Blok A'), 'petak_sawah_utara_1_blok_a');
  assert.equal(sanitizePdfFilename('   !!!   ', 'default_petak'), 'default_petak');
});

test('buildFarmerSeasonPdfModel builds complete structured model for farmer PDF export', () => {
  const block: BlockProfile = {
    id: 'blk-1',
    farmer_name: 'Pak Slamet',
    block_name: 'Petak Timur 01',
    village_name: 'Desa Sukamaju',
    farmer_group_code: 'KT-01',
    area_ha: 1.5,
    planting_spacing: '75x20',
    total_plants: 99000,
    planting_date: '2026-01-10',
    variety_type: 'hibrida',
    variety_code: 'BISI_18',
    variety_name: 'BISI-18 (Hibrida)',
    seed_status: 'certified',
    soil_type: 'mineral_fertile',
    topography: 'flat',
    treatment_cohort: 'PERLAKUAN_BUDIDAYA_TERPADU',
    center_lat: -7.5,
    center_lng: 110.2,
    active_season: 2,
    created_at: '2026-01-10T00:00:00.000Z',
  };

  const metrics: BlockMetrics = {
    blockId: 'blk-1',
    activeSeasonNumber: 2,
    seasonalDryGrainKg: 10500,
    yieldTonHa: 7.0,
    targetYieldTonHa: 8.5,
    avgMoisturePct: 18.5,
    totalIncomeIdr: 58_800_000,
    totalExpenseIdr: 18_500_000,
    netMarginIdr: 40_300_000,
    hppPerKgDryIdr: 1762,
    compliancePct: 92,
    complianceBreakdown: {
      appliedN: 190,
      targetN: 200,
      nPct: 95,
      appliedP: 90,
      targetP: 100,
      pPct: 90,
      appliedK: 91,
      targetK: 100,
      kPct: 91,
    },
    healthStatus: 'HIJAU',
    healthReasons: [],
  };

  const economics: FarmEconomicsResult = {
    hppPerKgDryIdr: 1762,
    avgPricePerKgDryIdr: 5600,
    effectivePricePerKgDryIdr: 5600,
    bepPriceIdrPerKg: 1762,
    bepYieldKg: 3304,
    bepYieldTonHa: 2.2,
    rcRatio: 3.18,
    bcRatio: 2.18,
    roiPct: 217.8,
    marginPerHaIdr: 26_866_667,
    feasibilityStatus: 'LAYAK_UNTUNG',
    feasibilityLabel: 'Layak & Untung',
  };

  const harvests: HarvestLog[] = [
    {
      id: 'h-1',
      block_id: 'blk-1',
      season_number: 2,
      date: '2026-04-20',
      harvest_form: 'pipilan',
      gross_weight_kg: 11200,
      moisture_pct: 18.5,
      dry_shelled_14_kg: 10500,
      price_per_kg_idr: 5250,
      gross_revenue_idr: 58_800_000,
      hst_at_harvest: 100,
    },
  ];

  const cashbook: CashbookEntry[] = [
    {
      id: 'c-1',
      block_id: 'blk-1',
      season_number: 2,
      date: '2026-01-12',
      type: 'expense',
      category: 'fertilizer',
      description: 'Beli Urea & Phonska',
      amount_idr: 4_500_000,
    },
  ];

  const model = buildFarmerSeasonPdfModel({
    block,
    seasonNumber: 2,
    hstDays: 100,
    phaseLabel: 'Masak Fisiologis (R6)',
    metrics,
    economics,
    seasonHarvests: harvests,
    seasonCashbook: cashbook,
    generatedDateIso: '2026-04-25',
  });

  assert.equal(model.filename, 'laporan_petak_timur_01_mt2_2026-04-25.pdf');
  assert.equal(model.kpiBoxes.length, 4);
  assert.equal(model.harvestRows.length, 1);
  assert.equal(model.cashbookRows.length, 1);
  assert.ok(model.subtitle.includes('Musim Tanam 2'));
});

test('buildResearchReportPdfModel produces variety and plot evaluation rows', () => {
  const agg: ResearchAggregationResult = {
    totalFarmers: 2,
    totalAreaHa: 3.0,
    avgYieldTonHa: 8.4,
    avgMoisturePct: 16.2,
    avgCompliancePct: 88,
    criticalOptCasesCount: 1,
    criticalOptReports: [],
    cohortSummaries: [],
    rows: [],
  };

  const varietyStats: VarietyPerformanceSummary[] = [
    {
      varietyKey: 'BISI_18',
      varietyName: 'BISI-18 (Hibrida)',
      varietyType: 'hibrida',
      plotCount: 2,
      totalAreaHa: 3.0,
      avgYieldTonHa: 8.4,
      catalogPotentialTonHa: 12.0,
      potentialAttainmentPct: 70,
      avgCompliancePct: 88,
      avgHppPerKgIdr: 1950,
      avgNetMarginPerHaIdr: 22_000_000,
      isTopYield: true,
    },
  ];

  const model = buildResearchReportPdfModel({
    agg,
    displayedRows: [],
    varietyStats,
    scopeLabel: 'Desa Sukamaju · Semua Perlakuan',
    generatedDateIso: '2026-04-25',
  });

  assert.equal(model.filename, 'laporan_monitoring_penelitian_jagung_2026-04-25.pdf');
  assert.equal(model.kpiBoxes.length, 4);
  assert.equal(model.varietyRows.length, 1);
  assert.ok(model.subtitle.includes('Desa Sukamaju | Semua Perlakuan'));
});
