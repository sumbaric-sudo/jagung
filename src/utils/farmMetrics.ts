import type {
  BlockMetrics,
  BlockProfile,
  CashbookCategory,
  CashbookEntry,
  ComplianceBreakdown,
  DiagnosticReport,
  FarmAppState,
  FertilizationLog,
  HarvestForm,
  HarvestLog,
  TreatmentCohort,
} from '../types/agronomy';
import {
  calculateCornFertilizationPlan,
  calculateCornHst,
  FERTILIZER_NUTRIENT_CONTENT,
} from './agronomyEngine';

export const HARVEST_FORM_LABELS: Record<HarvestForm, string> = {
  pipilan: 'Pipilan Segar / Kering (100% bobot biji)',
  tongkol_kupas: 'Tongkol Kupas Tanpa Klobot (rendemen pipil ~78%)',
  tongkol_klobot: 'Tongkol Berkobot / Panen Utuh (rendemen pipil ~68%)',
};

export const EXPENSE_CATEGORY_LABELS: Record<Exclude<CashbookCategory, 'harvest'>, string> = {
  seed: 'Pembelian Benih & Olah Tanah',
  fertilizer: 'Pembelian Pupuk',
  fertilizer_labor: 'Upah Tugal / Tabur Pupuk',
  pesticide: 'Pestisida / Pengendalian OPT',
  harvest_labor: 'Upah Panen & Kupas',
  drying_shelling: 'Biaya Pipil & Penjemuran (KA 14%)',
  transport: 'Angkut Hasil Panen',
  maintenance: 'Penyiangan Gulma / Pengairan',
};

export const CASHBOOK_CATEGORY_LABELS: Record<CashbookCategory, string> = {
  harvest: 'Penjualan Jagung',
  ...EXPENSE_CATEGORY_LABELS,
};

export const HARVEST_FORM_RENDEMEN: Record<HarvestForm, number> = {
  pipilan: 1.0,
  tongkol_kupas: 0.78,
  tongkol_klobot: 0.68,
};

export function formatIdr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(safe);
}

/**
 * Menghitung konversi bobot panen jagung ke setara Pipilan Kering Kadar Air 14% (standar SNI/Bulog)
 * Rumus standar kadar air: Berat Kering 14% = Berat Pipilan × ((100 - KA%) / (100 - 14))
 */
export function calculateDryShelled14Kg(
  grossWeightKg: number,
  moisturePct: number,
  harvestForm: HarvestForm
): number {
  const safeWeight = Math.max(0, Number(grossWeightKg) || 0);
  const safeMoisture = Math.min(45, Math.max(8, Number(moisturePct) || 14));
  const rendemen = HARVEST_FORM_RENDEMEN[harvestForm] ?? 1.0;
  const shelledWetKg = safeWeight * rendemen;
  const dry14 = shelledWetKg * ((100 - safeMoisture) / 86);
  return Math.round(dry14 * 10) / 10;
}

export function calculateHarvestPreview(params: {
  grossWeightKg: number;
  moisturePct: number;
  harvestForm: HarvestForm;
  pricePerKgIdr: number;
  plantingDate?: string;
  harvestDate?: string;
}): {
  dryShelled14Kg: number;
  grossRevenueIdr: number;
  hstAtHarvest: number | null;
} {
  const dryShelled14Kg = calculateDryShelled14Kg(
    params.grossWeightKg,
    params.moisturePct,
    params.harvestForm
  );
  const grossRevenueIdr = Math.round(Math.max(0, params.grossWeightKg) * Math.max(0, params.pricePerKgIdr));
  const hstAtHarvest =
    params.plantingDate && params.harvestDate
      ? calculateCornHst(params.plantingDate, params.harvestDate)
      : null;

  return {
    dryShelled14Kg,
    grossRevenueIdr,
    hstAtHarvest,
  };
}

export function getActiveSeasonNumber(block?: Pick<BlockProfile, 'active_season'>): number {
  return typeof block?.active_season === 'number' && block.active_season >= 1
    ? Math.floor(block.active_season)
    : 1;
}

export function getRecordSeason(record?: { season_number?: number }): number {
  return typeof record?.season_number === 'number' && record.season_number >= 1
    ? Math.floor(record.season_number)
    : 1;
}

export function listBlockSeasons(
  block: BlockProfile,
  harvests: HarvestLog[],
  fertilizations: FertilizationLog[],
  cashbook: CashbookEntry[],
  diagnostics: DiagnosticReport[]
): number[] {
  const seasons = new Set<number>([getActiveSeasonNumber(block)]);
  for (const arc of block.season_archives ?? []) {
    if (arc.season_number >= 1) seasons.add(Math.floor(arc.season_number));
  }
  for (const h of harvests) {
    if (h.block_id === block.id) seasons.add(getRecordSeason(h));
  }
  for (const f of fertilizations) {
    if (f.block_id === block.id) seasons.add(getRecordSeason(f));
  }
  for (const c of cashbook) {
    if (c.block_id === block.id) seasons.add(getRecordSeason(c));
  }
  for (const d of diagnostics) {
    if (d.block_id === block.id) seasons.add(getRecordSeason(d));
  }
  return Array.from(seasons).sort((a, b) => b - a);
}

export function computeBlockMetrics(
  block: BlockProfile,
  harvests: HarvestLog[],
  fertilizations: FertilizationLog[],
  cashbook: CashbookEntry[],
  diagnostics: DiagnosticReport[],
  referenceDateOrOptions: string | { referenceDate?: string; seasonNumber?: number } = new Date()
    .toISOString()
    .slice(0, 10)
): BlockMetrics {
  const referenceDate =
    typeof referenceDateOrOptions === 'string'
      ? referenceDateOrOptions
      : referenceDateOrOptions.referenceDate ?? new Date().toISOString().slice(0, 10);
  const activeSeasonNumber =
    typeof referenceDateOrOptions === 'object' && referenceDateOrOptions.seasonNumber !== undefined
      ? Math.max(1, Math.floor(referenceDateOrOptions.seasonNumber))
      : getActiveSeasonNumber(block);

  const blockHarvests = harvests.filter(
    (h) => h.block_id === block.id && getRecordSeason(h) === activeSeasonNumber
  );
  const blockFerts = fertilizations.filter(
    (f) => f.block_id === block.id && getRecordSeason(f) === activeSeasonNumber
  );
  const blockCash = cashbook.filter(
    (c) => c.block_id === block.id && getRecordSeason(c) === activeSeasonNumber
  );
  const blockDiags = diagnostics.filter(
    (d) => d.block_id === block.id && getRecordSeason(d) === activeSeasonNumber
  );

  const seasonalDryGrainKg =
    Math.round(blockHarvests.reduce((sum, h) => sum + h.dry_shelled_14_kg, 0) * 10) / 10;
  const yieldTonHa =
    block.area_ha > 0 ? Math.round((seasonalDryGrainKg / 1000 / block.area_ha) * 100) / 100 : 0;

  const avgMoisturePct =
    blockHarvests.length > 0
      ? Math.round(
          (blockHarvests.reduce((sum, h) => sum + h.moisture_pct, 0) / blockHarvests.length) * 10
        ) / 10
      : 0;

  const plan = calculateCornFertilizationPlan(block, { referenceDate });

  let appliedN = 0;
  let appliedP = 0;
  let appliedK = 0;
  for (const f of blockFerts) {
    const content = FERTILIZER_NUTRIENT_CONTENT[f.fertilizer_type];
    if (!content) continue;
    const kg = Math.max(0, Number(f.total_kg) || 0);
    appliedN += kg * content.N;
    appliedP += kg * content.P2O5;
    appliedK += kg * content.K2O;
  }

  const targetN = plan.targetNutrientsBlock.N;
  const targetP = plan.targetNutrientsBlock.P2O5;
  const targetK = plan.targetNutrientsBlock.K2O;

  const round1 = (val: number) => Math.round(val * 10) / 10;
  const nPct = targetN > 0 ? Math.min(100, Math.round((appliedN / targetN) * 100)) : 100;
  const pPct = targetP > 0 ? Math.min(100, Math.round((appliedP / targetP) * 100)) : 100;
  const kPct = targetK > 0 ? Math.min(100, Math.round((appliedK / targetK) * 100)) : 100;

  const totalTargetNpk = targetN + targetP + targetK;
  const cappedAttainmentNpk =
    Math.min(targetN, appliedN) + Math.min(targetP, appliedP) + Math.min(targetK, appliedK);
  const compliancePct =
    totalTargetNpk > 0 ? Math.min(100, Math.round((cappedAttainmentNpk / totalTargetNpk) * 100)) : 0;

  const complianceBreakdown: ComplianceBreakdown = {
    nPct,
    pPct,
    kPct,
    appliedN: round1(appliedN),
    targetN: round1(targetN),
    appliedP: round1(appliedP),
    targetP: round1(targetP),
    appliedK: round1(appliedK),
    targetK: round1(targetK),
  };

  const totalIncomeIdr = blockCash
    .filter((c) => c.type === 'income')
    .reduce((sum, c) => sum + c.amount_idr, 0);
  const totalExpenseIdr = blockCash
    .filter((c) => c.type === 'expense')
    .reduce((sum, c) => sum + c.amount_idr, 0);
  const netMarginIdr = totalIncomeIdr - totalExpenseIdr;

  const hppPerKgDryIdr =
    seasonalDryGrainKg > 0 ? Math.round(totalExpenseIdr / seasonalDryGrainKg) : 0;

  const activeDiags = blockDiags.filter((d) => d.resolution_status !== 'resolved');
  const hasCriticalOpt = activeDiags.some(
    (d) =>
      d.severity_level === 'critical' ||
      d.symptom === 'bulai_downy_mildew' ||
      d.symptom === 'faw_whorl_damage' ||
      d.symptom === 'stem_ear_borer'
  );
  const hasHighConflict = blockFerts.some((f) => f.risk_override_confirmed);

  const healthReasons: string[] = [];
  let healthStatus: BlockMetrics['healthStatus'] = 'HIJAU';

  if (hasCriticalOpt) {
    healthStatus = 'MERAH';
    healthReasons.push('Terdeteksi OPT kritis aktif (FAW / Bulai / Penggerek / Tikus)');
  }
  if (compliancePct < 55 && plan.hstDays >= 25) {
    healthStatus = healthStatus === 'MERAH' ? 'MERAH' : 'KUNING';
    healthReasons.push(`Kepatuhan hara N-P-K musim ini baru ${compliancePct}% di ${plan.hstDays} HST`);
  }
  if (hasHighConflict) {
    healthStatus = 'MERAH';
    healthReasons.push('Terdapat catatan aplikasi pupuk melanggar jeda Dolomit–Urea');
  }
  if (block.seed_status === 'non_certified') {
    if (healthStatus === 'HIJAU') healthStatus = 'KUNING';
    healthReasons.push('Benih non-sertifikat / turunan (kalibrasi konservatif 75%)');
  }
  if (healthReasons.length === 0) {
    healthReasons.push('Fase pertumbuhan & keseimbangan pemupukan berjalan optimal');
  }

  return {
    blockId: block.id,
    activeSeasonNumber,
    seasonalDryGrainKg,
    yieldTonHa,
    targetYieldTonHa: plan.targetDryGrainTonHa,
    totalIncomeIdr,
    totalExpenseIdr,
    netMarginIdr,
    hppPerKgDryIdr,
    compliancePct,
    complianceBreakdown,
    avgMoisturePct,
    healthStatus,
    healthReasons,
  };
}

export interface CohortAggregation {
  cohort: TreatmentCohort;
  label: string;
  blockCount: number;
  totalAreaHa: number;
  avgYieldTonHa: number;
  avgCompliancePct: number;
  avgNetMarginPerHaIdr: number;
}

export const COHORT_LABELS: Record<TreatmentCohort, string> = {
  PERLAKUAN_BUDIDAYA_TERPADU: 'Perlakuan Budidaya Terpadu (BWD + PUTK)',
  DEMPLOT_PENDAMPINGAN: 'Demplot Pendampingan Kelompok',
  BLOK_KONTROL_SWADAYA: 'Blok Kontrol Swadaya',
};

export function aggregateByCohort(state: FarmAppState): CohortAggregation[] {
  const cohorts: TreatmentCohort[] = [
    'PERLAKUAN_BUDIDAYA_TERPADU',
    'DEMPLOT_PENDAMPINGAN',
    'BLOK_KONTROL_SWADAYA',
  ];

  return cohorts.map((cohort) => {
    const blocks = state.blocks.filter((b) => b.treatment_cohort === cohort);
    const metricsList = blocks.map((b) =>
      computeBlockMetrics(
        b,
        state.harvests,
        state.fertilizations,
        state.cashbook,
        state.diagnostics
      )
    );
    const totalAreaHa = Math.round(blocks.reduce((s, b) => s + b.area_ha, 0) * 100) / 100;
    const avgYieldTonHa =
      metricsList.length > 0
        ? Math.round(
            (metricsList.reduce((s, m) => s + m.yieldTonHa, 0) / metricsList.length) * 100
          ) / 100
        : 0;
    const avgCompliancePct =
      metricsList.length > 0
        ? Math.round(metricsList.reduce((s, m) => s + m.compliancePct, 0) / metricsList.length)
        : 0;
    const totalNetMargin = metricsList.reduce((s, m) => s + m.netMarginIdr, 0);
    const avgNetMarginPerHaIdr = totalAreaHa > 0 ? Math.round(totalNetMargin / totalAreaHa) : 0;

    return {
      cohort,
      label: COHORT_LABELS[cohort],
      blockCount: blocks.length,
      totalAreaHa,
      avgYieldTonHa,
      avgCompliancePct,
      avgNetMarginPerHaIdr,
    };
  });
}

function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportResearchCsv(state: FarmAppState): string {
  const headers = [
    'block_id',
    'farmer_name',
    'village_name',
    'farmer_group_code',
    'treatment_cohort',
    'block_name',
    'area_ha',
    'planting_date',
    'active_season',
    'hst_days',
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
    'compliance_pct',
    'total_income_idr',
    'total_expense_idr',
    'net_margin_idr',
    'hpp_per_kg_dry_idr',
    'health_status',
  ];

  const rows = state.blocks.map((block) => {
    const plan = calculateCornFertilizationPlan(block);
    const m = computeBlockMetrics(
      block,
      state.harvests,
      state.fertilizations,
      state.cashbook,
      state.diagnostics
    );
    return [
      block.id,
      block.farmer_name,
      block.village_name,
      block.farmer_group_code,
      block.treatment_cohort,
      block.block_name,
      block.area_ha,
      block.planting_date,
      m.activeSeasonNumber,
      plan.hstDays,
      block.variety_type,
      block.variety_code ?? '-',
      block.variety_name ?? '-',
      block.planting_spacing,
      block.soil_type,
      block.topography,
      plan.landClass,
      block.seed_status,
      m.yieldTonHa,
      m.targetYieldTonHa,
      m.compliancePct,
      m.totalIncomeIdr,
      m.totalExpenseIdr,
      m.netMarginIdr,
      m.hppPerKgDryIdr,
      m.healthStatus,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}

export interface MonthlyChartPoint {
  monthKey: string;
  monthLabel: string;
  dryGrain14Kg: number;
  grossWeightKg: number;
  avgMoisturePct: number;
  incomeIdr: number;
  expenseIdr: number;
  profitIdr: number;
  hppPerKgIdr: number;
}

const MONTH_SHORT_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-');
  const idx = Number(m) - 1;
  if (!Number.isFinite(idx) || idx < 0 || idx > 11) return monthKey;
  return `${MONTH_SHORT_ID[idx]} '${(y || '').slice(-2)}`;
}

export function buildMonthlyChartData(
  blockId: string,
  harvests: HarvestLog[],
  cashbook: CashbookEntry[],
  seasonNumber?: number
): MonthlyChartPoint[] {
  const bHarvests = harvests.filter(
    (h) => h.block_id === blockId && (seasonNumber === undefined || getRecordSeason(h) === seasonNumber)
  );
  const bCash = cashbook.filter(
    (c) => c.block_id === blockId && (seasonNumber === undefined || getRecordSeason(c) === seasonNumber)
  );

  const monthKeys = new Set<string>();
  bHarvests.forEach((h) => {
    if (h.date?.length >= 7) monthKeys.add(h.date.slice(0, 7));
  });
  bCash.forEach((c) => {
    if (c.date?.length >= 7) monthKeys.add(c.date.slice(0, 7));
  });

  return Array.from(monthKeys)
    .sort()
    .map((monthKey) => {
      const mHarv = bHarvests.filter((h) => h.date.startsWith(monthKey));
      const mCash = bCash.filter((c) => c.date.startsWith(monthKey));

      const dryGrain14Kg =
        Math.round(mHarv.reduce((s, h) => s + h.dry_shelled_14_kg, 0) * 10) / 10;
      const grossWeightKg =
        Math.round(mHarv.reduce((s, h) => s + h.gross_weight_kg, 0) * 10) / 10;
      const avgMoisturePct =
        mHarv.length > 0
          ? Math.round((mHarv.reduce((s, h) => s + h.moisture_pct, 0) / mHarv.length) * 10) / 10
          : 0;

      const incomeIdr = mCash
        .filter((c) => c.type === 'income')
        .reduce((s, c) => s + c.amount_idr, 0);
      const expenseIdr = mCash
        .filter((c) => c.type === 'expense')
        .reduce((s, c) => s + c.amount_idr, 0);
      const profitIdr = incomeIdr - expenseIdr;
      const hppPerKgIdr = dryGrain14Kg > 0 ? Math.round(expenseIdr / dryGrain14Kg) : 0;

      return {
        monthKey,
        monthLabel: formatMonthLabel(monthKey),
        dryGrain14Kg,
        grossWeightKg,
        avgMoisturePct,
        incomeIdr,
        expenseIdr,
        profitIdr,
        hppPerKgIdr,
      };
    });
}

export interface ResearchFilter {
  village_name: string;
  farmer_group_code: string;
  treatment_cohort: 'ALL' | TreatmentCohort;
  planting_year?: string;
  season_number?: number;
}

export interface ResearchBlockRow {
  block: BlockProfile;
  hstDays: number;
  phaseLabel: string;
  landClass: string;
  metrics: BlockMetrics;
  healthLabel: string;
}

export interface ResearchCohortSummary {
  cohort: TreatmentCohort;
  label: string;
  blockCount: number;
  totalAreaHa: number;
  avgYieldTonHa: number;
  avgMoisturePct: number;
  avgCompliancePct: number;
  avgNetMarginPerHaIdr: number;
}

export interface ResearchAggregationResult {
  totalFarmers: number;
  totalAreaHa: number;
  avgYieldTonHa: number;
  avgMoisturePct: number;
  avgCompliancePct: number;
  criticalOptCasesCount: number;
  criticalOptReports: Array<{
    report: DiagnosticReport;
    block: BlockProfile;
    symptomTitle: string;
  }>;
  cohortSummaries: ResearchCohortSummary[];
  rows: ResearchBlockRow[];
}

function getDateYearPrefix(value?: string): string | null {
  if (!value) return null;
  const match = value.trim().match(/^(\d{4})/);
  return match ? match[1] : null;
}

export function aggregateResearchMetrics(
  blocks: BlockProfile[],
  harvests: HarvestLog[],
  fertilizations: FertilizationLog[],
  cashbook: CashbookEntry[],
  diagnostics: DiagnosticReport[],
  filter: ResearchFilter,
  referenceDate: string = new Date().toISOString().slice(0, 10)
): ResearchAggregationResult {
  const targetYear =
    filter.planting_year && filter.planting_year !== 'ALL' ? filter.planting_year : undefined;
  const targetSeason =
    typeof filter.season_number === 'number' && filter.season_number >= 1
      ? Math.floor(filter.season_number)
      : undefined;

  const resolvedEntries: Array<{ block: BlockProfile; seasonNumber: number }> = [];

  for (const b of blocks) {
    if (filter.village_name !== 'ALL' && b.village_name !== filter.village_name) continue;
    if (filter.farmer_group_code !== 'ALL' && b.farmer_group_code !== filter.farmer_group_code)
      continue;
    if (filter.treatment_cohort !== 'ALL' && b.treatment_cohort !== filter.treatment_cohort)
      continue;

    const activeSeason = getActiveSeasonNumber(b);
    const activeYear = getDateYearPrefix(b.planting_date) ?? getDateYearPrefix(b.created_at);
    const archives = b.season_archives ?? [];

    if (targetSeason !== undefined) {
      if (activeSeason === targetSeason) {
        if (!targetYear || activeYear === targetYear) {
          resolvedEntries.push({ block: b, seasonNumber: activeSeason });
        }
        continue;
      }
      const matchedArchive = archives.find((a) => a.season_number === targetSeason);
      if (matchedArchive) {
        const archiveYear = getDateYearPrefix(matchedArchive.planting_date) ?? activeYear;
        if (!targetYear || archiveYear === targetYear) {
          resolvedEntries.push({
            block: {
              ...b,
              planting_date: matchedArchive.planting_date || b.planting_date,
              variety_type: matchedArchive.variety_type || b.variety_type,
              variety_code: matchedArchive.variety_code ?? b.variety_code,
              variety_name: matchedArchive.variety_name ?? b.variety_name,
            },
            seasonNumber: matchedArchive.season_number,
          });
        }
      }
      continue;
    }

    if (targetYear) {
      if (activeYear === targetYear) {
        resolvedEntries.push({ block: b, seasonNumber: activeSeason });
        continue;
      }
      const matchedArchive = [...archives]
        .sort((x, y) => y.season_number - x.season_number)
        .find((a) => (getDateYearPrefix(a.planting_date) ?? activeYear) === targetYear);
      if (matchedArchive) {
        resolvedEntries.push({
          block: {
            ...b,
            planting_date: matchedArchive.planting_date || b.planting_date,
            variety_type: matchedArchive.variety_type || b.variety_type,
            variety_code: matchedArchive.variety_code ?? b.variety_code,
            variety_name: matchedArchive.variety_name ?? b.variety_name,
          },
          seasonNumber: matchedArchive.season_number,
        });
      }
      continue;
    }

    resolvedEntries.push({ block: b, seasonNumber: activeSeason });
  }

  const rows: ResearchBlockRow[] = resolvedEntries.map(({ block, seasonNumber }) => {
    const plan = calculateCornFertilizationPlan(block, { referenceDate });
    const metrics = computeBlockMetrics(
      block,
      harvests,
      fertilizations,
      cashbook,
      diagnostics,
      { referenceDate, seasonNumber }
    );
    const healthLabel =
      metrics.healthStatus === 'HIJAU'
        ? 'Optimal'
        : metrics.healthStatus === 'KUNING'
          ? 'Perlu Perhatian'
          : 'Kritis / OPT';
    return {
      block,
      hstDays: plan.hstDays,
      phaseLabel: plan.phaseLabel,
      landClass: plan.landClass,
      metrics,
      healthLabel,
    };
  });

  const totalAreaHa =
    Math.round(resolvedEntries.reduce((s, e) => s + e.block.area_ha, 0) * 100) / 100;
  const avgYieldTonHa =
    rows.length > 0
      ? Math.round((rows.reduce((s, r) => s + r.metrics.yieldTonHa, 0) / rows.length) * 100) / 100
      : 0;
  const harvestedRows = rows.filter((r) => r.metrics.avgMoisturePct > 0);
  const avgMoisturePct =
    harvestedRows.length > 0
      ? Math.round(
          (harvestedRows.reduce((s, r) => s + r.metrics.avgMoisturePct, 0) /
            harvestedRows.length) *
            10
        ) / 10
      : 0;
  const avgCompliancePct =
    rows.length > 0
      ? Math.round(rows.reduce((s, r) => s + r.metrics.compliancePct, 0) / rows.length)
      : 0;

  const blockSeasonMap = new Map(resolvedEntries.map((e) => [e.block.id, e]));
  const criticalOptReports: ResearchAggregationResult['criticalOptReports'] = [];
  diagnostics.forEach((rep) => {
    const entry = blockSeasonMap.get(rep.block_id);
    if (!entry) return;
    if (getRecordSeason(rep) !== entry.seasonNumber) return;
    if (rep.resolution_status === 'resolved') return;
    const isCritical =
      rep.severity_level === 'critical' ||
      rep.symptom === 'faw_whorl_damage' ||
      rep.symptom === 'bulai_downy_mildew' ||
      rep.symptom === 'stem_ear_borer';
    if (isCritical) {
      criticalOptReports.push({
        report: rep,
        block: entry.block,
        symptomTitle: rep.condition_title || 'OPT Kritis Jagung',
      });
    }
  });

  const cohorts: TreatmentCohort[] = [
    'PERLAKUAN_BUDIDAYA_TERPADU',
    'DEMPLOT_PENDAMPINGAN',
    'BLOK_KONTROL_SWADAYA',
  ];

  const cohortSummaries: ResearchCohortSummary[] = cohorts.map((cohort) => {
    const cRows = rows.filter((r) => r.block.treatment_cohort === cohort);
    const cArea = Math.round(cRows.reduce((s, r) => s + r.block.area_ha, 0) * 100) / 100;
    const cYield =
      cRows.length > 0
        ? Math.round((cRows.reduce((s, r) => s + r.metrics.yieldTonHa, 0) / cRows.length) * 100) /
          100
        : 0;
    const cHarvested = cRows.filter((r) => r.metrics.avgMoisturePct > 0);
    const cMoisture =
      cHarvested.length > 0
        ? Math.round(
            (cHarvested.reduce((s, r) => s + r.metrics.avgMoisturePct, 0) / cHarvested.length) * 10
          ) / 10
        : 0;
    const cComp =
      cRows.length > 0
        ? Math.round(cRows.reduce((s, r) => s + r.metrics.compliancePct, 0) / cRows.length)
        : 0;
    const cNet = cRows.reduce((s, r) => s + r.metrics.netMarginIdr, 0);
    return {
      cohort,
      label: COHORT_LABELS[cohort],
      blockCount: cRows.length,
      totalAreaHa: cArea,
      avgYieldTonHa: cYield,
      avgMoisturePct: cMoisture,
      avgCompliancePct: cComp,
      avgNetMarginPerHaIdr: cArea > 0 ? Math.round(cNet / cArea) : 0,
    };
  });

  return {
    totalFarmers: resolvedEntries.length,
    totalAreaHa,
    avgYieldTonHa,
    avgMoisturePct,
    avgCompliancePct,
    criticalOptCasesCount: criticalOptReports.length,
    criticalOptReports,
    cohortSummaries,
    rows,
  };
}

