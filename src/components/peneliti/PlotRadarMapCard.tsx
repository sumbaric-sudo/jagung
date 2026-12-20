import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Map as MapIcon, MapPin, Minus, Plus, Satellite } from 'lucide-react';
import type { ResearchBlockRow } from '../../utils/farmMetrics';
import { paginateItems } from '../../utils/researchAnalyticsEngine';
import {
  getOverlayTileUrl,
  getTileUrl,
  getVisibleTiles,
  latLngToViewportOffset,
  latLngToWorldPixel,
  MAX_MAP_ZOOM,
  MIN_MAP_ZOOM,
  TILE_SIZE,
  worldPixelToLatLng,
} from '../../utils/mapTileMath';

interface PlotRadarMapCardProps {
  rows: ResearchBlockRow[];
  onInspectBlock: (blockId: string) => void;
}

const DEFAULT_CENTER = { lat: -7.54, lng: 111.65 };
const RADAR_CHIP_PAGE_SIZE = 40;

function getHealthPinColors(status: 'HIJAU' | 'KUNING' | 'MERAH') {
  if (status === 'MERAH') {
    return { background: '#9B2226', borderColor: '#7F1D1D' };
  }
  if (status === 'KUNING') {
    return { background: '#B45309', borderColor: '#78350F' };
  }
  return { background: '#1C5D24', borderColor: '#1E3414' };
}

const FreeRadarMap: React.FC<{
  geoRows: ResearchBlockRow[];
  selectedRow: ResearchBlockRow | null;
  mapTypeId: 'hybrid' | 'roadmap';
  onSelect: (id: string) => void;
}> = ({ geoRows, selectedRow, mapTypeId, onSelect }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 580, height: 280 });
  const initialCenter = useMemo(() => {
    if (geoRows.length === 0) return DEFAULT_CENTER;
    const sumLat = geoRows.reduce((s, r) => s + (r.block.center_lat ?? 0), 0);
    const sumLng = geoRows.reduce((s, r) => s + (r.block.center_lng ?? 0), 0);
    return { lat: sumLat / geoRows.length, lng: sumLng / geoRows.length };
  }, [geoRows]);

  const [viewCenter, setViewCenter] = useState(initialCenter);
  const [zoom, setZoom] = useState(geoRows.length === 1 ? 13 : 8);
  const [failedTiles, setFailedTiles] = useState<Record<string, true>>({});
  const [failedOverlayTiles, setFailedOverlayTiles] = useState<Record<string, true>>({});
  const [loadedTiles, setLoadedTiles] = useState<Record<string, true>>({});
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startCenter: { lat: number; lng: number };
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

  const selLat = selectedRow?.block.center_lat ?? null;
  const selLng = selectedRow?.block.center_lng ?? null;
  useEffect(() => {
    if (selLat !== null && selLng !== null) {
      setViewCenter({ lat: selLat, lng: selLng });
    }
  }, [selLat, selLng]);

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

  const tiles = useMemo(
    () => getVisibleTiles(viewCenter, zoom, size.width, size.height),
    [viewCenter, zoom, size.width, size.height]
  );

  return (
    <div
      ref={containerRef}
      role="application"
      aria-label="Peta satelit sebaran petak penelitian"
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Some browsers reject capture on synthetic pointers
        }
        dragRef.current = {
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          startCenter: viewCenter,
        };
      }}
      onPointerMove={(e) => {
        const d = dragRef.current;
        if (!d || d.pointerId !== e.pointerId) return;
        const dx = e.clientX - d.startX;
        const dy = e.clientY - d.startY;
        const { px, py } = latLngToWorldPixel(d.startCenter.lat, d.startCenter.lng, zoom);
        setViewCenter(worldPixelToLatLng(px - dx, py - dy, zoom));
      }}
      onPointerUp={(e) => {
        try {
          if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        } catch {
          // Ignore release errors
        }
        dragRef.current = null;
      }}
      onPointerCancel={() => {
        dragRef.current = null;
      }}
      className="relative h-[230px] sm:h-[300px] w-full rounded-xl overflow-hidden border border-[#D6D2C5] dark:border-[#344438] bg-[#DCE5D5] dark:bg-[#19221A] select-none touch-none cursor-grab active:cursor-grabbing"
    >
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

      {tiles.length > 0 &&
        tiles.every((t) => Boolean(failedTiles[`${mapTypeId}-${t.z}-${t.x}-${t.y}`])) &&
        !tiles.some((t) => Boolean(loadedTiles[`${mapTypeId}-${t.z}-${t.x}-${t.y}`])) && (
          <div className="absolute inset-x-3 top-3 z-20 pointer-events-none rounded-lg bg-[#FEF3C7]/95 dark:bg-[#2B200B]/95 border border-[#B45309]/40 dark:border-[#785315] px-2.5 py-1.5 text-[11px] font-semibold text-[#78350F] dark:text-[#FCD34D]">
            Peta dasar offline atau tidak terjangkau. Pin petak tetap dapat diketuk.
          </div>
        )}

      {geoRows.map((row) => {
        const lat = row.block.center_lat;
        const lng = row.block.center_lng;
        if (lat === null || lng === null) return null;
        const pos = latLngToViewportOffset(
          { lat, lng },
          viewCenter,
          zoom,
          size.width,
          size.height
        );
        if (pos.left < -20 || pos.left > size.width + 20 || pos.top < -20 || pos.top > size.height + 20) {
          return null;
        }
        const colors = getHealthPinColors(row.metrics.healthStatus);
        const isSelected = selectedRow?.block.id === row.block.id;
        return (
          <button
            key={row.block.id}
            type="button"
            onClick={() => onSelect(row.block.id)}
            title={`${row.block.farmer_name} — ${row.block.block_name}`}
            aria-label={`Pilih petak ${row.block.farmer_name} ${row.block.block_name}`}
            style={{
              left: `${pos.left}px`,
              top: `${pos.top}px`,
              backgroundColor: colors.background,
              borderColor: isSelected ? '#FFFFFF' : colors.borderColor,
            }}
            className={`absolute -translate-x-1/2 -translate-y-full rounded-full border-2 text-white shadow flex items-center justify-center transition-transform ${
              isSelected ? 'w-7 h-7 scale-110 z-20' : 'w-5 h-5 z-10'
            }`}
          >
            <MapPin className={isSelected ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5'} aria-hidden="true" />
          </button>
        );
      })}

      <div className="absolute right-2.5 top-2.5 z-20 flex flex-col gap-1">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(MAX_MAP_ZOOM, z + 1))}
          aria-label="Perbesar peta radar"
          className="w-8 h-8 rounded-lg bg-white/95 dark:bg-[#161D17]/95 border border-[#D6D2C5] dark:border-[#344438] text-[#141815] dark:text-[#F1F5F1] shadow flex items-center justify-center"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(MIN_MAP_ZOOM, z - 1))}
          aria-label="Perkecil peta radar"
          className="w-8 h-8 rounded-lg bg-white/95 dark:bg-[#161D17]/95 border border-[#D6D2C5] dark:border-[#344438] text-[#141815] dark:text-[#F1F5F1] shadow flex items-center justify-center"
        >
          <Minus className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="absolute right-2.5 bottom-2 z-20 px-2 py-0.5 rounded bg-white/85 dark:bg-[#131914]/85 text-[10px] font-medium text-[#57534E] dark:text-[#A4B2A6] pointer-events-none">
        {mapTypeId === 'hybrid' ? '© Esri Satelit' : '© Esri Peta Jalan'}
      </div>
    </div>
  );
};

export const PlotRadarMapCard: React.FC<PlotRadarMapCardProps> = ({
  rows,
  onInspectBlock,
}) => {
  const [expanded, setExpanded] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mapTypeId, setMapTypeId] = useState<'hybrid' | 'roadmap'>('hybrid');
  const [chipPage, setChipPage] = useState(1);

  const geoRows = useMemo(
    () =>
      rows.filter(
        (r) =>
          typeof r.block.center_lat === 'number' &&
          typeof r.block.center_lng === 'number' &&
          Number.isFinite(r.block.center_lat) &&
          Number.isFinite(r.block.center_lng)
      ),
    [rows]
  );

  const chipPaged = useMemo(
    () => paginateItems(geoRows, chipPage, RADAR_CHIP_PAGE_SIZE),
    [geoRows, chipPage]
  );

  useEffect(() => {
    setChipPage(1);
  }, [geoRows.length]);

  const selectedRow = useMemo(
    () => geoRows.find((r) => r.block.id === selectedId) ?? geoRows[0] ?? null,
    [geoRows, selectedId]
  );

  const counts = useMemo(
    () => ({
      HIJAU: geoRows.filter((r) => r.metrics.healthStatus === 'HIJAU').length,
      KUNING: geoRows.filter((r) => r.metrics.healthStatus === 'KUNING').length,
      MERAH: geoRows.filter((r) => r.metrics.healthStatus === 'MERAH').length,
    }),
    [geoRows]
  );

  return (
    <section
      aria-label="Peta Sebaran Petak dan Radar OPT Lintas Desa"
      className="no-print bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] overflow-hidden"
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="w-full px-3.5 sm:px-5 py-3 sm:py-3.5 flex items-center justify-between gap-2.5 bg-[#FAFAF7] dark:bg-[#131914] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E] text-left transition-colors"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <MapIcon className="w-4 h-4 text-[#1C5D24] dark:text-[#6EE07E] shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-bold text-[#141815] dark:text-[#F1F5F1] leading-snug">
              Peta Sebaran Petak &amp; Radar OPT
            </h2>
            <p className="text-[11px] sm:text-xs text-[#57534E] dark:text-[#A4B2A6] mt-0.5 tabular-nums break-words">
              {geoRows.length}/{rows.length} petak ber-GPS ·{' '}
              <span className="font-bold text-[#1C5D24] dark:text-[#6EE07E]">{counts.HIJAU}H</span> ·{' '}
              <span className="font-bold text-[#B45309] dark:text-[#FCD34D]">{counts.KUNING}K</span> ·{' '}
              <span className="font-bold text-[#9B2226] dark:text-[#FCA5A5]">{counts.MERAH}M</span>
            </p>
          </div>
        </div>
        {expanded ? (
          <ChevronUp className="w-5 h-5 text-[#57534E] dark:text-[#A4B2A6] shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-5 h-5 text-[#57534E] dark:text-[#A4B2A6] shrink-0" aria-hidden="true" />
        )}
      </button>

      {expanded && (
        <div className="p-3.5 sm:p-4 border-t border-[#E5E2D9] dark:border-[#27332A] space-y-3">
          {geoRows.length === 0 ? (
            <div className="p-3.5 rounded-xl bg-[#FAFAF7] dark:bg-[#131914] border border-[#E5E2D9] dark:border-[#27332A] text-xs text-[#57534E] dark:text-[#A4B2A6]">
              Belum ada petak pada filter aktif yang menyimpan koordinat GPS. Petani dapat menandai titik petak melalui menu{' '}
              <strong className="text-[#141815] dark:text-[#F1F5F1]">Profil &amp; Lokasi Lahan</strong>.
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#57534E] dark:text-[#A4B2A6]">
                  <span>Ketuk pin peta atau nama petak di bawah untuk fokus lokasi.</span>
                  <div className="inline-flex bg-[#F4F3EE] dark:bg-[#1C251E] border border-[#D6D2C5] dark:border-[#344438] rounded-lg p-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setMapTypeId('hybrid')}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold flex items-center gap-1 ${
                        mapTypeId === 'hybrid'
                          ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white'
                          : 'text-[#57534E] dark:text-[#A4B2A6]'
                      }`}
                    >
                      <Satellite className="w-3 h-3" aria-hidden="true" />
                      <span>Satelit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMapTypeId('roadmap')}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                        mapTypeId === 'roadmap'
                          ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white'
                          : 'text-[#57534E] dark:text-[#A4B2A6]'
                      }`}
                    >
                      Jalan
                    </button>
                  </div>
                </div>
                <FreeRadarMap
                  geoRows={chipPaged.items}
                  selectedRow={selectedRow}
                  mapTypeId={mapTypeId}
                  onSelect={(id) => setSelectedId(id)}
                />
              </div>

              {/* Selected Plot Detail Strip */}
              {selectedRow && (
                <div className="p-3 sm:p-3.5 rounded-xl bg-[#F4F3EE] dark:bg-[#1C251E] border border-[#D6D2C5] dark:border-[#344438] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs sm:text-sm font-extrabold text-[#141815] dark:text-[#F1F5F1] break-words">
                        {selectedRow.block.farmer_name} — {selectedRow.block.block_name}
                      </span>
                      <span
                        className={`text-[11px] font-extrabold ${
                          selectedRow.metrics.healthStatus === 'HIJAU'
                            ? 'text-[#1C5D24] dark:text-[#6EE07E]'
                            : selectedRow.metrics.healthStatus === 'KUNING'
                              ? 'text-[#B45309] dark:text-[#FCD34D]'
                              : 'text-[#9B2226] dark:text-[#FCA5A5]'
                        }`}
                      >
                        · {selectedRow.metrics.healthStatus} ({selectedRow.healthLabel})
                      </span>
                    </div>
                    <div className="text-[11px] text-[#57534E] dark:text-[#A4B2A6] font-mono tabular-nums break-words">
                      {selectedRow.block.village_name} · {selectedRow.block.center_lat?.toFixed(4)},{' '}
                      {selectedRow.block.center_lng?.toFixed(4)} · {selectedRow.metrics.yieldTonHa.toFixed(1)} t/ha ·{' '}
                      Kepatuhan {selectedRow.metrics.compliancePct}%
                    </div>
                    <div className="text-[11px] text-[#141815] dark:text-[#D5DFD6] break-words">
                      {selectedRow.metrics.healthReasons[0]}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectBlock(selectedRow.block.id)}
                    className="min-h-[38px] sm:min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] dark:bg-[#237A30] dark:hover:bg-[#2C933B] text-white text-xs font-bold whitespace-nowrap shrink-0 w-full sm:w-auto transition-colors"
                  >
                    Buka Petak Ini
                  </button>
                </div>
              )}

              {/* Bounded/Paginated Quick-Jump Chips for 1,000+ Plots Scalability */}
              <div className="space-y-2">
                <div className="flex flex-nowrap overflow-x-auto sm:flex-wrap gap-1.5 pb-1">
                  {chipPaged.items.map((row) => {
                    const active = selectedRow?.block.id === row.block.id;
                    const dotColor =
                      row.metrics.healthStatus === 'MERAH'
                        ? 'bg-[#9B2226] dark:bg-[#F87171]'
                        : row.metrics.healthStatus === 'KUNING'
                          ? 'bg-[#B45309] dark:bg-[#FBBF24]'
                          : 'bg-[#1C5D24] dark:bg-[#4ADE80]';
                    return (
                      <button
                        key={row.block.id}
                        type="button"
                        onClick={() => setSelectedId(row.block.id)}
                        className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0 sm:shrink max-w-[240px] ${
                          active
                            ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white border-[#1C5D24] dark:border-[#237A30]'
                            : 'bg-white dark:bg-[#1C251E] text-[#141815] dark:text-[#F1F5F1] border-[#D6D2C5] dark:border-[#344438] hover:bg-[#F4F3EE] dark:hover:bg-[#243027]'
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${active ? 'bg-[#FEF3C7]' : dotColor}`}
                          aria-hidden="true"
                        />
                        <MapPin className="w-3 h-3 shrink-0 opacity-75" aria-hidden="true" />
                        <span className="truncate">
                          {row.block.farmer_name} ({row.block.village_name})
                        </span>
                      </button>
                    );
                  })}
                </div>
                {chipPaged.totalPages > 1 && (
                  <div className="flex items-center justify-between text-[11px] text-[#57534E] dark:text-[#A4B2A6]">
                    <span className="tabular-nums">
                      Pin peta halaman {chipPaged.page}/{chipPaged.totalPages} ({geoRows.length} petak GPS)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={chipPaged.page <= 1}
                        onClick={() => setChipPage((p) => Math.max(1, p - 1))}
                        className="px-2 py-1 rounded-lg border border-[#D6D2C5] dark:border-[#344438] disabled:opacity-40 font-bold"
                      >
                        Prev
                      </button>
                      <button
                        type="button"
                        disabled={chipPaged.page >= chipPaged.totalPages}
                        onClick={() => setChipPage((p) => Math.min(chipPaged.totalPages, p + 1))}
                        className="px-2 py-1 rounded-lg border border-[#D6D2C5] dark:border-[#344438] disabled:opacity-40 font-bold"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
};
