import { getVarietyCatalogItem } from '../data/fertilizerKnowledge';
import type { ResearchBlockRow } from './farmMetrics';

/**
 * Neutralize spreadsheet formula prefixes (=, +, -, @, tab, CR) and quote RFC 4180 CSV cells.
 */
export function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildFilteredResearchCsv(rows: ResearchBlockRow[]): string {
  const headers = [
    'block_id',
    'farmer_name',
    'village_name',
    'farmer_group_code',
    'treatment_cohort',
    'block_name',
    'active_season',
    'area_ha',
    'planting_date',
    'hst_days',
    'phase_label',
    'variety_type',
    'variety_code',
    'variety_name',
    'planting_spacing',
    'soil_type',
    'topography',
    'land_class',
    'seed_status',
    'yield_dry_14_ton_ha',
    'target_yield_ton_ha',
    'avg_moisture_pct',
    'compliance_pct',
    'compliance_n_pct',
    'compliance_p_pct',
    'compliance_k_pct',
    'total_income_idr',
    'total_expense_idr',
    'net_margin_idr',
    'hpp_per_kg_dry_idr',
    'health_status',
  ];

  const lines = rows.map(({ block, hstDays, phaseLabel, landClass, metrics }) => {
    const cultivar = getVarietyCatalogItem(block.variety_code, block.variety_type);
    return [
      block.id,
      block.farmer_name,
      block.village_name,
      block.farmer_group_code,
      block.treatment_cohort,
      block.block_name,
      metrics.activeSeasonNumber,
      block.area_ha,
      block.planting_date,
      hstDays,
      phaseLabel,
      block.variety_type,
      block.variety_code ?? cultivar.code,
      block.variety_name ?? cultivar.name,
      block.planting_spacing,
      block.soil_type,
      block.topography,
      landClass,
      block.seed_status,
      metrics.yieldTonHa,
      metrics.targetYieldTonHa,
      metrics.avgMoisturePct,
      metrics.compliancePct,
      metrics.complianceBreakdown.nPct,
      metrics.complianceBreakdown.pPct,
      metrics.complianceBreakdown.kPct,
      metrics.totalIncomeIdr,
      metrics.totalExpenseIdr,
      metrics.netMarginIdr,
      metrics.hppPerKgDryIdr,
      metrics.healthStatus,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.join(','), ...lines].join('\n');
}
