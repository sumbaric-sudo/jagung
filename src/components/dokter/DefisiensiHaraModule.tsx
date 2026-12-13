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
  FlaskConical,
  Lock,
  MapPin,
  ShieldAlert,
  Trash2,
  Unlock,
} from 'lucide-react';
import {
  DOKTER_JAGUNG_REFERENCES,
  EAR_LEAF_SAMPLING_PROTOCOL,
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
      {/* Compact Header & Inline Mode Switch */}
      <section className="bg-white rounded-2xl border border-[#E5E2D9] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#B45309]">
            <span>Diagnosis Bertahap Inline · 7 Hara Utama Jagung</span>
          </div>
          <h2 className="text-xl font-extrabold text-[#141815]">
            Defisiensi Hara Jagung: Visual &amp; Checklist Per Kartu
          </h2>
          <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
            Buka kartu unsur hara yang sesuai untuk mengisi <strong>Diagnosis Bertahap Sebelum Tindakan Hara</strong> langsung di dalam kartu (ringkas di layar ponsel tanpa perlu gulir jauh ke bawah).
          </p>
        </div>

        <div
          role="group"
          aria-label="Mode tampilan defisiensi hara"
          className="inline-flex flex-wrap sm:flex-nowrap max-w-full bg-[#F4F3EE] border border-[#E5E2D9] rounded-xl p-1 gap-1 shrink-0 self-start"
        >
          <button
            type="button"
            onClick={() => onChangeMode('simple')}
            aria-pressed={mode === 'simple'}
            className={`min-h-[44px] px-4 py-2 text-xs sm:text-sm font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
              mode === 'simple'
                ? 'bg-[#1C5D24] text-white'
                : 'text-[#57534E] hover:bg-[#E5E2D9]/60'
            }`}
          >
            Mode Sederhana
          </button>
          <button
            type="button"
            onClick={() => onChangeMode('expert')}
            aria-pressed={mode === 'expert'}
            className={`min-h-[44px] px-4 py-2 text-xs sm:text-sm font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
              mode === 'expert'
                ? 'bg-[#1C5D24] text-white'
                : 'text-[#57534E] hover:bg-[#E5E2D9]/60'
            }`}
          >
            Mode Pakar (Ear Leaf/BWD)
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

            return (
              <article
                key={id}
                className={`bg-white rounded-2xl border-[1.5px] overflow-hidden flex flex-col transition-all ${
                  isExpanded
                    ? 'md:col-span-2 xl:col-span-3 border-[#1C5D24] ring-2 ring-[#1C5D24]/15'
                    : 'border-[#E5E2D9] hover:border-[#B45309]/60'
                }`}
              >
                {/* Card Header Summary + Visual */}
                <div className={`grid ${isExpanded ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1'}`}>
                  <div
                    className={`p-2.5 bg-[#F4F3EE] border-b ${
                      isExpanded ? 'lg:col-span-4 lg:border-b-0 lg:border-r' : ''
                    } border-[#E5E2D9]`}
                  >
                    <DiagnosticImage
                      src={item.img}
                      diagramId={item.diagramId}
                      alt={`Visual defisiensi ${item.name} pada jagung`}
                      className={`w-full ${isExpanded ? 'h-56 lg:h-full lg:min-h-[240px]' : 'h-52'} object-cover ${item.imgPositionClass ?? 'object-center'} rounded-xl`}
                    />
                  </div>

                  <div className={`p-4 space-y-2.5 flex flex-col justify-between ${isExpanded ? 'lg:col-span-8' : ''}`}>
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="text-xs font-bold text-[#1C5D24] min-w-0 break-words">{item.position}</span>
                        <span className="font-mono text-xs font-extrabold px-2.5 py-0.5 rounded-md bg-[#F4F3EE] border border-[#E5E2D9] text-[#1C5D24] shrink-0">
                          Hara {id}
                        </span>
                      </div>

                      <h3 className="text-base sm:text-lg font-extrabold text-[#141815] leading-snug">
                        {item.name}
                      </h3>

                      <p className="text-xs sm:text-sm text-[#141815]/90 leading-relaxed">
                        <strong>Tanda utama:</strong> {item.sign}
                      </p>
                      <p className="text-xs text-[#57534E] leading-relaxed">
                        <strong>Pembeda wajib:</strong> {item.diff}
                      </p>
                      <div className="pt-2 border-t border-[#E5E2D9] text-xs font-semibold text-[#B45309]">
                        {item.critical}
                      </div>
                    </div>

                    <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      {checkedIndices.length > 0 && (
                        <span
                          className={`text-xs font-bold px-2.5 py-1 rounded-md border self-start sm:self-auto ${
                            evalResult.treatmentUnlocked
                              ? 'bg-[#EEF5E9] border-[#1C5D24]/40 text-[#1C5D24]'
                              : 'bg-[#FEF3C7] border-[#D97706]/50 text-[#92400E]'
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
                            ? 'bg-[#F4F3EE] border border-[#E5E2D9] text-[#141815] hover:bg-[#E5E2D9]/60'
                            : 'bg-[#1C5D24] hover:bg-[#2E7D32] text-white'
                        }`}
                      >
                        <span>
                          {isExpanded
                            ? 'Tutup Diagnosis Kartu'
                            : `Buka Diagnosis Bertahap (${id})`}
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
                  <div className="border-t border-[#E5E2D9] bg-[#FAFAF7] p-4 sm:p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E5E2D9]">
                      <div>
                        <h4 className="text-sm sm:text-base font-extrabold text-[#141815]">
                          Diagnosis Bertahap Sebelum Tindakan Hara — {item.name}
                        </h4>
                        <p className="text-xs text-[#57534E]">
                          Centang gejala yang terlihat di petak {block.block_name} &amp; pastikan tidak ada Red Flag sebelum koreksi pupuk.
                        </p>
                      </div>
                      <span className="font-mono text-xs font-bold text-[#1C5D24] bg-[#EEF5E9] px-2.5 py-1 rounded-md self-start">
                        {mode === 'expert' ? 'Mode Pakar Aktif' : 'Mode Sederhana'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                      {/* Left: Nutrient Checkboxes */}
                      <div className="lg:col-span-6 space-y-2.5">
                        {item.checks.map((chk, origIndex) => {
                          if (mode !== 'expert' && chk.expert) return null;
                          const isChecked = checkedIndices.includes(origIndex);
                          return (
                            <label
                              key={`${id}-${origIndex}`}
                              className={`flex items-start gap-3 min-h-[46px] p-3 rounded-xl border-[1.5px] cursor-pointer transition-colors ${
                                isChecked
                                  ? chk.red
                                    ? 'bg-[#FDECEC] border-[#9B2226]'
                                    : 'bg-[#EEF5E9] border-[#1C5D24]'
                                  : 'bg-white border-[#E5E2D9] hover:border-[#B45309]/60'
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
                              <span className="text-xs sm:text-sm text-[#141815] leading-snug min-w-0 flex-1 break-words">
                                <span className="font-semibold block">{chk.t}</span>
                                {chk.red ? (
                                  <span className="text-xs font-bold text-[#9B2226] block mt-1">
                                    Faktor pembeda / Red Flag: tahan pupuk tambahan sebelum penyebab lain disingkirkan.
                                  </span>
                                ) : (
                                  <span className="text-[11px] text-[#57534E] block mt-1 tabular-nums">
                                    {mode === 'expert' ? `Bobot bukti: ${chk.w}` : 'Butir observasi lapangan'}
                                    {chk.confirm ? ' · Konfirmasi BWD/PUTK/riwayat' : ''}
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
                              ? 'bg-[#EEF5E9] border-[#1C5D24] text-[#1C5D24]'
                              : evalResult.tier === 'mid'
                                ? 'bg-[#FEF3C7] border-[#D97706] text-[#92400E]'
                                : 'bg-[#FDECEC] border-[#9B2226] text-[#9B2226]'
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

                        <div className="p-3.5 rounded-xl bg-white border border-[#E5E2D9] space-y-2.5 text-xs sm:text-sm">
                          <div>
                            <strong className="text-[#141815]">Tindakan agronomi aman:</strong>{' '}
                            <span className="text-[#57534E]">{item.action}</span>
                          </div>
                          <div>
                            <strong className="text-[#141815]">Sampling &amp; BWD/PUTK:</strong>{' '}
                            <span className="text-[#57534E]">{item.sampling}</span>
                          </div>
                          {mode === 'expert' && (
                            <div className="p-2.5 rounded-lg bg-[#F4F3EE] border border-[#E5E2D9] text-xs text-[#141815] space-y-1">
                              <div>
                                <strong>Mobilitas:</strong> {item.mobility}
                              </div>
                              <div>
                                <strong>Catatan pakar:</strong> {item.expertExtra}
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="p-3.5 rounded-xl bg-white border border-[#E5E2D9] space-y-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleCaptureLiveGps(id)}
                              disabled={gpsLoadingId === id}
                              className={`min-h-[42px] px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 max-w-full text-left ${
                                hasGps
                                  ? 'bg-[#1C5D24] border-[#1C5D24] text-white'
                                  : 'bg-[#FAFAF7] border-[#E5E2D9] text-[#141815] hover:bg-[#F4F3EE]'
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

                            <label className="min-h-[42px] px-3 py-1.5 rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] hover:bg-[#F4F3EE] text-xs font-bold text-[#141815] flex items-center gap-1.5 cursor-pointer">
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
                              className="min-h-[42px] px-3 py-1.5 rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] hover:bg-[#F4F3EE] text-xs font-bold text-[#141815] flex items-center gap-1.5"
                            >
                              <span>Cek Silang OPT</span>
                              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                            </button>
                          </div>

                          {gpsNotice && (
                            <p className="text-[11px] font-medium text-[#57534E]">{gpsNotice}</p>
                          )}

                          {photoError && (
                            <p className="text-xs font-semibold text-[#9B2226]">{photoError}</p>
                          )}

                          {isValidFieldPhotoUrl(localPhoto) && (
                            <div className="flex items-center gap-3 p-2 rounded-xl bg-[#FAFAF7] border border-[#E5E2D9]">
                              <img
                                src={localPhoto}
                                alt={`Foto bukti lapangan hara ${id}`}
                                className="w-16 h-16 object-cover rounded-lg border border-[#D6D2C5] shrink-0"
                              />
                              <div className="min-w-0 flex-1 text-[11px] text-[#57534E]">
                                Foto bukti tersimpan aman di perangkat (terkompresi, tidak membebani kuota cloud).
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRemovePhoto(id)}
                                aria-label={`Hapus foto bukti hara ${id}`}
                                className="min-h-[34px] min-w-[34px] rounded-lg border border-[#E5E2D9] hover:bg-[#FDECEC] text-[#9B2226] flex items-center justify-center shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          )}

                          <input
                            type="text"
                            value={notes}
                            onChange={(e) => onUpdateCardDraft(id, { notes: e.target.value })}
                            placeholder={`Catatan lapangan ${item.name} (mis. BWD skor 3,1 di baris tengah)`}
                            className="w-full min-h-[42px] px-3 py-1.5 rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] text-xs sm:text-sm"
                          />

                          <button
                            type="button"
                            onClick={() => handleSaveToFieldLog(id)}
                            disabled={checkedIndices.length === 0}
                            className="w-full min-h-[46px] px-4 py-2 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2"
                          >
                            <CalendarClock className="w-4 h-4 shrink-0" />
                            <span>Simpan Skrining {id} ke Field Log Petak</span>
                          </button>

                          {savedMsg && (
                            <div className="p-2.5 rounded-xl bg-[#EEF5E9] border border-[#1C5D24]/40 text-xs font-bold text-[#1C5D24] flex items-center gap-2">
                              <CheckCircle2 className="w-4 h-4 shrink-0" />
                              <span>{savedMsg}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Ear Leaf Sampling & BWD/PUTK Protocol */}
      <section className="bg-white rounded-2xl border border-[#E5E2D9] p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2 text-[#141815]">
          <FlaskConical className="w-5 h-5 text-[#1C5D24] shrink-0" aria-hidden="true" />
          <h3 className="text-base sm:text-lg font-extrabold">
            Protokol Uji Daun Tongkol (Ear Leaf R1), BWD &amp; PUTK
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {visibleSamplingSteps.map((st) => (
            <div key={st.title} className="p-4 rounded-xl bg-[#F4F3EE] border border-[#E5E2D9] space-y-1.5">
              <h4 className="text-sm font-extrabold text-[#1C5D24]">{st.title}</h4>
              <p className="text-xs text-[#57534E] leading-relaxed">{st.detail}</p>
            </div>
          ))}
        </div>

        <div className="p-3.5 rounded-xl bg-[#FDECEC] border border-[#9B2226]/30 text-xs sm:text-sm text-[#9B2226] flex items-start gap-2.5">
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <strong>Peringatan Hara Mikro (Zn &amp; Boron):</strong> Margin aman Boron sangat sempit. Jangan mengaplikasikan Borat berlebihan atau mencampur kering ZnSO₄ dengan Urea/Dolomit.
          </div>
        </div>
      </section>

      {/* Referensi */}
      <section className="bg-white rounded-2xl border border-[#E5E2D9] p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2 text-[#141815]">
          <BookOpen className="w-5 h-5 text-[#1C5D24]" aria-hidden="true" />
          <h3 className="text-base font-extrabold">Referensi Teknis Agronomi Jagung</h3>
        </div>
        <ol className="list-decimal list-inside space-y-1.5 text-xs sm:text-sm text-[#57534E]">
          {DOKTER_JAGUNG_REFERENCES.map((ref, idx) => (
            <li key={idx}>
              <strong className="text-[#141815]">{ref.source}</strong> ({ref.year}) — {ref.topic}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
};
