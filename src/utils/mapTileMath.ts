export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface TileCoord {
  x: number;
  y: number;
  z: number;
  offsetX: number;
  offsetY: number;
}

export const TILE_SIZE = 256;
export const MIN_MAP_ZOOM = 4;
export const MAX_MAP_ZOOM = 18;

export function clampLat(lat: number): number {
  return Math.max(-85.05112878, Math.min(85.05112878, lat));
}

export function wrapLng(lng: number): number {
  const normalized = ((((lng + 180) % 360) + 360) % 360) - 180;
  return normalized === -180 && lng > 0 ? 180 : normalized;
}

export function roundMapCoord(val: number): number {
  return Math.round(val * 100000) / 100000;
}

/**
 * Projects lat/lng to continuous world pixel coordinates at zoom level `zoom` (256px base tile).
 */
export function latLngToWorldPixel(
  lat: number,
  lng: number,
  zoom: number
): { px: number; py: number } {
  const clampedLat = clampLat(lat);
  const sinLat = Math.sin((clampedLat * Math.PI) / 180);
  const worldSize = TILE_SIZE * Math.pow(2, zoom);
  const px = ((wrapLng(lng) + 180) / 360) * worldSize;
  const py =
    (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * worldSize;
  return { px, py };
}

/**
 * Converts world pixel coordinates at zoom level `zoom` back to rounded WGS84 lat/lng.
 */
export function worldPixelToLatLng(
  px: number,
  py: number,
  zoom: number
): LatLngPoint {
  const worldSize = TILE_SIZE * Math.pow(2, zoom);
  const clampedPy = Math.max(0, Math.min(worldSize, py));
  const lng = wrapLng((px / worldSize) * 360 - 180);
  const n = Math.PI - (2 * Math.PI * clampedPy) / worldSize;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return {
    lat: roundMapCoord(clampLat(lat)),
    lng: roundMapCoord(lng),
  };
}

/**
 * Computes screen offset from viewport center for a pin at (lat, lng).
 */
export function latLngToViewportOffset(
  point: LatLngPoint,
  center: LatLngPoint,
  zoom: number,
  width: number,
  height: number
): { left: number; top: number } {
  const p = latLngToWorldPixel(point.lat, point.lng, zoom);
  const c = latLngToWorldPixel(center.lat, center.lng, zoom);
  return {
    left: width / 2 + (p.px - c.px),
    top: height / 2 + (p.py - c.py),
  };
}

/**
 * Converts a pointer click/tap relative to the viewport top-left into WGS84 coordinates.
 */
export function viewportPointToLatLng(
  relX: number,
  relY: number,
  center: LatLngPoint,
  zoom: number,
  width: number,
  height: number
): LatLngPoint {
  const c = latLngToWorldPixel(center.lat, center.lng, zoom);
  const targetPx = c.px + (relX - width / 2);
  const targetPy = c.py + (relY - height / 2);
  return worldPixelToLatLng(targetPx, targetPy, zoom);
}

/**
 * Generates slippy-map tile descriptors covering the visible viewport.
 */
export function getVisibleTiles(
  center: LatLngPoint,
  zoom: number,
  width: number,
  height: number
): TileCoord[] {
  const z = Math.max(MIN_MAP_ZOOM, Math.min(MAX_MAP_ZOOM, Math.round(zoom)));
  const maxTileIdx = Math.pow(2, z);
  const { px: centerPx, py: centerPy } = latLngToWorldPixel(center.lat, center.lng, z);
  const topLeftPx = centerPx - width / 2;
  const topLeftPy = centerPy - height / 2;

  const startTileX = Math.floor(topLeftPx / TILE_SIZE);
  const endTileX = Math.floor((topLeftPx + width) / TILE_SIZE);
  const startTileY = Math.max(0, Math.floor(topLeftPy / TILE_SIZE));
  const endTileY = Math.min(maxTileIdx - 1, Math.floor((topLeftPy + height) / TILE_SIZE));

  const tiles: TileCoord[] = [];
  for (let ty = startTileY; ty <= endTileY; ty++) {
    for (let tx = startTileX; tx <= endTileX; tx++) {
      const wrappedX = ((tx % maxTileIdx) + maxTileIdx) % maxTileIdx;
      tiles.push({
        x: wrappedX,
        y: ty,
        z,
        offsetX: tx * TILE_SIZE - topLeftPx,
        offsetY: ty * TILE_SIZE - topLeftPy,
      });
    }
  }
  return tiles;
}

export function getTileUrl(
  x: number,
  y: number,
  z: number,
  layer: 'roadmap' | 'hybrid'
): string {
  if (layer === 'hybrid') {
    return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
  }
  return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${z}/${y}/${x}`;
}

/**
 * Free transparent place-name & boundary overlay tiles paired with Esri World Imagery
 * so farmers can recognize village, district, and road names on top of satellite imagery.
 */
export function getOverlayTileUrl(
  x: number,
  y: number,
  z: number,
  layer: 'roadmap' | 'hybrid'
): string | null {
  if (layer !== 'hybrid') return null;
  return `https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/${z}/${y}/${x}`;
}

export interface PlaceSearchResult {
  id: string;
  label: string;
  lat: number;
  lng: number;
}

/**
 * Builds a CORS-enabled, zero-API-key Photon geocoding URL biased to Indonesia.
 */
export function buildPlaceSearchUrl(query: string): string {
  const params = new URLSearchParams({
    q: query.trim(),
    limit: '5',
    bbox: '95,-11,141,6',
  });
  return `https://photon.komoot.io/api/?${params.toString()}`;
}

export function parsePlaceSearchResults(payload: unknown): PlaceSearchResult[] {
  if (!payload || typeof payload !== 'object') return [];
  const features = (payload as { features?: unknown }).features;
  if (!Array.isArray(features)) return [];
  const results: PlaceSearchResult[] = [];
  for (const feat of features) {
    if (!feat || typeof feat !== 'object') continue;
    const raw = feat as {
      properties?: Record<string, unknown>;
      geometry?: { coordinates?: unknown };
    };
    const coords = raw.geometry?.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) continue;
    const lng = Number(coords[0]);
    const lat = Number(coords[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) continue;

    const props = raw.properties ?? {};
    const parts = [
      props.name,
      props.city,
      props.county,
      props.state,
      props.country,
    ]
      .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
      .map((v) => v.trim());
    const uniqueParts = parts.filter(
      (part, idx) => parts.findIndex((p) => p.toLowerCase() === part.toLowerCase()) === idx
    );
    const label = uniqueParts.join(', ');
    if (!label) continue;

    const rawId = props.osm_id ?? `${lat.toFixed(5)},${lng.toFixed(5)}`;
    results.push({
      id: `${String(props.osm_type ?? 'p')}-${String(rawId)}`,
      label,
      lat: roundMapCoord(lat),
      lng: roundMapCoord(lng),
    });
  }
  return results;
}

export interface IndonesiaMaizePreset {
  label: string;
  lat: number;
  lng: number;
}

export const INDONESIA_MAIZE_PRESETS: IndonesiaMaizePreset[] = [
  { label: 'Jawa Timur (Nganjuk/Kediri)', lat: -7.603, lng: 111.901 },
  { label: 'Sulawesi Selatan (Bone/Maros)', lat: -4.962, lng: 119.992 },
  { label: 'Gorontalo', lat: 0.699, lng: 122.446 },
  { label: 'Sumatera Utara (Karo)', lat: 3.103, lng: 98.492 },
  { label: 'Lampung Tengah', lat: -4.872, lng: 105.249 },
  { label: 'NTB (Dompu/Sumbawa)', lat: -8.536, lng: 118.463 },
];
