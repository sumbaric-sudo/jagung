import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFarmerSeasonCsv,
  buildWhatsAppSeasonSummary,
  escapeCsvCell,
} from './reportExport';
import { calculateFarmEconomics } from './economicsEngine';
import type { BlockMetrics, CashbookEntry, HarvestLog } from '../types/agronomy';

test('escapeCsvCell neutralizes spreadsheet formula injection characters', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A5)'), `"'=SUM(A1:A5)"`);
  assert.equal(escapeCsvCell('+cmd|calc'), `"'+cmd|calc"`);
  assert.equal(escapeCsvCell('-100'), `"'-100"`);
  assert.equal(escapeCsvCell('@evil'), `"'@evil"`);
  assert.equal(escapeCsvCell('Normal "Petak"'), `"""Normal ""Petak"""""`.replace('"""', '"').replace('"""', '"'));
});

test('buildFarmerSeasonCsv exports only selected block & season rows safely', () => {
  const harvests: HarvestLog[] = [
    {
      id: 'h1',
      block_id: 'b1',
      season_number: 2,
      date: '2026-06-10',
      gross_weight_kg: 4000,
      moisture_pct: 20,
      harvest_form: 'pipilan',
      dry_shelled_14_kg: 3720.9,
      price_per_kg_idr: 5000,
      hst_at_harvest: 102,
      gross_revenue_idr: 20_000_000,
      notes: '=HYPERLINK("http://bad")',
    },
    {
      id: 'h-other-season',
      block_id: 'b1',
      season_number: 1,
      date: '2025-12-10',
      gross_weight_kg: 3000,
      moisture_pct: 18,
      harvest_form: 'pipilan',
      dry_shelled_14_kg: 2860.5,
      price_per_kg_idr: 4800,
      hst_at_harvest: 100,
      gross_revenue_idr: 14_400_000,
    },
  ];
  const cash: CashbookEntry[] = [
    {
      id: 'c1',
      block_id: 'b1',
      season_number: 2,
      date: '2026-03-05',
      type: 'expense',
      category: 'seed',
      description: 'Benih BISI-18',
      amount_idr: 2_300_000,
    },
  ];

  const csv = buildFarmerSeasonCsv(
    { id: 'b1', block_name: 'Petak A', farmer_name: 'Pak Joko' },
    2,
    harvests,
    cash
  );

  const lines = csv.split('\n');
  assert.equal(lines.length, 3); // header + 1 harvest + 1 cash entry
  assert.ok(lines[1].includes(`"'=HYPERLINK(""http://bad"")"`));
  assert.ok(lines[2].includes('"Benih BISI-18"'));
  assert.ok(!csv.includes('2025-12-10'));
});

test('buildWhatsAppSeasonSummary formats concise Indonesian farmer report', () => {
  const metrics: BlockMetrics = {
    blockId: 'b1',
    activeSeasonNumber: 2,
    seasonalDryGrainKg: 7500,
    yieldTonHa: 7.5,
    targetYieldTonHa: 9.0,
    totalIncomeIdr: 41_250_000,
    totalExpenseIdr: 18_500_000,
    netMarginIdr: 22_750_000,
    hppPerKgDryIdr: 2467,
    compliancePct: 92,
    complianceBreakdown: {
      nPct: 95,
      pPct: 90,
      kPct: 91,
      appliedN: 150,
      targetN: 158,
      appliedP: 65,
      targetP: 72,
      appliedK: 55,
      targetK: 60,
    },
    avgMoisturePct: 16.5,
    healthStatus: 'HIJAU',
    healthReasons: ['Optimal'],
  };
  const economics = calculateFarmEconomics({
    totalIncomeIdr: metrics.totalIncomeIdr,
    totalExpenseIdr: metrics.totalExpenseIdr,
    dryGrainKg: metrics.seasonalDryGrainKg,
    areaHa: 1.0,
  });

  const text = buildWhatsAppSeasonSummary({
    block: {
      farmer_name: 'Pak Joko',
      village_name: 'Desa Sukamaju',
      block_name: 'Petak Sawah Barat',
      area_ha: 1.0,
      variety_name: 'BISI-18 (Hibrida)',
      variety_type: 'hibrida',
    },
    seasonNumber: 2,
    hstDays: 104,
    phaseLabel: 'Pemasakan–Panen (104 HST · R4–R6)',
    metrics,
    economics,
    generatedDate: '2026-06-20',
  });

  assert.ok(text.includes('*LAPORAN MUSIM TANAM — BUKU PINTAR JAGUNG*'));
  assert.ok(text.includes('Pak Joko'));
  assert.ok(text.includes('BISI-18 (Hibrida)'));
  assert.ok(text.includes('Kepatuhan Hara N-P-K: 92%'));
  assert.ok(text.includes('R/C Ratio: 2.23'));
});
