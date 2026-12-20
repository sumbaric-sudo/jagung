import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFarmerSeasonExcelModel,
  buildFarmerSeasonXlsxBuffer,
  sanitizeExcelText,
} from './excelExport';
import type { BlockMetrics, BlockProfile, CashbookEntry, HarvestLog } from '../types/agronomy';
import type { FarmEconomicsResult } from './economicsEngine';

function makeSampleInput() {
  const block: BlockProfile = {
    id: 'blk-xl-1',
    farmer_name: 'Pak Budi',
    block_name: 'Lahan Barat A',
    village_name: 'Desa Makmur',
    farmer_group_code: 'KT-02',
    area_ha: 2,
    planting_spacing: '75x20',
    total_plants: 132000,
    planting_date: '2026-01-05',
    variety_type: 'hibrida',
    variety_code: 'BISI_18',
    variety_name: 'BISI-18 (Hibrida)',
    seed_status: 'certified',
    soil_type: 'mineral_fertile',
    topography: 'flat',
    treatment_cohort: 'PERLAKUAN_BUDIDAYA_TERPADU',
    center_lat: -7.5,
    center_lng: 110.2,
    active_season: 3,
    created_at: '2026-01-05T00:00:00.000Z',
  };

  const metrics: BlockMetrics = {
    blockId: 'blk-xl-1',
    activeSeasonNumber: 3,
    seasonalDryGrainKg: 14000,
    yieldTonHa: 7.0,
    targetYieldTonHa: 8.5,
    avgMoisturePct: 16.0,
    totalIncomeIdr: 77_000_000,
    totalExpenseIdr: 22_000_000,
    netMarginIdr: 55_000_000,
    hppPerKgDryIdr: 1571,
    compliancePct: 90,
    complianceBreakdown: {
      appliedN: 185,
      targetN: 200,
      nPct: 93,
      appliedP: 88,
      targetP: 100,
      pPct: 88,
      appliedK: 89,
      targetK: 100,
      kPct: 89,
    },
    healthStatus: 'HIJAU',
    healthReasons: [],
  };

  const economics: FarmEconomicsResult = {
    hppPerKgDryIdr: 1571,
    avgPricePerKgDryIdr: 5500,
    effectivePricePerKgDryIdr: 5500,
    bepPriceIdrPerKg: 1571,
    bepYieldKg: 4000,
    bepYieldTonHa: 2.0,
    rcRatio: 3.5,
    bcRatio: 2.5,
    roiPct: 250,
    marginPerHaIdr: 27_500_000,
    feasibilityStatus: 'LAYAK_UNTUNG',
    feasibilityLabel: 'Layak & Untung',
  };

  const seasonHarvests: HarvestLog[] = [
    {
      id: 'h-1',
      block_id: 'blk-xl-1',
      season_number: 3,
      date: '2026-04-15',
      harvest_form: 'pipilan',
      gross_weight_kg: 14333,
      moisture_pct: 16,
      dry_shelled_14_kg: 14000,
      price_per_kg_idr: 5500,
      gross_revenue_idr: 77_000_000,
      hst_at_harvest: 100,
      notes: '=SUM(1+1) catatan panen',
    },
    {
      id: 'h-old',
      block_id: 'blk-xl-1',
      season_number: 2,
      date: '2025-10-10',
      harvest_form: 'pipilan',
      gross_weight_kg: 5000,
      moisture_pct: 15,
      dry_shelled_14_kg: 4940,
      price_per_kg_idr: 5000,
      gross_revenue_idr: 25_000_000,
      hst_at_harvest: 98,
    },
  ];

  const seasonCashbook: CashbookEntry[] = [
    {
      id: 'c-1',
      block_id: 'blk-xl-1',
      season_number: 3,
      date: '2026-01-08',
      type: 'expense',
      category: 'seed',
      description: 'Benih BISI-18 & olah tanah',
      amount_idr: 7_000_000,
    },
    {
      id: 'c-2',
      block_id: 'blk-xl-1',
      season_number: 3,
      date: '2026-01-25',
      type: 'expense',
      category: 'fertilizer',
      description: 'Urea & NPK Phonska',
      amount_idr: 15_000_000,
    },
    {
      id: 'c-3',
      block_id: 'blk-xl-1',
      season_number: 3,
      date: '2026-04-16',
      type: 'income',
      category: 'harvest',
      description: 'Penjualan panen ke pengepul',
      amount_idr: 77_000_000,
    },
  ];

  return {
    block,
    seasonNumber: 3,
    hstDays: 100,
    phaseLabel: 'Masak Fisiologis (R6)',
    metrics,
    economics,
    seasonHarvests,
    seasonCashbook,
    generatedDateIso: '2026-04-20',
  };
}

test('sanitizeExcelText prevents formula injection prefixes safely', () => {
  assert.equal(sanitizeExcelText('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(sanitizeExcelText('+628123'), "'+628123");
  assert.equal(sanitizeExcelText('@cmd'), "'@cmd");
  assert.equal(sanitizeExcelText('Pupuk Urea Bersubsidi'), 'Pupuk Urea Bersubsidi');
});

test('buildFarmerSeasonExcelModel filters season records, computes running balance, and groups expenses', () => {
  const model = buildFarmerSeasonExcelModel(makeSampleInput());

  assert.equal(model.filename, 'laporan_lahan_barat_a_mt3_2026-04-20.xlsx');
  assert.equal(model.harvestRows.length, 1); // Season 2 excluded
  assert.equal(model.harvestRows[0].notes, "'=SUM(1+1) catatan panen");
  assert.equal(model.cashbookRows.length, 3);
  assert.equal(model.cashbookRows[0].runningBalanceIdr, -7_000_000);
  assert.equal(model.cashbookRows[1].runningBalanceIdr, -22_000_000);
  assert.equal(model.cashbookRows[2].runningBalanceIdr, 55_000_000);
  assert.equal(model.cashbookTotals.netBalanceIdr, 55_000_000);

  assert.equal(model.expenseRecapRows.length, 2);
  assert.equal(model.expenseRecapRows[0].categoryLabel, 'Pembelian Pupuk');
  assert.equal(model.expenseRecapTotalIdr, 22_000_000);
  const sumShares = model.expenseRecapRows.reduce((s, r) => s + r.sharePct, 0);
  assert.ok(Math.abs(sumShares - 100) < 0.2);
});

test('buildFarmerSeasonXlsxBuffer generates a valid XLSX ZIP archive binary', async () => {
  const { buffer, filename } = await buildFarmerSeasonXlsxBuffer(makeSampleInput());
  assert.equal(filename, 'laporan_lahan_barat_a_mt3_2026-04-20.xlsx');
  const bytes = new Uint8Array(buffer);
  assert.ok(bytes.byteLength > 2000, `Expected non-trivial XLSX size, got ${bytes.byteLength}`);
  // XLSX files are OOXML ZIP archives starting with PK (0x50 0x4B)
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
});
