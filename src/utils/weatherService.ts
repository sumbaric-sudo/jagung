import type {
  BlockWeatherSnapshot,
  WeatherForecastDay,
  WeatherState,
  WeatherWindowStatus,
} from '../types/agronomy';

export const WEATHER_REFRESH_INTERVAL_MS = 30 * 60 * 1000;
export const FORECAST_48H_HEAVY_RAIN_MM = 35;
export const FORECAST_DAY_HEAVY_RAIN_MM = 25;

export interface OpenMeteoDailyPayload {
  daily?: {
    time?: Array<string | null>;
    precipitation_sum?: Array<number | null>;
    precipitation_probability_max?: Array<number | null>;
    temperature_2m_max?: Array<number | null>;
    temperature_2m_min?: Array<number | null>;
  };
}

export interface ForecastAdvisory {
  forecast48hMm: number;
  hasHeavyRain48h: boolean;
  dryDaysCount: number;
  maxConsecutiveDryDays: number;
  dryingWindowLabel: string;
  fertilizer48hWarning: string | null;
}

export function classifyWeatherCondition(
  rainfall7dMm: number,
  dryDaysConsecutive: number
): WeatherWindowStatus {
  if (rainfall7dMm > 120) return 'HEAVY_RAIN';
  if (dryDaysConsecutive >= 5 && rainfall7dMm < 15) return 'DROUGHT';
  return 'OPTIMAL';
}

export function isWeatherSnapshotStale(
  updatedAt?: string,
  maxAgeMs: number = WEATHER_REFRESH_INTERVAL_MS
): boolean {
  if (!updatedAt) return true;
  const parsed = Date.parse(updatedAt);
  if (Number.isNaN(parsed)) return true;
  return Date.now() - parsed >= maxAgeMs;
}

export function evaluateForecastAdvisory(forecastDays: WeatherForecastDay[]): ForecastAdvisory {
  const days = Array.isArray(forecastDays) ? forecastDays.slice(0, 5) : [];
  const next48h = days.slice(0, 2);
  const forecast48hMm =
    Math.round(next48h.reduce((sum, d) => sum + (Number(d.precip_mm) || 0), 0) * 10) / 10;

  const hasHeavyRain48h =
    forecast48hMm >= FORECAST_48H_HEAVY_RAIN_MM ||
    next48h.some((d) => (Number(d.precip_mm) || 0) >= FORECAST_DAY_HEAVY_RAIN_MM);

  let dryDaysCount = 0;
  let currentStreak = 0;
  let maxConsecutiveDryDays = 0;

  for (const d of days) {
    const isDry = (Number(d.precip_mm) || 0) < 2.0 && (Number(d.precip_prob_pct) || 0) < 50;
    if (isDry) {
      dryDaysCount++;
      currentStreak++;
      if (currentStreak > maxConsecutiveDryDays) {
        maxConsecutiveDryDays = currentStreak;
      }
    } else {
      currentStreak = 0;
    }
  }

  let dryingWindowLabel = 'Prakiraan 5 hari belum tersedia — segarkan cuaca live.';
  if (days.length > 0) {
    const rainyDays = days.length - dryDaysCount;
    if (maxConsecutiveDryDays >= 3) {
      dryingWindowLabel = `Jendela Jemur Ideal (${maxConsecutiveDryDays} hari cerah beruntun — optimal untuk panen & jemur menuju KA 14%)`;
    } else if (dryDaysCount >= 2) {
      dryingWindowLabel = `Jendela Jemur Terbatas (${dryDaysCount}/${days.length} hari kering — jemur bertahap & siapkan terpal)`;
    } else {
      dryingWindowLabel = `Rawan Hujan (${rainyDays}/${days.length} hari berpeluang hujan — siapkan terpal/dryer sebelum panen)`;
    }
  }

  const fertilizer48hWarning = hasHeavyRain48h
    ? `Prakiraan hujan 48 jam ke depan mencapai ${forecast48hMm} mm. Tunda penaburan Urea/NPK di permukaan agar unsur hara tidak hanyut (runoff).`
    : null;

  return {
    forecast48hMm,
    hasHeavyRain48h,
    dryDaysCount,
    maxConsecutiveDryDays,
    dryingWindowLabel,
    fertilizer48hWarning,
  };
}

export function isWeatherGateActive(weather: WeatherState): boolean {
  if (weather.status !== 'OPTIMAL') return true;
  if ((weather.forecast_48h_mm ?? 0) >= FORECAST_48H_HEAVY_RAIN_MM) return true;
  if (
    Array.isArray(weather.forecast_days) &&
    weather.forecast_days
      .slice(0, 2)
      .some((d) => (Number(d.precip_mm) || 0) >= FORECAST_DAY_HEAVY_RAIN_MM)
  ) {
    return true;
  }
  return false;
}

export function buildSimulatedForecast(
  status: WeatherWindowStatus,
  baseDate: Date = new Date()
): Pick<WeatherState, 'forecast_days' | 'forecast_48h_mm' | 'drying_window_label'> {
  const templates: Record<
    WeatherWindowStatus,
    Array<{ mm: number; prob: number; maxC: number; minC: number }>
  > = {
    OPTIMAL: [
      { mm: 3.5, prob: 35, maxC: 31, minC: 23 },
      { mm: 1.2, prob: 25, maxC: 32, minC: 23 },
      { mm: 0.4, prob: 20, maxC: 32, minC: 24 },
      { mm: 0.8, prob: 25, maxC: 31, minC: 23 },
      { mm: 6.0, prob: 45, maxC: 30, minC: 23 },
    ],
    HEAVY_RAIN: [
      { mm: 32.0, prob: 90, maxC: 28, minC: 22 },
      { mm: 26.5, prob: 85, maxC: 28, minC: 22 },
      { mm: 18.0, prob: 75, maxC: 29, minC: 22 },
      { mm: 11.5, prob: 65, maxC: 29, minC: 23 },
      { mm: 4.5, prob: 45, maxC: 30, minC: 23 },
    ],
    DROUGHT: [
      { mm: 0.0, prob: 5, maxC: 35, minC: 24 },
      { mm: 0.0, prob: 10, maxC: 35, minC: 25 },
      { mm: 0.0, prob: 10, maxC: 34, minC: 24 },
      { mm: 0.5, prob: 15, maxC: 34, minC: 24 },
      { mm: 0.0, prob: 10, maxC: 35, minC: 25 },
    ],
  };

  const rows = templates[status];
  const forecastDays: WeatherForecastDay[] = rows.map((row, idx) => {
    const dt = new Date(baseDate.getTime() + idx * 24 * 60 * 60 * 1000);
    const yyyy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    return {
      date: `${yyyy}-${mm}-${dd}`,
      precip_mm: row.mm,
      precip_prob_pct: row.prob,
      temp_max_c: row.maxC,
      temp_min_c: row.minC,
    };
  });

  const advisory = evaluateForecastAdvisory(forecastDays);
  return {
    forecast_days: forecastDays,
    forecast_48h_mm: advisory.forecast48hMm,
    drying_window_label: advisory.dryingWindowLabel,
  };
}

export function parseOpenMeteoWeatherResponse(
  json: OpenMeteoDailyPayload,
  nowIso: string = new Date().toISOString()
): BlockWeatherSnapshot {
  const times = Array.isArray(json.daily?.time) ? json.daily.time : [];
  const precips = Array.isArray(json.daily?.precipitation_sum)
    ? json.daily.precipitation_sum.map((v) =>
        typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.round(v * 10) / 10) : 0
      )
    : [0];
  const probs = Array.isArray(json.daily?.precipitation_probability_max)
    ? json.daily.precipitation_probability_max.map((v) =>
        typeof v === 'number' && Number.isFinite(v)
          ? Math.min(100, Math.max(0, Math.round(v)))
          : 0
      )
    : [];
  const tempMax = Array.isArray(json.daily?.temperature_2m_max)
    ? json.daily.temperature_2m_max.map((v) =>
        typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 10) / 10 : 30
      )
    : [];
  const tempMin = Array.isArray(json.daily?.temperature_2m_min)
    ? json.daily.temperature_2m_min.map((v) =>
        typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 10) / 10 : 23
      )
    : [];

  // past_days=6 & forecast_days=5 yields 11 points: indices 0..6 = last 7 days (incl. today), indices 6..10 = 5-day forecast (today + 4 days)
  const pastCount = Math.min(7, precips.length);
  const past7 = precips.slice(0, pastCount);
  const rainfall7dMm = Math.round(past7.reduce((sum, mm) => sum + mm, 0) * 10) / 10;

  let dryDaysConsecutive = 0;
  for (let i = past7.length - 1; i >= 0; i--) {
    if (past7[i] < 1.5) dryDaysConsecutive++;
    else break;
  }

  const forecastStartIdx = precips.length >= 11 ? 6 : Math.max(0, precips.length - 5);
  const forecastDays: WeatherForecastDay[] = [];
  for (let i = forecastStartIdx; i < precips.length && forecastDays.length < 5; i++) {
    const rawDate = times[i];
    const safeDate =
      typeof rawDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
        ? rawDate
        : new Date(Date.now() + forecastDays.length * 86400000).toISOString().slice(0, 10);
    forecastDays.push({
      date: safeDate,
      precip_mm: precips[i] ?? 0,
      precip_prob_pct: probs[i] ?? 0,
      temp_max_c: tempMax[i] ?? 30,
      temp_min_c: tempMin[i] ?? 23,
    });
  }

  const advisory = evaluateForecastAdvisory(forecastDays);

  return {
    status: classifyWeatherCondition(rainfall7dMm, dryDaysConsecutive),
    rainfall_7d_mm: rainfall7dMm,
    dry_days_consecutive: dryDaysConsecutive,
    forecast_days: forecastDays,
    forecast_48h_mm: advisory.forecast48hMm,
    drying_window_label: advisory.dryingWindowLabel,
    updated_at: nowIso,
  };
}

export async function fetchOpenMeteoWeather(
  lat: number,
  lng: number
): Promise<BlockWeatherSnapshot> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw new Error('Koordinat GPS tidak valid untuk sinkronisasi cuaca.');
  }
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}&daily=precipitation_sum,precipitation_probability_max,temperature_2m_max,temperature_2m_min&past_days=6&forecast_days=5&timezone=auto`;

  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const json = (await res.json()) as OpenMeteoDailyPayload;
    return parseOpenMeteoWeatherResponse(json);
  } finally {
    globalThis.clearTimeout(timer);
  }
}

const WEATHER_CACHE_KEY_PREFIX = 'bpj_weather_cache_v1';

export function mergeNewerWeatherSnapshot(
  primary?: BlockWeatherSnapshot | null,
  secondary?: BlockWeatherSnapshot | null
): BlockWeatherSnapshot | undefined {
  if (!primary && !secondary) return undefined;
  if (!primary) return secondary ?? undefined;
  if (!secondary) return primary;
  const primaryTs = Date.parse(primary.updated_at || '');
  const secondaryTs = Date.parse(secondary.updated_at || '');
  if (Number.isNaN(primaryTs)) return secondary;
  if (Number.isNaN(secondaryTs)) return primary;
  return secondaryTs > primaryTs ? secondary : primary;
}

export function readLocalWeatherCache(blockId: string): BlockWeatherSnapshot | null {
  if (!blockId || typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${WEATHER_CACHE_KEY_PREFIX}_${blockId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BlockWeatherSnapshot> | null;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      (parsed.status !== 'OPTIMAL' && parsed.status !== 'HEAVY_RAIN' && parsed.status !== 'DROUGHT') ||
      typeof parsed.rainfall_7d_mm !== 'number' ||
      typeof parsed.dry_days_consecutive !== 'number' ||
      typeof parsed.updated_at !== 'string'
    ) {
      return null;
    }
    return parsed as BlockWeatherSnapshot;
  } catch {
    return null;
  }
}

export function writeLocalWeatherCache(blockId: string, snapshot: BlockWeatherSnapshot): void {
  if (!blockId || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(`${WEATHER_CACHE_KEY_PREFIX}_${blockId}`, JSON.stringify(snapshot));
  } catch {
    // Best-effort local weather cache
  }
}
