const PHOTO_STORAGE_KEY = 'bpj_field_photos_v1';
const MAX_STORED_PHOTOS = 25;
const SAFE_DATA_URL_RE = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

interface StoredPhotoRecord {
  dataUrl: string;
  updatedAt: number;
}

type PhotoMap = Record<string, StoredPhotoRecord>;

export function isValidFieldPhotoUrl(url: unknown): url is string {
  return typeof url === 'string' && url.length <= 220000 && SAFE_DATA_URL_RE.test(url);
}

function readPhotoMap(): PhotoMap {
  if (typeof window === 'undefined' || !window.localStorage) return {};
  try {
    const raw = window.localStorage.getItem(PHOTO_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: PhotoMap = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (
        value &&
        typeof value === 'object' &&
        isValidFieldPhotoUrl((value as StoredPhotoRecord).dataUrl)
      ) {
        clean[key] = {
          dataUrl: (value as StoredPhotoRecord).dataUrl,
          updatedAt:
            typeof (value as StoredPhotoRecord).updatedAt === 'number'
              ? (value as StoredPhotoRecord).updatedAt
              : Date.now(),
        };
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function writePhotoMap(map: PhotoMap): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  const entries = Object.entries(map).sort((a, b) => b[1].updatedAt - a[1].updatedAt);
  let trimmed = entries.slice(0, MAX_STORED_PHOTOS);

  while (trimmed.length >= 0) {
    try {
      const payload: PhotoMap = Object.fromEntries(trimmed);
      window.localStorage.setItem(PHOTO_STORAGE_KEY, JSON.stringify(payload));
      return;
    } catch {
      if (trimmed.length === 0) return;
      trimmed = trimmed.slice(0, trimmed.length - 1);
    }
  }
}

export function saveFieldPhoto(photoId: string, dataUrl: string): boolean {
  if (!photoId || !isValidFieldPhotoUrl(dataUrl)) return false;
  const map = readPhotoMap();
  map[photoId] = { dataUrl, updatedAt: Date.now() };
  writePhotoMap(map);
  return true;
}

export function getFieldPhoto(photoId?: string): string | null {
  if (!photoId) return null;
  const map = readPhotoMap();
  const found = map[photoId];
  return found && isValidFieldPhotoUrl(found.dataUrl) ? found.dataUrl : null;
}

export function migrateFieldPhoto(fromPhotoId: string, toPhotoId: string): boolean {
  if (!fromPhotoId || !toPhotoId || fromPhotoId === toPhotoId) return false;
  const map = readPhotoMap();
  const existing = map[fromPhotoId];
  if (!existing || !isValidFieldPhotoUrl(existing.dataUrl)) return false;
  map[toPhotoId] = { dataUrl: existing.dataUrl, updatedAt: Date.now() };
  delete map[fromPhotoId];
  writePhotoMap(map);
  return true;
}

export function deleteFieldPhoto(photoId?: string): void {
  if (!photoId) return;
  const map = readPhotoMap();
  if (!(photoId in map)) return;
  delete map[photoId];
  writePhotoMap(map);
}

export async function compressFieldPhotoFile(
  file: File,
  maxDimension: number = 480,
  quality: number = 0.72
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Berkas harus berupa gambar (JPG/PNG/WebP).');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Ukuran gambar terlalu besar (maksimal 15 MB sebelum kompresi).');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Gagal membaca berkas gambar.'));
    };
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Format gambar tidak didukung browser.'));
    image.src = rawDataUrl;
  });

  const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
  const targetW = Math.max(1, Math.round((img.width || maxDimension) * scale));
  const targetH = Math.max(1, Math.round((img.height || maxDimension) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Perangkat tidak mendukung pemrosesan gambar kanvas.');
  }
  ctx.drawImage(img, 0, 0, targetW, targetH);

  let compressed = canvas.toDataURL('image/jpeg', quality);
  if (compressed.length > 180000) {
    compressed = canvas.toDataURL('image/jpeg', 0.55);
  }
  if (!isValidFieldPhotoUrl(compressed)) {
    throw new Error('Hasil kompresi gambar tidak valid.');
  }
  return compressed;
}
