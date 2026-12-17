import { getVarietyCatalogItem } from '../data/fertilizerKnowledge';
import type { BlockMetrics, BlockProfile, SeedVarietyType } from '../types/agronomy';
import {
  formatIdr,
  getActiveSeasonNumber,
  type ResearchAggregationResult,
  type ResearchBlockRow,
} from './farmMetrics';

export type ResearchSortKey =
  | 'yield_desc'
  | 'compliance_asc'
  | 'hst_desc'
  | 'hpp_asc'
  | 'name_asc';

export interface ResearchTableFilter {
  searchQuery: string;
  healthStatus: 'ALL' | BlockMetrics['healthStatus'];
  sortBy: ResearchSortKey;
}

export interface VarietyPerformanceSummary {
  varietyKey: string;
  varietyName: string;
  varietyType: SeedVarietyType;
  plotCount: number;
  totalAreaHa: number;
  avgYieldTonHa: number;
  catalogPotentialTonHa: number;
  potentialAttainmentPct: number;
  avgCompliancePct: number;
  avgHppPerKgIdr: number;
  avgNetMarginPerHaIdr: number;
  isTopYield: boolean;
}

export interface VillagePerformanceSummary {
  villageName: string;
  plotCount: number;
  totalAreaHa: number;
  avgYieldTonHa: number;
  avgCompliancePct: number;
  avgNetMarginPerHaIdr: number;
  healthCounts: {
    HIJAU: number;
    KUNING: number;
    MERAH: number;
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function aggregateVarietyPerformance(
  rows: ResearchBlockRow[]
): VarietyPerformanceSummary[] {
  if (rows.length === 0) return [];

  const groups = new Map<
    string,
    {
      varietyName: string;
      varietyType: SeedVarietyType;
      catalogPotentialTonHa: number;
      rows: ResearchBlockRow[];
    }
  >();

  for (const row of rows) {
    const cultivar = getVarietyCatalogItem(row.block.variety_code, row.block.variety_type);
    const key = row.block.variety_code || cultivar.code || row.block.variety_type;
    const name = row.block.variety_name || cultivar.name;
    const existing = groups.get(key);
    if (existing) {
      existing.rows.push(row);
    } else {
      groups.set(key, {
        varietyName: name,
        varietyType: row.block.variety_type,
        catalogPotentialTonHa: cultivar.potentialTonHa,
        rows: [row],
      });
    }
  }

  const summaries: VarietyPerformanceSummary[] = Array.from(groups.entries()).map(
    ([varietyKey, group]) => {
      const plotCount = group.rows.length;
      const totalAreaHa = round2(group.rows.reduce((s, r) => s + r.block.area_ha, 0));
      const avgYieldTonHa = round2(
        group.rows.reduce((s, r) => s + r.metrics.yieldTonHa, 0) / plotCount
      );
      const potentialAttainmentPct =
        group.catalogPotentialTonHa > 0
          ? Math.min(150, Math.round((avgYieldTonHa / group.catalogPotentialTonHa) * 100))
          : 0;
      const avgCompliancePct = Math.round(
        group.rows.reduce((s, r) => s + r.metrics.compliancePct, 0) / plotCount
      );
      const hppRows = group.rows.filter((r) => r.metrics.hppPerKgDryIdr > 0);
      const avgHppPerKgIdr =
        hppRows.length > 0
          ? Math.round(
              hppRows.reduce((s, r) => s + r.metrics.hppPerKgDryIdr, 0) / hppRows.length
            )
          : 0;
      const totalNetMargin = group.rows.reduce((s, r) => s + r.metrics.netMarginIdr, 0);
      const avgNetMarginPerHaIdr = totalAreaHa > 0 ? Math.round(totalNetMargin / totalAreaHa) : 0;

      return {
        varietyKey,
        varietyName: group.varietyName,
        varietyType: group.varietyType,
        plotCount,
        totalAreaHa,
        avgYieldTonHa,
        catalogPotentialTonHa: group.catalogPotentialTonHa,
        potentialAttainmentPct,
        avgCompliancePct,
        avgHppPerKgIdr,
        avgNetMarginPerHaIdr,
        isTopYield: false,
      };
    }
  );

  summaries.sort((a, b) => b.avgYieldTonHa - a.avgYieldTonHa || b.avgCompliancePct - a.avgCompliancePct);

  if (summaries.length >= 2 && summaries[0].avgYieldTonHa > 0) {
    const topYield = summaries[0].avgYieldTonHa;
    summaries.forEach((s) => {
      if (s.avgYieldTonHa === topYield) s.isTopYield = true;
    });
  }

  return summaries;
}

export function aggregateVillagePerformance(
  rows: ResearchBlockRow[]
): VillagePerformanceSummary[] {
  if (rows.length === 0) return [];

  const groups = new Map<string, ResearchBlockRow[]>();
  for (const row of rows) {
    const village = row.block.village_name.trim() || 'Tanpa Nama Desa';
    const list = groups.get(village);
    if (list) list.push(row);
    else groups.set(village, [row]);
  }

  const summaries: VillagePerformanceSummary[] = Array.from(groups.entries()).map(
    ([villageName, vRows]) => {
      const plotCount = vRows.length;
      const totalAreaHa = round2(vRows.reduce((s, r) => s + r.block.area_ha, 0));
      const avgYieldTonHa = round2(
        vRows.reduce((s, r) => s + r.metrics.yieldTonHa, 0) / plotCount
      );
      const avgCompliancePct = Math.round(
        vRows.reduce((s, r) => s + r.metrics.compliancePct, 0) / plotCount
      );
      const totalNetMargin = vRows.reduce((s, r) => s + r.metrics.netMarginIdr, 0);
      const avgNetMarginPerHaIdr = totalAreaHa > 0 ? Math.round(totalNetMargin / totalAreaHa) : 0;
      const healthCounts = {
        HIJAU: vRows.filter((r) => r.metrics.healthStatus === 'HIJAU').length,
        KUNING: vRows.filter((r) => r.metrics.healthStatus === 'KUNING').length,
        MERAH: vRows.filter((r) => r.metrics.healthStatus === 'MERAH').length,
      };

      return {
        villageName,
        plotCount,
        totalAreaHa,
        avgYieldTonHa,
        avgCompliancePct,
        avgNetMarginPerHaIdr,
        healthCounts,
      };
    }
  );

  return summaries.sort(
    (a, b) =>
      b.healthCounts.MERAH - a.healthCounts.MERAH ||
      b.avgYieldTonHa - a.avgYieldTonHa ||
      a.villageName.localeCompare(b.villageName)
  );
}

export function filterAndSortResearchRows(
  rows: ResearchBlockRow[],
  filter: ResearchTableFilter
): ResearchBlockRow[] {
  const q = filter.searchQuery.trim().toLowerCase();

  const filtered = rows.filter((row) => {
    if (filter.healthStatus !== 'ALL' && row.metrics.healthStatus !== filter.healthStatus) {
      return false;
    }
    if (!q) return true;
    const cultivar = getVarietyCatalogItem(row.block.variety_code, row.block.variety_type);
    const haystack = [
      row.block.farmer_name,
      row.block.block_name,
      row.block.village_name,
      row.block.farmer_group_code,
      row.block.variety_name ?? cultivar.name,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });

  const sorted = [...filtered];
  switch (filter.sortBy) {
    case 'yield_desc':
      sorted.sort((a, b) => b.metrics.yieldTonHa - a.metrics.yieldTonHa);
      break;
    case 'compliance_asc':
      sorted.sort((a, b) => a.metrics.compliancePct - b.metrics.compliancePct);
      break;
    case 'hst_desc':
      sorted.sort((a, b) => b.hstDays - a.hstDays);
      break;
    case 'hpp_asc':
      sorted.sort((a, b) => {
        const aHpp = a.metrics.hppPerKgDryIdr || Number.MAX_SAFE_INTEGER;
        const bHpp = b.metrics.hppPerKgDryIdr || Number.MAX_SAFE_INTEGER;
        return aHpp - bHpp;
      });
      break;
    case 'name_asc':
      sorted.sort((a, b) => a.block.farmer_name.localeCompare(b.block.farmer_name));
      break;
  }

  return sorted;
}

export function buildResearchWhatsAppSummary(
  agg: ResearchAggregationResult,
  varieties: VarietyPerformanceSummary[],
  scopeLabel: string,
  generatedDate: string = new Date().toISOString().slice(0, 10)
): string {
  const topVariety = varieties[0];
  const lines = [
    `*REKAP MONITORING RISET — BUKU PINTAR JAGUNG*`,
    `Tanggal: ${generatedDate} · Cakupan: ${scopeLabel}`,
    ``,
    `*Ringkasan Program*`,
    `• Petak Terpantau: ${agg.totalFarmers} petak (${agg.totalAreaHa} ha)`,
    `• Rata-rata Pipilan 14% KA: ${agg.avgYieldTonHa.toFixed(2)} ton/ha`,
    `• Rata-rata Kepatuhan Hara N-P-K: ${agg.avgCompliancePct}%`,
    `• Kasus OPT Kritis Aktif: ${agg.criticalOptCasesCount} kasus`,
  ];

  if (topVariety) {
    lines.push(
      ``,
      `*Varietas Unggul Terpantau*`,
      `• ${topVariety.varietyName}: ${topVariety.avgYieldTonHa.toFixed(2)} ton/ha (${topVariety.plotCount} petak · Kepatuhan ${topVariety.avgCompliancePct}% · Margin ${formatIdr(topVariety.avgNetMarginPerHaIdr)}/ha)`
    );
  }

  if (agg.cohortSummaries.length > 0) {
    lines.push(``, `*Perbandingan Kelompok Perlakuan*`);
    for (const cs of agg.cohortSummaries) {
      if (cs.blockCount === 0) continue;
      lines.push(
        `• ${cs.label}: ${cs.avgYieldTonHa.toFixed(2)} t/ha · Kepatuhan ${cs.avgCompliancePct}% (${cs.blockCount} petak)`
      );
    }
  }

  return lines.join('\n');
}

export interface PaginationResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
}

export function paginateItems<T>(
  items: T[],
  page: number,
  pageSize: number
): PaginationResult<T> {
  const safePageSize = Math.max(1, Math.floor(pageSize) || 1);
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const safePage = Math.min(totalPages, Math.max(1, Math.floor(page) || 1));
  const startIndex = totalItems === 0 ? 0 : (safePage - 1) * safePageSize;
  const endIndex = Math.min(totalItems, startIndex + safePageSize);
  return {
    items: items.slice(startIndex, endIndex),
    page: safePage,
    pageSize: safePageSize,
    totalItems,
    totalPages,
    startIndex,
    endIndex,
  };
}

export function extractBlockYear(
  block: Pick<BlockProfile, 'planting_date' | 'created_at'>
): string {
  const plantingMatch = (block.planting_date || '').trim().match(/^(\d{4})/);
  if (plantingMatch) return plantingMatch[1];
  const createdMatch = (block.created_at || '').trim().match(/^(\d{4})/);
  if (createdMatch) return createdMatch[1];
  return 'Lainnya';
}

export function listBlockYears(blocks: BlockProfile[]): string[] {
  const years = new Set<string>();
  for (const b of blocks) {
    const primary = extractBlockYear(b);
    if (primary !== 'Lainnya') years.add(primary);
    for (const arc of b.season_archives ?? []) {
      const m = (arc.planting_date || '').trim().match(/^(\d{4})/);
      if (m) years.add(m[1]);
    }
  }
  return Array.from(years).sort((a, b) => b.localeCompare(a));
}

export function listBlockSeasonNumbers(blocks: BlockProfile[]): number[] {
  const seasons = new Set<number>();
  for (const b of blocks) {
    seasons.add(getActiveSeasonNumber(b));
    for (const arc of b.season_archives ?? []) {
      if (typeof arc.season_number === 'number' && arc.season_number >= 1) {
        seasons.add(Math.floor(arc.season_number));
      }
    }
  }
  return Array.from(seasons).sort((a, b) => a - b);
}

