import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarClock,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Droplets,
  FlaskConical,
  Lock,
  MapPin,
  ShieldAlert,
  Trash2,
  Unlock,
  XCircle,
} from 'lucide-react';
import {
  DOKTER_JAGUNG_REFERENCES,
  EAR_LEAF_SAMPLING_PROTOCOL,
  FOLIAR_NUTRITION_GUIDE,
  HARA_CORRECTION_OPTIONS,
  HARA_DIAGNOSIS_DATA,
  type HaraNutrientId,
} from '../../data/dokterJagungKnowledge';
import type { BlockProfile, DiagnosticReport } from '../../types/agronomy';
import {
  addDaysToIsoDate,
  evaluateHaraScreening,
  mapHaraToReportBase,
  type ScreeningMode,
} from '../../utils/diagnosticEngine';
import {
  compressFieldPhotoFile,
  deleteFieldPhoto,
  getFieldPhoto,
  isValidFieldPhotoUrl,
  migrateFieldPhotoWithStatus,
  saveFieldPhotoWithStatus,
} from '../../utils/fieldPhotoStorage';
import type { CardCheckDraft } from './dokterDraftStorage';
import { ChemicalOptionList, type SprayPresetPayload } from './ChemicalOptionList';
import { DiagnosticImage } from './FormattedRichText';

interface DefisiensiHaraModuleProps {
  block: BlockProfile;
  mode: ScreeningMode;
  hasFertHistory12m: boolean;
  expandedNutrient: HaraNutrientId | null;
  cardsDraft: Partial<Record<HaraNutrientId, CardCheckDraft>>;
  onChangeExpanded: (next: HaraNutrientId | null) => void;
  onUpdateCardDraft: (nutrientId: HaraNutrientId, patch: Partial<CardCheckDraft>) => void;
  onChangeMode: (mode: ScreeningMode) => void;
  onCrossCheckOpt: () => void;
  onSaveDiagnosticReport: (report: Omit<DiagnosticReport, 'id'>) => string | void;
  onApplySprayPreset?: (preset: SprayPresetPayload) => void;
}

export const DefisiensiHaraModule: React.FC<DefisiensiHaraModuleProps> = ({
  block,
  mode,
  hasFertHistory12m,
  expandedNutrient,
  cardsDraft,
  onChangeExpanded,
  onUpdateCardDraft,
  onChangeMode,
  onCrossCheckOpt,
  onSaveDiagnosticReport,
  onApplySprayPreset,
}) => {
  const nutrientEntries = useMemo(
    () =>
      Object.entries(HARA_DIAGNOSIS_DATA) as Array<
        [HaraNutrientId, (typeof HARA_DIAGNOSIS_DATA)[HaraNutrientId]]
      >,
    []
  );

  const [gpsLoadingId, setGpsLoadingId] = useState<HaraNutrientId | null>(null);
  const [photoErrorByCard, setPhotoErrorByCard] = useState<Partial<Record<HaraNutrientId, string>>>({});
  const [gpsNoticeByCard, setGpsNoticeByCard] = useState<Partial<Record<HaraNutrientId, string>>>({});
  const [savedMsgByCard, setSavedMsgByCard] = useState<Partial<Record<HaraNutrientId, string>>>({});
  const [foliarExpanded, setFoliarExpanded] = useState(false);
  const [foliarTab, setFoliarTab] = useState<'kapan' | 'produk' | 'aturan'>('kapan');

  const isExpert = mode === 'expert';
  const getDraftPhotoKey = (nutrientId: HaraNutrientId) => `draft-${block.id}-hara-${nutrientId}`;

  const toggleExpandCard = (id: HaraNutrientId) => {
    onChangeExpanded(expandedNutrient === id ? null : id);
  };

  const handleToggleCheck = (nutrientId: HaraNutrientId, origIndex: number) => {
    const current = cardsDraft[nutrientId]?.checked ?? [];
    const next = current.includes(origIndex)
      ? current.filter((i) => i !== origIndex)
      : [...current, origIndex];
    onUpdateCardDraft(nutrientId, { checked: next });
    setSavedMsgByCard((prev) => ({ ...prev, [nutrientId]: '' }));
  };

  const handleCaptureLiveGps = (nutrientId: HaraNutrientId) => {
    setGpsNoticeByCard((prev) => ({ ...prev, [nutrientId]: '' }));
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      const lat = block.center_lat ?? -7.54;
      const lng = block.center_lng ?? 111.65;
      onUpdateCardDraft(nutrientId, {
        gps: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        gpsSource: 'block_center',
      });
      setGpsNoticeByCard((prev) => ({
        ...prev,
        [nutrientId]: 'GPS perangkat tidak tersedia; menggunakan titik pusat petak.',
      }));
      return;
    }

    setGpsLoadingId(nutrientId);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoadingId(null);
        const coords = `${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`;
        onUpdateCardDraft(nutrientId, {
          gps: coords,
          gpsSource: 'device',
        });
        setGpsNoticeByCard((prev) => ({
          ...prev,
          [nutrientId]: `GPS aktual lapangan terekam (akurasi ±${Math.round(pos.coords.accuracy)} m).`,
        }));
      },
      () => {
        setGpsLoadingId(null);
        const lat = block.center_lat ?? -7.54;
        const lng = block.center_lng ?? 111.65;
        onUpdateCardDraft(nutrientId, {
          gps: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
          gpsSource: 'block_center',
        });
        setGpsNoticeByCard((prev) => ({
          ...prev,
          [nutrientId]: 'Izin GPS ditolak/timeout; memakai koordinat titik pusat petak.',
        }));
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  };

  const handlePhotoSelect = async (
    nutrientId: HaraNutrientId,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoErrorByCard((prev) => ({ ...prev, [nutrientId]: '' }));
    try {
      const compressed = await compressFieldPhotoFile(file, 480, 0.72);
      const saveRes = saveFieldPhotoWithStatus(getDraftPhotoKey(nutrientId), compressed);
      if (!saveRes.ok) {
        setPhotoErrorByCard((prev) => ({
          ...prev,
          [nutrientId]: saveRes.error || 'Gagal menyimpan foto ke penyimpanan lokal browser.',
        }));
        return;
      }
      onUpdateCardDraft(nutrientId, { hasPhoto: true });
    } catch (err) {
      setPhotoErrorByCard((prev) => ({
        ...prev,
        [nutrientId]: err instanceof Error ? err.message : 'Gagal memproses foto lapangan.',
      }));
    }
  };

  const handleRemovePhoto = (nutrientId: HaraNutrientId) => {
    deleteFieldPhoto(getDraftPhotoKey(nutrientId));
    onUpdateCardDraft(nutrientId, { hasPhoto: false });
  };

  const handleSaveToFieldLog = (nutrientId: HaraNutrientId) => {
    const draft = cardsDraft[nutrientId];
    const checkedIndices = draft?.checked ?? [];
    const evalResult = evaluateHaraScreening(nutrientId, checkedIndices, mode);
    const base = mapHaraToReportBase(nutrientId);
    const today = new Date().toISOString().slice(0, 10);
    const recheckDate = addDaysToIsoDate(today, 14);
    const photoCoords = draft?.gps;
    const draftPhotoKey = getDraftPhotoKey(nutrientId);
    const hasLocalPhoto = Boolean(getFieldPhoto(draftPhotoKey));
    const customNotes = (draft?.notes ?? '').trim();

    const createdId = onSaveDiagnosticReport({
      block_id: block.id,
      date: today,
      zone: base.zone,
      symptom: base.symptom,
      spread_pattern: 'clustered',
      has_gps_photo: Boolean(photoCoords || hasLocalPhoto),
      photo_coords: photoCoords || undefined,
      gps_source: photoCoords ? draft?.gpsSource ?? 'block_center' : undefined,
      has_fertilizer_history_12m: hasFertHistory12m,
      differential_checks_verified: checkedIndices.map((idx) => `hara_${nutrientId}_${idx}`),
      evidence_score: evalResult.evidencePercent,
      gate_tier: evalResult.gateTier,
      recheck_date: recheckDate,
      source_module: 'hara',
      condition_code: nutrientId,
      condition_title: base.title,
      severity_level: base.severity,
      notes: customNotes || `${evalResult.status}: ${evalResult.item.action}`,
    });

    let photoNotice = '';
    if (createdId && hasLocalPhoto) {
      const migrateRes = migrateFieldPhotoWithStatus(draftPhotoKey, createdId);
      if (!migrateRes.ok) {
        setPhotoErrorByCard((prev) => ({
          ...prev,
          [nutrientId]: migrateRes.error || 'Foto lokal gagal ditautkan ke laporan Field Log.',
        }));
        photoNotice = ' Catatan: foto lokal gagal ditautkan karena keterbatasan penyimpanan browser.';
      }
    }
    onUpdateCardDraft(nutrientId, { hasPhoto: false });

    setSavedMsgByCard((prev) => ({
      ...prev,
      [nutrientId]: `Tersimpan ke Field Log (${evalResult.status}). Cek ulang dijadwalkan pada ${recheckDate} (14 hari).${photoNotice}`,
    }));
  };

  const visibleSamplingSteps = useMemo(
    () => EAR_LEAF_SAMPLING_PROTOCOL.filter((s) => mode === 'expert' || !s.expertOnly),
    [mode]
  );

  return (
    <div className="space-y-6">
      {/* Compact Header & Horizontal Inline Mode Switch */}
      <section className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl min-w-0">
          <div className="text-xs font-bold uppercase tracking-wider text-[#B45309] dark:text-[#FBBF24]">
            {isExpert
              ? 'Diagnosis Bertahap Inline · 7 Hara Utama Jagung'
              : 'Cek Daun Jagung · 7 Tanda Kurang Pupuk'}
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold text-[#141815] dark:text-[#F1F5F1] leading-snug">
            {isExpert
              ? 'Defisiensi Hara Jagung: Visual, Checklist & Dosis Koreksi'
              : 'Cek Jagung Kurang Pupuk & Takaran Pengobatannya'}
          </h2>
          <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A4B2A6] leading-relaxed">
            {isExpert ? (
              <>
                Buka kartu unsur hara yang sesuai untuk mengisi <strong>Diagnosis Bertahap</strong> sekaligus melihat <strong>Produk Koreksi, Takaran Praktis (sdm/sdt/tutup botol), &amp; Jadwal Aplikasi</strong> langsung di dalam kartu.
              </>
            ) : (
              <>
                Pilih gambar daun yang paling mirip dengan kebun Bapak/Ibu. Di dalamnya ada daftar tanda untuk dicentang, <strong>nama pupuk di kios, merek pengganti, dan takaran sendok / tutup botolnya</strong>.
              </>
            )}
          </p>
        </div>

        <div
          role="group"
          aria-label="Mode tampilan defisiensi hara"
          className="grid grid-cols-2 w-full sm:w-auto sm:inline-grid bg-[#F4F3EE] dark:bg-[#131914] border border-[#E5E2D9] dark:border-[#27332A] rounded-xl p-1 gap-1 shrink-0"
        >
          <button
            type="button"
            onClick={() => onChangeMode('simple')}
            aria-pressed={mode === 'simple'}
            className={`min-h-[44px] px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold rounded-lg whitespace-nowrap transition-colors ${
              mode === 'simple'
                ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white'
                : 'text-[#57534E] dark:text-[#A4B2A6] hover:bg-[#E5E2D9]/60 dark:hover:bg-[#243027]'
            }`}
          >
            Mode Sederhana
          </button>
          <button
            type="button"
            onClick={() => onChangeMode('expert')}
            aria-pressed={mode === 'expert'}
            className={`min-h-[44px] px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold rounded-lg whitespace-nowrap transition-colors ${
              mode === 'expert'
                ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white'
                : 'text-[#57534E] dark:text-[#A4B2A6] hover:bg-[#E5E2D9]/60 dark:hover:bg-[#243027]'
            }`}
          >
            Mode Pakar
          </button>
        </div>
      </section>

      {/* 7 Corn Nutrients Cards with Embedded Per-Card Gradual Diagnosis */}
      <section aria-label="Galeri Visual & Diagnosis 7 Unsur Hara Jagung" className="space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
          {nutrientEntries.map(([id, item]) => {
            const isExpanded = expandedNutrient === id;
            const draft = cardsDraft[id];
            const checkedIndices = draft?.checked ?? [];
            const evalResult = evaluateHaraScreening(id, checkedIndices, mode);
            const photoCoords = draft?.gps ?? '';
            const gpsSource = draft?.gpsSource;
            const hasGps = Boolean(photoCoords);
            const localPhoto = getFieldPhoto(getDraftPhotoKey(id));
            const notes = draft?.notes ?? '';
            const savedMsg = savedMsgByCard[id] ?? '';
            const photoError = photoErrorByCard[id] ?? '';
            const gpsNotice = gpsNoticeByCard[id] ?? '';
            const correctionOptions = HARA_CORRECTION_OPTIONS[id] ?? [];

            return (
              <article
                key={id}
                className={`bg-white dark:bg-[#161D17] rounded-2xl border-[1.5px] overflow-hidden flex flex-col transition-all ${
                  isExpanded
                    ? 'md:col-span-2 xl:col-span-3 border-[#1C5D24] dark:border-[#6EE07E] ring-2 ring-[#1C5D24]/15 dark:ring-[#6EE07E]/15'
                    : 'border-[#E5E2D9] dark:border-[#27332A] hover:border-[#B45309]/60 dark:hover:border-[#D97706]/60'
                }`}
              >
                {/* Card Header Summary + Visual */}
                <div className={`grid ${isExpanded ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1'}`}>
                  <div
                    className={`p-2.5 bg-[#F4F3EE] dark:bg-[#131914] border-b ${
                      isExpanded ? 'lg:col-span-4 lg:border-b-0 lg:border-r' : ''
                    } border-[#E5E2D9] dark:border-[#27332A]`}
                  >
                    <DiagnosticImage
                      src={item.img}
                      diagramId={item.diagramId}
                      alt={`Visual defisiensi ${item.name} pada jagung`}
                      className={`w-full ${isExpanded ? 'h-56 lg:h-full lg:min-h-[240px]' : 'h-52'} object-cover ${item.imgPositionClass ?? 'object-center'} rounded-xl`}
                    />
                  </div>

                  <div className={`p-4 space-y-2.5 flex flex-col justify-between min-w-0 ${isExpanded ? 'lg:col-span-8' : ''}`}>
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="text-xs font-bold text-[#1C5D24] dark:text-[#6EE07E] min-w-0 break-words">{item.position}</span>
                        <span className="font-mono text-xs font-extrabold px-2.5 py-0.5 rounded-md bg-[#F4F3EE] dark:bg-[#1C251E] border border-[#E5E2D9] dark:border-[#27332A] text-[#1C5D24] dark:text-[#6EE07E] shrink-0">
                          Hara {id}
                        </span>
                      </div>

                      <h3 className="text-base sm:text-lg font-extrabold text-[#141815] dark:text-[#F1F5F1] leading-snug">
                        {item.name}
                      </h3>

                      <p className="text-xs sm:text-sm text-[#141815]/90 dark:text-[#D5DFD6] leading-relaxed">
                        <strong>Tanda utama:</strong> {item.sign}
                      </p>
                      <p className="text-xs text-[#57534E] dark:text-[#A4B2A6] leading-relaxed">
                        <strong>Pembeda wajib:</strong> {item.diff}
                      </p>
                      <div className="pt-2 border-t border-[#E5E2D9] dark:border-[#27332A] text-xs font-semibold text-[#B45309] dark:text-[#FBBF24]">
                        {item.critical}
                      </div>
                    </div>

                    <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      {checkedIndices.length > 0 && (
                        <span
                          className={`text-xs font-bold px-2.5 py-1 rounded-md border self-start sm:self-auto ${
                            evalResult.treatmentUnlocked
                              ? 'bg-[#EEF5E9] dark:bg-[#142618] border-[#1C5D24]/40 dark:border-[#2C5B35] text-[#1C5D24] dark:text-[#6EE07E]'
                              : 'bg-[#FEF3C7] dark:bg-[#2B200B] border-[#D97706]/50 dark:border-[#785315] text-[#92400E] dark:text-[#FCD34D]'
                          }`}
                        >
                          {checkedIndices.length} ceklis · {evalResult.status}
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => toggleExpandCard(id)}
                        aria-expanded={isExpanded}
                        className={`w-full sm:w-auto sm:ml-auto justify-center min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors ${
                          isExpanded
                            ? 'bg-[#F4F3EE] dark:bg-[#1C251E] border border-[#E5E2D9] dark:border-[#27332A] text-[#141815] dark:text-[#F1F5F1] hover:bg-[#E5E2D9]/60 dark:hover:bg-[#243027]'
                            : 'bg-[#1C5D24] hover:bg-[#2E7D32] dark:bg-[#237A30] dark:hover:bg-[#2C933B] text-white'
                        }`}
                      >
                        <span>
                          {isExpanded
                            ? isExpert
                              ? 'Tutup Diagnosis Kartu'
                              : 'Tutup Kartu'
                            : isExpert
                              ? `Buka Diagnosis & Koreksi (${id})`
                              : `Periksa Tanda & Pupuk (${id})`}
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 shrink-0" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Inline Expandable Diagnosis Panel directly inside this card */}
                {isExpanded && (
                  <div className="border-t border-[#E5E2D9] dark:border-[#27332A] bg-[#FAFAF7] dark:bg-[#101611] p-4 sm:p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E5E2D9] dark:border-[#27332A]">
                      <div className="min-w-0">
                        <h4 className="text-sm sm:text-base font-extrabold text-[#141815] dark:text-[#F1F5F1]">
                          {isExpert
                            ? `Diagnosis Bertahap Sebelum Tindakan Hara — ${item.name}`
                            : `Periksa Tanda di Kebun — ${item.name}`}
                        </h4>
                        <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A4B2A6] mt-0.5">
                          {isExpert
                            ? `Centang gejala yang terlihat di petak ${block.block_name} & pastikan tidak ada Red Flag sebelum koreksi pupuk.`
                            : `Centang tanda yang cocok di kebun ${block.block_name}. Bila ada kotak merah, bereskan dulu sebabnya sebelum menambah pupuk.`}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-bold text-[#1C5D24] dark:text-[#6EE07E] bg-[#EEF5E9] dark:bg-[#142618] border border-[#1C5D24]/20 dark:border-[#2C5B35] px-2.5 py-1 rounded-md self-start shrink-0">
                        {isExpert ? 'Mode Pakar' : 'Mode Sederhana'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                      {/* Left: Nutrient Checkboxes */}
                      <div className="lg:col-span-6 space-y-2.5">
                        {item.checks.map((chk, origIndex) => {
                          if (!isExpert && chk.expert) return null;
                          const isChecked = checkedIndices.includes(origIndex);
                          return (
                            <label
                              key={`${id}-${origIndex}`}
                              className={`flex items-start gap-3 min-h-[46px] p-3 rounded-xl border-[1.5px] cursor-pointer transition-colors ${
                                isChecked
                                  ? chk.red
                                    ? 'bg-[#FDECEC] dark:bg-[#2E1517] border-[#9B2226] dark:border-[#7F292E]'
                                    : 'bg-[#EEF5E9] dark:bg-[#142618] border-[#1C5D24] dark:border-[#6EE07E]'
                                  : 'bg-white dark:bg-[#161D17] border-[#E5E2D9] dark:border-[#27332A] hover:border-[#B45309]/60 dark:hover:border-[#D97706]/60'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => handleToggleCheck(id, origIndex)}
                                className={`w-5 h-5 mt-0.5 shrink-0 ${
                                  chk.red ? 'accent-[#9B2226]' : 'accent-[#1C5D24]'
                                }`}
                              />
                              <span className="text-xs sm:text-sm text-[#141815] dark:text-[#F1F5F1] leading-snug min-w-0 flex-1 break-words">
                                <span className="font-semibold block">{chk.t}</span>
                                {chk.red ? (
                                  <span className="text-xs font-bold text-[#9B2226] dark:text-[#FCA5A5] block mt-1">
                                    {isExpert
                                      ? 'Faktor pembeda / Red Flag: tahan pupuk tambahan sebelum penyebab lain disingkirkan.'
                                      : 'Peringatan: kalau ini terjadi, tahan dulu tambah pupuk dan cek penyebab lainnya.'}
                                  </span>
                                ) : (
                                  <span className="text-[11px] text-[#57534E] dark:text-[#A4B2A6] block mt-1 tabular-nums">
                                    {isExpert
                                      ? `Bobot bukti: ${chk.w}${chk.confirm ? ' · Konfirmasi BWD/PUTK/riwayat' : ''}`
                                      : chk.confirm
                                        ? 'Kepastian riwayat pupuk'
                                        : 'Tanda di daun / kebun'}
                                  </span>
                                )}
                              </span>
                            </label>
                          );
                        })}
                      </div>

                      {/* Right: Live Result Gate & Field Log Action */}
                      <div className="lg:col-span-6 space-y-3.5">
                        <div
                          role="status"
                          aria-live="polite"
                          className={`p-3.5 rounded-xl border-[1.5px] space-y-1.5 ${
                            evalResult.tier === 'high'
                              ? 'bg-[#EEF5E9] dark:bg-[#142618] border-[#1C5D24] dark:border-[#2C5B35] text-[#1C5D24] dark:text-[#6EE07E]'
                              : evalResult.tier === 'mid'
                                ? 'bg-[#FEF3C7] dark:bg-[#2B200B] border-[#D97706] dark:border-[#785315] text-[#92400E] dark:text-[#FCD34D]'
                                : 'bg-[#FDECEC] dark:bg-[#2E1517] border-[#9B2226] dark:border-[#7F292E] text-[#9B2226] dark:text-[#FCA5A5]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              {evalResult.treatmentUnlocked ? (
                                <Unlock className="w-5 h-5 shrink-0" aria-hidden="true" />
                              ) : evalResult.tier === 'mid' ? (
                                <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
                              ) : (
                                <Lock className="w-5 h-5 shrink-0" aria-hidden="true" />
                              )}
                              <div className="min-w-0">
                                <div className="text-sm font-extrabold break-words">{evalResult.status}</div>
                                <div className="text-xs font-semibold break-words">{item.name}</div>
                              </div>
                            </div>

                            {mode === 'expert' && (
                              <div className="text-right tabular-nums shrink-0">
                                <div className="text-[10px] font-bold uppercase">Indeks Bukti</div>
                                <div className="font-mono text-lg font-extrabold">
                                  {evalResult.score} / {evalResult.threshold}
                                </div>
                              </div>
                            )}
                          </div>
                          <p className="text-xs sm:text-sm font-medium">{evalResult.message}</p>
                        </div>

                        <div className="p-3.5 rounded-xl bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A] space-y-2.5 text-xs sm:text-sm">
                          <div>
                            <strong className="text-[#141815] dark:text-[#F1F5F1]">
                              {isExpert ? 'Tindakan agronomi aman:' : 'Cara penanganan aman:'}
                            </strong>{' '}
                            <span className="text-[#57534E] dark:text-[#A4B2A6]">{item.action}</span>
                          </div>
                          {isExpert && (
                            <>
                              <div>
                                <strong className="text-[#141815] dark:text-[#F1F5F1]">Sampling &amp; BWD/PUTK:</strong>{' '}
                                <span className="text-[#57534E] dark:text-[#A4B2A6]">{item.sampling}</span>
                              </div>
                              <div className="p-2.5 rounded-lg bg-[#F4F3EE] dark:bg-[#131914] border border-[#E5E2D9] dark:border-[#27332A] text-xs text-[#141815] dark:text-[#D5DFD6] space-y-1">
                                <div>
                                  <strong className="text-[#141815] dark:text-[#F1F5F1]">Mobilitas:</strong> {item.mobility}
                                </div>
                                <div>
                                  <strong className="text-[#141815] dark:text-[#F1F5F1]">Catatan pakar:</strong> {item.expertExtra}
                                </div>
                              </div>
                            </>
                          )}
                        </div>

                        <div className="p-3.5 rounded-xl bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A] space-y-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleCaptureLiveGps(id)}
                              disabled={gpsLoadingId === id}
                              className={`min-h-[42px] px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 max-w-full text-left transition-colors ${
                                hasGps
                                  ? 'bg-[#1C5D24] dark:bg-[#237A30] border-[#1C5D24] dark:border-[#237A30] text-white'
                                  : 'bg-[#FAFAF7] dark:bg-[#1C251E] border-[#E5E2D9] dark:border-[#344438] text-[#141815] dark:text-[#F1F5F1] hover:bg-[#F4F3EE] dark:hover:bg-[#243027]'
                              }`}
                            >
                              <MapPin className="w-4 h-4 shrink-0" />
                              <span className="break-words min-w-0">
                                {gpsLoadingId === id
                                  ? 'Mencari GPS...'
                                  : hasGps
                                    ? `GPS (${gpsSource === 'device' ? 'Lapangan' : 'Petak'}): ${photoCoords}`
                                    : 'Ambil GPS Lapangan'}
                              </span>
                            </button>

                            <label className="min-h-[42px] px-3 py-1.5 rounded-xl border border-[#E5E2D9] dark:border-[#344438] bg-[#FAFAF7] dark:bg-[#1C251E] hover:bg-[#F4F3EE] dark:hover:bg-[#243027] text-xs font-bold text-[#141815] dark:text-[#F1F5F1] flex items-center gap-1.5 cursor-pointer transition-colors">
                              <Camera className="w-4 h-4 shrink-0" />
                              <span>{localPhoto ? 'Ganti Foto Daun' : 'Foto Bukti Daun'}</span>
                              <input
                                type="file"
                                accept="image/*"
                                capture="environment"
                                onChange={(e) => {
                                  void handlePhotoSelect(id, e);
                                }}
                                className="sr-only"
                              />
                            </label>

                            <button
                              type="button"
                              onClick={onCrossCheckOpt}
                              className="min-h-[42px] px-3 py-1.5 rounded-xl border border-[#E5E2D9] dark:border-[#344438] bg-[#FAFAF7] dark:bg-[#1C251E] hover:bg-[#F4F3EE] dark:hover:bg-[#243027] text-xs font-bold text-[#141815] dark:text-[#F1F5F1] flex items-center gap-1.5 transition-colors"
                            >
                              <span>{isExpert ? 'Cek Silang OPT' : 'Cek Hama & Penyakit'}</span>
                              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                            </button>
                          </div>

                          {gpsNotice && (
                            <p className="text-[11px] font-medium text-[#57534E] dark:text-[#A4B2A6]">{gpsNotice}</p>
                          )}

                          {photoError && (
                            <p className="text-xs font-semibold text-[#9B2226] dark:text-[#FCA5A5]">{photoError}</p>
                          )}

                          {isValidFieldPhotoUrl(localPhoto) && (
                            <div className="flex items-center gap-3 p-2 rounded-xl bg-[#FAFAF7] dark:bg-[#131914] border border-[#E5E2D9] dark:border-[#27332A]">
                              <img
                                src={localPhoto}
                                alt={`Foto bukti lapangan hara ${id}`}
                                className="w-16 h-16 object-cover rounded-lg border border-[#D6D2C5] dark:border-[#344438] shrink-0"
                              />
                              <div className="min-w-0 flex-1 text-[11px] text-[#57534E] dark:text-[#A4B2A6]">
                                Foto bukti tersimpan aman di HP ini.
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRemovePhoto(id)}
                                aria-label={`Hapus foto bukti hara ${id}`}
                                className="min-h-[34px] min-w-[34px] rounded-lg border border-[#E5E2D9] dark:border-[#27332A] hover:bg-[#FDECEC] dark:hover:bg-[#2E1517] text-[#9B2226] dark:text-[#FCA5A5] flex items-center justify-center shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          )}

                          <input
                            type="text"
                            value={notes}
                            onChange={(e) => onUpdateCardDraft(id, { notes: e.target.value })}
                            placeholder={
                              isExpert
                                ? `Catatan lapangan ${item.name} (mis. BWD skor 3,1 di baris tengah)`
                                : `Catatan singkat kebun (contoh: daun bawah kuning di sisi timur)`
                            }
                            className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-[#E5E2D9] dark:border-[#344438] bg-[#FAFAF7] dark:bg-[#1C251E] text-[#141815] dark:text-[#F1F5F1] text-xs sm:text-sm"
                          />

                          <button
                            type="button"
                            onClick={() => handleSaveToFieldLog(id)}
                            disabled={checkedIndices.length === 0}
                            className="w-full min-h-[46px] px-4 py-2 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] dark:bg-[#237A30] dark:hover:bg-[#2C933B] disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors"
                          >
                            <CalendarClock className="w-4 h-4 shrink-0" />
                            <span>
                              {isExpert
                                ? `Simpan Skrining ${id} ke Field Log Petak`
                                : `Simpan Catatan ${item.name}`}
                            </span>
                          </button>

                          {savedMsg && (
                            <div className="p-2.5 rounded-xl bg-[#EEF5E9] dark:bg-[#142618] border border-[#1C5D24]/40 dark:border-[#2C5B35] text-xs font-bold text-[#1C5D24] dark:text-[#6EE07E] flex items-center gap-2">
                              <CheckCircle2 className="w-4 h-4 shrink-0" />
                              <span>{savedMsg}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Structured Fertilizer & Foliar Correction Products with Practical Measures */}
                    {correctionOptions.length > 0 && (
                      <div className="p-3.5 sm:p-4 rounded-xl bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A]">
                        <ChemicalOptionList
                          title={
                            isExpert
                              ? `Produk Koreksi, Dosis, Takaran Praktis & Jadwal — ${item.name}`
                              : `Pilihan Pupuk, Merek Pengganti & Takaran — ${item.name}`
                          }
                          subtitle={
                            isExpert
                              ? 'Prioritaskan pupuk akar (tugal/sebar) untuk hara makro; gunakan semprot daun hanya sebagai koreksi cepat hara mikro atau dukungan transisi fase.'
                              : 'Utamakan pupuk tabur/tugal di tanah untuk pupuk utama. Semprot daun dipakai sebagai penolong cepat atau untuk pupuk mikro.'
                          }
                          options={correctionOptions}
                          gateLocked={!evalResult.treatmentUnlocked}
                          mode={mode}
                          onApplySprayPreset={onApplySprayPreset}
                        />
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Compact Collapsible Tabbed Guide: Pupuk Semprot Daun ("Nutrisi") */}
      <section className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] overflow-hidden">
        <div className="p-4 sm:p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <Droplets
                className="w-5 h-5 text-[#1C5D24] dark:text-[#6EE07E] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#B45309] dark:text-[#FBBF24]">
                  {isExpert
                    ? 'Panduan Agronomi · Pupuk Daun & Biostimulan'
                    : 'Info Penting · Pupuk Semprot Daun ("Nutrisi")'}
                </div>
                <h3 className="text-base sm:text-lg font-extrabold text-[#141815] dark:text-[#F1F5F1] leading-snug mt-0.5">
                  {isExpert
                    ? 'Nutrisi Semprot (Pupuk Daun / Foliar) pada Jagung'
                    : 'Perlukah Semprot Pupuk Daun ("Nutrisi") pada Jagung?'}
                </h3>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setFoliarExpanded((v) => !v)}
              aria-expanded={foliarExpanded}
              className="w-full sm:w-auto min-h-[42px] px-3.5 py-2 rounded-xl border border-[#1C5D24]/35 dark:border-[#2C5B35] bg-[#EEF4EA] dark:bg-[#142618] hover:bg-[#E1ECE0] dark:hover:bg-[#1B3321] text-xs sm:text-sm font-bold text-[#1C5D24] dark:text-[#6EE07E] inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors"
            >
              <span>{foliarExpanded ? 'Tutup Panduan' : 'Lihat Panduan Lengkap'}</span>
              {foliarExpanded ? (
                <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
            </button>
          </div>

          {/* Always-visible 1-sentence bottom line */}
          <div className="p-3 rounded-xl bg-[#EEF4EA] dark:bg-[#142618] border border-[#1C5D24]/25 dark:border-[#2C5B35] text-xs sm:text-sm text-[#141815] dark:text-[#D5DFD6] leading-relaxed">
            <strong className="text-[#1C5D24] dark:text-[#6EE07E]">Intinya: </strong>
            {FOLIAR_NUTRITION_GUIDE.summaryVerdict}
          </div>
        </div>

        {/* Collapsible 3-Tab Drawer — zero long vertical stacking */}
        {foliarExpanded && (
          <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-1 border-t border-[#E5E2D9] dark:border-[#27332A] bg-[#FAFAF7] dark:bg-[#101611] space-y-3.5">
            <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A4B2A6] leading-relaxed pt-2">
              {FOLIAR_NUTRITION_GUIDE.coreFunction}
            </p>

            <div
              role="tablist"
              aria-label="Bagian panduan pupuk semprot daun"
              className="grid grid-cols-3 bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A] rounded-xl p-1 gap-1"
            >
              {(
                [
                  { id: 'kapan', label: 'Kapan Perlu' },
                  { id: 'produk', label: 'Contoh Produk' },
                  { id: 'aturan', label: 'Cara Semprot' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={foliarTab === tab.id}
                  onClick={() => setFoliarTab(tab.id)}
                  className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap transition-colors ${
                    foliarTab === tab.id
                      ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white'
                      : 'text-[#57534E] dark:text-[#A4B2A6] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {foliarTab === 'kapan' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-white dark:bg-[#161D17] border border-[#1C5D24]/30 dark:border-[#2C5B35] space-y-2">
                  <div className="flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-[#1C5D24] dark:text-[#6EE07E]">
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Kapan Bermanfaat Dipakai</span>
                  </div>
                  <ul className="list-disc pl-4 space-y-1.5 text-xs sm:text-sm text-[#57534E] dark:text-[#A4B2A6] leading-relaxed">
                    {FOLIAR_NUTRITION_GUIDE.whenRecommended.map((point, i) => (
                      <li key={i}>{point}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-3.5 rounded-xl bg-white dark:bg-[#161D17] border border-[#9B2226]/30 dark:border-[#7F292E] space-y-2">
                  <div className="flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-[#9B2226] dark:text-[#FCA5A5]">
                    <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Kapan Tidak Perlu (Boros Biaya)</span>
                  </div>
                  <ul className="list-disc pl-4 space-y-1.5 text-xs sm:text-sm text-[#57534E] dark:text-[#A4B2A6] leading-relaxed">
                    {FOLIAR_NUTRITION_GUIDE.whenNotNeeded.map((point, i) => (
                      <li key={i}>{point}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {foliarTab === 'produk' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                {FOLIAR_NUTRITION_GUIDE.categories.map((cat) => (
                  <div
                    key={cat.category}
                    className="p-3.5 rounded-xl bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A] space-y-2 text-xs sm:text-sm min-w-0"
                  >
                    <div className="font-extrabold text-[#141815] dark:text-[#F1F5F1] leading-snug">
                      {cat.category}
                    </div>
                    <div className="text-xs font-semibold text-[#1C5D24] dark:text-[#6EE07E] break-words leading-snug">
                      Merek di kios: {cat.examples}
                    </div>
                    <p className="text-xs text-[#57534E] dark:text-[#A4B2A6] leading-relaxed">
                      {cat.role}
                    </p>
                    <div className="pt-2 border-t border-[#E5E2D9] dark:border-[#27332A] space-y-1 text-xs">
                      <div className="text-[#141815] dark:text-[#F1F5F1] break-words">
                        <strong>Takaran:</strong> {cat.doseAndPractical}
                      </div>
                      <div className="text-[#57534E] dark:text-[#A4B2A6] break-words">
                        <strong className="text-[#141815] dark:text-[#F1F5F1]">Waktu terbaik:</strong>{' '}
                        {cat.bestTiming}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {foliarTab === 'aturan' && (
              <div className="p-3.5 rounded-xl bg-[#FEF3C7]/70 dark:bg-[#2B200B] border border-[#D97706]/40 dark:border-[#785315] space-y-2 text-xs sm:text-sm text-[#78350F] dark:text-[#FCD34D]">
                <div className="font-extrabold">Aturan Praktis Menyemprot Pupuk Daun:</div>
                <ul className="list-disc pl-4 space-y-1.5 leading-relaxed">
                  {FOLIAR_NUTRITION_GUIDE.applicationRules.map((rule, idx) => (
                    <li key={idx}>{rule}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Expert-Only: Ear Leaf Sampling & BWD/PUTK Protocol + Technical References */}
      {isExpert && (
        <>
          <section className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] p-4 sm:p-5 space-y-4">
            <div className="flex items-center gap-2 text-[#141815] dark:text-[#F1F5F1]">
              <FlaskConical className="w-5 h-5 text-[#1C5D24] dark:text-[#6EE07E] shrink-0" aria-hidden="true" />
              <h3 className="text-base sm:text-lg font-extrabold">
                Protokol Uji Daun Tongkol (Ear Leaf R1), BWD &amp; PUTK
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {visibleSamplingSteps.map((st) => (
                <div key={st.title} className="p-4 rounded-xl bg-[#F4F3EE] dark:bg-[#131914] border border-[#E5E2D9] dark:border-[#27332A] space-y-1.5">
                  <h4 className="text-sm font-extrabold text-[#1C5D24] dark:text-[#6EE07E]">{st.title}</h4>
                  <p className="text-xs text-[#57534E] dark:text-[#A4B2A6] leading-relaxed">{st.detail}</p>
                </div>
              ))}
            </div>

            <div className="p-3.5 rounded-xl bg-[#FDECEC] dark:bg-[#2E1517] border border-[#9B2226]/30 dark:border-[#7F292E] text-xs sm:text-sm text-[#9B2226] dark:text-[#FCA5A5] flex items-start gap-2.5">
              <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <strong>Peringatan Hara Mikro (Zn &amp; Boron):</strong> Margin aman Boron sangat sempit. Jangan mengaplikasikan Borat berlebihan atau mencampur kering ZnSO₄ dengan Urea/Dolomit.
              </div>
            </div>
          </section>

          <section className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-2 text-[#141815] dark:text-[#F1F5F1]">
              <BookOpen className="w-5 h-5 text-[#1C5D24] dark:text-[#6EE07E]" aria-hidden="true" />
              <h3 className="text-base font-extrabold">Referensi Teknis Agronomi Jagung</h3>
            </div>
            <ol className="list-decimal list-inside space-y-1.5 text-xs sm:text-sm text-[#57534E] dark:text-[#A4B2A6]">
              {DOKTER_JAGUNG_REFERENCES.map((ref, idx) => (
                <li key={idx}>
                  <strong className="text-[#141815] dark:text-[#F1F5F1]">{ref.source}</strong> ({ref.year}) — {ref.topic}
                </li>
              ))}
            </ol>
          </section>
        </>
      )}
    </div>
  );
};
