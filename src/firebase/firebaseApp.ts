import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const app = initializeApp(firebaseConfig);

function createResilientFirestore(): Firestore {
  const databaseId = firebaseConfig.firestoreDatabaseId;
  // Use memoryLocalCache + experimentalForceLongPolling:
  // 1) Avoids Firestore JS SDK IndexedDB multi-tab watch-target corruption (ID: ca9 / b815)
  //    on Safari/WebKit and preview reloads.
  // 2) This app uses one-shot Firestore reads/writes (no onSnapshot listeners); forcing
  //    long-polling avoids WebChannel streaming handshake failures (code=unavailable)
  //    behind preview iframes, corporate proxies, and flaky mobile networks.
  // 3) Offline-first persistence & pending write queueing are already handled by useFarmStore localStorage + outbox.
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        localCache: memoryLocalCache(),
      },
      databaseId
    );
  } catch {
    return getFirestore(app, databaseId);
  }
}

export const db = createResilientFirestore();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const BOOTSTRAPPED_ADMIN_EMAIL = 'febriadrianto7@gmail.com';
export const BOOTSTRAPPED_ADMIN_EMAILS = [
  'febriadrianto7@gmail.com',
  'febri.whae29@gmail.com',
];

export async function ensureFirestoreNetworkEnabled(): Promise<void> {
  // Firestore network stays enabled by default (disableNetwork is never called).
  // Avoiding redundant enableNetwork(db) calls prevents concurrent watch-stream resets.
  return;
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isTransientOfflineError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code).toLowerCase()
      : '';
  return (
    code === 'unavailable' ||
    msg.includes('the client is offline') ||
    msg.includes('unavailable') ||
    msg.includes('failed to fetch') ||
    msg.includes('networkerror')
  );
}

let startupConnectionPromise: Promise<boolean> | null = null;

export function testConnection(options?: { force?: boolean }): Promise<boolean> {
  if (!options?.force && startupConnectionPromise) {
    return startupConnectionPromise;
  }

  const isBrowserOffline = () =>
    typeof navigator !== 'undefined' && navigator.onLine === false;

  if (isBrowserOffline()) {
    startupConnectionPromise = null;
    return Promise.resolve(false);
  }

  const clearIfCurrent = (target: Promise<boolean>) => {
    if (startupConnectionPromise === target) {
      startupConnectionPromise = null;
    }
  };

  let probeRef: Promise<boolean> | null = null;
  const probe = (async () => {
    const retryDelays = [0, 800, 1800];
    for (let attempt = 0; attempt < retryDelays.length; attempt++) {
      if (retryDelays[attempt] > 0) {
        await waitMs(retryDelays[attempt]);
        if (isBrowserOffline()) {
          if (probeRef) clearIfCurrent(probeRef);
          return false;
        }
      }
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
        return true;
      } catch (error) {
        if (!isTransientOfflineError(error)) {
          // Non-network errors (e.g. permission-denied on default-deny test doc) confirm server reachability
          return true;
        }
        if (isBrowserOffline()) {
          if (probeRef) clearIfCurrent(probeRef);
          return false;
        }
        if (attempt === retryDelays.length - 1) {
          if (probeRef) clearIfCurrent(probeRef);
          if (error instanceof Error && error.message.includes('the client is offline')) {
            console.error('Please check your Firebase configuration.');
          }
          return false;
        }
      }
    }
    if (probeRef) clearIfCurrent(probeRef);
    return false;
  })();

  probeRef = probe;
  startupConnectionPromise = probe;
  return probe;
}
