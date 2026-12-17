import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  CloudRain,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  Moon,
  ShieldCheck,
  Sprout,
  Sun,
} from 'lucide-react';
import {
  getVarietyCatalogItem,
  PLANTING_SPACING_PRESETS,
} from '../data/fertilizerKnowledge';
import type { UserCoordinates } from '../store/useFarmStore';
import type { AppTheme } from '../hooks/useTheme';
import { GardenLocationPicker, type LocationPickSource } from './GardenLocationPicker';
import { CornVarietySelector } from './pupuk/CornVarietySelector';
import { BrandEmblem } from './BrandLogo';
import { fetchOpenMeteoWeather } from '../utils/weatherService';
import { parseNumericInput, sanitizeNumericInput } from '../utils/numericInput';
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
  theme: AppTheme;
  onToggleTheme: () => void;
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
  theme,
  onToggleTheme,
  onCompleteLocation,
  onCreateBlock,
  onBackToLocation,
  onOpenResearcherAuth,
  onSignOut,
}) => {
  const isDark = theme === 'dark';
  const [syncingWeather, setSyncingWeather] = useState(false);
  const [weatherNotice, setWeatherNotice] = useState('');
  const [weatherPreview, setWeatherPreview] = useState<WeatherPreview | null>(null);
  const [showManualWeather, setShowManualWeather] = useState(false);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const weatherReqSeqRef = useRef(0);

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

  useEffect(() => {
    return () => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    };
  }, []);

  const syncWeatherForCoords = useCallback(
    async (picked: UserCoordinates, source: LocationPickSource) => {
      const reqId = ++weatherReqSeqRef.current;
      setSyncingWeather(true);
      setWeatherNotice('');

      const sourcePrefix =
        source === 'gps'
          ? 'GPS perangkat'
          : source === 'map'
            ? 'Peta Google Maps'
            : 'Koordinat lahan';

      try {
        const snap = await fetchOpenMeteoWeather(picked.lat, picked.lng);
        if (reqId !== weatherReqSeqRef.current) return;
        setWeatherPreview({
          status: snap.status,
          rainfall7d: snap.rainfall_7d_mm,
          dryDays: snap.dry_days_consecutive,
          coords: picked,
          sourceLabel: `Weather Gatekeeper tersinkron · ${sourcePrefix} (${picked.lat.toFixed(4)}, ${picked.lng.toFixed(4)})`,
          extras: {
            forecast_days: snap.forecast_days,
            forecast_48h_mm: snap.forecast_48h_mm,
            drying_window_label: snap.drying_window_label,
          },
        });
        setWeatherNotice(
          `Cuaca & prakiraan 5 hari tersinkron (${picked.lat.toFixed(4)}, ${picked.lng.toFixed(4)}) · Hujan 7 hari: ${snap.rainfall_7d_mm} mm.`
        );
      } catch {
        if (reqId !== weatherReqSeqRef.current) return;
        setWeatherPreview({
          status: 'OPTIMAL',
          rainfall7d: 48,
          dryDays: 2,
          coords: picked,
          sourceLabel: `Titik ${sourcePrefix} tersimpan (${picked.lat.toFixed(4)}, ${picked.lng.toFixed(4)}) — estimasi cuaca optimal`,
        });
        setWeatherNotice(
          'Koordinat lahan tersimpan. Layanan satelit cuaca sedang padat, Anda bisa lanjut dengan estimasi optimal atau pilih kondisi manual.'
        );
        setShowManualWeather(true);
      } finally {
        if (reqId === weatherReqSeqRef.current) {
          setSyncingWeather(false);
        }
      }
    },
    []
  );

  const handleStep1CoordsCommitted = useCallback(
    (picked: UserCoordinates, source: LocationPickSource) => {
      setCoords(picked);
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      if (source === 'manual') {
        syncTimerRef.current = setTimeout(() => {
          void syncWeatherForCoords(picked, source);
        }, 450);
      } else {
        void syncWeatherForCoords(picked, source);
      }
    },
    [syncWeatherForCoords]
  );

  const handleAreaChange = (val: string) => {
    const cleaned = sanitizeNumericInput(val, { allowDecimal: true });
    setAreaHa(cleaned);
    const num = parseNumericInput(cleaned);
    if (Number.isFinite(num) && num > 0) {
      const pop = Math.round(num * PLANTING_SPACING_PRESETS[plantingSpacing].plantsPerHa);
      setTotalPlants(String(pop));
    }
  };

  const handleSpacingChange = (nextSpacing: PlantingSpacingId) => {
    setPlantingSpacing(nextSpacing);
    const num = parseNumericInput(areaHa);
    if (Number.isFinite(num) && num > 0) {
      const pop = Math.round(num * PLANTING_SPACING_PRESETS[nextSpacing].plantsPerHa);
      setTotalPlants(String(pop));
    }
  };

  const inputCls =
    'w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-semibold text-[#141815] dark:text-[#F1F5F1] placeholder:text-[#57534E]/70 dark:placeholder:text-[#A4B2A6]/70';

  if (!initialCloudLoaded) {
    return (
      <div className="min-h-dvh bg-[#FAFAF7] dark:bg-[#0E130F] flex items-center justify-center p-4 sm:p-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] transition-colors">
        <div className="max-w-md w-full bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] p-6 sm:p-8 text-center space-y-3">
          <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
            <BrandEmblem size="xl" />
            <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#1C5D24] dark:bg-[#237A30] text-white flex items-center justify-center border-2 border-white dark:border-[#161D17]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            </span>
          </div>
          <h1 className="font-display text-xl font-extrabold text-[#1C5D24] dark:text-[#6EE07E]">Jagung Pintar</h1>
          <p className="text-sm text-[#57534E] dark:text-[#A4B2A6]">
            Menyiapkan data petak lahan jagung dan profil akun Google Anda...
          </p>
        </div>
      </div>
    );
  }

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
    const areaNum = parseNumericInput(areaHa);
    const plantsNum = Math.round(parseNumericInput(totalPlants));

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
    if (!Number.isFinite(plantsNum) || plantsNum <= 0 || plantsNum > 10000000) {
      setFormError('Populasi tanaman jagung wajib antara 1 sampai 10.000.000 tanaman.');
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
    <div className="min-h-dvh bg-[#FAFAF7] dark:bg-[#0E130F] text-[#141815] dark:text-[#F1F5F1] flex flex-col justify-between px-3 sm:px-4 md:p-8 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] transition-colors">
      <div className="max-w-2xl w-full mx-auto space-y-5 my-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-[#57534E] dark:text-[#A4B2A6]">
          <div className="flex flex-wrap items-center gap-2 font-semibold min-w-0">
            <BrandEmblem size="sm" />
            <span className="font-display text-sm text-[#1C5D24] dark:text-[#6EE07E] font-extrabold shrink-0">Jagung Pintar</span>
            <span aria-hidden="true">·</span>
            <span className="break-all">{userEmail || userDisplayName}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap'}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#161D17] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E] font-semibold text-[#141815] dark:text-[#F1F5F1] flex items-center gap-1.5 transition-colors"
            >
              {isDark ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-[#FBBF24] shrink-0" aria-hidden="true" />
                  <span>Terang</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-[#1C5D24] shrink-0" aria-hidden="true" />
                  <span>Gelap</span>
                </>
              )}
            </button>
            {isFirebaseAdmin && (
              <button
                type="button"
                onClick={onOpenResearcherAuth}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] dark:bg-[#237A30] dark:hover:bg-[#2C933B] text-white font-bold flex items-center gap-1.5 text-left transition-colors"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Pemantauan Peneliti / Owner</span>
              </button>
            )}
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#161D17] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E] font-semibold text-[#141815] dark:text-[#F1F5F1] flex items-center gap-1.5 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        </div>

        <div className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] p-4 sm:p-6 md:p-8 space-y-6">
          <div className="flex items-center justify-between gap-3 border-b border-[#E5E2D9] dark:border-[#27332A] pb-4">
            <div className="min-w-0">
              <div className="text-xs font-extrabold uppercase tracking-wide text-[#B45309] dark:text-[#FBBF24]">
                Langkah {stepNumber} dari {totalSteps}
              </div>
              <h1 className="text-xl md:text-2xl font-extrabold text-[#141815] dark:text-[#F1F5F1] mt-0.5">
                {!locationConfigured
                  ? 'Aktifkan Lokasi & Kondisi Cuaca Setempat'
                  : 'Lengkapi Data Petak Lahan Jagung'}
              </h1>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-[#EEF4EA] dark:bg-[#142618] border border-[#1C5D24]/25 dark:border-[#2C5B35] text-[#1C5D24] dark:text-[#6EE07E] flex items-center justify-center shrink-0">
              {!locationConfigured ? (
                <MapPin className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Sprout className="w-5 h-5" aria-hidden="true" />
              )}
            </div>
          </div>

          {!locationConfigured ? (
            <div className="space-y-5">
              <p className="text-sm text-[#57534E] dark:text-[#A4B2A6] leading-relaxed">
                Tentukan lokasi lahan jagung Anda lewat <strong>GPS sekarang</strong>, <strong>pilih langsung di peta Google Maps</strong>, atau <strong>masukkan koordinat lahan</strong>. <em>Weather Gatekeeper</em> akan langsung membaca curah hujan 7 hari terakhir dan prakiraan 5 hari secara otomatis.
              </p>

              <GardenLocationPicker
                coords={coords}
                onChangeCoords={setCoords}
                onCoordsCommitted={handleStep1CoordsCommitted}
                title="Pilih Lokasi Lahan untuk Sinkronisasi Cuaca"
                helperText="Gunakan GPS perangkat, ketuk titik lahan pada peta Google Maps, atau masukkan/tempel koordinat lahan."
                defaultOpenOption="map"
                syncingWeather={syncingWeather}
                weatherSyncNotice={weatherNotice}
              />

              {weatherPreview && (
                <div className="space-y-4">
                  <div
                    className={`rounded-xl border p-4 space-y-2 ${
                      weatherPreview.status === 'OPTIMAL'
                        ? 'bg-[#EEF4EA] dark:bg-[#142618] border-[#1C5D24]/40 dark:border-[#2C5B35] text-[#1C5D24] dark:text-[#6EE07E]'
                        : weatherPreview.status === 'HEAVY_RAIN'
                        ? 'bg-[#FDECEC] dark:bg-[#2E1517] border-[#9B2226] dark:border-[#7F292E] text-[#9B2226] dark:text-[#FCA5A5]'
                        : 'bg-[#FEF3C7] dark:bg-[#2B200B] border-[#B45309] dark:border-[#785315] text-[#78350F] dark:text-[#FCD34D]'
                    }`}
                  >
                    <div className="text-xs font-bold uppercase break-words">
                      {weatherPreview.sourceLabel}
                    </div>
                    <div className="text-base font-extrabold">
                      {weatherPreview.status === 'OPTIMAL'
                        ? 'Weather Gatekeeper: Cuaca Optimal untuk Pemupukan'
                        : weatherPreview.status === 'HEAVY_RAIN'
                        ? 'Weather Gatekeeper: Hujan Lebat — Tunda Pemupukan'
                        : 'Weather Gatekeeper: Lahan Kering — Tunda Pemupukan'}
                    </div>
                    <div className="text-sm tabular-nums">
                      Curah hujan 7 hari terakhir: <strong>{weatherPreview.rainfall7d} mm</strong> · Hari kering berturut-turut: <strong>{weatherPreview.dryDays} hari</strong>
                      {typeof weatherPreview.extras?.forecast_48h_mm === 'number' && (
                        <>
                          {' · '}Prakiraan 48 jam: <strong>{weatherPreview.extras.forecast_48h_mm} mm</strong>
                        </>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleConfirmWeather}
                    className="w-full min-h-[52px] px-5 py-3 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] dark:bg-[#237A30] dark:hover:bg-[#2C933B] text-white text-sm sm:text-base font-bold flex items-center justify-center gap-2 transition-colors"
                  >
                    <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                    <span>
                      {hasBlocks
                        ? 'Gunakan Lokasi & Cuaca Ini'
                        : 'Lanjut Isi Informasi Lahan Jagung'}
                    </span>
                  </button>
                </div>
              )}

              <div className="pt-2 border-t border-[#E5E2D9] dark:border-[#27332A] space-y-3">
                <button
                  type="button"
                  onClick={() => setShowManualWeather((v) => !v)}
                  className="text-xs font-bold text-[#1C5D24] dark:text-[#6EE07E] underline"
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
                      className="min-h-[52px] p-3 rounded-xl border border-[#1C5D24]/40 dark:border-[#2C5B35] bg-[#EEF4EA] dark:bg-[#142618] hover:bg-[#E1ECDC] dark:hover:bg-[#1C3621] text-[#1C5D24] dark:text-[#6EE07E] text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Lembap / Optimal</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectManualWeather('HEAVY_RAIN', 148, 0)}
                      className="min-h-[52px] p-3 rounded-xl border border-[#9B2226] dark:border-[#7F292E] bg-[#FDECEC] dark:bg-[#2E1517] hover:bg-red-100 dark:hover:bg-[#3F1C1F] text-[#9B2226] dark:text-[#FCA5A5] text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                    >
                      <CloudRain className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Hujan Lebat (&gt;120 mm)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectManualWeather('DROUGHT', 4, 14)}
                      className="min-h-[52px] p-3 rounded-xl border border-[#B45309] dark:border-[#785315] bg-[#FEF3C7] dark:bg-[#2B200B] hover:bg-amber-100 dark:hover:bg-[#3D2D0E] text-[#78350F] dark:text-[#FCD34D] text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                    >
                      <Sun className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Kemarau / Kering</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmitPlot} noValidate className="space-y-4">
              {onBackToLocation && (
                <button
                  type="button"
                  onClick={onBackToLocation}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-[#F4F3EE] dark:bg-[#1C251E] hover:bg-[#EAE7DE] dark:hover:bg-[#243027] text-xs font-bold text-[#1C5D24] dark:text-[#6EE07E] inline-flex items-center gap-1.5 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Ubah Lokasi &amp; Cuaca Setempat</span>
                </button>
              )}
              <p className="text-sm text-[#57534E] dark:text-[#A4B2A6] leading-relaxed">
                Isi data petak jagung Anda. Perhitungan jadwal pupuk Dasar &amp; Susulan (berdasar HST), konversi panen pipilan kering 14% KA, buku kas, dan Field Log Dokter Jagung akan otomatis menyesuaikan data ini.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 [&>div]:min-w-0">
                <div>
                  <label htmlFor="onb-farmer" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                    Nama Petani / Pemilik Lahan
                  </label>
                  <input
                    id="onb-farmer"
                    type="text"
                    required
                    value={farmerName}
                    onChange={(e) => setFarmerName(e.target.value)}
                    placeholder="Nama lengkap Anda"
                    className={inputCls}
                  />
                </div>

                <div>
                  <label htmlFor="onb-block" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                    Nama Petak / Lahan Jagung
                  </label>
                  <input
                    id="onb-block"
                    type="text"
                    required
                    value={blockName}
                    onChange={(e) => setBlockName(e.target.value)}
                    placeholder="Contoh: Petak A - Sawah Tadah Hujan"
                    className={inputCls}
                  />
                </div>

                <div>
                  <label htmlFor="onb-village" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                    Desa / Kecamatan Lahan
                  </label>
                  <input
                    id="onb-village"
                    type="text"
                    required
                    value={villageName}
                    onChange={(e) => setVillageName(e.target.value)}
                    placeholder="Contoh: Desa Sukamaju"
                    className={inputCls}
                  />
                </div>

                <div>
                  <label htmlFor="onb-group" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                    Kelompok Tani / Poktan
                  </label>
                  <input
                    id="onb-group"
                    type="text"
                    required
                    value={groupCode}
                    onChange={(e) => setGroupCode(e.target.value)}
                    placeholder="Contoh: KT-JAGUNG-01 atau MANDIRI"
                    className={inputCls}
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
                  <label htmlFor="onb-planting-date" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                    Tanggal Tanam
                  </label>
                  <input
                    id="onb-planting-date"
                    type="date"
                    required
                    value={plantingDate}
                    onChange={(e) => setPlantingDate(e.target.value)}
                    className={`${inputCls} font-bold tabular-nums`}
                  />
                </div>

                <div>
                  <label htmlFor="onb-area" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                    Luas Lahan (Hektar)
                  </label>
                  <input
                    id="onb-area"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="Contoh: 0.75"
                    value={areaHa}
                    onChange={(e) => handleAreaChange(e.target.value)}
                    className={`${inputCls} font-bold tabular-nums`}
                  />
                </div>

                <div>
                  <label htmlFor="onb-spacing" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                    Jarak Tanam
                  </label>
                  <select
                    id="onb-spacing"
                    value={plantingSpacing}
                    onChange={(e) => handleSpacingChange(e.target.value as PlantingSpacingId)}
                    className={inputCls}
                  >
                    {Object.values(PLANTING_SPACING_PRESETS).map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        {sp.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="onb-plants" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                    Estimasi Populasi Tanaman
                  </label>
                  <input
                    id="onb-plants"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="Contoh: 66667"
                    value={totalPlants}
                    onChange={(e) =>
                      setTotalPlants(sanitizeNumericInput(e.target.value, { allowDecimal: true }))
                    }
                    className={`${inputCls} font-bold tabular-nums`}
                  />
                </div>

                <div>
                  <label htmlFor="onb-soil" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                    Jenis Tanah / Tipologi
                  </label>
                  <select
                    id="onb-soil"
                    value={soilType}
                    onChange={(e) => setSoilType(e.target.value as SoilType)}
                    className={inputCls}
                  >
                    <option value="mineral_fertile">Mineral Subur / Irigasi</option>
                    <option value="pmk">Lahan Kering Masam / PMK</option>
                    <option value="sandy">Tanah Berpasir / Tadah Hujan Kering</option>
                    <option value="tidal_swamp">Lahan Pasang Surut / Rawa Lebak</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="onb-topo" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                    Topografi Lahan
                  </label>
                  <select
                    id="onb-topo"
                    value={topography}
                    onChange={(e) => setTopography(e.target.value as Topography)}
                    className={inputCls}
                  >
                    <option value="flat">Datar (&lt;8%)</option>
                    <option value="undulating">Bergelombang (8–15%)</option>
                    <option value="hilly">Berbukit / Teras (&gt;15%)</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="onb-seed" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                    Mutu Benih
                  </label>
                  <select
                    id="onb-seed"
                    value={seedStatus}
                    onChange={(e) => setSeedStatus(e.target.value as SeedStatus)}
                    className={inputCls}
                  >
                    <option value="certified">Benih Unggul Bersertifikat (F1 / Komposit)</option>
                    <option value="non_certified">Benih Turunan / Non-Sertifikat (Kalibrasi 75%)</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="onb-cohort" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                    Program Pendampingan
                  </label>
                  <select
                    id="onb-cohort"
                    value={cohort}
                    onChange={(e) => setCohort(e.target.value as TreatmentCohort)}
                    className={inputCls}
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
                  className="p-3 rounded-xl bg-[#FDECEC] dark:bg-[#2E1517] border border-[#9B2226] dark:border-[#7F292E] text-xs font-bold text-[#9B2226] dark:text-[#FCA5A5]"
                >
                  {formError}
                </div>
              )}

              <button
                type="submit"
                className="w-full min-h-[52px] px-5 py-3 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] dark:bg-[#237A30] dark:hover:bg-[#2C933B] text-white text-sm sm:text-base font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                <span>Simpan Data Lahan &amp; Mulai Aplikasi</span>
              </button>
            </form>
          )}
        </div>

        <div className="text-center text-xs text-[#57534E] dark:text-[#A4B2A6] space-y-1">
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
