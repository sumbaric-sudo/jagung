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
  ShieldAlert,
  Trash2,
  Unlock,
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

  const isExpert = mode === 'expert';
  const getDraftPhotoKey = (optId: OptConditionId) => `draft-${block.id}-hama-${optId}`;

  const visibleEntries = useMemo(
    () =>
      categoryFilter === 'ALL'
        ? optEntries
        : optEntries.filter(([, card]) => card.cat === categoryFilter),
    [optEntries, categoryFilter]
  );

  const toggleExpandOpt = (id: OptConditionId) => {
    onChangeExpanded(expandedOpt === id ? null : id);
  };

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
    const draft = cardsDraft[optId];
    const checkedIndices = draft?.checked ?? [];
    const evalResult = evaluateOptScreening(optId, checkedIndices, mode);
    const base = mapOptToReportBase(optId);
    const today = new Date().toISOString().slice(0, 10);
    const recheckDate = addDaysToIsoDate(today, 7);
    const photoCoords = draft?.gps;
    const draftPhotoKey = getDraftPhotoKey(optId);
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
      differential_checks_verified: checkedIndices.map((idx) => `opt_${optId}_${idx}`),
      evidence_score: evalResult.evidencePercent,
      gate_tier: evalResult.gateTier,
      recheck_date: recheckDate,
      source_module: 'hama',
      condition_code: optId,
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
          [optId]: migrateRes.error || 'Foto lokal gagal ditautkan ke laporan Field Log.',
        }));
        photoNotice = ' Catatan: foto lokal gagal ditautkan karena keterbatasan penyimpanan browser.';
      }
    }
    onUpdateCardDraft(optId, { hasPhoto: false });

    setSavedMsgByCard((prev) => ({
      ...prev,
      [optId]: `Tersimpan ke Field Log (${evalResult.status}). Evaluasi ulang PHT pada ${recheckDate} (7 hari).${photoNotice}`,
    }));
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <section className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl min-w-0">
            <div className="text-xs font-bold uppercase tracking-wider text-[#B45309] dark:text-[#FBBF24]">
              {isExpert
                ? 'Skrining Inline PHT · 11 OPT Utama Jagung'
                : 'Cek Kebun · 11 Hama, Penyakit & Tikus'}
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#141815] dark:text-[#F1F5F1] leading-snug">
              {isExpert
                ? 'Hama, Penyakit & Tikus Kebun (Checklist Per Kartu)'
                : 'Cek Hama, Penyakit & Tikus Kebun'}
            </h2>
            <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A4B2A6] leading-relaxed">
              {isExpert ? (
                <>
                  Pilih kartu OPT di bawah untuk membuka <strong>Checklist Verifikasi &amp; Gerbang Kimiawi PHT</strong> serta <strong>Protokol Produk (Merek Dagang, Dosis, Takaran sdm/sdt/Tutup Botol, &amp; Rotasi IRAC/FRAC)</strong> langsung di dalam kartu masing-masing.
                </>
              ) : (
                <>
                  Pilih gambar yang paling mirip dengan kerusakan di kebun Bapak/Ibu. Centang tanda yang terlihat untuk melihat <strong>cara atasi, nama obat di kios, merek pengganti, dan takaran sendok / tutup botolnya</strong>.
                </>
              )}
            </p>
          </div>

          <div
            role="group"
            aria-label="Mode tampilan hama dan penyakit"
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
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#E5E2D9] dark:border-[#27332A]">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'ALL', label: `Semua (${optEntries.length})` },
                { id: 'Hama', label: isExpert ? 'Hama Serangga (4)' : 'Ulat & Serangga (4)' },
                { id: 'Penyakit', label: isExpert ? 'Penyakit Jamur (6)' : 'Penyakit Daun/Batang (6)' },
                { id: 'Vertebrata', label: isExpert ? 'Vertebrata / Tikus (1)' : 'Tikus (1)' },
              ] as Array<{ id: HamaCategoryFilter; label: string }>
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => onChangeCategoryFilter(f.id)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                  categoryFilter === f.id
                    ? 'bg-[#B45309] dark:bg-[#D97706] border-[#B45309] dark:border-[#D97706] text-white'
                    : 'bg-[#F4F3EE] dark:bg-[#1C251E] border-[#E5E2D9] dark:border-[#27332A] text-[#57534E] dark:text-[#A4B2A6] hover:border-[#B45309]/50 dark:hover:border-[#D97706]/60'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <span className="text-xs font-semibold text-[#92400E] dark:text-[#FCD34D] bg-[#FEF3C7] dark:bg-[#2B200B] border border-[#D97706]/40 dark:border-[#785315] px-3 py-1.5 rounded-lg">
            {isExpert
              ? 'Bulai wajib roguing · FAW ambang ≥ 20% sensus pola W'
              : 'Penting: Jagung kena Bulai wajib dicabut! Ulat Grayak disemprot bila ≥ 4 dari 20 tanaman rusak.'}
          </span>
        </div>
      </section>

      {/* 11 Corn OPT Cards with Embedded Per-Card PHT Verification & Protocol */}
      <section aria-label="Galeri Visual & PHT 11 OPT Jagung">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
          {visibleEntries.map(([id, card]) => {
            const isExpanded = expandedOpt === id;
            const draft = cardsDraft[id];
            const checkedIndices = draft?.checked ?? [];
            const evalResult = evaluateOptScreening(id, checkedIndices, mode);
            const activeTreatment = getOptTreatmentCard(id);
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
                className={`bg-white dark:bg-[#161D17] rounded-2xl border-[1.5px] overflow-hidden flex flex-col transition-all ${
                  isExpanded
                    ? 'md:col-span-2 xl:col-span-3 border-[#1C5D24] dark:border-[#6EE07E] ring-2 ring-[#1C5D24]/15 dark:ring-[#6EE07E]/15'
                    : 'border-[#E5E2D9] dark:border-[#27332A] hover:border-[#B45309]/60 dark:hover:border-[#D97706]/60'
                }`}
              >
                {/* Top Visual + Key Diagnostic Identity */}
                <div className={`grid ${isExpanded ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1'}`}>
                  <div
                    className={`p-2.5 bg-[#F4F3EE] dark:bg-[#131914] border-b ${
                      isExpanded ? 'lg:col-span-4 lg:border-b-0 lg:border-r' : ''
                    } border-[#E5E2D9] dark:border-[#27332A]`}
                  >
                    <DiagnosticImage
                      src={card.img}
                      diagramId={card.diagramId}
                      alt={`Visual ${card.name}`}
                      className={`w-full ${isExpanded ? 'h-56 lg:h-full lg:min-h-[240px]' : 'h-52'} object-cover ${card.imgPositionClass ?? 'object-center'} rounded-xl`}
                    />
                  </div>

                  <div className={`p-4 space-y-2.5 flex flex-col justify-between min-w-0 ${isExpanded ? 'lg:col-span-8' : ''}`}>
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span
                          className={`text-xs font-extrabold px-2 py-0.5 rounded-md shrink-0 ${
                            card.cat === 'Penyakit'
                              ? 'bg-[#FDECEC] dark:bg-[#2E1517] text-[#9B2226] dark:text-[#FCA5A5]'
                              : card.cat === 'Vertebrata'
                                ? 'bg-[#FEF3C7] dark:bg-[#2B200B] text-[#B45309] dark:text-[#FCD34D]'
                                : 'bg-[#EEF5E9] dark:bg-[#142618] text-[#1C5D24] dark:text-[#6EE07E]'
                          }`}
                        >
                          {card.cat}
                        </span>
                        <span className="text-[11px] font-semibold text-[#57534E] dark:text-[#A4B2A6] text-left sm:text-right min-w-0 break-words">
                          {card.part}
                        </span>
                      </div>

                      <h3 className="text-base sm:text-lg font-extrabold text-[#141815] dark:text-[#F1F5F1] leading-snug">
                        {card.name}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#141815]/90 dark:text-[#D5DFD6] leading-relaxed">
                        <strong>Pembeda:</strong> {card.diff}
                      </p>
                      <p className="pt-2 border-t border-[#E5E2D9] dark:border-[#27332A] text-xs text-[#1C5D24] dark:text-[#6EE07E] leading-relaxed">
                        <strong>Penanganan awal:</strong> {card.action}
                      </p>
                    </div>

                    <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      {checkedIndices.length > 0 && (
                        <span
                          className={`text-xs font-bold px-2.5 py-1 rounded-md border self-start sm:self-auto ${
                            evalResult.chemicalUnlocked
                              ? 'bg-[#EEF5E9] dark:bg-[#142618] border-[#1C5D24]/40 dark:border-[#2C5B35] text-[#1C5D24] dark:text-[#6EE07E]'
                              : 'bg-[#FEF3C7] dark:bg-[#2B200B] border-[#D97706]/50 dark:border-[#785315] text-[#92400E] dark:text-[#FCD34D]'
                          }`}
                        >
                          {isExpert
                            ? `${checkedIndices.length} ceklis · Skor ${evalResult.score}/${evalResult.threshold}`
                            : `${checkedIndices.length} tanda · ${evalResult.status}`}
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => toggleExpandOpt(id)}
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
                              ? 'Tutup Verifikasi PHT'
                              : 'Tutup Kartu'
                            : isExpert
                              ? 'Checklist, Dosis & PHT'
                              : 'Periksa Tanda & Obat'}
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

                {/* Inline Expandable Verification Checklist + Chemical Gate + PHT Protocol */}
                {isExpanded && (
                  <div className="border-t border-[#E5E2D9] dark:border-[#27332A] bg-[#FAFAF7] dark:bg-[#101611] p-4 sm:p-5 space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E5E2D9] dark:border-[#27332A]">
                      <div className="min-w-0">
                        <h4 className="text-sm sm:text-base font-extrabold text-[#141815] dark:text-[#F1F5F1]">
                          {isExpert
                            ? `Checklist Verifikasi & Gerbang Kimiawi PHT — ${card.name}`
                            : `Periksa Tanda & Cara Atasi — ${card.name}`}
                        </h4>
                        <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A4B2A6] mt-0.5">
                          {isExpert
                            ? 'Opsi kimiawi (IRAC / FRAC) hanya dianjurkan bila bukti tanda kunci & ambang sensus 20 tanaman terpenuhi.'
                            : 'Centang tanda yang benar-benar terlihat di kebun Bapak/Ibu sebelum membeli atau menyemprot obat.'}
                        </p>
                      </div>
                      {isExpert && (
                        <span className="font-mono text-xs font-bold text-[#1C5D24] dark:text-[#6EE07E] bg-[#EEF5E9] dark:bg-[#142618] border border-[#1C5D24]/20 dark:border-[#2C5B35] px-2.5 py-1 rounded-md self-start shrink-0">
                          {activeTreatment.badge}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                      {/* Left: Checkboxes */}
                      <div className="lg:col-span-6 space-y-2.5">
                        {card.checks.map((chk, origIndex) => {
                          if (!isExpert && chk.expert) return null;
                          const isChecked = checkedIndices.includes(origIndex);
                          const isRequiredSign = card.requiredAny.includes(origIndex);
                          return (
                            <label
                              key={`${id}-${origIndex}`}
                              className={`flex items-start gap-3 min-h-[46px] p-3 rounded-xl border-[1.5px] cursor-pointer transition-colors ${
                                isChecked
                                  ? 'bg-[#EEF5E9] dark:bg-[#142618] border-[#1C5D24] dark:border-[#6EE07E]'
                                  : 'bg-white dark:bg-[#161D17] border-[#E5E2D9] dark:border-[#27332A] hover:border-[#B45309]/60 dark:hover:border-[#D97706]/60'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => handleToggleCheck(id, origIndex)}
                                className="w-5 h-5 mt-0.5 shrink-0 accent-[#1C5D24]"
                              />
                              <span className="text-xs sm:text-sm text-[#141815] dark:text-[#F1F5F1] leading-snug min-w-0 flex-1 break-words">
                                <span className="font-semibold block">{chk.t}</span>
                                <span className="text-[11px] text-[#57534E] dark:text-[#A4B2A6] block mt-1 tabular-nums">
                                  {isExpert
                                    ? `Bobot bukti: ${chk.w}${isRequiredSign ? ' · Tanda kunci wajib' : ''}`
                                    : isRequiredSign
                                      ? 'Tanda utama (wajib terlihat)'
                                      : 'Tanda pendukung di kebun'}
                                </span>
                              </span>
                            </label>
                          );
                        })}
                      </div>

                      {/* Right: Live Result, Gate Status & Save Log */}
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
                              {evalResult.chemicalUnlocked ? (
                                <Unlock className="w-5 h-5 shrink-0" />
                              ) : evalResult.tier === 'mid' ? (
                                <AlertTriangle className="w-5 h-5 shrink-0" />
                              ) : (
                                <Lock className="w-5 h-5 shrink-0" />
                              )}
                              <div className="min-w-0">
                                <div className="text-sm font-extrabold break-words">{evalResult.status}</div>
                                <div className="text-xs font-semibold break-words">{card.name}</div>
                              </div>
                            </div>
                            {isExpert && (
                              <div className="text-right tabular-nums shrink-0">
                                <div className="text-[10px] font-bold uppercase">Skor / Ambang</div>
                                <div className="font-mono text-lg font-extrabold">
                                  {evalResult.score} / {evalResult.threshold}
                                </div>
                              </div>
                            )}
                          </div>
                          <p className="text-xs sm:text-sm font-medium">{evalResult.message}</p>
                        </div>

                        <div
                          className={`p-3.5 rounded-xl border text-xs sm:text-sm font-bold leading-relaxed ${
                            evalResult.chemicalUnlocked
                              ? 'bg-[#EEF5E9] dark:bg-[#142618] border-[#1C5D24] dark:border-[#2C5B35] text-[#1C5D24] dark:text-[#6EE07E]'
                              : 'bg-[#FDECEC] dark:bg-[#2E1517] border-[#9B2226]/50 dark:border-[#7F292E] text-[#9B2226] dark:text-[#FCA5A5]'
                          }`}
                        >
                          <strong>
                            {isExpert ? 'Status gerbang kontrol kimiawi:' : 'Status izin semprot obat:'}
                          </strong>{' '}
                          {evalResult.chemicalUnlocked
                            ? isExpert
                              ? 'Terbuka sebagai opsi terakhir sesuai ambang & rotasi IRAC/FRAC di bawah.'
                              : 'Boleh pakai obat sesuai takaran di bawah. Ganti jenis obat secara bergantian supaya hama/jamur tidak kebal.'
                            : isExpert
                              ? 'Terkunci. Lakukan sensus 20 tanaman, mekanis/sanitasi, atau agens hayati terlebih dahulu.'
                              : 'Tahan dulu semprot obat. Periksa 20 tanaman acak dan lakukan pembersihan kebun atau cara alami dahulu.'}
                        </div>

                        {mode === 'expert' && (
                          <div className="p-3.5 rounded-xl bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A] text-xs text-[#141815] dark:text-[#D5DFD6] leading-relaxed space-y-1">
                            <div>
                              <strong className="text-[#141815] dark:text-[#F1F5F1]">Catatan teknis:</strong> {card.notes}
                            </div>
                            <div>
                              <strong className="text-[#141815] dark:text-[#F1F5F1]">Strategi bahan aktif:</strong> {card.chem}
                            </div>
                          </div>
                        )}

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
                              <span>{localPhoto ? 'Ganti Foto OPT' : 'Foto Bukti OPT'}</span>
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
                                alt={`Foto bukti lapangan OPT ${card.name}`}
                                className="w-16 h-16 object-cover rounded-lg border border-[#D6D2C5] dark:border-[#344438] shrink-0"
                              />
                              <div className="min-w-0 flex-1 text-[11px] text-[#57534E] dark:text-[#A4B2A6]">
                                Foto bukti tersimpan aman di perangkat (terkompresi, tidak membebani kuota cloud).
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRemovePhoto(id)}
                                aria-label={`Hapus foto bukti OPT ${card.name}`}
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
                                ? `Catatan pengamatan ${activeTreatment.name} (mis. 5 dari 20 tanaman sampel pola W)`
                                : `Catatan singkat kebun (contoh: 5 dari 20 batang pucuknya berlubang)`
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
                                ? `Simpan Temuan ${activeTreatment.name} ke Field Log`
                                : `Simpan Catatan ${activeTreatment.name}`}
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

                    {/* Two visually separate collapsible boxes: 1) Langkah Penanganan Aman, 2) Pilihan Obat di Kios */}
                    <div className="space-y-3.5">
                      {/* 1. Standalone Collapsible Safe Handling Steps / PHT Protocol */}
                      {(() => {
                        const isStepsOpen = Boolean(openStepsByCard[id]);
                        return (
                          <div className="rounded-xl bg-white dark:bg-[#161D17] border border-[#D6D2C5] dark:border-[#344438] shadow-xs overflow-hidden">
                            <button
                              type="button"
                              onClick={() =>
                                setOpenStepsByCard((prev) => ({
                                  ...prev,
                                  [id]: !prev[id],
                                }))
                              }
                              aria-expanded={isStepsOpen}
                              className="w-full min-h-[54px] px-3.5 sm:px-4 py-3 text-left flex items-center justify-between gap-3 hover:bg-[#FAFAF7] dark:hover:bg-[#1C251E] transition-colors"
                            >
                              <div className="flex items-start gap-2.5 min-w-0">
                                <ShieldAlert
                                  className="w-4 h-4 text-[#1C5D24] dark:text-[#6EE07E] shrink-0 mt-0.5"
                                  aria-hidden="true"
                                />
                                <div className="min-w-0">
                                  <h5 className="text-sm sm:text-base font-extrabold text-[#141815] dark:text-[#F1F5F1] leading-snug break-words">
                                    {isExpert
                                      ? `Protokol Pengendalian Terpadu (PHT) — ${activeTreatment.name}`
                                      : `Langkah Penanganan Aman — ${activeTreatment.name}`}
                                  </h5>
                                  <p className="text-xs text-[#57534E] dark:text-[#A4B2A6] mt-0.5 leading-snug">
                                    {isExpert
                                      ? 'Ambang ekonomi, tindakan awal, pengendalian hayati, rotasi IRAC/FRAC & PHI'
                                      : `${activeTreatment.badge} · 4 langkah aman, ringkasan obat & jarak panen`}
                                  </p>
                                </div>
                              </div>
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1C5D24] dark:text-[#6EE07E] shrink-0">
                                <span>{isStepsOpen ? 'Tutup' : 'Lihat'}</span>
                                {isStepsOpen ? (
                                  <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                                ) : (
                                  <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                                )}
                              </span>
                            </button>

                            {isStepsOpen && (
                              <div className="px-3.5 sm:px-4 pb-3.5 sm:pb-4 pt-3 border-t border-[#E5E2D9] dark:border-[#27332A] space-y-3">
                                {/* 4 Scannable Step Blocks */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                  {[
                                    {
                                      num: '1',
                                      label: isExpert ? 'Ambang Ekonomi' : 'Batas Mulai Semprot',
                                      value: activeTreatment.threshold,
                                    },
                                    {
                                      num: '2',
                                      label: isExpert ? 'Langkah Cepat Pertama' : 'Langkah Pertama',
                                      value: activeTreatment.firstAction,
                                    },
                                    {
                                      num: '3',
                                      label: isExpert ? 'Pengendalian Hayati / Kultural' : 'Cara Alami & Bersih Kebun',
                                      value: activeTreatment.bio,
                                    },
                                    {
                                      num: '4',
                                      label: isExpert ? 'Rotasi Resistensi (IRAC/FRAC)' : 'Ganti Obat Biar Tidak Kebal',
                                      value: activeTreatment.rotation,
                                    },
                                  ].map((step) => (
                                    <div
                                      key={step.num}
                                      className="rounded-xl bg-[#FAFAF7] dark:bg-[#131914] border border-[#E5E2D9] dark:border-[#27332A] p-3 space-y-1 min-w-0"
                                    >
                                      <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide text-[#1C5D24] dark:text-[#6EE07E]">
                                        <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-[#EEF4EA] dark:bg-[#142618] border border-[#1C5D24]/25 dark:border-[#2C5B35] font-mono text-[10px] shrink-0">
                                          {step.num}
                                        </span>
                                        <span className="leading-tight">{step.label}</span>
                                      </div>
                                      <p className="text-xs sm:text-sm text-[#141815]/90 dark:text-[#D5DFD6] leading-relaxed break-words">
                                        {step.value}
                                      </p>
                                    </div>
                                  ))}
                                </div>

                                {/* Paired Chemical Summary & Safety/PHI Box */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                  <div className="rounded-xl bg-[#FEF3C7]/60 dark:bg-[#2B200B] border border-[#D97706]/35 dark:border-[#785315] p-3 text-xs text-[#78350F] dark:text-[#FCD34D] space-y-1">
                                    <div className="font-extrabold uppercase tracking-wide text-[11px] text-[#92400E] dark:text-[#FBBF24]">
                                      {isExpert ? 'Ringkasan Rekomendasi Kimiawi' : 'Ringkasan Obat'}
                                    </div>
                                    <p className="leading-relaxed">{activeTreatment.chem}</p>
                                  </div>

                                  <div className="rounded-xl bg-[#FDECEC] dark:bg-[#2E1517] border border-[#9B2226]/25 dark:border-[#7F292E] p-3 text-xs text-[#9B2226] dark:text-[#FCA5A5] flex items-start gap-2">
                                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                                    <div className="min-w-0 space-y-0.5">
                                      <div className="font-extrabold uppercase tracking-wide text-[11px]">
                                        {isExpert ? 'Keamanan & PHI' : 'Keselamatan & Jarak Panen'}
                                      </div>
                                      <p className="leading-relaxed">{activeTreatment.safety}</p>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {/* 2. Standalone Collapsible Chemical Options: Trade Names, Alternative Brands, Doses, Practical Measures */}
                      <ChemicalOptionList
                        key={`opt-chem-${id}-${mode}`}
                        title={
                          isExpert
                            ? `Rekomendasi Produk, Dosis, Takaran Praktis & Rotasi — ${activeTreatment.name}`
                            : `Pilihan Obat di Kios, Merek Pengganti & Takaran — ${activeTreatment.name}`
                        }
                        subtitle={
                          isExpert
                            ? 'Gunakan secara bergantian antar-golongan IRAC/FRAC dan patuhi ambang batas PHT di atas.'
                            : 'Pakai bergantian dengan jenis obat berbeda tiap musim supaya hama/penyakit tidak kebal.'
                        }
                        options={activeTreatment.chemicalOptions}
                        gateLocked={!evalResult.chemicalUnlocked}
                        mode={mode}
                        collapsible
                        defaultOpen={false}
                        onApplySprayPreset={onApplySprayPreset}
                      />
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
