import { useCallback, useEffect, useRef, useState } from 'react';
import { useFirebase } from '../firebase/FirebaseContext';
import { ensureFirestoreNetworkEnabled } from '../firebase/firebaseApp';
import { isFirestoreOfflineError } from '../firebase/firestoreErrors';
import {
  deleteBlockInFirestore,
  deleteCashbookInFirestore,
  deleteDiagnosticInFirestore,
  deleteFertilizationInFirestore,
  deleteHarvestInFirestore,
  fetchUserCloudFarmData,
  saveBlockToFirestore,
  saveCashbookToFirestore,
  saveDiagnosticToFirestore,
  saveFertilizationToFirestore,
  saveHarvestToFirestore,
  seedBlockSnapshotToFirestore,
  updateBlockArchiveInFirestore,
  updateBlockCoordsInFirestore,
  updateBlockLabInFirestore,
  updateBlockProfileInFirestore,
  updateBlockWeatherInFirestore,
  updateCashbookInFirestore,
  updateDiagnosticInFirestore,
  updateFertilizationInFirestore,
  updateHarvestInFirestore,
} from '../firebase/firestoreSync';
import type {
  ActiveTab,
  BlockProfile,
  BlockWeatherSnapshot,
  CashbookEntry,
  DiagnosticReport,
  FarmerViewMode,
  FertilizationLog,
  HarvestLog,
  LabCorrection,
  OutboxItem,
  SeasonArchiveEntry,
  SeedVarietyType,
  UserRole,
  WeatherState,
  WeatherWindowStatus,
} from '../types/agronomy';
import { reconcileCloudSnapshot } from '../utils/cloudReconcile';
import { computeBlockMetrics, getActiveSeasonNumber } from '../utils/farmMetrics';
import { coordsSignificantlyChanged } from '../utils/locationCoordHelper';
import { deleteFieldPhoto, getFieldPhotoAsync } from '../utils/fieldPhotoStorage';
import {
  buildSimulatedForecast,
  fetchOpenMeteoWeather,
  isWeatherSnapshotStale,
  mergeNewerWeatherSnapshot,
  readLocalWeatherCache,
  writeLocalWeatherCache,
} from '../utils/weatherService';
import {
  filterStateForLocalStorage,
  isQuotaExceededError,
  pruneOutboxItems,
} from '../utils/storagePersistence';

const STORAGE_KEY_PREFIX = 'buku_pintar_jagung_dss_v1';
const LOCATION_FLAG_PREFIX = 'bpj_location_configured_v1';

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

const DEFAULT_WEATHER: WeatherState = {
  status: 'OPTIMAL',
  rainfall_7d_mm: 48,
  dry_days_consecutive: 2,
  ...buildSimulatedForecast('OPTIMAL'),
};

function getStorageKeyForUid(uid?: string | null): string | null {
  return uid ? `${STORAGE_KEY_PREFIX}_${uid}` : null;
}

function getLocationFlagKey(uid?: string | null): string | null {
  return uid ? `${LOCATION_FLAG_PREFIX}_${uid}` : null;
}

function readLocationConfigured(uid?: string | null): boolean {
  const key = getLocationFlagKey(uid);
  if (typeof window === 'undefined' || !key) return false;
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

let localIdSeq = 0;
function makeUniqueId(prefix: string): string {
  localIdSeq = (localIdSeq + 1) % 10000;
  const rand = Math.random().toString(36).slice(2, 6);
  return `${prefix}-${Date.now()}-${localIdSeq}-${rand}`;
}

function mergeById<T extends { id: string }>(preferred: T[], existing: T[]): T[] {
  const seen = new Set(preferred.map((item) => item.id));
  return [...preferred, ...existing.filter((item) => !seen.has(item.id))];
}

function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

function getFreshEmptyState(): AppPersistedState {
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

function getInitialState(uid?: string | null): AppPersistedState {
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

export function useFarmStore() {
  const { user, authReady, isFirebaseAdmin, accessStatus } = useFirebase();
  const activeUid = user?.emailVerified ? user.uid : null;
  const [state, setState] = useState<AppPersistedState>(() => getInitialState(activeUid));
  const [locationConfigured, setLocationConfigured] = useState<boolean>(() =>
    readLocationConfigured(activeUid)
  );
  const [cloudBlockIds, setCloudBlockIds] = useState<string[]>([]);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [initialCloudLoaded, setInitialCloudLoaded] = useState(false);
  const [cloudSyncError, setCloudSyncError] = useState<Error | null>(null);
  const [cloudDataTruncated, setCloudDataTruncated] = useState(false);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;

  const cloudBlockIdsRef = useRef<Set<string>>(new Set());
  cloudBlockIdsRef.current = new Set(cloudBlockIds);

  const loadedSessionKeyRef = useRef<string | null>(null);
  const activeUidRef = useRef<string | null>(activeUid);
  const syncingOutboxRef = useRef<boolean>(false);
  const inFlightBlockSavesRef = useRef<Map<string, Promise<void>>>(new Map());

  useEffect(() => {
    if (!authReady) return;
    if (activeUidRef.current !== activeUid) {
      activeUidRef.current = activeUid;
      setState(getInitialState(activeUid));
      setLocationConfigured(readLocationConfigured(activeUid));
      setInitialCloudLoaded(false);
    }
  }, [authReady, activeUid]);

  useEffect(() => {
    const key = getStorageKeyForUid(activeUid);
    if (!key) return;
    try {
      const persistedSafe = filterStateForLocalStorage(state, activeUid);
      window.localStorage.setItem(key, JSON.stringify(persistedSafe));
      setStorageWarning((prev) => (prev ? null : prev));
    } catch (err) {
      if (isQuotaExceededError(err)) {
        try {
          const leanSafe = filterStateForLocalStorage(state, activeUid, 0);
          window.localStorage.setItem(key, JSON.stringify(leanSafe));
          setStorageWarning(
            'Penyimpanan browser hampir penuh. Riwayat antrean lama dibersihkan otomatis; data Anda tetap aman di cloud.'
          );
        } catch {
          setStorageWarning(
            'Penyimpanan browser penuh sehingga cadangan lokal tidak dapat diperbarui. Pastikan koneksi internet aktif agar perubahan langsung tersimpan di cloud.'
          );
        }
      }
    }
  }, [state, activeUid]);

  const handleBackgroundSyncError = useCallback((err: unknown) => {
    if (isFirestoreOfflineError(err) || isBrowserOffline()) {
      setState((prev) => (prev.isOffline ? prev : { ...prev, isOffline: true }));
      setCloudSyncError(null);
      return;
    }
    setCloudSyncError(err instanceof Error ? err : new Error(String(err)));
  }, []);

  const applyCloudSnapshot = useCallback(async (uid: string, admin: boolean) => {
    if (isBrowserOffline()) {
      setState((prev) => (prev.isOffline ? prev : { ...prev, isOffline: true }));
      setCloudSyncError(null);
      setCloudSyncing(false);
      setInitialCloudLoaded(true);
      return;
    }
    setCloudSyncing(true);
    try {
      await ensureFirestoreNetworkEnabled();
      const snapshot = await fetchUserCloudFarmData(uid, admin);
      const fetchedIds = snapshot.blocks.map((b) => b.id);
      setCloudBlockIds(fetchedIds);
      setCloudDataTruncated(snapshot.isTruncated);
      setCloudSyncError(null);

      setState((prev) => {
        const reconciled = reconcileCloudSnapshot(prev, snapshot, uid);
        const hydratedBlocks = reconciled.blocks.map((b) => {
          const mergedWeather = mergeNewerWeatherSnapshot(
            b.last_weather,
            readLocalWeatherCache(b.id)
          );
          return mergedWeather ? { ...b, last_weather: mergedWeather } : b;
        });
        const selectedBlk = hydratedBlocks.find((b) => b.id === reconciled.selectedBlockId);
        const nextWeather: WeatherState = selectedBlk?.last_weather
          ? {
              status: selectedBlk.last_weather.status,
              rainfall_7d_mm: selectedBlk.last_weather.rainfall_7d_mm,
              dry_days_consecutive: selectedBlk.last_weather.dry_days_consecutive,
              ...(selectedBlk.last_weather.forecast_days?.length
                ? {
                    forecast_days: selectedBlk.last_weather.forecast_days,
                    forecast_48h_mm: selectedBlk.last_weather.forecast_48h_mm,
                    drying_window_label: selectedBlk.last_weather.drying_window_label,
                  }
                : buildSimulatedForecast(selectedBlk.last_weather.status)),
            }
          : prev.weather;

        return {
          ...prev,
          blocks: hydratedBlocks,
          harvests: reconciled.harvests,
          fertilizations: reconciled.fertilizations,
          cashbook: reconciled.cashbook,
          diagnostics: reconciled.diagnostics,
          ownedBlockIds: reconciled.ownedBlockIds,
          selectedBlockId: reconciled.selectedBlockId,
          weather: nextWeather,
          lastSyncedAt: new Date().toISOString(),
        };
      });
    } catch (err) {
      if (isFirestoreOfflineError(err)) {
        setState((prev) => (prev.isOffline ? prev : { ...prev, isOffline: true }));
        if (stateRef.current.blocks.length > 0) {
          // Offline-first resilience: keep cached plot data usable without alarming the user
          setCloudSyncError(null);
        } else {
          setCloudSyncError(err instanceof Error ? err : new Error(String(err)));
        }
      } else {
        setCloudSyncError(err instanceof Error ? err : new Error(String(err)));
      }
    } finally {
      setCloudSyncing(false);
      setInitialCloudLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (!user || !user.emailVerified || accessStatus !== 'approved') {
      loadedSessionKeyRef.current = null;
      setCloudBlockIds([]);
      setInitialCloudLoaded(false);
      return;
    }

    const sessionKey = `${user.uid}:${isFirebaseAdmin}`;
    if (loadedSessionKeyRef.current === sessionKey) return;
    loadedSessionKeyRef.current = sessionKey;

    void applyCloudSnapshot(user.uid, isFirebaseAdmin);
  }, [authReady, user, isFirebaseAdmin, accessStatus, applyCloudSnapshot]);

  const refreshFromCloud = useCallback(async () => {
    if (!user || !user.emailVerified || accessStatus !== 'approved') return;
    await applyCloudSnapshot(user.uid, isFirebaseAdmin);
  }, [user, isFirebaseAdmin, accessStatus, applyCloudSnapshot]);

  const markOutboxItemsSynced = useCallback((syncedIds: Set<string>) => {
    if (syncedIds.size === 0) return;
    setState((prev) => ({
      ...prev,
      lastSyncedAt: new Date().toISOString(),
      outbox: pruneOutboxItems(
        prev.outbox.map((item) =>
          syncedIds.has(item.id) ? { ...item, status: 'synced' as const } : item
        )
      ),
    }));
  }, []);

  const ensureParentBlockInCloud = useCallback(
    async (
      blockId: string,
      snapshotState: AppPersistedState,
      knownCloud: Set<string>
    ): Promise<boolean> => {
      const inFlight = inFlightBlockSavesRef.current.get(blockId);
      if (inFlight) {
        try {
          await inFlight;
        } catch {
          // If the in-flight create failed, fall through to retry once below
        }
        if (cloudBlockIdsRef.current.has(blockId)) {
          knownCloud.add(blockId);
          return true;
        }
      }
      if (knownCloud.has(blockId) || cloudBlockIdsRef.current.has(blockId)) {
        knownCloud.add(blockId);
        return true;
      }
      if (!user || !user.emailVerified) return false;
      const parent = snapshotState.blocks.find((b) => b.id === blockId);
      if (!parent) return false;
      if (!isFirebaseAdmin && parent.ownerUid && parent.ownerUid !== user.uid) return false;
      const createOwner = parent.ownerUid || user.uid;
      const savePromise = saveBlockToFirestore(parent, createOwner);
      inFlightBlockSavesRef.current.set(blockId, savePromise);
      try {
        await savePromise;
        knownCloud.add(blockId);
        cloudBlockIdsRef.current.add(blockId);
        setCloudBlockIds((prev) => Array.from(new Set([blockId, ...prev])));
        return true;
      } finally {
        if (inFlightBlockSavesRef.current.get(blockId) === savePromise) {
          inFlightBlockSavesRef.current.delete(blockId);
        }
      }
    },
    [user, isFirebaseAdmin]
  );

  const flushPendingOutboxToCloud = useCallback(
    async (
      pendingItems: OutboxItem[],
      snapshotState: AppPersistedState
    ): Promise<{ syncedIds: Set<string>; lastError: Error | null }> => {
      const syncedIds = new Set<string>();
      if (!user || !user.emailVerified || pendingItems.length === 0) {
        return { syncedIds, lastError: null };
      }

      const knownCloud = new Set(cloudBlockIdsRef.current);
      const ordered = [...pendingItems].sort((a, b) => {
        if (a.entity_type === 'block' && a.action === 'create' && b.entity_type !== 'block') {
          return -1;
        }
        if (b.entity_type === 'block' && b.action === 'create' && a.entity_type !== 'block') {
          return 1;
        }
        return 0;
      });

      const blockUpdateGroups = new Map<string, string[]>();
      for (const it of ordered) {
        if (it.entity_type === 'block' && it.action === 'update') {
          const list = blockUpdateGroups.get(it.payload_id) ?? [];
          list.push(it.id);
          blockUpdateGroups.set(it.payload_id, list);
        }
      }
      const processedBlockUpdates = new Set<string>();

      let lastError: Error | null = null;

      for (const item of ordered) {
        try {
          if (item.entity_type === 'block' && item.action === 'create') {
            const blk = snapshotState.blocks.find((b) => b.id === item.payload_id);
            if (!blk) {
              syncedIds.add(item.id);
              continue;
            }
            const ready = await ensureParentBlockInCloud(blk.id, snapshotState, knownCloud);
            if (ready) {
              syncedIds.add(item.id);
            }
          } else if (item.entity_type === 'block' && item.action === 'update') {
            if (processedBlockUpdates.has(item.payload_id)) {
              continue;
            }
            const groupedIds = blockUpdateGroups.get(item.payload_id) ?? [item.id];
            const blk = snapshotState.blocks.find((b) => b.id === item.payload_id);
            if (!blk) {
              groupedIds.forEach((id) => syncedIds.add(id));
              processedBlockUpdates.add(item.payload_id);
              continue;
            }
            const alreadyInCloud = knownCloud.has(blk.id);
            const ready = await ensureParentBlockInCloud(blk.id, snapshotState, knownCloud);
            if (ready) {
              if (alreadyInCloud) {
                await updateBlockProfileInFirestore(blk, blk.ownerUid ?? user.uid);
              }
              groupedIds.forEach((id) => syncedIds.add(id));
              processedBlockUpdates.add(item.payload_id);
            }
          } else if (item.entity_type === 'block' && item.action === 'delete') {
            if (knownCloud.has(item.payload_id)) {
              await deleteBlockInFirestore(item.payload_id);
              knownCloud.delete(item.payload_id);
              setCloudBlockIds((prev) => prev.filter((id) => id !== item.payload_id));
            }
            syncedIds.add(item.id);
          } else if (item.entity_type === 'harvest') {
            if (item.action === 'delete') {
              if (item.target_block_id) {
                await deleteHarvestInFirestore(item.target_block_id, item.payload_id);
              }
              syncedIds.add(item.id);
              continue;
            }
            const hrv = snapshotState.harvests.find((h) => h.id === item.payload_id);
            if (!hrv) {
              syncedIds.add(item.id);
              continue;
            }
            const ready = await ensureParentBlockInCloud(hrv.block_id, snapshotState, knownCloud);
            if (ready) {
              const parent = snapshotState.blocks.find((b) => b.id === hrv.block_id);
              const cashEntry =
                snapshotState.cashbook.find((c) => c.linked_ref_id === hrv.id) ?? {
                  id: `csh-${hrv.id}`,
                  block_id: hrv.block_id,
                  season_number: hrv.season_number ?? 1,
                  date: hrv.date,
                  type: 'income' as const,
                  category: 'harvest' as const,
                  description: `Panen Jagung (${hrv.gross_weight_kg} kg @ Rp ${hrv.price_per_kg_idr})`,
                  amount_idr: hrv.gross_revenue_idr,
                  linked_ref_id: hrv.id,
                };
              if (item.action === 'update') {
                await updateHarvestInFirestore(hrv, cashEntry, parent?.ownerUid ?? user.uid);
              } else {
                await saveHarvestToFirestore(hrv, cashEntry, parent?.ownerUid ?? user.uid);
              }
              syncedIds.add(item.id);
            }
          } else if (item.entity_type === 'fertilization') {
            if (item.action === 'delete') {
              if (item.target_block_id) {
                await deleteFertilizationInFirestore(item.target_block_id, item.payload_id);
              }
              syncedIds.add(item.id);
              continue;
            }
            const frt = snapshotState.fertilizations.find((f) => f.id === item.payload_id);
            if (!frt) {
              syncedIds.add(item.id);
              continue;
            }
            const ready = await ensureParentBlockInCloud(frt.block_id, snapshotState, knownCloud);
            if (ready) {
              const parent = snapshotState.blocks.find((b) => b.id === frt.block_id);
              const cashEntries = snapshotState.cashbook.filter((c) => c.linked_ref_id === frt.id);
              if (item.action === 'update') {
                await updateFertilizationInFirestore(
                  frt,
                  cashEntries,
                  parent?.ownerUid ?? user.uid
                );
              } else {
                await saveFertilizationToFirestore(frt, cashEntries, parent?.ownerUid ?? user.uid);
              }
              syncedIds.add(item.id);
            }
          } else if (item.entity_type === 'cashbook') {
            if (item.action === 'delete') {
              if (item.target_block_id) {
                await deleteCashbookInFirestore(item.target_block_id, item.payload_id);
              }
              syncedIds.add(item.id);
              continue;
            }
            const entry = snapshotState.cashbook.find((c) => c.id === item.payload_id);
            if (!entry) {
              syncedIds.add(item.id);
              continue;
            }
            const ready = await ensureParentBlockInCloud(entry.block_id, snapshotState, knownCloud);
            if (ready) {
              const parent = snapshotState.blocks.find((b) => b.id === entry.block_id);
              if (item.action === 'update') {
                await updateCashbookInFirestore(entry, parent?.ownerUid ?? user.uid);
              } else {
                await saveCashbookToFirestore(entry, parent?.ownerUid ?? user.uid);
              }
              syncedIds.add(item.id);
            }
          } else if (item.entity_type === 'diagnostic') {
            if (item.action === 'delete') {
              if (item.target_block_id) {
                await deleteDiagnosticInFirestore(item.target_block_id, item.payload_id);
              }
              syncedIds.add(item.id);
              continue;
            }
            const diag = snapshotState.diagnostics.find((d) => d.id === item.payload_id);
            if (!diag) {
              syncedIds.add(item.id);
              continue;
            }
            const ready = await ensureParentBlockInCloud(diag.block_id, snapshotState, knownCloud);
            if (ready) {
              const parent = snapshotState.blocks.find((b) => b.id === diag.block_id);
              if (item.action === 'update') {
                await updateDiagnosticInFirestore(diag, parent?.ownerUid ?? user.uid);
              } else {
                await saveDiagnosticToFirestore(diag, parent?.ownerUid ?? user.uid);
              }
              syncedIds.add(item.id);
            }
          }
        } catch (err) {
          lastError = err instanceof Error ? err : new Error(String(err));
        }
      }

      return { syncedIds, lastError };
    },
    [user, ensureParentBlockInCloud]
  );

  const completeLocationOnboarding = useCallback(
    (
      status: WeatherWindowStatus,
      rainfall7d: number,
      dryDays: number,
      coords: UserCoordinates | null,
      extras?: WeatherForecastExtras
    ) => {
      const resolvedExtras = extras?.forecast_days?.length
        ? extras
        : buildSimulatedForecast(status);

      setState((prev) => ({
        ...prev,
        weather: {
          status,
          rainfall_7d_mm: rainfall7d,
          dry_days_consecutive: dryDays,
          ...resolvedExtras,
        },
        userCoords: coords ?? prev.userCoords,
      }));
      const flagKey = getLocationFlagKey(activeUid);
      if (typeof window !== 'undefined' && flagKey) {
        try {
          window.localStorage.setItem(flagKey, '1');
        } catch {
          // ignore
        }
      }
      setLocationConfigured(true);
    },
    [activeUid]
  );

  const resetLocationOnboarding = useCallback(() => {
    const flagKey = getLocationFlagKey(activeUid);
    if (typeof window !== 'undefined' && flagKey) {
      try {
        window.localStorage.removeItem(flagKey);
      } catch {
        // ignore
      }
    }
    setLocationConfigured(false);
  }, [activeUid]);

  const setRole = useCallback((role: UserRole) => {
    setState((prev) => {
      const nextSelected =
        role === 'farmer_binaan' && !prev.ownedBlockIds.includes(prev.selectedBlockId)
          ? (prev.ownedBlockIds[0] ?? prev.blocks[0]?.id ?? '')
          : prev.selectedBlockId;
      return {
        ...prev,
        role,
        selectedBlockId: nextSelected,
        activeTab:
          role === 'researcher_admin'
            ? 'peneliti'
            : prev.activeTab === 'peneliti'
            ? 'beranda'
            : prev.activeTab,
      };
    });
  }, []);

  const setFarmerMode = useCallback((farmerMode: FarmerViewMode) => {
    setState((prev) => ({ ...prev, farmerMode }));
  }, []);

  const setActiveTab = useCallback((activeTab: ActiveTab) => {
    setState((prev) => ({ ...prev, activeTab }));
  }, []);

  const setSelectedBlockId = useCallback((selectedBlockId: string) => {
    setState((prev) => ({ ...prev, selectedBlockId }));
  }, []);

  const setWeatherCondition = useCallback(
    (
      status: WeatherWindowStatus,
      rainfall7d: number,
      dryDays: number,
      coords?: UserCoordinates | null,
      extras?: WeatherForecastExtras,
      overrideBlockId?: string
    ) => {
      const resolvedExtras = extras?.forecast_days?.length
        ? extras
        : buildSimulatedForecast(status);

      const weatherSnap: BlockWeatherSnapshot = {
        status,
        rainfall_7d_mm: rainfall7d,
        dry_days_consecutive: dryDays,
        forecast_days: resolvedExtras.forecast_days,
        forecast_48h_mm: resolvedExtras.forecast_48h_mm,
        drying_window_label: resolvedExtras.drying_window_label,
        updated_at: new Date().toISOString(),
      };
      const snapshotBefore = stateRef.current;
      const targetId = overrideBlockId || snapshotBefore.selectedBlockId;

      setState((prev) => {
        const resolvedBlockId = overrideBlockId || prev.selectedBlockId;
        return {
          ...prev,
          weather: {
            status,
            rainfall_7d_mm: rainfall7d,
            dry_days_consecutive: dryDays,
            ...resolvedExtras,
          },
          userCoords: coords !== undefined ? coords : prev.userCoords,
          blocks: prev.blocks.map((b) =>
            b.id === resolvedBlockId ? { ...b, last_weather: weatherSnap } : b
          ),
        };
      });

      if (targetId) {
        writeLocalWeatherCache(targetId, weatherSnap);
      }

      const targetBlock = snapshotBefore.blocks.find((b) => b.id === targetId);
      const isOwnedByCurrentUser = Boolean(
        user &&
          targetId &&
          (targetBlock?.ownerUid === user.uid ||
            (!targetBlock?.ownerUid && snapshotBefore.ownedBlockIds.includes(targetId)))
      );
      const browserOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
      const cloudBlockedUntil = targetId ? weatherCloudBlockedUntilRef.current[targetId] ?? 0 : 0;
      if (
        !snapshotBefore.isOffline &&
        browserOnline &&
        user &&
        user.emailVerified &&
        targetId &&
        isOwnedByCurrentUser &&
        cloudBlockIdsRef.current.has(targetId) &&
        Date.now() >= cloudBlockedUntil
      ) {
        void updateBlockWeatherInFirestore(
          targetId,
          weatherSnap,
          targetBlock,
          targetBlock?.ownerUid ?? user.uid
        )
          .then((res) => {
            if (!res.synced && res.errorCode === 'permission-denied') {
              // Back off background cloud cache writes for 30 min; local weather remains active
              weatherCloudBlockedUntilRef.current[targetId] = Date.now() + 30 * 60 * 1000;
            }
          })
          .catch(() => {
            // Non-blocking weather snapshot sync
          });
      }
    },
    [user]
  );

  const lastWeatherAttemptRef = useRef<Record<string, number>>({});
  const weatherCloudBlockedUntilRef = useRef<Record<string, number>>({});

  const refreshWeatherNow = useCallback(
    async (
      overrideCoords?: UserCoordinates,
      overrideBlockId?: string
    ): Promise<{
      ok: boolean;
      status?: WeatherWindowStatus;
      rainfall7d?: number;
      dryDays?: number;
      error?: string;
    }> => {
      const current = stateRef.current;
      if (current.isOffline || isBrowserOffline()) {
        return { ok: false, error: 'Mode offline aktif.' };
      }
      const targetBlock =
        (overrideBlockId ? current.blocks.find((b) => b.id === overrideBlockId) : undefined) ??
        current.blocks.find((b) => b.id === current.selectedBlockId) ??
        current.blocks[0];
      const lat = overrideCoords?.lat ?? targetBlock?.center_lat ?? current.userCoords?.lat ?? null;
      const lng = overrideCoords?.lng ?? targetBlock?.center_lng ?? current.userCoords?.lng ?? null;
      if (lat === null || lng === null) {
        return { ok: false, error: 'Koordinat lokasi lahan belum disetel.' };
      }
      try {
        const snap = await fetchOpenMeteoWeather(lat, lng);
        const resolvedBlockId = overrideBlockId ?? targetBlock?.id;
        if (resolvedBlockId) {
          lastWeatherAttemptRef.current[`${resolvedBlockId}:${lat.toFixed(4)},${lng.toFixed(4)}`] =
            Date.now();
        }
        setWeatherCondition(
          snap.status,
          snap.rainfall_7d_mm,
          snap.dry_days_consecutive,
          { lat, lng },
          {
            forecast_days: snap.forecast_days,
            forecast_48h_mm: snap.forecast_48h_mm,
            drying_window_label: snap.drying_window_label,
          },
          resolvedBlockId
        );
        return {
          ok: true,
          status: snap.status,
          rainfall7d: snap.rainfall_7d_mm,
          dryDays: snap.dry_days_consecutive,
        };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal memperbarui cuaca otomatis.',
        };
      }
    },
    [setWeatherCondition]
  );

  useEffect(() => {
    const activeBlock =
      state.blocks.find((b) => b.id === state.selectedBlockId) ?? state.blocks[0];
    if (!activeBlock || state.isOffline || isBrowserOffline()) return;
    const lat = activeBlock.center_lat ?? state.userCoords?.lat ?? null;
    const lng = activeBlock.center_lng ?? state.userCoords?.lng ?? null;
    if (lat === null || lng === null) return;
    if (!isWeatherSnapshotStale(activeBlock.last_weather?.updated_at)) return;

    const attemptKey = `${activeBlock.id}:${lat.toFixed(4)},${lng.toFixed(4)}`;
    const lastTry = lastWeatherAttemptRef.current[attemptKey] ?? 0;
    if (Date.now() - lastTry < 5 * 60 * 1000) return;
    lastWeatherAttemptRef.current[attemptKey] = Date.now();

    void refreshWeatherNow({ lat, lng }, activeBlock.id);
  }, [
    state.selectedBlockId,
    state.isOffline,
    state.blocks,
    state.userCoords,
    refreshWeatherNow,
  ]);

  const syncOutboxNow = useCallback(() => {
    if (syncingOutboxRef.current) return;
    if (isBrowserOffline()) {
      setState((prev) => (prev.isOffline ? prev : { ...prev, isOffline: true }));
      return;
    }
    const current = stateRef.current;
    const pendingItems = current.outbox.filter((o) => o.status === 'pending');

    setState((prev) => ({
      ...prev,
      isOffline: false,
    }));

    if (user && user.emailVerified) {
      syncingOutboxRef.current = true;
      setCloudSyncing(true);
      void (async () => {
        try {
          await ensureFirestoreNetworkEnabled();
          if (pendingItems.length > 0) {
            const { syncedIds, lastError } = await flushPendingOutboxToCloud(pendingItems, current);
            markOutboxItemsSynced(syncedIds);
            if (lastError) {
              handleBackgroundSyncError(lastError);
            } else {
              setCloudSyncError(null);
            }
          }
          if (!isBrowserOffline()) {
            await applyCloudSnapshot(user.uid, isFirebaseAdmin);
          }
        } catch (err) {
          handleBackgroundSyncError(err);
        } finally {
          syncingOutboxRef.current = false;
          setCloudSyncing(false);
        }
      })();
    }
  }, [
    user,
    isFirebaseAdmin,
    flushPendingOutboxToCloud,
    markOutboxItemsSynced,
    applyCloudSnapshot,
    handleBackgroundSyncError,
  ]);

  const toggleOfflineMode = useCallback(() => {
    const current = stateRef.current;
    const nextOffline = !current.isOffline;

    if (!nextOffline) {
      syncOutboxNow();
      return;
    }

    setState((prev) => ({ ...prev, isOffline: true }));
  }, [syncOutboxNow]);

  // Listen to real browser network connectivity changes for PWA offline/online transitions
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setState((prev) => (prev.isOffline ? prev : { ...prev, isOffline: true }));
    }
    const handleOffline = () => {
      setState((prev) => (prev.isOffline ? prev : { ...prev, isOffline: true }));
    };
    const handleOnline = () => {
      syncOutboxNow();
    };
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [syncOutboxNow]);

  const backupBlockToCloud = useCallback(
    async (blockId: string) => {
      if (!user || !user.emailVerified) return;
      const current = stateRef.current;
      const targetBlock = current.blocks.find((b) => b.id === blockId);
      if (!targetBlock) return;

      setCloudSyncing(true);
      try {
        const result = await seedBlockSnapshotToFirestore(
          user.uid,
          targetBlock,
          current.harvests,
          current.fertilizations,
          current.cashbook,
          current.diagnostics
        );
        const { scopedBlock, seededHarvests, seededFertilizations, seededCashbook, seededDiagnostics } =
          result;

        setCloudBlockIds((prev) => Array.from(new Set([scopedBlock.id, ...prev])));
        setState((prev) => ({
          ...prev,
          blocks: mergeById([scopedBlock], prev.blocks),
          harvests: mergeById(seededHarvests, prev.harvests),
          fertilizations: mergeById(seededFertilizations, prev.fertilizations),
          cashbook: mergeById(seededCashbook, prev.cashbook),
          diagnostics: mergeById(seededDiagnostics, prev.diagnostics),
          ownedBlockIds: Array.from(new Set([scopedBlock.id, ...prev.ownedBlockIds])),
          selectedBlockId: scopedBlock.id,
          lastSyncedAt: new Date().toISOString(),
        }));
        return {
          harvests: seededHarvests.length,
          fertilizations: seededFertilizations.length,
          cashbook: seededCashbook.length,
          diagnostics: seededDiagnostics.length,
        };
      } catch (err) {
        setCloudSyncError(err instanceof Error ? err : new Error(String(err)));
        return null;
      } finally {
        setCloudSyncing(false);
      }
    },
    [user]
  );

  const addBlock = useCallback(
    (blockInput: Omit<BlockProfile, 'id' | 'created_at'>) => {
      const newId = makeUniqueId('blk');
      const outboxId = makeUniqueId('ob');
      const newBlock: BlockProfile = {
        ...blockInput,
        id: newId,
        ownerUid: user?.emailVerified ? user.uid : undefined,
        created_at: new Date().toISOString().slice(0, 10),
      };
      const wasOffline = stateRef.current.isOffline || isBrowserOffline();

      setState((prev) => {
        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'block',
          action: 'create',
          payload_id: newId,
          summary: `Petak baru: ${newBlock.block_name} (${newBlock.farmer_name})`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        return {
          ...prev,
          blocks: [newBlock, ...prev.blocks],
          ownedBlockIds: [newId, ...prev.ownedBlockIds],
          selectedBlockId: newId,
          outbox: [outboxEntry, ...prev.outbox],
        };
      });

      if (!wasOffline && user && user.emailVerified) {
        const savePromise = saveBlockToFirestore(newBlock, user.uid);
        inFlightBlockSavesRef.current.set(newId, savePromise);
        void savePromise
          .then(() => {
            cloudBlockIdsRef.current.add(newId);
            setCloudBlockIds((prev) => Array.from(new Set([newId, ...prev])));
            markOutboxItemsSynced(new Set([outboxId]));
          })
          .catch((err) => {
            handleBackgroundSyncError(err);
          })
          .finally(() => {
            if (inFlightBlockSavesRef.current.get(newId) === savePromise) {
              inFlightBlockSavesRef.current.delete(newId);
            }
          });
      }

      if (
        !wasOffline &&
        typeof newBlock.center_lat === 'number' &&
        typeof newBlock.center_lng === 'number' &&
        Number.isFinite(newBlock.center_lat) &&
        Number.isFinite(newBlock.center_lng)
      ) {
        void refreshWeatherNow(
          { lat: newBlock.center_lat, lng: newBlock.center_lng },
          newId
        );
      }

      return newId;
    },
    [user, markOutboxItemsSynced, refreshWeatherNow]
  );

  const updateBlockProfile = useCallback(
    (blockId: string, updates: BlockProfileUpdates) => {
      const snapshotBefore = stateRef.current;
      const existingBlock = snapshotBefore.blocks.find((b) => b.id === blockId);
      if (!existingBlock) return;

      const updatedBlock: BlockProfile = {
        ...existingBlock,
        ...updates,
        ownerUid: existingBlock.ownerUid ?? (user?.emailVerified ? user.uid : undefined),
      };
      const snapshotWithUpdated: AppPersistedState = {
        ...snapshotBefore,
        blocks: snapshotBefore.blocks.map((b) => (b.id === blockId ? updatedBlock : b)),
      };
      const outboxId = makeUniqueId('ob');
      const wasOffline = snapshotBefore.isOffline || isBrowserOffline();

      setState((prev) => {
        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'block',
          action: 'update',
          payload_id: blockId,
          summary: `Pembaruan profil lahan jagung: ${updatedBlock.block_name} (${updatedBlock.farmer_name})`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        const nextUserCoords =
          updates.center_lat !== null && updates.center_lng !== null
            ? { lat: updates.center_lat, lng: updates.center_lng }
            : prev.userCoords;
        return {
          ...prev,
          userCoords: nextUserCoords,
          blocks: prev.blocks.map((b) => (b.id === blockId ? updatedBlock : b)),
          outbox: [outboxEntry, ...prev.outbox],
        };
      });

      if (!wasOffline && user && user.emailVerified) {
        void (async () => {
          await ensureFirestoreNetworkEnabled();
          const knownCloud = new Set(cloudBlockIdsRef.current);
          const alreadyInCloud = knownCloud.has(blockId);
          const ready = await ensureParentBlockInCloud(blockId, snapshotWithUpdated, knownCloud);
          if (!ready) return;
          if (alreadyInCloud) {
            await updateBlockProfileInFirestore(
              updatedBlock,
              updatedBlock.ownerUid ?? user.uid
            );
          }
          markOutboxItemsSynced(new Set([outboxId]));
        })().catch((err) => {
          handleBackgroundSyncError(err);
        });
      }

      if (
        !wasOffline &&
        coordsSignificantlyChanged(
          existingBlock.center_lat,
          existingBlock.center_lng,
          updates.center_lat,
          updates.center_lng
        ) &&
        updates.center_lat !== null &&
        updates.center_lng !== null
      ) {
        void refreshWeatherNow(
          { lat: updates.center_lat, lng: updates.center_lng },
          blockId
        );
      }
    },
    [user, ensureParentBlockInCloud, markOutboxItemsSynced, refreshWeatherNow]
  );

  const syncBlockLocationAndWeather = useCallback(
    async (
      coords: UserCoordinates,
      overrideBlockId?: string
    ): Promise<{
      ok: boolean;
      status?: WeatherWindowStatus;
      rainfall7d?: number;
      dryDays?: number;
      error?: string;
    }> => {
      const snapshotBefore = stateRef.current;
      const targetBlock =
        (overrideBlockId
          ? snapshotBefore.blocks.find((b) => b.id === overrideBlockId)
          : undefined) ??
        snapshotBefore.blocks.find((b) => b.id === snapshotBefore.selectedBlockId) ??
        snapshotBefore.blocks[0];

      if (targetBlock) {
        const updatedBlock: BlockProfile = {
          ...targetBlock,
          center_lat: coords.lat,
          center_lng: coords.lng,
          ownerUid: targetBlock.ownerUid ?? (user?.emailVerified ? user.uid : undefined),
        };
        const snapshotWithUpdated: AppPersistedState = {
          ...snapshotBefore,
          blocks: snapshotBefore.blocks.map((b) => (b.id === targetBlock.id ? updatedBlock : b)),
        };
        const outboxId = makeUniqueId('ob');
        const wasOffline = snapshotBefore.isOffline || isBrowserOffline();

        setState((prev) => {
          const outboxEntry: OutboxItem = {
            id: outboxId,
            entity_type: 'block',
            action: 'update',
            payload_id: targetBlock.id,
            summary: `Pembaruan koordinat peta lahan: ${targetBlock.block_name} (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`,
            created_at: new Date().toISOString(),
            status: 'pending',
          };
          return {
            ...prev,
            userCoords: coords,
            blocks: prev.blocks.map((b) => (b.id === targetBlock.id ? updatedBlock : b)),
            outbox: [outboxEntry, ...prev.outbox],
          };
        });

        if (!wasOffline && user && user.emailVerified) {
          void (async () => {
            await ensureFirestoreNetworkEnabled();
            const knownCloud = new Set(cloudBlockIdsRef.current);
            const alreadyInCloud = knownCloud.has(targetBlock.id);
            const ready = await ensureParentBlockInCloud(
              targetBlock.id,
              snapshotWithUpdated,
              knownCloud
            );
            if (!ready) return;
            if (alreadyInCloud) {
              await updateBlockCoordsInFirestore(
                updatedBlock.id,
                coords.lat,
                coords.lng,
                updatedBlock,
                updatedBlock.ownerUid ?? user.uid
              );
            }
            markOutboxItemsSynced(new Set([outboxId]));
          })().catch((err) => {
            handleBackgroundSyncError(err);
          });
        }
      } else {
        setState((prev) => ({
          ...prev,
          userCoords: coords,
        }));
      }

      return refreshWeatherNow(coords, targetBlock?.id);
    },
    [user, ensureParentBlockInCloud, markOutboxItemsSynced, refreshWeatherNow]
  );

  const updateBlockLabCorrection = useCallback(
    (blockId: string, lab: LabCorrection) => {
      const outboxId = makeUniqueId('ob');
      const wasOffline = stateRef.current.isOffline || isBrowserOffline();
      const snapshotBefore = stateRef.current;
      const existingBlock = snapshotBefore.blocks.find((b) => b.id === blockId);
      const updatedBlock = existingBlock
        ? {
            ...existingBlock,
            lab_correction: lab,
            ownerUid: existingBlock.ownerUid ?? (user?.emailVerified ? user.uid : undefined),
          }
        : undefined;
      const snapshotWithUpdated: AppPersistedState = updatedBlock
        ? {
            ...snapshotBefore,
            blocks: snapshotBefore.blocks.map((b) => (b.id === blockId ? updatedBlock : b)),
          }
        : snapshotBefore;

      setState((prev) => {
        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'block',
          action: 'update',
          payload_id: blockId,
          summary: `Pembaruan Kalibrasi BWD/PUTK/Daun Tongkol`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        return {
          ...prev,
          blocks: prev.blocks.map((b) => (b.id === blockId ? { ...b, lab_correction: lab } : b)),
          outbox: [outboxEntry, ...prev.outbox],
        };
      });

      if (!wasOffline && user && user.emailVerified) {
        void (async () => {
          await ensureFirestoreNetworkEnabled();
          const knownCloud = new Set(cloudBlockIdsRef.current);
          const alreadyInCloud = knownCloud.has(blockId);
          const ready = await ensureParentBlockInCloud(blockId, snapshotWithUpdated, knownCloud);
          if (!ready) return;
          if (alreadyInCloud) {
            await updateBlockLabInFirestore(
              blockId,
              lab,
              updatedBlock,
              updatedBlock?.ownerUid ?? user.uid
            );
          }
          markOutboxItemsSynced(new Set([outboxId]));
        })().catch((err) => {
          handleBackgroundSyncError(err);
        });
      }
    },
    [user, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const startNewPlantingSeason = useCallback(
    (blockId: string, params: StartNewSeasonInput) => {
      const snapshotBefore = stateRef.current;
      const existingBlock = snapshotBefore.blocks.find((b) => b.id === blockId);
      if (!existingBlock) return;

      const currentSeason = getActiveSeasonNumber(existingBlock);
      const finalMetrics = computeBlockMetrics(
        existingBlock,
        snapshotBefore.harvests,
        snapshotBefore.fertilizations,
        snapshotBefore.cashbook,
        snapshotBefore.diagnostics
      );
      const archiveEntry: SeasonArchiveEntry = {
        season_number: currentSeason,
        planting_date: existingBlock.planting_date,
        closed_at: new Date().toISOString().slice(0, 10),
        variety_type: existingBlock.variety_type,
        variety_code: existingBlock.variety_code,
        variety_name: existingBlock.variety_name,
        final_yield_ton_ha: finalMetrics.yieldTonHa,
        final_compliance_pct: finalMetrics.compliancePct,
        final_net_margin_idr: finalMetrics.netMarginIdr,
        notes: params.archiveNotes?.trim() ? params.archiveNotes.trim().slice(0, 240) : undefined,
      };

      const nextSeason = currentSeason + 1;
      const updatedBlock: BlockProfile = {
        ...existingBlock,
        planting_date: params.newPlantingDate,
        variety_type: params.varietyType,
        variety_code: params.varietyCode,
        variety_name: params.varietyName,
        active_season: nextSeason,
        season_archives: [archiveEntry, ...(existingBlock.season_archives ?? [])].slice(0, 25),
        ownerUid: existingBlock.ownerUid ?? (user?.emailVerified ? user.uid : undefined),
      };
      const snapshotWithUpdated: AppPersistedState = {
        ...snapshotBefore,
        blocks: snapshotBefore.blocks.map((b) => (b.id === blockId ? updatedBlock : b)),
      };

      const outboxId = makeUniqueId('ob');
      const wasOffline = snapshotBefore.isOffline || isBrowserOffline();

      setState((prev) => {
        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'block',
          action: 'update',
          payload_id: blockId,
          summary: `Arsipkan Musim ke-${currentSeason} & Mulai Musim Tanam ke-${nextSeason}`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        return {
          ...prev,
          blocks: prev.blocks.map((b) => (b.id === blockId ? updatedBlock : b)),
          outbox: [outboxEntry, ...prev.outbox],
        };
      });

      if (!wasOffline && user && user.emailVerified) {
        void (async () => {
          await ensureFirestoreNetworkEnabled();
          const knownCloud = new Set(cloudBlockIdsRef.current);
          const alreadyInCloud = knownCloud.has(blockId);
          const ready = await ensureParentBlockInCloud(blockId, snapshotWithUpdated, knownCloud);
          if (!ready) return;
          if (alreadyInCloud) {
            await updateBlockProfileInFirestore(updatedBlock, updatedBlock.ownerUid ?? user.uid);
          }
          markOutboxItemsSynced(new Set([outboxId]));
        })().catch((err) => {
          handleBackgroundSyncError(err);
        });
      }
    },
    [user, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const archiveBlock = useCallback(
    (blockId: string) => {
      const snapshotBefore = stateRef.current;
      const existingBlock = snapshotBefore.blocks.find((b) => b.id === blockId);
      if (!existingBlock || existingBlock.archived) return;

      const archivedAt = new Date().toISOString().slice(0, 10);
      const updatedBlock: BlockProfile = {
        ...existingBlock,
        archived: true,
        archived_at: archivedAt,
        ownerUid: existingBlock.ownerUid ?? (user?.emailVerified ? user.uid : undefined),
      };
      const snapshotWithUpdated: AppPersistedState = {
        ...snapshotBefore,
        blocks: snapshotBefore.blocks.map((b) => (b.id === blockId ? updatedBlock : b)),
      };
      const outboxId = makeUniqueId('ob');
      const wasOffline = snapshotBefore.isOffline || isBrowserOffline();

      setState((prev) => {
        const nextBlocks = prev.blocks.map((b) =>
          b.id === blockId ? { ...b, archived: true, archived_at: archivedAt } : b
        );
        const fallbackActive =
          nextBlocks.find((b) => !b.archived && prev.ownedBlockIds.includes(b.id)) ??
          nextBlocks.find((b) => !b.archived);
        const nextSelected =
          prev.selectedBlockId === blockId ? (fallbackActive?.id ?? '') : prev.selectedBlockId;

        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'block',
          action: 'update',
          payload_id: blockId,
          summary: `Arsipkan petak "${existingBlock.block_name}"`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        return {
          ...prev,
          blocks: nextBlocks,
          selectedBlockId: nextSelected,
          outbox: [outboxEntry, ...prev.outbox],
        };
      });

      if (!wasOffline && user && user.emailVerified) {
        void (async () => {
          await ensureFirestoreNetworkEnabled();
          const knownCloud = new Set(cloudBlockIdsRef.current);
          const alreadyInCloud = knownCloud.has(blockId);
          const ready = await ensureParentBlockInCloud(blockId, snapshotWithUpdated, knownCloud);
          if (!ready) return;
          if (alreadyInCloud) {
            await updateBlockArchiveInFirestore(
              blockId,
              true,
              archivedAt,
              updatedBlock,
              updatedBlock.ownerUid ?? user.uid
            );
          }
          markOutboxItemsSynced(new Set([outboxId]));
        })().catch((err) => {
          handleBackgroundSyncError(err);
        });
      }
    },
    [user, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const restoreBlock = useCallback(
    (blockId: string) => {
      const snapshotBefore = stateRef.current;
      const existingBlock = snapshotBefore.blocks.find((b) => b.id === blockId);
      if (!existingBlock || !existingBlock.archived) return;

      const updatedBlock: BlockProfile = {
        ...existingBlock,
        archived: false,
        archived_at: undefined,
        ownerUid: existingBlock.ownerUid ?? (user?.emailVerified ? user.uid : undefined),
      };
      const snapshotWithUpdated: AppPersistedState = {
        ...snapshotBefore,
        blocks: snapshotBefore.blocks.map((b) => (b.id === blockId ? updatedBlock : b)),
      };
      const outboxId = makeUniqueId('ob');
      const wasOffline = snapshotBefore.isOffline || isBrowserOffline();

      setState((prev) => {
        const nextBlocks = prev.blocks.map((b) =>
          b.id === blockId ? { ...b, archived: false, archived_at: undefined } : b
        );
        const hasValidSelected = prev.selectedBlockId
          ? nextBlocks.some((b) => b.id === prev.selectedBlockId && !b.archived)
          : false;
        const nextSelected = hasValidSelected ? prev.selectedBlockId : blockId;

        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'block',
          action: 'update',
          payload_id: blockId,
          summary: `Pulihkan petak "${existingBlock.block_name}"`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        return {
          ...prev,
          blocks: nextBlocks,
          selectedBlockId: nextSelected,
          outbox: [outboxEntry, ...prev.outbox],
        };
      });

      if (!wasOffline && user && user.emailVerified) {
        void (async () => {
          await ensureFirestoreNetworkEnabled();
          const knownCloud = new Set(cloudBlockIdsRef.current);
          const alreadyInCloud = knownCloud.has(blockId);
          const ready = await ensureParentBlockInCloud(blockId, snapshotWithUpdated, knownCloud);
          if (!ready) return;
          if (alreadyInCloud) {
            await updateBlockArchiveInFirestore(
              blockId,
              false,
              null,
              updatedBlock,
              updatedBlock.ownerUid ?? user.uid
            );
          }
          markOutboxItemsSynced(new Set([outboxId]));
        })().catch((err) => {
          handleBackgroundSyncError(err);
        });
      }
    },
    [user, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const deleteBlock = useCallback(
    (blockId: string) => {
      const snapshotBefore = stateRef.current;
      const existingBlock = snapshotBefore.blocks.find((b) => b.id === blockId);
      if (!existingBlock) return;

      // Remove locally cached and cloud-stored diagnostic photos belonging to this block
      for (const diag of snapshotBefore.diagnostics) {
        if (diag.block_id === blockId) {
          deleteFieldPhoto(diag.id);
          if (diag.photo_storage_path) {
            const pathToDelete = diag.photo_storage_path;
            void import('../firebase/fieldPhotoCloud')
              .then(({ deleteDiagnosticPhotoFromCloud }) =>
                deleteDiagnosticPhotoFromCloud(pathToDelete)
              )
              .catch(() => undefined);
          }
        }
      }

      const outboxId = makeUniqueId('ob');
      const wasOffline = snapshotBefore.isOffline || isBrowserOffline();
      const wasInCloud = cloudBlockIdsRef.current.has(blockId);

      setState((prev) => {
        const nextBlocks = prev.blocks.filter((b) => b.id !== blockId);
        const nextOwned = prev.ownedBlockIds.filter((id) => id !== blockId);
        const fallbackActive =
          nextBlocks.find((b) => !b.archived && nextOwned.includes(b.id)) ??
          nextBlocks.find((b) => !b.archived);
        const nextSelected =
          prev.selectedBlockId === blockId ? (fallbackActive?.id ?? '') : prev.selectedBlockId;

        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'block',
          action: 'delete',
          payload_id: blockId,
          summary: `Hapus permanen petak "${existingBlock.block_name}"`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        return {
          ...prev,
          blocks: nextBlocks,
          ownedBlockIds: nextOwned,
          selectedBlockId: nextSelected,
          harvests: prev.harvests.filter((h) => h.block_id !== blockId),
          fertilizations: prev.fertilizations.filter((f) => f.block_id !== blockId),
          cashbook: prev.cashbook.filter((c) => c.block_id !== blockId),
          diagnostics: prev.diagnostics.filter((d) => d.block_id !== blockId),
          outbox: [outboxEntry, ...prev.outbox],
        };
      });

      if (!wasOffline && user && user.emailVerified && wasInCloud) {
        void deleteBlockInFirestore(blockId)
          .then(() => {
            setCloudBlockIds((prev) => prev.filter((id) => id !== blockId));
            markOutboxItemsSynced(new Set([outboxId]));
          })
          .catch((err) => {
            handleBackgroundSyncError(err);
          });
      } else if (!wasInCloud) {
        markOutboxItemsSynced(new Set([outboxId]));
      }
    },
    [user, markOutboxItemsSynced]
  );

  const addHarvest = useCallback(
    (harvestInput: Omit<HarvestLog, 'id'>) => {
      const harvestId = makeUniqueId('hrv');
      const outboxId = makeUniqueId('ob');
      const snapshotBefore = stateRef.current;
      const targetBlock = snapshotBefore.blocks.find((b) => b.id === harvestInput.block_id);
      const seasonNum = harvestInput.season_number ?? getActiveSeasonNumber(targetBlock);

      const newHarvest: HarvestLog = {
        ...harvestInput,
        season_number: seasonNum,
        id: harvestId,
      };
      const cashEntry: CashbookEntry = {
        id: `csh-${harvestId}`,
        block_id: newHarvest.block_id,
        season_number: seasonNum,
        date: newHarvest.date,
        type: 'income',
        category: 'harvest',
        description: `Panen Jagung (${newHarvest.gross_weight_kg} kg @ Rp ${newHarvest.price_per_kg_idr})`,
        amount_idr: newHarvest.gross_revenue_idr,
        linked_ref_id: harvestId,
      };
      const wasOffline = snapshotBefore.isOffline || isBrowserOffline();

      setState((prev) => {
        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'harvest',
          action: 'create',
          payload_id: harvestId,
          target_block_id: newHarvest.block_id,
          summary: `Panen ${newHarvest.dry_shelled_14_kg} kg pipilan 14% KA`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        return {
          ...prev,
          harvests: [newHarvest, ...prev.harvests],
          cashbook: [cashEntry, ...prev.cashbook],
          outbox: [outboxEntry, ...prev.outbox],
        };
      });

      if (!wasOffline && user && user.emailVerified) {
        void (async () => {
          const knownCloud = new Set(cloudBlockIdsRef.current);
          const ready = await ensureParentBlockInCloud(
            newHarvest.block_id,
            snapshotBefore,
            knownCloud
          );
          if (!ready) return;
          const ownerUid = targetBlock?.ownerUid ?? user.uid;
          await saveHarvestToFirestore(newHarvest, cashEntry, ownerUid);
          markOutboxItemsSynced(new Set([outboxId]));
        })().catch((err) => {
          handleBackgroundSyncError(err);
        });
      }
    },
    [user, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const updateHarvest = useCallback(
    (harvestId: string, updates: Omit<HarvestLog, 'id' | 'block_id' | 'season_number'>) => {
      const snapshotBefore = stateRef.current;
      const existingHrv = snapshotBefore.harvests.find((h) => h.id === harvestId);
      if (!existingHrv) return;
      const targetBlock = snapshotBefore.blocks.find((b) => b.id === existingHrv.block_id);
      const seasonNum = existingHrv.season_number ?? getActiveSeasonNumber(targetBlock);

      const updatedHarvest: HarvestLog = {
        ...existingHrv,
        ...updates,
        season_number: seasonNum,
      };
      const updatedCashEntry: CashbookEntry = {
        id: `csh-${harvestId}`,
        block_id: existingHrv.block_id,
        season_number: seasonNum,
        date: updatedHarvest.date,
        type: 'income',
        category: 'harvest',
        description: `Panen Jagung (${updatedHarvest.gross_weight_kg} kg @ Rp ${updatedHarvest.price_per_kg_idr})`,
        amount_idr: updatedHarvest.gross_revenue_idr,
        linked_ref_id: harvestId,
      };

      const outboxId = makeUniqueId('ob');
      const wasOffline = snapshotBefore.isOffline || isBrowserOffline();

      setState((prev) => {
        const hasCashRow = prev.cashbook.some((c) => c.id === updatedCashEntry.id);
        const nextCashbook = hasCashRow
          ? prev.cashbook.map((c) => (c.id === updatedCashEntry.id ? updatedCashEntry : c))
          : [updatedCashEntry, ...prev.cashbook];

        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'harvest',
          action: 'update',
          payload_id: harvestId,
          target_block_id: existingHrv.block_id,
          summary: `Edit Panen ${updatedHarvest.dry_shelled_14_kg} kg pipilan 14% KA`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        return {
          ...prev,
          harvests: prev.harvests.map((h) => (h.id === harvestId ? updatedHarvest : h)),
          cashbook: nextCashbook,
          outbox: [outboxEntry, ...prev.outbox],
        };
      });

      if (!wasOffline && user && user.emailVerified) {
        void (async () => {
          const knownCloud = new Set(cloudBlockIdsRef.current);
          const ready = await ensureParentBlockInCloud(
            existingHrv.block_id,
            snapshotBefore,
            knownCloud
          );
          if (!ready) return;
          const ownerUid = targetBlock?.ownerUid ?? user.uid;
          await updateHarvestInFirestore(updatedHarvest, updatedCashEntry, ownerUid);
          markOutboxItemsSynced(new Set([outboxId]));
        })().catch((err) => {
          handleBackgroundSyncError(err);
        });
      }
    },
    [user, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const deleteHarvest = useCallback(
    (harvestId: string) => {
      const snapshotBefore = stateRef.current;
      const existingHrv = snapshotBefore.harvests.find((h) => h.id === harvestId);
      if (!existingHrv) return;
      const outboxId = makeUniqueId('ob');
      const wasOffline = snapshotBefore.isOffline || isBrowserOffline();

      setState((prev) => {
        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'harvest',
          action: 'delete',
          payload_id: harvestId,
          target_block_id: existingHrv.block_id,
          linked_ids: [`csh-${harvestId}`],
          summary: `Hapus Panen (${existingHrv.date})`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        return {
          ...prev,
          harvests: prev.harvests.filter((h) => h.id !== harvestId),
          cashbook: prev.cashbook.filter(
            (c) => c.id !== `csh-${harvestId}` && c.linked_ref_id !== harvestId
          ),
          outbox: [outboxEntry, ...prev.outbox],
        };
      });

      if (!wasOffline && user && user.emailVerified && cloudBlockIdsRef.current.has(existingHrv.block_id)) {
        void deleteHarvestInFirestore(existingHrv.block_id, harvestId)
          .then(() => markOutboxItemsSynced(new Set([outboxId])))
          .catch((err) => {
            handleBackgroundSyncError(err);
          });
      }
    },
    [user, markOutboxItemsSynced]
  );

  const addFertilization = useCallback(
    (fertInput: Omit<FertilizationLog, 'id'>) => {
      const fertId = makeUniqueId('frt');
      const outboxId = makeUniqueId('ob');
      const snapshotBefore = stateRef.current;
      const targetBlock = snapshotBefore.blocks.find((b) => b.id === fertInput.block_id);
      const seasonNum = fertInput.season_number ?? getActiveSeasonNumber(targetBlock);

      const newFert: FertilizationLog = {
        ...fertInput,
        season_number: seasonNum,
        id: fertId,
      };
      const newCashEntries: CashbookEntry[] = [];
      if (newFert.fertilizer_cost_idr > 0) {
        newCashEntries.push({
          id: `csh-f-${fertId}`,
          block_id: newFert.block_id,
          season_number: seasonNum,
          date: newFert.date,
          type: 'expense',
          category: 'fertilizer',
          description: `Pupuk ${newFert.fertilizer_type} (${newFert.sacks_used} sak / ${newFert.total_kg} kg)`,
          amount_idr: newFert.fertilizer_cost_idr,
          linked_ref_id: fertId,
        });
      }
      if (newFert.labor_cost_idr > 0) {
        newCashEntries.push({
          id: `csh-fl-${fertId}`,
          block_id: newFert.block_id,
          season_number: seasonNum,
          date: newFert.date,
          type: 'expense',
          category: 'fertilizer_labor',
          description: `Upah Tugal Pupuk ${newFert.fertilizer_type}`,
          amount_idr: newFert.labor_cost_idr,
          linked_ref_id: fertId,
        });
      }

      const wasOffline = snapshotBefore.isOffline || isBrowserOffline();

      setState((prev) => {
        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'fertilization',
          action: 'create',
          payload_id: fertId,
          target_block_id: newFert.block_id,
          summary: `Pemupukan ${newFert.fertilizer_type} (${newFert.sacks_used} sak)`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        return {
          ...prev,
          fertilizations: [newFert, ...prev.fertilizations],
          cashbook: [...newCashEntries, ...prev.cashbook],
          outbox: [outboxEntry, ...prev.outbox],
        };
      });

      if (!wasOffline && user && user.emailVerified) {
        void (async () => {
          const knownCloud = new Set(cloudBlockIdsRef.current);
          const ready = await ensureParentBlockInCloud(
            newFert.block_id,
            snapshotBefore,
            knownCloud
          );
          if (!ready) return;
          const ownerUid = targetBlock?.ownerUid ?? user.uid;
          await saveFertilizationToFirestore(newFert, newCashEntries, ownerUid);
          markOutboxItemsSynced(new Set([outboxId]));
        })().catch((err) => {
          handleBackgroundSyncError(err);
        });
      }
    },
    [user, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const updateFertilization = useCallback(
    (fertId: string, updates: Omit<FertilizationLog, 'id' | 'block_id' | 'season_number'>) => {
      const snapshotBefore = stateRef.current;
      const existingFert = snapshotBefore.fertilizations.find((f) => f.id === fertId);
      if (!existingFert) return;
      const targetBlock = snapshotBefore.blocks.find((b) => b.id === existingFert.block_id);
      const seasonNum = existingFert.season_number ?? getActiveSeasonNumber(targetBlock);

      const updatedFert: FertilizationLog = {
        ...existingFert,
        ...updates,
        season_number: seasonNum,
      };
      const desiredCash: CashbookEntry[] = [];
      if (updatedFert.fertilizer_cost_idr > 0) {
        desiredCash.push({
          id: `csh-f-${fertId}`,
          block_id: existingFert.block_id,
          season_number: seasonNum,
          date: updatedFert.date,
          type: 'expense',
          category: 'fertilizer',
          description: `Pupuk ${updatedFert.fertilizer_type} (${updatedFert.sacks_used} sak / ${updatedFert.total_kg} kg)`,
          amount_idr: updatedFert.fertilizer_cost_idr,
          linked_ref_id: fertId,
        });
      }
      if (updatedFert.labor_cost_idr > 0) {
        desiredCash.push({
          id: `csh-fl-${fertId}`,
          block_id: existingFert.block_id,
          season_number: seasonNum,
          date: updatedFert.date,
          type: 'expense',
          category: 'fertilizer_labor',
          description: `Upah Tugal Pupuk ${updatedFert.fertilizer_type}`,
          amount_idr: updatedFert.labor_cost_idr,
          linked_ref_id: fertId,
        });
      }

      const outboxId = makeUniqueId('ob');
      const wasOffline = snapshotBefore.isOffline || isBrowserOffline();

      setState((prev) => {
        const filteredCash = prev.cashbook.filter(
          (c) => c.id !== `csh-f-${fertId}` && c.id !== `csh-fl-${fertId}` && c.linked_ref_id !== fertId
        );
        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'fertilization',
          action: 'update',
          payload_id: fertId,
          target_block_id: existingFert.block_id,
          summary: `Edit Pemupukan ${updatedFert.fertilizer_type} (${updatedFert.sacks_used} sak)`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        return {
          ...prev,
          fertilizations: prev.fertilizations.map((f) => (f.id === fertId ? updatedFert : f)),
          cashbook: [...desiredCash, ...filteredCash],
          outbox: [outboxEntry, ...prev.outbox],
        };
      });

      if (!wasOffline && user && user.emailVerified) {
        void (async () => {
          const knownCloud = new Set(cloudBlockIdsRef.current);
          const ready = await ensureParentBlockInCloud(
            existingFert.block_id,
            snapshotBefore,
            knownCloud
          );
          if (!ready) return;
          const ownerUid = targetBlock?.ownerUid ?? user.uid;
          await updateFertilizationInFirestore(updatedFert, desiredCash, ownerUid);
          markOutboxItemsSynced(new Set([outboxId]));
        })().catch((err) => {
          handleBackgroundSyncError(err);
        });
      }
    },
    [user, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const deleteFertilization = useCallback(
    (fertId: string) => {
      const snapshotBefore = stateRef.current;
      const existingFert = snapshotBefore.fertilizations.find((f) => f.id === fertId);
      if (!existingFert) return;
      const outboxId = makeUniqueId('ob');
      const wasOffline = snapshotBefore.isOffline || isBrowserOffline();

      setState((prev) => {
        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'fertilization',
          action: 'delete',
          payload_id: fertId,
          target_block_id: existingFert.block_id,
          linked_ids: [`csh-f-${fertId}`, `csh-fl-${fertId}`],
          summary: `Hapus Pemupukan ${existingFert.fertilizer_type} (${existingFert.date})`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        return {
          ...prev,
          fertilizations: prev.fertilizations.filter((f) => f.id !== fertId),
          cashbook: prev.cashbook.filter(
            (c) =>
              c.id !== `csh-f-${fertId}` &&
              c.id !== `csh-fl-${fertId}` &&
              c.linked_ref_id !== fertId
          ),
          outbox: [outboxEntry, ...prev.outbox],
        };
      });

      if (!wasOffline && user && user.emailVerified && cloudBlockIdsRef.current.has(existingFert.block_id)) {
        void deleteFertilizationInFirestore(existingFert.block_id, fertId)
          .then(() => markOutboxItemsSynced(new Set([outboxId])))
          .catch((err) => {
            handleBackgroundSyncError(err);
          });
      }
    },
    [user, markOutboxItemsSynced]
  );

  const addCashbookEntry = useCallback(
    (entryInput: Omit<CashbookEntry, 'id'>) => {
      const entryId = makeUniqueId('csh');
      const outboxId = makeUniqueId('ob');
      const snapshotBefore = stateRef.current;
      const targetBlock = snapshotBefore.blocks.find((b) => b.id === entryInput.block_id);
      const seasonNum = entryInput.season_number ?? getActiveSeasonNumber(targetBlock);

      const newEntry: CashbookEntry = {
        ...entryInput,
        season_number: seasonNum,
        id: entryId,
      };
      const wasOffline = snapshotBefore.isOffline || isBrowserOffline();

      setState((prev) => {
        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'cashbook',
          action: 'create',
          payload_id: entryId,
          target_block_id: newEntry.block_id,
          summary: `${newEntry.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}: ${newEntry.description}`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        return {
          ...prev,
          cashbook: [newEntry, ...prev.cashbook],
          outbox: [outboxEntry, ...prev.outbox],
        };
      });

      if (!wasOffline && user && user.emailVerified) {
        void (async () => {
          const knownCloud = new Set(cloudBlockIdsRef.current);
          const ready = await ensureParentBlockInCloud(
            newEntry.block_id,
            snapshotBefore,
            knownCloud
          );
          if (!ready) return;
          const ownerUid = targetBlock?.ownerUid ?? user.uid;
          await saveCashbookToFirestore(newEntry, ownerUid);
          markOutboxItemsSynced(new Set([outboxId]));
        })().catch((err) => {
          handleBackgroundSyncError(err);
        });
      }
    },
    [user, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const updateCashbookEntry = useCallback(
    (entryId: string, updates: Omit<CashbookEntry, 'id' | 'block_id' | 'season_number'>) => {
      const snapshotBefore = stateRef.current;
      const existingEntry = snapshotBefore.cashbook.find((c) => c.id === entryId);
      if (!existingEntry) return;
      const targetBlock = snapshotBefore.blocks.find((b) => b.id === existingEntry.block_id);
      const updatedEntry: CashbookEntry = {
        ...existingEntry,
        ...updates,
        season_number: existingEntry.season_number ?? getActiveSeasonNumber(targetBlock),
      };
      const outboxId = makeUniqueId('ob');
      const wasOffline = snapshotBefore.isOffline || isBrowserOffline();

      setState((prev) => {
        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'cashbook',
          action: 'update',
          payload_id: entryId,
          target_block_id: existingEntry.block_id,
          summary: `Edit Kas: ${updatedEntry.description}`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        return {
          ...prev,
          cashbook: prev.cashbook.map((c) => (c.id === entryId ? updatedEntry : c)),
          outbox: [outboxEntry, ...prev.outbox],
        };
      });

      if (!wasOffline && user && user.emailVerified) {
        void (async () => {
          const knownCloud = new Set(cloudBlockIdsRef.current);
          const ready = await ensureParentBlockInCloud(
            existingEntry.block_id,
            snapshotBefore,
            knownCloud
          );
          if (!ready) return;
          const ownerUid = targetBlock?.ownerUid ?? user.uid;
          await updateCashbookInFirestore(updatedEntry, ownerUid);
          markOutboxItemsSynced(new Set([outboxId]));
        })().catch((err) => {
          handleBackgroundSyncError(err);
        });
      }
    },
    [user, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const deleteCashbookEntry = useCallback(
    (entryId: string) => {
      const snapshotBefore = stateRef.current;
      const existingEntry = snapshotBefore.cashbook.find((c) => c.id === entryId);
      if (!existingEntry) return;
      const outboxId = makeUniqueId('ob');
      const wasOffline = snapshotBefore.isOffline || isBrowserOffline();

      setState((prev) => {
        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'cashbook',
          action: 'delete',
          payload_id: entryId,
          target_block_id: existingEntry.block_id,
          summary: `Hapus Kas: ${existingEntry.description}`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        return {
          ...prev,
          cashbook: prev.cashbook.filter((c) => c.id !== entryId),
          outbox: [outboxEntry, ...prev.outbox],
        };
      });

      if (!wasOffline && user && user.emailVerified && cloudBlockIdsRef.current.has(existingEntry.block_id)) {
        void deleteCashbookInFirestore(existingEntry.block_id, entryId)
          .then(() => markOutboxItemsSynced(new Set([outboxId])))
          .catch((err) => {
            handleBackgroundSyncError(err);
          });
      }
    },
    [user, markOutboxItemsSynced]
  );

  const addDiagnosticReport = useCallback(
    (reportInput: Omit<DiagnosticReport, 'id'>): string => {
      const reportId = makeUniqueId('diag');
      const outboxId = makeUniqueId('ob');
      const snapshotBefore = stateRef.current;
      const targetBlock = snapshotBefore.blocks.find((b) => b.id === reportInput.block_id);
      const seasonNum = reportInput.season_number ?? getActiveSeasonNumber(targetBlock);

      const newReport: DiagnosticReport = {
        ...reportInput,
        season_number: seasonNum,
        resolution_status: reportInput.resolution_status ?? 'active',
        id: reportId,
      };
      const wasOffline = snapshotBefore.isOffline || isBrowserOffline();

      setState((prev) => {
        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'diagnostic',
          action: 'create',
          payload_id: reportId,
          target_block_id: newReport.block_id,
          summary: `Field Log Dokter Jagung (${newReport.evidence_score}% - ${newReport.gate_tier})`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        return {
          ...prev,
          diagnostics: [newReport, ...prev.diagnostics],
          outbox: [outboxEntry, ...prev.outbox],
        };
      });

      if (!wasOffline && user && user.emailVerified) {
        void (async () => {
          const knownCloud = new Set(cloudBlockIdsRef.current);
          const ready = await ensureParentBlockInCloud(
            newReport.block_id,
            snapshotBefore,
            knownCloud
          );
          if (!ready) return;
          const ownerUid = targetBlock?.ownerUid ?? user.uid;
          await saveDiagnosticToFirestore(newReport, ownerUid);
          markOutboxItemsSynced(new Set([outboxId]));

          // Best-effort cloud upload of migrated diagnostic field photo (never blocks record creation)
          const localDataUrl = await getFieldPhotoAsync(newReport.id);
          if (localDataUrl) {
            const { uploadDiagnosticPhotoToCloud } = await import('../firebase/fieldPhotoCloud');
            const uploadRes = await uploadDiagnosticPhotoToCloud({
              blockId: newReport.block_id,
              diagId: newReport.id,
              dataUrl: localDataUrl,
            });
            if (uploadRes.status === 'uploaded' && uploadRes.storagePath && uploadRes.downloadUrl) {
              const withCloudPhoto: DiagnosticReport = {
                ...newReport,
                photo_storage_path: uploadRes.storagePath,
                photo_url: uploadRes.downloadUrl,
              };
              setState((prev) => ({
                ...prev,
                diagnostics: prev.diagnostics.map((d) =>
                  d.id === newReport.id ? withCloudPhoto : d
                ),
              }));
              await updateDiagnosticInFirestore(withCloudPhoto, ownerUid);
            }
          }
        })().catch((err) => {
          handleBackgroundSyncError(err);
        });
      }

      return reportId;
    },
    [user, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const updateDiagnosticReport = useCallback(
    (diagId: string, updates: Partial<Omit<DiagnosticReport, 'id' | 'block_id'>>) => {
      const snapshotBefore = stateRef.current;
      const existingDiag = snapshotBefore.diagnostics.find((d) => d.id === diagId);
      if (!existingDiag) return;
      const targetBlock = snapshotBefore.blocks.find((b) => b.id === existingDiag.block_id);

      const updatedDiag: DiagnosticReport = {
        ...existingDiag,
        ...updates,
        season_number: existingDiag.season_number ?? getActiveSeasonNumber(targetBlock),
      };
      const outboxId = makeUniqueId('ob');
      const wasOffline = snapshotBefore.isOffline || isBrowserOffline();

      setState((prev) => {
        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'diagnostic',
          action: 'update',
          payload_id: diagId,
          target_block_id: existingDiag.block_id,
          summary: `Pembaruan Field Log (${updatedDiag.condition_title || updatedDiag.symptom})`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        return {
          ...prev,
          diagnostics: prev.diagnostics.map((d) => (d.id === diagId ? updatedDiag : d)),
          outbox: [outboxEntry, ...prev.outbox],
        };
      });

      if (!wasOffline && user && user.emailVerified) {
        void (async () => {
          const knownCloud = new Set(cloudBlockIdsRef.current);
          const ready = await ensureParentBlockInCloud(
            existingDiag.block_id,
            snapshotBefore,
            knownCloud
          );
          if (!ready) return;
          const ownerUid = targetBlock?.ownerUid ?? user.uid;
          await updateDiagnosticInFirestore(updatedDiag, ownerUid);
          markOutboxItemsSynced(new Set([outboxId]));
        })().catch((err) => {
          handleBackgroundSyncError(err);
        });
      }
    },
    [user, ensureParentBlockInCloud, markOutboxItemsSynced]
  );

  const deleteDiagnosticReport = useCallback(
    (diagId: string) => {
      const snapshotBefore = stateRef.current;
      const existingDiag = snapshotBefore.diagnostics.find((d) => d.id === diagId);
      if (!existingDiag) return;
      deleteFieldPhoto(diagId);
      if (existingDiag.photo_storage_path) {
        const pathToDelete = existingDiag.photo_storage_path;
        void import('../firebase/fieldPhotoCloud')
          .then(({ deleteDiagnosticPhotoFromCloud }) =>
            deleteDiagnosticPhotoFromCloud(pathToDelete)
          )
          .catch(() => undefined);
      }

      const outboxId = makeUniqueId('ob');
      const wasOffline = snapshotBefore.isOffline || isBrowserOffline();

      setState((prev) => {
        const outboxEntry: OutboxItem = {
          id: outboxId,
          entity_type: 'diagnostic',
          action: 'delete',
          payload_id: diagId,
          target_block_id: existingDiag.block_id,
          summary: `Hapus Field Log (${existingDiag.date})`,
          created_at: new Date().toISOString(),
          status: 'pending',
        };
        return {
          ...prev,
          diagnostics: prev.diagnostics.filter((d) => d.id !== diagId),
          outbox: [outboxEntry, ...prev.outbox],
        };
      });

      if (!wasOffline && user && user.emailVerified && cloudBlockIdsRef.current.has(existingDiag.block_id)) {
        void deleteDiagnosticInFirestore(existingDiag.block_id, diagId)
          .then(() => markOutboxItemsSynced(new Set([outboxId])))
          .catch((err) => {
            handleBackgroundSyncError(err);
          });
      }
    },
    [user, markOutboxItemsSynced]
  );

  const clearCloudSyncError = useCallback(() => {
    setCloudSyncError(null);
  }, []);

  const clearStorageWarning = useCallback(() => {
    setStorageWarning(null);
  }, []);

  const pendingOutboxCount = state.outbox.filter((o) => o.status === 'pending').length;

  return {
    state,
    pendingOutboxCount,
    locationConfigured,
    cloudBlockIds,
    cloudSyncing,
    initialCloudLoaded,
    cloudSyncError,
    cloudDataTruncated,
    storageWarning,
    clearCloudSyncError,
    clearStorageWarning,
    completeLocationOnboarding,
    resetLocationOnboarding,
    refreshFromCloud,
    setRole,
    setFarmerMode,
    setActiveTab,
    setSelectedBlockId,
    setWeatherCondition,
    refreshWeatherNow,
    syncBlockLocationAndWeather,
    toggleOfflineMode,
    syncOutboxNow,
    backupBlockToCloud,
    addBlock,
    updateBlockProfile,
    updateBlockLabCorrection,
    startNewPlantingSeason,
    archiveBlock,
    restoreBlock,
    deleteBlock,
    addHarvest,
    updateHarvest,
    deleteHarvest,
    addFertilization,
    updateFertilization,
    deleteFertilization,
    addCashbookEntry,
    updateCashbookEntry,
    deleteCashbookEntry,
    addDiagnosticReport,
    updateDiagnosticReport,
    deleteDiagnosticReport,
  };
}
