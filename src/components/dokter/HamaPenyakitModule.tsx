import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lock,
  MapPin,
  Maximize2,
  ShieldAlert,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  OPT_DIAGNOSIS_DATA,
  type OptConditionId,
} from '../../data/dokterJagungKnowledge';
import type { BlockProfile, DiagnosticReport } from '../../types/agronomy';
import {
  addDaysToIsoDate,
  evaluateOptScreening,
  getOptTreatmentCard,
  mapOptToReportBase,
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
import type { CardCheckDraft, HamaCategoryFilter } from './dokterDraftStorage';
import { ChemicalOptionList, type SprayPresetPayload } from './ChemicalOptionList';
import { DiagnosticImage } from './FormattedRichText';

interface HamaPenyakitModuleProps {
  block: BlockProfile;
  mode: ScreeningMode;
  hasFertHistory12m: boolean;
  categoryFilter: HamaCategoryFilter;
  expandedOpt: OptConditionId | null;
  cardsDraft: Partial<Record<OptConditionId, CardCheckDraft>>;
  aiScreeningSlot?: React.ReactNode;
  genZStyle?: boolean;
  onChangeCategoryFilter: (next: HamaCategoryFilter) => void;
  onChangeExpanded: (next: OptConditionId | null) => void;
  onUpdateCardDraft: (optId: OptConditionId, patch: Partial<CardCheckDraft>) => void;
  onChangeMode: (mode: ScreeningMode) => void;
  onSaveDiagnosticReport: (report: Omit<DiagnosticReport, 'id'>) => string | void;
  onApplySprayPreset?: (preset: SprayPresetPayload) => void;
}

export const HamaPenyakitModule: React.FC<HamaPenyakitModuleProps> = ({
  block,
  mode,
  hasFertHistory12m,
  categoryFilter,
  expandedOpt,
  cardsDraft,
  aiScreeningSlot,
  genZStyle = false,
  onChangeCategoryFilter,
  onChangeExpanded,
  onUpdateCardDraft,
  onChangeMode,
  onSaveDiagnosticReport,
  onApplySprayPreset,
}) => {
  const optEntries = useMemo(
    () =>
      Object.entries(OPT_DIAGNOSIS_DATA) as Array<
        [OptConditionId, (typeof OPT_DIAGNOSIS_DATA)[OptConditionId]]
      >,
    []
  );

  const [gpsLoadingId, setGpsLoadingId] = useState<OptConditionId | null>(null);
  const [photoErrorByCard, setPhotoErrorByCard] = useState<Partial<Record<OptConditionId, string>>>({});
  const [gpsNoticeByCard, setGpsNoticeByCard] = useState<Partial<Record<OptConditionId, string>>>({});
  const [savedMsgByCard, setSavedMsgByCard] = useState<Partial<Record<OptConditionId, string>>>({});
  const [openStepsByCard, setOpenStepsByCard] = useState<Partial<Record<OptConditionId, boolean>>>({});
  const [zoomOptId, setZoomOptId] = useState<OptConditionId | null>(null);

  const isExpert = mode === 'expert';
  const getDraftPhotoKey = (optId: OptConditionId) => `draft-${block.id}-hama-${optId}`;

  const visibleEntries = useMemo(
    () =>
      categoryFilter === 'ALL'
        ? optEntries
        : optEntries.filter(([, card]) => card.cat === categoryFilter),
    [optEntries, categoryFilter]
  );

  const activeId: OptConditionId = useMemo(() => {
    if (expandedOpt && visibleEntries.some(([k]) => k === expandedOpt)) {
      return expandedOpt;
    }
    return visibleEntries[0]?.[0] ?? 'faw_ulat_grayak';
  }, [expandedOpt, visibleEntries]);

  const card = OPT_DIAGNOSIS_DATA[activeId];
  const draft = cardsDraft[activeId];
  const checkedIndices = draft?.checked ?? [];
  const evalResult = evaluateOptScreening(activeId, checkedIndices, mode);
  const activeTreatment = getOptTreatmentCard(activeId);
  const photoCoords = draft?.gps ?? '';
  const gpsSource = draft?.gpsSource;
  const hasGps = Boolean(photoCoords);
  const localPhoto = getFieldPhoto(getDraftPhotoKey(activeId));
  const notes = draft?.notes ?? '';
  const savedMsg = savedMsgByCard[activeId] ?? '';
  const photoError = photoErrorByCard[activeId] ?? '';
  const gpsNotice = gpsNoticeByCard[activeId] ?? '';
  const isStepsOpen = Boolean(openStepsByCard[activeId]);

  const handleToggleCheck = (optId: OptConditionId, origIndex: number) => {
    const current = cardsDraft[optId]?.checked ?? [];
    const next = current.includes(origIndex)
      ? current.filter((i) => i !== origIndex)
      : [...current, origIndex];
    onUpdateCardDraft(optId, { checked: next });
    setSavedMsgByCard((prev) => ({ ...prev, [optId]: '' }));
  };

  const handleCaptureLiveGps = (optId: OptConditionId) => {
    setGpsNoticeByCard((prev) => ({ ...prev, [optId]: '' }));
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      const lat = block.center_lat ?? -7.54;
      const lng = block.center_lng ?? 111.65;
      onUpdateCardDraft(optId, {
        gps: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        gpsSource: 'block_center',
      });
      setGpsNoticeByCard((prev) => ({
        ...prev,
        [optId]: 'GPS perangkat tidak tersedia; menggunakan titik pusat petak.',
      }));
      return;
    }

    setGpsLoadingId(optId);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoadingId(null);
        const coords = `${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`;
        onUpdateCardDraft(optId, {
          gps: coords,
          gpsSource: 'device',
        });
        setGpsNoticeByCard((prev) => ({
          ...prev,
          [optId]: `GPS aktual lapangan terekam (akurasi ±${Math.round(pos.coords.accuracy)} m).`,
        }));
      },
      () => {
        setGpsLoadingId(null);
        const lat = block.center_lat ?? -7.54;
        const lng = block.center_lng ?? 111.65;
        onUpdateCardDraft(optId, {
          gps: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
          gpsSource: 'block_center',
        });
        setGpsNoticeByCard((prev) => ({
          ...prev,
          [optId]: 'Izin GPS ditolak/timeout; memakai koordinat titik pusat petak.',
        }));
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  };

  const handlePhotoSelect = async (
    optId: OptConditionId,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoErrorByCard((prev) => ({ ...prev, [optId]: '' }));
    try {
      const compressed = await compressFieldPhotoFile(file, 480, 0.72);
      const saveRes = saveFieldPhotoWithStatus(getDraftPhotoKey(optId), compressed);
      if (!saveRes.ok) {
        setPhotoErrorByCard((prev) => ({
          ...prev,
          [optId]: saveRes.error || 'Gagal menyimpan foto ke penyimpanan lokal browser.',
        }));
        return;
      }
      onUpdateCardDraft(optId, { hasPhoto: true });
    } catch (err) {
      setPhotoErrorByCard((prev) => ({
        ...prev,
        [optId]: err instanceof Error ? err.message : 'Gagal memproses foto lapangan.',
      }));
    }
  };

  const handleRemovePhoto = (optId: OptConditionId) => {
    deleteFieldPhoto(getDraftPhotoKey(optId));
    onUpdateCardDraft(optId, { hasPhoto: false });
  };

  const handleSaveToFieldLog = (optId: OptConditionId) => {
    const currDraft = cardsDraft[optId];
    const checked = currDraft?.checked ?? [];
    const evalRes = evaluateOptScreening(optId, checked, mode);
    const base = mapOptToReportBase(optId);
    const today = new Date().toISOString().slice(0, 10);
    const recheckDate = addDaysToIsoDate(today, 7);
    const coords = currDraft?.gps;
    const draftPhotoKey = getDraftPhotoKey(optId);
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
      differential_checks_verified: checked.map((idx) => `opt_${optId}_${idx}`),
      evidence_score: evalRes.evidencePercent,
      gate_tier: evalRes.gateTier,
      recheck_date: recheckDate,
      source_module: 'hama',
      condition_code: optId,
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
          [optId]: migrateRes.error || 'Foto lokal gagal ditautkan ke laporan Field Log.',
        }));
        photoNotice = ' Catatan: foto lokal gagal ditautkan karena keterbatasan penyimpanan browser.';
      }
    }
    onUpdateCardDraft(optId, { hasPhoto: false });

    setSavedMsgByCard((prev) => ({
      ...prev,
      [optId]: `Tersimpan ke Field Log (${evalRes.status}). Evaluasi ulang PHT pada ${recheckDate} (7 hari).${photoNotice}`,
    }));
  };

  const zoomedCard = zoomOptId ? OPT_DIAGNOSIS_DATA[zoomOptId] : null;

  const totalVisibleChecks = useMemo(
    () => card.checks.filter((chk) => isExpert || !chk.expert).length,
    [card.checks, isExpert]
  );
  const progressPct = isExpert
    ? Math.min(100, Math.round((evalResult.score / Math.max(1, evalResult.threshold)) * 100))
    : Math.min(100, Math.round((checkedIndices.length / Math.max(1, totalVisibleChecks)) * 100));

  return (
    <div className="space-y-4">
      {genZStyle ? (
        <>
          {/* Gen Z Filter + Visual Story Deck (11 OPT) */}
          <section aria-label="Daftar OPT Utama Jagung" className="genz-surface p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="min-w-0">
                <h2 className="font-display text-base sm:text-lg font-extrabold text-tp-ink tracking-tight">
                  {isExpert ? 'Skrining OPT Utama (11 Kartu)' : 'Pilih Hama atau Penyakit'}
                </h2>
                <p className="text-xs text-tp-muted mt-0.5">
                  {isExpert
                    ? 'Bulai wajib roguing · FAW ambang >= 20% sensus pola W.'
                    : 'Bulai wajib dicabut! Ulat grayak disemprot bila >= 4 dari 20 tanaman rusak.'}
                </p>
              </div>
              <div className="inline-flex items-center gap-1 p-1 bg-tp-note border border-tp-border rounded-xl self-start sm:self-auto shrink-0">
                {(
                  [
                    { id: 'ALL', label: 'Semua' },
                    { id: 'Hama', label: 'Hama' },
                    { id: 'Penyakit', label: 'Penyakit' },
                    { id: 'Vertebrata', label: 'Tikus' },
                  ] as Array<{ id: HamaCategoryFilter; label: string }>
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onChangeCategoryFilter(f.id)}
                    className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors ${
                      categoryFilter === f.id
                        ? 'bg-tp-primary text-white'
                        : 'text-tp-muted hover:text-tp-ink'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="genz-tile-scroll flex gap-2.5 overflow-x-auto pb-1">
              {visibleEntries.map(([id, item]) => {
                const selected = id === activeId;
                const itemCheckedCount = cardsDraft[id]?.checked?.length ?? 0;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onChangeExpanded(id)}
                    aria-pressed={selected}
                    className={`genz-pressable group relative shrink-0 w-[132px] sm:w-[152px] aspect-[4/3] rounded-2xl overflow-hidden border-2 text-left focus-visible:outline-offset-2 ${
                      selected
                        ? 'border-tp-primary-text ring-2 ring-tp-primary/30'
                        : 'border-tp-border hover:border-tp-primary-border'
                    }`}
                  >
                    <DiagnosticImage
                      src={item.img}
                      diagramId={item.diagramId}
                      alt={`Ilustrasi ${item.name}`}
                      className={`w-full h-full object-cover ${item.imgPositionClass ?? 'object-center'} transition-transform duration-200 group-hover:scale-[1.04]`}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                    <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1">
                      <span className="text-[10px] font-bold text-white/95 drop-shadow">
                        {item.cat}
                      </span>
                      {itemCheckedCount > 0 && (
                        <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-tp-primary text-white tabular-nums">
                          {itemCheckedCount}
                        </span>
                      )}
                    </div>
                    <div className="absolute bottom-2 left-2 right-2">
                      <div className="text-[11px] sm:text-xs font-bold text-white leading-tight line-clamp-2 drop-shadow">
                        {item.name}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2-Column Bento Inspection Deck */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Left Specimen Hero Card */}
            <article className="lg:col-span-5 genz-surface overflow-hidden flex flex-col">
              <button
                type="button"
                onClick={() => setZoomOptId(activeId)}
                className="group relative block w-full overflow-hidden bg-tp-note text-left aspect-[16/11] shrink-0"
                aria-label={`Perbesar foto ${card.name}`}
              >
                <DiagnosticImage
                  src={card.img}
                  diagramId={card.diagramId}
                  alt={`Visual ${card.name}`}
                  className={`w-full h-full object-cover ${card.imgPositionClass ?? 'object-center'} transition-transform duration-200 group-hover:scale-[1.03]`}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                <span className="absolute top-3 right-3 px-2.5 py-1 rounded-xl bg-black/60 backdrop-blur-xs text-white text-[11px] font-bold inline-flex items-center gap-1">
                  <Maximize2 className="w-3 h-3" aria-hidden="true" />
                  <span>Perbesar</span>
                </span>
                <div className="absolute bottom-3 left-4 right-4 text-white space-y-0.5">
                  <div className="text-[11px] font-mono font-bold text-teal-200 tracking-wide">
                    {card.cat} · {card.part}
                    {isExpert ? ` · ${activeTreatment.badge}` : ''}
                  </div>
                  <h3 className="font-display text-xl sm:text-2xl font-extrabold leading-tight">
                    {card.name}
                  </h3>
                </div>
              </button>

              <div className="p-4 sm:p-5 space-y-3.5 flex-1 flex flex-col justify-between text-xs sm:text-sm">
                <div className="space-y-3">
                  <div>
                    <div className="text-[11px] font-bold text-tp-primary-text mb-1">
                      Ciri &amp; pembeda
                    </div>
                    <p className="text-tp-ink/95 leading-relaxed">{card.diff}</p>
                  </div>
                  <div className="pt-3 border-t border-tp-border">
                    <div className="text-[11px] font-bold text-tp-muted mb-1">
                      Penanganan awal
                    </div>
                    <p className="text-tp-muted leading-relaxed">{card.action}</p>
                  </div>
                </div>

                {isExpert && (
                  <div className="pt-3 border-t border-tp-border text-xs text-tp-muted space-y-1">
                    <div>
                      <strong className="text-tp-ink">Catatan:</strong> {card.notes}
                    </div>
                    <div>
                      <strong className="text-tp-ink">Bahan aktif:</strong> {card.chem}
                    </div>
                  </div>
                )}
              </div>
            </article>

            {/* Right Interactive Checklist & Action Deck */}
            <div className="lg:col-span-7 genz-surface p-4 sm:p-5 space-y-4">
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-display text-base sm:text-lg font-extrabold text-tp-ink tracking-tight">
                    {isExpert ? 'Cek Gejala & Gerbang PHT' : 'Centang Tanda di Kebun'}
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
                {card.checks.map((chk, origIndex) => {
                  if (!isExpert && chk.expert) return null;
                  const isChecked = checkedIndices.includes(origIndex);
                  const isRequiredSign = card.requiredAny.includes(origIndex);
                  return (
                    <label
                      key={`${activeId}-${origIndex}`}
                      className={`genz-pressable flex items-start gap-3 min-h-[48px] px-3.5 py-2.5 rounded-xl border cursor-pointer ${
                        isChecked
                          ? 'bg-tp-primary-soft border-tp-primary-text'
                          : 'bg-tp-note/70 border-tp-border hover:border-tp-primary-border'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => handleToggleCheck(activeId, origIndex)}
                        className="w-4 h-4 mt-0.5 shrink-0 accent-tp-primary"
                      />
                      <span className="text-xs sm:text-sm text-tp-ink leading-snug min-w-0 flex-1 break-words">
                        <span className="font-semibold">{chk.t}</span>
                        {isRequiredSign && (
                          <span className="ml-1.5 text-[11px] font-bold text-tp-accent-icon">
                            · Kunci
                          </span>
                        )}
                      </span>
                      {isExpert && (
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
                {evalResult.chemicalUnlocked ? (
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
                <div
                  className={`p-2.5 rounded-xl border text-xs font-semibold leading-relaxed ${
                    evalResult.chemicalUnlocked
                      ? 'bg-tp-primary-soft border-tp-primary-border text-tp-primary-text'
                      : 'bg-tp-danger-soft border-tp-danger-border text-tp-danger-text'
                  }`}
                >
                  <strong>{isExpert ? 'Gerbang kimiawi:' : 'Izin semprot obat:'}</strong>{' '}
                  {evalResult.chemicalUnlocked
                    ? isExpert
                      ? 'Terbuka sesuai ambang & rotasi IRAC/FRAC.'
                      : 'Boleh pakai obat sesuai takaran di bawah. Ganti jenis obat tiap musim.'
                    : isExpert
                      ? 'Terkunci. Lakukan sensus 20 tanaman, mekanis/sanitasi, atau hayati terlebih dahulu.'
                      : 'Tahan dulu semprot obat. Cek 20 tanaman acak dan bersihkan kebun dulu.'}
                </div>

                <div className="rounded-xl bg-tp-note/70 border border-tp-border overflow-hidden">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenStepsByCard((prev) => ({ ...prev, [activeId]: !prev[activeId] }))
                    }
                    aria-expanded={isStepsOpen}
                    className="w-full min-h-[44px] px-3.5 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-tp-note transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <ShieldAlert className="w-4 h-4 text-tp-primary-text shrink-0" aria-hidden="true" />
                      <span className="text-xs sm:text-sm font-extrabold text-tp-ink truncate">
                        {isExpert ? 'Protokol 4 Langkah PHT & PHI' : 'Langkah Penanganan Aman'}
                      </span>
                    </div>
                    {isStepsOpen ? (
                      <ChevronUp className="w-4 h-4 text-tp-primary-text shrink-0" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-tp-primary-text shrink-0" aria-hidden="true" />
                    )}
                  </button>

                  {isStepsOpen && (
                    <div className="px-3.5 pb-3.5 pt-2.5 border-t border-tp-border space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {[
                          { num: '1', label: isExpert ? 'Ambang Ekonomi' : 'Batas Mulai Semprot', value: activeTreatment.threshold },
                          { num: '2', label: isExpert ? 'Langkah Pertama' : 'Langkah Cepat', value: activeTreatment.firstAction },
                          { num: '3', label: isExpert ? 'Hayati / Kultural' : 'Cara Alami', value: activeTreatment.bio },
                          { num: '4', label: isExpert ? 'Rotasi IRAC/FRAC' : 'Ganti Obat', value: activeTreatment.rotation },
                        ].map((st) => (
                          <div key={st.num} className="rounded-lg bg-tp-surface border border-tp-border p-2.5 text-xs space-y-0.5">
                            <div className="font-extrabold text-tp-primary-text">
                              {st.num}. {st.label}
                            </div>
                            <p className="text-tp-ink/90 leading-relaxed">{st.value}</p>
                          </div>
                        ))}
                      </div>
                      <div className="rounded-lg bg-tp-danger-soft border border-tp-danger-border p-2.5 text-xs text-tp-danger-text">
                        <strong>{isExpert ? 'Keamanan & PHI:' : 'Keselamatan & Jarak Panen:'}</strong> {activeTreatment.safety}
                      </div>
                    </div>
                  )}
                </div>

                <ChemicalOptionList
                  key={`opt-chem-gz-${activeId}-${mode}`}
                  title={
                    isExpert
                      ? `Pilihan Produk, Dosis & Rotasi — ${activeTreatment.name}`
                      : `Pilihan Obat di Kios & Takaran — ${activeTreatment.name}`
                  }
                  subtitle={
                    isExpert
                      ? 'Gunakan bergantian antar-golongan IRAC/FRAC sesuai ambang PHT.'
                      : 'Pakai bergantian tiap musim supaya hama/penyakit tidak kebal.'
                  }
                  options={activeTreatment.chemicalOptions}
                  gateLocked={!evalResult.chemicalUnlocked}
                  mode={mode}
                  collapsible
                  defaultOpen={false}
                  onApplySprayPreset={onApplySprayPreset}
                />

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
                </div>

                {gpsNotice && <p className="text-[11px] text-tp-muted">{gpsNotice}</p>}
                {photoError && <p className="text-xs font-semibold text-tp-danger-text">{photoError}</p>}

                {isValidFieldPhotoUrl(localPhoto) && (
                  <div className="flex items-center gap-2.5 p-2 rounded-xl bg-tp-note border border-tp-border">
                    <img
                      src={localPhoto}
                      alt={`Foto bukti lapangan ${card.name}`}
                      className="w-12 h-12 object-cover rounded-lg border border-tp-border-strong shrink-0"
                    />
                    <div className="min-w-0 flex-1 text-[11px] text-tp-muted">
                      Foto bukti tersimpan lokal di perangkat ini.
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemovePhoto(activeId)}
                      aria-label={`Hapus foto bukti OPT ${card.name}`}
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
                        ? 'Catatan pengamatan (mis. 5 dari 20 tanaman)'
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
        </>
      ) : (
      <>
      {/* Compact Top Bar: Mode Switch & Threshold Reminder */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-tp-surface border border-tp-border rounded-2xl px-4 py-3">
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-wider text-tp-accent-icon">
            {isExpert
              ? 'Skrining PHT · 11 OPT Utama Jagung'
              : 'Cek Kebun · 11 Hama, Penyakit & Tikus'}
          </div>
          <p className="text-xs text-tp-muted mt-0.5">
            {isExpert
              ? 'Bulai wajib roguing · FAW ambang ≥ 20% sensus pola W.'
              : 'Penting: Jagung kena Bulai wajib dicabut! Ulat Grayak disemprot bila ≥ 4 dari 20 tanaman rusak.'}
          </p>
        </div>

        <div
          role="group"
          aria-label="Mode tampilan hama dan penyakit"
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
        {/* Left Column: Compact Selector List + AI Photo Screening */}
        <div className="lg:col-span-4 space-y-4">
          <section
            aria-label="Daftar OPT Utama Jagung"
            className="bg-tp-surface rounded-2xl border border-tp-border overflow-hidden"
          >
            <div className="p-3.5 border-b border-tp-border space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-tp-ink">
                  {isExpert
                    ? `Daftar OPT Utama (${optEntries.length})`
                    : `Pilih Hama / Penyakit (${optEntries.length})`}
                </h2>
              </div>
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    { id: 'ALL', label: 'Semua' },
                    { id: 'Hama', label: 'Hama' },
                    { id: 'Penyakit', label: 'Penyakit' },
                    { id: 'Vertebrata', label: 'Tikus' },
                  ] as Array<{ id: HamaCategoryFilter; label: string }>
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onChangeCategoryFilter(f.id)}
                    className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-bold border transition-colors ${
                      categoryFilter === f.id
                        ? 'bg-tp-accent border-tp-accent text-white'
                        : 'bg-tp-note border-tp-border text-tp-muted hover:border-tp-accent-border'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-2 space-y-1 max-h-[380px] overflow-y-auto">
              {visibleEntries.map(([id, item]) => {
                const selected = id === activeId;
                const itemCheckedCount = cardsDraft[id]?.checked?.length ?? 0;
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
                      src={item.img}
                      diagramId={item.diagramId}
                      alt=""
                      className={`w-11 h-11 rounded-lg object-cover shrink-0 border border-tp-border ${item.imgPositionClass ?? 'object-center'}`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-extrabold text-tp-ink truncate">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-tp-muted truncate">
                        {item.cat} · {item.part}
                      </div>
                    </div>
                    {itemCheckedCount > 0 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-tp-primary text-white tabular-nums shrink-0">
                        {itemCheckedCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {aiScreeningSlot}
        </div>

        {/* Right Column: Active Detail Card */}
        <article className="lg:col-span-8 bg-tp-surface rounded-2xl border border-tp-border p-4 sm:p-5 space-y-4">
          {/* Header Split: Info Left + Enlargeable Photo Right */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-tp-border">
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span
                  className={`font-extrabold px-2 py-0.5 rounded-md ${
                    card.cat === 'Penyakit'
                      ? 'bg-tp-danger-soft text-tp-danger-text'
                      : card.cat === 'Vertebrata'
                        ? 'bg-tp-accent-soft text-tp-accent-text'
                        : 'bg-tp-primary-soft text-tp-primary-text'
                  }`}
                >
                  {card.cat}
                </span>
                <span className="text-tp-muted font-semibold">
                  {card.part}
                </span>
                {isExpert && (
                  <span className="font-mono text-[11px] font-bold text-tp-primary-text">
                    · {activeTreatment.badge}
                  </span>
                )}
              </div>

              <h3 className="text-lg sm:text-xl font-extrabold text-tp-ink leading-snug">
                {card.name}
              </h3>

              <p className="text-xs sm:text-sm text-tp-ink/90 leading-relaxed">
                <strong>Ciri &amp; Pembeda:</strong> {card.diff}
              </p>

              <p className="text-xs text-tp-primary-text font-medium leading-relaxed">
                <strong>Penanganan awal:</strong> {card.action}
              </p>
            </div>

            <div className="w-full sm:w-44 md:w-52 shrink-0">
              <button
                type="button"
                onClick={() => setZoomOptId(activeId)}
                className="group relative block w-full overflow-hidden rounded-xl border border-tp-border-strong bg-tp-note text-left"
                aria-label={`Perbesar foto ${card.name}`}
              >
                <DiagnosticImage
                  src={card.img}
                  diagramId={card.diagramId}
                  alt={`Visual ${card.name}`}
                  className={`w-full aspect-[4/3] object-cover ${card.imgPositionClass ?? 'object-center'} transition-transform group-hover:scale-[1.03]`}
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
                {isExpert ? '1. Diagnosis Bertahap & Gerbang PHT' : '1. Cek Tanda di Kebun'}
              </h4>
              <span className="text-[11px] font-semibold text-tp-muted">
                {isExpert
                  ? `Tercentang: ${checkedIndices.length} · Skor ${evalResult.score}/${evalResult.threshold}`
                  : `Tercentang: ${checkedIndices.length} tanda`}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {card.checks.map((chk, origIndex) => {
                if (!isExpert && chk.expert) return null;
                const isChecked = checkedIndices.includes(origIndex);
                const isRequiredSign = card.requiredAny.includes(origIndex);
                return (
                  <label
                    key={`${activeId}-${origIndex}`}
                    className={`flex items-start gap-2.5 min-h-[42px] px-3 py-2 rounded-xl border cursor-pointer transition-colors ${
                      isChecked
                        ? 'bg-tp-primary-soft border-tp-primary-text'
                        : 'bg-tp-surface border-tp-border hover:border-tp-accent-border'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => handleToggleCheck(activeId, origIndex)}
                      className="w-4 h-4 mt-0.5 shrink-0 accent-tp-primary"
                    />
                    <span className="text-xs sm:text-sm text-tp-ink leading-snug min-w-0 flex-1 break-words">
                      <span className="font-semibold">{chk.t}</span>
                      {isRequiredSign && (
                        <span className="ml-1.5 text-[10px] font-bold text-tp-accent-icon">
                          (Kunci)
                        </span>
                      )}
                    </span>
                    {isExpert && (
                      <span className="text-[11px] font-mono font-bold text-tp-muted shrink-0 tabular-nums">
                        +{chk.w}
                      </span>
                    )}
                  </label>
                );
              })}
            </div>

            {/* Live Status Bar */}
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
              {evalResult.chemicalUnlocked ? (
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

          {/* Box 2: Tindakan Aman / PHT & Field Log */}
          <div className="rounded-xl bg-tp-canvas border border-tp-border p-3.5 sm:p-4 space-y-3">
            <h4 className="text-sm font-extrabold text-tp-ink">
              {isExpert ? '2. Tindakan PHT Prioritas & Catatan Lapangan' : '2. Tindakan Aman & Simpan Catatan'}
            </h4>

            <div
              className={`p-2.5 rounded-xl border text-xs font-semibold leading-relaxed ${
                evalResult.chemicalUnlocked
                  ? 'bg-tp-primary-soft border-tp-primary-border text-tp-primary-text'
                  : 'bg-tp-danger-soft border-tp-danger-border text-tp-danger-text'
              }`}
            >
              <strong>{isExpert ? 'Gerbang kimiawi:' : 'Izin semprot obat:'}</strong>{' '}
              {evalResult.chemicalUnlocked
                ? isExpert
                  ? 'Terbuka sebagai opsi terakhir sesuai ambang & rotasi IRAC/FRAC.'
                  : 'Boleh pakai obat sesuai takaran di bawah. Ganti jenis obat tiap musim.'
                : isExpert
                  ? 'Terkunci. Lakukan sensus 20 tanaman, mekanis/sanitasi, atau hayati terlebih dahulu.'
                  : 'Tahan dulu semprot obat. Cek 20 tanaman acak dan bersihkan kebun dulu.'}
            </div>

            {isExpert && (
              <div className="text-xs text-tp-muted space-y-1 bg-tp-surface border border-tp-border rounded-xl p-3">
                <div>
                  <strong className="text-tp-ink">Catatan teknis:</strong> {card.notes}
                </div>
                <div>
                  <strong className="text-tp-ink">Strategi bahan aktif:</strong> {card.chem}
                </div>
              </div>
            )}

            {/* Collapsible 4-Step PHT Details */}
            <div className="rounded-xl bg-tp-surface border border-tp-border-strong overflow-hidden">
              <button
                type="button"
                onClick={() =>
                  setOpenStepsByCard((prev) => ({ ...prev, [activeId]: !prev[activeId] }))
                }
                aria-expanded={isStepsOpen}
                className="w-full min-h-[44px] px-3.5 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-tp-note transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <ShieldAlert className="w-4 h-4 text-tp-primary-text shrink-0" aria-hidden="true" />
                  <span className="text-xs sm:text-sm font-extrabold text-tp-ink truncate">
                    {isExpert ? 'Protokol 4 Langkah PHT & PHI' : 'Langkah Penanganan Aman & Jarak Panen'}
                  </span>
                </div>
                {isStepsOpen ? (
                  <ChevronUp className="w-4 h-4 text-tp-primary-text shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-tp-primary-text shrink-0" aria-hidden="true" />
                )}
              </button>

              {isStepsOpen && (
                <div className="px-3.5 pb-3.5 pt-2.5 border-t border-tp-border space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {[
                      { num: '1', label: isExpert ? 'Ambang Ekonomi' : 'Batas Mulai Semprot', value: activeTreatment.threshold },
                      { num: '2', label: isExpert ? 'Langkah Pertama' : 'Langkah Cepat', value: activeTreatment.firstAction },
                      { num: '3', label: isExpert ? 'Hayati / Kultural' : 'Cara Alami', value: activeTreatment.bio },
                      { num: '4', label: isExpert ? 'Rotasi IRAC/FRAC' : 'Ganti Obat', value: activeTreatment.rotation },
                    ].map((st) => (
                      <div key={st.num} className="rounded-lg bg-tp-note border border-tp-border p-2.5 text-xs space-y-0.5">
                        <div className="font-extrabold text-tp-primary-text">
                          {st.num}. {st.label}
                        </div>
                        <p className="text-tp-ink/90 leading-relaxed">{st.value}</p>
                      </div>
                    ))}
                  </div>
                  <div className="rounded-lg bg-tp-danger-soft border border-tp-danger-border p-2.5 text-xs text-tp-danger-text">
                    <strong>{isExpert ? 'Keamanan & PHI:' : 'Keselamatan & Jarak Panen:'}</strong> {activeTreatment.safety}
                  </div>
                </div>
              )}
            </div>

            {/* Collapsible Chemical Products */}
            <ChemicalOptionList
              key={`opt-chem-${activeId}-${mode}`}
              title={
                isExpert
                  ? `Pilihan Produk, Dosis & Rotasi — ${activeTreatment.name}`
                  : `Pilihan Obat di Kios, Merek Pengganti & Takaran — ${activeTreatment.name}`
              }
              subtitle={
                isExpert
                  ? 'Gunakan bergantian antar-golongan IRAC/FRAC sesuai ambang PHT.'
                  : 'Pakai bergantian tiap musim supaya hama/penyakit tidak kebal.'
              }
              options={activeTreatment.chemicalOptions}
              gateLocked={!evalResult.chemicalUnlocked}
              mode={mode}
              collapsible
              defaultOpen={false}
              onApplySprayPreset={onApplySprayPreset}
            />

            {/* Compact GPS + Photo + Notes + Save */}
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
                  <span>{localPhoto ? 'Ganti Foto Bukti' : 'Foto Bukti'}</span>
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
                    alt={`Foto bukti lapangan ${card.name}`}
                    className="w-12 h-12 object-cover rounded-lg border border-tp-border-strong shrink-0"
                  />
                  <div className="min-w-0 flex-1 text-[11px] text-tp-muted">
                    Foto bukti tersimpan lokal di perangkat ini.
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemovePhoto(activeId)}
                    aria-label={`Hapus foto bukti OPT ${card.name}`}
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
                      ? `Catatan pengamatan (mis. 5 dari 20 tanaman sampel pola W)`
                      : `Catatan singkat kebun (cth: 5 dari 20 batang pucuk rusak)`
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

      {/* Photo Zoom Lightbox Modal */}
      {zoomedCard && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Foto detail ${zoomedCard.name}`}
          className="fixed inset-0 z-50 bg-black/75 p-4 flex items-center justify-center"
          onClick={() => setZoomOptId(null)}
        >
          <div
            className="bg-tp-surface rounded-2xl max-w-2xl w-full overflow-hidden border border-tp-border"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-tp-border flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h4 className="text-sm font-extrabold text-tp-ink truncate">
                  {zoomedCard.name}
                </h4>
                <p className="text-xs text-tp-muted truncate">
                  {zoomedCard.cat} · {zoomedCard.part}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setZoomOptId(null)}
                aria-label="Tutup pratinjau foto"
                className="min-h-[36px] min-w-[36px] rounded-lg border border-tp-border-strong flex items-center justify-center text-tp-ink hover:bg-tp-note"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 bg-[#131914]">
              <DiagnosticImage
                src={zoomedCard.img}
                diagramId={zoomedCard.diagramId}
                alt={`Foto diperbesar ${zoomedCard.name}`}
                className="w-full max-h-[70vh] object-contain rounded-xl"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
