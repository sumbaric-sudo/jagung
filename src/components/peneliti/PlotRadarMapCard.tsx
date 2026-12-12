import React, { useMemo, useState } from 'react';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
  useApiLoadingStatus,
} from '@vis.gl/react-google-maps';
import { ChevronDown, ChevronUp, Map as MapIcon, MapPin } from 'lucide-react';
import type { ResearchBlockRow } from '../../utils/farmMetrics';

interface PlotRadarMapCardProps {
  rows: ResearchBlockRow[];
  onInspectBlock: (blockId: string) => void;
}

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
const DEFAULT_CENTER = { lat: -7.54, lng: 111.65 };

function getHealthPinColors(status: 'HIJAU' | 'KUNING' | 'MERAH') {
  if (status === 'MERAH') {
    return { background: '#9B2226', borderColor: '#7F1D1D', glyphColor: '#FFFFFF' };
  }
  if (status === 'KUNING') {
    return { background: '#B45309', borderColor: '#78350F', glyphColor: '#FFFFFF' };
  }
  return { background: '#2C4A1E', borderColor: '#1E3414', glyphColor: '#FFFFFF' };
}

const InnerRadarMap: React.FC<{
  geoRows: ResearchBlockRow[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}> = ({ geoRows, selectedId, onSelect }) => {
  const status = useApiLoadingStatus();

  const center = useMemo(() => {
    if (geoRows.length === 0) return DEFAULT_CENTER;
    const sumLat = geoRows.reduce((s, r) => s + (r.block.center_lat ?? 0), 0);
    const sumLng = geoRows.reduce((s, r) => s + (r.block.center_lng ?? 0), 0);
    return {
      lat: sumLat / geoRows.length,
      lng: sumLng / geoRows.length,
    };
  }, [geoRows]);

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="p-4 rounded-xl bg-[#FAFAF7] border border-[#E5E2D9] text-xs text-[#57534E]">
        Peta interaktif Google Maps tidak dapat dimuat pada koneksi saat ini. Daftar titik GPS petak tetap tersedia di bawah.
      </div>
    );
  }

  return (
    <div className="h-[320px] sm:h-[360px] w-full rounded-xl overflow-hidden border border-[#D6D2C5]">
      <GoogleMap
        defaultCenter={center}
        defaultZoom={geoRows.length === 1 ? 14 : 10}
        mapId="BUKU_PINTAR_JAGUNG_RADAR_MAP"
        mapTypeId="hybrid"
        gestureHandling="cooperative"
        streetViewControl={false}
        fullscreenControl={true}
      >
        {geoRows.map((row) => {
          const lat = row.block.center_lat;
          const lng = row.block.center_lng;
          if (lat === null || lng === null) return null;
          const colors = getHealthPinColors(row.metrics.healthStatus);
          const isSelected = selectedId === row.block.id;
          return (
            <AdvancedMarker
              key={row.block.id}
              position={{ lat, lng }}
              title={`${row.block.farmer_name} — ${row.block.block_name}`}
              onClick={() => onSelect(row.block.id)}
            >
              <Pin
                background={colors.background}
                borderColor={isSelected ? '#FFFFFF' : colors.borderColor}
                glyphColor={colors.glyphColor}
                scale={isSelected ? 1.25 : 1.0}
              />
            </AdvancedMarker>
          );
        })}
      </GoogleMap>
    </div>
  );
};

export const PlotRadarMapCard: React.FC<PlotRadarMapCardProps> = ({
  rows,
  onInspectBlock,
}) => {
  const [expanded, setExpanded] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);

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
      className="no-print bg-white rounded-2xl border border-[#E5E2D9] overflow-hidden"
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 bg-[#FAFAF7] hover:bg-[#F4F3EE] text-left transition-colors"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <MapIcon className="w-4 h-4 text-[#2C4A1E] shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold text-[#141815]">
              Peta Sebaran Petak &amp; Radar Kesehatan OPT
            </h2>
            <p className="text-xs text-[#57534E] mt-0.5 tabular-nums">
              {geoRows.length} dari {rows.length} petak memiliki koordinat GPS ·{' '}
              <span className="font-bold text-[#2C4A1E]">{counts.HIJAU} Optimal</span> ·{' '}
              <span className="font-bold text-[#B45309]">{counts.KUNING} Perhatian</span> ·{' '}
              <span className="font-bold text-[#9B2226]">{counts.MERAH} Kritis/OPT</span>
            </p>
          </div>
        </div>
        {expanded ? (
          <ChevronUp className="w-5 h-5 text-[#57534E] shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-5 h-5 text-[#57534E] shrink-0" aria-hidden="true" />
        )}
      </button>

      {expanded && (
        <div className="p-4 sm:p-5 border-t border-[#E5E2D9] space-y-4">
          {geoRows.length === 0 ? (
            <div className="p-4 rounded-xl bg-[#FAFAF7] border border-[#E5E2D9] text-xs sm:text-sm text-[#57534E]">
              Belum ada petak pada filter aktif yang menyimpan koordinat GPS. Petani dapat menandai titik petak melalui menu{' '}
              <strong className="text-[#141815]">Profil &amp; Lokasi Lahan</strong>.
            </div>
          ) : (
            <>
              {MAPS_API_KEY ? (
                <APIProvider apiKey={MAPS_API_KEY}>
                  <InnerRadarMap
                    geoRows={geoRows}
                    selectedId={selectedRow?.block.id ?? null}
                    onSelect={(id) => setSelectedId(id)}
                  />
                </APIProvider>
              ) : (
                <div className="p-3.5 rounded-xl bg-[#FAFAF7] border border-[#E5E2D9] text-xs text-[#57534E]">
                  Mode Daftar Koordinat GPS aktif (pilih petak di bawah untuk melihat detail lokasi &amp; kesehatan).
                </div>
              )}

              {/* Selected Plot Detail Strip */}
              {selectedRow && (
                <div className="p-4 rounded-xl bg-[#F4F3EE] border border-[#D6D2C5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold text-[#141815]">
                        {selectedRow.block.farmer_name} — {selectedRow.block.block_name}
                      </span>
                      <span
                        className={`text-xs font-extrabold ${
                          selectedRow.metrics.healthStatus === 'HIJAU'
                            ? 'text-[#2C4A1E]'
                            : selectedRow.metrics.healthStatus === 'KUNING'
                              ? 'text-[#B45309]'
                              : 'text-[#9B2226]'
                        }`}
                      >
                        {selectedRow.metrics.healthStatus} ({selectedRow.healthLabel})
                      </span>
                    </div>
                    <div className="text-xs text-[#57534E] font-mono tabular-nums">
                      {selectedRow.block.village_name} · GPS {selectedRow.block.center_lat?.toFixed(5)},{' '}
                      {selectedRow.block.center_lng?.toFixed(5)} · Hasil{' '}
                      {selectedRow.metrics.yieldTonHa.toFixed(1)} t/ha · Kepatuhan{' '}
                      {selectedRow.metrics.compliancePct}%
                    </div>
                    <div className="text-xs text-[#141815]">
                      {selectedRow.metrics.healthReasons[0]}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectBlock(selectedRow.block.id)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#2C4A1E] hover:bg-[#3D632B] text-white text-xs font-bold whitespace-nowrap shrink-0"
                  >
                    Buka Petak Ini
                  </button>
                </div>
              )}

              {/* Compact Quick-Jump Strip for Geocoded Plots */}
              <div className="flex flex-wrap gap-2">
                {geoRows.map((row) => {
                  const active = selectedRow?.block.id === row.block.id;
                  const dotColor =
                    row.metrics.healthStatus === 'MERAH'
                      ? 'bg-[#9B2226]'
                      : row.metrics.healthStatus === 'KUNING'
                        ? 'bg-[#B45309]'
                        : 'bg-[#2C4A1E]';
                  return (
                    <button
                      key={row.block.id}
                      type="button"
                      onClick={() => setSelectedId(row.block.id)}
                      className={`min-h-[36px] px-3 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                        active
                          ? 'bg-[#2C4A1E] text-white border-[#2C4A1E]'
                          : 'bg-white text-[#141815] border-[#D6D2C5] hover:bg-[#F4F3EE]'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${active ? 'bg-[#FEF3C7]' : dotColor}`}
                        aria-hidden="true"
                      />
                      <MapPin className="w-3 h-3 shrink-0 opacity-75" aria-hidden="true" />
                      <span>
                        {row.block.farmer_name} ({row.block.village_name})
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
};
