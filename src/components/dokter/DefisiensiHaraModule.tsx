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
  genZStyle?: boolean;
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
  genZStyle = false,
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

  const totalVisibleChecks = useMemo(
    () => item.checks.filter((chk) => isExpert || !chk.expert).length,
    [item.checks, isExpert]
  );
  const progressPct = isExpert
    ? Math.min(100, Math.round((evalResult.score / Math.max(1, evalResult.threshold)) * 100))
    : Math.min(100, Math.round((checkedIndices.length / Math.max(1, totalVisibleChecks)) * 100));

  return (
    <div className="space-y-4">
      {genZStyle ? (
        <>
          {/* Gen Z Visual Story Tile Deck (7 Nutrients) */}
          <section aria-label="Pilih Gejala Defisiensi Hara" className="genz-surface p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-display text-base sm:text-lg font-extrabold text-tp-ink tracking-tight">
                  {isExpert ? 'Pilih Unsur Hara (7 Kartu)' : 'Pilih Gambar Daun yang Mirip'}
                </h2>
                <p className="text-xs text-tp-muted mt-0.5">
                  {isExpert
                    ? 'Geser atau ketuk unsur untuk cek pembeda wajib & dosis koreksi.'
                    : 'Geser kartu foto lalu ketuk yang paling sesuai di kebun.'}
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-tp-muted tabular-nums">
                {nutrientEntries.findIndex(([k]) => k === activeId) + 1}/{nutrientEntries.length}
              </span>
            </div>

            <div className="genz-tile-scroll flex gap-2.5 overflow-x-auto pb-1 lg:grid lg:grid-cols-7 lg:overflow-visible lg:pb-0">
              {nutrientEntries.map(([id, entry]) => {
                const selected = id === activeId;
                const count = cardsDraft[id]?.checked?.length ?? 0;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChangeExpanded(id)}
                    aria-pressed={selected}
                    className={`genz-pressable group relative shrink-0 w-[124px] sm:w-[138px] lg:w-auto aspect-[4/3] rounded-2xl overflow-hidden border-2 text-left focus-visible:outline-offset-2 ${
                      selected
                        ? 'border-tp-primary-text ring-2 ring-tp-primary/30'
                        : 'border-tp-border hover:border-tp-primary-border'
                    }`}
                  >
                    <DiagnosticImage
                      src={entry.img}
                      diagramId={entry.diagramId}
                      alt={`Ilustrasi ${entry.name}`}
                      className={`w-full h-full object-cover ${entry.imgPositionClass ?? 'object-center'} transition-transform duration-200 group-hover:scale-[1.04]`}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                    <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1">
                      <span className="font-mono text-xs font-extrabold text-white tracking-wide drop-shadow">
                        {id}
                      </span>
                      {count > 0 && (
                        <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-tp-primary text-white tabular-nums">
                          {count}
                        </span>
                      )}
                    </div>
                    <div className="absolute bottom-2 left-2 right-2">
                      <div className="text-[11px] sm:text-xs font-bold text-white leading-tight line-clamp-2 drop-shadow">
                        {entry.name}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Spacious 2-Column Bento Inspection Deck */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Left Specimen Hero Card */}
            <article className="lg:col-span-5 genz-surface overflow-hidden flex flex-col">
              <button
                type="button"
                onClick={() => setZoomHaraId(activeId)}
                className="group relative block w-full overflow-hidden bg-tp-note text-left aspect-[16/11] shrink-0"
                aria-label={`Perbesar foto ${item.name}`}
              >
                <DiagnosticImage
                  src={item.img}
                  diagramId={item.diagramId}
                  alt={`Visual defisiensi ${item.name} pada jagung`}
                  className={`w-full h-full object-cover ${item.imgPositionClass ?? 'object-center'} transition-transform duration-200 group-hover:scale-[1.03]`}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                <span className="absolute top-3 right-3 px-2.5 py-1 rounded-xl bg-black/60 backdrop-blur-xs text-white text-[11px] font-bold inline-flex items-center gap-1">
                  <Maximize2 className="w-3 h-3" aria-hidden="true" />
                  <span>Perbesar</span>
                </span>
                <div className="absolute bottom-3 left-4 right-4 text-white space-y-0.5">
                  <div className="text-[11px] font-mono font-bold text-teal-200 tracking-wide">
                    Hara {activeId} · {item.position}
                  </div>
                  <h3 className="font-display text-xl sm:text-2xl font-extrabold leading-tight">
                    {item.name}
                  </h3>
                </div>
              </button>

              <div className="p-4 sm:p-5 space-y-3.5 flex-1 flex flex-col justify-between text-xs sm:text-sm">
                <div className="space-y-3">
                  <div>
                    <div className="text-[11px] font-bold text-tp-primary-text mb-1">
                      Tanda utama
                    </div>
                    <p className="text-tp-ink/95 leading-relaxed">{item.sign}</p>
                  </div>
                  <div className="pt-3 border-t border-tp-border">
                    <div className="text-[11px] font-bold text-tp-muted mb-1">
                      Pembeda wajib
                    </div>
                    <p className="text-tp-muted leading-relaxed">{item.diff}</p>
                  </div>
                </div>

                <div className="pt-3 border-t border-tp-border flex items-start gap-2 text-xs font-semibold text-tp-accent-text">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-tp-accent-icon" aria-hidden="true" />
                  <span className="leading-relaxed">{item.critical}</span>
                </div>
              </div>
            </article>

            {/* Right Interactive Checklist & Action Deck */}
            <div className="lg:col-span-7 genz-surface p-4 sm:p-5 space-y-4">
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-display text-base sm:text-lg font-extrabold text-tp-ink tracking-tight">
                    {isExpert ? 'Cek Gejala & Red Flag' : 'Centang Tanda yang Kamu Lihat'}
                  </h4>
                  <span className="font-mono text-xs font-bold text-tp-primary-text tabular-nums">
                    {isExpert
                      ? `${evalResult.score}/${evalResult.threshold} poin`
                      : `${checkedIndices.length}/${totalVisibleChecks} tanda`}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-tp-note overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${
                      evalResult.tier === 'high'
                        ? 'bg-tp-primary'
                        : evalResult.tier === 'mid'
                          ? 'bg-tp-accent-icon'
                          : 'bg-tp-danger'
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2">
                {item.checks.map((chk, origIndex) => {
                  if (!isExpert && chk.expert) return null;
                  const isChecked = checkedIndices.includes(origIndex);
                  return (
                    <label
                      key={`${activeId}-${origIndex}`}
                      className={`genz-pressable flex items-start gap-3 min-h-[48px] px-3.5 py-2.5 rounded-xl border cursor-pointer ${
                        isChecked
                          ? chk.red
                            ? 'bg-tp-danger-soft border-tp-danger-border'
                            : 'bg-tp-primary-soft border-tp-primary-text'
                          : 'bg-tp-note/70 border-tp-border hover:border-tp-primary-border'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handleToggleCheck(activeId, origIndex)}
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          chk.red ? 'accent-tp-danger' : 'accent-tp-primary'
                        }`}
                      />
                      <span className="text-xs sm:text-sm text-tp-ink leading-snug min-w-0 flex-1 break-words">
                        <span className="font-semibold">{chk.t}</span>
                        {chk.red && (
                          <span className="ml-1.5 text-[11px] font-bold text-tp-danger-text">
                            · Red Flag
                          </span>
                        )}
                      </span>
                      {isExpert && !chk.red && (
                        <span className="text-[11px] font-mono font-bold text-tp-muted shrink-0 tabular-nums">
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
                className={`p-3.5 rounded-xl border flex items-start gap-2.5 text-xs ${
                  evalResult.tier === 'high'
                    ? 'bg-tp-primary-soft border-tp-primary-border text-tp-primary-text'
                    : evalResult.tier === 'mid'
                      ? 'bg-tp-accent-soft border-tp-accent-border text-tp-accent-text'
                      : 'bg-tp-danger-soft border-tp-danger-border text-tp-danger-text'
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

              <div className="pt-3 border-t border-tp-border space-y-3">
                <div className="text-xs space-y-1.5">
                  <div>
                    <strong className="text-tp-ink">
                      {isExpert ? 'Tindakan agronomi aman:' : 'Solusi aman:'}
                    </strong>{' '}
                    <span className="text-tp-muted">{item.action}</span>
                  </div>
                  {isExpert && (
                    <div className="text-tp-muted">
                      <strong className="text-tp-ink">Sampling &amp; BWD/PUTK:</strong> {item.sampling} ·{' '}
                      <strong className="text-tp-ink">Mobilitas:</strong> {item.mobility}
                    </div>
                  )}
                </div>

                {correctionOptions.length > 0 && (
                  <ChemicalOptionList
                    key={`hara-chem-gz-${activeId}-${mode}`}
                    title={
                      isExpert
                        ? `Produk Koreksi & Dosis — ${item.name}`
                        : `Pilihan Pupuk & Takaran — ${item.name}`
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

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCaptureLiveGps(activeId)}
                    disabled={gpsLoadingId === activeId}
                    className={`genz-pressable min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 max-w-full ${
                      hasGps
                        ? 'bg-tp-primary border-tp-primary text-white'
                        : 'bg-tp-note border-tp-border-strong text-tp-ink hover:bg-tp-note-hover'
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {gpsLoadingId === activeId
                        ? 'Mencari GPS...'
                        : hasGps
                          ? `GPS: ${photoCoords}`
                          : 'Ambil GPS'}
                    </span>
                  </button>

                  <label className="genz-pressable min-h-[40px] px-3 py-1.5 rounded-xl border border-tp-border-strong bg-tp-note hover:bg-tp-note-hover text-xs font-bold text-tp-ink flex items-center gap-1.5 cursor-pointer">
                    <Camera className="w-3.5 h-3.5 shrink-0" />
                    <span>{localPhoto ? 'Ganti Foto' : 'Foto Bukti'}</span>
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
                    className="genz-pressable min-h-[40px] px-3 py-1.5 rounded-xl border border-tp-border-strong bg-tp-note hover:bg-tp-note-hover text-xs font-bold text-tp-ink flex items-center gap-1.5"
                  >
                    <span>{isExpert ? 'Cek Silang OPT' : 'Cek Hama'}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </div>

                {gpsNotice && <p className="text-[11px] text-tp-muted">{gpsNotice}</p>}
                {photoError && <p className="text-xs font-semibold text-tp-danger-text">{photoError}</p>}

                {isValidFieldPhotoUrl(localPhoto) && (
                  <div className="flex items-center gap-2.5 p-2 rounded-xl bg-tp-note border border-tp-border">
                    <img
                      src={localPhoto}
                      alt={`Foto bukti lapangan hara ${activeId}`}
                      className="w-12 h-12 object-cover rounded-lg border border-tp-border-strong shrink-0"
                    />
                    <div className="min-w-0 flex-1 text-[11px] text-tp-muted">
                      Foto bukti tersimpan di perangkat ini.
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemovePhoto(activeId)}
                      aria-label={`Hapus foto bukti hara ${activeId}`}
                      className="min-h-[34px] min-w-[34px] rounded-lg border border-tp-border hover:bg-tp-danger-soft text-tp-danger-text flex items-center justify-center shrink-0"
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
                        ? 'Catatan lapangan (mis. BWD skor 3,1)'
                        : 'Catatan singkat kebun...'
                    }
                    className="flex-1 min-w-0 min-h-[44px] px-3.5 rounded-xl border border-tp-border-strong bg-tp-note text-tp-ink text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveToFieldLog(activeId)}
                    disabled={checkedIndices.length === 0}
                    className="genz-pressable min-h-[44px] px-4 rounded-xl bg-tp-primary hover:bg-tp-primary-hover disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <CalendarClock className="w-4 h-4 shrink-0" />
                    <span>Simpan Field Log</span>
                  </button>
                </div>

                {savedMsg && (
                  <div className="p-2.5 rounded-xl bg-tp-primary-soft border border-tp-primary-border text-xs font-bold text-tp-primary-text flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{savedMsg}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {isExpert && (
            <section className="genz-surface overflow-hidden">
              <button
                type="button"
                onClick={() => setSamplingOpen((v) => !v)}
                aria-expanded={samplingOpen}
                className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2 text-left hover:bg-tp-note/70 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <FlaskConical className="w-4 h-4 text-tp-primary-text shrink-0" aria-hidden="true" />
                  <span className="text-xs sm:text-sm font-extrabold text-tp-ink truncate">
                    Protokol Uji Daun Tongkol (R1)
                  </span>
                </div>
                {samplingOpen ? (
                  <ChevronUp className="w-4 h-4 text-tp-primary-text shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-tp-primary-text shrink-0" />
                )}
              </button>
              {samplingOpen && (
                <div className="px-4 sm:px-5 pb-4 pt-2 border-t border-tp-border space-y-2">
                  {visibleSamplingSteps.map((st) => (
                    <div key={st.title} className="text-xs space-y-0.5">
                      <div className="font-bold text-tp-primary-text">{st.title}</div>
                      <p className="text-tp-muted leading-relaxed">{st.detail}</p>
                    </div>
                  ))}
                  <div className="p-2.5 rounded-lg bg-tp-danger-soft border border-tp-danger-border text-[11px] text-tp-danger-text flex items-start gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Margin aman Boron sangat sempit; jangan campur kering ZnSO₄ dengan Urea/Dolomit.</span>
                  </div>
                </div>
              )}
            </section>
          )}
        </>
      ) : (
      <>
      {/* Compact Top Bar: Mode Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-tp-surface border border-tp-border rounded-2xl px-4 py-3">
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-wider text-tp-accent-icon">
            {isExpert
              ? 'Diagnosis Hara · 7 Unsur Utama Jagung'
              : 'Cek Daun Jagung · 7 Tanda Kurang Pupuk'}
          </div>
          <p className="text-xs text-tp-muted mt-0.5">
            {isExpert
              ? 'Pilih unsur di kiri untuk checklist bertahap, pembeda wajib & dosis koreksi.'
              : 'Pilih gambar daun yang paling mirip untuk cek tanda dan nama pupuk di kios.'}
          </p>
        </div>

        <div
          role="group"
          aria-label="Mode tampilan defisiensi hara"
          className="inline-grid grid-cols-2 bg-tp-note border border-tp-border rounded-xl p-0.5 gap-0.5 shrink-0 self-start sm:self-auto"
        >
          <button
            type="button"
            onClick={() => onChangeMode('simple')}
            aria-pressed={mode === 'simple'}
            className={`min-h-[36px] px-3 text-xs font-bold rounded-lg whitespace-nowrap transition-colors ${
              mode === 'simple'
                ? 'bg-tp-primary text-white'
                : 'text-tp-muted hover:bg-tp-border/60'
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
                ? 'bg-tp-primary text-white'
                : 'text-tp-muted hover:bg-tp-border/60'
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
            className="bg-tp-surface rounded-2xl border border-tp-border overflow-hidden"
          >
            <div className="p-3.5 border-b border-tp-border">
              <h2 className="text-sm font-extrabold text-tp-ink">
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
                        ? 'bg-tp-primary-soft border-tp-primary-text'
                        : 'bg-transparent border-transparent hover:bg-tp-note'
                    }`}
                  >
                    <DiagnosticImage
                      src={entry.img}
                      diagramId={entry.diagramId}
                      alt=""
                      className={`w-11 h-11 rounded-lg object-cover shrink-0 border border-tp-border ${entry.imgPositionClass ?? 'object-center'}`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-extrabold text-tp-ink truncate">
                        {entry.name}
                      </div>
                      <div className="text-[11px] text-tp-muted truncate">
                        Hara {id} · {entry.position}
                      </div>
                    </div>
                    {count > 0 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-tp-primary text-white tabular-nums shrink-0">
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
            <section className="bg-tp-surface rounded-2xl border border-tp-border overflow-hidden">
              <button
                type="button"
                onClick={() => setSamplingOpen((v) => !v)}
                aria-expanded={samplingOpen}
                className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-tp-note transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <FlaskConical className="w-4 h-4 text-tp-primary-text shrink-0" aria-hidden="true" />
                  <span className="text-xs font-extrabold text-tp-ink truncate">
                    Protokol Uji Daun Tongkol (R1)
                  </span>
                </div>
                {samplingOpen ? (
                  <ChevronUp className="w-4 h-4 text-tp-primary-text shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-tp-primary-text shrink-0" />
                )}
              </button>
              {samplingOpen && (
                <div className="px-4 pb-4 pt-2 border-t border-tp-border space-y-2">
                  {visibleSamplingSteps.map((st) => (
                    <div key={st.title} className="text-xs space-y-0.5">
                      <div className="font-bold text-tp-primary-text">{st.title}</div>
                      <p className="text-tp-muted leading-relaxed">{st.detail}</p>
                    </div>
                  ))}
                  <div className="p-2.5 rounded-lg bg-tp-danger-soft border border-tp-danger-border text-[11px] text-tp-danger-text flex items-start gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Margin aman Boron sangat sempit; jangan campur kering ZnSO₄ dengan Urea/Dolomit.</span>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>

        {/* Right Column: Single Active Nutrient Detail Card */}
        <article className="lg:col-span-8 bg-tp-surface rounded-2xl border border-tp-border p-4 sm:p-5 space-y-4">
          {/* Header Split */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-tp-border">
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-mono font-extrabold px-2 py-0.5 rounded-md bg-tp-note border border-tp-border text-tp-primary-text">
                  Hara {activeId}
                </span>
                <span className="font-semibold text-tp-primary-text">
                  {item.position}
                </span>
              </div>

              <h3 className="text-lg sm:text-xl font-extrabold text-tp-ink leading-snug">
                {item.name}
              </h3>

              <p className="text-xs sm:text-sm text-tp-ink/90 leading-relaxed">
                <strong>Tanda utama:</strong> {item.sign}
              </p>

              <p className="text-xs text-tp-muted leading-relaxed">
                <strong>Pembeda wajib:</strong> {item.diff}
              </p>

              <p className="text-xs font-semibold text-tp-accent-icon">
                {item.critical}
              </p>
            </div>

            <div className="w-full sm:w-44 md:w-52 shrink-0">
              <button
                type="button"
                onClick={() => setZoomHaraId(activeId)}
                className="group relative block w-full overflow-hidden rounded-xl border border-tp-border-strong bg-tp-note text-left"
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
          <div className="rounded-xl bg-tp-canvas border border-tp-border p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-extrabold text-tp-ink">
                {isExpert ? '1. Diagnosis Bertahap & Cek Red Flag' : '1. Periksa Tanda di Kebun'}
              </h4>
              <span className="text-[11px] font-semibold text-tp-muted">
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
                          ? 'bg-tp-danger-soft border-tp-danger-border'
                          : 'bg-tp-primary-soft border-tp-primary-text'
                        : 'bg-tp-surface border-tp-border hover:border-tp-accent-border'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => handleToggleCheck(activeId, origIndex)}
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        chk.red ? 'accent-tp-danger' : 'accent-tp-primary'
                      }`}
                    />
                    <span className="text-xs sm:text-sm text-tp-ink leading-snug min-w-0 flex-1 break-words">
                      <span className="font-semibold">{chk.t}</span>
                      {chk.red && (
                        <span className="ml-1.5 text-[10px] font-bold text-tp-danger-text">
                          (Red Flag)
                        </span>
                      )}
                    </span>
                    {isExpert && !chk.red && (
                      <span className="text-[11px] font-mono font-bold text-tp-muted shrink-0 tabular-nums">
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
                  ? 'bg-tp-primary-soft border-tp-primary-border text-tp-primary-text'
                  : evalResult.tier === 'mid'
                    ? 'bg-tp-accent-soft border-tp-accent-border text-tp-accent-text'
                    : 'bg-tp-danger-soft border-tp-danger-border text-tp-danger-text'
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
          <div className="rounded-xl bg-tp-canvas border border-tp-border p-3.5 sm:p-4 space-y-3">
            <h4 className="text-sm font-extrabold text-tp-ink">
              {isExpert ? '2. Tindakan Koreksi Hara & Catatan Lapangan' : '2. Cara Penanganan & Simpan Catatan'}
            </h4>

            <div className="p-3 rounded-xl bg-tp-surface border border-tp-border text-xs space-y-1.5">
              <div>
                <strong className="text-tp-ink">
                  {isExpert ? 'Tindakan agronomi aman:' : 'Cara penanganan aman:'}
                </strong>{' '}
                <span className="text-tp-muted">{item.action}</span>
              </div>
              {isExpert && (
                <>
                  <div>
                    <strong className="text-tp-ink">Sampling &amp; BWD/PUTK:</strong>{' '}
                    <span className="text-tp-muted">{item.sampling}</span>
                  </div>
                  <div className="text-tp-muted">
                    <strong className="text-tp-ink">Mobilitas:</strong> {item.mobility} ·{' '}
                    <strong className="text-tp-ink">Catatan:</strong> {item.expertExtra}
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
                      ? 'bg-tp-primary border-tp-primary text-white'
                      : 'bg-tp-surface border-tp-border-strong text-tp-ink hover:bg-tp-note'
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

                <label className="min-h-[38px] px-3 py-1.5 rounded-xl border border-tp-border-strong bg-tp-surface hover:bg-tp-note text-xs font-bold text-tp-ink flex items-center gap-1.5 cursor-pointer transition-colors">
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
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-tp-border-strong bg-tp-surface hover:bg-tp-note text-xs font-bold text-tp-ink flex items-center gap-1.5 transition-colors"
                >
                  <span>{isExpert ? 'Cek Silang OPT' : 'Cek Hama'}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              </div>

              {gpsNotice && (
                <p className="text-[11px] text-tp-muted">{gpsNotice}</p>
              )}
              {photoError && (
                <p className="text-xs font-semibold text-tp-danger-text">{photoError}</p>
              )}

              {isValidFieldPhotoUrl(localPhoto) && (
                <div className="flex items-center gap-2.5 p-2 rounded-xl bg-tp-surface border border-tp-border">
                  <img
                    src={localPhoto}
                    alt={`Foto bukti lapangan hara ${activeId}`}
                    className="w-12 h-12 object-cover rounded-lg border border-tp-border-strong shrink-0"
                  />
                  <div className="min-w-0 flex-1 text-[11px] text-tp-muted">
                    Foto bukti tersimpan aman di HP ini.
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemovePhoto(activeId)}
                    aria-label={`Hapus foto bukti hara ${activeId}`}
                    className="min-h-[32px] min-w-[32px] rounded-lg border border-tp-border hover:bg-tp-danger-soft text-tp-danger-text flex items-center justify-center shrink-0"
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
                  className="flex-1 min-w-0 min-h-[42px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-tp-ink text-xs"
                />
                <button
                  type="button"
                  onClick={() => handleSaveToFieldLog(activeId)}
                  disabled={checkedIndices.length === 0}
                  className="min-h-[42px] px-4 rounded-xl bg-tp-primary hover:bg-tp-primary-hover disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <CalendarClock className="w-4 h-4 shrink-0" />
                  <span>Simpan ke Field Log</span>
                </button>
              </div>

              {savedMsg && (
                <div className="p-2.5 rounded-xl bg-tp-primary-soft border border-tp-primary-border text-xs font-bold text-tp-primary-text flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{savedMsg}</span>
                </div>
              )}
            </div>
          </div>
        </article>
      </div>
      </>
      )}

      {/* Compact Collapsible Tabbed Guide: Pupuk Semprot Daun ("Nutrisi") */}
      <section className="bg-tp-surface rounded-2xl border border-tp-border overflow-hidden">
        <button
          type="button"
          onClick={() => setFoliarExpanded((v) => !v)}
          aria-expanded={foliarExpanded}
          className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-tp-note transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Droplets className="w-4 h-4 text-tp-primary-text shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-extrabold text-tp-ink truncate">
                {isExpert
                  ? 'Panduan Pupuk Semprot Daun (Foliar) & Biostimulan'
                  : 'Perlukah Semprot Pupuk Daun ("Nutrisi") pada Jagung?'}
              </div>
              <p className="text-[11px] text-tp-muted truncate">
                {FOLIAR_NUTRITION_GUIDE.summaryVerdict}
              </p>
            </div>
          </div>
          {foliarExpanded ? (
            <ChevronUp className="w-4 h-4 text-tp-primary-text shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-tp-primary-text shrink-0" />
          )}
        </button>

        {foliarExpanded && (
          <div className="px-4 pb-4 pt-2 border-t border-tp-border bg-tp-canvas space-y-3">
            <p className="text-xs text-tp-muted leading-relaxed">
              {FOLIAR_NUTRITION_GUIDE.coreFunction}
            </p>
            <div
              role="tablist"
              aria-label="Bagian panduan pupuk semprot daun"
              className="grid grid-cols-3 bg-tp-surface border border-tp-border rounded-xl p-1 gap-1"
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
                      ? 'bg-tp-primary text-white'
                      : 'text-tp-muted hover:bg-tp-note'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {foliarTab === 'kapan' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-tp-surface border border-tp-primary-border space-y-1.5">
                  <div className="flex items-center gap-1.5 font-extrabold text-tp-primary-text">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Kapan Bermanfaat Dipakai</span>
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-tp-muted">
                    {FOLIAR_NUTRITION_GUIDE.whenRecommended.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3 rounded-xl bg-tp-surface border border-tp-danger-border space-y-1.5">
                  <div className="flex items-center gap-1.5 font-extrabold text-tp-danger-text">
                    <XCircle className="w-4 h-4 shrink-0" />
                    <span>Kapan Tidak Perlu</span>
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-tp-muted">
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
                    className="p-3 rounded-xl bg-tp-surface border border-tp-border space-y-1.5"
                  >
                    <div className="font-extrabold text-tp-ink">{cat.category}</div>
                    <div className="font-semibold text-tp-primary-text">Merek: {cat.examples}</div>
                    <p className="text-tp-muted">{cat.doseAndPractical}</p>
                  </div>
                ))}
              </div>
            )}

            {foliarTab === 'aturan' && (
              <ul className="list-disc pl-5 space-y-1 text-xs text-tp-accent-text bg-tp-accent-soft/60 border border-tp-accent-border rounded-xl p-3">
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
        <section className="bg-tp-surface rounded-2xl border border-tp-border overflow-hidden">
          <button
            type="button"
            onClick={() => setRefsOpen((v) => !v)}
            aria-expanded={refsOpen}
            className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-tp-note"
          >
            <div className="flex items-center gap-2 text-tp-ink">
              <BookOpen className="w-4 h-4 text-tp-primary-text" aria-hidden="true" />
              <span className="text-xs sm:text-sm font-extrabold">Referensi Teknis Agronomi Jagung</span>
            </div>
            {refsOpen ? (
              <ChevronUp className="w-4 h-4 text-tp-primary-text" />
            ) : (
              <ChevronDown className="w-4 h-4 text-tp-primary-text" />
            )}
          </button>
          {refsOpen && (
            <ol className="px-4 pb-4 pt-2 border-t border-tp-border list-decimal list-inside space-y-1.5 text-xs text-tp-muted">
              {DOKTER_JAGUNG_REFERENCES.map((ref, idx) => (
                <li key={idx} className="leading-relaxed">
                  <strong className="text-tp-ink">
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
            className="bg-tp-surface rounded-2xl max-w-2xl w-full overflow-hidden border border-tp-border"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-tp-border flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h4 className="text-sm font-extrabold text-tp-ink truncate">
                  {zoomedItem.name}
                </h4>
                <p className="text-xs text-tp-muted truncate">
                  Hara {zoomHaraId} · {zoomedItem.position}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setZoomHaraId(null)}
                aria-label="Tutup pratinjau foto"
                className="min-h-[36px] min-w-[36px] rounded-lg border border-tp-border-strong flex items-center justify-center text-tp-ink hover:bg-tp-note"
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
