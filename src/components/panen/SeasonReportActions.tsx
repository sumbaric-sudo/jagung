import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, FileDown, X } from 'lucide-react';
import type {
  BlockMetrics,
  BlockProfile,
  CashbookEntry,
  HarvestLog,
} from '../../types/agronomy';
import type { FarmEconomicsResult } from '../../utils/economicsEngine';
import { formatIdr } from '../../utils/farmMetrics';
import {
  buildFarmerSeasonCsv,
  buildWhatsAppSeasonSummary,
} from '../../utils/reportExport';
import { downloadFarmerSeasonPdf } from '../../utils/pdfReportGenerator';
import { BrandEmblem } from '../BrandLogo';

interface SeasonReportActionsProps {
  block: BlockProfile;
  seasonNumber: number;
  hstDays: number;
  phaseLabel: string;
  metrics: BlockMetrics;
  economics: FarmEconomicsResult;
  seasonHarvests: HarvestLog[];
  seasonCashbook: CashbookEntry[];
}

export const SeasonReportActions: React.FC<SeasonReportActionsProps> = ({
  block,
  seasonNumber,
  hstDays,
  phaseLabel,
  metrics,
  economics,
  seasonHarvests,
  seasonCashbook,
}) => {
  const [copied, setCopied] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<{ ok: boolean; message: string } | null>(null);
  const [fallbackText, setFallbackText] = useState<string | null>(null);

  const summaryText = useMemo(
    () =>
      buildWhatsAppSeasonSummary({
        block,
        seasonNumber,
        hstDays,
        phaseLabel,
        metrics,
        economics,
      }),
    [block, seasonNumber, hstDays, phaseLabel, metrics, economics]
  );

  const handleCopySummary = async () => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(summaryText);
        setCopied(true);
        setFallbackText(null);
        setTimeout(() => setCopied(false), 3000);
        return;
      }
      setFallbackText(summaryText);
    } catch {
      setFallbackText(summaryText);
    }
  };

  const handleDownloadCsv = () => {
    const csv = buildFarmerSeasonCsv(block, seasonNumber, seasonHarvests, seasonCashbook);
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const safeName = block.block_name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    const link = document.createElement('a');
    link.href = url;
    link.download = `laporan_${safeName || 'petak'}_mt${seasonNumber}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadPdf = () => {
    const res = downloadFarmerSeasonPdf({
      block,
      seasonNumber,
      hstDays,
      phaseLabel,
      metrics,
      economics,
      seasonHarvests,
      seasonCashbook,
    });
    if (res.ok) {
      setPdfNotice({ ok: true, message: `PDF terunduh: ${res.filename}` });
      setTimeout(() => setPdfNotice(null), 4000);
    } else {
      setPdfNotice({ ok: false, message: res.error });
    }
  };

  const todayStr = new Date().toISOString().slice(0, 10);

  return (
    <>
      <div className="no-print bg-white dark:bg-[#161D17] rounded-xl sm:rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] px-3 sm:px-4 py-2 sm:py-3 space-y-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="min-w-0 flex items-baseline justify-between gap-2 sm:block">
            <div className="text-xs sm:text-sm font-bold text-[#141815] dark:text-[#F1F5F1]">
              Laporan &amp; Ekspor MT {seasonNumber}
            </div>
            <div className="hidden sm:block text-xs text-[#57534E] dark:text-[#A4B2A6]">
              Unduh PDF siap cetak, salin ringkasan WA, atau ekspor CSV.
            </div>
          </div>

          <div className="grid grid-cols-3 sm:flex sm:items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="min-h-[38px] sm:min-h-[40px] px-2 sm:px-3.5 py-1.5 rounded-xl border border-[#1C5D24]/35 dark:border-[#2C5B35] bg-[#EEF4EA] dark:bg-[#142618] hover:bg-[#E1ECE0] dark:hover:bg-[#1B3321] text-xs font-bold text-[#1C5D24] dark:text-[#6EE07E] inline-flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap transition-colors"
            >
              {pdfNotice?.ok ? (
                <>
                  <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>PDF OK</span>
                </>
              ) : (
                <>
                  <FileDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Unduh PDF</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleCopySummary}
              className="min-h-[38px] sm:min-h-[40px] px-2 sm:px-3.5 py-1.5 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-[#FAFAF7] dark:bg-[#1C251E] hover:bg-[#F4F3EE] dark:hover:bg-[#243027] text-xs font-bold text-[#141815] dark:text-[#F1F5F1] inline-flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#1C5D24] dark:text-[#6EE07E] shrink-0" aria-hidden="true" />
                  <span className="text-[#1C5D24] dark:text-[#6EE07E]">Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#1C5D24] dark:text-[#6EE07E] shrink-0" aria-hidden="true" />
                  <span className="sm:hidden">Salin WA</span>
                  <span className="hidden sm:inline">Salin Ringkasan WA</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadCsv}
              className="min-h-[38px] sm:min-h-[40px] px-2 sm:px-3.5 py-1.5 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] dark:bg-[#237A30] dark:hover:bg-[#2C933B] text-white text-xs font-bold inline-flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap transition-colors"
            >
              <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>CSV</span>
            </button>
          </div>
        </div>

        {pdfNotice && (
          <div
            role="status"
            className={`rounded-xl px-3 py-2 text-xs font-semibold flex items-center justify-between gap-2 ${
              pdfNotice.ok
                ? 'bg-[#EEF4EA] dark:bg-[#142618] border border-[#1C5D24]/30 dark:border-[#2C5B35] text-[#1C5D24] dark:text-[#6EE07E]'
                : 'bg-[#FDECEC] dark:bg-[#2E1517] border border-[#9B2226]/30 dark:border-[#7F292E] text-[#9B2226] dark:text-[#FCA5A5]'
            }`}
          >
            <span className="truncate">{pdfNotice.message}</span>
            <button
              type="button"
              onClick={() => setPdfNotice(null)}
              aria-label="Tutup pemberitahuan PDF"
              className="p-0.5 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {fallbackText && (
          <div className="rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-[#FAFAF7] dark:bg-[#131914] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#141815] dark:text-[#F1F5F1]">
                Salin teks ringkasan berikut ke WhatsApp:
              </span>
              <button
                type="button"
                onClick={() => setFallbackText(null)}
                aria-label="Tutup pratinjau ringkasan"
                className="p-1 text-[#57534E] dark:text-[#A4B2A6] hover:text-[#141815] dark:hover:text-[#F1F5F1]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              readOnly
              rows={6}
              value={fallbackText}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full rounded-lg border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] p-2.5 text-xs font-mono text-[#141815] dark:text-[#F1F5F1]"
            />
          </div>
        )}
      </div>

      {/* Dedicated Print-Only Formal Season Report */}
      <article className="hidden print:block bg-white text-[#141815] p-2 space-y-4">
        <div className="border-b-2 border-[#1C5D24] pb-3 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandEmblem size="lg" framed={false} />
            <div>
              <h1 className="text-xl font-extrabold text-[#1C5D24]">
                LAPORAN AGRONOMI &amp; BUKU KAS USAHA TANI JAGUNG
              </h1>
              <p className="text-xs text-[#57534E] mt-0.5">
                Jagung Pintar (Budidaya Jagung Presisi) · Musim Tanam {seasonNumber} · Dicetak {todayStr}
              </p>
            </div>
          </div>
          <div className="text-right text-xs">
            <div className="font-bold">{block.block_name}</div>
            <div>
              {block.farmer_name} · {block.village_name}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs border border-[#D6D2C5] rounded-lg p-3">
          <div>
            <span className="text-[#57534E]">Luas &amp; Varietas:</span>{' '}
            <strong>
              {block.area_ha} ha · {block.variety_name || block.variety_type}
            </strong>
          </div>
          <div>
            <span className="text-[#57534E]">Fase &amp; Umur Tanaman:</span>{' '}
            <strong>
              {hstDays} HST ({phaseLabel})
            </strong>
          </div>
          <div>
            <span className="text-[#57534E]">Kepatuhan Hara N-P-K:</span>{' '}
            <strong>
              {metrics.compliancePct}% (N {metrics.complianceBreakdown.nPct}% · P{' '}
              {metrics.complianceBreakdown.pPct}% · K {metrics.complianceBreakdown.kPct}%)
            </strong>
          </div>
          <div>
            <span className="text-[#57534E]">Hasil Setara KA 14%:</span>{' '}
            <strong>
              {metrics.seasonalDryGrainKg.toLocaleString('id-ID')} kg ({metrics.yieldTonHa.toFixed(2)} ton/ha)
            </strong>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2 text-xs">
          <div className="border border-[#D6D2C5] rounded-lg p-2.5">
            <div className="text-[#57534E]">Pemasukan</div>
            <div className="font-bold font-mono mt-0.5">{formatIdr(metrics.totalIncomeIdr)}</div>
          </div>
          <div className="border border-[#D6D2C5] rounded-lg p-2.5">
            <div className="text-[#57534E]">Pengeluaran</div>
            <div className="font-bold font-mono mt-0.5">{formatIdr(metrics.totalExpenseIdr)}</div>
          </div>
          <div className="border border-[#D6D2C5] rounded-lg p-2.5">
            <div className="text-[#57534E]">Margin Bersih</div>
            <div className="font-bold font-mono mt-0.5">{formatIdr(metrics.netMarginIdr)}</div>
          </div>
          <div className="border border-[#D6D2C5] rounded-lg p-2.5">
            <div className="text-[#57534E]">HPP / R/C Ratio</div>
            <div className="font-bold font-mono mt-0.5">
              {formatIdr(economics.hppPerKgDryIdr)}/kg · R/C {economics.rcRatio.toFixed(2)}
            </div>
          </div>
        </div>

        <div className="text-xs space-y-1.5">
          <h2 className="font-bold uppercase text-[#141815]">
            Ringkasan Catatan Panen ({seasonHarvests.length} kali)
          </h2>
          {seasonHarvests.length === 0 ? (
            <p className="text-[#57534E]">Belum ada catatan panen pada musim ini.</p>
          ) : (
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-y border-[#141815] text-left">
                  <th className="py-1.5 pr-2">Tanggal</th>
                  <th className="py-1.5 px-2 text-right">Bruto (kg)</th>
                  <th className="py-1.5 px-2 text-right">KA (%)</th>
                  <th className="py-1.5 px-2 text-right">Pipilan 14% (kg)</th>
                  <th className="py-1.5 pl-2 text-right">Nilai Jual</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E2D9]">
                {seasonHarvests.map((h) => (
                  <tr key={h.id}>
                    <td className="py-1 pr-2 font-mono">{h.date}</td>
                    <td className="py-1 px-2 text-right font-mono">
                      {h.gross_weight_kg.toLocaleString('id-ID')}
                    </td>
                    <td className="py-1 px-2 text-right font-mono">{h.moisture_pct}%</td>
                    <td className="py-1 px-2 text-right font-mono">
                      {h.dry_shelled_14_kg.toLocaleString('id-ID')}
                    </td>
                    <td className="py-1 pl-2 text-right font-mono">
                      {formatIdr(h.gross_revenue_idr)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </article>
    </>
  );
};
