import type {
  BlockMetrics,
  BlockProfile,
  CashbookEntry,
  HarvestLog,
} from '../types/agronomy';
import type { FarmEconomicsResult } from './economicsEngine';
import { formatIdr, getRecordSeason, HARVEST_FORM_LABELS } from './farmMetrics';

export function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildFarmerSeasonCsv(
  block: Pick<BlockProfile, 'id' | 'block_name' | 'farmer_name'>,
  seasonNumber: number,
  harvests: HarvestLog[],
  cashbook: CashbookEntry[]
): string {
  const headers = [
    'tanggal',
    'petak',
    'musim_tanam',
    'jenis_catatan',
    'kategori',
    'uraian',
    'bobot_bruto_kg',
    'kadar_air_pct',
    'pipilan_kering_14_kg',
    'arus_kas',
    'nominal_idr',
  ];

  const seasonHarvests = harvests
    .filter((h) => h.block_id === block.id && getRecordSeason(h) === seasonNumber)
    .sort((a, b) => a.date.localeCompare(b.date));

  const seasonCash = cashbook
    .filter((c) => c.block_id === block.id && getRecordSeason(c) === seasonNumber)
    .sort((a, b) => a.date.localeCompare(b.date));

  const rows: string[] = [];

  for (const h of seasonHarvests) {
    const formShort = HARVEST_FORM_LABELS[h.harvest_form]?.split(' (')[0] ?? h.harvest_form;
    rows.push(
      [
        h.date,
        block.block_name,
        `MT ${seasonNumber}`,
        'PANEN',
        formShort,
        h.notes?.trim() || `Panen jagung @ ${h.price_per_kg_idr}/kg`,
        h.gross_weight_kg,
        h.moisture_pct,
        h.dry_shelled_14_kg,
        'PEMASUKAN_PANEN',
        h.gross_revenue_idr,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  for (const c of seasonCash) {
    rows.push(
      [
        c.date,
        block.block_name,
        `MT ${seasonNumber}`,
        'BUKU_KAS',
        c.category,
        c.description,
        '',
        '',
        '',
        c.type === 'income' ? 'PEMASUKAN' : 'PENGELUARAN',
        c.type === 'income' ? c.amount_idr : -c.amount_idr,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return [headers.join(','), ...rows].join('\n');
}

export interface WhatsAppSummaryInput {
  block: Pick<
    BlockProfile,
    'farmer_name' | 'village_name' | 'block_name' | 'area_ha' | 'variety_name' | 'variety_type'
  >;
  seasonNumber: number;
  hstDays: number;
  phaseLabel: string;
  metrics: BlockMetrics;
  economics: FarmEconomicsResult;
  generatedDate?: string;
}

export function buildWhatsAppSeasonSummary(input: WhatsAppSummaryInput): string {
  const { block, seasonNumber, hstDays, phaseLabel, metrics, economics } = input;
  const dateLabel = input.generatedDate ?? new Date().toISOString().slice(0, 10);
  const variety = block.variety_name || block.variety_type;

  const lines = [
    `*LAPORAN MUSIM TANAM — BUKU PINTAR JAGUNG*`,
    `Tanggal: ${dateLabel}`,
    ``,
    `*Profil Petak*`,
    `• Petani: ${block.farmer_name} (${block.village_name})`,
    `• Petak: ${block.block_name} (${block.area_ha} ha)`,
    `• Varietas: ${variety}`,
    `• Siklus: Musim Tanam ${seasonNumber} · ${hstDays} HST (${phaseLabel})`,
    ``,
    `*Kinerja Agronomi*`,
    `• Kepatuhan Hara N-P-K: ${metrics.compliancePct}% (N ${metrics.complianceBreakdown.nPct}% · P ${metrics.complianceBreakdown.pPct}% · K ${metrics.complianceBreakdown.kPct}%)`,
    `• Hasil Setara Pipilan 14% KA: ${metrics.seasonalDryGrainKg.toLocaleString('id-ID')} kg (${metrics.yieldTonHa.toFixed(2)} ton/ha)`,
    `• Target Produktivitas: ${metrics.targetYieldTonHa.toFixed(1)} ton/ha`,
    ``,
    `*Ringkasan Keuangan & Kelayakan*`,
    `• Total Pemasukan: ${formatIdr(metrics.totalIncomeIdr)}`,
    `• Total Pengeluaran: ${formatIdr(metrics.totalExpenseIdr)}`,
    `• Margin Bersih: ${formatIdr(metrics.netMarginIdr)} (${formatIdr(economics.marginPerHaIdr)}/ha)`,
    `• HPP Pipilan 14% KA: ${formatIdr(economics.hppPerKgDryIdr)}/kg`,
    `• BEP Produksi: ${economics.bepYieldTonHa.toFixed(2)} ton/ha · R/C Ratio: ${economics.rcRatio.toFixed(2)}`,
    `• Status Usaha Tani: ${economics.feasibilityLabel}`,
  ];

  return lines.join('\n');
}
