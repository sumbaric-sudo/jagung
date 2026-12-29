const IDB_NAME = 'jagung_pintar_field_photos_v1';
const IDB_VERSION = 1;
const IDB_STORE = 'photos';
const SAFE_DATA_URL_RE = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

interface IdbPhotoEntry {
  id: string;
  dataUrl: string;
  updatedAt: number;
}

function openPhotoDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || typeof window.indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function isSafeDataUrl(url: unknown): url is string {
  return typeof url === 'string' && url.length <= 1_400_000 && SAFE_DATA_URL_RE.test(url);
}

export async function idbSaveFieldPhoto(photoId: string, dataUrl: string): Promise<boolean> {
  if (!photoId || !isSafeDataUrl(dataUrl)) return false;
  const db = await openPhotoDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const entry: IdbPhotoEntry = { id: photoId, dataUrl, updatedAt: Date.now() };
      store.put(entry);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
      tx.onabort = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function idbGetFieldPhoto(photoId: string): Promise<string | null> {
  if (!photoId) return null;
  const db = await openPhotoDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(photoId);
      req.onsuccess = () => {
        db.close();
        const entry = req.result as IdbPhotoEntry | undefined;
        resolve(entry && isSafeDataUrl(entry.dataUrl) ? entry.dataUrl : null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function idbDeleteFieldPhoto(photoId: string): Promise<boolean> {
  if (!photoId) return false;
  const db = await openPhotoDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(photoId);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function idbMigrateFieldPhoto(
  fromPhotoId: string,
  toPhotoId: string
): Promise<boolean> {
  if (!fromPhotoId || !toPhotoId || fromPhotoId === toPhotoId) return false;
  const dataUrl = await idbGetFieldPhoto(fromPhotoId);
  if (!dataUrl) return false;
  const saved = await idbSaveFieldPhoto(toPhotoId, dataUrl);
  if (!saved) return false;
  await idbDeleteFieldPhoto(fromPhotoId);
  return true;
}
