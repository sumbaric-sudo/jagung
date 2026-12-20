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
  Maximize2,
  ShieldAlert,
  Trash2,
  Unlock,
  X,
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
  aiScreeningSlot?: React.ReactNode;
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
  aiScreeningSlot,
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
  const [samplingOpen, setSamplingOpen] = useState(false);
  const [refsOpen, setRefsOpen] = useState(false);
  const [zoomHaraId, setZoomHaraId] = useState<HaraNutrientId | null>(null);

  const isExpert = mode === 'expert';
  const getDraftPhotoKey = (nutrientId: HaraNutrientId) => `draft-${block.id}-hara-${nutrientId}`;

  const activeId: HaraNutrientId =
    expandedNutrient && HARA_DIAGNOSIS_DATA[expandedNutrient] ? expandedNutrient : 'N';
  const item = HARA_DIAGNOSIS_DATA[activeId];
  const draft = cardsDraft[activeId];
  const checkedIndices = draft?.checked ?? [];
  const evalResult = evaluateHaraScreening(activeId, checkedIndices, mode);
  const photoCoords = draft?.gps ?? '';
  const gpsSource = draft?.gpsSource;
  const hasGps = Boolean(photoCoords);
  const localPhoto = getFieldPhoto(getDraftPhotoKey(activeId));
  const notes = draft?.notes ?? '';
  const savedMsg = savedMsgByCard[activeId] ?? '';
  const photoError = photoErrorByCard[activeId] ?? '';
  const gpsNotice = gpsNoticeByCard[activeId] ?? '';
  const correctionOptions = HARA_CORRECTION_OPTIONS[activeId] ?? [];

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
    const currDraft = cardsDraft[nutrientId];
    const checked = currDraft?.checked ?? [];
    const evalRes = evaluateHaraScreening(nutrientId, checked, mode);
    const base = mapHaraToReportBase(nutrientId);
    const today = new Date().toISOString().slice(0, 10);
    const recheckDate = addDaysToIsoDate(today, 14);
    const coords = currDraft?.gps;
    const draftPhotoKey = getDraftPhotoKey(nutrientId);
    const hasLocalPhoto = Boolean(getFieldPhoto(draftPhotoKey));
    const customNotes = (currDraft?.notes ?? '').trim();

    const createdId = onSaveDiagnosticReport({
      block_id: block.id,
      date: today,
      zone: base.zone,
      symptom: base.symptom,
      spread_pattern: 'clustered',
      has_gps_photo: Boolean(coords || hasLocalPhoto),
      photo_coords: coords || undefined,
      gps_source: coords ? currDraft?.gpsSource ?? 'block_center' : undefined,
      has_fertilizer_history_12m: hasFertHistory12m,
      differential_checks_verified: checked.map((idx) => `hara_${nutrientId}_${idx}`),
      evidence_score: evalRes.evidencePercent,
      gate_tier: evalRes.gateTier,
      recheck_date: recheckDate,
      source_module: 'hara',
      condition_code: nutrientId,
      condition_title: base.title,
      severity_level: base.severity,
      notes: customNotes || `${evalRes.status}: ${evalRes.item.action}`,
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
      [nutrientId]: `Tersimpan ke Field Log (${evalRes.status}). Cek ulang dijadwalkan pada ${recheckDate} (14 hari).${photoNotice}`,
    }));
  };

  const visibleSamplingSteps = useMemo(
    () => EAR_LEAF_SAMPLING_PROTOCOL.filter((s) => mode === 'expert' || !s.expertOnly),
    [mode]
  );

  const zoomedItem = zoomHaraId ? HARA_DIAGNOSIS_DATA[zoomHaraId] : null;

  return (
    <div className="space-y-4">
      {/* Compact Top Bar: Mode Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A] rounded-2xl px-4 py-3">
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#B45309] dark:text-[#FBBF24]">
            {isExpert
              ? 'Diagnosis Hara · 7 Unsur Utama Jagung'
              : 'Cek Daun Jagung · 7 Tanda Kurang Pupuk'}
          </div>
          <p className="text-xs text-[#57534E] dark:text-[#A4B2A6] mt-0.5">
            {isExpert
              ? 'Pilih unsur di kiri untuk checklist bertahap, pembeda wajib & dosis koreksi.'
              : 'Pilih gambar daun yang paling mirip untuk cek tanda dan nama pupuk di kios.'}
          </p>
        </div>

        <div
          role="group"
          aria-label="Mode tampilan defisiensi hara"
          className="inline-grid grid-cols-2 bg-[#F4F3EE] dark:bg-[#131914] border border-[#E5E2D9] dark:border-[#27332A] rounded-xl p-0.5 gap-0.5 shrink-0 self-start sm:self-auto"
        >
          <button
            type="button"
            onClick={() => onChangeMode('simple')}
            aria-pressed={mode === 'simple'}
            className={`min-h-[36px] px-3 text-xs font-bold rounded-lg whitespace-nowrap transition-colors ${
              mode === 'simple'
                ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white'
                : 'text-[#57534E] dark:text-[#A4B2A6] hover:bg-[#E5E2D9]/60 dark:hover:bg-[#243027]'
            }`}
          >
            Sederhana
          </button>
          <button
            type="button"
            onClick={() => onChangeMode('expert')}
            aria-pressed={mode === 'expert'}
            className={`min-h-[36px] px-3 text-xs font-bold rounded-lg whitespace-nowrap transition-colors ${
              mode === 'expert'
                ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white'
                : 'text-[#57534E] dark:text-[#A4B2A6] hover:bg-[#E5E2D9]/60 dark:hover:bg-[#243027]'
            }`}
          >
            Pakar
          </button>
        </div>
      </div>

      {/* Master-Detail Split Grid (Pakar Kopi Layout) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Column: 7-Nutrient Selector + AI Photo Screening + Compact R1 Protocol */}
        <div className="lg:col-span-4 space-y-4">
          <section
            aria-label="Kartu Gejala Defisiensi Hara"
            className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] overflow-hidden"
          >
            <div className="p-3.5 border-b border-[#E5E2D9] dark:border-[#27332A]">
              <h2 className="text-sm font-extrabold text-[#141815] dark:text-[#F1F5F1]">
                {isExpert
                  ? `Kartu Gejala Defisiensi Hara (${nutrientEntries.length})`
                  : `Pilih Gejala Kurang Pupuk (${nutrientEntries.length})`}
              </h2>
            </div>

            <div className="p-2 space-y-1">
              {nutrientEntries.map(([id, entry]) => {
                const selected = id === activeId;
                const count = cardsDraft[id]?.checked?.length ?? 0;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChangeExpanded(id)}
                    aria-pressed={selected}
                    className={`w-full text-left p-2 rounded-xl border flex items-center gap-2.5 transition-colors ${
                      selected
                        ? 'bg-[#EEF5E9] dark:bg-[#142618] border-[#1C5D24] dark:border-[#6EE07E]'
                        : 'bg-transparent border-transparent hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E]'
                    }`}
                  >
                    <DiagnosticImage
                      src={entry.img}
                      diagramId={entry.diagramId}
                      alt=""
                      className={`w-11 h-11 rounded-lg object-cover shrink-0 border border-[#E5E2D9] dark:border-[#27332A] ${entry.imgPositionClass ?? 'object-center'}`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-extrabold text-[#141815] dark:text-[#F1F5F1] truncate">
                        {entry.name}
                      </div>
                      <div className="text-[11px] text-[#57534E] dark:text-[#A4B2A6] truncate">
                        Hara {id} · {entry.position}
                      </div>
                    </div>
                    {count > 0 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#1C5D24] dark:bg-[#237A30] text-white tabular-nums shrink-0">
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {aiScreeningSlot}

          {isExpert && (
            <section className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] overflow-hidden">
              <button
                type="button"
                onClick={() => setSamplingOpen((v) => !v)}
                aria-expanded={samplingOpen}
                className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-[#FAFAF7] dark:hover:bg-[#1C251E] transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <FlaskConical className="w-4 h-4 text-[#1C5D24] dark:text-[#6EE07E] shrink-0" aria-hidden="true" />
                  <span className="text-xs font-extrabold text-[#141815] dark:text-[#F1F5F1] truncate">
                    Protokol Uji Daun Tongkol (R1)
                  </span>
                </div>
                {samplingOpen ? (
                  <ChevronUp className="w-4 h-4 text-[#1C5D24] dark:text-[#6EE07E] shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#1C5D24] dark:text-[#6EE07E] shrink-0" />
                )}
              </button>
              {samplingOpen && (
                <div className="px-4 pb-4 pt-2 border-t border-[#E5E2D9] dark:border-[#27332A] space-y-2">
                  {visibleSamplingSteps.map((st) => (
                    <div key={st.title} className="text-xs space-y-0.5">
                      <div className="font-bold text-[#1C5D24] dark:text-[#6EE07E]">{st.title}</div>
                      <p className="text-[#57534E] dark:text-[#A4B2A6] leading-relaxed">{st.detail}</p>
                    </div>
                  ))}
                  <div className="p-2.5 rounded-lg bg-[#FDECEC] dark:bg-[#2E1517] border border-[#9B2226]/25 text-[11px] text-[#9B2226] dark:text-[#FCA5A5] flex items-start gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Margin aman Boron sangat sempit; jangan campur kering ZnSO₄ dengan Urea/Dolomit.</span>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>

        {/* Right Column: Single Active Nutrient Detail Card */}
        <article className="lg:col-span-8 bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] p-4 sm:p-5 space-y-4">
          {/* Header Split */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[#E5E2D9] dark:border-[#27332A]">
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-mono font-extrabold px-2 py-0.5 rounded-md bg-[#F4F3EE] dark:bg-[#1C251E] border border-[#E5E2D9] dark:border-[#27332A] text-[#1C5D24] dark:text-[#6EE07E]">
                  Hara {activeId}
                </span>
                <span className="font-semibold text-[#1C5D24] dark:text-[#6EE07E]">
                  {item.position}
                </span>
              </div>

              <h3 className="text-lg sm:text-xl font-extrabold text-[#141815] dark:text-[#F1F5F1] leading-snug">
                {item.name}
              </h3>

              <p className="text-xs sm:text-sm text-[#141815]/90 dark:text-[#D5DFD6] leading-relaxed">
                <strong>Tanda utama:</strong> {item.sign}
              </p>

              <p className="text-xs text-[#57534E] dark:text-[#A4B2A6] leading-relaxed">
                <strong>Pembeda wajib:</strong> {item.diff}
              </p>

              <p className="text-xs font-semibold text-[#B45309] dark:text-[#FBBF24]">
                {item.critical}
              </p>
            </div>

            <div className="w-full sm:w-44 md:w-52 shrink-0">
              <button
                type="button"
                onClick={() => setZoomHaraId(activeId)}
                className="group relative block w-full overflow-hidden rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-[#F4F3EE] dark:bg-[#131914] text-left"
                aria-label={`Perbesar foto ${item.name}`}
              >
                <DiagnosticImage
                  src={item.img}
                  diagramId={item.diagramId}
                  alt={`Visual defisiensi ${item.name} pada jagung`}
                  className={`w-full aspect-[4/3] object-cover ${item.imgPositionClass ?? 'object-center'} transition-transform group-hover:scale-[1.03]`}
                />
                <span className="absolute bottom-2 right-2 px-2 py-1 rounded-lg bg-black/65 text-white text-[11px] font-bold inline-flex items-center gap-1">
                  <Maximize2 className="w-3 h-3" aria-hidden="true" />
                  <span>Perbesar</span>
                </span>
              </button>
            </div>
          </div>

          {/* Box 1: Diagnosis Bertahap */}
          <div className="rounded-xl bg-[#FAFAF7] dark:bg-[#101611] border border-[#E5E2D9] dark:border-[#27332A] p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-extrabold text-[#141815] dark:text-[#F1F5F1]">
                {isExpert ? '1. Diagnosis Bertahap & Cek Red Flag' : '1. Periksa Tanda di Kebun'}
              </h4>
              <span className="text-[11px] font-semibold text-[#57534E] dark:text-[#A4B2A6]">
                {isExpert
                  ? `Indeks: ${evalResult.score}/${evalResult.threshold}`
                  : `Tercentang: ${checkedIndices.length} tanda`}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {item.checks.map((chk, origIndex) => {
                if (!isExpert && chk.expert) return null;
                const isChecked = checkedIndices.includes(origIndex);
                return (
                  <label
                    key={`${activeId}-${origIndex}`}
                    className={`flex items-start gap-2.5 min-h-[42px] px-3 py-2 rounded-xl border cursor-pointer transition-colors ${
                      isChecked
                        ? chk.red
                          ? 'bg-[#FDECEC] dark:bg-[#2E1517] border-[#9B2226] dark:border-[#7F292E]'
                          : 'bg-[#EEF5E9] dark:bg-[#142618] border-[#1C5D24] dark:border-[#6EE07E]'
                        : 'bg-white dark:bg-[#161D17] border-[#E5E2D9] dark:border-[#27332A] hover:border-[#B45309]/50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => handleToggleCheck(activeId, origIndex)}
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        chk.red ? 'accent-[#9B2226]' : 'accent-[#1C5D24]'
                      }`}
                    />
                    <span className="text-xs sm:text-sm text-[#141815] dark:text-[#F1F5F1] leading-snug min-w-0 flex-1 break-words">
                      <span className="font-semibold">{chk.t}</span>
                      {chk.red && (
                        <span className="ml-1.5 text-[10px] font-bold text-[#9B2226] dark:text-[#FCA5A5]">
                          (Red Flag)
                        </span>
                      )}
                    </span>
                    {isExpert && !chk.red && (
                      <span className="text-[11px] font-mono font-bold text-[#57534E] dark:text-[#A4B2A6] shrink-0 tabular-nums">
                        +{chk.w}
                      </span>
                    )}
                  </label>
                );
              })}
            </div>

            <div
              role="status"
              aria-live="polite"
              className={`p-3 rounded-xl border flex items-start gap-2.5 text-xs ${
                evalResult.tier === 'high'
                  ? 'bg-[#EEF5E9] dark:bg-[#142618] border-[#1C5D24] dark:border-[#2C5B35] text-[#1C5D24] dark:text-[#6EE07E]'
                  : evalResult.tier === 'mid'
                    ? 'bg-[#FEF3C7] dark:bg-[#2B200B] border-[#D97706] dark:border-[#785315] text-[#92400E] dark:text-[#FCD34D]'
                    : 'bg-[#FDECEC] dark:bg-[#2E1517] border-[#9B2226] dark:border-[#7F292E] text-[#9B2226] dark:text-[#FCA5A5]'
              }`}
            >
              {evalResult.treatmentUnlocked ? (
                <Unlock className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              ) : evalResult.tier === 'mid' ? (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <Lock className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="font-extrabold">{evalResult.status}</div>
                <div className="leading-relaxed">{evalResult.message}</div>
              </div>
            </div>
          </div>

          {/* Box 2: Tindakan Koreksi & Field Log */}
          <div className="rounded-xl bg-[#FAFAF7] dark:bg-[#101611] border border-[#E5E2D9] dark:border-[#27332A] p-3.5 sm:p-4 space-y-3">
            <h4 className="text-sm font-extrabold text-[#141815] dark:text-[#F1F5F1]">
              {isExpert ? '2. Tindakan Koreksi Hara & Catatan Lapangan' : '2. Cara Penanganan & Simpan Catatan'}
            </h4>

            <div className="p-3 rounded-xl bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A] text-xs space-y-1.5">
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
                  <div className="text-[#57534E] dark:text-[#A4B2A6]">
                    <strong className="text-[#141815] dark:text-[#F1F5F1]">Mobilitas:</strong> {item.mobility} ·{' '}
                    <strong className="text-[#141815] dark:text-[#F1F5F1]">Catatan:</strong> {item.expertExtra}
                  </div>
                </>
              )}
            </div>

            {correctionOptions.length > 0 && (
              <ChemicalOptionList
                key={`hara-chem-${activeId}-${mode}`}
                title={
                  isExpert
                    ? `Produk Koreksi, Dosis & Jadwal — ${item.name}`
                    : `Pilihan Pupuk, Merek Pengganti & Takaran — ${item.name}`
                }
                subtitle={
                  isExpert
                    ? 'Utamakan pupuk akar (tugal/sebar) untuk makro; semprot daun untuk koreksi cepat mikro.'
                    : 'Utamakan pupuk tabur/tugal di tanah untuk pupuk utama.'
                }
                options={correctionOptions}
                gateLocked={!evalResult.treatmentUnlocked}
                mode={mode}
                collapsible
                defaultOpen={false}
                onApplySprayPreset={onApplySprayPreset}
              />
            )}

            <div className="pt-1 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCaptureLiveGps(activeId)}
                  disabled={gpsLoadingId === activeId}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 max-w-full transition-colors ${
                    hasGps
                      ? 'bg-[#1C5D24] dark:bg-[#237A30] border-[#1C5D24] text-white'
                      : 'bg-white dark:bg-[#1C251E] border-[#D6D2C5] dark:border-[#344438] text-[#141815] dark:text-[#F1F5F1] hover:bg-[#F4F3EE]'
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {gpsLoadingId === activeId
                      ? 'Mencari GPS...'
                      : hasGps
                        ? `GPS (${gpsSource === 'device' ? 'Lapangan' : 'Petak'}): ${photoCoords}`
                        : 'Ambil GPS'}
                  </span>
                </button>

                <label className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] hover:bg-[#F4F3EE] text-xs font-bold text-[#141815] dark:text-[#F1F5F1] flex items-center gap-1.5 cursor-pointer transition-colors">
                  <Camera className="w-3.5 h-3.5 shrink-0" />
                  <span>{localPhoto ? 'Ganti Foto Daun' : 'Foto Bukti'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={(e) => {
                      void handlePhotoSelect(activeId, e);
                    }}
                    className="sr-only"
                  />
                </label>

                <button
                  type="button"
                  onClick={onCrossCheckOpt}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] hover:bg-[#F4F3EE] text-xs font-bold text-[#141815] dark:text-[#F1F5F1] flex items-center gap-1.5 transition-colors"
                >
                  <span>{isExpert ? 'Cek Silang OPT' : 'Cek Hama'}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              </div>

              {gpsNotice && (
                <p className="text-[11px] text-[#57534E] dark:text-[#A4B2A6]">{gpsNotice}</p>
              )}
              {photoError && (
                <p className="text-xs font-semibold text-[#9B2226] dark:text-[#FCA5A5]">{photoError}</p>
              )}

              {isValidFieldPhotoUrl(localPhoto) && (
                <div className="flex items-center gap-2.5 p-2 rounded-xl bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A]">
                  <img
                    src={localPhoto}
                    alt={`Foto bukti lapangan hara ${activeId}`}
                    className="w-12 h-12 object-cover rounded-lg border border-[#D6D2C5] dark:border-[#344438] shrink-0"
                  />
                  <div className="min-w-0 flex-1 text-[11px] text-[#57534E] dark:text-[#A4B2A6]">
                    Foto bukti tersimpan aman di HP ini.
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemovePhoto(activeId)}
                    aria-label={`Hapus foto bukti hara ${activeId}`}
                    className="min-h-[32px] min-w-[32px] rounded-lg border border-[#E5E2D9] dark:border-[#27332A] hover:bg-[#FDECEC] text-[#9B2226] dark:text-[#FCA5A5] flex items-center justify-center shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => onUpdateCardDraft(activeId, { notes: e.target.value })}
                  placeholder={
                    isExpert
                      ? `Catatan lapangan (mis. BWD skor 3,1 di baris tengah)`
                      : `Catatan singkat kebun (cth: daun bawah kuning di sisi timur)`
                  }
                  className="flex-1 min-w-0 min-h-[42px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-[#141815] dark:text-[#F1F5F1] text-xs"
                />
                <button
                  type="button"
                  onClick={() => handleSaveToFieldLog(activeId)}
                  disabled={checkedIndices.length === 0}
                  className="min-h-[42px] px-4 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] dark:bg-[#237A30] dark:hover:bg-[#2C933B] disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <CalendarClock className="w-4 h-4 shrink-0" />
                  <span>Simpan ke Field Log</span>
                </button>
              </div>

              {savedMsg && (
                <div className="p-2.5 rounded-xl bg-[#EEF5E9] dark:bg-[#142618] border border-[#1C5D24]/35 dark:border-[#2C5B35] text-xs font-bold text-[#1C5D24] dark:text-[#6EE07E] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{savedMsg}</span>
                </div>
              )}
            </div>
          </div>
        </article>
      </div>

      {/* Compact Collapsible Tabbed Guide: Pupuk Semprot Daun ("Nutrisi") */}
      <section className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] overflow-hidden">
        <button
          type="button"
          onClick={() => setFoliarExpanded((v) => !v)}
          aria-expanded={foliarExpanded}
          className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#FAFAF7] dark:hover:bg-[#1C251E] transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Droplets className="w-4 h-4 text-[#1C5D24] dark:text-[#6EE07E] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-extrabold text-[#141815] dark:text-[#F1F5F1] truncate">
                {isExpert
                  ? 'Panduan Pupuk Semprot Daun (Foliar) & Biostimulan'
                  : 'Perlukah Semprot Pupuk Daun ("Nutrisi") pada Jagung?'}
              </div>
              <p className="text-[11px] text-[#57534E] dark:text-[#A4B2A6] truncate">
                {FOLIAR_NUTRITION_GUIDE.summaryVerdict}
              </p>
            </div>
          </div>
          {foliarExpanded ? (
            <ChevronUp className="w-4 h-4 text-[#1C5D24] dark:text-[#6EE07E] shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#1C5D24] dark:text-[#6EE07E] shrink-0" />
          )}
        </button>

        {foliarExpanded && (
          <div className="px-4 pb-4 pt-2 border-t border-[#E5E2D9] dark:border-[#27332A] bg-[#FAFAF7] dark:bg-[#101611] space-y-3">
            <p className="text-xs text-[#57534E] dark:text-[#A4B2A6] leading-relaxed">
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
                  className={`min-h-[36px] px-2 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                    foliarTab === tab.id
                      ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white'
                      : 'text-[#57534E] dark:text-[#A4B2A6] hover:bg-[#F4F3EE]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {foliarTab === 'kapan' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-white dark:bg-[#161D17] border border-[#1C5D24]/30 space-y-1.5">
                  <div className="flex items-center gap-1.5 font-extrabold text-[#1C5D24] dark:text-[#6EE07E]">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Kapan Bermanfaat Dipakai</span>
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-[#57534E] dark:text-[#A4B2A6]">
                    {FOLIAR_NUTRITION_GUIDE.whenRecommended.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3 rounded-xl bg-white dark:bg-[#161D17] border border-[#9B2226]/30 space-y-1.5">
                  <div className="flex items-center gap-1.5 font-extrabold text-[#9B2226] dark:text-[#FCA5A5]">
                    <XCircle className="w-4 h-4 shrink-0" />
                    <span>Kapan Tidak Perlu</span>
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-[#57534E] dark:text-[#A4B2A6]">
                    {FOLIAR_NUTRITION_GUIDE.whenNotNeeded.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {foliarTab === 'produk' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5 text-xs">
                {FOLIAR_NUTRITION_GUIDE.categories.map((cat) => (
                  <div
                    key={cat.category}
                    className="p-3 rounded-xl bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A] space-y-1.5"
                  >
                    <div className="font-extrabold text-[#141815] dark:text-[#F1F5F1]">{cat.category}</div>
                    <div className="font-semibold text-[#1C5D24] dark:text-[#6EE07E]">Merek: {cat.examples}</div>
                    <p className="text-[#57534E] dark:text-[#A4B2A6]">{cat.doseAndPractical}</p>
                  </div>
                ))}
              </div>
            )}

            {foliarTab === 'aturan' && (
              <ul className="list-disc pl-5 space-y-1 text-xs text-[#78350F] dark:text-[#FCD34D] bg-[#FEF3C7]/60 dark:bg-[#2B200B] border border-[#D97706]/35 rounded-xl p-3">
                {FOLIAR_NUTRITION_GUIDE.applicationRules.map((rule, i) => (
                  <li key={i}>{rule}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* Collapsible Technical References (Expert mode) */}
      {isExpert && (
        <section className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] overflow-hidden">
          <button
            type="button"
            onClick={() => setRefsOpen((v) => !v)}
            aria-expanded={refsOpen}
            className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-[#FAFAF7] dark:hover:bg-[#1C251E]"
          >
            <div className="flex items-center gap-2 text-[#141815] dark:text-[#F1F5F1]">
              <BookOpen className="w-4 h-4 text-[#1C5D24] dark:text-[#6EE07E]" aria-hidden="true" />
              <span className="text-xs sm:text-sm font-extrabold">Referensi Teknis Agronomi Jagung</span>
            </div>
            {refsOpen ? (
              <ChevronUp className="w-4 h-4 text-[#1C5D24] dark:text-[#6EE07E]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#1C5D24] dark:text-[#6EE07E]" />
            )}
          </button>
          {refsOpen && (
            <ol className="px-4 pb-4 pt-2 border-t border-[#E5E2D9] dark:border-[#27332A] list-decimal list-inside space-y-1.5 text-xs text-[#57534E] dark:text-[#A4B2A6]">
              {DOKTER_JAGUNG_REFERENCES.map((ref, idx) => (
                <li key={idx} className="leading-relaxed">
                  <strong className="text-[#141815] dark:text-[#F1F5F1]">
                    {ref.source} ({ref.year}):
                  </strong>{' '}
                  {ref.topic}
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      {/* Photo Zoom Lightbox Modal */}
      {zoomedItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Foto detail ${zoomedItem.name}`}
          className="fixed inset-0 z-50 bg-black/75 p-4 flex items-center justify-center"
          onClick={() => setZoomHaraId(null)}
        >
          <div
            className="bg-white dark:bg-[#161D17] rounded-2xl max-w-2xl w-full overflow-hidden border border-[#E5E2D9] dark:border-[#27332A]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[#E5E2D9] dark:border-[#27332A] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h4 className="text-sm font-extrabold text-[#141815] dark:text-[#F1F5F1] truncate">
                  {zoomedItem.name}
                </h4>
                <p className="text-xs text-[#57534E] dark:text-[#A4B2A6] truncate">
                  Hara {zoomHaraId} · {zoomedItem.position}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setZoomHaraId(null)}
                aria-label="Tutup pratinjau foto"
                className="min-h-[36px] min-w-[36px] rounded-lg border border-[#D6D2C5] dark:border-[#344438] flex items-center justify-center text-[#141815] dark:text-[#F1F5F1] hover:bg-[#F4F3EE]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 bg-[#131914]">
              <DiagnosticImage
                src={zoomedItem.img}
                diagramId={zoomedItem.diagramId}
                alt={`Foto diperbesar ${zoomedItem.name}`}
                className="w-full max-h-[70vh] object-contain rounded-xl"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
