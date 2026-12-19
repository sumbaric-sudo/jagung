import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarClock,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardCheck,
  Image as ImageIcon,
  MapPin,
  Microscope,
  Trash2,
} from 'lucide-react';
import {
  DOKTER_JAGUNG_REFERENCES,
  FIVE_STEP_VALIDATION_DATA,
} from '../../data/dokterJagungKnowledge';
import type {
  BlockProfile,
  CornZone,
  DiagnosticReport,
  SpreadPattern,
  VisualSymptomId,
} from '../../types/agronomy';
import {
  addDaysToIsoDate,
  calculateEvidenceScore,
  getSafetyGateTier,
  SPREAD_OPTIONS,
  SYMPTOM_PROTOCOLS,
  ZONE_OPTIONS,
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
import type { ValidasiDraft } from './dokterDraftStorage';
import { DiagnosticImage } from './FormattedRichText';
import { CUSTOM_OPTION_VALUE, formatTaggedNote } from '../../utils/customOptions';

interface ValidasiLapanganModuleProps {
  block?: BlockProfile;
  mode?: ScreeningMode;
  hasFertHistory12m?: boolean;
  draft: ValidasiDraft;
  onUpdateDraft: (patch: Partial<ValidasiDraft>) => void;
  onSaveDiagnosticReport?: (report: Omit<DiagnosticReport, 'id'>) => string | void;
}

const SHORT_STEP_LABELS = ['Pucuk', 'Daun Tua', 'Balik Daun', 'Batang', '20 Batang'];

export const ValidasiLapanganModule: React.FC<ValidasiLapanganModuleProps> = ({
  block,
  mode = 'simple',
  hasFertHistory12m = false,
  draft,
  onUpdateDraft,
  onSaveDiagnosticReport,
}) => {
  const isExpert = mode === 'expert';

  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [showGuideImage, setShowGuideImage] = useState(false);
  const [showLogger, setShowLogger] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsNotice, setGpsNotice] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const [isCustomSymptom, setIsCustomSymptom] = useState(false);
  const [customSymptomText, setCustomSymptomText] = useState('');
  const [isCustomZone, setIsCustomZone] = useState(false);
  const [customZoneText, setCustomZoneText] = useState('');
  const [isCustomSpread, setIsCustomSpread] = useState(false);
  const [customSpreadText, setCustomSpreadText] = useState('');

  const { zone, symptom, spread, checkedDiffIds } = draft;
  const photoCoords = draft.gps ?? '';
  const gpsSource = draft.gpsSource;
  const notes = draft.notes ?? '';

  const draftPhotoKey = `draft-${block?.id ?? 'default'}-validasi`;
  const localPhoto = getFieldPhoto(draftPhotoKey);
  const hasGpsPhoto = Boolean(photoCoords || localPhoto);

  const activeProtocol = SYMPTOM_PROTOCOLS[symptom];
  const currentStep = FIVE_STEP_VALIDATION_DATA[activeStepIdx] ?? FIVE_STEP_VALIDATION_DATA[0];

  const evidenceResult = useMemo(
    () =>
      calculateEvidenceScore({
        zone,
        symptom,
        spread_pattern: spread,
        has_gps_photo: hasGpsPhoto,
        has_fertilizer_history_12m: hasFertHistory12m,
        differential_checks_verified: checkedDiffIds,
      }),
    [zone, symptom, spread, hasGpsPhoto, hasFertHistory12m, checkedDiffIds]
  );

  const gateTier = getSafetyGateTier(evidenceResult.totalScore);

  const handleChangeSymptom = (nextSym: VisualSymptomId) => {
    onUpdateDraft({
      symptom: nextSym,
      zone: SYMPTOM_PROTOCOLS[nextSym].recommendedZone,
      checkedDiffIds: [],
    });
    setSavedMsg('');
  };

  const toggleDiffCheck = (id: string) => {
    const next = checkedDiffIds.includes(id)
      ? checkedDiffIds.filter((x) => x !== id)
      : [...checkedDiffIds, id];
    onUpdateDraft({ checkedDiffIds: next });
    setSavedMsg('');
  };

  const handleCaptureLiveGps = () => {
    setGpsNotice('');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      const lat = block?.center_lat ?? -7.54;
      const lng = block?.center_lng ?? 111.65;
      onUpdateDraft({
        gps: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        gpsSource: 'block_center',
      });
      setGpsNotice('GPS HP tidak aktif; memakai lokasi titik kebun.');
      return;
    }

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoading(false);
        const coords = `${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`;
        onUpdateDraft({ gps: coords, gpsSource: 'device' });
        setGpsNotice(
          `Lokasi kebun tercatat (akurasi ±${Math.round(pos.coords.accuracy)} m).`
        );
      },
      () => {
        setGpsLoading(false);
        const lat = block?.center_lat ?? -7.54;
        const lng = block?.center_lng ?? 111.65;
        onUpdateDraft({
          gps: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
          gpsSource: 'block_center',
        });
        setGpsNotice('Izin GPS ditolak/timeout; memakai lokasi titik kebun.');
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoError('');
    try {
      const compressed = await compressFieldPhotoFile(file, 480, 0.72);
      const saveRes = saveFieldPhotoWithStatus(draftPhotoKey, compressed);
      if (!saveRes.ok) {
        setPhotoError(saveRes.error || 'Gagal menyimpan foto ke penyimpanan lokal browser.');
        return;
      }
      onUpdateDraft({ hasPhoto: true });
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Gagal memproses foto lapangan.');
    }
  };

  const handleRemovePhoto = () => {
    deleteFieldPhoto(draftPhotoKey);
    onUpdateDraft({ hasPhoto: false });
  };

  const handleSaveObservation = () => {
    if (!block || !onSaveDiagnosticReport) return;
    const today = new Date().toISOString().slice(0, 10);
    const recheckDays = activeProtocol.category === 'Hara' ? 14 : 7;
    const recheckDate = addDaysToIsoDate(today, recheckDays);
    const resolvedTitle =
      isCustomSymptom && customSymptomText.trim()
        ? customSymptomText.trim().slice(0, 160)
        : activeProtocol.title;
    const baseNotes = notes.trim() || `${resolvedTitle} (${evidenceResult.totalScore}% bukti)`;
    const resolvedNotes = formatTaggedNote(
      [
        ...(isCustomZone && customZoneText.trim() ? [{ label: 'Bagian', value: customZoneText.trim() }] : []),
        ...(isCustomSpread && customSpreadText.trim() ? [{ label: 'Sebaran', value: customSpreadText.trim() }] : []),
      ],
      baseNotes,
      1000
    );

    const createdId = onSaveDiagnosticReport({
      block_id: block.id,
      date: today,
      zone,
      symptom,
      spread_pattern: spread,
      has_gps_photo: hasGpsPhoto,
      photo_coords: photoCoords || undefined,
      gps_source: photoCoords ? gpsSource ?? 'block_center' : undefined,
      has_fertilizer_history_12m: hasFertHistory12m,
      differential_checks_verified: checkedDiffIds,
      evidence_score: evidenceResult.totalScore,
      gate_tier: gateTier,
      recheck_date: recheckDate,
      source_module: activeProtocol.category === 'Hara' ? 'hara' : 'hama',
      condition_code: symptom,
      condition_title: resolvedTitle,
      severity_level: activeProtocol.severityLevel,
      notes: resolvedNotes,
    });

    let photoNotice = '';
    if (createdId && localPhoto) {
      const migrateRes = migrateFieldPhotoWithStatus(draftPhotoKey, createdId);
      if (!migrateRes.ok) {
        setPhotoError(migrateRes.error || 'Foto lokal gagal ditautkan ke laporan.');
        photoNotice = ' Catatan: foto lokal gagal disimpan karena memori browser penuh.';
      }
    }
    onUpdateDraft({ hasPhoto: false });
    setSavedMsg(
      isExpert
        ? `Observasi tersimpan ke Field Log petak. Cek ulang pada ${recheckDate}.${photoNotice}`
        : `Catatan kebun berhasil disimpan. Periksa ulang lagi pada ${recheckDate}.${photoNotice}`
    );
  };

  return (
    <div className="space-y-5">
      {/* Compact Interactive 5-Step Stepper */}
      <section className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <ClipboardCheck
              className="w-5 h-5 text-[#1C5D24] dark:text-[#6EE07E] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h2 className="text-base sm:text-xl font-extrabold text-[#141815] dark:text-[#F1F5F1] leading-snug">
                {isExpert
                  ? 'Protokol 5 Langkah Validasi Lapangan Jagung'
                  : '5 Langkah Cek Kebun Jagung (Urut & Cepat)'}
              </h2>
              <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A4B2A6] mt-0.5">
                {isExpert
                  ? 'Pilih langkah 1–5 untuk memeriksa pucuk, daun tua, balik daun, batang, dan sensus pola W 20 tanaman.'
                  : 'Ketuk angka 1 sampai 5 di bawah untuk melihat urutan periksa tanaman di kebun.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowGuideImage((v) => !v)}
            aria-expanded={showGuideImage}
            className="w-full sm:w-auto min-h-[40px] px-3 py-1.5 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-[#FAFAF7] dark:bg-[#1C251E] hover:bg-[#F4F3EE] dark:hover:bg-[#243027] text-xs font-bold text-[#141815] dark:text-[#F1F5F1] inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors"
          >
            <ImageIcon className="w-4 h-4 text-[#1C5D24] dark:text-[#6EE07E] shrink-0" aria-hidden="true" />
            <span>{showGuideImage ? 'Tutup Gambar' : 'Lihat Gambar Panduan'}</span>
          </button>
        </div>

        {/* Collapsible Reference Diagram */}
        {showGuideImage && (
          <div className="rounded-xl bg-[#F4F3EE] dark:bg-[#131914] overflow-hidden border border-[#E5E2D9] dark:border-[#27332A]">
            <DiagnosticImage
              src="/assets/jagung/corn_validasi_5_langkah.jpg"
              diagramId="validasi_jagung"
              alt="Panduan 5 langkah inspeksi lapangan budidaya jagung"
              className="w-full max-h-[240px] sm:max-h-[340px] object-contain bg-white dark:bg-[#161D17]"
            />
          </div>
        )}

        {/* Horizontal 5-Step Selector Pills */}
        <div
          role="tablist"
          aria-label="Langkah pemeriksaan lapangan 1 sampai 5"
          className="grid grid-cols-5 gap-1.5 bg-[#F4F3EE] dark:bg-[#131914] border border-[#E5E2D9] dark:border-[#27332A] rounded-xl p-1"
        >
          {FIVE_STEP_VALIDATION_DATA.map((step, idx) => {
            const active = activeStepIdx === idx;
            return (
              <button
                key={step.stepNumber}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveStepIdx(idx)}
                className={`min-h-[44px] px-1.5 sm:px-2.5 py-1.5 rounded-lg text-center transition-colors flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 ${
                  active
                    ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white'
                    : 'text-[#57534E] dark:text-[#A4B2A6] hover:bg-[#E5E2D9]/60 dark:hover:bg-[#1C251E]'
                }`}
              >
                <span className="font-mono text-xs sm:text-sm font-extrabold tabular-nums">
                  {step.stepNumber}
                </span>
                <span className="text-[10px] sm:text-xs font-bold leading-tight truncate max-w-full">
                  {SHORT_STEP_LABELS[idx] ?? `Langkah ${step.stepNumber}`}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Step Single Card */}
        <div className="rounded-xl bg-[#FAFAF7] dark:bg-[#131914] border border-[#E5E2D9] dark:border-[#27332A] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#B45309] dark:text-[#FBBF24] tabular-nums">
              Langkah {currentStep.stepNumber} dari {FIVE_STEP_VALIDATION_DATA.length}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveStepIdx((i) => Math.max(0, i - 1))}
                disabled={activeStepIdx === 0}
                aria-label="Langkah sebelumnya"
                className="min-h-[36px] px-2.5 rounded-lg border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] disabled:opacity-40 text-xs font-bold text-[#141815] dark:text-[#F1F5F1] inline-flex items-center gap-1 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">Sebelumnya</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setActiveStepIdx((i) => Math.min(FIVE_STEP_VALIDATION_DATA.length - 1, i + 1))
                }
                disabled={activeStepIdx === FIVE_STEP_VALIDATION_DATA.length - 1}
                aria-label="Langkah berikutnya"
                className="min-h-[36px] px-2.5 rounded-lg bg-[#1C5D24] dark:bg-[#237A30] disabled:opacity-40 text-xs font-bold text-white inline-flex items-center gap-1 transition-colors"
              >
                <span className="hidden sm:inline">Berikutnya</span>
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <h3 className="text-base sm:text-lg font-extrabold text-[#141815] dark:text-[#F1F5F1] leading-snug">
            {currentStep.title}
          </h3>
          <p className="text-xs sm:text-sm text-[#141815]/90 dark:text-[#D5DFD6] leading-relaxed">
            {currentStep.detail}
          </p>
          <div className="rounded-lg bg-[#EEF4EA] dark:bg-[#142618] border border-[#1C5D24]/25 dark:border-[#2C5B35] px-3 py-2 text-xs font-semibold text-[#1C5D24] dark:text-[#6EE07E]">
            Saran foto HP: {currentStep.photoHint}
          </div>
        </div>
      </section>

      {/* Collapsible Evidence-Gated Observation Logger */}
      {block && onSaveDiagnosticReport && (
        <section className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] overflow-hidden">
          <button
            type="button"
            onClick={() => setShowLogger((v) => !v)}
            aria-expanded={showLogger}
            className="w-full p-4 sm:p-5 text-left flex items-start justify-between gap-3 hover:bg-[#FAFAF7] dark:hover:bg-[#1C251E] transition-colors"
          >
            <div className="flex items-start gap-2.5 text-[#141815] dark:text-[#F1F5F1] min-w-0">
              <Microscope
                className="w-5 h-5 text-[#1C5D24] dark:text-[#6EE07E] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-extrabold leading-snug">
                  {isExpert
                    ? 'Pencatat Bukti Lapangan Terstruktur (Sensus 5 Langkah)'
                    : 'Catat Hasil Cek Kebun Hari Ini'}
                </h2>
                <p className="text-xs text-[#57534E] dark:text-[#A4B2A6] mt-0.5 leading-relaxed">
                  {isExpert
                    ? 'Dokumentasikan zona tanaman, dugaan gejala, pola sebaran blok, dan bukti pembeda untuk membuka protokol tindakan.'
                    : 'Pilih masalah & bagian tanaman yang kena, centang pembeda, lalu simpan agar ada pengingat cek ulang.'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 pt-0.5">
              {isExpert && (
                <span className="font-mono text-xs sm:text-sm font-extrabold text-[#1C5D24] dark:text-[#6EE07E] tabular-nums">
                  {evidenceResult.totalScore}%
                </span>
              )}
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1C5D24] dark:text-[#6EE07E]">
                <span>{showLogger ? 'Tutup' : 'Buka'}</span>
                {showLogger ? (
                  <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
              </span>
            </div>
          </button>

          {showLogger && (
            <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-4 border-t border-[#E5E2D9] dark:border-[#27332A] space-y-4">
              {/* Step 1: Compact 2-Row Field Selector */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 [&>div]:min-w-0">
            <div className="sm:col-span-2 lg:col-span-1">
              <label
                htmlFor="val-symptom"
                className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1"
              >
                {isExpert ? 'Dugaan Gejala Utama' : 'Kira-kira masalahnya apa?'}
              </label>
              <select
                id="val-symptom"
                value={isCustomSymptom ? CUSTOM_OPTION_VALUE : symptom}
                onChange={(e) => {
                  if (e.target.value === CUSTOM_OPTION_VALUE) {
                    setIsCustomSymptom(true);
                  } else {
                    setIsCustomSymptom(false);
                    handleChangeSymptom(e.target.value as VisualSymptomId);
                  }
                }}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-[#FAFAF7] dark:bg-[#1C251E] text-xs sm:text-sm font-semibold text-[#141815] dark:text-[#F1F5F1]"
              >
                {Object.values(SYMPTOM_PROTOCOLS).map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.category}] {p.title}
                  </option>
                ))}
                <option value={CUSTOM_OPTION_VALUE}>Lainnya (Input gejala manual)...</option>
              </select>
              {isCustomSymptom && (
                <input
                  id="val-symptom-custom"
                  type="text"
                  maxLength={160}
                  placeholder="Contoh: Bercak merah tua di batang bawah / belalang"
                  value={customSymptomText}
                  onChange={(e) => setCustomSymptomText(e.target.value)}
                  className="mt-1.5 w-full min-h-[40px] px-3 rounded-lg border border-[#1C5D24]/30 bg-[#F4F3EE] dark:bg-[#131914] text-xs font-semibold text-[#141815] dark:text-[#F1F5F1]"
                />
              )}
            </div>

            <div>
              <label
                htmlFor="val-zone"
                className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1"
              >
                {isExpert ? 'Zona Tanaman Jagung' : 'Bagian tanaman kena'}
              </label>
              <select
                id="val-zone"
                value={isCustomZone ? CUSTOM_OPTION_VALUE : zone}
                onChange={(e) => {
                  if (e.target.value === CUSTOM_OPTION_VALUE) {
                    setIsCustomZone(true);
                  } else {
                    setIsCustomZone(false);
                    onUpdateDraft({ zone: e.target.value as CornZone });
                  }
                }}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-[#FAFAF7] dark:bg-[#1C251E] text-xs sm:text-sm font-semibold text-[#141815] dark:text-[#F1F5F1]"
              >
                {ZONE_OPTIONS.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.label}
                  </option>
                ))}
                <option value={CUSTOM_OPTION_VALUE}>Lainnya (Input bagian manual)...</option>
              </select>
              {isCustomZone && (
                <input
                  id="val-zone-custom"
                  type="text"
                  maxLength={80}
                  placeholder="Contoh: Rambut tongkol / akar tunjang"
                  value={customZoneText}
                  onChange={(e) => setCustomZoneText(e.target.value)}
                  className="mt-1.5 w-full min-h-[40px] px-3 rounded-lg border border-[#1C5D24]/30 bg-[#F4F3EE] dark:bg-[#131914] text-xs font-semibold text-[#141815] dark:text-[#F1F5F1]"
                />
              )}
            </div>

            <div>
              <label
                htmlFor="val-spread"
                className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1"
              >
                {isExpert ? 'Pola Sebaran di Hamparan' : 'Sebarannya di kebun'}
              </label>
              <select
                id="val-spread"
                value={isCustomSpread ? CUSTOM_OPTION_VALUE : spread}
                onChange={(e) => {
                  if (e.target.value === CUSTOM_OPTION_VALUE) {
                    setIsCustomSpread(true);
                  } else {
                    setIsCustomSpread(false);
                    onUpdateDraft({ spread: e.target.value as SpreadPattern });
                  }
                }}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-[#FAFAF7] dark:bg-[#1C251E] text-xs sm:text-sm font-semibold text-[#141815] dark:text-[#F1F5F1]"
              >
                {SPREAD_OPTIONS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
                <option value={CUSTOM_OPTION_VALUE}>Lainnya (Input sebaran manual)...</option>
              </select>
              {isCustomSpread && (
                <input
                  id="val-spread-custom"
                  type="text"
                  maxLength={80}
                  placeholder="Contoh: Hanya dekat saluran air / naungan pohon"
                  value={customSpreadText}
                  onChange={(e) => setCustomSpreadText(e.target.value)}
                  className="mt-1.5 w-full min-h-[40px] px-3 rounded-lg border border-[#1C5D24]/30 bg-[#F4F3EE] dark:bg-[#131914] text-xs font-semibold text-[#141815] dark:text-[#F1F5F1]"
                />
              )}
            </div>
          </div>

          {/* Step 2: Compact Differential Checks */}
          <div className="p-3.5 rounded-xl bg-[#F4F3EE] dark:bg-[#131914] border border-[#E5E2D9] dark:border-[#27332A] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-extrabold uppercase tracking-wide text-[#1C5D24] dark:text-[#6EE07E]">
                {isExpert ? 'Verifikasi Pembeda Wajib' : 'Centang Tanda Pembeda'}
              </div>
              <span className="text-[11px] font-bold text-[#57534E] dark:text-[#A4B2A6] tabular-nums">
                {checkedDiffIds.length}/{activeProtocol.differentialChecks.length} dipilih
              </span>
            </div>
            <p className="text-xs text-[#57534E] dark:text-[#A4B2A6] leading-relaxed">
              {activeProtocol.differentialComparison}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {activeProtocol.differentialChecks.map((chk) => {
                const checked = checkedDiffIds.includes(chk.id);
                return (
                  <label
                    key={chk.id}
                    className={`flex items-start gap-2.5 p-2.5 sm:p-3 rounded-xl border cursor-pointer text-xs sm:text-sm transition-colors ${
                      checked
                        ? 'bg-[#EEF4EA] dark:bg-[#142618] border-[#1C5D24]/45 dark:border-[#2C5B35] font-semibold text-[#1C5D24] dark:text-[#6EE07E]'
                        : 'bg-white dark:bg-[#161D17] border-[#E5E2D9] dark:border-[#27332A] text-[#57534E] dark:text-[#A4B2A6]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleDiffCheck(chk.id)}
                      className="w-4 h-4 mt-0.5 shrink-0 accent-[#1C5D24]"
                    />
                    <span className="min-w-0 leading-snug break-words">{chk.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Step 3: Advice + Evidence & Save */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-stretch">
            <div className="p-3.5 sm:p-4 rounded-xl bg-[#EEF4EA] dark:bg-[#142618] border border-[#1C5D24]/30 dark:border-[#2C5B35] space-y-2 text-xs sm:text-sm">
              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#1C5D24]/15 dark:border-[#2C5B35]">
                <strong className="text-[#1C5D24] dark:text-[#6EE07E]">
                  {isExpert ? 'Status Gerbang & Protokol' : 'Saran Langkah Berikutnya'}
                </strong>
                <span className="text-[11px] font-bold text-[#141815] dark:text-[#F1F5F1] tabular-nums">
                  {gateTier === 'VERIFIED_FIELD_SCREENING'
                    ? isExpert
                      ? `Terverifikasi (${evidenceResult.totalScore}%)`
                      : 'Tanda jelas'
                    : gateTier === 'PROVISIONAL_HYPOTHESIS'
                      ? isExpert
                        ? `Sementara (${evidenceResult.totalScore}%)`
                        : 'Pantau dulu'
                      : isExpert
                        ? `Awal (${evidenceResult.totalScore}%)`
                        : 'Lengkapi centangan'}
                </span>
              </div>
              <ul className="list-disc pl-4 text-xs sm:text-sm text-[#141815] dark:text-[#F1F5F1] space-y-1 leading-relaxed">
                {(gateTier === 'VERIFIED_FIELD_SCREENING'
                  ? activeProtocol.verifiedProtocolSteps
                  : activeProtocol.provisionalSanitationSteps
                ).map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ul>
            </div>

            <div className="p-3.5 sm:p-4 rounded-xl bg-[#FAFAF7] dark:bg-[#131914] border border-[#E5E2D9] dark:border-[#27332A] flex flex-col justify-between gap-2.5">
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleCaptureLiveGps}
                    disabled={gpsLoading}
                    className={`min-h-[42px] px-2.5 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 min-w-0 transition-colors ${
                      photoCoords
                        ? 'bg-[#1C5D24] dark:bg-[#237A30] border-[#1C5D24] dark:border-[#237A30] text-white'
                        : 'bg-white dark:bg-[#1C251E] border-[#D6D2C5] dark:border-[#344438] text-[#141815] dark:text-[#F1F5F1] hover:bg-[#F4F3EE] dark:hover:bg-[#243027]'
                    }`}
                  >
                    <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {gpsLoading
                        ? 'Mencari...'
                        : photoCoords
                          ? 'GPS Tercatat'
                          : isExpert
                            ? 'Ambil GPS'
                            : 'Catat GPS'}
                    </span>
                  </button>

                  <label className="min-h-[42px] px-2.5 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] hover:bg-[#F4F3EE] dark:hover:bg-[#243027] text-xs font-bold text-[#141815] dark:text-[#F1F5F1] flex items-center justify-center gap-1.5 cursor-pointer min-w-0 transition-colors">
                    <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{localPhoto ? 'Ganti Foto' : 'Foto Daun'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={(e) => {
                        void handlePhotoSelect(e);
                      }}
                      className="sr-only"
                    />
                  </label>
                </div>

                {photoCoords && (
                  <p className="text-[11px] font-mono font-semibold text-[#1C5D24] dark:text-[#6EE07E] tabular-nums">
                    Koordinat ({gpsSource === 'device' ? 'Lapangan' : 'Petak'}): {photoCoords}
                  </p>
                )}
                {gpsNotice && (
                  <p className="text-[11px] font-medium text-[#57534E] dark:text-[#A4B2A6]">
                    {gpsNotice}
                  </p>
                )}
                {photoError && (
                  <p className="text-xs font-semibold text-[#9B2226] dark:text-[#FCA5A5]">
                    {photoError}
                  </p>
                )}

                {isValidFieldPhotoUrl(localPhoto) && (
                  <div className="flex items-center gap-2.5 p-2 rounded-xl bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A]">
                    <img
                      src={localPhoto}
                      alt="Foto bukti validasi lapangan"
                      className="w-12 h-12 object-cover rounded-lg border border-[#D6D2C5] dark:border-[#344438] shrink-0"
                    />
                    <div className="min-w-0 flex-1 text-[11px] text-[#57534E] dark:text-[#A4B2A6]">
                      Foto bukti tersimpan aman di HP ini.
                    </div>
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      aria-label="Hapus foto bukti validasi"
                      className="min-h-[34px] min-w-[34px] rounded-lg border border-[#E5E2D9] dark:border-[#27332A] hover:bg-[#FDECEC] dark:hover:bg-[#2E1517] text-[#9B2226] dark:text-[#FCA5A5] flex items-center justify-center shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}

                <input
                  type="text"
                  value={notes}
                  onChange={(e) => onUpdateDraft({ notes: e.target.value })}
                  placeholder={
                    isExpert
                      ? 'Catatan lokasi petak / persentase tanaman terdampak...'
                      : 'Catatan singkat kebun (mis. 4 batang pojok barat berlubang)'
                  }
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-[#141815] dark:text-[#F1F5F1] text-xs sm:text-sm"
                />
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleSaveObservation}
                  className="w-full min-h-[46px] px-4 py-2 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] dark:bg-[#237A30] dark:hover:bg-[#2C933B] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors"
                >
                  <CalendarClock className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {isExpert ? 'Simpan Hasil Validasi ke Field Log' : 'Simpan Catatan Kebun'}
                  </span>
                </button>
                {savedMsg && (
                  <div className="p-2.5 rounded-lg bg-[#EEF4EA] dark:bg-[#142618] border border-[#1C5D24]/40 dark:border-[#2C5B35] text-xs font-bold text-[#1C5D24] dark:text-[#6EE07E] flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{savedMsg}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
          </div>
          )}
        </section>
      )}

      {/* Expert-Only Scientific References */}
      {isExpert && (
        <section className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] p-4 sm:p-5 space-y-4">
          <div className="flex items-start gap-2.5 text-[#141815] dark:text-[#F1F5F1]">
            <BookOpen className="w-6 h-6 text-[#1C5D24] dark:text-[#6EE07E] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold">Acuan Agronomi &amp; Proteksi Jagung</h2>
              <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A4B2A6] mt-0.5">
                Seluruh protokol diagnostik, ambang batas sensus 20 tanaman pola W, dan konversi kadar air 14% disusun dari panduan resmi penelitian jagung nasional &amp; internasional.
              </p>
            </div>
          </div>

          <ol className="list-decimal list-inside space-y-2 text-xs sm:text-sm text-[#57534E] dark:text-[#A4B2A6]">
            {DOKTER_JAGUNG_REFERENCES.map((ref, idx) => (
              <li key={idx} className="leading-relaxed">
                <strong className="text-[#141815] dark:text-[#F1F5F1]">{ref.source}</strong> ({ref.year}) — {ref.topic}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
};
