import {
  idbDeleteFieldPhoto,
  idbGetFieldPhoto,
  idbMigrateFieldPhoto,
  idbSaveFieldPhoto,
} from './fieldPhotoIndexedDb';

const PHOTO_STORAGE_KEY = 'bpj_field_photos_v1';
export const MAX_STORED_PHOTOS = 25;
const SAFE_DATA_URL_RE = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const SAFE_CLOUD_PHOTO_URL_RE = /^https:\/\/firebasestorage\.googleapis\.com\/.*$/;

interface StoredPhotoRecord {
  dataUrl: string;
  updatedAt: number;
}

type PhotoMap = Record<string, StoredPhotoRecord>;

export interface PhotoStorageResult {
  ok: boolean;
  error?: string;
  quotaExceeded?: boolean;
  count: number;
  maxPhotos: number;
}

export interface StoredPhotoStats {
  count: number;
  maxPhotos: number;
}

export function isValidFieldPhotoUrl(url: unknown): url is string {
  return typeof url === 'string' && url.length <= 220000 && SAFE_DATA_URL_RE.test(url);
}

export function isValidDisplayableFieldPhotoUrl(url: unknown): url is string {
  return (
    isValidFieldPhotoUrl(url) ||
    (typeof url === 'string' && url.length <= 512 && SAFE_CLOUD_PHOTO_URL_RE.test(url))
  );
}

function getStorage(): Storage | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  return window.localStorage;
}

function readPhotoMap(): PhotoMap {
  const storage = getStorage();
  if (!storage) return {};
  try {
    const raw = storage.getItem(PHOTO_STORAGE_KEY);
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

function writePhotoMap(map: PhotoMap, previousCount: number): PhotoStorageResult {
  const storage = getStorage();
  if (!storage) {
    return {
      ok: false,
      error: 'Penyimpanan lokal browser tidak tersedia pada perangkat ini.',
      count: previousCount,
      maxPhotos: MAX_STORED_PHOTOS,
    };
  }

  const nextCount = Object.keys(map).length;
  if (nextCount > MAX_STORED_PHOTOS) {
    return {
      ok: false,
      quotaExceeded: true,
      error: `Kapasitas penyimpanan foto lokal penuh (${previousCount}/${MAX_STORED_PHOTOS} foto). Hapus foto lama pada riwayat Field Log sebelum menambah foto baru.`,
      count: previousCount,
      maxPhotos: MAX_STORED_PHOTOS,
    };
  }

  try {
    // Write atomically without silently evicting any existing photos.
    storage.setItem(PHOTO_STORAGE_KEY, JSON.stringify(map));
    return {
      ok: true,
      count: nextCount,
      maxPhotos: MAX_STORED_PHOTOS,
    };
  } catch (err) {
    const errName = err instanceof Error ? err.name : '';
    const isQuota =
      errName === 'QuotaExceededError' ||
      errName === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      (err instanceof Error && /quota/i.test(err.message));

    return {
      ok: false,
      quotaExceeded: isQuota,
      error: isQuota
        ? 'Kuota penyimpanan lokal browser penuh. Foto baru tidak disimpan agar foto lama tidak terhapus otomatis. Hapus sebagian foto lama terlebih dahulu.'
        : 'Gagal menulis foto ke penyimpanan lokal browser (mungkin mode privat membatasi penyimpanan).',
      count: previousCount,
      maxPhotos: MAX_STORED_PHOTOS,
    };
  }
}

export function getStoredPhotoStats(): StoredPhotoStats {
  const map = readPhotoMap();
  return {
    count: Object.keys(map).length,
    maxPhotos: MAX_STORED_PHOTOS,
  };
}

export function saveFieldPhotoWithStatus(photoId: string, dataUrl: string): PhotoStorageResult {
  const map = readPhotoMap();
  const prevCount = Object.keys(map).length;

  if (!photoId || !isValidFieldPhotoUrl(dataUrl)) {
    return {
      ok: false,
      error: 'Format atau ukuran foto lapangan tidak valid.',
      count: prevCount,
      maxPhotos: MAX_STORED_PHOTOS,
    };
  }

  const isOverwrite = Object.prototype.hasOwnProperty.call(map, photoId);
  if (!isOverwrite && prevCount >= MAX_STORED_PHOTOS) {
    return {
      ok: false,
      quotaExceeded: true,
      error: `Batas maksimal ${MAX_STORED_PHOTOS} foto lokal perangkat tercapai (${prevCount}/${MAX_STORED_PHOTOS}). Hapus foto lama di riwayat Field Log sebelum melampirkan foto baru.`,
      count: prevCount,
      maxPhotos: MAX_STORED_PHOTOS,
    };
  }

  const nextMap: PhotoMap = {
    ...map,
    [photoId]: { dataUrl, updatedAt: Date.now() },
  };
  const result = writePhotoMap(nextMap, prevCount);
  if (result.ok) {
    void idbSaveFieldPhoto(photoId, dataUrl);
  }
  return result;
}

export function saveFieldPhoto(photoId: string, dataUrl: string): boolean {
  return saveFieldPhotoWithStatus(photoId, dataUrl).ok;
}

export function getFieldPhoto(photoId?: string): string | null {
  if (!photoId) return null;
  const map = readPhotoMap();
  const found = map[photoId];
  return found && isValidFieldPhotoUrl(found.dataUrl) ? found.dataUrl : null;
}

export async function getFieldPhotoAsync(photoId?: string): Promise<string | null> {
  if (!photoId) return null;
  const local = getFieldPhoto(photoId);
  if (local) return local;
  return idbGetFieldPhoto(photoId);
}

export function migrateFieldPhotoWithStatus(
  fromPhotoId: string,
  toPhotoId: string
): PhotoStorageResult {
  const map = readPhotoMap();
  const prevCount = Object.keys(map).length;
  if (!fromPhotoId || !toPhotoId || fromPhotoId === toPhotoId) {
    return {
      ok: false,
      error: 'ID foto sumber atau tujuan tidak valid.',
      count: prevCount,
      maxPhotos: MAX_STORED_PHOTOS,
    };
  }
  const existing = map[fromPhotoId];
  if (!existing || !isValidFieldPhotoUrl(existing.dataUrl)) {
    return {
      ok: false,
      error: 'Foto draf lokal tidak ditemukan pada penyimpanan perangkat.',
      count: prevCount,
      maxPhotos: MAX_STORED_PHOTOS,
    };
  }

  const nextMap: PhotoMap = { ...map };
  nextMap[toPhotoId] = { dataUrl: existing.dataUrl, updatedAt: Date.now() };
  delete nextMap[fromPhotoId];
  const result = writePhotoMap(nextMap, prevCount);
  if (result.ok) {
    void idbMigrateFieldPhoto(fromPhotoId, toPhotoId);
  }
  return result;
}

export function migrateFieldPhoto(fromPhotoId: string, toPhotoId: string): boolean {
  return migrateFieldPhotoWithStatus(fromPhotoId, toPhotoId).ok;
}

export function deleteFieldPhoto(photoId?: string): PhotoStorageResult {
  const map = readPhotoMap();
  const prevCount = Object.keys(map).length;
  if (photoId) {
    void idbDeleteFieldPhoto(photoId);
  }
  if (!photoId || !(photoId in map)) {
    return { ok: true, count: prevCount, maxPhotos: MAX_STORED_PHOTOS };
  }
  const nextMap: PhotoMap = { ...map };
  delete nextMap[photoId];
  return writePhotoMap(nextMap, prevCount);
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
