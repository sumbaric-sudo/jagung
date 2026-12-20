import type {
  BlockMetrics,
  BlockProfile,
  CashbookCategory,
  CashbookEntry,
  HarvestLog,
} from '../types/agronomy';
import type { FarmEconomicsResult } from './economicsEngine';
import {
  CASHBOOK_CATEGORY_LABELS,
  getRecordSeason,
  HARVEST_FORM_LABELS,
} from './farmMetrics';
import { sanitizePdfFilename } from './pdfReportGenerator';

export interface FarmerSeasonExcelInput {
  block: BlockProfile;
  seasonNumber: number;
  hstDays: number;
  phaseLabel: string;
  metrics: BlockMetrics;
  economics: FarmEconomicsResult;
  seasonHarvests: HarvestLog[];
  seasonCashbook: CashbookEntry[];
  generatedDateIso?: string;
}

export interface ExcelHarvestRow {
  date: string;
  hstLabel: string;
  harvestForm: string;
  grossWeightKg: number;
  moisturePct: number;
  dryShelled14Kg: number;
  pricePerKgIdr: number;
  grossRevenueIdr: number;
  notes: string;
}

export interface ExcelCashbookRow {
  date: string;
  flowLabel: 'Pemasukan' | 'Pengeluaran';
  categoryLabel: string;
  description: string;
  incomeIdr: number;
  expenseIdr: number;
  runningBalanceIdr: number;
}

export interface ExcelExpenseRecapRow {
  categoryKey: Exclude<CashbookCategory, 'harvest'>;
  categoryLabel: string;
  txCount: number;
  totalIdr: number;
  sharePct: number;
}

export interface FarmerSeasonExcelModel {
  filename: string;
  title: string;
  subtitle: string;
  generatedDate: string;
  profileRows: Array<{ label: string; value: string }>;
  kpiRows: Array<{ label: string; value: number | string; format: 'idr' | 'num1' | 'num2' | 'pct' | 'text'; note: string }>;
  npkRows: Array<{ nutrient: string; appliedKg: number; targetKg: number; compliancePct: number; status: string }>;
  harvestRows: ExcelHarvestRow[];
  harvestTotals: {
    grossWeightKg: number;
    avgMoisturePct: number;
    dryShelled14Kg: number;
    grossRevenueIdr: number;
  };
  cashbookRows: ExcelCashbookRow[];
  cashbookTotals: {
    incomeIdr: number;
    expenseIdr: number;
    netBalanceIdr: number;
  };
  expenseRecapRows: ExcelExpenseRecapRow[];
  expenseRecapTotalIdr: number;
}

/**
 * Neutralize spreadsheet formula-injection prefixes on untrusted free-text cells
 * while leaving regular farmer notes readable.
 */
export function sanitizeExcelText(value: unknown): string {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  return /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
}

function getNutrientStatus(pct: number): string {
  if (pct >= 85) return 'Optimal';
  if (pct >= 60) return 'Perlu Tambahan';
  return 'Kurang';
}

export function buildFarmerSeasonExcelModel(
  input: FarmerSeasonExcelInput
): FarmerSeasonExcelModel {
  const today = input.generatedDateIso ?? new Date().toISOString().slice(0, 10);
  const safeBlock = sanitizePdfFilename(input.block.block_name, 'petak');
  const filename = `laporan_${safeBlock}_mt${input.seasonNumber}_${today}.xlsx`;
  const varietyLabel = input.block.variety_name || input.block.variety_type;

  const sortedHarvests = input.seasonHarvests
    .filter((h) => h.block_id === input.block.id && getRecordSeason(h) === input.seasonNumber)
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date));

  const harvestRows: ExcelHarvestRow[] = sortedHarvests.map((h) => ({
    date: h.date,
    hstLabel: h.hst_at_harvest !== null ? `${h.hst_at_harvest} HST` : '-',
    harvestForm: sanitizeExcelText(
      HARVEST_FORM_LABELS[h.harvest_form]?.split(' (')[0] ?? h.harvest_form
    ),
    grossWeightKg: Number(h.gross_weight_kg) || 0,
    moisturePct: Number(h.moisture_pct) || 0,
    dryShelled14Kg: Number(h.dry_shelled_14_kg) || 0,
    pricePerKgIdr: Number(h.price_per_kg_idr) || 0,
    grossRevenueIdr: Number(h.gross_revenue_idr) || 0,
    notes: sanitizeExcelText(h.notes || ''),
  }));

  const totalGrossKg = harvestRows.reduce((s, r) => s + r.grossWeightKg, 0);
  const totalDry14Kg = harvestRows.reduce((s, r) => s + r.dryShelled14Kg, 0);
  const totalRevenueIdr = harvestRows.reduce((s, r) => s + r.grossRevenueIdr, 0);
  const weightedMoisture =
    totalGrossKg > 0
      ? harvestRows.reduce((s, r) => s + r.moisturePct * r.grossWeightKg, 0) / totalGrossKg
      : 0;

  const sortedCashbook = input.seasonCashbook
    .filter((c) => c.block_id === input.block.id && getRecordSeason(c) === input.seasonNumber)
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date));

  let runningBalance = 0;
  let totalCashIncome = 0;
  let totalCashExpense = 0;

  const cashbookRows: ExcelCashbookRow[] = sortedCashbook.map((c) => {
    const amount = Math.max(0, Number(c.amount_idr) || 0);
    const isIncome = c.type === 'income';
    const incomeIdr = isIncome ? amount : 0;
    const expenseIdr = isIncome ? 0 : amount;
    totalCashIncome += incomeIdr;
    totalCashExpense += expenseIdr;
    runningBalance += incomeIdr - expenseIdr;

    return {
      date: c.date,
      flowLabel: isIncome ? 'Pemasukan' : 'Pengeluaran',
      categoryLabel: sanitizeExcelText(CASHBOOK_CATEGORY_LABELS[c.category] ?? c.category),
      description: sanitizeExcelText(c.description),
      incomeIdr,
      expenseIdr,
      runningBalanceIdr: runningBalance,
    };
  });

  // Aggregate expenses by category for farmer-friendly cost breakdown sheet
  const expenseMap = new Map<
    Exclude<CashbookCategory, 'harvest'>,
    { txCount: number; totalIdr: number }
  >();
  for (const c of sortedCashbook) {
    if (c.type !== 'expense') continue;
    const key = (c.category === 'harvest' ? 'maintenance' : c.category) as Exclude<
      CashbookCategory,
      'harvest'
    >;
    const prev = expenseMap.get(key) ?? { txCount: 0, totalIdr: 0 };
    expenseMap.set(key, {
      txCount: prev.txCount + 1,
      totalIdr: prev.totalIdr + Math.max(0, Number(c.amount_idr) || 0),
    });
  }

  const expenseRecapTotalIdr = Array.from(expenseMap.values()).reduce(
    (s, v) => s + v.totalIdr,
    0
  );

  const expenseRecapRows: ExcelExpenseRecapRow[] = Array.from(expenseMap.entries())
    .map(([categoryKey, stats]) => ({
      categoryKey,
      categoryLabel: CASHBOOK_CATEGORY_LABELS[categoryKey] ?? categoryKey,
      txCount: stats.txCount,
      totalIdr: stats.totalIdr,
      sharePct:
        expenseRecapTotalIdr > 0
          ? Math.round((stats.totalIdr / expenseRecapTotalIdr) * 1000) / 10
          : 0,
    }))
    .sort((a, b) => b.totalIdr - a.totalIdr);

  const profileRows: Array<{ label: string; value: string }> = [
    { label: 'Nama Petani', value: sanitizeExcelText(input.block.farmer_name) },
    { label: 'Nama Petak / Lahan', value: sanitizeExcelText(input.block.block_name) },
    {
      label: 'Desa / Kelompok Tani',
      value: sanitizeExcelText(`${input.block.village_name} (${input.block.farmer_group_code})`),
    },
    { label: 'Luas Lahan', value: `${input.block.area_ha} ha` },
    { label: 'Varietas Jagung', value: sanitizeExcelText(varietyLabel) },
    { label: 'Tanggal Tanam', value: sanitizeExcelText(input.block.planting_date) },
    { label: 'Umur & Fase Tanaman', value: sanitizeExcelText(`${input.hstDays} HST (${input.phaseLabel})`) },
    { label: 'Musim Tanam', value: `Musim Tanam ${input.seasonNumber}` },
    { label: 'Tanggal Ekspor', value: today },
  ];

  const kpiRows: FarmerSeasonExcelModel['kpiRows'] = [
    {
      label: 'Total Pemasukan',
      value: Math.round(input.metrics.totalIncomeIdr),
      format: 'idr',
      note: `${harvestRows.length} catatan panen`,
    },
    {
      label: 'Total Pengeluaran',
      value: Math.round(input.metrics.totalExpenseIdr),
      format: 'idr',
      note: `${cashbookRows.filter((r) => r.flowLabel === 'Pengeluaran').length} transaksi biaya`,
    },
    {
      label: 'Margin Bersih (Keuntungan)',
      value: Math.round(input.metrics.netMarginIdr),
      format: 'idr',
      note: `Margin per ha: Rp ${Math.round(input.economics.marginPerHaIdr).toLocaleString('id-ID')}`,
    },
    {
      label: 'Rasio R/C (Kelayakan)',
      value: Number(input.economics.rcRatio.toFixed(2)),
      format: 'num2',
      note: `Status: ${input.economics.feasibilityLabel}`,
    },
    {
      label: 'Imbal Hasil Modal (ROI)',
      value: Number((input.economics.roiPct / 100).toFixed(4)),
      format: 'pct',
      note: 'Persentase keuntungan terhadap modal',
    },
    {
      label: 'HPP Pipilan Kering 14% (/kg)',
      value: Math.round(input.economics.hppPerKgDryIdr),
      format: 'idr',
      note: `Harga jual rata-rata: Rp ${Math.round(input.economics.avgPricePerKgDryIdr).toLocaleString('id-ID')}/kg`,
    },
    {
      label: 'Titik Impas (BEP Hasil)',
      value: Number(input.economics.bepYieldTonHa.toFixed(2)),
      format: 'num2',
      note: 'ton/ha pipilan kering 14% KA',
    },
    {
      label: 'Total Hasil Pipilan 14% (kg)',
      value: Number(input.metrics.seasonalDryGrainKg.toFixed(1)),
      format: 'num1',
      note: `${input.metrics.yieldTonHa.toFixed(2)} ton/ha (Target: ${input.metrics.targetYieldTonHa.toFixed(1)} ton/ha)`,
    },
    {
      label: 'Rata-rata Kadar Air Panen',
      value: Number((input.metrics.avgMoisturePct / 100).toFixed(4)),
      format: 'pct',
      note: 'Standar SNI / Bulog: 14,0%',
    },
    {
      label: 'Skor Kepatuhan Hara N-P-K',
      value: Number((input.metrics.compliancePct / 100).toFixed(4)),
      format: 'pct',
      note: 'Berdasarkan acuan dosis rekomendasi',
    },
  ];

  const cb = input.metrics.complianceBreakdown;
  const npkRows: FarmerSeasonExcelModel['npkRows'] = [
    {
      nutrient: 'Nitrogen (N)',
      appliedKg: Number(cb.appliedN.toFixed(1)),
      targetKg: Number(cb.targetN.toFixed(1)),
      compliancePct: Number((cb.nPct / 100).toFixed(4)),
      status: getNutrientStatus(cb.nPct),
    },
    {
      nutrient: 'Fosfor (P2O5)',
      appliedKg: Number(cb.appliedP.toFixed(1)),
      targetKg: Number(cb.targetP.toFixed(1)),
      compliancePct: Number((cb.pPct / 100).toFixed(4)),
      status: getNutrientStatus(cb.pPct),
    },
    {
      nutrient: 'Kalium (K2O)',
      appliedKg: Number(cb.appliedK.toFixed(1)),
      targetKg: Number(cb.targetK.toFixed(1)),
      compliancePct: Number((cb.kPct / 100).toFixed(4)),
      status: getNutrientStatus(cb.kPct),
    },
  ];

  return {
    filename,
    title: `LAPORAN USAHA TANI JAGUNG — ${sanitizeExcelText(input.block.block_name).toUpperCase()}`,
    subtitle: `Jagung Pintar (Budidaya Jagung Presisi) · Musim Tanam ${input.seasonNumber} · ${today}`,
    generatedDate: today,
    profileRows,
    kpiRows,
    npkRows,
    harvestRows,
    harvestTotals: {
      grossWeightKg: Math.round(totalGrossKg * 10) / 10,
      avgMoisturePct: Math.round(weightedMoisture * 10) / 10,
      dryShelled14Kg: Math.round(totalDry14Kg * 10) / 10,
      grossRevenueIdr: Math.round(totalRevenueIdr),
    },
    cashbookRows,
    cashbookTotals: {
      incomeIdr: Math.round(totalCashIncome),
      expenseIdr: Math.round(totalCashExpense),
      netBalanceIdr: Math.round(totalCashIncome - totalCashExpense),
    },
    expenseRecapRows,
    expenseRecapTotalIdr: Math.round(expenseRecapTotalIdr),
  };
}

const DARK_GREEN = 'FF0E2B18';
const FOREST_GREEN = 'FF1C5D24';
const MINT_SOFT = 'FFEEF5EE';
const ZEBRA_BG = 'FFF7F9F7';
const BORDER_COLOR = 'FFD4DDD5';
const WHITE = 'FFFFFFFF';
const TEXT_DARK = 'FF141815';
const TEXT_MUTED = 'FF57534E';
const INCOME_TEXT = 'FF166534';
const EXPENSE_TEXT = 'FF991B1B';
const GOLD_ACCENT = 'FFB45309';

const THIN_BORDER = {
  top: { style: 'thin' as const, color: { argb: BORDER_COLOR } },
  left: { style: 'thin' as const, color: { argb: BORDER_COLOR } },
  bottom: { style: 'thin' as const, color: { argb: BORDER_COLOR } },
  right: { style: 'thin' as const, color: { argb: BORDER_COLOR } },
};

const IDR_FMT = '"Rp "#,##0;-"Rp "#,##0;"Rp 0"';
const KG_FMT = '#,##0.0';
const PCT_FMT = '0.0%';

export async function buildFarmerSeasonXlsxBuffer(
  input: FarmerSeasonExcelInput
): Promise<{ buffer: ArrayBuffer; filename: string }> {
  const rawModule = (await import('exceljs')) as unknown as {
    Workbook?: typeof import('exceljs').Workbook;
    default?: { Workbook: typeof import('exceljs').Workbook };
  };
  const WorkbookCtor = rawModule.Workbook ?? rawModule.default?.Workbook;
  if (!WorkbookCtor) {
    throw new Error('Modul ExcelJS tidak dapat dimuat.');
  }

  const model = buildFarmerSeasonExcelModel(input);
  const workbook = new WorkbookCtor();
  workbook.creator = 'Jagung Pintar';
  workbook.created = new Date();
  workbook.title = model.title;

  const applyBanner = (
    ws: import('exceljs').Worksheet,
    colCount: number,
    sheetTitle: string,
    sheetSubtitle: string
  ) => {
    ws.mergeCells(1, 1, 1, colCount);
    const titleCell = ws.getCell(1, 1);
    titleCell.value = sheetTitle;
    titleCell.font = { name: 'Calibri', size: 15, bold: true, color: { argb: WHITE } };
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: DARK_GREEN } };
    titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    ws.getRow(1).height = 30;

    ws.mergeCells(2, 1, 2, colCount);
    const subCell = ws.getCell(2, 1);
    subCell.value = sheetSubtitle;
    subCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FFD7EEDB' } };
    subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: FOREST_GREEN } };
    subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    ws.getRow(2).height = 20;
  };

  // ==================== SHEET 1: RINGKASAN ====================
  const wsSummary = workbook.addWorksheet('Ringkasan', {
    views: [{ showGridLines: false }],
    properties: { tabColor: { argb: FOREST_GREEN } },
  });
  wsSummary.columns = [
    { width: 32 },
    { width: 28 },
    { width: 42 },
  ];
  applyBanner(wsSummary, 3, model.title, model.subtitle);

  // Section A: Profil Petak
  let rowIdx = 4;
  wsSummary.mergeCells(rowIdx, 1, rowIdx, 3);
  const secA = wsSummary.getCell(rowIdx, 1);
  secA.value = 'A. PROFIL PETAK & MUSIM TANAM';
  secA.font = { name: 'Calibri', size: 11, bold: true, color: { argb: DARK_GREEN } };
  secA.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: MINT_SOFT } };
  secA.alignment = { vertical: 'middle', indent: 1 };
  wsSummary.getRow(rowIdx).height = 22;
  rowIdx += 1;

  for (const item of model.profileRows) {
    const r = wsSummary.getRow(rowIdx);
    r.getCell(1).value = item.label;
    r.getCell(1).font = { name: 'Calibri', size: 10, bold: true, color: { argb: TEXT_MUTED } };
    wsSummary.mergeCells(rowIdx, 2, rowIdx, 3);
    r.getCell(2).value = item.value;
    r.getCell(2).font = { name: 'Calibri', size: 10, color: { argb: TEXT_DARK } };
    for (let c = 1; c <= 3; c += 1) {
      r.getCell(c).border = THIN_BORDER;
      r.getCell(c).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
      if (rowIdx % 2 === 0) {
        r.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ZEBRA_BG } };
      }
    }
    r.height = 19;
    rowIdx += 1;
  }

  // Section B: Ringkasan Keuangan & Kelayakan
  rowIdx += 1;
  wsSummary.mergeCells(rowIdx, 1, rowIdx, 3);
  const secB = wsSummary.getCell(rowIdx, 1);
  secB.value = 'B. INDIKATOR KEUANGAN, PRODUKTIVITAS & KELAYAKAN USAHA';
  secB.font = { name: 'Calibri', size: 11, bold: true, color: { argb: DARK_GREEN } };
  secB.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: MINT_SOFT } };
  secB.alignment = { vertical: 'middle', indent: 1 };
  wsSummary.getRow(rowIdx).height = 22;
  rowIdx += 1;

  const kpiHead = wsSummary.getRow(rowIdx);
  ['Indikator', 'Nilai', 'Keterangan'].forEach((label, i) => {
    const cell = kpiHead.getCell(i + 1);
    cell.value = label;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: WHITE } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: FOREST_GREEN } };
    cell.alignment = { vertical: 'middle', horizontal: i === 1 ? 'right' : 'left', indent: i === 1 ? 0 : 1 };
    cell.border = THIN_BORDER;
  });
  kpiHead.height = 21;
  rowIdx += 1;

  model.kpiRows.forEach((kpi, idx) => {
    const r = wsSummary.getRow(rowIdx);
    const c1 = r.getCell(1);
    const c2 = r.getCell(2);
    const c3 = r.getCell(3);
    c1.value = kpi.label;
    c2.value = kpi.value;
    c3.value = kpi.note;

    c1.font = { name: 'Calibri', size: 10, bold: idx <= 2, color: { argb: TEXT_DARK } };
    c2.font = {
      name: 'Calibri',
      size: 10,
      bold: true,
      color: {
        argb:
          kpi.label.includes('Margin Bersih')
            ? Number(kpi.value) >= 0
              ? INCOME_TEXT
              : EXPENSE_TEXT
            : DARK_GREEN,
      },
    };
    c3.font = { name: 'Calibri', size: 9.5, color: { argb: TEXT_MUTED } };

    if (kpi.format === 'idr') c2.numFmt = IDR_FMT;
    else if (kpi.format === 'num1') c2.numFmt = KG_FMT;
    else if (kpi.format === 'num2') c2.numFmt = '0.00';
    else if (kpi.format === 'pct') c2.numFmt = PCT_FMT;

    c1.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    c2.alignment = { vertical: 'middle', horizontal: 'right' };
    c3.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    [c1, c2, c3].forEach((cell) => {
      cell.border = THIN_BORDER;
      if (idx % 2 === 1) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ZEBRA_BG } };
      }
    });
    r.height = 20;
    rowIdx += 1;
  });

  // Section C: Kepatuhan Hara N-P-K
  rowIdx += 1;
  wsSummary.mergeCells(rowIdx, 1, rowIdx, 3);
  const secC = wsSummary.getCell(rowIdx, 1);
  secC.value = 'C. KEPATUHAN PEMUPUKAN HARA (N - P - K)';
  secC.font = { name: 'Calibri', size: 11, bold: true, color: { argb: DARK_GREEN } };
  secC.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: MINT_SOFT } };
  secC.alignment = { vertical: 'middle', indent: 1 };
  wsSummary.getRow(rowIdx).height = 22;
  rowIdx += 1;

  const npkHead = wsSummary.getRow(rowIdx);
  ['Unsur Hara', 'Realisasi / Target (kg)', 'Capaian (%) & Status'].forEach((label, i) => {
    const cell = npkHead.getCell(i + 1);
    cell.value = label;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: WHITE } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: FOREST_GREEN } };
    cell.alignment = { vertical: 'middle', horizontal: i === 0 ? 'left' : 'center', indent: i === 0 ? 1 : 0 };
    cell.border = THIN_BORDER;
  });
  npkHead.height = 21;
  rowIdx += 1;

  model.npkRows.forEach((n) => {
    const r = wsSummary.getRow(rowIdx);
    const pctVal = Math.round(n.compliancePct * 100);
    r.getCell(1).value = n.nutrient;
    r.getCell(2).value = `${n.appliedKg.toLocaleString('id-ID')} kg / ${n.targetKg.toLocaleString('id-ID')} kg`;
    r.getCell(3).value = `${pctVal}% — ${n.status}`;
    r.getCell(1).font = { name: 'Calibri', size: 10, bold: true, color: { argb: TEXT_DARK } };
    r.getCell(2).font = { name: 'Calibri', size: 10, color: { argb: TEXT_DARK } };
    r.getCell(3).font = {
      name: 'Calibri',
      size: 10,
      bold: true,
      color: {
        argb: pctVal >= 85 ? INCOME_TEXT : pctVal >= 60 ? GOLD_ACCENT : EXPENSE_TEXT,
      },
    };
    r.getCell(1).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    r.getCell(2).alignment = { vertical: 'middle', horizontal: 'center' };
    r.getCell(3).alignment = { vertical: 'middle', horizontal: 'center' };
    for (let c = 1; c <= 3; c += 1) r.getCell(c).border = THIN_BORDER;
    r.height = 20;
    rowIdx += 1;
  });

  // ==================== SHEET 2: CATATAN PANEN ====================
  const wsHarvest = workbook.addWorksheet('Catatan Panen', {
    views: [{ state: 'frozen', ySplit: 4 }],
    properties: { tabColor: { argb: 'FF22C55E' } },
  });
  wsHarvest.columns = [
    { width: 14 },
    { width: 12 },
    { width: 22 },
    { width: 16 },
    { width: 13 },
    { width: 19 },
    { width: 16 },
    { width: 20 },
    { width: 28 },
  ];
  applyBanner(
    wsHarvest,
    9,
    `CATATAN HASIL PANEN — ${sanitizeExcelText(input.block.block_name).toUpperCase()}`,
    `Musim Tanam ${input.seasonNumber} · Konversi Standar Pipilan Kering KA 14% (SNI/Bulog)`
  );

  const harvestHeaders = [
    'Tanggal',
    'Umur',
    'Bentuk Hasil',
    'Bruto (kg)',
    'Kadar Air (%)',
    'Pipilan 14% (kg)',
    'Harga/kg (Rp)',
    'Total Nilai Jual',
    'Catatan',
  ];
  const hHeadRow = wsHarvest.getRow(4);
  harvestHeaders.forEach((h, i) => {
    const cell = hHeadRow.getCell(i + 1);
    cell.value = h;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: WHITE } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: FOREST_GREEN } };
    cell.alignment = { vertical: 'middle', horizontal: i >= 3 && i <= 7 ? 'right' : 'left' };
    cell.border = THIN_BORDER;
  });
  hHeadRow.height = 24;

  let hRowIdx = 5;
  if (model.harvestRows.length === 0) {
    wsHarvest.mergeCells(hRowIdx, 1, hRowIdx, 9);
    const empty = wsHarvest.getCell(hRowIdx, 1);
    empty.value = 'Belum ada catatan panen pada musim tanam ini.';
    empty.font = { name: 'Calibri', size: 10, italic: true, color: { argb: TEXT_MUTED } };
    empty.alignment = { vertical: 'middle', horizontal: 'center' };
    wsHarvest.getRow(hRowIdx).height = 26;
    hRowIdx += 1;
  } else {
    model.harvestRows.forEach((item, idx) => {
      const r = wsHarvest.getRow(hRowIdx);
      r.values = [
        item.date,
        item.hstLabel,
        item.harvestForm,
        item.grossWeightKg,
        item.moisturePct / 100,
        item.dryShelled14Kg,
        item.pricePerKgIdr,
        item.grossRevenueIdr,
        item.notes,
      ];
      r.getCell(4).numFmt = KG_FMT;
      r.getCell(5).numFmt = PCT_FMT;
      r.getCell(6).numFmt = KG_FMT;
      r.getCell(7).numFmt = IDR_FMT;
      r.getCell(8).numFmt = IDR_FMT;
      for (let c = 1; c <= 9; c += 1) {
        const cell = r.getCell(c);
        cell.font = { name: 'Calibri', size: 10, color: { argb: TEXT_DARK } };
        cell.border = THIN_BORDER;
        cell.alignment = { vertical: 'middle', horizontal: c >= 4 && c <= 8 ? 'right' : 'left' };
        if (idx % 2 === 1) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ZEBRA_BG } };
        }
      }
      r.height = 20;
      hRowIdx += 1;
    });

    // Total Row
    const tot = wsHarvest.getRow(hRowIdx);
    tot.values = [
      'TOTAL',
      `${model.harvestRows.length} kali`,
      '',
      model.harvestTotals.grossWeightKg,
      model.harvestTotals.avgMoisturePct / 100,
      model.harvestTotals.dryShelled14Kg,
      '',
      model.harvestTotals.grossRevenueIdr,
      '',
    ];
    tot.getCell(4).numFmt = KG_FMT;
    tot.getCell(5).numFmt = PCT_FMT;
    tot.getCell(6).numFmt = KG_FMT;
    tot.getCell(8).numFmt = IDR_FMT;
    for (let c = 1; c <= 9; c += 1) {
      const cell = tot.getCell(c);
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: DARK_GREEN } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: MINT_SOFT } };
      cell.border = THIN_BORDER;
      cell.alignment = { vertical: 'middle', horizontal: c >= 4 && c <= 8 ? 'right' : 'left' };
    }
    tot.height = 22;
  }

  wsHarvest.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: 9 } };

  // ==================== SHEET 3: BUKU KAS ====================
  const wsCash = workbook.addWorksheet('Buku Kas', {
    views: [{ state: 'frozen', ySplit: 4 }],
    properties: { tabColor: { argb: 'FFF59E0B' } },
  });
  wsCash.columns = [
    { width: 14 },
    { width: 15 },
    { width: 28 },
    { width: 34 },
    { width: 19 },
    { width: 19 },
    { width: 20 },
  ];
  applyBanner(
    wsCash,
    7,
    `BUKU KAS USAHA TANI — ${sanitizeExcelText(input.block.block_name).toUpperCase()}`,
    `Musim Tanam ${input.seasonNumber} · Arus Pemasukan, Pengeluaran & Saldo Berjalan`
  );

  const cashHeaders = [
    'Tanggal',
    'Arus Kas',
    'Kategori',
    'Keterangan Transaksi',
    'Pemasukan (Rp)',
    'Pengeluaran (Rp)',
    'Saldo Berjalan (Rp)',
  ];
  const cHeadRow = wsCash.getRow(4);
  cashHeaders.forEach((h, i) => {
    const cell = cHeadRow.getCell(i + 1);
    cell.value = h;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: WHITE } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: FOREST_GREEN } };
    cell.alignment = { vertical: 'middle', horizontal: i >= 4 ? 'right' : 'left' };
    cell.border = THIN_BORDER;
  });
  cHeadRow.height = 24;

  let cRowIdx = 5;
  if (model.cashbookRows.length === 0) {
    wsCash.mergeCells(cRowIdx, 1, cRowIdx, 7);
    const empty = wsCash.getCell(cRowIdx, 1);
    empty.value = 'Belum ada transaksi buku kas pada musim tanam ini.';
    empty.font = { name: 'Calibri', size: 10, italic: true, color: { argb: TEXT_MUTED } };
    empty.alignment = { vertical: 'middle', horizontal: 'center' };
    wsCash.getRow(cRowIdx).height = 26;
  } else {
    model.cashbookRows.forEach((item, idx) => {
      const r = wsCash.getRow(cRowIdx);
      r.values = [
        item.date,
        item.flowLabel,
        item.categoryLabel,
        item.description,
        item.incomeIdr || null,
        item.expenseIdr || null,
        item.runningBalanceIdr,
      ];
      r.getCell(5).numFmt = IDR_FMT;
      r.getCell(6).numFmt = IDR_FMT;
      r.getCell(7).numFmt = IDR_FMT;
      for (let c = 1; c <= 7; c += 1) {
        const cell = r.getCell(c);
        cell.font = {
          name: 'Calibri',
          size: 10,
          bold: c === 5 || c === 6 || c === 7,
          color: {
            argb:
              c === 2
                ? item.flowLabel === 'Pemasukan'
                  ? INCOME_TEXT
                  : EXPENSE_TEXT
                : c === 5
                  ? INCOME_TEXT
                  : c === 6
                    ? EXPENSE_TEXT
                    : c === 7
                      ? item.runningBalanceIdr >= 0
                        ? DARK_GREEN
                        : EXPENSE_TEXT
                      : TEXT_DARK,
          },
        };
        cell.border = THIN_BORDER;
        cell.alignment = { vertical: 'middle', horizontal: c >= 5 ? 'right' : 'left' };
        if (idx % 2 === 1) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ZEBRA_BG } };
        }
      }
      r.height = 20;
      cRowIdx += 1;
    });

    const cTot = wsCash.getRow(cRowIdx);
    cTot.values = [
      'TOTAL',
      `${model.cashbookRows.length} trx`,
      '',
      'Saldo Akhir Bersih',
      model.cashbookTotals.incomeIdr,
      model.cashbookTotals.expenseIdr,
      model.cashbookTotals.netBalanceIdr,
    ];
    cTot.getCell(5).numFmt = IDR_FMT;
    cTot.getCell(6).numFmt = IDR_FMT;
    cTot.getCell(7).numFmt = IDR_FMT;
    for (let c = 1; c <= 7; c += 1) {
      const cell = cTot.getCell(c);
      cell.font = {
        name: 'Calibri',
        size: 10,
        bold: true,
        color: {
          argb:
            c === 7
              ? model.cashbookTotals.netBalanceIdr >= 0
                ? INCOME_TEXT
                : EXPENSE_TEXT
              : DARK_GREEN,
        },
      };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: MINT_SOFT } };
      cell.border = THIN_BORDER;
      cell.alignment = { vertical: 'middle', horizontal: c >= 5 ? 'right' : 'left' };
    }
    cTot.height = 22;
  }

  wsCash.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: 7 } };

  // ==================== SHEET 4: REKAP BIAYA ====================
  const wsRecap = workbook.addWorksheet('Rekap Biaya', {
    views: [{ state: 'frozen', ySplit: 4 }],
    properties: { tabColor: { argb: 'FF0EA5E9' } },
  });
  wsRecap.columns = [
    { width: 34 },
    { width: 18 },
    { width: 22 },
    { width: 18 },
  ];
  applyBanner(
    wsRecap,
    4,
    `REKAPITULASI BIAYA PRODUKSI — ${sanitizeExcelText(input.block.block_name).toUpperCase()}`,
    `Musim Tanam ${input.seasonNumber} · Pengelompokan Pengeluaran per Kategori`
  );

  const rHeadRow = wsRecap.getRow(4);
  ['Kategori Biaya', 'Jumlah Transaksi', 'Total Biaya (Rp)', 'Porsi Biaya (%)'].forEach((h, i) => {
    const cell = rHeadRow.getCell(i + 1);
    cell.value = h;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: WHITE } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: FOREST_GREEN } };
    cell.alignment = { vertical: 'middle', horizontal: i === 0 ? 'left' : 'right' };
    cell.border = THIN_BORDER;
  });
  rHeadRow.height = 24;

  let rRowIdx = 5;
  if (model.expenseRecapRows.length === 0) {
    wsRecap.mergeCells(rRowIdx, 1, rRowIdx, 4);
    const empty = wsRecap.getCell(rRowIdx, 1);
    empty.value = 'Belum ada catatan biaya pengeluaran pada musim tanam ini.';
    empty.font = { name: 'Calibri', size: 10, italic: true, color: { argb: TEXT_MUTED } };
    empty.alignment = { vertical: 'middle', horizontal: 'center' };
    wsRecap.getRow(rRowIdx).height = 26;
  } else {
    model.expenseRecapRows.forEach((item, idx) => {
      const r = wsRecap.getRow(rRowIdx);
      r.values = [
        item.categoryLabel,
        item.txCount,
        item.totalIdr,
        item.sharePct / 100,
      ];
      r.getCell(2).numFmt = '#,##0';
      r.getCell(3).numFmt = IDR_FMT;
      r.getCell(4).numFmt = PCT_FMT;
      for (let c = 1; c <= 4; c += 1) {
        const cell = r.getCell(c);
        cell.font = { name: 'Calibri', size: 10, color: { argb: TEXT_DARK } };
        cell.border = THIN_BORDER;
        cell.alignment = { vertical: 'middle', horizontal: c === 1 ? 'left' : 'right' };
        if (idx % 2 === 1) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ZEBRA_BG } };
        }
      }
      r.height = 20;
      rRowIdx += 1;
    });

    const rTot = wsRecap.getRow(rRowIdx);
    rTot.values = [
      'TOTAL PENGELUARAN',
      model.expenseRecapRows.reduce((s, x) => s + x.txCount, 0),
      model.expenseRecapTotalIdr,
      1,
    ];
    rTot.getCell(2).numFmt = '#,##0';
    rTot.getCell(3).numFmt = IDR_FMT;
    rTot.getCell(4).numFmt = PCT_FMT;
    for (let c = 1; c <= 4; c += 1) {
      const cell = rTot.getCell(c);
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: DARK_GREEN } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: MINT_SOFT } };
      cell.border = THIN_BORDER;
      cell.alignment = { vertical: 'middle', horizontal: c === 1 ? 'left' : 'right' };
    }
    rTot.height = 22;
  }

  // Write binary XLSX
  const rawBuffer = await workbook.xlsx.writeBuffer();
  const buffer =
    rawBuffer instanceof ArrayBuffer
      ? rawBuffer
      : (rawBuffer as Uint8Array).slice().buffer;

  return { buffer, filename: model.filename };
}

export async function downloadFarmerSeasonXlsx(
  input: FarmerSeasonExcelInput
): Promise<{ ok: true; filename: string } | { ok: false; error: string }> {
  try {
    const { buffer, filename } = await buildFarmerSeasonXlsxBuffer(input);
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { ok: true, filename };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal membuat file Excel (.xlsx).',
    };
  }
}
