import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  BlockMetrics,
  BlockProfile,
  CashbookCategory,
  CashbookEntry,
  HarvestLog,
} from '../types/agronomy';
import type { FarmEconomicsResult } from './economicsEngine';
import type { VarietyPerformanceSummary } from './researchAnalyticsEngine';
import {
  CASHBOOK_CATEGORY_LABELS,
  formatIdr,
  HARVEST_FORM_LABELS,
  type ResearchAggregationResult,
  type ResearchBlockRow,
} from './farmMetrics';

/**
 * Normalize text for jsPDF built-in Helvetica (WinAnsi / Latin-1) so PDFs never show
 * garbled unicode glyphs for Indonesian agronomic punctuation/symbols.
 */
export function normalizePdfText(text: string): string {
  return String(text ?? '')
    .replace(/[\u2013\u2014\u2212]/g, '-')
    .replace(/\u00B7/g, ' | ')
    .replace(/\u00D7/g, 'x')
    .replace(/\u2265/g, '>=')
    .replace(/\u2264/g, '<=')
    .replace(/\u201C|\u201D/g, '"')
    .replace(/\u2018|\u2019/g, "'")
    .replace(/\u2082/g, '2')
    .replace(/\u2084/g, '4')
    .replace(/\u2085/g, '5')
    .replace(/\u00B1/g, '+/-')
    .replace(/[^\x20-\x7E\u00A0-\u00FF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizePdfFilename(raw: string, fallback = 'laporan'): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
  return cleaned || fallback;
}

export function formatCompactIdr(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}Rp ${(abs / 1_000_000_000).toFixed(1).replace('.', ',')} M`;
  }
  if (abs >= 1_000_000) {
    const val = abs >= 10_000_000 ? (abs / 1_000_000).toFixed(1) : (abs / 1_000_000).toFixed(2);
    return `${sign}Rp ${val.replace(/\.00$/, '').replace('.', ',')} jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp ${Math.round(abs / 1_000)} rb`;
  }
  return `${sign}Rp ${Math.round(abs)}`;
}

export interface PdfSignatory {
  name?: string;
  role?: string;
}

export interface FarmerSeasonPdfInput {
  block: BlockProfile;
  seasonNumber: number;
  hstDays: number;
  phaseLabel: string;
  metrics: BlockMetrics;
  economics: FarmEconomicsResult;
  seasonHarvests: HarvestLog[];
  seasonCashbook: CashbookEntry[];
  generatedDateIso?: string;
  signOff?: PdfSignatory[];
}

export interface PdfCashflowBar {
  label: string;
  value: number;
  displayValue: string;
  color: [number, number, number];
}

export interface PdfExpenseSlice {
  label: string;
  amountIdr: number;
  sharePct: number;
  color: [number, number, number];
}

export interface PdfYieldBar {
  label: string;
  valueTonHa: number;
  color: [number, number, number];
}

export interface PdfNpkBar {
  code: 'N' | 'P' | 'K';
  label: string;
  appliedKg: number;
  targetKg: number;
  pct: number;
  color: [number, number, number];
}

export interface PdfMonthlyPoint {
  monthKey: string;
  label: string;
  incomeIdr: number;
  expenseIdr: number;
}

export interface PdfInsightItem {
  tag: string;
  text: string;
  accent: [number, number, number];
}

export interface PdfExpenseRecapRow {
  categoryLabel: string;
  txCount: number;
  totalIdr: number;
  sharePct: number;
}

export interface PdfHarvestMetricsSummary {
  hasHarvest: boolean;
  primaryFormLabel: string;
  actualMoisturePct: number;
  moistureBadgeLabel: string;
  isStandardDry14: boolean;
  actualSoldHppIdr: number;
  actualAvgPriceIdr: number;
  priceMarginPerKgIdr: number;
  yieldConversionPct: number;
  expensePerHaIdr: number;
  incomePerHaIdr: number;
  profitMarginPct: number;
  bcRatio: number;
  bepPriceIdrPerKg: number;
  dateRangeLabel: string;
}

export interface FarmerSeasonPdfModel {
  filename: string;
  title: string;
  subtitle: string;
  generatedDate: string;
  farmerName: string;
  blockName: string;
  villageName: string;
  seasonNumber: number;
  feasibilityStatus: FarmEconomicsResult['feasibilityStatus'];
  feasibilityLabel: string;
  rcRatio: number;
  roiPct: number;
  marginPerHaIdr: number;
  compliancePct: number;
  avgMoisturePct: number;
  totalIncomeIdr: number;
  totalExpenseIdr: number;
  netMarginIdr: number;
  metaPairs: Array<[string, string]>;
  kpiBoxes: Array<{ label: string; value: string; note: string; accent: [number, number, number] }>;
  cashflowBars: PdfCashflowBar[];
  expenseBreakdown: PdfExpenseSlice[];
  expenseRecapRows: PdfExpenseRecapRow[];
  harvestSummary: PdfHarvestMetricsSummary;
  yieldComparison: PdfYieldBar[];
  npkBars: PdfNpkBar[];
  monthlyTrend: PdfMonthlyPoint[];
  insights: PdfInsightItem[];
  harvestRows: string[][];
  harvestHasNotes: boolean;
  harvestTotals: {
    grossWeightKg: number;
    dryShelled14Kg: number;
    grossRevenueIdr: number;
    avgMoisturePct: number;
    avgPricePerKgIdr: number;
  };
  cashbookRows: string[][];
  cashbookFlowTypes: Array<'income' | 'expense'>;
  cashbookTotals: {
    incomeIdr: number;
    expenseIdr: number;
    netBalanceIdr: number;
  };
  signatories: Array<{ name: string; role: string }>;
}

const EXPENSE_PALETTE: Array<[number, number, number]> = [
  [14, 79, 44],   // Deep Emerald
  [22, 163, 74],  // Precision Green
  [245, 158, 11], // Harvest Gold
  [14, 165, 233], // Sky Data Blue
  [139, 92, 246], // Indigo Violet
  [234, 88, 12],  // Warm Orange
];

const SHORT_CATEGORY_LABELS: Record<Exclude<CashbookCategory, 'harvest'>, string> = {
  seed: 'Benih & Olah Tanah',
  fertilizer: 'Pupuk',
  fertilizer_labor: 'Upah Pemupukan',
  pesticide: 'Pestisida / OPT',
  harvest_labor: 'Upah Panen',
  drying_shelling: 'Pipil & Jemur',
  transport: 'Angkut Panen',
  maintenance: 'Perawatan & Gulma',
};

const MONTH_SHORT_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function formatMonthLabel(monthKey: string): string {
  const parts = monthKey.split('-');
  if (parts.length !== 2) return monthKey;
  const monthIdx = Number(parts[1]) - 1;
  const yy = parts[0].slice(-2);
  return `${MONTH_SHORT_ID[monthIdx] ?? parts[1]} ${yy}`;
}

function nutrientColor(pct: number): [number, number, number] {
  if (pct >= 85) return [22, 163, 74];
  if (pct >= 60) return [245, 158, 11];
  return [220, 38, 38];
}

export function buildFarmerSeasonPdfModel(
  input: FarmerSeasonPdfInput
): FarmerSeasonPdfModel {
  const today = input.generatedDateIso ?? new Date().toISOString().slice(0, 10);
  const safeBlock = sanitizePdfFilename(input.block.block_name, 'petak');
  const filename = `laporan_${safeBlock}_mt${input.seasonNumber}_${today}.pdf`;

  const varietyLabel = normalizePdfText(
    input.block.variety_name || input.block.variety_type
  );

  // Sort harvests & cashbook chronologically first so all adaptive metrics derive from actual inputs
  const sortedHarvests = input.seasonHarvests.slice().sort((a, b) => a.date.localeCompare(b.date));
  const sortedCashbook = input.seasonCashbook.slice().sort((a, b) => a.date.localeCompare(b.date));

  const totalGrossKg = sortedHarvests.reduce((s, h) => s + (Number(h.gross_weight_kg) || 0), 0);
  const totalDry14Kg = sortedHarvests.reduce((s, h) => s + (Number(h.dry_shelled_14_kg) || 0), 0);
  const totalRevIdr = sortedHarvests.reduce((s, h) => s + (Number(h.gross_revenue_idr) || 0), 0);
  const weightedMoisture =
    totalGrossKg > 0
      ? sortedHarvests.reduce(
          (s, h) => s + (Number(h.moisture_pct) || 0) * (Number(h.gross_weight_kg) || 0),
          0
        ) / totalGrossKg
      : input.metrics.avgMoisturePct || 0;

  const hasHarvest = sortedHarvests.length > 0 && totalGrossKg > 0;
  const isStandardDry14 = hasHarvest && weightedMoisture <= 14.5;
  const moistureFormatted = weightedMoisture.toFixed(1).replace('.', ',');
  const moistureBadgeLabel = !hasHarvest
    ? '-'
    : isStandardDry14
      ? 'KA 14%'
      : `KA ${moistureFormatted}%`;

  const uniqueForms = Array.from(new Set(sortedHarvests.map((h) => h.harvest_form)));
  const primaryFormLabel = !hasHarvest
    ? 'Hasil Panen'
    : uniqueForms.length > 1
      ? 'Campuran'
      : uniqueForms[0] === 'tongkol_kupas'
        ? 'Tongkol Kupas'
        : uniqueForms[0] === 'tongkol_klobot'
          ? 'Tongkol Klobot'
          : 'Pipilan';

  const actualSoldHppIdr =
    hasHarvest && totalGrossKg > 0
      ? Math.round(input.metrics.totalExpenseIdr / totalGrossKg)
      : 0;
  const actualAvgPriceIdr =
    hasHarvest && totalGrossKg > 0 ? Math.round(totalRevIdr / totalGrossKg) : 0;
  const priceMarginPerKgIdr =
    hasHarvest && actualAvgPriceIdr > 0 ? actualAvgPriceIdr - actualSoldHppIdr : 0;
  const yieldConversionPct =
    hasHarvest && totalGrossKg > 0
      ? Math.round((totalDry14Kg / totalGrossKg) * 1000) / 10
      : 0;

  const safeAreaHa = Math.max(0.01, Number(input.block.area_ha) || 1);
  const expensePerHaIdr = Math.round(input.metrics.totalExpenseIdr / safeAreaHa);
  const incomePerHaIdr = Math.round(input.metrics.totalIncomeIdr / safeAreaHa);
  const profitMarginPct =
    input.metrics.totalIncomeIdr > 0
      ? Math.round((input.metrics.netMarginIdr / input.metrics.totalIncomeIdr) * 1000) / 10
      : 0;

  const allDates = [
    ...sortedHarvests.map((h) => h.date),
    ...sortedCashbook.map((c) => c.date),
  ]
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort((a, b) => a.localeCompare(b));
  const dateRangeLabel =
    allDates.length === 0
      ? '-'
      : allDates[0] === allDates[allDates.length - 1]
        ? allDates[0]
        : `${allDates[0]} s.d. ${allDates[allDates.length - 1]}`;

  const harvestMetaTitle = !hasHarvest
    ? 'Hasil Panen'
    : `Hasil Panen (${moistureBadgeLabel})`;

  const harvestMetaValue = !hasHarvest
    ? 'Belum ada catatan panen'
    : isStandardDry14
      ? `${input.metrics.seasonalDryGrainKg.toLocaleString('id-ID')} kg (${input.metrics.yieldTonHa.toFixed(2)} t/ha | ${primaryFormLabel})`
      : `${Math.round(totalGrossKg).toLocaleString('id-ID')} kg | Setara 14%: ${Math.round(totalDry14Kg).toLocaleString('id-ID')} kg`;

  const spacingLabel = input.block.planting_spacing ? ` | ${input.block.planting_spacing}` : '';
  const plantDateLabel = input.block.planting_date ? `${input.block.planting_date} | ` : '';

  const metaPairs: Array<[string, string]> = [
    ['Petani / Petak', normalizePdfText(`${input.block.farmer_name} - ${input.block.block_name}`)],
    ['Desa / Kelompok', normalizePdfText(`${input.block.village_name} (${input.block.farmer_group_code})`)],
    ['Luas & Varietas', normalizePdfText(`${input.block.area_ha} ha${spacingLabel} | ${varietyLabel}`)],
    ['Umur & Fase', normalizePdfText(`${plantDateLabel}${input.hstDays} HST (${input.phaseLabel})`)],
    [
      'Kepatuhan Hara N-P-K',
      normalizePdfText(
        `${input.metrics.compliancePct}% (N ${input.metrics.complianceBreakdown.nPct}% | P ${input.metrics.complianceBreakdown.pPct}% | K ${input.metrics.complianceBreakdown.kPct}%)`
      ),
    ],
    [harvestMetaTitle, normalizePdfText(harvestMetaValue)],
  ];

  const netColor: [number, number, number] =
    input.metrics.netMarginIdr >= 0 ? [14, 165, 233] : [220, 38, 38];

  const hppCard = !hasHarvest
    ? {
        label: 'Estimasi HPP',
        value: '-',
        note: normalizePdfText(
          input.economics.bepYieldTonHa > 0
            ? `BEP ${input.economics.bepYieldTonHa.toFixed(2)} t/ha`
            : 'Menunggu catatan panen'
        ),
      }
    : isStandardDry14
      ? {
          label: `HPP Kering (${moistureBadgeLabel})`,
          value: normalizePdfText(`${formatIdr(input.economics.hppPerKgDryIdr)}/kg`),
          note: normalizePdfText(`BEP ${input.economics.bepYieldTonHa.toFixed(2)} t/ha`),
        }
      : {
          label: `HPP Jual (${moistureBadgeLabel})`,
          value: normalizePdfText(`${formatIdr(actualSoldHppIdr)}/kg`),
          note: normalizePdfText(`Setara 14%: ${formatIdr(input.economics.hppPerKgDryIdr)}/kg`),
        };

  const kpiBoxes = [
    {
      label: 'Total Pemasukan',
      value: normalizePdfText(formatIdr(input.metrics.totalIncomeIdr)),
      note:
        hasHarvest && actualAvgPriceIdr > 0
          ? normalizePdfText(`${sortedHarvests.length} panen | ${formatIdr(actualAvgPriceIdr)}/kg`)
          : `${sortedHarvests.length} catatan panen`,
      accent: [22, 163, 74] as [number, number, number],
    },
    {
      label: 'Total Pengeluaran',
      value: normalizePdfText(formatIdr(input.metrics.totalExpenseIdr)),
      note: `${sortedCashbook.filter((c) => c.type === 'expense').length} transaksi biaya`,
      accent: [234, 88, 12] as [number, number, number],
    },
    {
      label: 'Margin Bersih',
      value: normalizePdfText(formatIdr(input.metrics.netMarginIdr)),
      note: normalizePdfText(`R/C ${input.economics.rcRatio.toFixed(2)} | ROI ${input.economics.roiPct.toFixed(1)}%`),
      accent: netColor,
    },
    {
      ...hppCard,
      accent: [245, 158, 11] as [number, number, number],
    },
  ];

  const cashflowBars: PdfCashflowBar[] = [
    {
      label: 'Pemasukan',
      value: input.metrics.totalIncomeIdr,
      displayValue: formatCompactIdr(input.metrics.totalIncomeIdr),
      color: [22, 163, 74],
    },
    {
      label: 'Pengeluaran',
      value: input.metrics.totalExpenseIdr,
      displayValue: formatCompactIdr(input.metrics.totalExpenseIdr),
      color: [234, 88, 12],
    },
    {
      label: 'Margin',
      value: input.metrics.netMarginIdr,
      displayValue: formatCompactIdr(input.metrics.netMarginIdr),
      color: input.metrics.netMarginIdr >= 0 ? [14, 165, 233] : [220, 38, 38],
    },
  ];

  // Expense Breakdown for Donut Chart (top 5 + Lainnya) + Full Recap Table
  const expStatsMap = new Map<Exclude<CashbookCategory, 'harvest'>, { txCount: number; amountIdr: number }>();
  let expenseSum = 0;
  for (const c of sortedCashbook) {
    if (c.type !== 'expense') continue;
    const key = (c.category === 'harvest' ? 'maintenance' : c.category) as Exclude<
      CashbookCategory,
      'harvest'
    >;
    const amt = Math.max(0, Number(c.amount_idr) || 0);
    const prev = expStatsMap.get(key) ?? { txCount: 0, amountIdr: 0 };
    expStatsMap.set(key, { txCount: prev.txCount + 1, amountIdr: prev.amountIdr + amt });
    expenseSum += amt;
  }

  const sortedExpenseStats = Array.from(expStatsMap.entries()).sort(
    (a, b) => b[1].amountIdr - a[1].amountIdr
  );
  const topExpenses = sortedExpenseStats.slice(0, 5);
  const otherAmount = sortedExpenseStats.slice(5).reduce((s, [, v]) => s + v.amountIdr, 0);

  const expenseBreakdown: PdfExpenseSlice[] = topExpenses.map(([key, stats], idx) => ({
    label: normalizePdfText(SHORT_CATEGORY_LABELS[key] ?? key),
    amountIdr: stats.amountIdr,
    sharePct: expenseSum > 0 ? Math.round((stats.amountIdr / expenseSum) * 1000) / 10 : 0,
    color: EXPENSE_PALETTE[idx % EXPENSE_PALETTE.length],
  }));

  if (otherAmount > 0 && expenseSum > 0) {
    expenseBreakdown.push({
      label: 'Lainnya',
      amountIdr: otherAmount,
      sharePct: Math.round((otherAmount / expenseSum) * 1000) / 10,
      color: EXPENSE_PALETTE[5],
    });
  }

  const expenseRecapRows: PdfExpenseRecapRow[] = sortedExpenseStats.map(([key, stats]) => ({
    categoryLabel: normalizePdfText(CASHBOOK_CATEGORY_LABELS[key] ?? key),
    txCount: stats.txCount,
    totalIdr: Math.round(stats.amountIdr),
    sharePct: expenseSum > 0 ? Math.round((stats.amountIdr / expenseSum) * 1000) / 10 : 0,
  }));

  const yieldComparison: PdfYieldBar[] = [
    {
      label: 'Titik Impas (BEP)',
      valueTonHa: Math.max(0, Number(input.economics.bepYieldTonHa.toFixed(2))),
      color: [245, 158, 11],
    },
    {
      label: !hasHarvest
        ? 'Realisasi Panen'
        : isStandardDry14
          ? 'Realisasi (KA 14%)'
          : 'Setara KA 14%',
      valueTonHa: Math.max(0, Number(input.metrics.yieldTonHa.toFixed(2))),
      color: [22, 163, 74],
    },
    {
      label: 'Target Varietas',
      valueTonHa: Math.max(0, Number(input.metrics.targetYieldTonHa.toFixed(2))),
      color: [14, 79, 44],
    },
  ];

  const cb = input.metrics.complianceBreakdown;
  const npkBars: PdfNpkBar[] = [
    {
      code: 'N',
      label: 'Nitrogen (N)',
      appliedKg: Math.round(cb.appliedN * 10) / 10,
      targetKg: Math.round(cb.targetN * 10) / 10,
      pct: Math.round(cb.nPct),
      color: nutrientColor(cb.nPct),
    },
    {
      code: 'P',
      label: 'Fosfor (P2O5)',
      appliedKg: Math.round(cb.appliedP * 10) / 10,
      targetKg: Math.round(cb.targetP * 10) / 10,
      pct: Math.round(cb.pPct),
      color: nutrientColor(cb.pPct),
    },
    {
      code: 'K',
      label: 'Kalium (K2O)',
      appliedKg: Math.round(cb.appliedK * 10) / 10,
      targetKg: Math.round(cb.targetK * 10) / 10,
      pct: Math.round(cb.kPct),
      color: nutrientColor(cb.kPct),
    },
  ];

  // Monthly Trend from real cashbook records (chronological, up to 8 months)
  const monthlyMap = new Map<string, { incomeIdr: number; expenseIdr: number }>();
  for (const c of sortedCashbook) {
    const monthKey = (c.date || '').slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(monthKey)) continue;
    const prev = monthlyMap.get(monthKey) ?? { incomeIdr: 0, expenseIdr: 0 };
    if (c.type === 'income') prev.incomeIdr += Math.max(0, Number(c.amount_idr) || 0);
    else prev.expenseIdr += Math.max(0, Number(c.amount_idr) || 0);
    monthlyMap.set(monthKey, prev);
  }
  const monthlyTrend: PdfMonthlyPoint[] = Array.from(monthlyMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-8)
    .map(([monthKey, vals]) => ({
      monthKey,
      label: formatMonthLabel(monthKey),
      incomeIdr: Math.round(vals.incomeIdr),
      expenseIdr: Math.round(vals.expenseIdr),
    }));

  // Automated Strategic Insights grounded purely in farmer actual inputs
  const insights: PdfInsightItem[] = [];
  if (hasHarvest && input.economics.rcRatio > 0) {
    const profitWord =
      input.metrics.netMarginIdr >= 0 ? 'surplus bersih' : 'defisit sementara';
    insights.push({
      tag: 'KEUANGAN',
      accent: input.metrics.netMarginIdr >= 0 ? [74, 222, 128] : [248, 113, 113],
      text: normalizePdfText(
        `Usaha tani mencatat ${profitWord} ${formatCompactIdr(input.metrics.netMarginIdr)} (${formatCompactIdr(input.economics.marginPerHaIdr)}/ha) dengan R/C ${input.economics.rcRatio.toFixed(2)}x, ROI ${input.economics.roiPct.toFixed(1)}%, dan margin harga ${priceMarginPerKgIdr >= 0 ? '+' : ''}${formatIdr(priceMarginPerKgIdr)}/kg.`
      ),
    });
  } else if (expenseBreakdown.length > 0) {
    const topCost = expenseBreakdown[0];
    insights.push({
      tag: 'MODAL',
      accent: [56, 189, 248],
      text: normalizePdfText(
        `Total modal tercatat ${formatCompactIdr(input.metrics.totalExpenseIdr)} (${formatCompactIdr(expensePerHaIdr)}/ha) dengan pos terbesar pada ${topCost.label} (${topCost.sharePct.toFixed(1)}%). Lanjutkan pencatatan hingga panen untuk melihat ROI & R/C aktual.`
      ),
    });
  } else {
    insights.push({
      tag: 'STATUS',
      accent: [56, 189, 248],
      text: normalizePdfText(
        `Musim Tanam ${input.seasonNumber} berada pada fase ${input.phaseLabel} (${input.hstDays} HST). Mulai catat biaya input & hasil panen agar analisis grafik otomatis terisi lengkap.`
      ),
    });
  }

  if (expenseBreakdown.length > 0 && hasHarvest) {
    const topCost = expenseBreakdown[0];
    const hppPhrase = isStandardDry14
      ? `HPP ${moistureBadgeLabel} ${formatIdr(input.economics.hppPerKgDryIdr)}/kg`
      : `HPP jual (${moistureBadgeLabel}) ${formatIdr(actualSoldHppIdr)}/kg (setara 14%: ${formatIdr(input.economics.hppPerKgDryIdr)}/kg)`;
    insights.push({
      tag: 'EFISIENSI',
      accent: [251, 191, 36],
      text: normalizePdfText(
        `Pos biaya terbesar: ${topCost.label} (${topCost.sharePct.toFixed(1)}%). ${hppPhrase} dibanding harga jual rata-rata ${formatIdr(actualAvgPriceIdr)}/kg (BEP ${input.economics.bepYieldTonHa.toFixed(2)} t/ha).`
      ),
    });
  } else {
    const noteText =
      hasHarvest && !isStandardDry14
        ? `Penjualan dilakukan pada kadar air rata-rata ${moistureFormatted}% (${primaryFormLabel}) dengan konversi ke setara 14% sebesar ${yieldConversionPct.toFixed(1)}%.`
        : `Target produktivitas varietas ${varietyLabel} adalah ${input.metrics.targetYieldTonHa.toFixed(1)} ton/ha setara pipilan kering 14% KA.`;
    insights.push({
      tag: 'PANEN',
      accent: [251, 191, 36],
      text: normalizePdfText(noteText),
    });
  }

  const lowestNpk = npkBars.slice().sort((a, b) => a.pct - b.pct)[0];
  insights.push({
    tag: 'AGRONOMI',
    accent: lowestNpk.pct >= 85 ? [74, 222, 128] : [251, 191, 36],
    text: normalizePdfText(
      lowestNpk.pct >= 85
        ? `Kepatuhan pemupukan presisi sangat baik (${input.metrics.compliancePct}%). Pertahankan keseimbangan N-P-K serta dokumentasikan kadar air & harga tiap penjualan.`
        : `Kepatuhan hara N-P-K mencapai ${input.metrics.compliancePct}%. Prioritaskan pemenuhan unsur ${lowestNpk.label} (${lowestNpk.pct}% dari target) agar potensi hasil ${input.metrics.targetYieldTonHa.toFixed(1)} t/ha tercapai.`
    ),
  });

  const harvestHasNotes = sortedHarvests.some((h) => Boolean(h.notes && h.notes.trim()));
  const harvestRows = sortedHarvests.map((h) => {
    const formShort =
      h.harvest_form === 'tongkol_kupas'
        ? 'Tongkol Kupas'
        : h.harvest_form === 'tongkol_klobot'
          ? 'Tongkol Klobot'
          : 'Pipilan';
    const noteText = h.notes?.trim() ? ` - ${normalizePdfText(h.notes.trim())}` : '';
    return [
      h.date,
      h.hst_at_harvest !== null ? `${h.hst_at_harvest} HST` : '-',
      `${formShort}${noteText}`,
      `${h.gross_weight_kg.toLocaleString('id-ID')} kg`,
      `${Number(h.moisture_pct).toFixed(1)}%`,
      normalizePdfText(formatIdr(h.price_per_kg_idr)),
      `${h.dry_shelled_14_kg.toLocaleString('id-ID')} kg`,
      normalizePdfText(formatIdr(h.gross_revenue_idr)),
    ];
  });

  const cashbookFlowTypes: Array<'income' | 'expense'> = sortedCashbook.map((c) => c.type);
  const cashbookRows = sortedCashbook.map((c) => [
    c.date,
    c.type === 'income' ? 'Masuk' : 'Keluar',
    normalizePdfText(CASHBOOK_CATEGORY_LABELS[c.category] ?? c.category),
    normalizePdfText(c.description),
    normalizePdfText(`${c.type === 'income' ? '+' : '-'} ${formatIdr(c.amount_idr)}`),
  ]);
  const totalCashIncome = sortedCashbook
    .filter((c) => c.type === 'income')
    .reduce((s, c) => s + (Number(c.amount_idr) || 0), 0);
  const totalCashExpense = sortedCashbook
    .filter((c) => c.type === 'expense')
    .reduce((s, c) => s + (Number(c.amount_idr) || 0), 0);

  return {
    filename,
    title: 'LAPORAN EKSEKUTIF AGRONOMI & KEUANGAN',
    subtitle: normalizePdfText(
      `Jagung Pintar (Budidaya Jagung Presisi) | Musim Tanam ${input.seasonNumber} | Dicetak ${today}`
    ),
    generatedDate: today,
    farmerName: normalizePdfText(input.block.farmer_name),
    blockName: normalizePdfText(input.block.block_name),
    villageName: normalizePdfText(input.block.village_name),
    seasonNumber: input.seasonNumber,
    feasibilityStatus: input.economics.feasibilityStatus,
    feasibilityLabel: normalizePdfText(input.economics.feasibilityLabel),
    rcRatio: input.economics.rcRatio,
    roiPct: input.economics.roiPct,
    marginPerHaIdr: input.economics.marginPerHaIdr,
    compliancePct: input.metrics.compliancePct,
    avgMoisturePct: weightedMoisture,
    totalIncomeIdr: input.metrics.totalIncomeIdr,
    totalExpenseIdr: input.metrics.totalExpenseIdr,
    netMarginIdr: input.metrics.netMarginIdr,
    metaPairs,
    kpiBoxes,
    cashflowBars,
    expenseBreakdown,
    expenseRecapRows,
    harvestSummary: {
      hasHarvest,
      primaryFormLabel,
      actualMoisturePct: Math.round(weightedMoisture * 10) / 10,
      moistureBadgeLabel,
      isStandardDry14,
      actualSoldHppIdr,
      actualAvgPriceIdr,
      priceMarginPerKgIdr,
      yieldConversionPct,
      expensePerHaIdr,
      incomePerHaIdr,
      profitMarginPct,
      bcRatio: input.economics.bcRatio,
      bepPriceIdrPerKg: input.economics.bepPriceIdrPerKg,
      dateRangeLabel,
    },
    yieldComparison,
    npkBars,
    monthlyTrend,
    insights,
    harvestRows,
    harvestHasNotes,
    harvestTotals: {
      grossWeightKg: Math.round(totalGrossKg * 10) / 10,
      dryShelled14Kg: Math.round(totalDry14Kg * 10) / 10,
      grossRevenueIdr: Math.round(totalRevIdr),
      avgMoisturePct: Math.round(weightedMoisture * 10) / 10,
      avgPricePerKgIdr: actualAvgPriceIdr,
    },
    cashbookRows,
    cashbookFlowTypes,
    cashbookTotals: {
      incomeIdr: Math.round(totalCashIncome),
      expenseIdr: Math.round(totalCashExpense),
      netBalanceIdr: Math.round(totalCashIncome - totalCashExpense),
    },
    signatories: (input.signOff ?? [])
      .map((item) => ({
        name: normalizePdfText(item.name ?? ''),
        role: normalizePdfText(item.role ?? ''),
      }))
      .filter((item) => item.name.length > 0 || item.role.length > 0),
  };
}

export interface ResearchReportPdfInput {
  agg: ResearchAggregationResult;
  displayedRows: ResearchBlockRow[];
  varietyStats: VarietyPerformanceSummary[];
  scopeLabel: string;
  generatedDateIso?: string;
}

export interface ResearchReportPdfModel {
  filename: string;
  title: string;
  subtitle: string;
  kpiBoxes: Array<{ label: string; value: string; note: string }>;
  varietyRows: string[][];
  plotRows: string[][];
}

export function buildResearchReportPdfModel(
  input: ResearchReportPdfInput
): ResearchReportPdfModel {
  const today = input.generatedDateIso ?? new Date().toISOString().slice(0, 10);
  const filename = `laporan_monitoring_penelitian_jagung_${today}.pdf`;

  const kpiBoxes = [
    {
      label: 'Rata-rata Pipilan 14%',
      value: `${input.agg.avgYieldTonHa.toFixed(2)} t/ha`,
      note: `${input.agg.totalFarmers} petak (${input.agg.totalAreaHa} ha)`,
    },
    {
      label: 'Rata-rata Kadar Air',
      value: input.agg.avgMoisturePct > 0 ? `${input.agg.avgMoisturePct.toFixed(1)}%` : '-',
      note: 'Standar SNI 14% KA',
    },
    {
      label: 'Kepatuhan Hara N-P-K',
      value: `${input.agg.avgCompliancePct}%`,
      note: 'Acuan dosis Balitsereal',
    },
    {
      label: 'Kasus OPT Kritis',
      value: `${input.agg.criticalOptCasesCount} kasus`,
      note: 'Aktif perlu tindakan',
    },
  ];

  const varietyRows = input.varietyStats.map((v) => [
    normalizePdfText(v.varietyName),
    `${v.plotCount} petak (${v.totalAreaHa} ha)`,
    `${v.avgYieldTonHa.toFixed(2)} t/ha`,
    `${v.avgCompliancePct}%`,
    normalizePdfText(formatIdr(v.avgNetMarginPerHaIdr)),
  ]);

  const plotRows = input.displayedRows.map(({ block, metrics, healthLabel }) => [
    normalizePdfText(`${block.farmer_name} (${block.block_name})`),
    normalizePdfText(block.village_name),
    normalizePdfText(block.variety_name || block.variety_type),
    `${block.area_ha} ha`,
    `${metrics.yieldTonHa.toFixed(2)} t/ha`,
    `${metrics.compliancePct}%`,
    normalizePdfText(formatIdr(metrics.netMarginIdr)),
    normalizePdfText(`${metrics.healthStatus} - ${healthLabel}`),
  ]);

  return {
    filename,
    title: 'LAPORAN MONITORING PENELITIAN & PENGABDIAN JAGUNG',
    subtitle: normalizePdfText(
      `Jagung Pintar | Cakupan: ${input.scopeLabel} | Dicetak ${today}`
    ),
    kpiBoxes,
    varietyRows,
    plotRows,
  };
}

// ==================== VECTOR CHART PRIMITIVES FOR jsPDF ====================

/**
 * Draw a filled vector arc ring segment (used for Donut Chart & R/C Arc Gauge).
 * Angles are in radians (0 = right, -PI/2 = top).
 */
function drawArcSegment(
  doc: jsPDF,
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number,
  startAngle: number,
  endAngle: number,
  fillRgb: [number, number, number]
): void {
  const span = Math.abs(endAngle - startAngle);
  if (span < 0.004) return;
  const steps = Math.max(8, Math.ceil((span / (Math.PI * 2)) * 72));
  const stepAngle = (endAngle - startAngle) / steps;

  doc.setFillColor(fillRgb[0], fillRgb[1], fillRgb[2]);
  for (let i = 0; i < steps; i += 1) {
    const a0 = startAngle + i * stepAngle;
    const a1 = startAngle + (i + 1) * stepAngle;
    // Slight angle padding prevents sub-pixel hairline gaps in PDF viewers
    const pad = i < steps - 1 ? stepAngle * 0.06 : 0;
    const a1Pad = a1 + pad;

    const ox0 = cx + rOuter * Math.cos(a0);
    const oy0 = cy + rOuter * Math.sin(a0);
    const ox1 = cx + rOuter * Math.cos(a1Pad);
    const oy1 = cy + rOuter * Math.sin(a1Pad);
    const ix1 = cx + rInner * Math.cos(a1Pad);
    const iy1 = cy + rInner * Math.sin(a1Pad);
    const ix0 = cx + rInner * Math.cos(a0);
    const iy0 = cy + rInner * Math.sin(a0);

    doc.triangle(ox0, oy0, ox1, oy1, ix1, iy1, 'F');
    doc.triangle(ox0, oy0, ix1, iy1, ix0, iy0, 'F');
  }
}

/**
 * Draw crisp geometric Jagung Pintar vector brand emblem (no blurry raster image).
 */
function drawVectorBrandEmblem(doc: jsPDF, x: number, y: number, size: number): void {
  doc.setFillColor(28, 93, 36);
  doc.setDrawColor(74, 222, 128);
  doc.setLineWidth(0.35);
  doc.roundedRect(x, y, size, size, 2.4, 2.4, 'FD');

  const cx = x + size / 2;
  const cy = y + size / 2;
  // Precision crosshairs
  doc.setDrawColor(110, 231, 183);
  doc.setLineWidth(0.18);
  doc.line(x + 2, cy, x + size - 2, cy);
  doc.line(cx, y + 2, cx, y + size - 2);

  // Stylized gold corn kernel diamond inside emblem
  doc.setFillColor(245, 158, 11);
  doc.triangle(cx, cy - size * 0.28, cx + size * 0.2, cy, cx, cy + size * 0.28, 'F');
  doc.setFillColor(252, 211, 77);
  doc.triangle(cx, cy - size * 0.28, cx - size * 0.2, cy, cx, cy + size * 0.28, 'F');

  // Center precision dot
  doc.setFillColor(11, 35, 22);
  doc.circle(cx, cy, size * 0.08, 'F');
}

function drawExecutiveHeroBanner(doc: jsPDF, model: FarmerSeasonPdfModel, pageWidth: number): void {
  // Deep Emerald-Obsidian base
  doc.setFillColor(11, 35, 22);
  doc.rect(0, 0, pageWidth, 38, 'F');

  // Subtle geometric futuristic stripes
  doc.setFillColor(16, 52, 32);
  doc.triangle(118, 0, 210, 0, 210, 38, 'F');
  doc.setFillColor(22, 68, 42);
  doc.triangle(155, 0, 210, 0, 210, 24, 'F');

  // Subtle radar rings contained inside the right edge of header
  doc.setDrawColor(38, 112, 66);
  doc.setLineWidth(0.25);
  doc.circle(196, 12, 11, 'S');
  doc.circle(196, 12, 20, 'S');
  doc.circle(196, 12, 29, 'S');

  // Re-mask canvas below banner so radar arcs never bleed outside dark header
  doc.setFillColor(246, 249, 246);
  doc.rect(0, 38.3, pageWidth, 20, 'F');

  // Bright precision-green accent strip + harvest gold accent
  doc.setFillColor(34, 197, 94);
  doc.rect(0, 37, pageWidth, 1.3, 'F');
  doc.setFillColor(245, 158, 11);
  doc.rect(12, 37, 26, 1.3, 'F');

  // Vector brand emblem
  drawVectorBrandEmblem(doc, 12, 10.5, 14.5);

  // Titles
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.6);
  doc.setTextColor(74, 222, 128);
  doc.text('JAGUNG PINTAR  |  AGRO-ANALYTICS EXECUTIVE REPORT', 30, 14.2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.6);
  doc.setTextColor(255, 255, 255);
  doc.text(model.title, 30, 20.5, { maxWidth: 118 });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(203, 230, 208);
  doc.text(model.subtitle, 30, 26.2, { maxWidth: 118 });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(148, 197, 160);
  doc.text(
    normalizePdfText(`Petak: ${model.blockName} | Petani: ${model.farmerName} | ${model.villageName}`),
    30,
    31.2,
    { maxWidth: 118 }
  );

  // Right-hand Feasibility Status Badge
  const badgeStyle: Record<
    FarmEconomicsResult['feasibilityStatus'],
    { bg: [number, number, number]; border: [number, number, number]; text: [number, number, number]; short: string }
  > = {
    LAYAK_UNTUNG: { bg: [15, 56, 32], border: [74, 222, 128], text: [74, 222, 128], short: 'LAYAK & UNTUNG' },
    IMPAS_TIPIS: { bg: [58, 39, 11], border: [251, 191, 36], text: [252, 211, 77], short: 'IMPAS / TIPIS' },
    RUGI_EVALUASI: { bg: [59, 18, 21], border: [248, 113, 113], text: [252, 165, 165], short: 'PERLU EVALUASI' },
    BELUM_PANEN: { bg: [14, 44, 62], border: [56, 189, 248], text: [125, 211, 252], short: 'MASA BUDIDAYA' },
    BELUM_ADA_DATA: { bg: [30, 41, 59], border: [148, 163, 184], text: [203, 213, 225], short: 'MULAI CATAT' },
  };
  const st = badgeStyle[model.feasibilityStatus] ?? badgeStyle.BELUM_PANEN;

  doc.setFillColor(st.bg[0], st.bg[1], st.bg[2]);
  doc.setDrawColor(st.border[0], st.border[1], st.border[2]);
  doc.setLineWidth(0.4);
  doc.roundedRect(154, 10.5, 44, 18.5, 2.2, 2.2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.8);
  doc.setTextColor(203, 213, 225);
  doc.text('STATUS USAHA TANI', 176, 15.2, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(st.text[0], st.text[1], st.text[2]);
  doc.text(st.short, 176, 20.6, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(255, 255, 255);
  doc.text(
    model.rcRatio > 0 ? `R/C Ratio ${model.rcRatio.toFixed(2)}x` : `MT ${model.seasonNumber} Aktif`,
    176,
    25.8,
    { align: 'center' }
  );
}

function drawCardFrame(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  title: string,
  subtitle?: string,
  badgeText?: string,
  badgeRgb?: [number, number, number]
): void {
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(218, 226, 219);
  doc.setLineWidth(0.28);
  doc.roundedRect(x, y, w, h, 2.2, 2.2, 'FD');

  // Subtle card header divider accent
  doc.setFillColor(22, 163, 74);
  doc.rect(x + 3.5, y + 3.8, 1.3, 4.4, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(15, 23, 42);
  doc.text(title.toUpperCase(), x + 6.4, y + 6.2);

  if (subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.2);
    doc.setTextColor(100, 116, 139);
    doc.text(subtitle, x + 6.4, y + 9.2);
  }

  if (badgeText && badgeRgb) {
    const bw = Math.max(19, badgeText.length * 1.65 + 4);
    doc.setFillColor(
      Math.round(badgeRgb[0] * 0.14 + 255 * 0.86),
      Math.round(badgeRgb[1] * 0.14 + 255 * 0.86),
      Math.round(badgeRgb[2] * 0.14 + 255 * 0.86)
    );
    doc.setDrawColor(badgeRgb[0], badgeRgb[1], badgeRgb[2]);
    doc.setLineWidth(0.22);
    doc.roundedRect(x + w - bw - 3.5, y + 3.2, bw, 5.2, 1.1, 1.1, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6);
    doc.setTextColor(badgeRgb[0], badgeRgb[1], badgeRgb[2]);
    doc.text(badgeText, x + w - 3.5 - bw / 2, y + 6.7, { align: 'center' });
  }

  doc.setDrawColor(235, 240, 236);
  doc.setLineWidth(0.2);
  doc.line(x + 3.5, y + 11, x + w - 3.5, y + 11);
}

function drawCashflowBarChart(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  model: FarmerSeasonPdfModel
): void {
  const badgeColor: [number, number, number] =
    model.netMarginIdr >= 0 ? [22, 163, 74] : [220, 38, 38];
  drawCardFrame(
    doc,
    x,
    y,
    w,
    h,
    'Arus Kas Musim Tanam',
    'Perbandingan pemasukan, biaya & margin',
    `ROI ${model.roiPct.toFixed(0)}%`,
    badgeColor
  );

  const plotX = x + 6;
  const plotY = y + 17;
  const plotW = w - 12;
  const plotH = h - 30;
  const hasNegative = model.cashflowBars.some((b) => b.value < 0);
  const maxAbs = Math.max(1_000_000, ...model.cashflowBars.map((b) => Math.abs(b.value)));
  const scaleMax = maxAbs * 1.18;

  // Baseline position
  const baselineY = hasNegative ? plotY + plotH * 0.65 : plotY + plotH;

  // Horizontal gridlines
  doc.setDrawColor(229, 235, 230);
  doc.setLineWidth(0.18);
  const gridSteps = hasNegative ? 2 : 3;
  for (let i = 1; i <= gridSteps; i += 1) {
    const gy = baselineY - (i / gridSteps) * (baselineY - plotY);
    doc.line(plotX, gy, plotX + plotW, gy);
  }

  // Zero baseline
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.32);
  doc.line(plotX, baselineY, plotX + plotW, baselineY);

  // Bars
  const count = model.cashflowBars.length;
  const slotW = plotW / count;
  const barW = Math.min(16, slotW * 0.56);

  model.cashflowBars.forEach((bar, idx) => {
    const bx = plotX + idx * slotW + (slotW - barW) / 2;
    const availUp = Math.max(4, baselineY - plotY - 2);
    const availDown = Math.max(4, plotY + plotH - baselineY - 2);
    const barH =
      bar.value >= 0
        ? Math.max(bar.value > 0 ? 1.8 : 0.6, (bar.value / scaleMax) * availUp)
        : Math.max(1.8, (Math.abs(bar.value) / scaleMax) * availDown);

    doc.setFillColor(bar.color[0], bar.color[1], bar.color[2]);
    if (bar.value >= 0) {
      doc.roundedRect(bx, baselineY - barH, barW, barH, 1, 1, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.2);
      doc.setTextColor(30, 41, 59);
      doc.text(bar.displayValue, bx + barW / 2, baselineY - barH - 1.8, { align: 'center' });
    } else {
      doc.roundedRect(bx, baselineY, barW, barH, 1, 1, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.2);
      doc.setTextColor(185, 28, 28);
      doc.text(bar.displayValue, bx + barW / 2, baselineY + barH + 3.2, { align: 'center' });
    }

    // Category label below plot
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    doc.setTextColor(71, 85, 105);
    doc.text(bar.label, bx + barW / 2, plotY + plotH + 4.8, { align: 'center' });
  });

  // Compact footer insight line inside card
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.2);
  doc.setTextColor(100, 116, 139);
  doc.text(
    normalizePdfText(`Margin/ha: ${formatCompactIdr(model.marginPerHaIdr)} | Saldo bersih: ${formatCompactIdr(model.netMarginIdr)}`),
    x + w / 2,
    y + h - 3.2,
    { align: 'center' }
  );
}

function drawYieldAndRcGaugeCard(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  model: FarmerSeasonPdfModel
): void {
  const rcColor: [number, number, number] =
    model.rcRatio >= 1.5
      ? [22, 163, 74]
      : model.rcRatio >= 1.0
        ? [245, 158, 11]
        : model.rcRatio > 0
          ? [220, 38, 38]
          : [100, 116, 139];

  drawCardFrame(
    doc,
    x,
    y,
    w,
    h,
    'Efisiensi & Produktivitas',
    'Skor kelayakan R/C & perbandingan hasil',
    model.rcRatio > 0 ? `R/C ${model.rcRatio.toFixed(2)}` : 'AKTIF',
    rcColor
  );

  // Top Half: Semi-circular Vector Arc Gauge for R/C Ratio (0.0 -> 3.0+)
  const gcx = x + w / 2;
  const gcy = y + 32;
  const rOut = 15.5;
  const rIn = 10.6;

  // Background track zones
  drawArcSegment(doc, gcx, gcy, rOut, rIn, Math.PI, Math.PI + Math.PI * 0.33, [239, 68, 68]);       // 0.0-1.0 Red
  drawArcSegment(doc, gcx, gcy, rOut, rIn, Math.PI + Math.PI * 0.34, Math.PI + Math.PI * 0.52, [245, 158, 11]); // 1.0-1.5 Amber
  drawArcSegment(doc, gcx, gcy, rOut, rIn, Math.PI + Math.PI * 0.53, Math.PI * 2, [22, 163, 74]);     // 1.5-3.0+ Green

  // Needle angle mapped 0..3.0 -> PI..2*PI
  const clampedRc = Math.min(3.0, Math.max(0, model.rcRatio));
  const needleAngle = Math.PI + (clampedRc / 3.0) * Math.PI;
  const nx = gcx + (rOut - 1.5) * Math.cos(needleAngle);
  const ny = gcy + (rOut - 1.5) * Math.sin(needleAngle);
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.75);
  doc.line(gcx, gcy, nx, ny);
  doc.setFillColor(15, 23, 42);
  doc.circle(gcx, gcy, 1.8, 'F');
  doc.setFillColor(255, 255, 255);
  doc.circle(gcx, gcy, 0.7, 'F');

  // Scale ticks labels
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.5);
  doc.setTextColor(100, 116, 139);
  doc.text('0,0', gcx - rOut - 1.5, gcy + 1, { align: 'right' });
  doc.text('1,5', gcx, gcy - rOut - 1.3, { align: 'center' });
  doc.text('3,0+', gcx + rOut + 1.5, gcy + 1, { align: 'left' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(rcColor[0], rcColor[1], rcColor[2]);
  doc.text(
    model.rcRatio > 0 ? `R/C ${model.rcRatio.toFixed(2)}x` : 'Menunggu Panen',
    gcx,
    gcy + 4.8,
    { align: 'center' }
  );

  // Subtle horizontal divider between gauge and yield benchmark
  doc.setDrawColor(232, 238, 233);
  doc.setLineWidth(0.2);
  doc.line(x + 6, y + 39.2, x + w - 6, y + 39.2);

  // Bottom Half: Horizontal Yield Benchmark Bars
  const maxYield = Math.max(1, ...model.yieldComparison.map((item) => item.valueTonHa)) * 1.1;
  const barX = x + 31;
  const maxBarW = w - 48;
  model.yieldComparison.forEach((item, idx) => {
    const by = y + 43 + idx * 6.3;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(51, 65, 85);
    doc.text(item.label, x + 5.5, by + 2.8);

    // Track
    doc.setFillColor(236, 241, 237);
    doc.roundedRect(barX, by, maxBarW, 3.3, 1.4, 1.4, 'F');

    // Fill
    const fw = Math.max(item.valueTonHa > 0 ? 1.8 : 0, (item.valueTonHa / maxYield) * maxBarW);
    if (fw > 0) {
      doc.setFillColor(item.color[0], item.color[1], item.color[2]);
      doc.roundedRect(barX, by, fw, 3.3, 1.4, 1.4, 'F');
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.1);
    doc.setTextColor(15, 23, 42);
    doc.text(`${item.valueTonHa.toFixed(2)} t/ha`, x + w - 4.5, by + 2.8, { align: 'right' });
  });
}

function drawExpenseDonutCard(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  model: FarmerSeasonPdfModel
): void {
  drawCardFrame(
    doc,
    x,
    y,
    w,
    h,
    'Struktur Biaya Produksi',
    'Proporsi modal per kategori pengeluaran',
    `${model.expenseBreakdown.length} POS`,
    [14, 79, 44]
  );

  const cx = x + 24.5;
  const cy = y + 38.5;
  const rOuter = 17.5;
  const rInner = 10.2;

  if (model.expenseBreakdown.length === 0) {
    drawArcSegment(doc, cx, cy, rOuter, rInner, 0, Math.PI * 2, [226, 232, 227]);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.4);
    doc.setTextColor(100, 116, 139);
    doc.text('Belum Ada', cx, cy - 0.5, { align: 'center' });
    doc.text('Biaya', cx, cy + 3, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Catat transaksi pengeluaran di Buku Kas\nuntuk menampilkan grafik komposisi biaya.',
      x + 47,
      cy - 2,
      { maxWidth: 40 }
    );
    return;
  }

  let currentAngle = -Math.PI / 2;
  const total = model.expenseBreakdown.reduce((s, item) => s + item.amountIdr, 0);
  model.expenseBreakdown.forEach((slice) => {
    const sweep = total > 0 ? (slice.amountIdr / total) * Math.PI * 2 : 0;
    drawArcSegment(doc, cx, cy, rOuter, rInner, currentAngle, currentAngle + sweep, slice.color);
    currentAngle += sweep;
  });

  // Thin white separator lines between slices for crisp look
  if (model.expenseBreakdown.length > 1) {
    let sepAngle = -Math.PI / 2;
    doc.setDrawColor(255, 255, 255);
    doc.setLineWidth(0.5);
    model.expenseBreakdown.forEach((slice) => {
      const sweep = total > 0 ? (slice.amountIdr / total) * Math.PI * 2 : 0;
      doc.line(
        cx + rInner * Math.cos(sepAngle),
        cy + rInner * Math.sin(sepAngle),
        cx + rOuter * Math.cos(sepAngle),
        cy + rOuter * Math.sin(sepAngle)
      );
      sepAngle += sweep;
    });
  }

  // Center Total label
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.2);
  doc.setTextColor(100, 116, 139);
  doc.text('TOTAL BIAYA', cx, cy - 1.5, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.6);
  doc.setTextColor(15, 23, 42);
  doc.text(formatCompactIdr(total).replace('Rp ', ''), cx, cy + 2.5, { align: 'center' });

  // Legend on right side
  const lx = x + 46.5;
  const startLy = y + 20.5;
  const rowStep = Math.min(8.2, 41 / Math.max(1, model.expenseBreakdown.length));

  model.expenseBreakdown.forEach((slice, idx) => {
    const ly = startLy + idx * rowStep;
    doc.setFillColor(slice.color[0], slice.color[1], slice.color[2]);
    doc.roundedRect(lx, ly - 2.3, 2.7, 2.7, 0.5, 0.5, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(30, 41, 59);
    doc.text(slice.label, lx + 4.1, ly - 0.1, { maxWidth: 28 });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(slice.color[0], slice.color[1], slice.color[2]);
    doc.text(`${slice.sharePct.toFixed(1)}%`, x + w - 4, ly - 0.1, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.6);
    doc.setTextColor(100, 116, 139);
    doc.text(formatCompactIdr(slice.amountIdr), lx + 4.1, ly + 2.7);
  });
}

function drawNpkComplianceCard(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  model: FarmerSeasonPdfModel
): void {
  const overallColor = nutrientColor(model.compliancePct);
  const badgeText =
    model.compliancePct >= 85
      ? `${model.compliancePct}% OPTIMAL`
      : model.compliancePct >= 60
        ? `${model.compliancePct}% CUKUP`
        : `${model.compliancePct}% KURANG`;

  drawCardFrame(
    doc,
    x,
    y,
    w,
    h,
    'Kepatuhan Hara Presisi N-P-K',
    'Realisasi pemupukan vs dosis rekomendasi',
    badgeText,
    overallColor
  );

  const trackX = x + 6;
  const trackW = w - 12;

  model.npkBars.forEach((bar, idx) => {
    const by = y + 18 + idx * 14.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(15, 23, 42);
    doc.text(bar.label, trackX, by);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(bar.color[0], bar.color[1], bar.color[2]);
    doc.text(`${bar.pct}%`, trackX + trackW, by, { align: 'right' });

    // Background track (represents 100% target at 88% width so >100% fits neatly)
    const barY = by + 2;
    const barH = 4.6;
    doc.setFillColor(232, 238, 233);
    doc.roundedRect(trackX, barY, trackW, barH, 2.0, 2.0, 'F');

    // Fill width clamped to 112% visual scale
    const ratio = Math.min(1.0, bar.pct / 115);
    const fillW = Math.max(bar.pct > 0 ? 2.5 : 0, ratio * trackW);
    if (fillW > 0) {
      doc.setFillColor(bar.color[0], bar.color[1], bar.color[2]);
      doc.roundedRect(trackX, barY, fillW, barH, 2.0, 2.0, 'F');
    }

    // 100% target marker line
    const targetX = trackX + (100 / 115) * trackW;
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.35);
    doc.line(targetX, barY - 0.8, targetX, barY + barH + 0.8);

    // Sub-detail
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Teraplikasi: ${bar.appliedKg.toLocaleString('id-ID')} kg  |  Target: ${bar.targetKg.toLocaleString('id-ID')} kg`,
      trackX,
      barY + barH + 3.2
    );
  });

  // Target legend note at bottom
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.6);
  doc.setTextColor(100, 116, 139);
  doc.text('Garis hitam vertikal = batas target dosis rekomendasi 100%', trackX, y + h - 3.2);
}

function drawStrategicInsightsPanel(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  model: FarmerSeasonPdfModel
): void {
  doc.setFillColor(11, 35, 22);
  doc.roundedRect(x, y, w, h, 2.4, 2.4, 'F');

  // Subtle decorative emerald highlight circle kept fully inside box
  doc.setDrawColor(28, 93, 36);
  doc.setLineWidth(0.28);
  doc.circle(x + w - 13, y + 13, 8.5, 'S');

  // Bright left accent bar
  doc.setFillColor(34, 197, 94);
  doc.roundedRect(x, y, 2.2, h, 1, 1, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.3);
  doc.setTextColor(74, 222, 128);
  doc.text('RINGKASAN EKSEKUTIF & REKOMENDASI STRATEGIS OTOMATIS', x + 6, y + 7.2);

  doc.setDrawColor(38, 86, 52);
  doc.setLineWidth(0.2);
  doc.line(x + 6, y + 9.5, x + w - 6, y + 9.5);

  let iy = y + 14.8;
  model.insights.slice(0, 3).forEach((item) => {
    // Tag badge
    doc.setFillColor(20, 62, 36);
    doc.setDrawColor(item.accent[0], item.accent[1], item.accent[2]);
    doc.setLineWidth(0.22);
    doc.roundedRect(x + 6, iy - 3.2, 20.5, 5.2, 1, 1, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.4);
    doc.setTextColor(item.accent[0], item.accent[1], item.accent[2]);
    doc.text(item.tag, x + 16.25, iy + 0.3, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.6);
    doc.setTextColor(232, 244, 234);
    const wrapped = doc.splitTextToSize(item.text, w - 58);
    doc.text(wrapped.slice(0, 2), x + 29.5, iy + 0.2);
    iy += wrapped.length > 1 ? 10.6 : 8.8;
  });
}

function drawMonthlyTrendCard(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  model: FarmerSeasonPdfModel
): void {
  drawCardFrame(
    doc,
    x,
    y,
    w,
    h,
    'Tren Arus Kas Bulanan',
    'Histori pemasukan (hijau) vs pengeluaran (oranye) per bulan',
    `${model.monthlyTrend.length} BLN`,
    [14, 79, 44]
  );

  if (model.monthlyTrend.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Belum ada data bulanan yang cukup untuk menampilkan grafik tren arus kas.',
      x + w / 2,
      y + h / 2 + 3,
      { align: 'center' }
    );
    return;
  }

  const plotX = x + 18;
  const plotY = y + 15.5;
  const plotW = w - 24;
  const plotH = Math.max(12, h - 23.5);
  const maxVal = Math.max(
    1_000_000,
    ...model.monthlyTrend.flatMap((m) => [m.incomeIdr, m.expenseIdr])
  ) * 1.15;

  // Gridlines + Y-axis labels
  doc.setDrawColor(230, 236, 231);
  doc.setLineWidth(0.18);
  for (let i = 0; i <= 3; i += 1) {
    const gy = plotY + plotH - (i / 3) * plotH;
    doc.line(plotX, gy, plotX + plotW, gy);
    const val = (maxVal * i) / 3;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.2);
    doc.setTextColor(100, 116, 139);
    doc.text(i === 0 ? '0' : formatCompactIdr(val).replace('Rp ', ''), plotX - 2, gy + 1.4, {
      align: 'right',
    });
  }

  const count = model.monthlyTrend.length;
  const slotW = plotW / count;
  const barW = Math.min(9, slotW * 0.34);

  model.monthlyTrend.forEach((m, idx) => {
    const center = plotX + idx * slotW + slotW / 2;
    const hIn = (m.incomeIdr / maxVal) * plotH;
    const hOut = (m.expenseIdr / maxVal) * plotH;

    if (m.incomeIdr > 0) {
      doc.setFillColor(22, 163, 74);
      doc.roundedRect(center - barW - 0.8, plotY + plotH - Math.max(1.2, hIn), barW, Math.max(1.2, hIn), 0.7, 0.7, 'F');
    }
    if (m.expenseIdr > 0) {
      doc.setFillColor(234, 88, 12);
      doc.roundedRect(center + 0.8, plotY + plotH - Math.max(1.2, hOut), barW, Math.max(1.2, hOut), 0.7, 0.7, 'F');
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.0);
    doc.setTextColor(71, 85, 105);
    doc.text(m.label, center, plotY + plotH + 4.4, { align: 'center' });
  });

  // Mini color legend placed cleanly inside top-right below card divider
  const legY = y + 13.8;
  doc.setFillColor(22, 163, 74);
  doc.rect(x + w - 58, legY - 2.1, 2.4, 2.4, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(5.5);
  doc.setTextColor(51, 65, 85);
  doc.text('Pemasukan', x + w - 54.4, legY);

  doc.setFillColor(234, 88, 12);
  doc.rect(x + w - 34, legY - 2.1, 2.4, 2.4, 'F');
  doc.text('Pengeluaran', x + w - 30.4, legY);
}

function addCorporatePageFooters(doc: jsPDF): void {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(210, 222, 212);
    doc.setLineWidth(0.25);
    doc.line(12, pageHeight - 11.5, pageWidth - 12, pageHeight - 11.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    doc.setTextColor(28, 93, 36);
    doc.text('JAGUNG PINTAR', 12, pageHeight - 7);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.6);
    doc.setTextColor(100, 116, 139);
    doc.text('|  Sistem Agro-Analitik Budidaya Jagung Presisi', 36.5, pageHeight - 7);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    doc.setTextColor(71, 85, 105);
    doc.text(`Halaman ${i} dari ${totalPages}`, pageWidth - 12, pageHeight - 7, { align: 'right' });
  }
}

export function buildFarmerSeasonPdfDoc(input: FarmerSeasonPdfInput): {
  doc: jsPDF;
  filename: string;
} {
  const model = buildFarmerSeasonPdfModel(input);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;
  const contentW = pageWidth - margin * 2; // 186mm

  // Soft executive off-white canvas on Page 1
  doc.setFillColor(246, 249, 246);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  // ==================== PAGE 1: EXECUTIVE DASHBOARD ====================
  drawExecutiveHeroBanner(doc, model, pageWidth);

  // Farm Identity Strip (y: 42..62)
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(218, 226, 219);
  doc.setLineWidth(0.28);
  doc.roundedRect(margin, 42, contentW, 20.5, 2, 2, 'FD');
  doc.setFillColor(28, 93, 36);
  doc.roundedRect(margin, 42, 1.8, 20.5, 0.8, 0.8, 'F');

  const metaCols = [
    { x: margin + 4.8, divX: margin + 62, maxW: 54.5, pairs: [model.metaPairs[0], model.metaPairs[1]] },
    { x: margin + 64.8, divX: margin + 124, maxW: 56.5, pairs: [model.metaPairs[2], model.metaPairs[3]] },
    { x: margin + 126.8, divX: 0, maxW: 56.0, pairs: [model.metaPairs[4], model.metaPairs[5]] },
  ];
  metaCols.forEach((col, cIdx) => {
    if (cIdx > 0) {
      doc.setDrawColor(229, 236, 230);
      doc.setLineWidth(0.2);
      doc.line(col.x - 2.8, 45, col.x - 2.8, 59.5);
    }
    col.pairs.forEach(([lbl, val], rIdx) => {
      const py = 47.5 + rIdx * 8.6;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.5);
      doc.setTextColor(100, 116, 139);
      doc.text(lbl.toUpperCase(), col.x, py);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.4);
      doc.setTextColor(15, 23, 42);
      const line = doc.splitTextToSize(val, col.maxW)[0] ?? val;
      doc.text(line, col.x, py + 3.6);
    });
  });

  // 4 Futuristic KPI Hero Cards (y: 65.5..89.5)
  const boxGap = 3.2;
  const boxWidth = (contentW - boxGap * 3) / 4;
  const boxY = 65.5;
  const boxH = 23.5;

  model.kpiBoxes.forEach((kpi, idx) => {
    const x = margin + idx * (boxWidth + boxGap);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(218, 226, 219);
    doc.setLineWidth(0.26);
    doc.roundedRect(x, boxY, boxWidth, boxH, 2.2, 2.2, 'FD');

    // Top accent bar
    doc.setFillColor(kpi.accent[0], kpi.accent[1], kpi.accent[2]);
    doc.roundedRect(x, boxY, boxWidth, 1.8, 0.8, 0.8, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(100, 116, 139);
    doc.text(kpi.label.toUpperCase(), x + 3.5, boxY + 6.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.2);
    doc.setTextColor(15, 23, 42);
    doc.text(kpi.value, x + 3.5, boxY + 13.8, { maxWidth: boxWidth - 7 });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.3);
    doc.setTextColor(kpi.accent[0], kpi.accent[1], kpi.accent[2]);
    doc.text(kpi.note, x + 3.5, boxY + 19.6, { maxWidth: boxWidth - 7 });
  });

  // Visual Charts Row 1 (y: 93..157)
  const halfGap = 3.6;
  const halfW = (contentW - halfGap) / 2;
  drawCashflowBarChart(doc, margin, 93, halfW, 63, model);
  drawYieldAndRcGaugeCard(doc, margin + halfW + halfGap, 93, halfW, 63, model);

  // Visual Charts Row 2 (y: 160..225)
  drawExpenseDonutCard(doc, margin, 160, halfW, 65, model);
  drawNpkComplianceCard(doc, margin + halfW + halfGap, 160, halfW, 65, model);

  // Executive Insights Panel (y: 229..277)
  drawStrategicInsightsPanel(doc, margin, 229, contentW, 48, model);

  // ==================== PAGE 2: TREND, TABLES & SIGN-OFF ====================
  doc.addPage();
  doc.setFillColor(246, 249, 246);
  doc.rect(0, 0, pageWidth, pageHeight, 'F');

  // Compact sub-header
  doc.setFillColor(11, 35, 22);
  doc.rect(0, 0, pageWidth, 21, 'F');
  doc.setFillColor(34, 197, 94);
  doc.rect(0, 20.5, pageWidth, 1.1, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text('RINCIAN OPERASIONAL, PANEN & BUKU KAS', margin, 10);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(203, 230, 208);
  doc.text(
    normalizePdfText(`${model.blockName} | ${model.farmerName} | Musim Tanam ${model.seasonNumber} | ${model.generatedDate}`),
    margin,
    15.8
  );

  // Monthly Trend Chart
  let cursorY = 24;
  drawMonthlyTrendCard(doc, margin, cursorY, contentW, 38, model);
  cursorY += 42;

  // Compact Economic & Harvest Summary Strip (rich farmer-friendly details)
  const hs = model.harvestSummary;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(218, 226, 219);
  doc.setLineWidth(0.25);
  doc.roundedRect(margin, cursorY, contentW, 27.5, 2, 2, 'FD');
  doc.setFillColor(28, 93, 36);
  doc.roundedRect(margin, cursorY, 1.6, 27.5, 0.8, 0.8, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.6);
  doc.setTextColor(15, 23, 42);
  doc.text('RINGKASAN EKONOMI PANEN & ARUS KAS', margin + 5, cursorY + 5.0);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(5.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Periode: ${hs.dateRangeLabel}`, pageWidth - margin - 6.5, cursorY + 5.0, {
    align: 'right',
  });
  doc.setDrawColor(232, 238, 233);
  doc.line(margin + 5, cursorY + 6.8, pageWidth - margin - 5, cursorY + 6.8);

  const summaryCells: Array<{ label: string; value: string; accent?: [number, number, number] }> = [
    {
      label: hs.hasHarvest ? `HARGA JUAL (${hs.moistureBadgeLabel})` : 'HARGA JUAL AKTUAL',
      value: hs.hasHarvest ? `${formatIdr(hs.actualAvgPriceIdr)}/kg` : '-',
    },
    {
      label: hs.hasHarvest ? `HPP JUAL (${hs.moistureBadgeLabel})` : 'ESTIMASI HPP',
      value: hs.hasHarvest ? `${formatIdr(hs.actualSoldHppIdr)}/kg` : '-',
    },
    {
      label: 'MARGIN HARGA / KG',
      value: hs.hasHarvest
        ? `${hs.priceMarginPerKgIdr >= 0 ? '+' : ''}${formatIdr(hs.priceMarginPerKgIdr)}`
        : '-',
      accent: hs.hasHarvest
        ? hs.priceMarginPerKgIdr >= 0
          ? [22, 163, 74]
          : [220, 38, 38]
        : undefined,
    },
    {
      label: 'RENDEMEN KE KA 14%',
      value: hs.hasHarvest ? `${hs.yieldConversionPct.toFixed(1)}%` : '-',
    },
    {
      label: 'MODAL / HEKTAR',
      value: formatCompactIdr(hs.expensePerHaIdr),
    },
    {
      label: 'PENDAPATAN / HEKTAR',
      value: formatCompactIdr(hs.incomePerHaIdr),
    },
    {
      label: 'B/C RATIO | MARGIN %',
      value: `${hs.bcRatio.toFixed(2)}x | ${hs.profitMarginPct.toFixed(1)}%`,
    },
    {
      label: 'BEP HARGA (14% KA)',
      value: hs.bepPriceIdrPerKg > 0 ? `${formatIdr(hs.bepPriceIdrPerKg)}/kg` : '-',
    },
  ];

  const colCount = 4;
  const cellW = (contentW - 10) / colCount;
  summaryCells.forEach((cell, idx) => {
    const row = Math.floor(idx / colCount);
    const col = idx % colCount;
    const cx = margin + 5 + col * cellW;
    const cy = cursorY + 11.4 + row * 9.0;
    if (col > 0) {
      doc.setDrawColor(238, 242, 239);
      doc.setLineWidth(0.18);
      doc.line(cx - 2, cy - 3.0, cx - 2, cy + 3.4);
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.2);
    doc.setTextColor(100, 116, 139);
    doc.text(cell.label, cx, cy);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.0);
    if (cell.accent) {
      doc.setTextColor(cell.accent[0], cell.accent[1], cell.accent[2]);
    } else {
      doc.setTextColor(15, 23, 42);
    }
    doc.text(normalizePdfText(cell.value), cx, cy + 3.5, { maxWidth: cellW - 4 });
  });

  cursorY += 32.0;

  // Harvest Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.0);
  doc.setTextColor(11, 35, 22);
  doc.text(`RINGKASAN CATATAN PANEN (${model.harvestRows.length} KALI)`, margin, cursorY);

  if (model.harvestRows.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('Belum ada catatan panen pada musim tanam ini.', margin, cursorY + 5.5);
    cursorY += 12;
  } else {
    autoTable(doc, {
      startY: cursorY + 2.2,
      tableWidth: contentW,
      margin: { left: margin, right: margin },
      head: [['Tanggal', 'Umur', 'Bentuk / Catatan', 'Bruto', 'KA', 'Harga/kg', 'Setara 14%', 'Nilai Jual']],
      body: model.harvestRows,
      foot: [[
        'TOTAL',
        `${model.harvestRows.length}x`,
        model.harvestSummary.primaryFormLabel,
        `${model.harvestTotals.grossWeightKg.toLocaleString('id-ID')} kg`,
        `${model.harvestTotals.avgMoisturePct.toFixed(1)}%`,
        normalizePdfText(formatIdr(model.harvestTotals.avgPricePerKgIdr)),
        `${model.harvestTotals.dryShelled14Kg.toLocaleString('id-ID')} kg`,
        normalizePdfText(formatIdr(model.harvestTotals.grossRevenueIdr)),
      ]],
      theme: 'striped',
      styles: {
        font: 'helvetica',
        fontSize: 6.2,
        cellPadding: { top: 1.5, right: 3.6, bottom: 1.5, left: 1.6 },
        textColor: [20, 24, 21],
        lineColor: [222, 230, 223],
        lineWidth: 0.15,
        overflow: 'linebreak',
      },
      headStyles: {
        fillColor: [14, 43, 24],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 6.2,
        cellPadding: { top: 1.6, right: 3.6, bottom: 1.6, left: 1.6 },
      },
      footStyles: {
        fillColor: [232, 244, 234],
        textColor: [14, 43, 24],
        fontStyle: 'bold',
        fontSize: 6.1,
        cellPadding: { top: 1.6, right: 3.6, bottom: 1.6, left: 1.6 },
      },
      columnStyles: {
        0: { cellWidth: 19 },
        1: { cellWidth: 13.5 },
        3: { halign: 'right', cellWidth: 22.5 },
        4: { halign: 'right', cellWidth: 13.5 },
        5: { halign: 'right', cellWidth: 21 },
        6: { halign: 'right', cellWidth: 23.5 },
        7: { halign: 'right', cellWidth: 31 },
      },
      didParseCell: (data) => {
        if ((data.section === 'head' || data.section === 'foot') && data.column.index >= 3) {
          data.cell.styles.halign = 'right';
        }
      },
    });
    cursorY =
      ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ??
        cursorY + 18) + 5.0;
  }

  // Cashbook Table
  if (cursorY > 240) {
    doc.addPage();
    doc.setFillColor(246, 249, 246);
    doc.rect(0, 0, pageWidth, pageHeight, 'F');
    cursorY = 18;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.0);
  doc.setTextColor(11, 35, 22);
  doc.text(`RINGKASAN BUKU KAS USAHA TANI (${model.cashbookRows.length} TRANSAKSI)`, margin, cursorY);

  if (model.cashbookRows.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('Belum ada transaksi buku kas pada musim tanam ini.', margin, cursorY + 5.5);
    cursorY += 12;
  } else {
    autoTable(doc, {
      startY: cursorY + 2.2,
      tableWidth: contentW,
      margin: { left: margin, right: margin },
      head: [['Tanggal', 'Jenis', 'Kategori', 'Keterangan Transaksi', 'Nominal']],
      body: model.cashbookRows,
      foot: [[
        'SALDO',
        `${model.cashbookRows.length} trx`,
        normalizePdfText(`+${formatCompactIdr(model.cashbookTotals.incomeIdr).replace('Rp ', '')}`),
        normalizePdfText(`Biaya -${formatCompactIdr(model.cashbookTotals.expenseIdr).replace('Rp ', '')}`),
        normalizePdfText(formatIdr(model.cashbookTotals.netBalanceIdr)),
      ]],
      theme: 'striped',
      headStyles: {
        fillColor: [14, 43, 24],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 6.4,
        cellPadding: { top: 1.5, right: 4.5, bottom: 1.5, left: 1.8 },
      },
      footStyles: {
        fillColor: [232, 244, 234],
        textColor: [14, 43, 24],
        fontStyle: 'bold',
        fontSize: 6.3,
        cellPadding: { top: 1.5, right: 4.5, bottom: 1.5, left: 1.8 },
      },
      styles: {
        font: 'helvetica',
        fontSize: 6.3,
        cellPadding: { top: 1.35, right: 4.5, bottom: 1.35, left: 1.8 },
        textColor: [20, 24, 21],
        lineColor: [222, 230, 223],
        lineWidth: 0.15,
        overflow: 'linebreak',
      },
      columnStyles: {
        0: { cellWidth: 21 },
        1: { cellWidth: 15 },
        2: { cellWidth: 44 },
        4: { halign: 'right', cellWidth: 45 },
      },
      didParseCell: (data) => {
        if ((data.section === 'head' || data.section === 'foot') && data.column.index === 4) {
          data.cell.styles.halign = 'right';
        }
        if (data.section === 'body' && (data.column.index === 1 || data.column.index === 4)) {
          const flow = model.cashbookFlowTypes[data.row.index];
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.textColor = flow === 'income' ? [21, 128, 61] : [185, 28, 28];
        }
      },
    });
    cursorY =
      ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ??
        cursorY + 20) + 5.0;
  }

  // Expense Category Recap Table (compact summary matching Excel export)
  if (model.expenseRecapRows.length > 0) {
    if (cursorY > 240) {
      doc.addPage();
      doc.setFillColor(246, 249, 246);
      doc.rect(0, 0, pageWidth, pageHeight, 'F');
      cursorY = 18;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.0);
    doc.setTextColor(11, 35, 22);
    doc.text('REKAPITULASI BIAYA PER KATEGORI', margin, cursorY);

    const totalExpTx = model.expenseRecapRows.reduce((s, r) => s + r.txCount, 0);
    const totalExpIdr = model.expenseRecapRows.reduce((s, r) => s + r.totalIdr, 0);
    autoTable(doc, {
      startY: cursorY + 2.2,
      tableWidth: contentW,
      margin: { left: margin, right: margin },
      head: [['Kategori Biaya', 'Jml. Trx', 'Total Biaya', 'Porsi (%)']],
      body: model.expenseRecapRows.map((r) => [
        r.categoryLabel,
        `${r.txCount} trx`,
        normalizePdfText(formatIdr(r.totalIdr)),
        `${r.sharePct.toFixed(1)}%`,
      ]),
      foot: [[
        'TOTAL PENGELUARAN',
        `${totalExpTx} trx`,
        normalizePdfText(formatIdr(totalExpIdr)),
        '100.0%',
      ]],
      theme: 'striped',
      headStyles: {
        fillColor: [14, 43, 24],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 6.4,
        cellPadding: { top: 1.5, right: 4.5, bottom: 1.5, left: 1.8 },
      },
      footStyles: {
        fillColor: [232, 244, 234],
        textColor: [14, 43, 24],
        fontStyle: 'bold',
        fontSize: 6.3,
        cellPadding: { top: 1.5, right: 4.5, bottom: 1.5, left: 1.8 },
      },
      styles: {
        font: 'helvetica',
        fontSize: 6.3,
        cellPadding: { top: 1.35, right: 4.5, bottom: 1.35, left: 1.8 },
        textColor: [20, 24, 21],
        lineColor: [222, 230, 223],
        lineWidth: 0.15,
      },
      columnStyles: {
        1: { halign: 'right', cellWidth: 28 },
        2: { halign: 'right', cellWidth: 48 },
        3: { halign: 'right', cellWidth: 26 },
      },
      didParseCell: (data) => {
        if ((data.section === 'head' || data.section === 'foot') && data.column.index >= 1) {
          data.cell.styles.halign = 'right';
        }
      },
    });
    cursorY =
      ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ??
        cursorY + 18) + 6.0;
  }

  // Dynamic Corporate Sign-Off Block (rendered ONLY when user fills at least 1 signatory)
  if (model.signatories.length > 0) {
    const perRow =
      model.signatories.length === 1
        ? 1
        : model.signatories.length === 2
          ? 2
          : 3;
    const rows: Array<Array<{ name: string; role: string }>> = [];
    for (let i = 0; i < model.signatories.length; i += perRow) {
      rows.push(model.signatories.slice(i, i + perRow));
    }

    const rowHeight = 23;
    const headerHeight = 9.5;
    const bottomPad = 4;
    const pageBottomLimit = pageHeight - 16;

    // Start new page if even header + 1st row won't fit cleanly
    if (cursorY + headerHeight + rowHeight + bottomPad > pageBottomLimit) {
      doc.addPage();
      doc.setFillColor(246, 249, 246);
      doc.rect(0, 0, pageWidth, pageHeight, 'F');
      cursorY = 18;
    }

    let rowIdx = 0;
    let isContinuation = false;

    while (rowIdx < rows.length) {
      const availHeight = pageBottomLimit - cursorY;
      const maxRowsHere = Math.max(
        1,
        Math.floor((availHeight - headerHeight - bottomPad) / rowHeight)
      );
      const chunkRows = rows.slice(rowIdx, rowIdx + maxRowsHere);
      const cardH = headerHeight + chunkRows.length * rowHeight + bottomPad;

      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(218, 226, 219);
      doc.setLineWidth(0.25);
      doc.roundedRect(margin, cursorY, contentW, cardH, 2, 2, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.2);
      doc.setTextColor(100, 116, 139);
      doc.text(
        isContinuation
          ? 'PENGESAHAN LAPORAN MUSIM TANAM (LANJUTAN)'
          : 'PENGESAHAN LAPORAN MUSIM TANAM',
        margin + 6,
        cursorY + 5.6
      );
      doc.text(`Dicetak: ${model.generatedDate}`, pageWidth - margin - 6, cursorY + 5.6, {
        align: 'right',
      });

      chunkRows.forEach((rowItems, localRowIdx) => {
        const ry = cursorY + headerHeight + localRowIdx * rowHeight;
        const colW = contentW / perRow;
        const rowUsedW = rowItems.length * colW;
        const startOffsetX = margin + (contentW - rowUsedW) / 2;
        const lineW = Math.min(54, colW - 10);

        rowItems.forEach((signer, colIdx) => {
          const cx = startOffsetX + colIdx * colW + colW / 2;
          const lineY = ry + 12.5;
          doc.setDrawColor(148, 163, 184);
          doc.setLineWidth(0.25);
          doc.line(cx - lineW / 2, lineY, cx + lineW / 2, lineY);

          if (signer.name) {
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(7.1);
            doc.setTextColor(15, 23, 42);
            doc.text(signer.name, cx, lineY + 3.9, {
              align: 'center',
              maxWidth: colW - 6,
            });
          }

          if (signer.role) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(6.1);
            doc.setTextColor(100, 116, 139);
            doc.text(signer.role, cx, lineY + (signer.name ? 7.2 : 4.2), {
              align: 'center',
              maxWidth: colW - 6,
            });
          }
        });
      });

      rowIdx += chunkRows.length;
      cursorY += cardH + 6;
      if (rowIdx < rows.length) {
        doc.addPage();
        doc.setFillColor(246, 249, 246);
        doc.rect(0, 0, pageWidth, pageHeight, 'F');
        cursorY = 18;
        isContinuation = true;
      }
    }
  }

  addCorporatePageFooters(doc);
  return { doc, filename: model.filename };
}

export function downloadFarmerSeasonPdf(
  input: FarmerSeasonPdfInput
): { ok: true; filename: string } | { ok: false; error: string } {
  try {
    const { doc, filename } = buildFarmerSeasonPdfDoc(input);
    doc.save(filename);
    return { ok: true, filename };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal membuat file PDF.',
    };
  }
}

export function downloadResearchReportPdf(
  input: ResearchReportPdfInput
): { ok: true; filename: string } | { ok: false; error: string } {
  try {
    const model = buildResearchReportPdfModel(input);
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();

    // Header band
    doc.setFillColor(28, 93, 36);
    doc.rect(0, 0, pageWidth, 23, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13.5);
    doc.setTextColor(255, 255, 255);
    doc.text(model.title, 14, 10.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(230, 244, 232);
    doc.text(model.subtitle, 14, 17.5);

    // 4 KPI cards
    const boxGap = 4;
    const boxWidth = (pageWidth - 28 - boxGap * 3) / 4;
    const boxY = 28;
    model.kpiBoxes.forEach((kpi, idx) => {
      const x = 14 + idx * (boxWidth + boxGap);
      doc.setFillColor(250, 250, 247);
      doc.setDrawColor(214, 210, 197);
      doc.roundedRect(x, boxY, boxWidth, 18, 2, 2, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(87, 83, 78);
      doc.text(kpi.label.toUpperCase(), x + 3, boxY + 5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(28, 93, 36);
      doc.text(kpi.value, x + 3, boxY + 11.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(87, 83, 78);
      doc.text(kpi.note, x + 3, boxY + 16);
    });

    let cursorY = boxY + 24;

    if (model.varietyRows.length > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(20, 24, 21);
      doc.text('Ringkasan Kinerja Varietas', 14, cursorY);

      autoTable(doc, {
        startY: cursorY + 3,
        margin: { left: 14, right: 14 },
        head: [['Varietas', 'Cakupan Petak', 'Rata-rata Hasil 14%', 'Kepatuhan Hara', 'Margin / Ha']],
        body: model.varietyRows,
        theme: 'striped',
        headStyles: {
          fillColor: [28, 93, 36],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 8.5,
        },
        styles: {
          font: 'helvetica',
          fontSize: 8.5,
          cellPadding: 2.2,
          textColor: [20, 24, 21],
        },
        columnStyles: {
          1: { halign: 'right' },
          2: { halign: 'right' },
          3: { halign: 'right' },
          4: { halign: 'right' },
        },
      });
      cursorY =
        ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ??
          cursorY + 24) + 8;
    }

    if (cursorY > 175) {
      doc.addPage();
      cursorY = 18;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(20, 24, 21);
    doc.text(`Daftar Evaluasi Petak (${model.plotRows.length} petak)`, 14, cursorY);

    autoTable(doc, {
      startY: cursorY + 3,
      margin: { left: 14, right: 14 },
      head: [['Petani (Petak)', 'Desa', 'Varietas', 'Luas', 'Hasil 14%', 'Kepatuhan', 'Margin Bersih', 'Status']],
      body: model.plotRows,
      theme: 'striped',
      headStyles: {
        fillColor: [28, 93, 36],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8,
      },
      styles: {
        font: 'helvetica',
        fontSize: 8,
        cellPadding: 2,
        textColor: [20, 24, 21],
      },
      columnStyles: {
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right' },
        6: { halign: 'right' },
      },
    });

    addCorporatePageFooters(doc);
    doc.save(model.filename);
    return { ok: true, filename: model.filename };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal membuat file PDF penelitian.',
    };
  }
}
