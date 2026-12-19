import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CloudRain,
  Sun,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  SlidersHorizontal,
  Sprout,
  RefreshCw,
  MapPin,
  ChevronDown,
  ChevronUp,
  BarChart3,
} from 'lucide-react';
import type {
  BlockProfile,
  CashbookEntry,
  CornPhaseCode,
  DiagnosticReport,
  FarmerViewMode,
  FertilizationLog,
  HarvestLog,
  WeatherState,
  WeatherWindowStatus,
} from '../types/agronomy';
import { getVarietyCatalogItem } from '../data/fertilizerKnowledge';
import {
  buildMonthlyChartData,
  computeBlockMetrics,
  formatIdr,
  getActiveSeasonNumber,
  listBlockSeasons,
} from '../utils/farmMetrics';
import { calculateCornFertilizationPlan } from '../utils/agronomyEngine';
import { buildWeeklyAgenda } from '../utils/agendaEngine';
import { evaluateForecastAdvisory } from '../utils/weatherService';
import { WeeklyAgendaCard } from './beranda/WeeklyAgendaCard';
import { GardenLocationPicker, type GardenCoordinates, type LocationPickSource } from './GardenLocationPicker';

interface BerandaViewProps {
  block: BlockProfile;
  farmerMode: FarmerViewMode;
  weather: WeatherState;
  harvests: HarvestLog[];
  fertilizations: FertilizationLog[];
  cashbook: CashbookEntry[];
  diagnostics: DiagnosticReport[];
  onChangeWeather: (status: WeatherWindowStatus, rainfall7d: number, dryDays: number) => void;
  onRefreshWeatherNow?: () => Promise<{ ok: boolean; error?: string }>;
  onSyncLocationAndWeather?: (
    coords: GardenCoordinates,
    blockId?: string
  ) => Promise<{
    ok: boolean;
    status?: WeatherWindowStatus;
    rainfall7d?: number;
    dryDays?: number;
    error?: string;
  }>;
  onOpenQuickHarvest: () => void;
  onGoToTab: (tab: 'kebun' | 'dokter' | 'panen') => void;
}

const CORN_TIMELINE_STAGES: Array<{
  code: CornPhaseCode;
  shortLabel: string;
  mobileLabel: string;
  hstRange: string;
}> = [
  { code: 'PRA_TANAM', shortLabel: 'Tanam', mobileLabel: 'Tanam', hstRange: '0 HST' },
  { code: 'V1_V5', shortLabel: 'Vegetatif Awal', mobileLabel: 'Awal', hstRange: '1–20 HST' },
  { code: 'V6_VT', shortLabel: 'Cepat–Malai', mobileLabel: 'Malai', hstRange: '21–50 HST' },
  { code: 'R1_R3', shortLabel: 'Silking–Isi Biji', mobileLabel: 'Silking', hstRange: '51–75 HST' },
  { code: 'R4_R6', shortLabel: 'Masak–Panen', mobileLabel: 'Panen', hstRange: '76+ HST' },
];

export const BerandaView: React.FC<BerandaViewProps> = ({
  block,
  farmerMode,
  weather,
  harvests,
  fertilizations,
  cashbook,
  diagnostics,
  onChangeWeather,
  onRefreshWeatherNow,
  onSyncLocationAndWeather,
  onOpenQuickHarvest,
  onGoToTab,
}) => {
  const applyLab = farmerMode === 'profesional';
  const activeSeasonNumber = getActiveSeasonNumber(block);
  const seasonOptions = useMemo(
    () => listBlockSeasons(block, harvests, fertilizations, cashbook, diagnostics),
    [block, harvests, fertilizations, cashbook, diagnostics]
  );
  const [selectedSeason, setSelectedSeason] = useState<number>(activeSeasonNumber);
  const [refreshingWeather, setRefreshingWeather] = useState(false);
  const [weatherFeedback, setWeatherFeedback] = useState('');
  const [showWeatherSim, setShowWeatherSim] = useState(false);
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [showCharts, setShowCharts] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [pickerCoords, setPickerCoords] = useState<GardenCoordinates | null>(
    block.center_lat !== null && block.center_lng !== null
      ? { lat: block.center_lat, lng: block.center_lng }
      : null
  );
  const locSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setSelectedSeason(getActiveSeasonNumber(block));
    setHoveredMonthKey(null);
    setWeatherFeedback('');
    setShowLocationPicker(false);
  }, [block.id, block.active_season]);

  useEffect(() => {
    setPickerCoords(
      block.center_lat !== null && block.center_lng !== null
        ? { lat: block.center_lat, lng: block.center_lng }
        : null
    );
  }, [block.center_lat, block.center_lng]);

  useEffect(() => {
    return () => {
      if (locSyncTimerRef.current) clearTimeout(locSyncTimerRef.current);
    };
  }, []);

  const syncFromWeatherGatekeeper = useCallback(
    async (picked: GardenCoordinates) => {
      if (!onSyncLocationAndWeather) return;
      setRefreshingWeather(true);
      setWeatherFeedback('');
      const res = await onSyncLocationAndWeather(picked, block.id);
      setRefreshingWeather(false);
      setWeatherFeedback(
        res.ok
          ? `Weather Gatekeeper tersinkron untuk titik (${picked.lat.toFixed(4)}, ${picked.lng.toFixed(4)}) · Hujan 7 hr: ${res.rainfall7d ?? 0} mm.`
          : res.error ?? 'Koordinat lahan disimpan, tetapi sinkronisasi cuaca gagal.'
      );
    },
    [onSyncLocationAndWeather, block.id]
  );

  const handleWeatherLocationCommitted = useCallback(
    (picked: GardenCoordinates, source: LocationPickSource) => {
      setPickerCoords(picked);
      if (locSyncTimerRef.current) {
        clearTimeout(locSyncTimerRef.current);
        locSyncTimerRef.current = null;
      }
      if (source === 'manual') {
        locSyncTimerRef.current = setTimeout(() => {
          void syncFromWeatherGatekeeper(picked);
        }, 450);
      } else {
        void syncFromWeatherGatekeeper(picked);
      }
    },
    [syncFromWeatherGatekeeper]
  );

  const plan = useMemo(
    () => calculateCornFertilizationPlan(block, { applyLabCorrection: applyLab }),
    [block, applyLab]
  );

  const metrics = useMemo(
    () =>
      computeBlockMetrics(block, harvests, fertilizations, cashbook, diagnostics, {
        seasonNumber: selectedSeason,
      }),
    [block, harvests, fertilizations, cashbook, diagnostics, selectedSeason]
  );

  const monthlyData = useMemo(
    () => buildMonthlyChartData(block.id, harvests, cashbook, selectedSeason),
    [block.id, harvests, cashbook, selectedSeason]
  );

  const [hoveredMonthKey, setHoveredMonthKey] = useState<string | null>(null);

  const activePoint = useMemo(() => {
    if (monthlyData.length === 0) return null;
    if (hoveredMonthKey) {
      return (
        monthlyData.find((m) => m.monthKey === hoveredMonthKey) ??
        monthlyData[monthlyData.length - 1]
      );
    }
    return monthlyData[monthlyData.length - 1];
  }, [monthlyData, hoveredMonthKey]);

  const maxDryTons = Math.max(
    0.5,
    ...monthlyData.map((d) => d.dryGrain14Kg / 1000)
  );
  const maxMoisture = Math.max(25, ...monthlyData.map((d) => d.avgMoisturePct));
  const maxCash = Math.max(
    1000000,
    ...monthlyData.map((d) => Math.max(d.incomeIdr, d.expenseIdr))
  );

  const targetBlockTons = Math.round(plan.targetDryGrainTonHa * block.area_ha * 100) / 100;
  const activeVariety = getVarietyCatalogItem(block.variety_code, block.variety_type);
  const varietyLabel = block.variety_name || activeVariety.name;
  const healthLabel =
    metrics.healthStatus === 'HIJAU'
      ? 'Optimal'
      : metrics.healthStatus === 'KUNING'
        ? 'Perlu Perhatian'
        : 'Kritis / OPT';

  const handleRefreshWeather = async () => {
    if (!onRefreshWeatherNow || refreshingWeather) return;
    setRefreshingWeather(true);
    setWeatherFeedback('');
    const res = await onRefreshWeatherNow();
    setRefreshingWeather(false);
    setWeatherFeedback(
      res.ok ? 'Data curah hujan terbaru tersinkron dari satelit cuaca.' : res.error ?? 'Gagal menyegarkan cuaca.'
    );
  };

  const lastWeatherLabel = useMemo(() => {
    const raw = block.last_weather?.updated_at;
    if (!raw) return null;
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  }, [block.last_weather?.updated_at]);

  const forecastDays = weather.forecast_days ?? [];
  const forecastAdvisory = useMemo(
    () => evaluateForecastAdvisory(forecastDays),
    [forecastDays]
  );

  const weeklyAgenda = useMemo(
    () =>
      buildWeeklyAgenda({
        block,
        plan,
        fertilizations,
        diagnostics,
        weather,
      }),
    [block, plan, fertilizations, diagnostics, weather]
  );

  const formatShortDay = (isoDate: string, idx: number, compact = false): string => {
    if (idx === 0) return compact ? 'Ini' : 'Hari Ini';
    if (idx === 1) return compact ? 'Bsk' : 'Besok';
    const [y, m, d] = isoDate.split('-').map(Number);
    if (!y || !m || !d) return isoDate;
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.toLocaleDateString('id-ID', {
      weekday: 'short',
      ...(compact ? {} : { day: 'numeric' }),
      timeZone: 'UTC',
    });
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Plot Summary Header */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold text-[#57534E] dark:text-[#A4B2A6] flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>{block.farmer_name}</span>
            <span aria-hidden="true">·</span>
            <span>{block.village_name}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{block.farmer_group_code}</span>
            <span aria-hidden="true">·</span>
            <span className="break-words">
              Kelas Lahan {plan.landClass} · {varietyLabel} · {plan.phaseLabel}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 mt-1">
            <h1 className="text-2xl md:text-3xl font-extrabold text-[#141815] dark:text-[#F1F5F1] tracking-tight break-words min-w-0">
              {block.block_name}
            </h1>
            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1C5D24] dark:text-[#6EE07E] bg-[#EEF4EA] dark:bg-[#142618] border border-[#1C5D24]/25 dark:border-[#2C5B35] rounded-xl px-2.5 py-1.5 shrink-0">
              <span>Siklus:</span>
              <select
                aria-label="Pilih Musim Tanam Beranda"
                value={selectedSeason}
                onChange={(e) => setSelectedSeason(Number(e.target.value))}
                className="bg-transparent font-extrabold text-[#1C5D24] dark:text-[#6EE07E] focus:outline-none"
              >
                {seasonOptions.map((s) => (
                  <option key={s} value={s}>
                    Musim ke-{s} {s === activeSeasonNumber ? '(Aktif)' : '(Arsip)'}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full lg:w-auto">
          <button
            type="button"
            onClick={() => onGoToTab('kebun')}
            className="min-h-[44px] sm:min-h-[46px] px-3 sm:px-4 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#161D17] hover:bg-[#F4F3EE] dark:hover:bg-[#243027] text-xs sm:text-sm font-semibold text-[#141815] dark:text-[#F1F5F1] text-center whitespace-nowrap transition-colors"
          >
            Lihat Dosis Pupuk
          </button>
          <button
            type="button"
            onClick={onOpenQuickHarvest}
            className="min-h-[44px] sm:min-h-[46px] px-3 sm:px-4 py-2 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] dark:bg-[#237A30] dark:hover:bg-[#2C933B] text-white text-xs sm:text-sm font-bold text-center whitespace-nowrap transition-colors"
          >
            + Catat Panen Cepat
          </button>
        </div>
      </section>

      {selectedSeason !== activeSeasonNumber && (
        <div className="rounded-xl border border-[#B45309]/40 dark:border-[#785315] bg-[#FEF3C7] dark:bg-[#2B200B] px-4 py-3 text-xs sm:text-sm text-[#78350F] dark:text-[#FCD34D] flex flex-wrap items-center justify-between gap-2">
          <span>
            Anda sedang melihat <strong>Arsip Musim Tanam ke-{selectedSeason}</strong>. Data tidak tercampur dengan musim aktif saat ini (Musim ke-{activeSeasonNumber}).
          </span>
          <button
            type="button"
            onClick={() => setSelectedSeason(activeSeasonNumber)}
            className="font-extrabold underline text-[#78350F] dark:text-[#FCD34D]"
          >
            Kembali ke Musim Aktif
          </button>
        </div>
      )}

      {/* Corn HST Growth Stage Timeline Strip — Single Row on Mobile & Desktop */}
      <section
        aria-label="Lini Masa Fase Pertumbuhan Jagung"
        className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] p-3.5 sm:p-4 space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-[#141815] dark:text-[#F1F5F1]">
            <Sprout className="w-4 h-4 text-[#1C5D24] dark:text-[#6EE07E] shrink-0" aria-hidden="true" />
            <span>Fase Jagung (Tanam: {block.planting_date})</span>
          </div>
          <span className="text-[11px] sm:text-xs font-bold text-[#1C5D24] dark:text-[#6EE07E] tabular-nums">
            {plan.hstDays} HST · ±{plan.populationPerHa.toLocaleString('id-ID')} tan/ha
          </span>
        </div>

        <div className="grid grid-cols-5 gap-1 sm:gap-2">
          {CORN_TIMELINE_STAGES.map((stage, idx) => {
            const activeIdx = CORN_TIMELINE_STAGES.findIndex((s) => s.code === plan.phaseCode);
            const isActive = stage.code === plan.phaseCode;
            const isPassed = activeIdx > idx;
            return (
              <div
                key={stage.code}
                className={`rounded-xl border px-1.5 sm:px-3 py-1.5 sm:py-2 transition-colors min-w-0 text-center sm:text-left ${
                  isActive
                    ? 'bg-[#1C5D24] dark:bg-[#237A30] border-[#1C5D24] dark:border-[#237A30] text-white'
                    : isPassed
                      ? 'bg-[#EEF4EA] dark:bg-[#142618] border-[#1C5D24]/25 dark:border-[#2C5B35] text-[#1C5D24] dark:text-[#6EE07E]'
                      : 'bg-[#F4F3EE] dark:bg-[#1C251E] border-[#E5E2D9] dark:border-[#27332A] text-[#57534E] dark:text-[#A4B2A6]'
                }`}
              >
                <div className="text-[9px] sm:text-[11px] font-bold uppercase tracking-tight opacity-90 truncate">
                  {stage.hstRange.replace(' HST', '')}
                  <span className="hidden sm:inline"> HST</span>
                </div>
                <div className="text-[10px] sm:text-xs font-extrabold mt-0.5 truncate">
                  <span className="sm:hidden">{stage.mobileLabel}</span>
                  <span className="hidden sm:inline">{stage.shortLabel}</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Banner Weather Gatekeeper — Compact Mobile & Desktop */}
      <section
        aria-label="Weather Gatekeeper Jendela Pemupukan"
        className={`rounded-2xl border p-3.5 sm:p-4 md:p-5 space-y-3 ${
          weather.status === 'OPTIMAL'
            ? 'bg-[#EEF4EA] dark:bg-[#142618] border-[#1C5D24]/35 dark:border-[#2C5B35] text-[#1C5D24] dark:text-[#6EE07E]'
            : weather.status === 'HEAVY_RAIN'
              ? 'bg-[#FDECEC] dark:bg-[#2E1517] border-[#9B2226] dark:border-[#7F292E] text-[#9B2226] dark:text-[#FCA5A5]'
              : 'bg-[#FEF3C7] dark:bg-[#2B200B] border-[#B45309] dark:border-[#785315] text-[#78350F] dark:text-[#FCD34D]'
        }`}
      >
        {/* Top Compact Status + Quick Actions */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <div className="mt-0.5 shrink-0">
              {weather.status === 'OPTIMAL' ? (
                <CheckCircle2 className="w-5 h-5 text-[#1C5D24] dark:text-[#6EE07E]" aria-hidden="true" />
              ) : weather.status === 'HEAVY_RAIN' ? (
                <ShieldAlert className="w-5 h-5 text-[#9B2226] dark:text-[#FCA5A5]" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-[#B45309] dark:text-[#FBBF24]" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <h2 className="text-sm font-extrabold leading-snug">
                  Weather Gatekeeper:{' '}
                  {weather.status === 'OPTIMAL'
                    ? 'Pemupukan Optimal'
                    : weather.status === 'HEAVY_RAIN'
                      ? 'Tunda — Hujan Lebat (>120 mm)'
                      : 'Tunda — Kekeringan Lahan'}
                </h2>
                {lastWeatherLabel && (
                  <span className="text-[11px] font-semibold opacity-75 tabular-nums whitespace-nowrap">
                    Sinkron {lastWeatherLabel}
                  </span>
                )}
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs font-bold tabular-nums opacity-95">
                <span>Hujan 7 hr: {weather.rainfall_7d_mm} mm</span>
                <span aria-hidden="true">·</span>
                <span>Kering: {weather.dry_days_consecutive} hari</span>
                {block.center_lat !== null && block.center_lng !== null && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[11px]">
                      {block.center_lat.toFixed(4)}, {block.center_lng.toFixed(4)}
                    </span>
                  </>
                )}
              </div>

              <p className="text-xs mt-1 opacity-90 leading-snug">
                {weather.status === 'OPTIMAL' &&
                  'Tanah lembap ideal untuk pemupukan tugal & pembumbunan jagung.'}
                {weather.status === 'HEAVY_RAIN' &&
                  'Risiko tinggi pencucian Urea & KCl serta genangan akar. Tunda hingga surut.'}
                {weather.status === 'DROUGHT' &&
                  'Risiko penguapan Urea & stres kekeringan saat pengisian tongkol. Tunda pupuk.'}
              </p>

              {weatherFeedback && (
                <p className="text-[11px] font-bold mt-1">{weatherFeedback}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 sm:flex sm:items-center gap-1.5 shrink-0">
            {onSyncLocationAndWeather && (
              <button
                type="button"
                onClick={() => {
                  setShowLocationPicker((v) => !v);
                  setShowWeatherSim(false);
                }}
                aria-expanded={showLocationPicker}
                className={`min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                  showLocationPicker
                    ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white border-[#1C5D24] dark:border-[#237A30]'
                    : 'bg-white dark:bg-[#161D17] text-[#1C5D24] dark:text-[#6EE07E] border-[#1C5D24]/35 dark:border-[#2C5B35] hover:bg-[#EEF4EA] dark:hover:bg-[#1C2E20]'
                }`}
              >
                <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Lokasi Peta</span>
              </button>
            )}
            {onRefreshWeatherNow && (
              <button
                type="button"
                onClick={handleRefreshWeather}
                disabled={refreshingWeather}
                className="min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold border bg-white dark:bg-[#161D17] text-[#1C5D24] dark:text-[#6EE07E] border-[#1C5D24]/35 dark:border-[#2C5B35] hover:bg-[#EEF4EA] dark:hover:bg-[#1C2E20] flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-60 transition-colors"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 shrink-0 ${refreshingWeather ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{refreshingWeather ? 'Sinkron...' : 'Cuaca Live'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setShowWeatherSim((v) => !v);
                setShowLocationPicker(false);
              }}
              aria-expanded={showWeatherSim}
              className={`min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                showWeatherSim
                  ? 'bg-[#141815] dark:bg-[#F1F5F1] text-white dark:text-[#141815] border-[#141815] dark:border-[#F1F5F1]'
                  : 'bg-white/90 dark:bg-[#161D17] text-[#141815] dark:text-[#F1F5F1] border-[#D6D2C5] dark:border-[#344438] hover:bg-white dark:hover:bg-[#1C251E]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Simulasi</span>
            </button>
          </div>
        </div>

        {/* Collapsible Interactive Satellite + Coordinate Picker directly inside Weather Gatekeeper */}
        {showLocationPicker && onSyncLocationAndWeather && (
          <div className="pt-2.5 border-t border-current/15 text-[#141815] dark:text-[#F1F5F1]">
            <GardenLocationPicker
              key={`beranda-loc-${block.id}`}
              coords={pickerCoords}
              onChangeCoords={setPickerCoords}
              onCoordsCommitted={handleWeatherLocationCommitted}
              title={`Atur Lokasi Lahan — ${block.block_name}`}
              helperText="Gunakan GPS sekarang, cari nama desa atau ketuk titik lahan di peta satelit gratis, atau masukkan koordinat lahan. Weather Gatekeeper langsung menyinkronkan curah hujan & prakiraan 5 hari."
              defaultOpenOption="map"
              syncingWeather={refreshingWeather}
              weatherSyncNotice={weatherFeedback}
            />
          </div>
        )}

        {/* Collapsible Weather Simulation Bar */}
        {showWeatherSim && (
          <div
            role="group"
            aria-label="Simulasi Kondisi Cuaca Lahan"
            className="grid grid-cols-3 gap-1.5 pt-2.5 border-t border-current/15"
          >
            <button
              type="button"
              onClick={() => onChangeWeather('OPTIMAL', 54, 2)}
              className={`min-h-[40px] px-2 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold border flex items-center justify-center gap-1 transition-colors ${
                weather.status === 'OPTIMAL'
                  ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white border-[#1C5D24] dark:border-[#237A30]'
                  : 'bg-white dark:bg-[#161D17] text-[#141815] dark:text-[#F1F5F1] border-[#D6D2C5] dark:border-[#344438]'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Optimal (54 mm)</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeWeather('HEAVY_RAIN', 148, 0)}
              className={`min-h-[40px] px-2 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold border flex items-center justify-center gap-1 transition-colors ${
                weather.status === 'HEAVY_RAIN'
                  ? 'bg-[#9B2226] dark:bg-[#B91C1C] text-white border-[#9B2226] dark:border-[#B91C1C]'
                  : 'bg-white dark:bg-[#161D17] text-[#141815] dark:text-[#F1F5F1] border-[#D6D2C5] dark:border-[#344438]'
              }`}
            >
              <CloudRain className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Hujan &gt;120</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeWeather('DROUGHT', 4, 16)}
              className={`min-h-[40px] px-2 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold border flex items-center justify-center gap-1 transition-colors ${
                weather.status === 'DROUGHT'
                  ? 'bg-[#B45309] dark:bg-[#D97706] text-white border-[#B45309] dark:border-[#D97706]'
                  : 'bg-white dark:bg-[#161D17] text-[#141815] dark:text-[#F1F5F1] border-[#D6D2C5] dark:border-[#344438]'
              }`}
            >
              <Sun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Kering (16 hr)</span>
            </button>
          </div>
        )}

        {/* Compact Single-Row 5-Day Forecast Strip & Drying Window Advisory */}
        {forecastDays.length > 0 && (
          <div className="pt-2.5 border-t border-current/15 space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] sm:text-xs">
              <div className="font-extrabold tracking-wide tabular-nums">
                Prakiraan 5 Hari (48 Jam: {forecastAdvisory.forecast48hMm} mm)
              </div>
              <div className="font-semibold opacity-90">
                {weather.drying_window_label || forecastAdvisory.dryingWindowLabel}
              </div>
            </div>

            {weather.status === 'OPTIMAL' && forecastAdvisory.fertilizer48hWarning && (
              <div className="rounded-xl bg-[#FEF3C7] dark:bg-[#2B200B] border border-[#B45309]/50 dark:border-[#785315] px-3 py-2 text-xs font-semibold text-[#78350F] dark:text-[#FCD34D] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309] dark:text-[#FBBF24]" aria-hidden="true" />
                <span>{forecastAdvisory.fertilizer48hWarning}</span>
              </div>
            )}

            <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
              {forecastDays.slice(0, 5).map((day, idx) => {
                const isHeavy = day.precip_mm >= 25;
                const isRainy = day.precip_mm >= 5;
                return (
                  <div
                    key={day.date}
                    className={`rounded-xl border px-1.5 sm:px-3 py-2 bg-white/85 dark:bg-[#161D17]/95 text-[#141815] dark:text-[#F1F5F1] tabular-nums min-w-0 text-center sm:text-left ${
                      isHeavy
                        ? 'border-[#9B2226]/50 dark:border-[#7F292E]'
                        : isRainy
                          ? 'border-[#B45309]/35 dark:border-[#785315]'
                          : 'border-[#E5E2D9] dark:border-[#27332A]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 text-[10px] sm:text-[11px] font-bold text-[#57534E] dark:text-[#A4B2A6]">
                      <span className="truncate sm:hidden">{formatShortDay(day.date, idx, true)}</span>
                      <span className="truncate hidden sm:inline">{formatShortDay(day.date, idx, false)}</span>
                      <span className="hidden sm:inline shrink-0">{day.precip_prob_pct}%</span>
                    </div>
                    <div
                      className={`mt-1 text-xs sm:text-sm font-extrabold leading-tight ${
                        isHeavy
                          ? 'text-[#9B2226] dark:text-[#FCA5A5]'
                          : isRainy
                            ? 'text-[#B45309] dark:text-[#FBBF24]'
                            : 'text-[#1C5D24] dark:text-[#6EE07E]'
                      }`}
                    >
                      {day.precip_mm.toFixed(1)}
                      <span className="text-[10px] font-semibold"> mm</span>
                    </div>
                    <div className="text-[10px] sm:text-[11px] text-[#57534E] dark:text-[#A4B2A6] mt-0.5 leading-tight">
                      <span className="sm:hidden">{day.precip_prob_pct}%</span>
                      <span className="hidden sm:inline">
                        {Math.round(day.temp_min_c)}°–{Math.round(day.temp_max_c)}°C
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Weekly Agenda & Reminders (Active Season) */}
      {selectedSeason === activeSeasonNumber && (
        <WeeklyAgendaCard
          agenda={weeklyAgenda}
          varietyName={varietyLabel}
          onAction={(actionTab) => {
            if (actionTab === 'harvest') {
              onOpenQuickHarvest();
            } else {
              onGoToTab(actionTab);
            }
          }}
        />
      )}

      {/* Non-Certified Seed Warning Banner (if applicable) */}
      {plan.isHypotheticalBlanket && (
        <div className="rounded-2xl border border-[#B45309] dark:border-[#785315] bg-[#FEF3C7] dark:bg-[#2B200B] p-4 text-[#78350F] dark:text-[#FCD34D]">
          <div className="text-sm font-bold">
            Rekomendasi Konservatif — Benih Turunan / Non-Sertifikat (75%)
          </div>
          <p className="text-xs sm:text-sm mt-1">
            Petak ini menggunakan benih non-sertifikat / asalan. Dosis pupuk dan target hasil pipilan 14% KA dikalibrasi sebesar 75% untuk mencegah pemborosan biaya pupuk.
          </p>
        </div>
      )}

      {/* Grid KPI 2x2 on Mobile / 4-col on Desktop */}
      <section
        aria-label="Indikator Kinerja Utama Petak Jagung"
        className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 [&>div]:min-w-0"
      >
        <div className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] p-3 sm:p-4">
          <div className="text-[10px] sm:text-xs font-bold text-[#57534E] dark:text-[#A4B2A6] uppercase tracking-wide truncate">
            Hasil 14% KA
          </div>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-1.5">
            <span className="text-xl sm:text-2xl font-extrabold text-[#1C5D24] dark:text-[#6EE07E] tabular-nums">
              {metrics.yieldTonHa.toFixed(1)}
            </span>
            <span className="text-xs font-semibold text-[#57534E] dark:text-[#A4B2A6]">t/ha</span>
          </div>
          <div className="mt-1 text-[11px] text-[#57534E] dark:text-[#A4B2A6] tabular-nums truncate">
            Target ({plan.landClass}):{' '}
            <span className="font-bold text-[#141815] dark:text-[#F1F5F1]">
              {metrics.targetYieldTonHa.toFixed(1)} t/ha
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] p-3 sm:p-4">
          <div className="text-[10px] sm:text-xs font-bold text-[#57534E] dark:text-[#A4B2A6] uppercase tracking-wide truncate">
            Kadar Air &amp; Bobot
          </div>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-1.5">
            <span className="text-xl sm:text-2xl font-extrabold text-[#141815] dark:text-[#F1F5F1] tabular-nums">
              {metrics.avgMoisturePct > 0 ? `${metrics.avgMoisturePct.toFixed(1)}%` : '—'}
            </span>
            <span className="text-xs font-semibold text-[#57534E] dark:text-[#A4B2A6]">KA</span>
          </div>
          <div className="mt-1 text-[11px] text-[#57534E] dark:text-[#A4B2A6] tabular-nums truncate">
            Total:{' '}
            <span className="font-bold text-[#141815] dark:text-[#F1F5F1]">
              {metrics.seasonalDryGrainKg.toLocaleString('id-ID')} kg
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] p-3 sm:p-4">
          <div className="text-[10px] sm:text-xs font-bold text-[#57534E] dark:text-[#A4B2A6] uppercase tracking-wide truncate">
            HPP Kering 14%
          </div>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-1">
            <span className="text-lg sm:text-2xl font-extrabold text-[#141815] dark:text-[#F1F5F1] tabular-nums truncate">
              {formatIdr(metrics.hppPerKgDryIdr)}
            </span>
            <span className="text-xs font-semibold text-[#57534E] dark:text-[#A4B2A6]">/kg</span>
          </div>
          <div className="mt-1 text-[11px] text-[#57534E] dark:text-[#A4B2A6] tabular-nums truncate">
            Margin:{' '}
            <span
              className={`font-bold ${
                metrics.netMarginIdr >= 0
                  ? 'text-[#1C5D24] dark:text-[#6EE07E]'
                  : 'text-[#9B2226] dark:text-[#FCA5A5]'
              }`}
            >
              {formatIdr(metrics.netMarginIdr)}
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] p-3 sm:p-4">
          <div className="text-[10px] sm:text-xs font-bold text-[#57534E] dark:text-[#A4B2A6] uppercase tracking-wide truncate">
            Kepatuhan N-P-K
          </div>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-1.5">
            <span className="text-xl sm:text-2xl font-extrabold text-[#1C5D24] dark:text-[#6EE07E] tabular-nums">
              {metrics.compliancePct}%
            </span>
            <span className="text-[11px] font-semibold text-[#57534E] dark:text-[#A4B2A6] tabular-nums">
              MT {selectedSeason}
            </span>
          </div>
          <div className="mt-1.5 w-full h-2 bg-[#E5E2D9] dark:bg-[#243027] rounded-md overflow-hidden">
            <div
              className="h-full bg-[#1C5D24] dark:bg-[#34A853] rounded-md transition-all"
              style={{ width: `${metrics.compliancePct}%` }}
            />
          </div>
          <div className="mt-1.5 grid grid-cols-3 gap-0.5 text-[10px] sm:text-[11px] font-bold text-[#57534E] dark:text-[#A4B2A6] tabular-nums">
            <span>N:{metrics.complianceBreakdown.nPct}%</span>
            <span>P:{metrics.complianceBreakdown.pPct}%</span>
            <span>K:{metrics.complianceBreakdown.kPct}%</span>
          </div>
        </div>
      </section>

      {/* Synchronized Charts Section — Collapsible on Mobile to Prevent Long Scrolling */}
      <section
        aria-label="Grafik Tersinkronisasi Kinerja Lahan"
        className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] overflow-hidden"
      >
        <button
          type="button"
          onClick={() => setShowCharts((v) => !v)}
          aria-expanded={showCharts}
          className="w-full px-4 py-3 flex items-center justify-between gap-2 bg-[#FAFAF7] dark:bg-[#131914] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E] text-left transition-colors"
        >
          <div className="flex items-center gap-2 min-w-0">
            <BarChart3 className="w-4 h-4 text-[#1C5D24] dark:text-[#6EE07E] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-[#141815] dark:text-[#F1F5F1] truncate">
                Grafik Bulanan Hasil &amp; Kas (MT {selectedSeason})
              </h2>
              {activePoint && (
                <p className="text-[11px] text-[#57534E] dark:text-[#A4B2A6] tabular-nums truncate">
                  {activePoint.monthLabel}: {(activePoint.dryGrain14Kg / 1000).toFixed(2)} t · Masuk {formatIdr(activePoint.incomeIdr)} · Keluar {formatIdr(activePoint.expenseIdr)}
                </p>
              )}
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1C5D24] dark:text-[#6EE07E] shrink-0">
            <span className="hidden sm:inline">{showCharts ? 'Sembunyikan' : 'Tampilkan'}</span>
            {showCharts ? (
              <ChevronUp className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            )}
          </span>
        </button>

        {showCharts && (
        <div className="p-3.5 sm:p-4 border-t border-[#E5E2D9] dark:border-[#27332A] grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {/* Chart 1: Pipilan Kering 14% & Kadar Air */}
          <div className="bg-[#FAFAF7] dark:bg-[#131914] rounded-xl border border-[#E5E2D9] dark:border-[#27332A] p-3.5 sm:p-4 min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-[#141815] dark:text-[#F1F5F1]">
                  Pipilan Kering 14% &amp; Kadar Air
                </h3>
                <p className="text-xs text-[#57534E] dark:text-[#A4B2A6] tabular-nums">
                  Target total petak musim ini: {targetBlockTons.toFixed(2)} ton kering 14%
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs font-semibold shrink-0">
                <span className="flex items-center gap-1 text-[#1C5D24] dark:text-[#6EE07E]">
                  <span className="w-3 h-3 rounded-sm bg-[#1C5D24] dark:bg-[#34A853] inline-block" /> Ton 14%
                </span>
                <span className="flex items-center gap-1 text-[#B45309] dark:text-[#FBBF24]">
                  <span className="w-3 h-0.5 bg-[#B45309] dark:bg-[#FBBF24] inline-block" /> KA (%)
                </span>
              </div>
            </div>

            {monthlyData.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-sm text-[#57534E] dark:text-[#A4B2A6]">
                Belum ada riwayat panen jagung pada musim ini untuk grafik.
              </div>
            ) : (
              <div>
                <svg
                  viewBox="0 0 420 200"
                  className="w-full h-auto aspect-[420/200] max-h-56 select-none"
                  role="img"
                  aria-label="Grafik Pipilan Kering 14 Persen dan Kadar Air"
                >
                  {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                    const y = 165 - t * 135;
                    return (
                      <line
                        key={t}
                        x1={36}
                        y1={y}
                        x2={405}
                        y2={y}
                        className="stroke-[#E5E2D9] dark:stroke-[#27332A]"
                        strokeWidth={1}
                      />
                    );
                  })}

                  {/* Bars */}
                  {monthlyData.map((pt, idx) => {
                    const step = 360 / monthlyData.length;
                    const barW = Math.min(36, step * 0.56);
                    const cx = 42 + idx * step + step / 2;
                    const dryTons = pt.dryGrain14Kg / 1000;
                    const barH = (dryTons / (maxDryTons * 1.35)) * 135;
                    const isSelected = activePoint?.monthKey === pt.monthKey;
                    const labelInside = barH >= 22;

                    return (
                      <g
                        key={pt.monthKey}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredMonthKey(pt.monthKey)}
                        onClick={() => setHoveredMonthKey(pt.monthKey)}
                      >
                        {dryTons > 0 && (
                          <rect
                            x={cx - barW / 2}
                            y={165 - barH}
                            width={barW}
                            height={Math.max(2, barH)}
                            rx={4}
                            className={
                              isSelected
                                ? 'fill-[#1C5D24] dark:fill-[#34A853]'
                                : 'fill-[#5B7A4A] dark:fill-[#2B6E3A]'
                            }
                          />
                        )}
                        <text
                          x={cx}
                          y={184}
                          textAnchor="middle"
                          fontSize={10}
                          fontWeight={isSelected ? 700 : 500}
                          className="fill-[#57534E] dark:fill-[#A4B2A6]"
                        >
                          {pt.monthLabel}
                        </text>
                        {dryTons > 0 && (
                          <text
                            x={cx}
                            y={labelInside ? 165 - barH + 13 : 160 - barH}
                            textAnchor="middle"
                            fontSize={9}
                            fontWeight={700}
                            className={
                              labelInside
                                ? 'fill-white'
                                : 'fill-[#141815] dark:fill-[#F1F5F1]'
                            }
                          >
                            {dryTons.toFixed(1)}t
                          </text>
                        )}
                      </g>
                    );
                  })}

                  {/* Moisture Trend Polyline */}
                  {monthlyData.filter((d) => d.avgMoisturePct > 0).length > 1 && (
                    <polyline
                      fill="none"
                      className="stroke-[#B45309] dark:stroke-[#FBBF24]"
                      strokeWidth={2.5}
                      points={monthlyData
                        .map((pt, idx) => ({ pt, idx }))
                        .filter(({ pt }) => pt.avgMoisturePct > 0)
                        .map(({ pt, idx }) => {
                          const step = 360 / monthlyData.length;
                          const cx = 42 + idx * step + step / 2;
                          const y = 165 - (pt.avgMoisturePct / (maxMoisture * 1.15)) * 135;
                          return `${cx},${y}`;
                        })
                        .join(' ')}
                    />
                  )}
                  {monthlyData.map((pt, idx) => {
                    if (pt.avgMoisturePct <= 0) return null;
                    const step = 360 / monthlyData.length;
                    const cx = 42 + idx * step + step / 2;
                    const y = 165 - (pt.avgMoisturePct / (maxMoisture * 1.15)) * 135;
                    return (
                      <circle
                        key={`ka-${pt.monthKey}`}
                        cx={cx}
                        cy={y}
                        r={4}
                        className="fill-[#FEF3C7] dark:fill-[#2B200B] stroke-[#B45309] dark:stroke-[#FBBF24]"
                        strokeWidth={2}
                      />
                    );
                  })}
                </svg>
              </div>
            )}
          </div>

          {/* Chart 2: Pendapatan vs Pengeluaran */}
          <div className="bg-[#FAFAF7] dark:bg-[#131914] rounded-xl border border-[#E5E2D9] dark:border-[#27332A] p-3.5 sm:p-4 min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-[#141815] dark:text-[#F1F5F1]">
                  Pendapatan vs Pengeluaran
                </h3>
                <p className="text-xs text-[#57534E] dark:text-[#A4B2A6]">
                  Klik atau arahkan ke bulan untuk menyinkronkan grafik
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs font-semibold shrink-0">
                <span className="flex items-center gap-1 text-[#1C5D24] dark:text-[#6EE07E]">
                  <span className="w-3 h-3 rounded-sm bg-[#1C5D24] dark:bg-[#34A853] inline-block" /> Masuk
                </span>
                <span className="flex items-center gap-1 text-[#9B2226] dark:text-[#FCA5A5]">
                  <span className="w-3 h-3 rounded-sm bg-[#9B2226] dark:bg-[#EF4444] inline-block" /> Keluar
                </span>
              </div>
            </div>

            {monthlyData.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-sm text-[#57534E] dark:text-[#A4B2A6]">
                Belum ada transaksi kas pada petak ini.
              </div>
            ) : (
              <div>
                <svg
                  viewBox="0 0 420 200"
                  className="w-full h-auto aspect-[420/200] max-h-56 select-none"
                  role="img"
                  aria-label="Grafik Pendapatan vs Pengeluaran Bulanan"
                >
                  {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                    const y = 165 - t * 135;
                    return (
                      <line
                        key={t}
                        x1={36}
                        y1={y}
                        x2={405}
                        y2={y}
                        className="stroke-[#E5E2D9] dark:stroke-[#27332A]"
                        strokeWidth={1}
                      />
                    );
                  })}

                  {monthlyData.map((pt, idx) => {
                    const step = 360 / monthlyData.length;
                    const barW = Math.min(18, step * 0.32);
                    const cx = 42 + idx * step + step / 2;
                    const incH = (pt.incomeIdr / (maxCash * 1.15)) * 135;
                    const expH = (pt.expenseIdr / (maxCash * 1.15)) * 135;
                    const isSelected = activePoint?.monthKey === pt.monthKey;

                    return (
                      <g
                        key={pt.monthKey}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredMonthKey(pt.monthKey)}
                        onClick={() => setHoveredMonthKey(pt.monthKey)}
                      >
                        {isSelected && (
                          <rect
                            x={cx - step * 0.42}
                            y={18}
                            width={step * 0.84}
                            height={152}
                            rx={6}
                            className="fill-[#F4F3EE] dark:fill-[#1C251E]"
                          />
                        )}
                        {pt.incomeIdr > 0 && (
                          <rect
                            x={cx - barW - 2}
                            y={165 - incH}
                            width={barW}
                            height={Math.max(2, incH)}
                            rx={3}
                            className="fill-[#1C5D24] dark:fill-[#34A853]"
                          />
                        )}
                        {pt.expenseIdr > 0 && (
                          <rect
                            x={cx + 2}
                            y={165 - expH}
                            width={barW}
                            height={Math.max(2, expH)}
                            rx={3}
                            className="fill-[#9B2226] dark:fill-[#EF4444]"
                          />
                        )}
                        <text
                          x={cx}
                          y={184}
                          textAnchor="middle"
                          fontSize={10}
                          fontWeight={isSelected ? 700 : 500}
                          className="fill-[#57534E] dark:fill-[#A4B2A6]"
                        >
                          {pt.monthLabel}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}
          </div>
        </div>
        )}
      </section>

      {/* Mode Pakar Extra Diagnostic & Population Card */}
      {farmerMode === 'profesional' && (
        <section className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] p-4 sm:p-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-base font-bold text-[#141815] dark:text-[#F1F5F1]">
                Ringkasan Agronomi Pakar — {block.block_name}
              </h3>
              <p className="text-xs text-[#57534E] dark:text-[#A4B2A6] mt-0.5 tabular-nums">
                Populasi: {plan.populationPerHa.toLocaleString('id-ID')} tanaman/ha · Fase: {plan.phaseLabel} · Status Kesehatan: {healthLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onGoToTab('dokter')}
              className="min-h-[44px] sm:min-h-[48px] px-4 py-2 rounded-xl border border-[#1C5D24] dark:border-[#2C5B35] text-[#1C5D24] dark:text-[#6EE07E] hover:bg-[#EEF4EA] dark:hover:bg-[#142618] text-sm font-bold whitespace-nowrap shrink-0 transition-colors"
            >
              Buka Dokter Jagung
            </button>
          </div>
        </section>
      )}
    </div>
  );
};
