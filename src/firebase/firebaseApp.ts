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

const app = initializeApp(firebaseConfig);

function createResilientFirestore(): Firestore {
  const databaseId = firebaseConfig.firestoreDatabaseId;
  // Use memoryLocalCache + experimentalForceLongPolling:
  // 1) Avoids Firestore JS SDK IndexedDB multi-tab watch-target corruption (ID: ca9 / b815)
  //    on Safari/WebKit and preview reloads.
  // 2) Forced long polling avoids WebChannel stream resets on Cloud Run/iframe proxies and prevents false "client is offline" stalls.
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

let startupConnectionPromise: Promise<boolean> | null = null;

export function testConnection(): Promise<boolean> {
  if (!startupConnectionPromise) {
    startupConnectionPromise = (async () => {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
        return true;
      } catch (error) {
        if (error instanceof Error && error.message.includes('the client is offline')) {
          console.error('Please check your Firebase configuration.');
          return false;
        }
        // Other errors (e.g. permission-denied on default-deny test doc) confirm server reachability
        return true;
      }
    })();
  }
  return startupConnectionPromise;
}

void testConnection();
