import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarClock,
  Camera,
  CheckCircle2,
  ClipboardCheck,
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

interface ValidasiLapanganModuleProps {
  block?: BlockProfile;
  hasFertHistory12m?: boolean;
  draft: ValidasiDraft;
  onUpdateDraft: (patch: Partial<ValidasiDraft>) => void;
  onSaveDiagnosticReport?: (report: Omit<DiagnosticReport, 'id'>) => string | void;
}

export const ValidasiLapanganModule: React.FC<ValidasiLapanganModuleProps> = ({
  block,
  hasFertHistory12m = false,
  draft,
  onUpdateDraft,
  onSaveDiagnosticReport,
}) => {
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsNotice, setGpsNotice] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  const { zone, symptom, spread, checkedDiffIds } = draft;
  const photoCoords = draft.gps ?? '';
  const gpsSource = draft.gpsSource;
  const notes = draft.notes ?? '';

  const draftPhotoKey = `draft-${block?.id ?? 'default'}-validasi`;
  const localPhoto = getFieldPhoto(draftPhotoKey);
  const hasGpsPhoto = Boolean(photoCoords || localPhoto);

  const activeProtocol = SYMPTOM_PROTOCOLS[symptom];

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
      setGpsNotice('GPS perangkat tidak tersedia; menggunakan titik pusat petak.');
      return;
    }

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsLoading(false);
        const coords = `${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`;
        onUpdateDraft({ gps: coords, gpsSource: 'device' });
        setGpsNotice(
          `GPS aktual lapangan terekam (akurasi ±${Math.round(pos.coords.accuracy)} m).`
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
        setGpsNotice('Izin GPS ditolak/timeout; memakai koordinat titik pusat petak.');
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
      condition_title: activeProtocol.title,
      severity_level: activeProtocol.severityLevel,
      notes: notes.trim() || `${activeProtocol.title} (${evidenceResult.totalScore}% bukti)`,
    });

    let photoNotice = '';
    if (createdId && localPhoto) {
      const migrateRes = migrateFieldPhotoWithStatus(draftPhotoKey, createdId);
      if (!migrateRes.ok) {
        setPhotoError(migrateRes.error || 'Foto lokal gagal ditautkan ke laporan Field Log.');
        photoNotice = ' Catatan: foto lokal gagal ditautkan karena keterbatasan penyimpanan browser.';
      }
    }
    onUpdateDraft({ hasPhoto: false });
    setSavedMsg(`Observasi tersimpan ke Field Log petak. Cek ulang pada ${recheckDate}.${photoNotice}`);
  };

  return (
    <div className="space-y-6">
      {/* Banner 5 Langkah Validasi Jagung */}
      <section className="bg-white rounded-2xl border border-[#E5E2D9] p-4 sm:p-5 space-y-5">
        <div className="flex items-center gap-2.5 text-[#141815]">
          <ClipboardCheck className="w-6 h-6 text-[#1C5D24] shrink-0" aria-hidden="true" />
          <h2 className="text-xl font-extrabold">
            Protokol 5 Langkah Validasi Lapangan Jagung
          </h2>
        </div>

        <div className="rounded-xl bg-[#F4F3EE] overflow-hidden border border-[#E5E2D9]">
          <DiagnosticImage
            src="/assets/jagung/corn_validasi_5_langkah.jpg"
            diagramId="validasi_jagung"
            alt="Panduan 5 langkah inspeksi lapangan budidaya jagung"
            className="w-full max-h-[260px] sm:max-h-[380px] object-contain bg-white"
          />
          <div className="px-4 py-3 border-t border-[#E5E2D9] text-xs sm:text-sm font-medium text-[#57534E]">
            Alur inspeksi cepat: Corong Pucuk (Whorl) → Daun Tua Bawah → Balik Daun Pagi Hari → Ruas Batang &amp; Akar → Sensus Pola W 20 Tanaman &amp; Tongkol.
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {FIVE_STEP_VALIDATION_DATA.map((cp) => (
            <div
              key={cp.stepNumber}
              className="p-4 rounded-xl bg-[#FEF3C7]/60 border border-[#B45309]/30 space-y-1.5"
            >
              <div className="text-xs font-extrabold text-[#B45309] tabular-nums">
                Langkah 0{cp.stepNumber}
              </div>
              <h3 className="text-sm font-extrabold text-[#141815] leading-snug">
                {cp.title}
              </h3>
              <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                {cp.detail}
              </p>
              <div className="text-[11px] font-semibold text-[#1C5D24] pt-1">
                Saran foto: {cp.photoHint}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Evidence-Gated Observation Logger */}
      {block && onSaveDiagnosticReport && (
        <section className="bg-white rounded-2xl border border-[#E5E2D9] p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2.5 text-[#141815]">
            <Microscope className="w-5 h-5 text-[#1C5D24] shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-extrabold">
                Pencatat Bukti Lapangan Terstruktur (Sensus 5 Langkah)
              </h2>
              <p className="text-xs text-[#57534E]">
                Dokumentasikan zona tanaman, dugaan gejala, pola sebaran blok, dan bukti pembeda untuk membuka protokol tindakan.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 [&>div]:min-w-0">
            <div>
              <label htmlFor="val-symptom" className="block text-xs font-bold text-[#141815] mb-1">
                Dugaan Gejala Utama
              </label>
              <select
                id="val-symptom"
                value={symptom}
                onChange={(e) => handleChangeSymptom(e.target.value as VisualSymptomId)}
                className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] bg-white text-sm font-semibold text-[#141815]"
              >
                {Object.values(SYMPTOM_PROTOCOLS).map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.category}] {p.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="val-zone" className="block text-xs font-bold text-[#141815] mb-1">
                Zona Tanaman Jagung
              </label>
              <select
                id="val-zone"
                value={zone}
                onChange={(e) => onUpdateDraft({ zone: e.target.value as CornZone })}
                className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] bg-white text-sm font-semibold text-[#141815]"
              >
                {ZONE_OPTIONS.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="val-spread" className="block text-xs font-bold text-[#141815] mb-1">
                Pola Sebaran di Hamparan
              </label>
              <select
                id="val-spread"
                value={spread}
                onChange={(e) => onUpdateDraft({ spread: e.target.value as SpreadPattern })}
                className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] bg-white text-sm font-semibold text-[#141815]"
              >
                {SPREAD_OPTIONS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F4F3EE] border border-[#E5E2D9] space-y-2.5">
            <div className="text-xs font-bold text-[#141815]">
              Pembeda Wajib: {activeProtocol.differentialComparison}
            </div>
            <div className="space-y-2">
              {activeProtocol.differentialChecks.map((chk) => {
                const checked = checkedDiffIds.includes(chk.id);
                return (
                  <label
                    key={chk.id}
                    className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer text-sm ${
                      checked
                        ? 'bg-[#EEF4EA] border-[#1C5D24]/40 font-semibold text-[#1C5D24]'
                        : 'bg-white border-[#E5E2D9] text-[#57534E]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleDiffCheck(chk.id)}
                      className="w-4 h-4 accent-[#1C5D24]"
                    />
                    <span>{chk.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
            <div className="p-4 rounded-xl bg-[#EEF4EA] border border-[#1C5D24]/30 space-y-2 text-xs sm:text-sm">
              <div className="flex items-center justify-between">
                <strong className="text-[#1C5D24]">Skor Kelengkapan Bukti</strong>
                <span className="text-lg font-extrabold text-[#1C5D24] tabular-nums">
                  {evidenceResult.totalScore}%
                </span>
              </div>
              <div className="text-xs text-[#57534E]">
                Status gerbang:{' '}
                <strong className="text-[#141815]">
                  {gateTier === 'VERIFIED_FIELD_SCREENING'
                    ? 'Terverifikasi Lapangan (≥75%)'
                    : gateTier === 'PROVISIONAL_HYPOTHESIS'
                      ? 'Dugaan Sementara (50–74%)'
                      : 'Observasi Awal (<50%)'}
                </strong>
              </div>
              <ul className="list-disc list-inside text-xs text-[#141815] space-y-1 pt-1">
                {(gateTier === 'VERIFIED_FIELD_SCREENING'
                  ? activeProtocol.verifiedProtocolSteps
                  : activeProtocol.provisionalSanitationSteps
                ).map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-[#F4F3EE] border border-[#E5E2D9] space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCaptureLiveGps}
                  disabled={gpsLoading}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 max-w-full text-left ${
                    photoCoords
                      ? 'bg-[#1C5D24] border-[#1C5D24] text-white'
                      : 'bg-white border-[#D6D2C5] text-[#141815]'
                  }`}
                >
                  <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="break-words min-w-0">
                    {gpsLoading
                      ? 'Mencari GPS...'
                      : photoCoords
                        ? `GPS (${gpsSource === 'device' ? 'Lapangan' : 'Petak'}): ${photoCoords}`
                        : 'Ambil GPS Lapangan'}
                  </span>
                </button>

                <label className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D6D2C5] bg-white hover:bg-[#FAFAF7] text-xs font-bold text-[#141815] flex items-center gap-2 cursor-pointer">
                  <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{localPhoto ? 'Ganti Foto Bukti' : 'Foto Bukti Lapangan'}</span>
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

              {gpsNotice && <p className="text-[11px] font-medium text-[#57534E]">{gpsNotice}</p>}
              {photoError && <p className="text-xs font-semibold text-[#9B2226]">{photoError}</p>}

              {isValidFieldPhotoUrl(localPhoto) && (
                <div className="flex items-center gap-3 p-2 rounded-xl bg-white border border-[#E5E2D9]">
                  <img
                    src={localPhoto}
                    alt="Foto bukti validasi lapangan"
                    className="w-16 h-16 object-cover rounded-lg border border-[#D6D2C5] shrink-0"
                  />
                  <div className="min-w-0 flex-1 text-[11px] text-[#57534E]">
                    Foto bukti tersimpan aman di perangkat (terkompresi, tidak membebani kuota cloud).
                  </div>
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    aria-label="Hapus foto bukti validasi"
                    className="min-h-[34px] min-w-[34px] rounded-lg border border-[#E5E2D9] hover:bg-[#FDECEC] text-[#9B2226] flex items-center justify-center shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              <input
                type="text"
                value={notes}
                onChange={(e) => onUpdateDraft({ notes: e.target.value })}
                placeholder="Catatan lokasi petak / persentase tanaman terdampak..."
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D6D2C5] bg-white text-sm"
              />
              <button
                type="button"
                onClick={handleSaveObservation}
                className="w-full min-h-[48px] px-4 py-2 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] text-white text-sm font-bold flex items-center justify-center gap-2"
              >
                <CalendarClock className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Simpan Hasil Validasi ke Field Log</span>
              </button>
              {savedMsg && (
                <div className="p-2.5 rounded-lg bg-[#EEF4EA] border border-[#1C5D24]/40 text-xs font-bold text-[#1C5D24] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{savedMsg}</span>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Referensi Ilmiah Jagung */}
      <section className="bg-white rounded-2xl border border-[#E5E2D9] p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2.5 text-[#141815]">
          <BookOpen className="w-6 h-6 text-[#1C5D24] shrink-0" aria-hidden="true" />
          <div>
            <h2 className="text-lg font-extrabold">Acuan Agronomi &amp; Proteksi Jagung</h2>
            <p className="text-xs sm:text-sm text-[#57534E] mt-0.5">
              Seluruh protokol diagnostik, ambang batas sensus 20 tanaman pola W, dan konversi kadar air 14% disusun dari panduan resmi penelitian jagung nasional &amp; internasional.
            </p>
          </div>
        </div>

        <ol className="list-decimal list-inside space-y-2 text-xs sm:text-sm text-[#57534E]">
          {DOKTER_JAGUNG_REFERENCES.map((ref, idx) => (
            <li key={idx} className="leading-relaxed">
              <strong className="text-[#141815]">{ref.source}</strong> ({ref.year}) — {ref.topic}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
};
