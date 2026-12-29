import type {
  ActiveTab,
  BlockProfile,
  CashbookEntry,
  DiagnosticReport,
  FarmerViewMode,
  FertilizationLog,
  HarvestLog,
  OutboxItem,
  SeedVarietyType,
  UserRole,
  WeatherState,
} from '../types/agronomy';
import { buildSimulatedForecast } from '../utils/weatherService';

export const STORAGE_KEY_PREFIX = 'buku_pintar_jagung_dss_v1';
export const LOCATION_FLAG_PREFIX = 'bpj_location_configured_v1';

export interface UserCoordinates {
  lat: number;
  lng: number;
}

export type WeatherForecastExtras = Pick<
  WeatherState,
  'forecast_days' | 'forecast_48h_mm' | 'drying_window_label'
>;

export type BlockProfileUpdates = Omit<
  BlockProfile,
  | 'id'
  | 'created_at'
  | 'lab_correction'
  | 'ownerUid'
  | 'active_season'
  | 'season_archives'
  | 'last_weather'
  | 'archived'
  | 'archived_at'
>;

export interface StartNewSeasonInput {
  newPlantingDate: string;
  varietyType: SeedVarietyType;
  varietyCode?: string;
  varietyName?: string;
  archiveNotes?: string;
}

export interface AppPersistedState {
  role: UserRole;
  farmerMode: FarmerViewMode;
  activeTab: ActiveTab;
  selectedBlockId: string;
  ownedBlockIds: string[];
  isOffline: boolean;
  lastSyncedAt: string;
  weather: WeatherState;
  userCoords: UserCoordinates | null;
  blocks: BlockProfile[];
  harvests: HarvestLog[];
  fertilizations: FertilizationLog[];
  cashbook: CashbookEntry[];
  diagnostics: DiagnosticReport[];
  outbox: OutboxItem[];
}

export const DEFAULT_WEATHER: WeatherState = {
  status: 'OPTIMAL',
  rainfall_7d_mm: 48,
  dry_days_consecutive: 2,
  ...buildSimulatedForecast('OPTIMAL'),
};

export function getStorageKeyForUid(uid?: string | null): string | null {
  return uid ? `${STORAGE_KEY_PREFIX}_${uid}` : null;
}

export function getLocationFlagKey(uid?: string | null): string | null {
  return uid ? `${LOCATION_FLAG_PREFIX}_${uid}` : null;
}

export function readLocationConfigured(uid?: string | null): boolean {
  const key = getLocationFlagKey(uid);
  if (typeof window === 'undefined' || !key) return false;
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

let localIdSeq = 0;
export function makeUniqueId(prefix: string): string {
  localIdSeq = (localIdSeq + 1) % 10000;
  const rand = Math.random().toString(36).slice(2, 6);
  return `${prefix}-${Date.now()}-${localIdSeq}-${rand}`;
}

export function mergeById<T extends { id: string }>(preferred: T[], existing: T[]): T[] {
  const seen = new Set(preferred.map((item) => item.id));
  return [...preferred, ...existing.filter((item) => !seen.has(item.id))];
}

export function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export function getFreshEmptyState(): AppPersistedState {
  return {
    role: 'farmer_binaan',
    farmerMode: 'sederhana',
    activeTab: 'beranda',
    selectedBlockId: '',
    ownedBlockIds: [],
    isOffline: false,
    lastSyncedAt: new Date().toISOString(),
    weather: DEFAULT_WEATHER,
    userCoords: null,
    blocks: [],
    harvests: [],
    fertilizations: [],
    cashbook: [],
    diagnostics: [],
    outbox: [],
  };
}

export function getInitialState(uid?: string | null): AppPersistedState {
  const key = getStorageKeyForUid(uid);
  if (typeof window !== 'undefined' && key) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppPersistedState>;
        const blocks = Array.isArray(parsed.blocks) ? parsed.blocks : [];
        const ownedBlockIds = Array.isArray(parsed.ownedBlockIds)
          ? parsed.ownedBlockIds
          : blocks.filter((b) => !uid || b.ownerUid === uid).map((b) => b.id);
        const safeSelectedId =
          parsed.selectedBlockId && ownedBlockIds.includes(parsed.selectedBlockId)
            ? parsed.selectedBlockId
            : (ownedBlockIds[0] ?? blocks[0]?.id ?? '');

        return {
          role: 'farmer_binaan',
          farmerMode: parsed.farmerMode ?? 'sederhana',
          activeTab: parsed.activeTab === 'peneliti' ? 'beranda' : (parsed.activeTab ?? 'beranda'),
          selectedBlockId: safeSelectedId,
          ownedBlockIds,
          isOffline:
            isBrowserOffline()
              ? true
              : typeof navigator !== 'undefined' && navigator.onLine === true
                ? false
                : (parsed.isOffline ?? false),
          lastSyncedAt: parsed.lastSyncedAt ?? new Date().toISOString(),
          weather: parsed.weather ?? DEFAULT_WEATHER,
          userCoords: parsed.userCoords ?? null,
          blocks,
          harvests: parsed.harvests ?? [],
          fertilizations: parsed.fertilizations ?? [],
          cashbook: parsed.cashbook ?? [],
          diagnostics: parsed.diagnostics ?? [],
          outbox: parsed.outbox ?? [],
        };
      }
    } catch {
      // Fallback cleanly
    }
  }

  return getFreshEmptyState();
}
