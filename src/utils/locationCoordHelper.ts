export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface ParsedCoordinateResult {
  valid: boolean;
  coords: LatLngPoint | null;
  error: string;
}

export function roundCoord(value: number): number {
  return Math.round(value * 100000) / 100000;
}

/**
 * Extracts a decimal lat/lng pair from pasted strings such as:
 * - "-7.5412, 111.6532"
 * - "-7,5412 ; 111,6532"
 * - "https://www.google.com/maps/@-7.5412,111.6532,16z"
 * - "https://maps.google.com/?q=-7.5412,111.6532"
 */
export function extractLatLngFromPaste(raw: string): { latStr: string; lngStr: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Match Google Maps URL patterns like @-7.5412,111.6532 or ?q=-7.5412,111.6532
  const urlMatch = trimmed.match(/(?:@|[?&](?:q|ll|destination)=)(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/i);
  if (urlMatch) {
    return { latStr: urlMatch[1], lngStr: urlMatch[2] };
  }

  // Match explicit comma/semicolon/whitespace separated decimal pair (supports decimal comma if separated by semicolon or space)
  const sepParts = trimmed.split(/[\s;]+/).filter(Boolean);
  if (sepParts.length === 2) {
    const cleanA = sepParts[0].replace(/,$/, '').replace(',', '.');
    const cleanB = sepParts[1].replace(',', '.');
    if (Number.isFinite(Number(cleanA)) && Number.isFinite(Number(cleanB))) {
      return { latStr: cleanA, lngStr: cleanB };
    }
  }

  // Match standard "-7.5412, 111.6532"
  const commaParts = trimmed.split(',').map((s) => s.trim()).filter(Boolean);
  if (commaParts.length === 2) {
    if (Number.isFinite(Number(commaParts[0])) && Number.isFinite(Number(commaParts[1]))) {
      return { latStr: commaParts[0], lngStr: commaParts[1] };
    }
  }

  return null;
}

export function parseCoordinatePair(latRaw: string, lngRaw: string): ParsedCoordinateResult {
  const latTrim = latRaw.trim().replace(',', '.');
  const lngTrim = lngRaw.trim().replace(',', '.');

  if (!latTrim && !lngTrim) {
    return { valid: false, coords: null, error: '' };
  }
  if (!latTrim || !lngTrim) {
    return {
      valid: false,
      coords: null,
      error: 'Lengkapi kedua nilai Latitude (Lintang) dan Longitude (Bujur).',
    };
  }
  // Ignore incomplete intermediate typing like "-", "0.", "-1."
  if (
    /^[-+]?\.?$/.test(latTrim) ||
    /^[-+]?\.?$/.test(lngTrim) ||
    latTrim.endsWith('.') ||
    lngTrim.endsWith('.')
  ) {
    return { valid: false, coords: null, error: '' };
  }

  const lat = Number(latTrim);
  const lng = Number(lngTrim);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return {
      valid: false,
      coords: null,
      error: 'Format koordinat harus berupa angka desimal, mis. -7.54120 dan 111.65320.',
    };
  }
  if (lat < -90 || lat > 90) {
    return {
      valid: false,
      coords: null,
      error: 'Latitude (Lintang) harus berada di antara -90 sampai 90.',
    };
  }
  if (lng < -180 || lng > 180) {
    return {
      valid: false,
      coords: null,
      error: 'Longitude (Bujur) harus berada di antara -180 sampai 180.',
    };
  }

  return {
    valid: true,
    coords: { lat: roundCoord(lat), lng: roundCoord(lng) },
    error: '',
  };
}

/**
 * Returns true if coordinates changed by more than ~0.0001 deg (~11 meters),
 * or transitioned between null and a valid coordinate pair.
 */
export function coordsSignificantlyChanged(
  prevLat: number | null | undefined,
  prevLng: number | null | undefined,
  nextLat: number | null | undefined,
  nextLng: number | null | undefined
): boolean {
  const hasPrev = typeof prevLat === 'number' && typeof prevLng === 'number' && Number.isFinite(prevLat) && Number.isFinite(prevLng);
  const hasNext = typeof nextLat === 'number' && typeof nextLng === 'number' && Number.isFinite(nextLat) && Number.isFinite(nextLng);

  if (!hasNext) return false;
  if (!hasPrev) return true;

  return Math.abs(prevLat - nextLat) > 0.0001 || Math.abs(prevLng - nextLng) > 0.0001;
}

export function classifyGeolocationFailure(
  code?: number,
  message?: string
): string {
  const lower = (message ?? '').toLowerCase();
  if (
    code === 1 ||
    lower.includes('denied') ||
    lower.includes('permissions policy') ||
    lower.includes('disabled in this document')
  ) {
    return 'Akses GPS otomatis tidak aktif di browser/preview ini. Silakan cari nama desa atau ketuk langsung lokasi lahan di peta satelit di bawah, atau masukkan koordinat lahan.';
  }
  if (code === 3 || lower.includes('timeout')) {
    return 'Sinyal GPS terlalu lama merespons. Silakan cari nama desa atau ketuk langsung lokasi lahan di peta satelit, atau masukkan koordinat lahan.';
  }
  return 'Posisi GPS perangkat belum terbaca. Silakan pilih titik lahan langsung di peta satelit, cari nama desa, atau masukkan koordinat lahan.';
}
