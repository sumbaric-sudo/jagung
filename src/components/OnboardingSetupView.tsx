import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  CloudRain,
  Compass,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  ShieldCheck,
  Sprout,
  Sun,
} from 'lucide-react';
import {
  getVarietyCatalogItem,
  PLANTING_SPACING_PRESETS,
} from '../data/fertilizerKnowledge';
import type { UserCoordinates } from '../store/useFarmStore';
import { GardenLocationPicker } from './GardenLocationPicker';
import { CornVarietySelector } from './pupuk/CornVarietySelector';
import { BrandEmblem } from './BrandLogo';
import { fetchOpenMeteoWeather } from '../utils/weatherService';
import type {
  BlockProfile,
  PlantingSpacingId,
  SeedStatus,
  SeedVarietyType,
  SoilType,
  Topography,
  TreatmentCohort,
  WeatherForecastDay,
  WeatherWindowStatus,
} from '../types/agronomy';

interface WeatherExtras {
  forecast_days?: WeatherForecastDay[];
  forecast_48h_mm?: number;
  drying_window_label?: string;
}

interface OnboardingSetupViewProps {
  initialCloudLoaded: boolean;
  locationConfigured: boolean;
  hasBlocks: boolean;
  userDisplayName: string;
  userEmail: string;
  isFirebaseAdmin: boolean;
  initialCoords: UserCoordinates | null;
  onCompleteLocation: (
    status: WeatherWindowStatus,
    rainfall7d: number,
    dryDays: number,
    coords: UserCoordinates | null,
    extras?: WeatherExtras
  ) => void;
  onCreateBlock: (block: Omit<BlockProfile, 'id' | 'created_at'>) => void;
  onBackToLocation?: () => void;
  onOpenResearcherAuth: () => void;
  onSignOut: () => void;
}

interface WeatherPreview {
  status: WeatherWindowStatus;
  rainfall7d: number;
  dryDays: number;
  coords: UserCoordinates | null;
  sourceLabel: string;
  extras?: WeatherExtras;
}

export const OnboardingSetupView: React.FC<OnboardingSetupViewProps> = ({
  initialCloudLoaded,
  locationConfigured,
  hasBlocks,
  userDisplayName,
  userEmail,
  isFirebaseAdmin,
  initialCoords,
  onCompleteLocation,
  onCreateBlock,
  onBackToLocation,
  onOpenResearcherAuth,
  onSignOut,
}) => {
  const [detectingLoc, setDetectingLoc] = useState(false);
  const [locError, setLocError] = useState('');
  const [weatherPreview, setWeatherPreview] = useState<WeatherPreview | null>(null);
  const [showManualWeather, setShowManualWeather] = useState(false);

  const initialVariety = getVarietyCatalogItem(undefined, 'hibrida');

  // Step 2: Corn Plot Info state
  const [farmerName, setFarmerName] = useState(userDisplayName || '');
  const [blockName, setBlockName] = useState('');
  const [villageName, setVillageName] = useState('');
  const [groupCode, setGroupCode] = useState('KT-JAGUNG-01');
  const [cohort, setCohort] = useState<TreatmentCohort>('PERLAKUAN_BUDIDAYA_TERPADU');
  const [areaHa, setAreaHa] = useState('1.0');
  const [plantingDate, setPlantingDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [varietyType, setVarietyType] = useState<SeedVarietyType>('hibrida');
  const [varietyCode, setVarietyCode] = useState<string>(initialVariety.code);
  const [varietyName, setVarietyName] = useState<string>(initialVariety.name);
  const [plantingSpacing, setPlantingSpacing] = useState<PlantingSpacingId>('75x20');
  const [totalPlants, setTotalPlants] = useState(() =>
    String(Math.round(1.0 * PLANTING_SPACING_PRESETS['75x20'].plantsPerHa))
  );
  const [soilType, setSoilType] = useState<SoilType>('mineral_fertile');
  const [topography, setTopography] = useState<Topography>('flat');
  const [seedStatus, setSeedStatus] = useState<SeedStatus>('certified');
  const [coords, setCoords] = useState<UserCoordinates | null>(initialCoords);
  const [formError, setFormError] = useState('');

  const handleAreaChange = (val: string) => {
    setAreaHa(val);
    const num = Number(val);
    if (Number.isFinite(num) && num > 0) {
      const pop = Math.round(num * PLANTING_SPACING_PRESETS[plantingSpacing].plantsPerHa);
      setTotalPlants(String(pop));
    }
  };

  const handleSpacingChange = (nextSpacing: PlantingSpacingId) => {
    setPlantingSpacing(nextSpacing);
    const num = Number(areaHa);
    if (Number.isFinite(num) && num > 0) {
      const pop = Math.round(num * PLANTING_SPACING_PRESETS[nextSpacing].plantsPerHa);
      setTotalPlants(String(pop));
    }
  };

  if (!initialCloudLoaded) {
    return (
      <div className="min-h-dvh bg-[#FAFAF7] flex items-center justify-center p-4 sm:p-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="max-w-md w-full bg-white rounded-2xl border border-[#E5E2D9] p-6 sm:p-8 text-center space-y-3">
          <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
            <BrandEmblem size="xl" />
            <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#1C5D24] text-white flex items-center justify-center border-2 border-white">
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            </span>
          </div>
          <h1 className="font-display text-xl font-extrabold text-[#1C5D24]">Jagung Pintar</h1>
          <p className="text-sm text-[#57534E]">
            Menyiapkan data petak lahan jagung dan profil akun Google Anda...
          </p>
        </div>
      </div>
    );
  }

  const handleActivateLocation = () => {
    setLocError('');
    if (!navigator.geolocation) {
      setLocError(
        'Browser Anda tidak mendukung GPS otomatis. Silakan pilih kondisi cuaca setempat secara manual di bawah.'
      );
      setShowManualWeather(true);
      return;
    }

    setDetectingLoc(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = Number(position.coords.latitude.toFixed(5));
        const lng = Number(position.coords.longitude.toFixed(5));
        const resolvedCoords = { lat, lng };
        setCoords(resolvedCoords);

        try {
          const snap = await fetchOpenMeteoWeather(lat, lng);
          setWeatherPreview({
            status: snap.status,
            rainfall7d: snap.rainfall_7d_mm,
            dryDays: snap.dry_days_consecutive,
            coords: resolvedCoords,
            sourceLabel: `Deteksi otomatis cuaca & prakiraan 5 hari (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
            extras: {
              forecast_days: snap.forecast_days,
              forecast_48h_mm: snap.forecast_48h_mm,
              drying_window_label: snap.drying_window_label,
            },
          });
        } catch {
          setWeatherPreview({
            status: 'OPTIMAL',
            rainfall7d: 48,
            dryDays: 2,
            coords: resolvedCoords,
            sourceLabel: `Lokasi GPS aktif (${lat.toFixed(4)}, ${lng.toFixed(4)}) — estimasi cuaca normal`,
          });
          setShowManualWeather(true);
        } finally {
          setDetectingLoc(false);
        }
      },
      () => {
        setDetectingLoc(false);
        setLocError(
          'Izin lokasi ditolak atau GPS tidak tersedia. Anda dapat memilih kondisi cuaca lahan saat ini secara manual.'
        );
        setShowManualWeather(true);
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  };

  const handleConfirmWeather = () => {
    if (!weatherPreview) return;
    onCompleteLocation(
      weatherPreview.status,
      weatherPreview.rainfall7d,
      weatherPreview.dryDays,
      weatherPreview.coords,
      weatherPreview.extras
    );
  };

  const handleSelectManualWeather = (
    status: WeatherWindowStatus,
    rainfall7d: number,
    dryDays: number
  ) => {
    onCompleteLocation(status, rainfall7d, dryDays, coords);
  };

  const handleSubmitPlot = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanFarmer = farmerName.trim();
    const cleanBlock = blockName.trim();
    const cleanVillage = villageName.trim();
    const cleanGroup = groupCode.trim() || 'MANDIRI-01';
    const areaNum = Number(areaHa);
    const plantsNum = Math.round(Number(totalPlants));

    if (!cleanFarmer) {
      setFormError('Nama pemilik lahan wajib diisi.');
      return;
    }
    if (!cleanBlock) {
      setFormError('Nama petak / lahan jagung wajib diisi.');
      return;
    }
    if (!cleanVillage) {
      setFormError('Nama desa / kecamatan lahan wajib diisi.');
      return;
    }
    if (!Number.isFinite(areaNum) || areaNum <= 0 || areaNum > 10000) {
      setFormError('Luas lahan (Ha) harus lebih dari 0.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(plantingDate)) {
      setFormError('Tanggal tanam wajib diisi (YYYY-MM-DD).');
      return;
    }
    if (!Number.isFinite(plantsNum) || plantsNum <= 0 || plantsNum > 500000000) {
      setFormError('Populasi tanaman jagung harus lebih dari 0.');
      return;
    }

    onCreateBlock({
      farmer_name: cleanFarmer.slice(0, 120),
      village_name: cleanVillage.slice(0, 120),
      farmer_group_code: cleanGroup.slice(0, 64),
      treatment_cohort: cohort,
      block_name: cleanBlock.slice(0, 120),
      area_ha: areaNum,
      planting_date: plantingDate,
      planting_spacing: plantingSpacing,
      variety_type: varietyType,
      variety_code: varietyCode,
      variety_name: varietyName,
      total_plants: plantsNum,
      soil_type: soilType,
      topography,
      seed_status: seedStatus,
      center_lat: coords?.lat ?? null,
      center_lng: coords?.lng ?? null,
    });
  };

  const stepNumber = !locationConfigured ? 1 : 2;
  const totalSteps = hasBlocks ? 1 : 2;

  return (
    <div className="min-h-dvh bg-[#FAFAF7] flex flex-col justify-between px-3 sm:px-4 md:p-8 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <div className="max-w-2xl w-full mx-auto space-y-5 my-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-[#57534E]">
          <div className="flex flex-wrap items-center gap-2 font-semibold min-w-0">
            <BrandEmblem size="sm" />
            <span className="font-display text-sm text-[#1C5D24] font-extrabold shrink-0">Jagung Pintar</span>
            <span aria-hidden="true">·</span>
            <span className="break-all">{userEmail || userDisplayName}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isFirebaseAdmin && (
              <button
                type="button"
                onClick={onOpenResearcherAuth}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] text-white font-bold flex items-center gap-1.5 text-left"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Pemantauan Peneliti / Owner</span>
              </button>
            )}
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#D6D2C5] bg-white hover:bg-[#F4F3EE] font-semibold text-[#141815] flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5E2D9] p-4 sm:p-6 md:p-8 space-y-6">
          <div className="flex items-center justify-between gap-3 border-b border-[#E5E2D9] pb-4">
            <div>
              <div className="text-xs font-extrabold uppercase tracking-wide text-[#B45309]">
                Langkah {stepNumber} dari {totalSteps}
              </div>
              <h1 className="text-xl md:text-2xl font-extrabold text-[#141815] mt-0.5">
                {!locationConfigured
                  ? 'Aktifkan Lokasi & Kondisi Cuaca Setempat'
                  : 'Lengkapi Data Petak Lahan Jagung'}
              </h1>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-[#EEF4EA] border border-[#1C5D24]/25 text-[#1C5D24] flex items-center justify-center shrink-0">
              {!locationConfigured ? (
                <MapPin className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Sprout className="w-5 h-5" aria-hidden="true" />
              )}
            </div>
          </div>

          {!locationConfigured ? (
            <div className="space-y-5">
              <p className="text-sm text-[#57534E] leading-relaxed">
                Izinkan akses lokasi agar aplikasi otomatis membaca curah hujan 7 hari terakhir di wilayah lahan jagung Anda dan menyesuaikan jendela waktu pemupukan (<em>Weather Gatekeeper</em>).
              </p>

              {!weatherPreview ? (
                <button
                  type="button"
                  onClick={handleActivateLocation}
                  disabled={detectingLoc}
                  className="w-full min-h-[52px] px-5 py-3 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] disabled:opacity-60 text-white text-sm sm:text-base font-bold flex items-center justify-center gap-2.5 transition-colors"
                >
                  {detectingLoc ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                      <span>Mendeteksi Lokasi &amp; Cuaca Setempat...</span>
                    </>
                  ) : (
                    <>
                      <Compass className="w-5 h-5" aria-hidden="true" />
                      <span>Aktifkan Lokasi &amp; Cek Cuaca Setempat</span>
                    </>
                  )}
                </button>
              ) : (
                <div className="space-y-4">
                  <div
                    className={`rounded-xl border p-4 space-y-2 ${
                      weatherPreview.status === 'OPTIMAL'
                        ? 'bg-[#EEF4EA] border-[#1C5D24]/40 text-[#1C5D24]'
                        : weatherPreview.status === 'HEAVY_RAIN'
                        ? 'bg-[#FDECEC] border-[#9B2226] text-[#9B2226]'
                        : 'bg-[#FEF3C7] border-[#B45309] text-[#78350F]'
                    }`}
                  >
                    <div className="text-xs font-bold uppercase">
                      {weatherPreview.sourceLabel}
                    </div>
                    <div className="text-base font-extrabold">
                      {weatherPreview.status === 'OPTIMAL'
                        ? 'Cuaca Optimal untuk Pemupukan Jagung'
                        : weatherPreview.status === 'HEAVY_RAIN'
                        ? 'Peringatan Hujan Lebat — Tunda Pemupukan'
                        : 'Peringatan Lahan Kering — Tunda Pemupukan'}
                    </div>
                    <div className="text-sm tabular-nums">
                      Curah hujan 7 hari terakhir: <strong>{weatherPreview.rainfall7d} mm</strong> · Hari kering berturut-turut: <strong>{weatherPreview.dryDays} hari</strong>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleConfirmWeather}
                    className="w-full min-h-[52px] px-5 py-3 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] text-white text-sm sm:text-base font-bold flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                    <span>
                      {hasBlocks
                        ? 'Gunakan Cuaca Ini & Masuk ke Aplikasi'
                        : 'Lanjut Isi Informasi Lahan Jagung'}
                    </span>
                  </button>
                </div>
              )}

              {locError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-[#FEF3C7] border border-[#B45309] text-xs sm:text-sm font-medium text-[#78350F]"
                >
                  {locError}
                </div>
              )}

              <div className="pt-2 border-t border-[#E5E2D9] space-y-3">
                <button
                  type="button"
                  onClick={() => setShowManualWeather((v) => !v)}
                  className="text-xs font-bold text-[#1C5D24] underline"
                >
                  {showManualWeather
                    ? 'Sembunyikan pilihan cuaca manual'
                    : 'Atau pilih kondisi cuaca setempat secara manual'}
                </button>

                {showManualWeather && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleSelectManualWeather('OPTIMAL', 48, 2)}
                      className="min-h-[52px] p-3 rounded-xl border border-[#1C5D24]/40 bg-[#EEF4EA] hover:bg-[#E1ECDC] text-[#1C5D24] text-xs font-bold flex items-center justify-center gap-2"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Lembap / Optimal</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectManualWeather('HEAVY_RAIN', 148, 0)}
                      className="min-h-[52px] p-3 rounded-xl border border-[#9B2226] bg-[#FDECEC] hover:bg-red-100 text-[#9B2226] text-xs font-bold flex items-center justify-center gap-2"
                    >
                      <CloudRain className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Hujan Lebat (&gt;120 mm)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectManualWeather('DROUGHT', 4, 14)}
                      className="min-h-[52px] p-3 rounded-xl border border-[#B45309] bg-[#FEF3C7] hover:bg-amber-100 text-[#78350F] text-xs font-bold flex items-center justify-center gap-2"
                    >
                      <Sun className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Kemarau / Kering</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmitPlot} className="space-y-4">
              {onBackToLocation && (
                <button
                  type="button"
                  onClick={onBackToLocation}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#D6D2C5] bg-[#F4F3EE] hover:bg-[#EAE7DE] text-xs font-bold text-[#1C5D24] inline-flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Ubah Lokasi &amp; Cuaca Setempat</span>
                </button>
              )}
              <p className="text-sm text-[#57534E] leading-relaxed">
                Isi data petak jagung Anda. Perhitungan jadwal pupuk Dasar &amp; Susulan (berdasar HST), konversi panen pipilan kering 14% KA, buku kas, dan Field Log Dokter Jagung akan otomatis menyesuaikan data ini.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 [&>div]:min-w-0">
                <div>
                  <label htmlFor="onb-farmer" className="block text-xs font-bold text-[#141815] mb-1">
                    Nama Petani / Pemilik Lahan
                  </label>
                  <input
                    id="onb-farmer"
                    type="text"
                    required
                    value={farmerName}
                    onChange={(e) => setFarmerName(e.target.value)}
                    placeholder="Nama lengkap Anda"
                    className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] text-sm font-semibold text-[#141815]"
                  />
                </div>

                <div>
                  <label htmlFor="onb-block" className="block text-xs font-bold text-[#141815] mb-1">
                    Nama Petak / Lahan Jagung
                  </label>
                  <input
                    id="onb-block"
                    type="text"
                    required
                    value={blockName}
                    onChange={(e) => setBlockName(e.target.value)}
                    placeholder="Contoh: Petak A - Sawah Tadah Hujan"
                    className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] text-sm font-semibold text-[#141815]"
                  />
                </div>

                <div>
                  <label htmlFor="onb-village" className="block text-xs font-bold text-[#141815] mb-1">
                    Desa / Kecamatan Lahan
                  </label>
                  <input
                    id="onb-village"
                    type="text"
                    required
                    value={villageName}
                    onChange={(e) => setVillageName(e.target.value)}
                    placeholder="Contoh: Desa Sukamaju"
                    className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] text-sm font-semibold text-[#141815]"
                  />
                </div>

                <div>
                  <label htmlFor="onb-group" className="block text-xs font-bold text-[#141815] mb-1">
                    Kelompok Tani / Poktan
                  </label>
                  <input
                    id="onb-group"
                    type="text"
                    required
                    value={groupCode}
                    onChange={(e) => setGroupCode(e.target.value)}
                    placeholder="Contoh: KT-JAGUNG-01 atau MANDIRI"
                    className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] text-sm font-semibold text-[#141815]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <CornVarietySelector
                    idPrefix="onb"
                    varietyType={varietyType}
                    varietyCode={varietyCode}
                    compact
                    onChange={(next) => {
                      setVarietyType(next.varietyType);
                      setVarietyCode(next.varietyCode);
                      setVarietyName(next.varietyName);
                    }}
                  />
                </div>

                <div>
                  <label htmlFor="onb-planting-date" className="block text-xs font-bold text-[#141815] mb-1">
                    Tanggal Tanam
                  </label>
                  <input
                    id="onb-planting-date"
                    type="date"
                    required
                    value={plantingDate}
                    onChange={(e) => setPlantingDate(e.target.value)}
                    className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] text-sm font-bold tabular-nums text-[#141815]"
                  />
                </div>

                <div>
                  <label htmlFor="onb-area" className="block text-xs font-bold text-[#141815] mb-1">
                    Luas Lahan (Hektar)
                  </label>
                  <input
                    id="onb-area"
                    type="number"
                    min="0.1"
                    step="0.1"
                    required
                    value={areaHa}
                    onChange={(e) => handleAreaChange(e.target.value)}
                    className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] text-sm font-bold tabular-nums text-[#141815]"
                  />
                </div>

                <div>
                  <label htmlFor="onb-spacing" className="block text-xs font-bold text-[#141815] mb-1">
                    Jarak Tanam
                  </label>
                  <select
                    id="onb-spacing"
                    value={plantingSpacing}
                    onChange={(e) => handleSpacingChange(e.target.value as PlantingSpacingId)}
                    className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] bg-white text-sm font-semibold text-[#141815]"
                  >
                    {Object.values(PLANTING_SPACING_PRESETS).map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        {sp.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="onb-plants" className="block text-xs font-bold text-[#141815] mb-1">
                    Estimasi Populasi Tanaman
                  </label>
                  <input
                    id="onb-plants"
                    type="number"
                    min="1"
                    required
                    value={totalPlants}
                    onChange={(e) => setTotalPlants(e.target.value)}
                    className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] text-sm font-bold tabular-nums text-[#141815]"
                  />
                </div>

                <div>
                  <label htmlFor="onb-soil" className="block text-xs font-bold text-[#141815] mb-1">
                    Jenis Tanah / Tipologi
                  </label>
                  <select
                    id="onb-soil"
                    value={soilType}
                    onChange={(e) => setSoilType(e.target.value as SoilType)}
                    className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] bg-white text-sm font-semibold text-[#141815]"
                  >
                    <option value="mineral_fertile">Mineral Subur / Irigasi</option>
                    <option value="pmk">Lahan Kering Masam / PMK</option>
                    <option value="sandy">Tanah Berpasir / Tadah Hujan Kering</option>
                    <option value="tidal_swamp">Lahan Pasang Surut / Rawa Lebak</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="onb-topo" className="block text-xs font-bold text-[#141815] mb-1">
                    Topografi Lahan
                  </label>
                  <select
                    id="onb-topo"
                    value={topography}
                    onChange={(e) => setTopography(e.target.value as Topography)}
                    className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] bg-white text-sm font-semibold text-[#141815]"
                  >
                    <option value="flat">Datar (&lt;8%)</option>
                    <option value="undulating">Bergelombang (8–15%)</option>
                    <option value="hilly">Berbukit / Teras (&gt;15%)</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="onb-seed" className="block text-xs font-bold text-[#141815] mb-1">
                    Mutu Benih
                  </label>
                  <select
                    id="onb-seed"
                    value={seedStatus}
                    onChange={(e) => setSeedStatus(e.target.value as SeedStatus)}
                    className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] bg-white text-sm font-semibold text-[#141815]"
                  >
                    <option value="certified">Benih Unggul Bersertifikat (F1 / Komposit)</option>
                    <option value="non_certified">Benih Turunan / Non-Sertifikat (Kalibrasi 75%)</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="onb-cohort" className="block text-xs font-bold text-[#141815] mb-1">
                    Program Pendampingan
                  </label>
                  <select
                    id="onb-cohort"
                    value={cohort}
                    onChange={(e) => setCohort(e.target.value as TreatmentCohort)}
                    className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] bg-white text-sm font-semibold text-[#141815]"
                  >
                    <option value="PERLAKUAN_BUDIDAYA_TERPADU">
                      Perlakuan Budidaya Terpadu (BWD + PUTK)
                    </option>
                    <option value="DEMPLOT_PENDAMPINGAN">Demplot Pendampingan Kelompok</option>
                    <option value="BLOK_KONTROL_SWADAYA">Petak Kontrol Swadaya / Mandiri</option>
                  </select>
                </div>
              </div>

              <GardenLocationPicker
                coords={coords}
                onChangeCoords={setCoords}
                helperText="Opsional, namun sangat membantu untuk menandai letak petak jagung di Google Maps atau memasukkan koordinat lahan secara langsung."
              />

              {formError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-[#FDECEC] border border-[#9B2226] text-xs font-bold text-[#9B2226]"
                >
                  {formError}
                </div>
              )}

              <button
                type="submit"
                className="w-full min-h-[52px] px-5 py-3 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] text-white text-sm sm:text-base font-bold flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                <span>Simpan Data Lahan &amp; Mulai Aplikasi</span>
              </button>
            </form>
          )}
        </div>

        <div className="text-center text-xs text-[#57534E] space-y-1">
          <div className="flex items-center justify-center gap-1.5">
            <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Data lahan jagung Anda tersimpan pribadi pada akun Google Anda sendiri.</span>
          </div>
          <div className="font-medium">
            Created and developed by Pebri Adrianto Prasetia
          </div>
        </div>
      </div>
    </div>
  );
};
