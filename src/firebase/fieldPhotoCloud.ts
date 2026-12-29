import { deleteObject, getDownloadURL, getStorage, ref, uploadString } from 'firebase/storage';
import { app } from './firebaseApp';
import { sanitizeDocId } from './blueprintValidation';

const storage = getStorage(app);

export const CLOUD_PHOTO_URL_RE = /^https:\/\/firebasestorage\.googleapis\.com\/.*$/;
export const CLOUD_PHOTO_PATH_RE =
  /^blocks\/[a-zA-Z0-9_-]+\/diagnostics\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/;

export type CloudPhotoUploadStatus = 'uploaded' | 'skipped' | 'storage_unavailable' | 'error';

export interface CloudPhotoUploadResult {
  status: CloudPhotoUploadStatus;
  storagePath?: string;
  downloadUrl?: string;
  error?: string;
}

export function isValidCloudPhotoUrl(url: unknown): url is string {
  return typeof url === 'string' && url.length <= 512 && CLOUD_PHOTO_URL_RE.test(url);
}

export function isValidCloudPhotoPath(path: unknown): path is string {
  return typeof path === 'string' && path.length <= 256 && CLOUD_PHOTO_PATH_RE.test(path);
}

function getExtensionFromDataUrl(dataUrl: string): 'jpg' | 'png' | 'webp' {
  if (dataUrl.startsWith('data:image/png;')) return 'png';
  if (dataUrl.startsWith('data:image/webp;')) return 'webp';
  return 'jpg';
}

function getContentTypeFromExt(ext: 'jpg' | 'png' | 'webp'): string {
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  return 'image/jpeg';
}

function isStorageUnavailableError(err: unknown): boolean {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    code === 'storage/unauthorized' ||
    code === 'storage/bucket-not-found' ||
    code === 'storage/project-not-found' ||
    code === 'storage/retry-limit-exceeded' ||
    msg.includes('storage/unauthorized') ||
    msg.includes('bucket-not-found')
  );
}

/**
 * Uploads a compressed diagnostic field photo to Firebase Storage under
 * `blocks/{blockId}/diagnostics/{diagId}.{ext}`. Fails gracefully without
 * blocking diagnostic record creation if Firebase Storage is offline or not yet enabled.
 */
export async function uploadDiagnosticPhotoToCloud(params: {
  blockId: string;
  diagId: string;
  dataUrl: string;
}): Promise<CloudPhotoUploadResult> {
  const safeBlockId = sanitizeDocId(params.blockId);
  const safeDiagId = sanitizeDocId(params.diagId);
  if (!safeBlockId || !safeDiagId || !params.dataUrl.startsWith('data:image/')) {
    return { status: 'skipped' };
  }

  const ext = getExtensionFromDataUrl(params.dataUrl);
  const storagePath = `blocks/${safeBlockId}/diagnostics/${safeDiagId}.${ext}`;
  const storageRef = ref(storage, storagePath);

  try {
    await uploadString(storageRef, params.dataUrl, 'data_url', {
      contentType: getContentTypeFromExt(ext),
      cacheControl: 'private, max-age=86400',
    });
    const downloadUrl = await getDownloadURL(storageRef);
    if (!isValidCloudPhotoUrl(downloadUrl)) {
      return { status: 'error', error: 'URL foto cloud tidak valid.' };
    }
    return {
      status: 'uploaded',
      storagePath,
      downloadUrl,
    };
  } catch (err) {
    if (isStorageUnavailableError(err)) {
      return {
        status: 'storage_unavailable',
        error: 'Firebase Storage belum aktif atau aturan akses storage.rules belum dipasang.',
      };
    }
    return {
      status: 'error',
      error: err instanceof Error ? err.message : 'Gagal mengunggah foto ke cloud.',
    };
  }
}

export async function deleteDiagnosticPhotoFromCloud(storagePath?: string): Promise<void> {
  if (!isValidCloudPhotoPath(storagePath)) return;
  try {
    await deleteObject(ref(storage, storagePath));
  } catch {
    // Best-effort cleanup; ignore missing object or unprovisioned Storage bucket
  }
}
