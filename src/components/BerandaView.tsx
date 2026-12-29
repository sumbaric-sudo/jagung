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
import type { AppTheme } from '../hooks/useTheme';
import { GardenLocationPicker, type GardenCoordinates, type LocationPickSource } from './GardenLocationPicker';
import heroBerandaImg from '../assets/images/hero_beranda_corn_1798269541008.jpg';
import senjaBerandaImg from '../assets/images/senja_beranda_editorial_1798550478859.jpg';

interface BerandaViewProps {
  block: BlockProfile;
  farmerMode: FarmerViewMode;
  weather: WeatherState;
  harvests: HarvestLog[];
  fertilizations: FertilizationLog[];
  cashbook: CashbookEntry[];
  diagnostics: DiagnosticReport[];
  theme?: AppTheme;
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
  theme = 'ladang',
  onChangeWeather,
  onRefreshWeatherNow,
  onSyncLocationAndWeather,
  onOpenQuickHarvest,
  onGoToTab,
}) => {
  const isEditorial = theme === 'senja';
  const isCockpit = theme === 'malam';
  const isLadang = !isEditorial && !isCockpit;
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
  const [chartView, setChartView] = useState<'yield' | 'cash'>('yield');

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

  const yieldChartNode = (
    <div className={isCockpit ? 'min-w-0' : 'bg-tp-note rounded-xl border border-tp-border p-3.5 sm:p-4 min-w-0'}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div className="min-w-0">
          <h3 className={isCockpit ? 'text-sm sm:text-base font-bold text-tp-ink' : 'text-base font-bold text-tp-ink'}>
            Pipilan Kering 14% &amp; Kadar Air
          </h3>
          <p className="text-xs text-tp-muted tabular-nums">
            Target total petak musim ini: {targetBlockTons.toFixed(2)} ton kering 14%
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs font-semibold shrink-0">
          <span className="flex items-center gap-1.5 text-tp-primary-text">
            <span className="w-2.5 h-2.5 rounded-sm bg-tp-primary inline-block" /> Ton 14%
          </span>
          <span className="flex items-center gap-1.5 text-tp-accent-icon">
            <span className="w-3 h-0.5 bg-tp-accent-icon inline-block" /> KA (%)
          </span>
        </div>
      </div>

      {monthlyData.length === 0 ? (
        <div className="h-48 flex items-center justify-center text-sm text-tp-muted text-center px-4">
          Belum ada riwayat panen jagung pada musim ini untuk grafik.
        </div>
      ) : (
        <div>
          <svg
            viewBox="0 0 420 200"
            className={`w-full h-auto aspect-[420/200] select-none ${isCockpit ? 'max-h-64' : 'max-h-56'}`}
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
                  className="stroke-tp-border"
                  strokeWidth={1}
                />
              );
            })}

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
                      rx={isCockpit ? 6 : 4}
                      className={
                        isSelected
                          ? 'fill-tp-primary'
                          : 'fill-tp-primary/65'
                      }
                    />
                  )}
                  <text
                    x={cx}
                    y={184}
                    textAnchor="middle"
                    fontSize={10}
                    fontWeight={isSelected ? 700 : 500}
                    className="fill-tp-muted"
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
                          : 'fill-tp-ink'
                      }
                    >
                      {dryTons.toFixed(1)}t
                    </text>
                  )}
                </g>
              );
            })}

            {monthlyData.filter((d) => d.avgMoisturePct > 0).length > 1 && (
              <polyline
                fill="none"
                className="stroke-tp-accent-icon"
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
                  className="fill-tp-accent-soft stroke-tp-accent-icon"
                  strokeWidth={2}
                />
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );

  const cashChartNode = (
    <div className={isCockpit ? 'min-w-0' : 'bg-tp-note rounded-xl border border-tp-border p-3.5 sm:p-4 min-w-0'}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div className="min-w-0">
          <h3 className={isCockpit ? 'text-sm sm:text-base font-bold text-tp-ink' : 'text-base font-bold text-tp-ink'}>
            Pendapatan vs Pengeluaran
          </h3>
          <p className="text-xs text-tp-muted">
            Klik atau arahkan ke bulan untuk menyinkronkan grafik
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs font-semibold shrink-0">
          <span className="flex items-center gap-1.5 text-tp-primary-text">
            <span className="w-2.5 h-2.5 rounded-sm bg-tp-primary inline-block" /> Masuk
          </span>
          <span className="flex items-center gap-1.5 text-tp-danger-text">
            <span className="w-2.5 h-2.5 rounded-sm bg-tp-danger inline-block" /> Keluar
          </span>
        </div>
      </div>

      {monthlyData.length === 0 ? (
        <div className="h-48 flex items-center justify-center text-sm text-tp-muted text-center px-4">
          Belum ada transaksi kas pada petak ini.
        </div>
      ) : (
        <div>
          <svg
            viewBox="0 0 420 200"
            className={`w-full h-auto aspect-[420/200] select-none ${isCockpit ? 'max-h-64' : 'max-h-56'}`}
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
                  className="stroke-tp-border"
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
                      rx={8}
                      className="fill-tp-note"
                    />
                  )}
                  {pt.incomeIdr > 0 && (
                    <rect
                      x={cx - barW - 2}
                      y={165 - incH}
                      width={barW}
                      height={Math.max(2, incH)}
                      rx={isCockpit ? 4 : 3}
                      className="fill-tp-primary"
                    />
                  )}
                  {pt.expenseIdr > 0 && (
                    <rect
                      x={cx + 2}
                      y={165 - expH}
                      width={barW}
                      height={Math.max(2, expH)}
                      rx={isCockpit ? 4 : 3}
                      className="fill-tp-danger"
                    />
                  )}
                  <text
                    x={cx}
                    y={184}
                    textAnchor="middle"
                    fontSize={10}
                    fontWeight={isSelected ? 700 : 500}
                    className="fill-tp-muted"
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
  );

  if (isCockpit) {
    const activeStageIdx = CORN_TIMELINE_STAGES.findIndex((s) => s.code === plan.phaseCode);
    const harvestCountdown = weeklyAgenda.harvestCountdown;
    const isActiveSeason = selectedSeason === activeSeasonNumber;

    return (
      <div className="radar-genz-scope space-y-4 sm:space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <section className="relative overflow-hidden lg:col-span-7 min-w-0 genz-surface genz-hero-mesh p-5 sm:p-6 flex flex-col">
            <img
              src={heroBerandaImg}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-center sm:object-right opacity-90"
            />
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 genz-hero-scrim" />
            <div className="relative z-10 flex flex-1 flex-col justify-between gap-5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-[11px] sm:text-xs text-tp-muted truncate min-w-0">
                  {block.farmer_name} · {block.village_name} · {varietyLabel}
                </p>
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-tp-ink bg-tp-note/90 border border-tp-border rounded-xl px-2.5 min-h-[40px] sm:min-h-[34px] shrink-0">
                  <span className="text-tp-muted">Siklus</span>
                  <select
                    aria-label="Pilih Musim Tanam Beranda"
                    value={selectedSeason}
                    onChange={(e) => setSelectedSeason(Number(e.target.value))}
                    className="bg-transparent font-bold text-tp-ink focus:outline-none"
                  >
                    {seasonOptions.map((s) => (
                      <option key={s} value={s}>
                        MT {s} {s === activeSeasonNumber ? '(Aktif)' : '(Arsip)'}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="space-y-1.5">
                <h1 className="font-display text-3xl sm:text-[36px] font-extrabold text-tp-ink leading-[1.08] tracking-tight text-balance break-words">
                  {block.block_name}
                </h1>
                <p className="text-xs sm:text-sm text-tp-muted tabular-nums">
                  Kelas {plan.landClass} · Tanam {block.planting_date} · ±{plan.populationPerHa.toLocaleString('id-ID')} tan/ha
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-2.5 pt-4 border-t border-tp-border/70">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <div className="text-sm font-bold text-tp-ink">
                    {plan.phaseLabel}
                    <span className="ml-2 font-mono text-xs font-semibold text-tp-primary-text tabular-nums">
                      {plan.hstDays} HST
                    </span>
                  </div>
                  <div className="text-xs text-tp-muted tabular-nums">
                    {harvestCountdown.isReady
                      ? `Siap panen (${harvestCountdown.currentHst}/${harvestCountdown.targetHst} HST)`
                      : `Estimasi panen ±${harvestCountdown.daysRemaining} hr (${harvestCountdown.estimatedDateStr})`}
                  </div>
                </div>

                <div className="grid grid-cols-5 gap-1.5" aria-label="Lini Masa Fase Pertumbuhan Jagung">
                  {CORN_TIMELINE_STAGES.map((stage, idx) => {
                    const isActive = stage.code === plan.phaseCode;
                    const isPassed = activeStageIdx > idx;
                    return (
                      <div key={stage.code} className="min-w-0 space-y-1">
                        <div
                          className={`h-2 rounded-full transition-colors ${
                            isActive
                              ? 'bg-tp-primary'
                              : isPassed
                                ? 'bg-tp-primary-border'
                                : 'bg-tp-note-hover'
                          }`}
                        />
                        <div
                          className={`text-[10px] sm:text-[11px] truncate ${
                            isActive
                              ? 'font-bold text-tp-primary-text'
                              : isPassed
                                ? 'font-medium text-tp-ink'
                                : 'text-tp-muted'
                          }`}
                        >
                          <span className="sm:hidden">{stage.mobileLabel}</span>
                          <span className="hidden sm:inline">{stage.shortLabel}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={onOpenQuickHarvest}
                  className="min-h-[44px] px-1.5 sm:px-4 py-2 rounded-xl bg-tp-primary hover:bg-tp-primary-hover text-white text-[11px] sm:text-sm font-bold whitespace-nowrap truncate flex items-center justify-center genz-pressable"
                >
                  + Catat Panen
                </button>
                <button
                  type="button"
                  onClick={() => onGoToTab('kebun')}
                  className="min-h-[44px] px-1.5 sm:px-4 py-2 rounded-xl border border-tp-border-strong bg-tp-surface/90 hover:bg-tp-note-hover text-[11px] sm:text-sm font-bold text-tp-ink whitespace-nowrap truncate flex items-center justify-center genz-pressable"
                >
                  Dosis Pupuk
                </button>
                <button
                  type="button"
                  onClick={() => onGoToTab('dokter')}
                  className="min-h-[44px] px-1.5 sm:px-4 py-2 rounded-xl border border-tp-border bg-tp-note/90 hover:bg-tp-note-hover text-[11px] sm:text-sm font-semibold text-tp-ink whitespace-nowrap truncate flex items-center justify-center genz-pressable"
                >
                  Dokter Jagung
                </button>
              </div>
            </div>
            </div>
          </section>

          <section
            aria-label="Weather Gatekeeper Jendela Pemupukan"
            className="lg:col-span-5 min-w-0 genz-surface genz-top-card-bg p-5 sm:p-6 flex flex-col justify-between gap-4"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs text-tp-muted">
                <span className="font-medium truncate">Cuaca &amp; Jendela Pupuk</span>
                {lastWeatherLabel && (
                  <span className="font-mono text-[11px] tabular-nums shrink-0">
                    Sinkron {lastWeatherLabel}
                  </span>
                )}
              </div>

              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-baseline gap-1.5 tabular-nums">
                    <span className="font-mono text-3xl sm:text-[34px] font-bold text-tp-ink leading-none">
                      {weather.rainfall_7d_mm}
                    </span>
                    <span className="text-xs font-medium text-tp-muted">mm / 7 hr</span>
                  </div>
                  <div
                    className={`mt-2 inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold ${
                      weather.status === 'OPTIMAL'
                        ? 'text-tp-primary-text'
                        : weather.status === 'HEAVY_RAIN'
                          ? 'text-tp-danger-text'
                          : 'text-tp-accent-text'
                    }`}
                  >
                    {weather.status === 'OPTIMAL' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    ) : weather.status === 'HEAVY_RAIN' ? (
                      <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 shrink-0 text-tp-accent-icon" aria-hidden="true" />
                    )}
                    <span>
                      {weather.status === 'OPTIMAL'
                        ? 'Pemupukan Optimal'
                        : weather.status === 'HEAVY_RAIN'
                          ? 'Tunda — Hujan Lebat'
                          : 'Tunda — Kekeringan'}
                    </span>
                  </div>
                </div>
                <div className="text-right text-[11px] font-mono text-tp-muted tabular-nums shrink-0 pt-1">
                  <div>Kering {weather.dry_days_consecutive} hr</div>
                  {block.center_lat !== null && block.center_lng !== null && (
                    <div className="mt-0.5">
                      {block.center_lat.toFixed(2)}, {block.center_lng.toFixed(2)}
                    </div>
                  )}
                </div>
              </div>

              <p className="text-xs text-tp-muted leading-relaxed">
                {weather.status === 'OPTIMAL' &&
                  'Tanah lembap ideal untuk pemupukan tugal & pembumbunan jagung.'}
                {weather.status === 'HEAVY_RAIN' &&
                  'Risiko tinggi pencucian Urea & KCl serta genangan akar. Tunda hingga surut.'}
                {weather.status === 'DROUGHT' &&
                  'Risiko penguapan Urea & stres kekeringan saat pengisian tongkol. Tunda pupuk.'}
              </p>

              {weather.status === 'OPTIMAL' && forecastAdvisory.fertilizer48hWarning && (
                <p className="text-xs font-semibold text-tp-accent-text flex items-start gap-1.5 pt-0.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-tp-accent-icon" aria-hidden="true" />
                  <span>{forecastAdvisory.fertilizer48hWarning}</span>
                </p>
              )}

              {weatherFeedback && (
                <p className="text-[11px] font-semibold text-tp-primary-text">{weatherFeedback}</p>
              )}
            </div>

            <div className="space-y-3 pt-3 border-t border-tp-border/70">
              {forecastDays.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-tp-muted tabular-nums">
                    <span className="font-semibold text-tp-ink truncate">
                      48 jam: {forecastAdvisory.forecast48hMm} mm
                    </span>
                    <span className="truncate">
                      {weather.drying_window_label || forecastAdvisory.dryingWindowLabel}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {forecastDays.slice(0, 5).map((day, idx) => {
                      const isHeavy = day.precip_mm >= 25;
                      const isRainy = day.precip_mm >= 5;
                      return (
                        <div
                          key={day.date}
                          className={`rounded-xl py-2 px-1 text-center tabular-nums min-w-0 border ${
                            isHeavy
                              ? 'bg-tp-danger-soft border-tp-danger-border'
                              : isRainy
                                ? 'bg-tp-accent-soft border-tp-accent-border'
                                : 'bg-tp-note/80 border-tp-border/80'
                          }`}
                        >
                          <div className="text-[10px] font-medium text-tp-muted truncate">
                            {formatShortDay(day.date, idx, true)}
                          </div>
                          <div
                            className={`text-xs font-mono font-bold mt-0.5 leading-tight ${
                              isHeavy
                                ? 'text-tp-danger-text'
                                : isRainy
                                  ? 'text-tp-accent-text'
                                  : 'text-tp-primary-text'
                            }`}
                          >
                            {day.precip_mm.toFixed(0)}
                            <span className="text-[9px] font-normal">mm</span>
                          </div>
                          <div className="text-[10px] text-tp-muted mt-0.5">
                            {day.precip_prob_pct}%
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 gap-1.5">
                {onSyncLocationAndWeather && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowLocationPicker((v) => !v);
                      setShowWeatherSim(false);
                    }}
                    aria-expanded={showLocationPicker}
                    className={`min-h-[44px] sm:min-h-[38px] px-2 rounded-xl text-[11px] sm:text-xs font-bold border flex items-center justify-center gap-1 whitespace-nowrap genz-pressable ${
                      showLocationPicker
                        ? 'bg-tp-primary text-white border-tp-primary'
                        : 'bg-tp-note text-tp-ink border-tp-border hover:bg-tp-note-hover'
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">Lokasi</span>
                  </button>
                )}
                {onRefreshWeatherNow && (
                  <button
                    type="button"
                    onClick={handleRefreshWeather}
                    disabled={refreshingWeather}
                    className="min-h-[44px] sm:min-h-[38px] px-2 rounded-xl text-[11px] sm:text-xs font-bold border bg-tp-note text-tp-ink border-tp-border hover:bg-tp-note-hover flex items-center justify-center gap-1 whitespace-nowrap disabled:opacity-60 genz-pressable"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 shrink-0 ${refreshingWeather ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{refreshingWeather ? 'Sinkron' : 'Live'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setShowWeatherSim((v) => !v);
                    setShowLocationPicker(false);
                  }}
                  aria-expanded={showWeatherSim}
                  className={`min-h-[44px] sm:min-h-[38px] px-2 rounded-xl text-[11px] sm:text-xs font-bold border flex items-center justify-center gap-1 whitespace-nowrap genz-pressable ${
                    showWeatherSim
                      ? 'bg-tp-primary text-white border-tp-primary'
                      : 'bg-tp-note text-tp-ink border-tp-border hover:bg-tp-note-hover'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">Simulasi</span>
                </button>
              </div>
            </div>
          </section>
        </div>

        {showLocationPicker && onSyncLocationAndWeather && (
          <section className="genz-surface p-4 sm:p-5 text-tp-ink">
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
          </section>
        )}

        {showWeatherSim && (
          <section
            role="group"
            aria-label="Simulasi Kondisi Cuaca Lahan"
            className="genz-surface p-3.5 sm:p-4 grid grid-cols-1 sm:grid-cols-3 gap-2"
          >
            <button
              type="button"
              onClick={() => onChangeWeather('OPTIMAL', 54, 2)}
              className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 genz-pressable ${
                weather.status === 'OPTIMAL'
                  ? 'bg-tp-primary text-white border-tp-primary'
                  : 'bg-tp-note text-tp-ink border-tp-border hover:bg-tp-note-hover'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Optimal (54 mm)</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeWeather('HEAVY_RAIN', 148, 0)}
              className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 genz-pressable ${
                weather.status === 'HEAVY_RAIN'
                  ? 'bg-tp-danger text-white border-tp-danger'
                  : 'bg-tp-note text-tp-ink border-tp-border hover:bg-tp-note-hover'
              }`}
            >
              <CloudRain className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Hujan Lebat (&gt;120 mm)</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeWeather('DROUGHT', 4, 16)}
              className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 genz-pressable ${
                weather.status === 'DROUGHT'
                  ? 'bg-tp-accent text-white border-tp-accent'
                  : 'bg-tp-note text-tp-ink border-tp-border hover:bg-tp-note-hover'
              }`}
            >
              <Sun className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Kering (16 hari)</span>
            </button>
          </section>
        )}

        {!isActiveSeason && (
          <div className="rounded-2xl border border-tp-accent-border bg-tp-accent-soft px-4 py-3 text-xs sm:text-sm text-tp-accent-text flex flex-wrap items-center justify-between gap-2">
            <span>
              Anda sedang melihat <strong>Arsip Musim Tanam ke-{selectedSeason}</strong>. Data tidak tercampur dengan musim aktif (MT {activeSeasonNumber}).
            </span>
            <button
              type="button"
              onClick={() => setSelectedSeason(activeSeasonNumber)}
              className="font-bold underline text-tp-accent-text whitespace-nowrap"
            >
              Kembali ke MT Aktif
            </button>
          </div>
        )}

        {plan.isHypotheticalBlanket && (
          <div className="rounded-2xl border border-tp-accent-border bg-tp-accent-soft px-4 py-3.5 text-tp-accent-text">
            <div className="text-sm font-bold">
              Rekomendasi Konservatif — Benih Turunan / Non-Sertifikat (75%)
            </div>
            <p className="text-xs sm:text-sm mt-0.5">
              Dosis pupuk dan target hasil pipilan 14% KA dikalibrasi 75% untuk mencegah pemborosan biaya.
            </p>
          </div>
        )}

        <section
          aria-label="Indikator Kinerja Utama Petak Jagung"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 [&>div]:min-w-0"
        >
          <div className="genz-surface p-4 sm:p-5 flex flex-col justify-between gap-2">
            <div className="text-xs font-medium text-tp-muted truncate">Hasil 14% KA</div>
            <div className="flex flex-wrap items-baseline gap-x-1.5">
              <span className="font-mono text-2xl sm:text-[30px] font-bold text-tp-primary-text tabular-nums leading-none">
                {metrics.yieldTonHa.toFixed(1)}
              </span>
              <span className="text-xs font-medium text-tp-muted">t/ha</span>
            </div>
            <div className="text-xs text-tp-muted tabular-nums truncate">
              Target {plan.landClass} ·{' '}
              <span className="font-semibold text-tp-ink">{metrics.targetYieldTonHa.toFixed(1)} t/ha</span>
            </div>
          </div>

          <div className="genz-surface p-4 sm:p-5 flex flex-col justify-between gap-2">
            <div className="text-xs font-medium text-tp-muted truncate">Kadar Air &amp; Bobot</div>
            <div className="flex flex-wrap items-baseline gap-x-1.5">
              <span className="font-mono text-2xl sm:text-[30px] font-bold text-tp-ink tabular-nums leading-none">
                {metrics.avgMoisturePct > 0 ? `${metrics.avgMoisturePct.toFixed(1)}%` : '—'}
              </span>
              <span className="text-xs font-medium text-tp-muted">KA</span>
            </div>
            <div className="text-xs text-tp-muted tabular-nums truncate">
              Total{' '}
              <span className="font-semibold text-tp-ink">
                {metrics.seasonalDryGrainKg.toLocaleString('id-ID')} kg
              </span>
            </div>
          </div>

          <div className="genz-surface p-4 sm:p-5 flex flex-col justify-between gap-2">
            <div className="text-xs font-medium text-tp-muted truncate">HPP Kering 14%</div>
            <div className="flex flex-wrap items-baseline gap-x-1">
              <span className="font-mono text-xl sm:text-[26px] font-bold text-tp-ink tabular-nums leading-none truncate">
                {formatIdr(metrics.hppPerKgDryIdr)}
              </span>
              <span className="text-xs font-medium text-tp-muted">/kg</span>
            </div>
            <div className="text-xs text-tp-muted tabular-nums truncate">
              Margin{' '}
              <span
                className={`font-semibold ${
                  metrics.netMarginIdr >= 0 ? 'text-tp-primary-text' : 'text-tp-danger-text'
                }`}
              >
                {formatIdr(metrics.netMarginIdr)}
              </span>
            </div>
          </div>

          <div className="genz-surface p-4 sm:p-5 flex flex-col justify-between gap-2">
            <div className="text-xs font-medium text-tp-muted truncate">Kepatuhan N-P-K</div>
            <div className="flex flex-wrap items-baseline gap-x-1.5">
              <span className="font-mono text-2xl sm:text-[30px] font-bold text-tp-primary-text tabular-nums leading-none">
                {metrics.compliancePct}%
              </span>
              <span className="text-xs font-medium text-tp-muted tabular-nums">
                MT {selectedSeason}
              </span>
            </div>
            <div className="space-y-1.5">
              <div className="w-full h-2 bg-tp-note-hover rounded-full overflow-hidden">
                <div
                  className="h-full bg-tp-primary rounded-full transition-all"
                  style={{ width: `${metrics.compliancePct}%` }}
                />
              </div>
              <div className="flex items-center gap-2 text-[11px] font-mono text-tp-muted tabular-nums">
                <span>N {metrics.complianceBreakdown.nPct}%</span>
                <span>P {metrics.complianceBreakdown.pPct}%</span>
                <span>K {metrics.complianceBreakdown.kPct}%</span>
              </div>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {isActiveSeason && (
            <div className="lg:col-span-5 min-w-0">
              <WeeklyAgendaCard
                agenda={weeklyAgenda}
                varietyName={varietyLabel}
                genZStyle={true}
                onAction={(actionTab) => {
                  if (actionTab === 'harvest') {
                    onOpenQuickHarvest();
                  } else {
                    onGoToTab(actionTab);
                  }
                }}
              />
            </div>
          )}

          <section
            aria-label="Grafik Tersinkronisasi Kinerja Lahan"
            className={`${isActiveSeason ? 'lg:col-span-7' : 'lg:col-span-12'} min-w-0 genz-surface overflow-hidden flex flex-col`}
          >
            <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-tp-border/70">
              <div className="min-w-0">
                <p className="text-xs font-medium text-tp-muted">
                  Grafik Bulanan · MT {selectedSeason}
                </p>
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-tp-ink tracking-tight truncate tabular-nums">
                  {activePoint
                    ? !isActiveSeason
                      ? `${activePoint.monthLabel}: ${(activePoint.dryGrain14Kg / 1000).toFixed(2)} t · ${formatIdr(activePoint.incomeIdr - activePoint.expenseIdr)}`
                      : chartView === 'yield'
                        ? `${activePoint.monthLabel}: ${(activePoint.dryGrain14Kg / 1000).toFixed(2)} t${activePoint.avgMoisturePct > 0 ? ` · KA ${activePoint.avgMoisturePct.toFixed(1)}%` : ''}`
                        : `${activePoint.monthLabel}: Masuk ${formatIdr(activePoint.incomeIdr)} · Keluar ${formatIdr(activePoint.expenseIdr)}`
                    : 'Hasil & Arus Kas'}
                </h2>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {isActiveSeason && (
                  <div
                    role="tablist"
                    aria-label="Pilih grafik bulanan"
                    className="inline-flex p-1 rounded-xl bg-tp-note border border-tp-border gap-1"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={chartView === 'yield'}
                      onClick={() => {
                        setChartView('yield');
                        setShowCharts(true);
                      }}
                      className={`min-h-[44px] sm:min-h-[36px] px-3 rounded-lg text-xs font-bold whitespace-nowrap genz-pressable ${
                        chartView === 'yield'
                          ? 'bg-tp-surface text-tp-ink border border-tp-border-strong'
                          : 'text-tp-muted hover:text-tp-ink border border-transparent'
                      }`}
                    >
                      Hasil &amp; KA
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={chartView === 'cash'}
                      onClick={() => {
                        setChartView('cash');
                        setShowCharts(true);
                      }}
                      className={`min-h-[44px] sm:min-h-[36px] px-3 rounded-lg text-xs font-bold whitespace-nowrap genz-pressable ${
                        chartView === 'cash'
                          ? 'bg-tp-surface text-tp-ink border border-tp-border-strong'
                          : 'text-tp-muted hover:text-tp-ink border border-transparent'
                      }`}
                    >
                      Arus Kas
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setShowCharts((v) => !v)}
                  aria-expanded={showCharts}
                  aria-label={showCharts ? 'Sembunyikan grafik' : 'Tampilkan grafik'}
                  className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] rounded-xl bg-tp-note border border-tp-border flex items-center justify-center text-tp-ink hover:bg-tp-note-hover genz-pressable"
                >
                  {showCharts ? (
                    <ChevronUp className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {showCharts && (
              <div className={`p-5 flex-1 ${isActiveSeason ? '' : 'grid grid-cols-1 lg:grid-cols-2 gap-6'}`}>
                {isActiveSeason ? (
                  chartView === 'yield' ? yieldChartNode : cashChartNode
                ) : (
                  <>
                    {yieldChartNode}
                    {cashChartNode}
                  </>
                )}
              </div>
            )}
          </section>
        </div>

        {farmerMode === 'profesional' && (
          <section className="genz-surface p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-tp-ink">
                Ringkasan Agronomi Pakar — {block.block_name}
              </h3>
              <p className="text-xs text-tp-muted mt-0.5 tabular-nums">
                Populasi {plan.populationPerHa.toLocaleString('id-ID')} tanaman/ha · Fase {plan.phaseLabel} · Status {healthLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onGoToTab('dokter')}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-tp-primary-border bg-tp-primary-soft text-tp-primary-text hover:bg-tp-primary-soft-hover text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 genz-pressable"
            >
              Buka Dokter Jagung
            </button>
          </section>
        )}
      </div>
    );
  }

  return (
    <div
      className={
        isEditorial || isCockpit
          ? 'grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start'
          : 'flex flex-col gap-4 sm:gap-5'
      }
    >
      {/* Plot Summary Header */}
      <section
        className={`order-1 ${
          isEditorial
            ? 'lg:col-span-12 relative overflow-hidden rounded-2xl border border-tp-border bg-tp-surface senja-hero-mesh p-5 sm:p-6'
            : isLadang
              ? 'relative overflow-hidden rounded-2xl border border-tp-border bg-tp-surface ladang-hero-mesh p-4 sm:p-5'
              : 'flex flex-col lg:flex-row lg:items-end justify-between gap-4 lg:col-span-12'
        }`}
      >
        {(isLadang || isEditorial) && (
          <>
            <img
              src={isEditorial ? senjaBerandaImg : '/assets/aistudio/IMG_4722_7fcb530d.webp'}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className={`pointer-events-none select-none absolute inset-0 w-full h-full object-cover opacity-100 ${
                isEditorial ? 'object-[right_50%]' : 'object-[center_42%]'
              }`}
            />
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 ${
                isEditorial ? 'senja-hero-scrim' : 'ladang-hero-scrim'
              }`}
            />
          </>
        )}
        <div
          className={
            isLadang || isEditorial
              ? 'relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-4 w-full'
              : 'contents'
          }
        >
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold text-tp-muted flex flex-wrap items-center gap-x-2 gap-y-1">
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
            <h1
              className={`font-extrabold text-tp-ink tracking-tight break-words min-w-0 ${
                isEditorial
                  ? 'font-display text-3xl md:text-4xl font-semibold leading-tight'
                  : 'text-2xl md:text-3xl'
              }`}
            >
              {block.block_name}
            </h1>
            <label
              className={
                isEditorial
                  ? 'inline-flex items-center gap-1.5 text-xs font-semibold text-tp-primary-text bg-tp-surface/90 border-b border-tp-primary-border rounded-md px-2 py-1 shrink-0'
                  : 'inline-flex items-center gap-1.5 text-xs font-bold text-tp-primary-text bg-tp-primary-soft/95 border border-tp-primary-border rounded-xl px-2.5 py-1.5 shrink-0'
              }
            >
              <span>Siklus</span>
              <select
                aria-label="Pilih Musim Tanam Beranda"
                value={selectedSeason}
                onChange={(e) => setSelectedSeason(Number(e.target.value))}
                className="bg-transparent font-bold text-tp-primary-text focus:outline-none"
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
            className={`min-h-[44px] sm:min-h-[46px] px-3 sm:px-4 py-2 rounded-xl border border-tp-border-strong hover:bg-tp-note-hover text-xs sm:text-sm font-semibold text-tp-ink text-center whitespace-nowrap transition-colors ${
              isLadang || isEditorial ? 'bg-tp-surface/95' : 'bg-tp-surface'
            }`}
          >
            Lihat Dosis Pupuk
          </button>
          <button
            type="button"
            onClick={onOpenQuickHarvest}
            className="min-h-[44px] sm:min-h-[46px] px-3 sm:px-4 py-2 rounded-xl bg-tp-primary hover:bg-tp-primary-hover text-white text-xs sm:text-sm font-bold text-center whitespace-nowrap transition-colors"
          >
            + Catat Panen Cepat
          </button>
        </div>
        </div>
      </section>

      {selectedSeason !== activeSeasonNumber && (
        <div
          className={`order-2 rounded-xl border border-tp-accent-border bg-tp-accent-soft px-4 py-3 text-xs sm:text-sm text-tp-accent-text flex flex-wrap items-center justify-between gap-2 ${
            isEditorial || isCockpit ? 'lg:col-span-12' : ''
          }`}
        >
          <span>
            Anda sedang melihat <strong>Arsip Musim Tanam ke-{selectedSeason}</strong>. Data tidak tercampur dengan musim aktif saat ini (Musim ke-{activeSeasonNumber}).
          </span>
          <button
            type="button"
            onClick={() => setSelectedSeason(activeSeasonNumber)}
            className="font-extrabold underline text-tp-accent-text"
          >
            Kembali ke Musim Aktif
          </button>
        </div>
      )}

      {/* Corn HST Growth Stage Timeline Strip — Single Row on Mobile & Desktop */}
      <section
        aria-label="Lini Masa Fase Pertumbuhan Jagung"
        className={`bg-tp-surface rounded-2xl border border-tp-border p-3.5 sm:p-4 space-y-2.5 ${
          isEditorial
            ? 'lg:col-span-12 order-6'
            : isCockpit
              ? 'lg:col-span-12 order-3'
              : 'order-3'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-tp-ink">
            <Sprout className="w-4 h-4 text-tp-primary-text shrink-0" aria-hidden="true" />
            <span>Fase Jagung (Tanam: {block.planting_date})</span>
          </div>
          <span className="text-[11px] sm:text-xs font-bold text-tp-primary-text tabular-nums">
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
                    ? 'bg-tp-primary border-tp-primary text-white'
                    : isPassed
                      ? 'bg-tp-primary-soft border-tp-primary-border text-tp-primary-text'
                      : 'bg-tp-note border-tp-border text-tp-muted'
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
        className={`rounded-2xl border p-3.5 sm:p-4 md:p-5 space-y-3 h-full ${
          isEditorial
            ? 'lg:col-span-6 order-4'
            : isCockpit
              ? 'lg:col-span-7 order-5'
              : 'order-4'
        } ${
          weather.status === 'OPTIMAL'
            ? 'bg-tp-primary-soft border-tp-primary-border text-tp-primary-text'
            : weather.status === 'HEAVY_RAIN'
              ? 'bg-tp-danger-soft border-tp-danger-border text-tp-danger-text'
              : 'bg-tp-accent-soft border-tp-accent-border text-tp-accent-text'
        }`}
      >
        {/* Top Compact Status + Quick Actions */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <div className="mt-0.5 shrink-0">
              {weather.status === 'OPTIMAL' ? (
                <CheckCircle2 className="w-5 h-5 text-tp-primary-text" aria-hidden="true" />
              ) : weather.status === 'HEAVY_RAIN' ? (
                <ShieldAlert className="w-5 h-5 text-tp-danger-text" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-tp-accent-icon" aria-hidden="true" />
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
                    ? 'bg-tp-primary text-white border-tp-primary'
                    : 'bg-tp-surface text-tp-primary-text border-tp-primary-border hover:bg-tp-primary-soft'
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
                className="min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold border bg-tp-surface text-tp-primary-text border-tp-primary-border hover:bg-tp-primary-soft flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-60 transition-colors"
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
                  ? 'bg-tp-ink text-white dark:text-tp-ink border-tp-ink'
                  : 'bg-tp-surface/90 text-tp-ink border-tp-border-strong hover:bg-tp-surface'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Simulasi</span>
            </button>
          </div>
        </div>

        {/* Collapsible Interactive Satellite + Coordinate Picker directly inside Weather Gatekeeper */}
        {showLocationPicker && onSyncLocationAndWeather && (
          <div className="pt-2.5 border-t border-current/15 text-tp-ink">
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
                  ? 'bg-tp-primary text-white border-tp-primary'
                  : 'bg-tp-surface text-tp-ink border-tp-border-strong'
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
                  ? 'bg-tp-danger text-white border-tp-danger'
                  : 'bg-tp-surface text-tp-ink border-tp-border-strong'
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
                  ? 'bg-tp-accent text-white border-tp-accent'
                  : 'bg-tp-surface text-tp-ink border-tp-border-strong'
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
              <div className="rounded-xl bg-tp-accent-soft border border-tp-accent-border px-3 py-2 text-xs font-semibold text-tp-accent-text flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-tp-accent-icon" aria-hidden="true" />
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
                    className={`rounded-xl border px-1.5 sm:px-3 py-2 bg-tp-surface/85 text-tp-ink tabular-nums min-w-0 text-center sm:text-left ${
                      isHeavy
                        ? 'border-tp-danger-border'
                        : isRainy
                          ? 'border-tp-accent-border'
                          : 'border-tp-border'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 text-[10px] sm:text-[11px] font-bold text-tp-muted">
                      <span className="truncate sm:hidden">{formatShortDay(day.date, idx, true)}</span>
                      <span className="truncate hidden sm:inline">{formatShortDay(day.date, idx, false)}</span>
                      <span className="hidden sm:inline shrink-0">{day.precip_prob_pct}%</span>
                    </div>
                    <div
                      className={`mt-1 text-xs sm:text-sm font-extrabold leading-tight ${
                        isHeavy
                          ? 'text-tp-danger-text'
                          : isRainy
                            ? 'text-tp-accent-icon'
                            : 'text-tp-primary-text'
                      }`}
                    >
                      {day.precip_mm.toFixed(1)}
                      <span className="text-[10px] font-semibold"> mm</span>
                    </div>
                    <div className="text-[10px] sm:text-[11px] text-tp-muted mt-0.5 leading-tight">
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
        <div
          className={`min-w-0 ${
            isEditorial
              ? 'lg:col-span-6 order-5'
              : isCockpit
                ? 'lg:col-span-12 order-7'
                : 'order-5'
          }`}
        >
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
        </div>
      )}

      {/* Non-Certified Seed Warning Banner (if applicable) */}
      {plan.isHypotheticalBlanket && (
        <div
          className={`rounded-2xl border border-tp-accent-border bg-tp-accent-soft p-4 text-tp-accent-text ${
            isEditorial
              ? 'lg:col-span-12 order-2'
              : isCockpit
                ? 'lg:col-span-12 order-2'
                : 'order-6'
          }`}
        >
          <div className="text-sm font-bold">
            Rekomendasi Konservatif — Benih Turunan / Non-Sertifikat (75%)
          </div>
          <p className="text-xs sm:text-sm mt-1">
            Petak ini menggunakan benih non-sertifikat / asalan. Dosis pupuk dan target hasil pipilan 14% KA dikalibrasi sebesar 75% untuk mencegah pemborosan biaya pupuk.
          </p>
        </div>
      )}

      {/* Grid KPI — Signature Editorial Ledger Strip in Panen Senja; distinct grids in Ladang & Malam */}
      {isEditorial ? (
        <section
          aria-label="Indikator Kinerja Utama Petak Jagung"
          className="lg:col-span-12 order-3 bg-tp-surface rounded-3xl border border-tp-border grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-tp-border overflow-hidden [&>div]:min-w-0"
        >
          <div className="p-4 sm:p-6">
            <div className="text-xs font-medium text-tp-muted truncate">
              Hasil 14% KA
            </div>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5">
              <span className="senja-kpi-num text-2xl sm:text-3xl text-tp-primary-text tabular-nums">
                {metrics.yieldTonHa.toFixed(1)}
              </span>
              <span className="text-xs font-medium text-tp-muted">t/ha</span>
            </div>
            <div className="mt-1.5 text-xs text-tp-muted tabular-nums truncate">
              Target {plan.landClass} ·{' '}
              <span className="font-semibold text-tp-ink">
                {metrics.targetYieldTonHa.toFixed(1)} t/ha
              </span>
            </div>
          </div>

          <div className="p-4 sm:p-6 border-l border-tp-border lg:border-l-0">
            <div className="text-xs font-medium text-tp-muted truncate">
              Kadar Air &amp; Bobot
            </div>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5">
              <span className="senja-kpi-num text-2xl sm:text-3xl text-tp-ink tabular-nums">
                {metrics.avgMoisturePct > 0 ? `${metrics.avgMoisturePct.toFixed(1)}%` : '—'}
              </span>
              <span className="text-xs font-medium text-tp-muted">KA</span>
            </div>
            <div className="mt-1.5 text-xs text-tp-muted tabular-nums truncate">
              Total{' '}
              <span className="font-semibold text-tp-ink">
                {metrics.seasonalDryGrainKg.toLocaleString('id-ID')} kg
              </span>
            </div>
          </div>

          <div className="p-4 sm:p-6">
            <div className="text-xs font-medium text-tp-muted truncate">
              HPP Kering 14%
            </div>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-1">
              <span className="senja-kpi-num text-xl sm:text-3xl text-tp-ink tabular-nums truncate">
                {formatIdr(metrics.hppPerKgDryIdr)}
              </span>
              <span className="text-xs font-medium text-tp-muted">/kg</span>
            </div>
            <div className="mt-1.5 text-xs text-tp-muted tabular-nums truncate">
              Margin{' '}
              <span
                className={`font-semibold ${
                  metrics.netMarginIdr >= 0
                    ? 'text-tp-primary-text'
                    : 'text-tp-danger-text'
                }`}
              >
                {formatIdr(metrics.netMarginIdr)}
              </span>
            </div>
          </div>

          <div className="p-4 sm:p-6 border-l border-tp-border lg:border-l-0">
            <div className="text-xs font-medium text-tp-muted truncate">
              Kepatuhan N-P-K
            </div>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5">
              <span className="senja-kpi-num text-2xl sm:text-3xl text-tp-primary-text tabular-nums">
                {metrics.compliancePct}%
              </span>
              <span className="text-xs font-medium text-tp-muted tabular-nums">
                MT {selectedSeason}
              </span>
            </div>
            <div className="mt-2 w-full h-1.5 bg-tp-note rounded-full overflow-hidden">
              <div
                className="h-full bg-tp-primary rounded-full transition-all"
                style={{ width: `${metrics.compliancePct}%` }}
              />
            </div>
            <div className="mt-1.5 flex items-center gap-2 text-[11px] font-medium text-tp-muted tabular-nums">
              <span>N {metrics.complianceBreakdown.nPct}%</span>
              <span aria-hidden="true">·</span>
              <span>P {metrics.complianceBreakdown.pPct}%</span>
              <span aria-hidden="true">·</span>
              <span>K {metrics.complianceBreakdown.kPct}%</span>
            </div>
          </div>
        </section>
      ) : (
        <section
          aria-label="Indikator Kinerja Utama Petak Jagung"
          className={`grid gap-2.5 sm:gap-4 [&>div]:min-w-0 ${
            isCockpit
              ? 'lg:col-span-5 order-4 grid-cols-2'
              : 'order-7 grid-cols-2 lg:grid-cols-4'
          }`}
        >
          <div className="bg-tp-surface rounded-2xl border border-tp-border p-3 sm:p-4">
            <div className="text-[10px] sm:text-xs font-bold text-tp-muted uppercase tracking-wide truncate">
              Hasil 14% KA
            </div>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-1.5">
              <span className="text-xl sm:text-2xl font-extrabold text-tp-primary-text tabular-nums">
                {metrics.yieldTonHa.toFixed(1)}
              </span>
              <span className="text-xs font-semibold text-tp-muted">t/ha</span>
            </div>
            <div className="mt-1 text-[11px] text-tp-muted tabular-nums truncate">
              Target ({plan.landClass}):{' '}
              <span className="font-bold text-tp-ink">
                {metrics.targetYieldTonHa.toFixed(1)} t/ha
              </span>
            </div>
          </div>

          <div className="bg-tp-surface rounded-2xl border border-tp-border p-3 sm:p-4">
            <div className="text-[10px] sm:text-xs font-bold text-tp-muted uppercase tracking-wide truncate">
              Kadar Air &amp; Bobot
            </div>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-1.5">
              <span className="text-xl sm:text-2xl font-extrabold text-tp-ink tabular-nums">
                {metrics.avgMoisturePct > 0 ? `${metrics.avgMoisturePct.toFixed(1)}%` : '—'}
              </span>
              <span className="text-xs font-semibold text-tp-muted">KA</span>
            </div>
            <div className="mt-1 text-[11px] text-tp-muted tabular-nums truncate">
              Total:{' '}
              <span className="font-bold text-tp-ink">
                {metrics.seasonalDryGrainKg.toLocaleString('id-ID')} kg
              </span>
            </div>
          </div>

          <div className="bg-tp-surface rounded-2xl border border-tp-border p-3 sm:p-4">
            <div className="text-[10px] sm:text-xs font-bold text-tp-muted uppercase tracking-wide truncate">
              HPP Kering 14%
            </div>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-1">
              <span className="text-lg sm:text-2xl font-extrabold text-tp-ink tabular-nums truncate">
                {formatIdr(metrics.hppPerKgDryIdr)}
              </span>
              <span className="text-xs font-semibold text-tp-muted">/kg</span>
            </div>
            <div className="mt-1 text-[11px] text-tp-muted tabular-nums truncate">
              Margin:{' '}
              <span
                className={`font-bold ${
                  metrics.netMarginIdr >= 0
                    ? 'text-tp-primary-text'
                    : 'text-tp-danger-text'
                }`}
              >
                {formatIdr(metrics.netMarginIdr)}
              </span>
            </div>
          </div>

          <div className="bg-tp-surface rounded-2xl border border-tp-border p-3 sm:p-4">
            <div className="text-[10px] sm:text-xs font-bold text-tp-muted uppercase tracking-wide truncate">
              Kepatuhan N-P-K
            </div>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-1.5">
              <span className="text-xl sm:text-2xl font-extrabold text-tp-primary-text tabular-nums">
                {metrics.compliancePct}%
              </span>
              <span className="text-[11px] font-semibold text-tp-muted tabular-nums">
                MT {selectedSeason}
              </span>
            </div>
            <div className="mt-1.5 w-full h-2 bg-tp-border rounded-md overflow-hidden">
              <div
                className="h-full bg-tp-primary rounded-md transition-all"
                style={{ width: `${metrics.compliancePct}%` }}
              />
            </div>
            <div className="mt-1.5 grid grid-cols-3 gap-0.5 text-[10px] sm:text-[11px] font-bold text-tp-muted tabular-nums">
              <span>N:{metrics.complianceBreakdown.nPct}%</span>
              <span>P:{metrics.complianceBreakdown.pPct}%</span>
              <span>K:{metrics.complianceBreakdown.kPct}%</span>
            </div>
          </div>
        </section>
      )}

      {/* Synchronized Charts Section — Collapsible on Mobile to Prevent Long Scrolling */}
      <section
        aria-label="Grafik Tersinkronisasi Kinerja Lahan"
        className={`bg-tp-surface rounded-2xl border border-tp-border overflow-hidden ${
          isEditorial
            ? 'lg:col-span-12 order-7'
            : isCockpit
              ? 'lg:col-span-12 order-6'
              : 'order-8'
        }`}
      >
        <button
          type="button"
          onClick={() => setShowCharts((v) => !v)}
          aria-expanded={showCharts}
          className="w-full px-4 py-3 flex items-center justify-between gap-2 bg-tp-note hover:bg-tp-note text-left transition-colors"
        >
          <div className="flex items-center gap-2 min-w-0">
            <BarChart3 className="w-4 h-4 text-tp-primary-text shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-tp-ink truncate">
                Grafik Bulanan Hasil &amp; Kas (MT {selectedSeason})
              </h2>
              {activePoint && (
                <p className="text-[11px] text-tp-muted tabular-nums truncate">
                  {activePoint.monthLabel}: {(activePoint.dryGrain14Kg / 1000).toFixed(2)} t · Masuk {formatIdr(activePoint.incomeIdr)} · Keluar {formatIdr(activePoint.expenseIdr)}
                </p>
              )}
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-tp-primary-text shrink-0">
            <span className="hidden sm:inline">{showCharts ? 'Sembunyikan' : 'Tampilkan'}</span>
            {showCharts ? (
              <ChevronUp className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            )}
          </span>
        </button>

        {showCharts && (
        <div className="p-3.5 sm:p-4 border-t border-tp-border grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {/* Chart 1: Pipilan Kering 14% & Kadar Air */}
          <div className="bg-tp-note rounded-xl border border-tp-border p-3.5 sm:p-4 min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-tp-ink">
                  Pipilan Kering 14% &amp; Kadar Air
                </h3>
                <p className="text-xs text-tp-muted tabular-nums">
                  Target total petak musim ini: {targetBlockTons.toFixed(2)} ton kering 14%
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs font-semibold shrink-0">
                <span className="flex items-center gap-1 text-tp-primary-text">
                  <span className="w-3 h-3 rounded-sm bg-tp-primary inline-block" /> Ton 14%
                </span>
                <span className="flex items-center gap-1 text-tp-accent-icon">
                  <span className="w-3 h-0.5 bg-tp-accent-icon inline-block" /> KA (%)
                </span>
              </div>
            </div>

            {monthlyData.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-sm text-tp-muted">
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
                        className="stroke-tp-border"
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
                                ? 'fill-tp-primary'
                                : 'fill-tp-primary/65'
                            }
                          />
                        )}
                        <text
                          x={cx}
                          y={184}
                          textAnchor="middle"
                          fontSize={10}
                          fontWeight={isSelected ? 700 : 500}
                          className="fill-tp-muted"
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
                                : 'fill-tp-ink'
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
                      className="stroke-tp-accent-icon"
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
                        className="fill-tp-accent-soft stroke-tp-accent-icon"
                        strokeWidth={2}
                      />
                    );
                  })}
                </svg>
              </div>
            )}
          </div>

          {/* Chart 2: Pendapatan vs Pengeluaran */}
          <div className="bg-tp-note rounded-xl border border-tp-border p-3.5 sm:p-4 min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-tp-ink">
                  Pendapatan vs Pengeluaran
                </h3>
                <p className="text-xs text-tp-muted">
                  Klik atau arahkan ke bulan untuk menyinkronkan grafik
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs font-semibold shrink-0">
                <span className="flex items-center gap-1 text-tp-primary-text">
                  <span className="w-3 h-3 rounded-sm bg-tp-primary inline-block" /> Masuk
                </span>
                <span className="flex items-center gap-1 text-tp-danger-text">
                  <span className="w-3 h-3 rounded-sm bg-tp-danger inline-block" /> Keluar
                </span>
              </div>
            </div>

            {monthlyData.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-sm text-tp-muted">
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
                        className="stroke-tp-border"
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
                            className="fill-tp-note"
                          />
                        )}
                        {pt.incomeIdr > 0 && (
                          <rect
                            x={cx - barW - 2}
                            y={165 - incH}
                            width={barW}
                            height={Math.max(2, incH)}
                            rx={3}
                            className="fill-tp-primary"
                          />
                        )}
                        {pt.expenseIdr > 0 && (
                          <rect
                            x={cx + 2}
                            y={165 - expH}
                            width={barW}
                            height={Math.max(2, expH)}
                            rx={3}
                            className="fill-tp-danger"
                          />
                        )}
                        <text
                          x={cx}
                          y={184}
                          textAnchor="middle"
                          fontSize={10}
                          fontWeight={isSelected ? 700 : 500}
                          className="fill-tp-muted"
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
        <section className="bg-tp-surface rounded-2xl border border-tp-border p-4 sm:p-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-base font-bold text-tp-ink">
                Ringkasan Agronomi Pakar — {block.block_name}
              </h3>
              <p className="text-xs text-tp-muted mt-0.5 tabular-nums">
                Populasi: {plan.populationPerHa.toLocaleString('id-ID')} tanaman/ha · Fase: {plan.phaseLabel} · Status Kesehatan: {healthLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onGoToTab('dokter')}
              className="min-h-[44px] sm:min-h-[48px] px-4 py-2 rounded-xl border border-tp-primary-border text-tp-primary-text hover:bg-tp-primary-soft text-sm font-bold whitespace-nowrap shrink-0 transition-colors"
            >
              Buka Dokter Jagung
            </button>
          </div>
        </section>
      )}
    </div>
  );
};
