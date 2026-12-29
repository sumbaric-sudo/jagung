import assert from 'node:assert/strict';
import test from 'node:test';
import { buildFilteredResearchCsv, escapeCsvCell } from './researchCsvExport.ts';
import type { ResearchBlockRow } from './farmMetrics.ts';

test('escapeCsvCell neutralizes spreadsheet formula prefixes and escapes double quotes', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), `"'=SUM(A1:A2)"`);
  assert.equal(escapeCsvCell('+cmd|calc'), `"'+cmd|calc"`);
  assert.equal(escapeCsvCell('-100'), `"'-100"`);
  assert.equal(escapeCsvCell('@IMPORTXML()'), `"'@IMPORTXML()"`);
  assert.equal(escapeCsvCell('\tfoo'), `"'\tfoo"`);
  assert.equal(escapeCsvCell('Petak "A" Utara'), '"Petak ""A"" Utara"');
  assert.equal(escapeCsvCell(null), '""');
});

test('buildFilteredResearchCsv outputs header and sanitized row values', () => {
  const sampleRow = {
    block: {
      id: 'blk-1',
      farmer_name: '=HACK',
      village_name: 'Sukamaju',
      farmer_group_code: 'KT-01',
      treatment_cohort: 'PERLAKUAN_BUDIDAYA_TERPADU',
      block_name: 'Petak "Utama"',
      area_ha: 1.5,
      planting_date: '2026-10-01',
      planting_spacing: '75x20',
      variety_type: 'hibrida',
      variety_code: 'NK212',
      variety_name: 'NK 212',
      total_plants: 100000,
      soil_type: 'mineral_fertile',
      topography: 'flat',
      seed_status: 'certified',
      created_at: '2026-10-01T00:00:00Z',
    },
    hstDays: 60,
    phaseLabel: 'Vegetatif',
    landClass: 'I',
    metrics: {
      activeSeasonNumber: 1,
      yieldTonHa: 8.2,
      targetYieldTonHa: 9.0,
      avgMoisturePct: 18.5,
      compliancePct: 92,
      complianceBreakdown: { nPct: 95, pPct: 90, kPct: 91 },
      totalIncomeIdr: 45000000,
      totalExpenseIdr: 20000000,
      netMarginIdr: 25000000,
      hppPerKgDryIdr: 2439,
      healthStatus: 'HIJAU',
    },
  } as unknown as ResearchBlockRow;

  const csv = buildFilteredResearchCsv([sampleRow]);
  const lines = csv.split('\n');
  assert.equal(lines.length, 2);
  assert.ok(lines[0].startsWith('block_id,farmer_name,'));
  assert.ok(lines[0].endsWith(',health_status'));
  assert.ok(lines[1].includes(`"'=HACK"`));
  assert.ok(lines[1].includes('"Petak ""Utama"""'));
  assert.ok(lines[1].endsWith('"HIJAU"'));
});
