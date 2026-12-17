import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  BlockMetrics,
  BlockProfile,
  CashbookEntry,
  HarvestLog,
} from '../types/agronomy';
import type { FarmEconomicsResult } from './economicsEngine';
import type { VarietyPerformanceSummary } from './researchAnalyticsEngine';
import {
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
}

export interface FarmerSeasonPdfModel {
  filename: string;
  title: string;
  subtitle: string;
  metaPairs: Array<[string, string]>;
  kpiBoxes: Array<{ label: string; value: string; note: string }>;
  harvestRows: string[][];
  cashbookRows: string[][];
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

  const metaPairs: Array<[string, string]> = [
    ['Petani / Petak', normalizePdfText(`${input.block.farmer_name} - ${input.block.block_name}`)],
    ['Desa / Kelompok', normalizePdfText(`${input.block.village_name} (${input.block.farmer_group_code})`)],
    ['Luas & Varietas', normalizePdfText(`${input.block.area_ha} ha | ${varietyLabel}`)],
    ['Umur & Fase', normalizePdfText(`${input.hstDays} HST (${input.phaseLabel})`)],
    [
      'Kepatuhan Hara N-P-K',
      normalizePdfText(
        `${input.metrics.compliancePct}% (N ${input.metrics.complianceBreakdown.nPct}% | P ${input.metrics.complianceBreakdown.pPct}% | K ${input.metrics.complianceBreakdown.kPct}%)`
      ),
    ],
    [
      'Hasil Setara KA 14%',
      normalizePdfText(
        `${input.metrics.seasonalDryGrainKg.toLocaleString('id-ID')} kg (${input.metrics.yieldTonHa.toFixed(2)} ton/ha | KA ${input.metrics.avgMoisturePct.toFixed(1)}%)`
      ),
    ],
  ];

  const kpiBoxes = [
    {
      label: 'Total Pemasukan',
      value: normalizePdfText(formatIdr(input.metrics.totalIncomeIdr)),
      note: `${input.seasonHarvests.length} catatan panen`,
    },
    {
      label: 'Total Pengeluaran',
      value: normalizePdfText(formatIdr(input.metrics.totalExpenseIdr)),
      note: `${input.seasonCashbook.filter((c) => c.type === 'expense').length} transaksi biaya`,
    },
    {
      label: 'Margin Bersih',
      value: normalizePdfText(formatIdr(input.metrics.netMarginIdr)),
      note: normalizePdfText(`R/C ${input.economics.rcRatio.toFixed(2)} | ROI ${input.economics.roiPct.toFixed(1)}%`),
    },
    {
      label: 'HPP Kering 14%',
      value: normalizePdfText(`${formatIdr(input.economics.hppPerKgDryIdr)}/kg`),
      note: normalizePdfText(`BEP ${input.economics.bepYieldTonHa.toFixed(2)} t/ha`),
    },
  ];

  const harvestRows = input.seasonHarvests.map((h) => [
    h.date,
    h.hst_at_harvest !== null ? `${h.hst_at_harvest} HST` : '-',
    normalizePdfText(HARVEST_FORM_LABELS[h.harvest_form].split(' (')[0]),
    `${h.gross_weight_kg.toLocaleString('id-ID')} kg`,
    `${h.moisture_pct}%`,
    `${h.dry_shelled_14_kg.toLocaleString('id-ID')} kg`,
    normalizePdfText(formatIdr(h.gross_revenue_idr)),
  ]);

  const cashbookRows = input.seasonCashbook.map((c) => [
    c.date,
    c.type === 'income' ? 'Masuk' : 'Keluar',
    normalizePdfText(c.description),
    normalizePdfText(`${c.type === 'income' ? '+' : '-'} ${formatIdr(c.amount_idr)}`),
  ]);

  return {
    filename,
    title: 'LAPORAN AGRONOMI & BUKU KAS USAHA TANI JAGUNG',
    subtitle: normalizePdfText(
      `Jagung Pintar (Budidaya Jagung Presisi) | Musim Tanam ${input.seasonNumber} | Dicetak ${today}`
    ),
    metaPairs,
    kpiBoxes,
    harvestRows,
    cashbookRows,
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

function addPageNumbers(doc: jsPDF): void {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 110, 102);
  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    doc.text(
      `Jagung Pintar - Budidaya Jagung Presisi`,
      14,
      pageHeight - 8
    );
    doc.text(
      `Halaman ${i} dari ${totalPages}`,
      pageWidth - 14,
      pageHeight - 8,
      { align: 'right' }
    );
  }
}

export function downloadFarmerSeasonPdf(
  input: FarmerSeasonPdfInput
): { ok: true; filename: string } | { ok: false; error: string } {
  try {
    const model = buildFarmerSeasonPdfModel(input);
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();

    // Header band
    doc.setFillColor(28, 93, 36);
    doc.rect(0, 0, pageWidth, 24, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(255, 255, 255);
    doc.text(model.title, 14, 11);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(230, 244, 232);
    doc.text(model.subtitle, 14, 18);

    // Metadata 2-column table
    autoTable(doc, {
      startY: 29,
      margin: { left: 14, right: 14 },
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        cellPadding: 2.4,
        textColor: [20, 24, 21],
        lineColor: [214, 210, 197],
        lineWidth: 0.2,
      },
      columnStyles: {
        0: { fontStyle: 'bold', fillColor: [244, 243, 238], cellWidth: 42 },
        1: { cellWidth: 'auto' },
      },
      body: model.metaPairs,
    });

    const afterMetaY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 76;

    // 4 KPI Boxes
    const boxGap = 3;
    const boxWidth = (pageWidth - 28 - boxGap * 3) / 4;
    const boxY = afterMetaY + 5;
    model.kpiBoxes.forEach((kpi, idx) => {
      const x = 14 + idx * (boxWidth + boxGap);
      doc.setFillColor(250, 250, 247);
      doc.setDrawColor(214, 210, 197);
      doc.roundedRect(x, boxY, boxWidth, 19, 2, 2, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(87, 83, 78);
      doc.text(kpi.label.toUpperCase(), x + 2.5, boxY + 5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(28, 93, 36);
      doc.text(kpi.value, x + 2.5, boxY + 11.5, { maxWidth: boxWidth - 5 });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(87, 83, 78);
      doc.text(kpi.note, x + 2.5, boxY + 16.5, { maxWidth: boxWidth - 5 });
    });

    let cursorY = boxY + 25;

    // Harvest Table
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(20, 24, 21);
    doc.text(
      `Ringkasan Catatan Panen (${model.harvestRows.length} kali)`,
      14,
      cursorY
    );

    if (model.harvestRows.length === 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(87, 83, 78);
      doc.text('Belum ada catatan panen pada musim tanam ini.', 14, cursorY + 5);
      cursorY += 12;
    } else {
      autoTable(doc, {
        startY: cursorY + 3,
        margin: { left: 14, right: 14 },
        head: [['Tanggal', 'Umur', 'Bentuk', 'Bruto', 'KA', 'Pipilan 14%', 'Nilai Jual']],
        body: model.harvestRows,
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
          cellPadding: 2.2,
          textColor: [20, 24, 21],
        },
        columnStyles: {
          3: { halign: 'right' },
          4: { halign: 'right' },
          5: { halign: 'right' },
          6: { halign: 'right' },
        },
      });
      cursorY =
        ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ??
          cursorY + 20) + 8;
    }

    // Cashbook Table
    if (cursorY > 255) {
      doc.addPage();
      cursorY = 18;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(20, 24, 21);
    doc.text(
      `Ringkasan Buku Kas Usaha Tani (${model.cashbookRows.length} transaksi)`,
      14,
      cursorY
    );

    if (model.cashbookRows.length === 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(87, 83, 78);
      doc.text('Belum ada transaksi kas pada musim tanam ini.', 14, cursorY + 5);
    } else {
      autoTable(doc, {
        startY: cursorY + 3,
        margin: { left: 14, right: 14 },
        head: [['Tanggal', 'Jenis', 'Keterangan Transaksi', 'Nominal']],
        body: model.cashbookRows,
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
          cellPadding: 2.2,
          textColor: [20, 24, 21],
        },
        columnStyles: {
          0: { cellWidth: 24 },
          1: { cellWidth: 18 },
          3: { halign: 'right', cellWidth: 34 },
        },
      });
    }

    addPageNumbers(doc);
    doc.save(model.filename);
    return { ok: true, filename: model.filename };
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

    addPageNumbers(doc);
    doc.save(model.filename);
    return { ok: true, filename: model.filename };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal membuat file PDF penelitian.',
    };
  }
}
