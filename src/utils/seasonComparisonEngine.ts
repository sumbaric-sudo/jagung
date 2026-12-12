import type {
  BlockProfile,
  CashbookEntry,
  DiagnosticReport,
  FertilizationLog,
  HarvestLog,
  SeasonArchiveEntry,
  SeedVarietyType,
} from '../types/agronomy';
import {
  computeBlockMetrics,
  getActiveSeasonNumber,
  getRecordSeason,
  listBlockSeasons,
} from './farmMetrics';

const VARIETY_SHORT_LABELS: Record<SeedVarietyType, string> = {
  hibrida: 'Hibrida',
  komposit: 'Komposit (OPV)',
  jagung_manis: 'Jagung Manis',
  jagung_pulut: 'Jagung Pulut',
};

export interface SeasonComparisonRow {
  seasonNumber: number;
  isActive: boolean;
  plantingDate: string;
  closedAt?: string;
  varietyLabel: string;
  yieldTonHa: number;
  dryGrainKg: number;
  compliancePct: number;
  totalIncomeIdr: number;
  totalExpenseIdr: number;
  netMarginIdr: number;
  marginPerHaIdr: number;
  hppPerKgDryIdr: number;
  rcRatio: number;
  yieldDeltaTonHa: number | null;
  complianceDeltaPct: number | null;
  marginDeltaIdr: number | null;
  isBestYield: boolean;
  isBestMargin: boolean;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function buildSeasonComparisonRows(
  block: BlockProfile,
  harvests: HarvestLog[],
  fertilizations: FertilizationLog[],
  cashbook: CashbookEntry[],
  diagnostics: DiagnosticReport[],
  referenceDate: string = new Date().toISOString().slice(0, 10)
): SeasonComparisonRow[] {
  const activeSeason = getActiveSeasonNumber(block);
  const seasonsAsc = listBlockSeasons(block, harvests, fertilizations, cashbook, diagnostics).sort(
    (a, b) => a - b
  );
  const archiveMap = new Map<number, SeasonArchiveEntry>();
  for (const entry of block.season_archives ?? []) {
    archiveMap.set(entry.season_number, entry);
  }

  const rawRows: SeasonComparisonRow[] = seasonsAsc.map((mt) => {
    const isActive = mt === activeSeason;
    const archive = archiveMap.get(mt);

    const hasLiveHarvest = harvests.some(
      (h) => h.block_id === block.id && getRecordSeason(h) === mt
    );
    const hasLiveFert = fertilizations.some(
      (f) => f.block_id === block.id && getRecordSeason(f) === mt
    );
    const hasLiveCash = cashbook.some(
      (c) => c.block_id === block.id && getRecordSeason(c) === mt
    );
    const hasAnyLiveRecord = hasLiveHarvest || hasLiveFert || hasLiveCash;

    const liveMetrics = computeBlockMetrics(
      block,
      harvests,
      fertilizations,
      cashbook,
      diagnostics,
      { referenceDate, seasonNumber: mt }
    );

    const areaHa = Math.max(0.05, block.area_ha || 1);

    const yieldTonHa =
      !hasLiveHarvest && archive ? round2(archive.final_yield_ton_ha) : liveMetrics.yieldTonHa;
    const dryGrainKg =
      !hasLiveHarvest && archive
        ? Math.round(archive.final_yield_ton_ha * areaHa * 1000 * 10) / 10
        : liveMetrics.seasonalDryGrainKg;
    const compliancePct =
      !hasLiveFert && archive ? Math.round(archive.final_compliance_pct) : liveMetrics.compliancePct;
    const totalIncomeIdr = liveMetrics.totalIncomeIdr;
    const totalExpenseIdr = liveMetrics.totalExpenseIdr;
    const netMarginIdr =
      !hasLiveCash && archive ? Math.round(archive.final_net_margin_idr) : liveMetrics.netMarginIdr;
    const marginPerHaIdr = Math.round(netMarginIdr / areaHa);
    const hppPerKgDryIdr = liveMetrics.hppPerKgDryIdr;
    const rcRatio =
      totalExpenseIdr > 0 ? round2(totalIncomeIdr / totalExpenseIdr) : 0;

    const varietyLabel = archive
      ? archive.variety_name || VARIETY_SHORT_LABELS[archive.variety_type]
      : block.variety_name || VARIETY_SHORT_LABELS[block.variety_type];

    return {
      seasonNumber: mt,
      isActive,
      plantingDate: archive?.planting_date || (isActive ? block.planting_date : '-'),
      closedAt: archive?.closed_at,
      varietyLabel,
      yieldTonHa,
      dryGrainKg,
      compliancePct,
      totalIncomeIdr: hasAnyLiveRecord ? totalIncomeIdr : 0,
      totalExpenseIdr: hasAnyLiveRecord ? totalExpenseIdr : 0,
      netMarginIdr,
      marginPerHaIdr,
      hppPerKgDryIdr,
      rcRatio,
      yieldDeltaTonHa: null,
      complianceDeltaPct: null,
      marginDeltaIdr: null,
      isBestYield: false,
      isBestMargin: false,
    };
  });

  // Compute deltas against immediate previous season
  for (let i = 1; i < rawRows.length; i += 1) {
    const prev = rawRows[i - 1];
    const curr = rawRows[i];
    curr.yieldDeltaTonHa = round2(curr.yieldTonHa - prev.yieldTonHa);
    curr.complianceDeltaPct = Math.round(curr.compliancePct - prev.compliancePct);
    curr.marginDeltaIdr = Math.round(curr.netMarginIdr - prev.netMarginIdr);
  }

  // Highlight best season when comparing 2+ seasons
  if (rawRows.length >= 2) {
    const maxYield = Math.max(...rawRows.map((r) => r.yieldTonHa));
    if (maxYield > 0) {
      rawRows.forEach((r) => {
        if (r.yieldTonHa === maxYield) r.isBestYield = true;
      });
    }
    const maxMargin = Math.max(...rawRows.map((r) => r.netMarginIdr));
    if (maxMargin > 0) {
      rawRows.forEach((r) => {
        if (r.netMarginIdr === maxMargin) r.isBestMargin = true;
      });
    }
  }

  return rawRows;
}
