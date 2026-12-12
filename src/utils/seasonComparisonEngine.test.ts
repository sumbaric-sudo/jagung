import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSeasonComparisonRows } from './seasonComparisonEngine';
import type { BlockProfile, CashbookEntry, FertilizationLog, HarvestLog } from '../types/agronomy';

const BLOCK_MULTI_SEASON: BlockProfile = {
  id: 'blk-ms-1',
  farmer_name: 'Ibu Sari',
  village_name: 'Desa Makmur',
  farmer_group_code: 'KT-02',
  treatment_cohort: 'DEMPLOT_PENDAMPINGAN',
  block_name: 'Petak Tegalan Timur',
  area_ha: 1.0,
  planting_date: '2026-03-01',
  planting_spacing: '75x20',
  variety_type: 'hibrida',
  variety_code: 'BISI_18',
  variety_name: 'BISI-18 (Hibrida)',
  total_plants: 66667,
  soil_type: 'mineral_fertile',
  topography: 'flat',
  seed_status: 'certified',
  center_lat: null,
  center_lng: null,
  active_season: 2,
  season_archives: [
    {
      season_number: 1,
      planting_date: '2025-10-01',
      closed_at: '2026-01-20',
      variety_type: 'hibrida',
      variety_code: 'NK_212',
      variety_name: 'NK 212',
      final_yield_ton_ha: 7.4,
      final_compliance_pct: 78,
      final_net_margin_idr: 19_500_000,
    },
  ],
  created_at: '2025-10-01T00:00:00Z',
};

test('buildSeasonComparisonRows combines archived MT 1 snapshot with live MT 2 records and calculates deltas', () => {
  const harvests: HarvestLog[] = [
    {
      id: 'h-mt2',
      block_id: 'blk-ms-1',
      season_number: 2,
      date: '2026-06-15',
      gross_weight_kg: 9000,
      moisture_pct: 14,
      harvest_form: 'pipilan',
      dry_shelled_14_kg: 9000,
      price_per_kg_idr: 5500,
      hst_at_harvest: 106,
      gross_revenue_idr: 49_500_000,
    },
  ];
  const ferts: FertilizationLog[] = [
    {
      id: 'f-mt2',
      block_id: 'blk-ms-1',
      season_number: 2,
      date: '2026-03-07',
      fertilizer_type: 'UREA',
      total_kg: 300,
      sacks_used: 6,
      fertilizer_cost_idr: 675_000,
      labor_cost_idr: 200_000,
      split_phase: 'Dasar (0–7 HST)',
      risk_override_confirmed: false,
    },
  ];
  const cash: CashbookEntry[] = [
    {
      id: 'c-inc-2',
      block_id: 'blk-ms-1',
      season_number: 2,
      date: '2026-06-15',
      type: 'income',
      category: 'harvest',
      description: 'Penjualan Panen MT 2',
      amount_idr: 49_500_000,
    },
    {
      id: 'c-exp-2',
      block_id: 'blk-ms-1',
      season_number: 2,
      date: '2026-03-07',
      type: 'expense',
      category: 'fertilizer',
      description: 'Pupuk & Biaya MT 2',
      amount_idr: 21_500_000,
    },
  ];

  const rows = buildSeasonComparisonRows(
    BLOCK_MULTI_SEASON,
    harvests,
    ferts,
    cash,
    [],
    '2026-06-20'
  );

  assert.equal(rows.length, 2);
  assert.equal(rows[0].seasonNumber, 1);
  assert.equal(rows[0].isActive, false);
  assert.equal(rows[0].varietyLabel, 'NK 212');
  assert.equal(rows[0].yieldTonHa, 7.4);
  assert.equal(rows[0].yieldDeltaTonHa, null);

  assert.equal(rows[1].seasonNumber, 2);
  assert.equal(rows[1].isActive, true);
  assert.equal(rows[1].varietyLabel, 'BISI-18 (Hibrida)');
  assert.equal(rows[1].yieldTonHa, 9.0);
  assert.equal(rows[1].yieldDeltaTonHa, 1.6);
  assert.equal(rows[1].netMarginIdr, 28_000_000);
  assert.equal(rows[1].marginDeltaIdr, 8_500_000);
  assert.equal(rows[1].isBestYield, true);
  assert.equal(rows[1].isBestMargin, true);
});
