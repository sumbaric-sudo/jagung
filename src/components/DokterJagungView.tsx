import React, { useEffect, useMemo, useState } from 'react';
import {
  Bug,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Leaf,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { HaraNutrientId, OptConditionId } from '../data/dokterJagungKnowledge';
import type {
  BlockProfile,
  DiagnosticReport,
  FarmerViewMode,
  FertilizationLog,
} from '../types/agronomy';
import { resolveDiagnosticDisplay, type ScreeningMode } from '../utils/diagnosticEngine';
import {
  getActiveSeasonNumber,
  getRecordSeason,
  listBlockSeasons,
} from '../utils/farmMetrics';
import {
  getFieldPhoto,
  getStoredPhotoStats,
  isValidFieldPhotoUrl,
  saveFieldPhotoWithStatus,
} from '../utils/fieldPhotoStorage';
import {
  buildValidasiPatchFromAiResult,
  type AiPhotoScreeningResult,
} from '../utils/aiPhotoScreening';
import {
  type CardCheckDraft,
  type DokterBlockDraft,
  type DokterSubTab,
  loadDokterDraftForBlock,
  saveDokterDraftForBlock,
} from './dokter/dokterDraftStorage';
import {
  AiPhotoScreeningCard,
  type AiScreeningState,
} from './dokter/AiPhotoScreeningCard';
import { DefisiensiHaraModule } from './dokter/DefisiensiHaraModule';
import { HamaPenyakitModule } from './dokter/HamaPenyakitModule';
import { ValidasiLapanganModule } from './dokter/ValidasiLapanganModule';
import { SprayCalibrationCard } from './dokter/SprayCalibrationCard';
import type { SprayPresetPayload } from './dokter/ChemicalOptionList';
import { escapeCsvCell } from '../utils/reportExport';

export type { DokterSubTab };

interface DokterJagungViewProps {
  block: BlockProfile;
  farmerMode: FarmerViewMode;
  fertilizations: FertilizationLog[];
  diagnostics: DiagnosticReport[];
  onChangeFarmerMode: (mode: FarmerViewMode) => void;
  onSaveDiagnosticReport: (report: Omit<DiagnosticReport, 'id'>) => string | void;
  onUpdateDiagnosticReport?: (
    diagId: string,
    updates: Partial<Omit<DiagnosticReport, 'id' | 'block_id'>>
  ) => void;
  onDeleteDiagnosticReport?: (diagId: string) => void;
}

export const DokterJagungView: React.FC<DokterJagungViewProps> = ({
  block,
  farmerMode,
  fertilizations,
  diagnostics,
  onChangeFarmerMode,
  onSaveDiagnosticReport,
  onUpdateDiagnosticReport,
  onDeleteDiagnosticReport,
}) => {
  const activeSeason = getActiveSeasonNumber(block);
  const availableSeasons = useMemo(
    () => listBlockSeasons(block, [], fertilizations, [], diagnostics),
    [block, fertilizations, diagnostics]
  );

  const [selectedSeason, setSelectedSeason] = useState<number>(activeSeason);
  const [draft, setDraft] = useState<DokterBlockDraft>(() => loadDokterDraftForBlock(block.id));
  const [sprayPreset, setSprayPreset] = useState<SprayPresetPayload | null>(null);

  // Inline Field Log editing/resolving/deleting & filter state
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [editingNotesValue, setEditingNotesValue] = useState('');
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [resolutionNoteInput, setResolutionNoteInput] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [logFilter, setLogFilter] = useState<'all' | 'active' | 'resolved' | 'hara' | 'hama'>('all');
  const [logSearch, setLogSearch] = useState('');
  const [showFieldLog, setShowFieldLog] = useState(false);
  const [aiScreening, setAiScreening] = useState<AiScreeningState>({
    previewDataUrl: null,
    thumbnailDataUrl: null,
    mimeType: 'image/jpeg',
    note: '',
    loading: false,
    error: '',
    result: null,
  });

  useEffect(() => {
    setSelectedSeason(activeSeason);
  }, [block.id, activeSeason]);

  useEffect(() => {
    setDraft(loadDokterDraftForBlock(block.id));
    setEditingNotesId(null);
    setResolvingId(null);
    setConfirmDeleteId(null);
    setAiScreening({
      previewDataUrl: null,
      thumbnailDataUrl: null,
      mimeType: 'image/jpeg',
      note: '',
      loading: false,
      error: '',
      result: null,
    });
  }, [block.id]);

  const updateDraft = (updater: (prev: DokterBlockDraft) => DokterBlockDraft) => {
    setDraft((prev) => {
      const next = updater(prev);
      saveDokterDraftForBlock(block.id, next);
      return next;
    });
  };

  const screeningMode: ScreeningMode =
    farmerMode === 'profesional' ? 'expert' : 'simple';

  const handleChangeScreeningMode = (nextMode: ScreeningMode) => {
    onChangeFarmerMode(nextMode === 'expert' ? 'profesional' : 'sederhana');
  };

  const blockHasFertHistory = useMemo(
    () => fertilizations.some((f) => f.block_id === block.id),
    [fertilizations, block.id]
  );

  const blockReports = useMemo(
    () =>
      diagnostics
        .filter((d) => d.block_id === block.id && getRecordSeason(d) === selectedSeason)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [diagnostics, block.id, selectedSeason]
  );

  const filteredReports = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return blockReports.filter((rep) => {
      const isResolved = rep.resolution_status === 'resolved';
      if (logFilter === 'active' && isResolved) return false;
      if (logFilter === 'resolved' && !isResolved) return false;
      if (logFilter === 'hara' && rep.source_module !== 'hara') return false;
      if (logFilter === 'hama' && rep.source_module !== 'hama') return false;
      if (!q) return true;
      const disp = resolveDiagnosticDisplay(rep);
      const hay = [disp.title, rep.notes ?? '', rep.resolution_note ?? '', rep.date]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [blockReports, logFilter, logSearch]);

  const todayIso = new Date().toISOString().slice(0, 10);

  const handleDownloadFieldLogCsv = () => {
    const headers = [
      'tanggal',
      'petak',
      'musim_tanam',
      'modul',
      'temuan',
      'status_penyelesaian',
      'skor_bukti_pct',
      'tier_validasi',
      'jadwal_cek_ulang',
      'koordinat_gps',
      'catatan_lapangan',
      'catatan_penanganan',
    ];
    const lines = filteredReports.map((rep) => {
      const disp = resolveDiagnosticDisplay(rep);
      return [
        rep.date,
        block.block_name,
        `MT ${selectedSeason}`,
        rep.source_module === 'hara' ? 'Defisiensi Hara' : rep.source_module === 'hama' ? 'Hama & Penyakit' : 'Validasi 5 Langkah',
        disp.title,
        rep.resolution_status === 'resolved' ? 'Terkendali' : 'Aktif Dipantau',
        rep.evidence_score,
        rep.gate_tier,
        rep.recheck_date,
        rep.photo_coords ?? '',
        rep.notes ?? '',
        rep.resolution_note ?? '',
      ]
        .map(escapeCsvCell)
        .join(',');
    });
    const csv = [headers.join(','), ...lines].join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const safeName = block.block_name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    const link = document.createElement('a');
    link.href = url;
    link.download = `field_log_${safeName || 'petak'}_mt${selectedSeason}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const isExpert = screeningMode === 'expert';

  const subTabs: Array<{
    id: DokterSubTab;
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  }> = [
    {
      id: 'hara',
      label: isExpert ? 'Defisiensi Hara' : 'Kurang Pupuk',
      shortLabel: isExpert ? 'Hara' : 'Pupuk',
      icon: Leaf,
    },
    {
      id: 'hama',
      label: 'Hama & Penyakit',
      shortLabel: 'Hama',
      icon: Bug,
    },
    {
      id: 'validasi',
      label: isExpert ? 'Validasi 5 Langkah' : 'Cek 5 Langkah',
      shortLabel: '5 Langkah',
      icon: ClipboardCheck,
    },
  ];

  const handleUpdateHaraCard = (nutrientId: HaraNutrientId, patch: Partial<CardCheckDraft>) => {
    updateDraft((prev) => {
      const curr = prev.haraCards[nutrientId] ?? { checked: [] };
      return {
        ...prev,
        haraCards: {
          ...prev.haraCards,
          [nutrientId]: { ...curr, ...patch },
        },
      };
    });
  };

  const handleUpdateHamaCard = (optId: OptConditionId, patch: Partial<CardCheckDraft>) => {
    updateDraft((prev) => {
      const curr = prev.hamaCards[optId] ?? { checked: [] };
      return {
        ...prev,
        hamaCards: {
          ...prev.hamaCards,
          [optId]: { ...curr, ...patch },
        },
      };
    });
  };

  const handleJumpToHara = (nutrientId: HaraNutrientId) => {
    if (aiScreening.thumbnailDataUrl) {
      const saveRes = saveFieldPhotoWithStatus(
        `draft-${block.id}-hara-${nutrientId}`,
        aiScreening.thumbnailDataUrl
      );
      if (saveRes.ok) {
        handleUpdateHaraCard(nutrientId, { hasPhoto: true });
      }
    }
    updateDraft((prev) => ({
      ...prev,
      activeSubTab: 'hara',
      haraExpanded: nutrientId,
    }));
  };

  const handleJumpToOpt = (optId: OptConditionId) => {
    if (aiScreening.thumbnailDataUrl) {
      const saveRes = saveFieldPhotoWithStatus(
        `draft-${block.id}-hama-${optId}`,
        aiScreening.thumbnailDataUrl
      );
      if (saveRes.ok) {
        handleUpdateHamaCard(optId, { hasPhoto: true });
      }
    }
    updateDraft((prev) => ({
      ...prev,
      activeSubTab: 'hama',
      hamaCategory: 'ALL',
      hamaExpanded: optId,
    }));
  };

  const handleProceedValidasiFromAi = (result: AiPhotoScreeningResult, note: string) => {
    const patch = buildValidasiPatchFromAiResult(result, note);
    let hasPhoto = draft.validasi.hasPhoto;
    if (aiScreening.thumbnailDataUrl) {
      const saveRes = saveFieldPhotoWithStatus(
        `draft-${block.id}-validasi`,
        aiScreening.thumbnailDataUrl
      );
      if (saveRes.ok) {
        hasPhoto = true;
      }
    }
    updateDraft((prev) => ({
      ...prev,
      activeSubTab: 'validasi',
      validasi: {
        ...prev.validasi,
        zone: patch.zone,
        symptom: patch.symptom,
        notes: patch.notes,
        hasPhoto,
      },
    }));
  };

  const plantPhaseLabel = block.planting_date ? `Tanam: ${block.planting_date}` : '';

  const aiScreeningCardNode = (
    <AiPhotoScreeningCard
      state={aiScreening}
      plantPhaseLabel={plantPhaseLabel}
      onUpdateState={(patch) => setAiScreening((prev) => ({ ...prev, ...patch }))}
      onClear={() =>
        setAiScreening({
          previewDataUrl: null,
          thumbnailDataUrl: null,
          mimeType: 'image/jpeg',
          note: '',
          loading: false,
          error: '',
          result: null,
        })
      }
      onJumpToHara={handleJumpToHara}
      onJumpToOpt={handleJumpToOpt}
      onProceedValidasi={handleProceedValidasiFromAi}
    />
  );

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header & 3 Sub-Tabs Navigation */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#141815] dark:text-[#F1F5F1] leading-tight">
            {isExpert
              ? 'Dokter Jagung — Klinik Skrining Hara & PHT Lapangan'
              : 'Dokter Jagung — Cek Daun, Hama & Takaran Obat'}
          </h1>
          <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A4B2A6] mt-0.5 break-words">
            {block.farmer_name} · {block.block_name} · Musim Tanam {selectedSeason}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Modul Dokter Jagung"
          className="grid grid-cols-3 sm:flex sm:flex-nowrap w-full lg:w-auto bg-white dark:bg-[#161D17] border border-[#D6D2C5] dark:border-[#27332A] rounded-xl p-1 gap-1 self-start lg:self-auto"
        >
          {subTabs.map((tab) => {
            const Icon = tab.icon;
            const active = draft.activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => updateDraft((prev) => ({ ...prev, activeSubTab: tab.id }))}
                className={`min-h-[44px] px-2 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 whitespace-nowrap flex-1 sm:flex-none transition-colors ${
                  active
                    ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white'
                    : 'text-[#57534E] dark:text-[#A4B2A6] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden={true} />
                <span className="sm:hidden">{tab.shortLabel}</span>
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Sub-Module */}
      <div role="tabpanel">
        {draft.activeSubTab === 'hara' && (
          <DefisiensiHaraModule
            block={block}
            mode={screeningMode}
            hasFertHistory12m={blockHasFertHistory}
            expandedNutrient={draft.haraExpanded}
            cardsDraft={draft.haraCards}
            aiScreeningSlot={aiScreeningCardNode}
            onChangeExpanded={(next) => updateDraft((prev) => ({ ...prev, haraExpanded: next }))}
            onUpdateCardDraft={handleUpdateHaraCard}
            onChangeMode={handleChangeScreeningMode}
            onCrossCheckOpt={() => updateDraft((prev) => ({ ...prev, activeSubTab: 'hama' }))}
            onSaveDiagnosticReport={onSaveDiagnosticReport}
            onApplySprayPreset={setSprayPreset}
          />
        )}

        {draft.activeSubTab === 'hama' && (
          <HamaPenyakitModule
            block={block}
            mode={screeningMode}
            hasFertHistory12m={blockHasFertHistory}
            categoryFilter={draft.hamaCategory}
            expandedOpt={draft.hamaExpanded}
            cardsDraft={draft.hamaCards}
            aiScreeningSlot={aiScreeningCardNode}
            onChangeCategoryFilter={(next) =>
              updateDraft((prev) => ({ ...prev, hamaCategory: next }))
            }
            onChangeExpanded={(next) => updateDraft((prev) => ({ ...prev, hamaExpanded: next }))}
            onUpdateCardDraft={handleUpdateHamaCard}
            onChangeMode={handleChangeScreeningMode}
            onSaveDiagnosticReport={onSaveDiagnosticReport}
            onApplySprayPreset={setSprayPreset}
          />
        )}

        {draft.activeSubTab === 'validasi' && (
          <ValidasiLapanganModule
            block={block}
            mode={screeningMode}
            hasFertHistory12m={blockHasFertHistory}
            draft={draft.validasi}
            onUpdateDraft={(patch) =>
              updateDraft((prev) => ({ ...prev, validasi: { ...prev.validasi, ...patch } }))
            }
            onSaveDiagnosticReport={onSaveDiagnosticReport}
          />
        )}
      </div>

      {/* PHT Knapsack Spray Tank Calibration Calculator */}
      <SprayCalibrationCard block={block} mode={screeningMode} preset={sprayPreset} />

      {/* Integrated Block Field Log History — Collapsible on Mobile */}
      <section className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] overflow-hidden">
        <button
          type="button"
          onClick={() => setShowFieldLog((v) => !v)}
          aria-expanded={showFieldLog}
          className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 bg-[#FAFAF7] dark:bg-[#131914] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E] text-left transition-colors"
        >
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-extrabold text-[#141815] dark:text-[#F1F5F1] truncate">
              {isExpert
                ? `Riwayat Field Log — ${block.block_name} (MT ${selectedSeason})`
                : `Catatan Pemeriksaan Kebun (MT ${selectedSeason})`}
            </h2>
            <p className="text-[11px] sm:text-xs text-[#57534E] dark:text-[#A4B2A6] tabular-nums mt-0.5 truncate">
              {blockReports.length === 0
                ? 'Belum ada catatan pemeriksaan pada musim ini'
                : `${blockReports.filter((r) => r.resolution_status !== 'resolved').length} aktif dipantau · ${blockReports.filter((r) => r.resolution_status === 'resolved').length} terkendali`}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1C5D24] dark:text-[#6EE07E] shrink-0">
            <span className="tabular-nums">{blockReports.length}</span>
            {showFieldLog ? (
              <ChevronUp className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            )}
          </span>
        </button>

        {showFieldLog && (
        <>
        <div className="px-4 sm:px-5 py-3 border-t border-b border-[#E5E2D9] dark:border-[#27332A] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[#57534E] dark:text-[#A4B2A6]">
              {isExpert
                ? 'Laporan OPT kritis yang ditandai Terkendali tidak lagi memicu status peringatan MERAH pada Beranda & Dasbor Peneliti.'
                : 'Kalau hama/penyakit sudah sembuh, tekan "Tandai Terkendali" agar tanda merah di Beranda hilang.'}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {availableSeasons.length > 1 && (
                <div className="flex items-center gap-1.5 bg-[#FAFAF7] dark:bg-[#1C251E] border border-[#D6D2C5] dark:border-[#344438] rounded-lg px-2.5 min-h-[36px]">
                  <Calendar className="w-3.5 h-3.5 text-[#1C5D24] dark:text-[#6EE07E] shrink-0" aria-hidden="true" />
                  <label htmlFor="dokter-season-select" className="sr-only">
                    Pilih Musim Tanam Field Log
                  </label>
                  <select
                    id="dokter-season-select"
                    value={selectedSeason}
                    onChange={(e) => setSelectedSeason(Number(e.target.value))}
                    className="bg-transparent text-xs font-bold text-[#141815] dark:text-[#F1F5F1] focus:outline-none"
                  >
                    {availableSeasons.map((mt) => (
                      <option key={mt} value={mt}>
                        MT {mt} {mt === activeSeason ? '(Aktif)' : '(Arsip)'}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {filteredReports.length > 0 && (
                <button
                  type="button"
                  onClick={handleDownloadFieldLogCsv}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[#D6D2C5] dark:border-[#344438] bg-[#FAFAF7] dark:bg-[#1C251E] hover:bg-[#F4F3EE] dark:hover:bg-[#243027] text-xs font-bold text-[#141815] dark:text-[#F1F5F1] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-[#1C5D24] dark:text-[#6EE07E]" aria-hidden="true" />
                  <span>Ekspor CSV</span>
                </button>
              )}
              <span className="text-xs font-semibold text-[#57534E] dark:text-[#A4B2A6] tabular-nums">
                {filteredReports.length}/{blockReports.length} laporan
              </span>
              {(() => {
                const stats = getStoredPhotoStats();
                return (
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border tabular-nums ${
                      stats.count >= stats.maxPhotos
                        ? 'bg-[#FDECEC] dark:bg-[#2E1517] border-[#9B2226]/40 dark:border-[#7F292E] text-[#9B2226] dark:text-[#FCA5A5]'
                        : 'bg-[#F4F3EE] dark:bg-[#1C251E] border-[#E5E2D9] dark:border-[#27332A] text-[#57534E] dark:text-[#A4B2A6]'
                    }`}
                    title="Foto lapangan disimpan di penyimpanan lokal perangkat ini agar aplikasi tetap 100% gratis tanpa biaya Cloud Storage."
                  >
                    Foto lokal: {stats.count}/{stats.maxPhotos}
                  </span>
                );
              })()}
            </div>
          </div>

          {blockReports.length > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'Semua' },
                    { id: 'active', label: 'Aktif Dipantau' },
                    { id: 'resolved', label: 'Terkendali' },
                    { id: 'hara', label: 'Defisiensi Hara' },
                    { id: 'hama', label: 'Hama & Penyakit' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLogFilter(item.id)}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors ${
                      logFilter === item.id
                        ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white border-[#1C5D24] dark:border-[#237A30]'
                        : 'bg-[#FAFAF7] dark:bg-[#1C251E] text-[#57534E] dark:text-[#A4B2A6] border-[#E5E2D9] dark:border-[#27332A] hover:bg-[#F4F3EE] dark:hover:bg-[#243027]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="relative w-full sm:w-56">
                <Search
                  className="w-3.5 h-3.5 text-[#57534E] dark:text-[#A4B2A6] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <label htmlFor="dokter-log-search" className="sr-only">
                  Cari riwayat field log
                </label>
                <input
                  id="dokter-log-search"
                  type="search"
                  value={logSearch}
                  onChange={(e) => setLogSearch(e.target.value)}
                  placeholder="Cari gejala atau catatan..."
                  className="w-full min-h-[36px] pl-8 pr-2.5 py-1 rounded-lg border border-[#D6D2C5] dark:border-[#344438] bg-[#FAFAF7] dark:bg-[#1C251E] text-xs text-[#141815] dark:text-[#F1F5F1]"
                />
              </div>
            </div>
          )}
        </div>

        {blockReports.length === 0 ? (
          <div className="p-5 text-sm text-[#57534E] dark:text-[#A4B2A6] text-center">
            {isExpert
              ? `Belum ada laporan skrining tersimpan untuk Musim Tanam ${selectedSeason}. Gunakan tombol simpan pada modul Hara, Hama & Penyakit, atau Validasi 5 Langkah.`
              : `Belum ada catatan pemeriksaan kebun untuk Musim Tanam ${selectedSeason}. Tekan tombol Simpan di atas setelah memeriksa tanaman.`}
          </div>
        ) : filteredReports.length === 0 ? (
          <div className="p-5 text-sm text-[#57534E] dark:text-[#A4B2A6] text-center">
            Tidak ada catatan yang cocok dengan pilihan filter atau pencarian saat ini.
          </div>
        ) : (
          <div className="divide-y divide-[#E5E2D9] dark:divide-[#27332A]">
            {filteredReports.map((rep) => {
              const disp = resolveDiagnosticDisplay(rep);
              const isResolved = rep.resolution_status === 'resolved';
              const isRecheckOverdue = !isResolved && Boolean(rep.recheck_date && rep.recheck_date < todayIso);
              const localPhoto = getFieldPhoto(rep.id);
              const isEditingNotes = editingNotesId === rep.id;
              const isResolving = resolvingId === rep.id;

              return (
                <div key={rep.id} className="px-4 sm:px-5 py-4 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      {isValidFieldPhotoUrl(localPhoto) && (
                        <img
                          src={localPhoto}
                          alt={`Foto bukti lapangan ${disp.title}`}
                          className="w-16 h-16 object-cover rounded-lg border border-[#D6D2C5] dark:border-[#344438] shrink-0"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-[#141815] dark:text-[#F1F5F1] break-words">
                            {disp.title}
                          </span>
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${
                              isResolved
                                ? 'bg-[#EEF5E9] dark:bg-[#142618] border-[#1C5D24]/40 dark:border-[#2C5B35] text-[#1C5D24] dark:text-[#6EE07E]'
                                : 'bg-[#FEF3C7] dark:bg-[#2B200B] border-[#D97706]/50 dark:border-[#785315] text-[#92400E] dark:text-[#FCD34D]'
                            }`}
                          >
                            {isResolved ? 'Terkendali / Selesai' : 'Aktif Dipantau'}
                          </span>
                        </div>
                        <div className="text-xs text-[#57534E] dark:text-[#A4B2A6] tabular-nums mt-0.5 break-words">
                          Tgl: {rep.date} · Cek ulang:{' '}
                          <strong className={isRecheckOverdue ? 'text-[#9B2226] dark:text-[#FCA5A5]' : undefined}>
                            {rep.recheck_date}
                            {isRecheckOverdue ? ' (Lewat jadwal)' : ''}
                          </strong>
                          {rep.photo_coords
                            ? ` · ${rep.gps_source === 'device' ? 'GPS Lapangan' : 'Titik Petak'}: ${rep.photo_coords}`
                            : ''}
                        </div>
                        {isValidFieldPhotoUrl(localPhoto) ? (
                          <div className="text-[11px] text-[#57534E] dark:text-[#A4B2A6] mt-1">
                            Bukti foto tersimpan lokal di perangkat ini.
                          </div>
                        ) : rep.has_gps_photo && !rep.photo_coords ? (
                          <div className="text-[11px] text-[#78350F] dark:text-[#FCD34D] mt-1">
                            Foto bukti tersimpan lokal di perangkat asal (tidak ikut sinkron antar-perangkat).
                          </div>
                        ) : null}
                      </div>
                    </div>

                    <span
                      className={`text-xs font-extrabold tabular-nums shrink-0 ${
                        rep.gate_tier === 'VERIFIED_FIELD_SCREENING'
                          ? 'text-[#1C5D24] dark:text-[#6EE07E]'
                          : rep.gate_tier === 'PROVISIONAL_HYPOTHESIS'
                            ? 'text-[#B45309] dark:text-[#FBBF24]'
                            : 'text-[#9B2226] dark:text-[#FCA5A5]'
                      }`}
                    >
                      {rep.gate_tier === 'VERIFIED_FIELD_SCREENING'
                        ? isExpert
                          ? `Terverifikasi (${rep.evidence_score}%)`
                          : 'Tanda Jelas'
                        : rep.gate_tier === 'PROVISIONAL_HYPOTHESIS'
                          ? isExpert
                            ? `Terduga / Skrining (${rep.evidence_score}%)`
                            : 'Dugaan Sementara'
                          : isExpert
                            ? `Observasi Awal (${rep.evidence_score}%)`
                            : 'Cek Awal'}
                    </span>
                  </div>

                  {rep.notes && !isEditingNotes && (
                    <p className="text-xs text-[#141815] dark:text-[#D5DFD6] break-words">{rep.notes}</p>
                  )}

                  {isResolved && (rep.resolved_at || rep.resolution_note) && (
                    <div className="text-xs text-[#1C5D24] dark:text-[#6EE07E] bg-[#EEF5E9] dark:bg-[#142618] border border-[#1C5D24]/25 dark:border-[#2C5B35] rounded-lg px-3 py-1.5">
                      <strong>Ditandai terkendali{rep.resolved_at ? ` (${rep.resolved_at})` : ''}:</strong>{' '}
                      {rep.resolution_note || 'Kondisi telah tertangani di lapangan.'}
                    </div>
                  )}

                  {isEditingNotes && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={editingNotesValue}
                        onChange={(e) => setEditingNotesValue(e.target.value)}
                        aria-label={`Ubah catatan laporan ${disp.title}`}
                        className="w-full sm:w-auto sm:flex-1 min-w-0 min-h-[38px] px-3 rounded-lg border border-[#1C5D24] dark:border-[#6EE07E] text-xs bg-[#FAFAF7] dark:bg-[#1C251E] text-[#141815] dark:text-[#F1F5F1]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (onUpdateDiagnosticReport) {
                            onUpdateDiagnosticReport(rep.id, { notes: editingNotesValue.trim() });
                          }
                          setEditingNotesId(null);
                        }}
                        className="min-h-[38px] px-3 rounded-lg bg-[#1C5D24] dark:bg-[#237A30] text-white text-xs font-bold"
                      >
                        Simpan Catatan
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingNotesId(null)}
                        className="min-h-[38px] px-3 rounded-lg border border-[#D6D2C5] dark:border-[#344438] text-xs font-semibold text-[#57534E] dark:text-[#A4B2A6]"
                      >
                        Batal
                      </button>
                    </div>
                  )}

                  {isResolving && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={resolutionNoteInput}
                        onChange={(e) => setResolutionNoteInput(e.target.value)}
                        placeholder="Catatan penanganan (mis. Sudah aplikasi insektisida emamektin, ulat berhenti)"
                        aria-label={`Catatan penyelesaian untuk ${disp.title}`}
                        className="w-full sm:w-auto sm:flex-1 min-w-0 min-h-[38px] px-3 rounded-lg border border-[#1C5D24] dark:border-[#6EE07E] text-xs bg-[#FAFAF7] dark:bg-[#1C251E] text-[#141815] dark:text-[#F1F5F1]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (onUpdateDiagnosticReport) {
                            onUpdateDiagnosticReport(rep.id, {
                              resolution_status: 'resolved',
                              resolved_at: new Date().toISOString().slice(0, 10),
                              resolution_note:
                                resolutionNoteInput.trim() || 'Terkendali setelah tindak lanjut PHT/hara.',
                            });
                          }
                          setResolvingId(null);
                          setResolutionNoteInput('');
                        }}
                        className="min-h-[38px] px-3 rounded-lg bg-[#1C5D24] dark:bg-[#237A30] text-white text-xs font-bold"
                      >
                        Konfirmasi Terkendali
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setResolvingId(null);
                          setResolutionNoteInput('');
                        }}
                        className="min-h-[38px] px-3 rounded-lg border border-[#D6D2C5] dark:border-[#344438] text-xs font-semibold text-[#57534E] dark:text-[#A4B2A6]"
                      >
                        Batal
                      </button>
                    </div>
                  )}

                  {(onUpdateDiagnosticReport || onDeleteDiagnosticReport) && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {onUpdateDiagnosticReport && (
                        <>
                          {!isResolved ? (
                            <button
                              type="button"
                              onClick={() => {
                                setResolvingId(rep.id);
                                setResolutionNoteInput(rep.resolution_note ?? '');
                                setEditingNotesId(null);
                              }}
                              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[#1C5D24]/40 dark:border-[#2C5B35] bg-[#EEF5E9] dark:bg-[#142618] hover:bg-[#E1ECE0] dark:hover:bg-[#1B3321] text-xs font-bold text-[#1C5D24] dark:text-[#6EE07E] flex items-center gap-1 transition-colors"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Tandai Terkendali</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateDiagnosticReport(rep.id, {
                                  resolution_status: 'active',
                                  resolved_at: undefined,
                                })
                              }
                              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[#D6D2C5] dark:border-[#344438] bg-[#FAFAF7] dark:bg-[#1C251E] hover:bg-[#F4F3EE] dark:hover:bg-[#243027] text-xs font-bold text-[#57534E] dark:text-[#A4B2A6] flex items-center gap-1 transition-colors"
                            >
                              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Buka Kembali Kasus</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setEditingNotesId(rep.id);
                              setEditingNotesValue(rep.notes ?? '');
                              setResolvingId(null);
                            }}
                            aria-label={`Edit catatan ${disp.title} (${rep.date})`}
                            className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[#D6D2C5] dark:border-[#344438] bg-[#FAFAF7] dark:bg-[#1C251E] hover:bg-[#F4F3EE] dark:hover:bg-[#243027] text-xs font-bold text-[#141815] dark:text-[#F1F5F1] flex items-center gap-1 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Edit Catatan</span>
                          </button>
                        </>
                      )}

                      {onDeleteDiagnosticReport && (
                        confirmDeleteId === rep.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteDiagnosticReport(rep.id);
                                setConfirmDeleteId(null);
                              }}
                              className="min-h-[36px] px-2.5 rounded-lg bg-[#9B2226] text-white text-xs font-bold"
                            >
                              Yakin Hapus?
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[36px] px-2 rounded-lg border border-[#D6D2C5] dark:border-[#344438] text-xs font-semibold text-[#57534E] dark:text-[#A4B2A6]"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(rep.id)}
                            aria-label={`Hapus laporan ${disp.title} (${rep.date})`}
                            className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[#E5E2D9] dark:border-[#27332A] hover:border-[#9B2226] dark:hover:border-[#7F292E] hover:bg-[#FDECEC] dark:hover:bg-[#2E1517] text-xs font-bold text-[#9B2226] dark:text-[#FCA5A5] flex items-center gap-1 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Hapus</span>
                          </button>
                        )
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        </>
        )}
      </section>
    </div>
  );
};
