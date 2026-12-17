import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  APILoadingStatus,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useApiLoadingStatus,
  useMap,
  type MapMouseEvent,
} from '@vis.gl/react-google-maps';
import { useGoogleMapsConfig } from './GoogleMapsProvider';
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
} from 'lucide-react';
import {
  classifyGeolocationFailure,
  extractLatLngFromPaste,
  parseCoordinatePair,
  roundCoord,
} from '../utils/locationCoordHelper';
import {
  getTileUrl,
  getVisibleTiles,
  INDONESIA_MAIZE_PRESETS,
  latLngToViewportOffset,
  latLngToWorldPixel,
  MAX_MAP_ZOOM,
  MIN_MAP_ZOOM,
  TILE_SIZE,
  viewportPointToLatLng,
  worldPixelToLatLng,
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
 * Interactive Web Mercator slippy-tile fallback map so users can always pan, zoom,
 * tap any location, and sync Weather Gatekeeper even when Google Maps JS API key
 * is restricted or offline in preview environments.
 */
const InteractiveFallbackMap: React.FC<{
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

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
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

  return (
    <div className="space-y-2">
      <div
        ref={containerRef}
        role="application"
        aria-label="Peta interaktif pemilihan koordinat lahan"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          dragStateRef.current = null;
        }}
        className="relative h-64 sm:h-72 w-full rounded-xl overflow-hidden border border-[#D6D2C5] dark:border-[#344438] bg-[#DCE5D5] dark:bg-[#19221A] select-none touch-none cursor-crosshair"
      >
        {/* Slippy Tile Layer */}
        <div className="absolute inset-0 pointer-events-none">
          {tiles.map((t) => (
            <img
              key={`${mapTypeId}-${t.z}-${t.x}-${t.y}`}
              src={getTileUrl(t.x, t.y, t.z, mapTypeId)}
              alt=""
              loading="lazy"
              draggable={false}
              style={{
                position: 'absolute',
                left: `${t.offsetX}px`,
                top: `${t.offsetY}px`,
                width: `${TILE_SIZE}px`,
                height: `${TILE_SIZE}px`,
              }}
              className="max-w-none"
            />
          ))}
        </div>

        {/* Subtle Grid Overlay when tiles are still loading or offline */}
        <div
          className="absolute inset-0 pointer-events-none opacity-25"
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

        {/* Center Info Pill */}
        <div className="absolute left-2.5 bottom-2.5 z-20 px-2.5 py-1 rounded-lg bg-white/90 dark:bg-[#131914]/90 border border-[#D6D2C5] dark:border-[#344438] text-[11px] font-semibold text-[#141815] dark:text-[#F1F5F1] pointer-events-none">
          Geser peta · Ketuk titik lahan · Zoom {zoom}x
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

interface MapCameraSyncProps {
  targetLat: number | null;
  targetLng: number | null;
  panTrigger: number;
}

const MapCameraSync: React.FC<MapCameraSyncProps> = ({ targetLat, targetLng, panTrigger }) => {
  const map = useMap();

  useEffect(() => {
    if (!map || targetLat === null || targetLng === null) return;
    map.panTo({ lat: targetLat, lng: targetLng });
    const currentZoom = map.getZoom();
    if (typeof currentZoom === 'number' && currentZoom < 14) {
      map.setZoom(15);
    }
  }, [map, targetLat, targetLng, panTrigger]);

  return null;
};

interface InteractiveGardenMapProps {
  coords: GardenCoordinates | null;
  panTrigger: number;
  mapTypeId: 'roadmap' | 'hybrid';
  onPickCoords: (coords: GardenCoordinates) => void;
}

const InteractiveGardenMap: React.FC<InteractiveGardenMapProps> = ({
  coords,
  panTrigger,
  mapTypeId,
  onPickCoords,
}) => {
  const status = useApiLoadingStatus();

  const handleMapClick = useCallback(
    (ev: MapMouseEvent) => {
      const latLng = ev.detail?.latLng;
      if (!latLng) return;
      onPickCoords({
        lat: roundCoord(latLng.lat),
        lng: roundCoord(latLng.lng),
      });
    },
    [onPickCoords]
  );

  const handleMarkerDragEnd = useCallback(
    (ev: { latLng?: { lat: () => number; lng: () => number } | null }) => {
      if (!ev.latLng) return;
      onPickCoords({
        lat: roundCoord(ev.latLng.lat()),
        lng: roundCoord(ev.latLng.lng()),
      });
    },
    [onPickCoords]
  );

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <InteractiveFallbackMap
        coords={coords}
        panTrigger={panTrigger}
        mapTypeId={mapTypeId}
        onPickCoords={onPickCoords}
      />
    );
  }

  return (
    <div className="relative h-64 sm:h-72 w-full rounded-xl overflow-hidden border border-[#D6D2C5] dark:border-[#344438] bg-[#F4F3EE] dark:bg-[#131914]">
      {status === APILoadingStatus.LOADING && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#F4F3EE]/90 dark:bg-[#131914]/90 text-xs font-semibold text-[#57534E] dark:text-[#A4B2A6] gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-[#1C5D24] dark:text-[#6EE07E]" aria-hidden="true" />
          <span>Memuat Google Maps...</span>
        </div>
      )}
      <GoogleMap
        defaultCenter={coords ?? DEFAULT_MAIZE_BELT_CENTER}
        defaultZoom={coords ? 15 : 5}
        mapId="DEMO_MAP_ID"
        mapTypeId={mapTypeId}
        gestureHandling="greedy"
        disableDefaultUI={false}
        streetViewControl={false}
        mapTypeControl={false}
        onClick={handleMapClick}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        <MapCameraSync
          targetLat={coords?.lat ?? null}
          targetLng={coords?.lng ?? null}
          panTrigger={panTrigger}
        />
        {coords && (
          <AdvancedMarker
            position={coords}
            draggable
            onDragEnd={handleMarkerDragEnd}
            title="Lokasi Lahan Jagung (geser untuk menyesuaikan)"
          >
            <Pin background="#1C5D24" borderColor="#FFFFFF" glyphColor="#FFFFFF" />
          </AdvancedMarker>
        )}
      </GoogleMap>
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
  const { hasGoogleMapsKey } = useGoogleMapsConfig();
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
        'Browser ini tidak mendukung deteksi GPS otomatis. Silakan ketuk lokasi lahan di peta di bawah atau masukkan koordinat lahan.'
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
              'Pilih titik lokasi lahan lewat GPS sekarang, ketuk langsung di peta interaktif, atau masukkan koordinat lahan.'}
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

      {/* 3 Location Options: GPS Now · Interactive Map · Manual Coordinates */}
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
          <span>Pilih di Peta (Google Maps)</span>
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

      {/* Option 3: Direct Coordinate Input (supports paste from Google Maps) */}
      {activeOption === 'manual' && (
        <div className="p-3.5 rounded-xl bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#141815] dark:text-[#F1F5F1]">
              Masukkan Koordinat Lahan (Desimal / Tempel Link Google Maps)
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

      {/* Interactive Map Picker (Google Maps JS when active, or interactive slippy-tile map) */}
      {showMapSurface && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="text-[#57534E] dark:text-[#A4B2A6] font-medium flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#1C5D24] dark:text-[#6EE07E] shrink-0" aria-hidden="true" />
              <span>
                Ketuk area lahan pada peta atau pilih sentra jagung untuk menetapkan lokasi tepat.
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

          {hasGoogleMapsKey ? (
            <InteractiveGardenMap
              coords={coords}
              panTrigger={panTrigger}
              mapTypeId={mapTypeId}
              onPickCoords={handlePickFromMap}
            />
          ) : (
            <InteractiveFallbackMap
              coords={coords}
              panTrigger={panTrigger}
              mapTypeId={mapTypeId}
              onPickCoords={handlePickFromMap}
            />
          )}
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
