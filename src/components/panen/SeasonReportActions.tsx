import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  FileDown,
  FileSpreadsheet,
  Loader2,
  PenLine,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type {
  BlockMetrics,
  BlockProfile,
  CashbookEntry,
  HarvestLog,
} from '../../types/agronomy';
import type { FarmEconomicsResult } from '../../utils/economicsEngine';
import { formatIdr } from '../../utils/farmMetrics';
import { buildWhatsAppSeasonSummary } from '../../utils/reportExport';
import {
  downloadFarmerSeasonPdf,
  type PdfSignatory,
} from '../../utils/pdfReportGenerator';
import { downloadFarmerSeasonXlsx } from '../../utils/excelExport';
import { BrandEmblem } from '../BrandLogo';

interface SignerDraft {
  id: string;
  name: string;
  role: string;
}

function createSignerDraft(idNum: number): SignerDraft {
  return { id: `sig-${idNum}-${Date.now()}`, name: '', role: '' };
}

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
  const [exportingXlsx, setExportingXlsx] = useState(false);
  const [notice, setNotice] = useState<{
    kind: 'pdf' | 'xlsx';
    ok: boolean;
    message: string;
  } | null>(null);
  const [fallbackText, setFallbackText] = useState<string | null>(null);
  const [showSignOffModal, setShowSignOffModal] = useState(false);
  const [nextDraftSeq, setNextDraftSeq] = useState(2);
  const [signers, setSigners] = useState<SignerDraft[]>([]);

  useEffect(() => {
    if (!showSignOffModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowSignOffModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showSignOffModal]);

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

  const handleDownloadXlsx = async () => {
    if (exportingXlsx) return;
    setExportingXlsx(true);
    try {
      const res = await downloadFarmerSeasonXlsx({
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
        setNotice({
          kind: 'xlsx',
          ok: true,
          message: `Excel (.xlsx) terunduh: ${res.filename}`,
        });
        setTimeout(() => setNotice(null), 4500);
      } else {
        setNotice({ kind: 'xlsx', ok: false, message: res.error });
      }
    } finally {
      setExportingXlsx(false);
    }
  };

  const executePdfDownload = (signOff?: PdfSignatory[]) => {
    const validSignOff = (signOff ?? []).filter(
      (s) => (s.name ?? '').trim().length > 0 || (s.role ?? '').trim().length > 0
    );
    const res = downloadFarmerSeasonPdf({
      block,
      seasonNumber,
      hstDays,
      phaseLabel,
      metrics,
      economics,
      seasonHarvests,
      seasonCashbook,
      signOff: validSignOff.length > 0 ? validSignOff : undefined,
    });
    setShowSignOffModal(false);
    if (res.ok) {
      const info =
        validSignOff.length > 0
          ? `PDF terunduh (${validSignOff.length} penanda tangan): ${res.filename}`
          : `PDF terunduh (tanpa pengesahan): ${res.filename}`;
      setNotice({ kind: 'pdf', ok: true, message: info });
      setTimeout(() => setNotice(null), 4500);
    } else {
      setNotice({ kind: 'pdf', ok: false, message: res.error });
    }
  };

  const handleOpenPdfModal = () => {
    setSigners([createSignerDraft(1)]);
    setNextDraftSeq(2);
    setShowSignOffModal(true);
  };

  const handleAddSigner = () => {
    setSigners((prev) => [...prev, createSignerDraft(nextDraftSeq)]);
    setNextDraftSeq((n) => n + 1);
  };

  const handleUpdateSigner = (id: string, field: 'name' | 'role', value: string) => {
    setSigners((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const handleRemoveSigner = (id: string) => {
    setSigners((prev) => prev.filter((item) => item.id !== id));
  };

  const filledSigners = useMemo(
    () =>
      signers
        .map((s) => ({ name: s.name.trim(), role: s.role.trim() }))
        .filter((s) => s.name.length > 0 || s.role.length > 0),
    [signers]
  );

  const handleSubmitPdfSignOff = (e: React.FormEvent) => {
    e.preventDefault();
    executePdfDownload(filledSigners);
  };

  const previewGridCols =
    filledSigners.length === 1
      ? 'grid-cols-1 max-w-[220px] mx-auto'
      : filledSigners.length === 2
        ? 'grid-cols-2'
        : 'grid-cols-2 sm:grid-cols-3';

  const todayStr = new Date().toISOString().slice(0, 10);

  return (
    <>
      <div className="no-print bg-tp-surface rounded-xl sm:rounded-2xl border border-tp-border px-3 sm:px-4 py-2 sm:py-3 space-y-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="min-w-0 flex items-baseline justify-between gap-2 sm:block">
            <div className="text-xs sm:text-sm font-bold text-tp-ink">
              Laporan &amp; Ekspor MT {seasonNumber}
            </div>
            <div className="hidden sm:block text-xs text-tp-muted">
              Unduh PDF eksekutif bergrafik, salin ringkasan WA, atau ekspor Excel (.xlsx).
            </div>
          </div>

          <div className="grid grid-cols-3 sm:flex sm:items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handleOpenPdfModal}
              className="min-h-[38px] sm:min-h-[40px] px-2 sm:px-3.5 py-1.5 rounded-xl border border-tp-primary-border bg-tp-primary-soft hover:bg-tp-primary-soft-hover text-xs font-bold text-tp-primary-text inline-flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap transition-colors"
            >
              {notice?.kind === 'pdf' && notice.ok ? (
                <>
                  <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>PDF OK</span>
                </>
              ) : (
                <>
                  <FileDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="sm:hidden">PDF</span>
                  <span className="hidden sm:inline">Unduh PDF</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleCopySummary}
              className="min-h-[38px] sm:min-h-[40px] px-2 sm:px-3.5 py-1.5 rounded-xl border border-tp-border-strong bg-tp-note hover:bg-tp-note-hover text-xs font-bold text-tp-ink inline-flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-tp-primary-text shrink-0" aria-hidden="true" />
                  <span className="text-tp-primary-text">Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-tp-primary-text shrink-0" aria-hidden="true" />
                  <span className="sm:hidden">Salin WA</span>
                  <span className="hidden sm:inline">Salin Ringkasan WA</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadXlsx}
              disabled={exportingXlsx}
              className="min-h-[38px] sm:min-h-[40px] px-2 sm:px-3.5 py-1.5 rounded-xl bg-tp-primary hover:bg-tp-primary-hover disabled:opacity-65 text-white text-xs font-bold inline-flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap transition-colors"
            >
              {exportingXlsx ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                  <span>Proses...</span>
                </>
              ) : notice?.kind === 'xlsx' && notice.ok ? (
                <>
                  <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>XLSX OK</span>
                </>
              ) : (
                <>
                  <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="sm:hidden">Excel</span>
                  <span className="hidden sm:inline">Excel (.xlsx)</span>
                </>
              )}
            </button>
          </div>
        </div>

        {notice && (
          <div
            role="status"
            className={`rounded-xl px-3 py-2 text-xs font-semibold flex items-center justify-between gap-2 ${
              notice.ok
                ? 'bg-tp-primary-soft border border-tp-primary-border text-tp-primary-text'
                : 'bg-tp-danger-soft border border-tp-danger-border text-tp-danger-text'
            }`}
          >
            <span className="truncate">{notice.message}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Tutup pemberitahuan unduhan"
              className="p-0.5 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {fallbackText && (
          <div className="rounded-xl border border-tp-border-strong bg-tp-note p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-tp-ink">
                Salin teks ringkasan berikut ke WhatsApp:
              </span>
              <button
                type="button"
                onClick={() => setFallbackText(null)}
                aria-label="Tutup pratinjau ringkasan"
                className="p-1 text-tp-muted hover:text-tp-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              readOnly
              rows={6}
              value={fallbackText}
              onFocus={(e) => e.currentTarget.select()}
              className="w-full rounded-lg border border-tp-border-strong bg-tp-surface p-2.5 text-xs font-mono text-tp-ink"
            />
          </div>
        )}
      </div>

      {/* Optional Dynamic PDF Sign-Off Modal (1 to unlimited signatories; omitted if empty) */}
      {showSignOffModal && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4"
          onClick={() => setShowSignOffModal(false)}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pdf-signoff-title"
            className="w-full max-w-xl rounded-2xl border border-tp-border-strong bg-tp-surface shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-tp-border bg-tp-note shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <PenLine className="w-4 h-4 text-tp-primary-text shrink-0" aria-hidden="true" />
                  <h2
                    id="pdf-signoff-title"
                    className="text-sm sm:text-base font-bold text-tp-ink truncate"
                  >
                    Pengesahan Laporan PDF
                  </h2>
                  <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-md bg-tp-primary-soft text-tp-primary-text border border-tp-primary-border shrink-0">
                    Opsional
                  </span>
                </div>
                <p className="text-xs text-tp-muted mt-1">
                  Tambahkan satu atau beberapa penanda tangan jika diperlukan. Jika dibiarkan kosong, bagian pengesahan tidak akan muncul di PDF.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSignOffModal(false)}
                aria-label="Tutup form pengesahan PDF"
                className="p-1.5 rounded-lg text-tp-muted hover:bg-tp-border/60 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmitPdfSignOff}
              className="flex flex-col min-h-0 flex-1 overflow-hidden"
            >
              <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto flex-1">
                {/* Dynamic Signatories List */}
                <div className="space-y-2.5">
                  {signers.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-tp-border-strong bg-tp-canvas p-4 text-center text-xs text-tp-muted">
                      Belum ada penanda tangan. Klik tombol tambah di bawah jika ingin menyertakan kolom pengesahan.
                    </div>
                  ) : (
                    signers.map((signer, index) => (
                      <div
                        key={signer.id}
                        className="rounded-xl border border-tp-border bg-tp-canvas p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wide text-tp-primary-text">
                            Penanda Tangan #{index + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveSigner(signer.id)}
                            aria-label={`Hapus penanda tangan ${index + 1}`}
                            className="p-1 rounded-lg text-tp-muted hover:text-tp-danger-text hover:bg-tp-danger-soft transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div className="space-y-1">
                            <label
                              htmlFor={`signer-name-${signer.id}`}
                              className="block text-[11px] font-semibold text-tp-ink"
                            >
                              Nama
                            </label>
                            <input
                              id={`signer-name-${signer.id}`}
                              type="text"
                              maxLength={80}
                              value={signer.name}
                              onChange={(e) =>
                                handleUpdateSigner(signer.id, 'name', e.target.value)
                              }
                              placeholder={
                                index === 0
                                  ? `Contoh: ${block.farmer_name}`
                                  : 'Contoh: Nama Lengkap'
                              }
                              className="w-full h-9 rounded-lg border border-tp-border-strong bg-tp-surface px-2.5 text-xs text-tp-ink placeholder:text-tp-muted/75 focus:outline-none focus:ring-2 focus:ring-tp-primary/40"
                            />
                          </div>
                          <div className="space-y-1">
                            <label
                              htmlFor={`signer-role-${signer.id}`}
                              className="block text-[11px] font-semibold text-tp-ink"
                            >
                              Peran / Jabatan
                            </label>
                            <input
                              id={`signer-role-${signer.id}`}
                              type="text"
                              maxLength={80}
                              value={signer.role}
                              onChange={(e) =>
                                handleUpdateSigner(signer.id, 'role', e.target.value)
                              }
                              placeholder={
                                index === 0
                                  ? 'Contoh: Petani Pengelola'
                                  : 'Contoh: Pendamping / Peneliti'
                              }
                              className="w-full h-9 rounded-lg border border-tp-border-strong bg-tp-surface px-2.5 text-xs text-tp-ink placeholder:text-tp-muted/75 focus:outline-none focus:ring-2 focus:ring-tp-primary/40"
                            />
                          </div>
                        </div>
                      </div>
                    ))
                  )}

                  <button
                    type="button"
                    onClick={handleAddSigner}
                    className="w-full h-9 rounded-xl border border-dashed border-tp-primary-border bg-tp-primary-soft/60 hover:bg-tp-primary-soft-hover text-xs font-bold text-tp-primary-text inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Tambah Penanda Tangan</span>
                  </button>
                </div>

                {/* Live Signature Preview */}
                {filledSigners.length > 0 ? (
                  <div className="rounded-xl border border-dashed border-tp-border-strong bg-tp-note px-3 py-2.5">
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wide text-tp-muted mb-3">
                      <span>Pratinjau Pengesahan ({filledSigners.length} TTD)</span>
                      <span>{todayStr}</span>
                    </div>
                    <div className={`grid gap-x-3 gap-y-4 text-center ${previewGridCols}`}>
                      {filledSigners.map((signer, idx) => (
                        <div key={`prev-${idx}`} className="min-w-0">
                          <div className="border-t border-tp-border-strong mx-2 pt-1.5 text-xs font-bold text-tp-ink truncate">
                            {signer.name || '\u00A0'}
                          </div>
                          {signer.role && (
                            <div className="text-[11px] text-tp-muted truncate">
                              {signer.role}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl bg-tp-note border border-tp-border px-3 py-2 text-[11px] text-tp-muted">
                    Kosong — PDF akan diunduh <strong className="text-tp-ink">tanpa</strong> bagian Pengesahan Laporan Musim Tanam.
                  </div>
                )}
              </div>

              {/* Footer Actions */}
              <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2 px-4 sm:px-5 py-3 border-t border-tp-border bg-tp-note shrink-0">
                <button
                  type="button"
                  onClick={() => executePdfDownload([])}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-tp-border-strong bg-tp-surface hover:bg-tp-note-hover text-xs font-bold text-tp-ink whitespace-nowrap transition-colors"
                >
                  Unduh Tanpa Pengesahan
                </button>
                <button
                  type="submit"
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-tp-primary hover:bg-tp-primary-hover text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <FileDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {filledSigners.length > 0
                      ? `Unduh PDF (${filledSigners.length} TTD)`
                      : 'Unduh PDF'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Dedicated Print-Only Formal Season Report */}
      <article className="hidden print:block bg-tp-surface text-tp-ink p-2 space-y-4">
        <div className="border-b-2 border-tp-primary pb-3 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandEmblem size="lg" framed={false} />
            <div>
              <h1 className="text-xl font-extrabold text-tp-primary-text">
                LAPORAN AGRONOMI &amp; BUKU KAS USAHA TANI JAGUNG
              </h1>
              <p className="text-xs text-tp-muted mt-0.5">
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

        <div className="grid grid-cols-2 gap-3 text-xs border border-tp-border-strong rounded-lg p-3">
          <div>
            <span className="text-tp-muted">Luas &amp; Varietas:</span>{' '}
            <strong>
              {block.area_ha} ha · {block.variety_name || block.variety_type}
            </strong>
          </div>
          <div>
            <span className="text-tp-muted">Fase &amp; Umur Tanaman:</span>{' '}
            <strong>
              {hstDays} HST ({phaseLabel})
            </strong>
          </div>
          <div>
            <span className="text-tp-muted">Kepatuhan Hara N-P-K:</span>{' '}
            <strong>
              {metrics.compliancePct}% (N {metrics.complianceBreakdown.nPct}% · P{' '}
              {metrics.complianceBreakdown.pPct}% · K {metrics.complianceBreakdown.kPct}%)
            </strong>
          </div>
          <div>
            <span className="text-tp-muted">Hasil Setara KA 14%:</span>{' '}
            <strong>
              {metrics.seasonalDryGrainKg.toLocaleString('id-ID')} kg ({metrics.yieldTonHa.toFixed(2)} ton/ha)
            </strong>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2 text-xs">
          <div className="border border-tp-border-strong rounded-lg p-2.5">
            <div className="text-tp-muted">Pemasukan</div>
            <div className="font-bold font-mono mt-0.5">{formatIdr(metrics.totalIncomeIdr)}</div>
          </div>
          <div className="border border-tp-border-strong rounded-lg p-2.5">
            <div className="text-tp-muted">Pengeluaran</div>
            <div className="font-bold font-mono mt-0.5">{formatIdr(metrics.totalExpenseIdr)}</div>
          </div>
          <div className="border border-tp-border-strong rounded-lg p-2.5">
            <div className="text-tp-muted">Margin Bersih</div>
            <div className="font-bold font-mono mt-0.5">{formatIdr(metrics.netMarginIdr)}</div>
          </div>
          <div className="border border-tp-border-strong rounded-lg p-2.5">
            <div className="text-tp-muted">HPP / R/C Ratio</div>
            <div className="font-bold font-mono mt-0.5">
              {formatIdr(economics.hppPerKgDryIdr)}/kg · R/C {economics.rcRatio.toFixed(2)}
            </div>
          </div>
        </div>

        <div className="text-xs space-y-1.5">
          <h2 className="font-bold uppercase text-tp-ink">
            Ringkasan Catatan Panen ({seasonHarvests.length} kali)
          </h2>
          {seasonHarvests.length === 0 ? (
            <p className="text-tp-muted">Belum ada catatan panen pada musim ini.</p>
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
              <tbody className="divide-y divide-tp-border">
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
