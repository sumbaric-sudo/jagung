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
import type { AppTheme } from '../hooks/useTheme';
import heroDokterImg from '../assets/images/hero_dokter_leaf_1798269541741.jpg';
import senjaDokterImg from '../assets/images/senja_dokter_editorial_1798550478423.jpg';
import { resolveDiagnosticDisplay, type ScreeningMode } from '../utils/diagnosticEngine';
import {
  getActiveSeasonNumber,
  getRecordSeason,
  listBlockSeasons,
} from '../utils/farmMetrics';
import {
  getFieldPhoto,
  getStoredPhotoStats,
  isValidDisplayableFieldPhotoUrl,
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
  theme?: AppTheme;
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
  theme = 'ladang',
  fertilizations,
  diagnostics,
  onChangeFarmerMode,
  onSaveDiagnosticReport,
  onUpdateDiagnosticReport,
  onDeleteDiagnosticReport,
}) => {
  const isGenZMalam = theme === 'malam';
  const isSenja = theme === 'senja';
  const isLadang = !isGenZMalam && !isSenja;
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

  const activeReportCount = useMemo(
    () => blockReports.filter((r) => r.resolution_status !== 'resolved').length,
    [blockReports]
  );
  const resolvedReportCount = blockReports.length - activeReportCount;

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
      genZStyle={isGenZMalam}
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

  const subTabPanelNode = (
    <div role="tabpanel">
      {draft.activeSubTab === 'hara' && (
        <DefisiensiHaraModule
          block={block}
          mode={screeningMode}
          hasFertHistory12m={blockHasFertHistory}
          expandedNutrient={draft.haraExpanded}
          cardsDraft={draft.haraCards}
          aiScreeningSlot={isGenZMalam ? undefined : aiScreeningCardNode}
          genZStyle={isGenZMalam}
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
          aiScreeningSlot={isGenZMalam ? undefined : aiScreeningCardNode}
          genZStyle={isGenZMalam}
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
          genZStyle={isGenZMalam}
          onUpdateDraft={(patch) =>
            updateDraft((prev) => ({ ...prev, validasi: { ...prev.validasi, ...patch } }))
          }
          onSaveDiagnosticReport={onSaveDiagnosticReport}
        />
      )}
    </div>
  );

  const fieldLogSectionNode = (
      <section
        className={
          isGenZMalam
            ? 'genz-surface overflow-hidden'
            : 'bg-tp-surface rounded-2xl border border-tp-border overflow-hidden'
        }
      >
        <button
          type="button"
          onClick={() => setShowFieldLog((v) => !v)}
          aria-expanded={showFieldLog}
          className={`w-full px-4 sm:px-5 flex items-center justify-between gap-3 text-left transition-colors ${
            isGenZMalam
              ? 'py-4 bg-transparent hover:bg-tp-note/60 genz-pressable'
              : 'py-3.5 bg-tp-note hover:bg-tp-note'
          }`}
        >
          <div className="min-w-0">
            <h2
              className={`text-sm sm:text-base font-extrabold text-tp-ink truncate ${
                isGenZMalam ? 'font-display tracking-tight' : ''
              }`}
            >
              {isExpert
                ? `Riwayat Field Log — ${block.block_name} (MT ${selectedSeason})`
                : `Catatan Pemeriksaan Kebun (MT ${selectedSeason})`}
            </h2>
            <p className="text-[11px] sm:text-xs text-tp-muted tabular-nums mt-0.5 truncate">
              {blockReports.length === 0
                ? 'Belum ada catatan pemeriksaan pada musim ini'
                : `${activeReportCount} aktif dipantau · ${resolvedReportCount} terkendali`}
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-bold shrink-0 ${
              isGenZMalam
                ? 'px-2.5 py-1.5 rounded-lg bg-tp-note border border-tp-border text-tp-ink font-mono'
                : 'text-tp-primary-text'
            }`}
          >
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
        <div className="px-4 sm:px-5 py-3 border-t border-b border-tp-border space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-tp-muted">
              {isExpert
                ? 'Laporan OPT kritis yang ditandai Terkendali tidak lagi memicu status peringatan MERAH pada Beranda & Dasbor Peneliti.'
                : 'Kalau hama/penyakit sudah sembuh, tekan "Tandai Terkendali" agar tanda merah di Beranda hilang.'}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {availableSeasons.length > 1 && (
                <div className="flex items-center gap-1.5 bg-tp-note border border-tp-border-strong rounded-lg px-2.5 min-h-[36px]">
                  <Calendar className="w-3.5 h-3.5 text-tp-primary-text shrink-0" aria-hidden="true" />
                  <label htmlFor="dokter-season-select" className="sr-only">
                    Pilih Musim Tanam Field Log
                  </label>
                  <select
                    id="dokter-season-select"
                    value={selectedSeason}
                    onChange={(e) => setSelectedSeason(Number(e.target.value))}
                    className="bg-transparent text-xs font-bold text-tp-ink focus:outline-none"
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
                  className="min-h-[36px] px-2.5 py-1 rounded-lg border border-tp-border-strong bg-tp-note hover:bg-tp-note-hover text-xs font-bold text-tp-ink inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-tp-primary-text" aria-hidden="true" />
                  <span>Ekspor CSV</span>
                </button>
              )}
              <span className="text-xs font-semibold text-tp-muted tabular-nums">
                {filteredReports.length}/{blockReports.length} laporan
              </span>
              {(() => {
                const stats = getStoredPhotoStats();
                return (
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border tabular-nums ${
                      stats.count >= stats.maxPhotos
                        ? 'bg-tp-danger-soft border-tp-danger-border text-tp-danger-text'
                        : 'bg-tp-note border-tp-border text-tp-muted'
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
                        ? 'bg-tp-primary text-white border-tp-primary'
                        : 'bg-tp-note text-tp-muted border-tp-border hover:bg-tp-note-hover'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="relative w-full sm:w-56">
                <Search
                  className="w-3.5 h-3.5 text-tp-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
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
                  className="w-full min-h-[36px] pl-8 pr-2.5 py-1 rounded-lg border border-tp-border-strong bg-tp-note text-xs text-tp-ink"
                />
              </div>
            </div>
          )}
        </div>

        {blockReports.length === 0 ? (
          <div className="p-5 text-sm text-tp-muted text-center">
            {isExpert
              ? `Belum ada laporan skrining tersimpan untuk Musim Tanam ${selectedSeason}. Gunakan tombol simpan pada modul Hara, Hama & Penyakit, atau Validasi 5 Langkah.`
              : `Belum ada catatan pemeriksaan kebun untuk Musim Tanam ${selectedSeason}. Tekan tombol Simpan di atas setelah memeriksa tanaman.`}
          </div>
        ) : filteredReports.length === 0 ? (
          <div className="p-5 text-sm text-tp-muted text-center">
            Tidak ada catatan yang cocok dengan pilihan filter atau pencarian saat ini.
          </div>
        ) : (
          <div className="divide-y divide-tp-border">
            {filteredReports.map((rep) => {
              const disp = resolveDiagnosticDisplay(rep);
              const isResolved = rep.resolution_status === 'resolved';
              const isRecheckOverdue = !isResolved && Boolean(rep.recheck_date && rep.recheck_date < todayIso);
              const localPhoto = getFieldPhoto(rep.id);
              const photoSrc = localPhoto || rep.photo_url || null;
              const isCloudPhoto = Boolean(rep.photo_url && isValidDisplayableFieldPhotoUrl(rep.photo_url));
              const isEditingNotes = editingNotesId === rep.id;
              const isResolving = resolvingId === rep.id;

              return (
                <div key={rep.id} className="px-4 sm:px-5 py-4 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      {isValidDisplayableFieldPhotoUrl(photoSrc) && (
                        <div className="shrink-0 flex flex-col items-center gap-1">
                          <img
                            src={photoSrc}
                            alt={`Foto bukti lapangan ${disp.title}`}
                            className="w-16 h-16 object-cover rounded-lg border border-tp-border-strong"
                          />
                          <span
                            className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border ${
                              isCloudPhoto
                                ? 'bg-tp-primary-soft border-tp-primary-border text-tp-primary-text'
                                : 'bg-tp-note border-tp-border text-tp-muted'
                            }`}
                          >
                            {isCloudPhoto ? 'Cloud' : 'Lokal'}
                          </span>
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-tp-ink break-words">
                            {disp.title}
                          </span>
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${
                              isResolved
                                ? 'bg-tp-primary-soft border-tp-primary-border text-tp-primary-text'
                                : 'bg-tp-accent-soft border-tp-accent-border text-tp-accent-text'
                            }`}
                          >
                            {isResolved ? 'Terkendali / Selesai' : 'Aktif Dipantau'}
                          </span>
                        </div>
                        <div className="text-xs text-tp-muted tabular-nums mt-0.5 break-words">
                          Tgl: {rep.date} · Cek ulang:{' '}
                          <strong className={isRecheckOverdue ? 'text-tp-danger-text' : undefined}>
                            {rep.recheck_date}
                            {isRecheckOverdue ? ' (Lewat jadwal)' : ''}
                          </strong>
                          {rep.photo_coords
                            ? ` · ${rep.gps_source === 'device' ? 'GPS Lapangan' : 'Titik Petak'}: ${rep.photo_coords}`
                            : ''}
                        </div>
                        {isCloudPhoto ? (
                          <div className="text-[11px] text-tp-primary-text mt-1">
                            Bukti foto tersinkron di Cloud Storage.
                          </div>
                        ) : isValidDisplayableFieldPhotoUrl(localPhoto) ? (
                          <div className="text-[11px] text-tp-muted mt-1">
                            Bukti foto tersimpan lokal di perangkat ini (IndexedDB).
                          </div>
                        ) : rep.has_gps_photo && !rep.photo_coords ? (
                          <div className="text-[11px] text-tp-accent-text mt-1">
                            Foto bukti tersimpan lokal di perangkat asal (belum tersinkron ke Cloud).
                          </div>
                        ) : null}
                      </div>
                    </div>

                    <span
                      className={`text-xs font-extrabold tabular-nums shrink-0 ${
                        rep.gate_tier === 'VERIFIED_FIELD_SCREENING'
                          ? 'text-tp-primary-text'
                          : rep.gate_tier === 'PROVISIONAL_HYPOTHESIS'
                            ? 'text-tp-accent-icon'
                            : 'text-tp-danger-text'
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
                    <p className="text-xs text-tp-ink break-words">{rep.notes}</p>
                  )}

                  {isResolved && (rep.resolved_at || rep.resolution_note) && (
                    <div className="text-xs text-tp-primary-text bg-tp-primary-soft border border-tp-primary-border rounded-lg px-3 py-1.5">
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
                        className="w-full sm:w-auto sm:flex-1 min-w-0 min-h-[38px] px-3 rounded-lg border border-tp-primary-text text-xs bg-tp-note text-tp-ink"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (onUpdateDiagnosticReport) {
                            onUpdateDiagnosticReport(rep.id, { notes: editingNotesValue.trim() });
                          }
                          setEditingNotesId(null);
                        }}
                        className="min-h-[38px] px-3 rounded-lg bg-tp-primary text-white text-xs font-bold"
                      >
                        Simpan Catatan
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingNotesId(null)}
                        className="min-h-[38px] px-3 rounded-lg border border-tp-border-strong text-xs font-semibold text-tp-muted"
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
                        className="w-full sm:w-auto sm:flex-1 min-w-0 min-h-[38px] px-3 rounded-lg border border-tp-primary-text text-xs bg-tp-note text-tp-ink"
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
                        className="min-h-[38px] px-3 rounded-lg bg-tp-primary text-white text-xs font-bold"
                      >
                        Konfirmasi Terkendali
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setResolvingId(null);
                          setResolutionNoteInput('');
                        }}
                        className="min-h-[38px] px-3 rounded-lg border border-tp-border-strong text-xs font-semibold text-tp-muted"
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
                              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-tp-primary-border bg-tp-primary-soft hover:bg-tp-primary-soft-hover text-xs font-bold text-tp-primary-text flex items-center gap-1 transition-colors"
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
                              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-tp-border-strong bg-tp-note hover:bg-tp-note-hover text-xs font-bold text-tp-muted flex items-center gap-1 transition-colors"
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
                            className="min-h-[36px] px-2.5 py-1 rounded-lg border border-tp-border-strong bg-tp-note hover:bg-tp-note-hover text-xs font-bold text-tp-ink flex items-center gap-1 transition-colors"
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
                              className="min-h-[36px] px-2.5 rounded-lg bg-tp-danger text-white text-xs font-bold"
                            >
                              Yakin Hapus?
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[36px] px-2 rounded-lg border border-tp-border-strong text-xs font-semibold text-tp-muted"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(rep.id)}
                            aria-label={`Hapus laporan ${disp.title} (${rep.date})`}
                            className="min-h-[36px] px-2.5 py-1 rounded-lg border border-tp-border hover:border-tp-danger-border hover:bg-tp-danger-soft text-xs font-bold text-tp-danger-text flex items-center gap-1 transition-colors"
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
  );

  if (isGenZMalam) {
    return (
      <div className="radar-dokter-scope space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <section className="relative overflow-hidden lg:col-span-7 min-w-0 genz-surface genz-hero-mesh p-5 sm:p-6 flex flex-col">
            <img
              src={heroDokterImg}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-center sm:object-right opacity-90"
            />
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 genz-hero-scrim" />
            <div className="relative z-10 flex flex-1 flex-col justify-between gap-5">
            <div className="space-y-2.5">
              <p className="font-mono text-[11px] sm:text-xs uppercase tracking-[0.08em] text-tp-muted truncate">
                {block.farmer_name} · {block.block_name} · MT {selectedSeason}
              </p>
              <h1 className="font-display text-2xl sm:text-[32px] font-extrabold text-tp-ink leading-[1.1] tracking-tight">
                {isExpert ? 'Klinik Skrining Hara & PHT' : 'Cek Jagung Cepat & Akurat'}
              </h1>
              <p className="text-xs sm:text-sm text-tp-muted max-w-[54ch]">
                {isExpert
                  ? 'Skrining gejala berbasis bukti, gerbang kimia PHT, dan catatan lapangan per petak.'
                  : 'Foto daun, centang tanda di kebun, langsung tahu langkah dan takaran tangki.'}
              </p>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3 pt-4 border-t border-tp-border/70">
                <div className="min-w-0">
                  <div
                    className={`font-mono text-2xl sm:text-[26px] font-bold tabular-nums leading-none ${
                      activeReportCount > 0 ? 'text-tp-accent-text' : 'text-tp-ink'
                    }`}
                  >
                    {activeReportCount}
                  </div>
                  <div className="text-[11px] font-medium text-tp-muted mt-1 truncate">
                    Aktif Dipantau
                  </div>
                </div>
                <div className="min-w-0">
                  <div
                    className={`font-mono text-2xl sm:text-[26px] font-bold tabular-nums leading-none ${
                      resolvedReportCount > 0 ? 'text-tp-primary-text' : 'text-tp-ink'
                    }`}
                  >
                    {resolvedReportCount}
                  </div>
                  <div className="text-[11px] font-medium text-tp-muted mt-1 truncate">
                    Terkendali
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="font-mono text-2xl sm:text-[26px] font-bold tabular-nums leading-none text-tp-ink">
                    {blockReports.length}
                  </div>
                  <div className="text-[11px] font-medium text-tp-muted mt-1 truncate">
                    Total Cek MT {selectedSeason}
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div
                  role="tablist"
                  aria-label="Modul Dokter Jagung"
                  className="grid grid-cols-3 sm:inline-flex gap-1 p-1 rounded-xl bg-tp-note/90 border border-tp-border w-full sm:w-auto"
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
                        className={`min-h-[44px] sm:min-h-[40px] px-2.5 sm:px-3.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors genz-pressable ${
                          active
                            ? 'bg-tp-primary text-white shadow-sm'
                            : 'text-tp-muted hover:text-tp-ink hover:bg-tp-surface/80'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden={true} />
                        <span>{tab.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>

                <div
                  role="group"
                  aria-label="Mode tampilan Dokter Jagung"
                  className="inline-flex shrink-0 self-start sm:self-auto p-1 rounded-xl bg-tp-note/90 border border-tp-border gap-1"
                >
                  <button
                    type="button"
                    aria-pressed={!isExpert}
                    onClick={() => handleChangeScreeningMode('simple')}
                    className={`min-h-[44px] sm:min-h-[40px] px-3 rounded-lg text-xs font-bold whitespace-nowrap transition-colors genz-pressable ${
                      !isExpert
                        ? 'bg-tp-surface text-tp-ink border border-tp-border-strong'
                        : 'text-tp-muted hover:text-tp-ink border border-transparent'
                    }`}
                  >
                    Sederhana
                  </button>
                  <button
                    type="button"
                    aria-pressed={isExpert}
                    onClick={() => handleChangeScreeningMode('expert')}
                    className={`min-h-[44px] sm:min-h-[40px] px-3 rounded-lg text-xs font-bold whitespace-nowrap transition-colors genz-pressable ${
                      isExpert
                        ? 'bg-tp-surface text-tp-ink border border-tp-border-strong'
                        : 'text-tp-muted hover:text-tp-ink border border-transparent'
                    }`}
                  >
                    Pakar
                  </button>
                </div>
              </div>
            </div>
            </div>
          </section>

          <div className="lg:col-span-5 min-w-0 flex flex-col">
            {aiScreeningCardNode}
          </div>
        </div>

        {subTabPanelNode}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-5 min-w-0">
            <SprayCalibrationCard
              block={block}
              mode={screeningMode}
              preset={sprayPreset}
              genZStyle={true}
            />
          </div>
          <div className="lg:col-span-7 min-w-0">
            {fieldLogSectionNode}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <section
        className={
          isSenja
            ? 'relative overflow-hidden rounded-2xl border border-tp-border bg-tp-surface senja-hero-mesh p-5 sm:p-6'
            : isLadang
              ? 'relative overflow-hidden rounded-2xl border border-tp-border bg-tp-surface ladang-hero-mesh p-4 sm:p-5'
              : 'flex flex-col lg:flex-row lg:items-center justify-between gap-3'
        }
      >
        {(isLadang || isSenja) && (
          <>
            <img
              src={isSenja ? senjaDokterImg : '/assets/aistudio/IMG_4724_d529c4ed.webp'}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className={`pointer-events-none select-none absolute inset-0 w-full h-full object-cover opacity-100 ${
                isSenja ? 'object-[right_52%]' : 'object-[center_52%]'
              }`}
            />
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 ${
                isSenja ? 'senja-hero-scrim' : 'ladang-hero-scrim'
              }`}
            />
          </>
        )}
        <div
          className={
            isLadang || isSenja
              ? 'relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-3 w-full'
              : 'contents'
          }
        >
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-extrabold text-tp-ink leading-tight">
            {isExpert
              ? 'Dokter Jagung — Klinik Skrining Hara & PHT Lapangan'
              : 'Dokter Jagung — Cek Daun, Hama & Takaran Obat'}
          </h1>
          <p className="text-xs sm:text-sm text-tp-muted mt-0.5 break-words">
            {block.farmer_name} · {block.block_name} · Musim Tanam {selectedSeason}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Modul Dokter Jagung"
          className={`grid grid-cols-3 sm:flex sm:flex-nowrap w-full lg:w-auto border border-tp-border-strong rounded-xl p-1 gap-1 self-start lg:self-auto ${
            isLadang || isSenja ? 'bg-tp-surface/95' : 'bg-tp-surface'
          }`}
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
                    ? 'bg-tp-primary text-white'
                    : 'text-tp-muted hover:bg-tp-note'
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
      </section>

      {subTabPanelNode}

      <SprayCalibrationCard block={block} mode={screeningMode} preset={sprayPreset} />

      {fieldLogSectionNode}
    </div>
  );
};
