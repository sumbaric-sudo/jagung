import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Crosshair,
  Loader2,
  Map as MapIcon,
  MapPin,
  Minus,
  Plus,
  Satellite,
  Search,
  X,
} from 'lucide-react';
import {
  classifyGeolocationFailure,
  extractLatLngFromPaste,
  parseCoordinatePair,
  roundCoord,
} from '../utils/locationCoordHelper';
import {
  buildPlaceSearchUrl,
  getOverlayTileUrl,
  getTileUrl,
  getVisibleTiles,
  INDONESIA_MAIZE_PRESETS,
  latLngToViewportOffset,
  latLngToWorldPixel,
  MAX_MAP_ZOOM,
  MIN_MAP_ZOOM,
  parsePlaceSearchResults,
  TILE_SIZE,
  viewportPointToLatLng,
  worldPixelToLatLng,
  type PlaceSearchResult,
} from '../utils/mapTileMath';

export interface GardenCoordinates {
  lat: number;
  lng: number;
}

export type LocationPickSource = 'gps' | 'map' | 'manual';
export type LocationOptionMode = 'none' | 'map' | 'manual';

interface GardenLocationPickerProps {
  coords: GardenCoordinates | null;
  onChangeCoords: (coords: GardenCoordinates | null) => void;
  onCoordsCommitted?: (coords: GardenCoordinates, source: LocationPickSource) => void;
  title?: string;
  helperText?: string;
  defaultOpenOption?: LocationOptionMode;
  syncingWeather?: boolean;
  weatherSyncNotice?: string;
}

const DEFAULT_MAIZE_BELT_CENTER: GardenCoordinates = { lat: -7.54, lng: 111.65 };

/**
 * Free, zero-API-key interactive Web Mercator map powered by:
 * - Esri World Imagery + transparent place-name/boundary labels overlay (Satelit)
 * - Esri World Street Map tiles (Peta Jalan)
 * - Photon geocoding search for Indonesian villages/districts/cities
 */
const InteractiveFreeMap: React.FC<{
  coords: GardenCoordinates | null;
  panTrigger: number;
  mapTypeId: 'roadmap' | 'hybrid';
  onPickCoords: (coords: GardenCoordinates) => void;
}> = ({ coords, panTrigger, mapTypeId, onPickCoords }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 520, height: 272 });
  const [viewCenter, setViewCenter] = useState<GardenCoordinates>(
    coords ?? DEFAULT_MAIZE_BELT_CENTER
  );
  const [zoom, setZoom] = useState<number>(coords ? 14 : 6);
  const [failedTiles, setFailedTiles] = useState<Record<string, true>>({});
  const [failedOverlayTiles, setFailedOverlayTiles] = useState<Record<string, true>>({});
  const [loadedTiles, setLoadedTiles] = useState<Record<string, true>>({});

  // Village / district search (Photon, zero key, explicit submit only)
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [searchResults, setSearchResults] = useState<PlaceSearchResult[]>([]);

  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startCenter: GardenCoordinates;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ width: rect.width, height: rect.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const coordLat = coords?.lat ?? null;
  const coordLng = coords?.lng ?? null;

  useEffect(() => {
    if (coordLat === null || coordLng === null) return;
    setViewCenter({ lat: coordLat, lng: coordLng });
    setZoom((z) => (z < 12 ? 14 : z));
  }, [coordLat, coordLng, panTrigger]);

  const tiles = useMemo(
    () => getVisibleTiles(viewCenter, zoom, size.width, size.height),
    [viewCenter, zoom, size.width, size.height]
  );

  const pinOffset = useMemo(() => {
    if (!coords) return null;
    return latLngToViewportOffset(coords, viewCenter, zoom, size.width, size.height);
  }, [coords, viewCenter, zoom, size.width, size.height]);

  const handleSearchPlace = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchError('Ketik minimal 2 huruf nama desa, kecamatan, atau kabupaten.');
      setSearchResults([]);
      return;
    }
    setSearching(true);
    setSearchError('');
    const controller = new AbortController();
    const timer = globalThis.setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(buildPlaceSearchUrl(q), {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data: unknown = await res.json();
      const parsed = parsePlaceSearchResults(data);
      setSearchResults(parsed);
      if (parsed.length === 0) {
        setSearchError('Lokasi tidak ditemukan. Coba nama kecamatan/kabupaten terdekat.');
      }
    } catch {
      setSearchResults([]);
      setSearchError(
        'Pencarian nama wilayah belum terjangkau saat ini. Silakan geser peta, pilih sentra jagung, atau ketik koordinat.'
      );
    } finally {
      globalThis.clearTimeout(timer);
      setSearching(false);
    }
  };

  const handleSelectSearchResult = (item: PlaceSearchResult) => {
    setViewCenter({ lat: item.lat, lng: item.lng });
    setZoom(14);
    setSearchResults([]);
    setSearchError('');
    onPickCoords({ lat: item.lat, lng: item.lng });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Some touch/embedded browsers reject pointer capture on synthetic pointers
    }
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startCenter: viewCenter,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      drag.moved = true;
    }
    if (!drag.moved) return;
    const { px, py } = latLngToWorldPixel(drag.startCenter.lat, drag.startCenter.lng, zoom);
    setViewCenter(worldPixelToLatLng(px - dx, py - dy, zoom));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors on detached pointers
    }
    dragStateRef.current = null;
    if (!drag.moved && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const picked = viewportPointToLatLng(
        e.clientX - rect.left,
        e.clientY - rect.top,
        viewCenter,
        zoom,
        size.width,
        size.height
      );
      onPickCoords(picked);
    }
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onNativeWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && Math.abs(e.deltaY) < 4) return;
      e.preventDefault();
      setZoom((z) => {
        if (e.deltaY < 0) return Math.min(MAX_MAP_ZOOM, z + 1);
        return Math.max(MIN_MAP_ZOOM, z - 1);
      });
    };
    el.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onNativeWheel);
    };
  }, []);

  const handleDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const nextCenter = viewportPointToLatLng(
      e.clientX - rect.left,
      e.clientY - rect.top,
      viewCenter,
      zoom,
      size.width,
      size.height
    );
    setViewCenter(nextCenter);
    setZoom((z) => Math.min(MAX_MAP_ZOOM, z + 1));
  };

  const allTilesFailed =
    tiles.length > 0 &&
    tiles.every((t) => Boolean(failedTiles[`${mapTypeId}-${t.z}-${t.x}-${t.y}`])) &&
    !tiles.some((t) => Boolean(loadedTiles[`${mapTypeId}-${t.z}-${t.x}-${t.y}`]));

  return (
    <div className="space-y-2.5">
      {/* Free Place Search (Photon Geocoder) */}
      <form onSubmit={handleSearchPlace} className="space-y-1.5">
        <div className="flex gap-1.5">
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-3.5 h-3.5 text-[#57534E] dark:text-[#A4B2A6] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (searchError) setSearchError('');
              }}
              placeholder="Cari desa, kecamatan, atau kabupaten (cth: Nganjuk)"
              aria-label="Cari nama desa, kecamatan, atau kabupaten"
              className="w-full min-h-[40px] pl-8 pr-8 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-xs font-medium text-[#141815] dark:text-[#F1F5F1] placeholder:text-[#78716C] dark:placeholder:text-[#7E8F80]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSearchResults([]);
                  setSearchError('');
                }}
                aria-label="Hapus pencarian lokasi"
                className="w-7 h-7 flex items-center justify-center rounded-lg text-[#57534E] dark:text-[#A4B2A6] hover:bg-[#F4F3EE] dark:hover:bg-[#243027] absolute right-1 top-1/2 -translate-y-1/2"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={searching}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] dark:bg-[#237A30] dark:hover:bg-[#2C933B] text-white text-xs font-bold shrink-0 flex items-center gap-1.5 disabled:opacity-60 transition-colors"
          >
            {searching ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Search className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>Cari</span>
          </button>
        </div>

        {searchError && (
          <div className="text-[11px] font-medium text-[#9B2226] dark:text-[#FCA5A5]">
            {searchError}
          </div>
        )}

        {searchResults.length > 0 && (
          <ul
            role="listbox"
            aria-label="Hasil pencarian wilayah"
            className="rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] divide-y divide-[#E5E2D9] dark:divide-[#27332A] overflow-hidden shadow-sm"
          >
            {searchResults.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => handleSelectSearchResult(item)}
                  className="w-full px-3 py-2 text-left text-xs text-[#141815] dark:text-[#F1F5F1] hover:bg-[#EEF4EA] dark:hover:bg-[#243027] flex items-start gap-2 transition-colors"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#1C5D24] dark:text-[#6EE07E] shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="line-clamp-2 leading-snug">{item.label}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </form>

      <div
        ref={containerRef}
        role="application"
        aria-label="Peta interaktif satelit dan jalan untuk memilih koordinat lahan"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          dragStateRef.current = null;
        }}
        onDoubleClick={handleDoubleClick}
        className="relative h-64 sm:h-72 w-full rounded-xl overflow-hidden border border-[#D6D2C5] dark:border-[#344438] bg-[#DCE5D5] dark:bg-[#19221A] select-none touch-none cursor-crosshair"
      >
        {/* Base Slippy Tile Layer */}
        <div className="absolute inset-0 pointer-events-none">
          {tiles.map((t) => {
            const tileKey = `${mapTypeId}-${t.z}-${t.x}-${t.y}`;
            if (failedTiles[tileKey]) return null;
            return (
              <img
                key={tileKey}
                src={getTileUrl(t.x, t.y, t.z, mapTypeId)}
                alt=""
                loading="lazy"
                draggable={false}
                onLoad={() => {
                  setLoadedTiles((prev) => (prev[tileKey] ? prev : { ...prev, [tileKey]: true }));
                }}
                onError={() => {
                  setFailedTiles((prev) => (prev[tileKey] ? prev : { ...prev, [tileKey]: true }));
                }}
                style={{
                  position: 'absolute',
                  left: `${t.offsetX}px`,
                  top: `${t.offsetY}px`,
                  width: `${TILE_SIZE}px`,
                  height: `${TILE_SIZE}px`,
                }}
                className="max-w-none"
              />
            );
          })}
        </div>

        {/* Free Place-Name & Boundary Overlay on Satellite Layer */}
        {mapTypeId === 'hybrid' && (
          <div className="absolute inset-0 pointer-events-none">
            {tiles.map((t) => {
              const overlayUrl = getOverlayTileUrl(t.x, t.y, t.z, mapTypeId);
              if (!overlayUrl) return null;
              const overlayKey = `ov-${t.z}-${t.x}-${t.y}`;
              if (failedOverlayTiles[overlayKey]) return null;
              return (
                <img
                  key={overlayKey}
                  src={overlayUrl}
                  alt=""
                  loading="lazy"
                  draggable={false}
                  onError={() => {
                    setFailedOverlayTiles((prev) =>
                      prev[overlayKey] ? prev : { ...prev, [overlayKey]: true }
                    );
                  }}
                  style={{
                    position: 'absolute',
                    left: `${t.offsetX}px`,
                    top: `${t.offsetY}px`,
                    width: `${TILE_SIZE}px`,
                    height: `${TILE_SIZE}px`,
                  }}
                  className="max-w-none"
                />
              );
            })}
          </div>
        )}

        {allTilesFailed && (
          <div className="absolute inset-x-3 top-3 z-20 pointer-events-none rounded-lg bg-[#FEF3C7]/95 dark:bg-[#2B200B]/95 border border-[#B45309]/40 dark:border-[#785315] px-2.5 py-1.5 text-[11px] font-semibold text-[#78350F] dark:text-[#FCD34D]">
            Peta dasar sedang offline atau tidak terjangkau. Gunakan tombol GPS, sentra jagung, atau koordinat manual.
          </div>
        )}

        {/* Subtle Grid Overlay when tiles are still loading or offline */}
        <div
          className="absolute inset-0 pointer-events-none opacity-20"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(28,93,36,0.25) 1px, transparent 1px), linear-gradient(to bottom, rgba(28,93,36,0.25) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />

        {/* Selected Coordinate Pin */}
        {pinOffset && (
          <div
            className="absolute pointer-events-none -translate-x-1/2 -translate-y-full z-10"
            style={{ left: `${pinOffset.left}px`, top: `${pinOffset.top}px` }}
          >
            <div className="flex flex-col items-center">
              <div className="w-7 h-7 rounded-full bg-[#1C5D24] border-2 border-white shadow-md flex items-center justify-center text-white">
                <MapPin className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="w-1.5 h-1.5 rounded-full bg-[#141815]/60 mt-0.5" />
            </div>
          </div>
        )}

        {/* Zoom Controls */}
        <div className="absolute right-2.5 top-2.5 z-20 flex flex-col gap-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(MAX_MAP_ZOOM, z + 1))}
            aria-label="Perbesar peta"
            className="w-9 h-9 rounded-lg bg-white/95 dark:bg-[#161D17]/95 border border-[#D6D2C5] dark:border-[#344438] text-[#141815] dark:text-[#F1F5F1] shadow flex items-center justify-center hover:bg-[#EEF4EA] dark:hover:bg-[#243027]"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(MIN_MAP_ZOOM, z - 1))}
            aria-label="Perkecil peta"
            className="w-9 h-9 rounded-lg bg-white/95 dark:bg-[#161D17]/95 border border-[#D6D2C5] dark:border-[#344438] text-[#141815] dark:text-[#F1F5F1] shadow flex items-center justify-center hover:bg-[#EEF4EA] dark:hover:bg-[#243027]"
          >
            <Minus className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Center Info Pill & Tile Attribution */}
        <div className="absolute left-2.5 bottom-2.5 z-20 px-2.5 py-1 rounded-lg bg-white/90 dark:bg-[#131914]/90 border border-[#D6D2C5] dark:border-[#344438] text-[11px] font-semibold text-[#141815] dark:text-[#F1F5F1] pointer-events-none">
          Geser · Ketuk lahan · Zoom {zoom}x
        </div>
        <div className="absolute right-2.5 bottom-2.5 z-20 px-2 py-0.5 rounded bg-white/85 dark:bg-[#131914]/85 text-[10px] font-medium text-[#57534E] dark:text-[#A4B2A6] pointer-events-none">
          {mapTypeId === 'hybrid' ? '© Esri Satelit' : '© Esri Peta Jalan'}
        </div>
      </div>

      {/* Quick Region Jump Presets for fast maize-belt navigation */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-bold text-[#57534E] dark:text-[#A4B2A6] mr-1">
          Lompat Sentra Jagung:
        </span>
        {INDONESIA_MAIZE_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => {
              setViewCenter({ lat: preset.lat, lng: preset.lng });
              setZoom(13);
              onPickCoords({ lat: preset.lat, lng: preset.lng });
            }}
            className="px-2 py-1 rounded-lg border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] hover:bg-[#EEF4EA] dark:hover:bg-[#243027] text-[11px] font-semibold text-[#141815] dark:text-[#F1F5F1] transition-colors"
          >
            {preset.label}
          </button>
        ))}
      </div>
    </div>
  );
};

export const GardenLocationPicker: React.FC<GardenLocationPickerProps> = ({
  coords,
  onChangeCoords,
  onCoordsCommitted,
  title,
  helperText,
  defaultOpenOption = 'none',
  syncingWeather = false,
  weatherSyncNotice,
}) => {
  const uid = useId();
  const [activeOption, setActiveOption] = useState<LocationOptionMode>(defaultOpenOption);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');
  const [gpsFallbackNotice, setGpsFallbackNotice] = useState('');
  const [manualError, setManualError] = useState('');
  const [latInput, setLatInput] = useState(coords ? String(coords.lat) : '');
  const [lngInput, setLngInput] = useState(coords ? String(coords.lng) : '');
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'hybrid'>('hybrid');
  const [panTrigger, setPanTrigger] = useState(0);

  // Sync text inputs when coords change externally (GPS, map click, initial state)
  const coordLat = coords?.lat ?? null;
  const coordLng = coords?.lng ?? null;

  useEffect(() => {
    if (coordLat === null || coordLng === null) return;
    const parsedLat = Number(latInput.replace(',', '.'));
    const parsedLng = Number(lngInput.replace(',', '.'));
    if (
      !Number.isFinite(parsedLat) ||
      Math.abs(parsedLat - coordLat) > 0.00001 ||
      !Number.isFinite(parsedLng) ||
      Math.abs(parsedLng - coordLng) > 0.00001
    ) {
      setLatInput(String(coordLat));
      setLngInput(String(coordLng));
    }
  }, [coordLat, coordLng]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleGetGps = () => {
    setManualError('');
    setGpsFallbackNotice('');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsFallbackNotice(
        'Browser ini tidak mendukung deteksi GPS otomatis. Silakan cari nama desa, ketuk lokasi lahan di peta satelit di bawah, atau masukkan koordinat lahan.'
      );
      setActiveOption('map');
      return;
    }

    setGpsLoading(true);
    setStatusNotice('Mendeteksi posisi GPS perangkat...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextCoords = {
          lat: roundCoord(pos.coords.latitude),
          lng: roundCoord(pos.coords.longitude),
        };
        onChangeCoords(nextCoords);
        onCoordsCommitted?.(nextCoords, 'gps');
        setLatInput(String(nextCoords.lat));
        setLngInput(String(nextCoords.lng));
        setPanTrigger((n) => n + 1);
        setGpsFallbackNotice('');
        setStatusNotice(
          `Koordinat GPS aktif: ${nextCoords.lat.toFixed(5)}, ${nextCoords.lng.toFixed(5)}`
        );
        setGpsLoading(false);
      },
      (err) => {
        setGpsLoading(false);
        setStatusNotice('');
        setGpsFallbackNotice(classifyGeolocationFailure(err?.code, err?.message));
        setActiveOption((prev) => (prev === 'none' ? 'map' : prev));
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  };

  const handlePickFromMap = useCallback(
    (picked: GardenCoordinates) => {
      setManualError('');
      setGpsFallbackNotice('');
      onChangeCoords(picked);
      onCoordsCommitted?.(picked, 'map');
      setLatInput(String(picked.lat));
      setLngInput(String(picked.lng));
      setStatusNotice(
        `Titik peta dipilih: ${picked.lat.toFixed(5)}, ${picked.lng.toFixed(5)}`
      );
    },
    [onChangeCoords, onCoordsCommitted]
  );

  const handleCoordTextChange = (nextLat: string, nextLng: string) => {
    setLatInput(nextLat);
    setLngInput(nextLng);
    setGpsFallbackNotice('');
    const parsed = parseCoordinatePair(nextLat, nextLng);
    setManualError(parsed.error);
    if (parsed.valid && parsed.coords) {
      onChangeCoords(parsed.coords);
      onCoordsCommitted?.(parsed.coords, 'manual');
      setPanTrigger((n) => n + 1);
      setStatusNotice(
        `Lokasi disesuaikan ke koordinat: ${parsed.coords.lat.toFixed(5)}, ${parsed.coords.lng.toFixed(5)}`
      );
    } else if (!nextLat.trim() && !nextLng.trim()) {
      onChangeCoords(null);
      setStatusNotice('');
    }
  };

  const handlePasteQuickCoord = (raw: string) => {
    const extracted = extractLatLngFromPaste(raw);
    if (extracted) {
      handleCoordTextChange(extracted.latStr, extracted.lngStr);
      return;
    }
    handleCoordTextChange(raw, lngInput);
  };

  const showMapSurface = activeOption === 'map' || activeOption === 'manual';

  return (
    <div className="p-3.5 sm:p-4 rounded-xl bg-[#F4F3EE] dark:bg-[#131914] border border-[#E5E2D9] dark:border-[#27332A] space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-extrabold uppercase tracking-wide text-[#1C5D24] dark:text-[#6EE07E]">
            {title || 'Lokasi & Koordinat Lahan Jagung'}
          </div>
          <p className="text-xs text-[#57534E] dark:text-[#A4B2A6] mt-0.5 break-words leading-relaxed">
            {helperText ||
              'Pilih titik lokasi lahan lewat GPS sekarang, cari nama desa atau ketuk langsung di peta satelit gratis, atau masukkan koordinat lahan.'}
          </p>
        </div>
        {coords && (
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EEF4EA] dark:bg-[#142618] border border-[#2E7D32]/30 dark:border-[#2C5B35] text-xs font-bold text-[#1C5D24] dark:text-[#6EE07E] font-mono tabular-nums self-start sm:self-center max-w-full min-w-0 break-all">
            {syncingWeather ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>
              {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
            </span>
          </div>
        )}
      </div>

      {/* 3 Location Options: GPS Now · Free Satellite/OSM Map · Manual Coordinates */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <button
          type="button"
          onClick={handleGetGps}
          disabled={gpsLoading}
          className="min-h-[44px] px-3 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] hover:bg-[#EEF4EA] dark:hover:bg-[#243027] text-xs font-bold text-[#1C5D24] dark:text-[#6EE07E] flex items-center justify-center gap-1.5 text-center disabled:opacity-60 transition-colors"
        >
          {gpsLoading ? (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
          ) : (
            <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>{gpsLoading ? 'Mencari GPS...' : 'Deteksi Lokasi Sekarang'}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveOption((prev) => (prev === 'map' ? 'none' : 'map'))}
          aria-pressed={activeOption === 'map'}
          className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 text-center transition-colors ${
            activeOption === 'map'
              ? 'bg-[#1C5D24] dark:bg-[#237A30] border-[#1C5D24] dark:border-[#237A30] text-white'
              : 'bg-white dark:bg-[#1C251E] border-[#1C5D24]/40 dark:border-[#2C5B35] text-[#1C5D24] dark:text-[#6EE07E] hover:bg-[#EEF4EA] dark:hover:bg-[#243027]'
          }`}
        >
          <MapIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Pilih di Peta Satelit</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveOption((prev) => (prev === 'manual' ? 'none' : 'manual'))}
          aria-pressed={activeOption === 'manual'}
          className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 text-center transition-colors ${
            activeOption === 'manual'
              ? 'bg-[#1C5D24] dark:bg-[#237A30] border-[#1C5D24] dark:border-[#237A30] text-white'
              : 'bg-white dark:bg-[#1C251E] border-[#1C5D24]/40 dark:border-[#2C5B35] text-[#1C5D24] dark:text-[#6EE07E] hover:bg-[#EEF4EA] dark:hover:bg-[#243027]'
          }`}
        >
          <Crosshair className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Masukkan Koordinat Lahan</span>
        </button>
      </div>

      {/* Gentle GPS fallback guidance */}
      {gpsFallbackNotice && (
        <div
          role="status"
          className="p-3 rounded-xl bg-[#FEF3C7] dark:bg-[#2B200B] border border-[#B45309]/40 dark:border-[#785315] text-xs font-medium text-[#78350F] dark:text-[#FCD34D] flex items-start gap-2 leading-relaxed"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309] dark:text-[#FBBF24]" aria-hidden="true" />
          <span>{gpsFallbackNotice}</span>
        </div>
      )}

      {/* Option 3: Direct Coordinate Input (supports paste from Google Maps links) */}
      {activeOption === 'manual' && (
        <div className="p-3.5 rounded-xl bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#141815] dark:text-[#F1F5F1]">
              Masukkan Koordinat Lahan (Desimal / Tempel Link Peta)
            </span>
            <span className="text-[11px] text-[#57534E] dark:text-[#A4B2A6]">
              Peta &amp; cuaca otomatis menyesuaikan titik koordinat
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor={`${uid}-lat`} className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                Latitude (Lintang)
              </label>
              <input
                id={`${uid}-lat`}
                type="text"
                inputMode="decimal"
                value={latInput}
                onChange={(e) => handlePasteQuickCoord(e.target.value)}
                placeholder="Contoh: -7.54120 atau tempel lat, lng"
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-mono font-semibold text-[#141815] dark:text-[#F1F5F1] tabular-nums"
              />
            </div>
            <div>
              <label htmlFor={`${uid}-lng`} className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                Longitude (Bujur)
              </label>
              <input
                id={`${uid}-lng`}
                type="text"
                inputMode="decimal"
                value={lngInput}
                onChange={(e) => handleCoordTextChange(latInput, e.target.value)}
                placeholder="Contoh: 111.65320"
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-mono font-semibold text-[#141815] dark:text-[#F1F5F1] tabular-nums"
              />
            </div>
          </div>

          {manualError && (
            <div role="alert" className="text-xs font-semibold text-[#9B2226] dark:text-[#FCA5A5]">
              {manualError}
            </div>
          )}
        </div>
      )}

      {/* Free Interactive Satellite + Street Map Picker */}
      {showMapSurface && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="text-[#57534E] dark:text-[#A4B2A6] font-medium flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#1C5D24] dark:text-[#6EE07E] shrink-0" aria-hidden="true" />
              <span>
                Cari nama wilayah, ketuk area lahan di peta, atau pilih sentra jagung.
              </span>
            </div>

            <div className="inline-flex bg-white dark:bg-[#1C251E] border border-[#D6D2C5] dark:border-[#344438] rounded-lg p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setMapTypeId('hybrid')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 ${
                  mapTypeId === 'hybrid'
                    ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white'
                    : 'text-[#57534E] dark:text-[#A4B2A6] hover:bg-[#F4F3EE] dark:hover:bg-[#243027]'
                }`}
              >
                <Satellite className="w-3 h-3" aria-hidden="true" />
                <span>Satelit</span>
              </button>
              <button
                type="button"
                onClick={() => setMapTypeId('roadmap')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold ${
                  mapTypeId === 'roadmap'
                    ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white'
                    : 'text-[#57534E] dark:text-[#A4B2A6] hover:bg-[#F4F3EE] dark:hover:bg-[#243027]'
                }`}
              >
                Peta Jalan
              </button>
            </div>
          </div>

          <InteractiveFreeMap
            coords={coords}
            panTrigger={panTrigger}
            mapTypeId={mapTypeId}
            onPickCoords={handlePickFromMap}
          />
        </div>
      )}

      {(syncingWeather || weatherSyncNotice || statusNotice) && (
        <div className="text-xs font-medium text-[#57534E] dark:text-[#A4B2A6] break-words flex items-center gap-1.5">
          {syncingWeather && (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1C5D24] dark:text-[#6EE07E] shrink-0" aria-hidden="true" />
          )}
          <span>
            {syncingWeather
              ? 'Menyinkronkan data cuaca & Weather Gatekeeper untuk titik lahan ini...'
              : weatherSyncNotice || statusNotice}
          </span>
        </div>
      )}
    </div>
  );
};
