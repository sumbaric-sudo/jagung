import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAILS,
  db,
  ensureFirestoreNetworkEnabled,
  googleProvider,
  testConnection,
} from './firebaseApp';
import {
  handleFirestoreError,
  isFirestoreOfflineError,
  OperationType,
} from './firestoreErrors';

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  isFirebaseAdmin: boolean;
  firestoreOnline: boolean;
  authError: string;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<void>;
  signOutFirebase: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

function delayMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withTransientOfflineRetry<T>(task: () => Promise<T>): Promise<T> {
  const retryDelays = [0, 700, 1600];
  let lastError: unknown;

  for (let attempt = 0; attempt < retryDelays.length; attempt++) {
    if (retryDelays[attempt] > 0) {
      await delayMs(retryDelays[attempt]);
      await ensureFirestoreNetworkEnabled();
    }
    try {
      return await task();
    } catch (err) {
      lastError = err;
      const isOnlineNow = typeof navigator === 'undefined' || navigator.onLine !== false;
      if (!isOnlineNow || !isFirestoreOfflineError(err) || attempt === retryDelays.length - 1) {
        throw err;
      }
    }
  }
  throw lastError;
}

function formatAuthErrorMessage(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';

  if (code === 'auth/popup-closed-by-user') {
    return 'Jendela pendaftaran/masuk Google ditutup sebelum selesai. Silakan klik tombol lagi untuk melanjutkan.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Pop-up browser diblokir. Mohon izinkan pop-up untuk situs ini lalu coba masuk lagi.';
  }
  if (code === 'auth/cancelled-popup-request') {
    return 'Permintaan masuk sebelumnya dibatalkan. Silakan coba klik kembali.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Koneksi internet bermasalah saat menghubungi Google. Periksa jaringan Anda lalu coba lagi.';
  }

  return err instanceof Error ? err.message : 'Gagal masuk menggunakan akun Google.';
}

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [isFirebaseAdmin, setIsFirebaseAdmin] = useState(false);
  const [firestoreOnline, setFirestoreOnline] = useState(true);
  const [authError, setAuthError] = useState('');

  const pendingProfileSyncRef = useRef<{ user: User; resolvedAdmin: boolean } | null>(null);
  const firestoreOnlineRef = useRef(true);
  firestoreOnlineRef.current = firestoreOnline;

  const syncUserProfileDocs = useCallback(async (nextUser: User, resolvedAdmin: boolean) => {
    if (!nextUser.emailVerified) return;

    const displayName = (
      nextUser.displayName ||
      nextUser.email ||
      'Petani Jagung'
    ).slice(0, 120);

    const userDocRef = doc(db, 'users', nextUser.uid);
    let userSnapExists = false;
    try {
      const snap = await withTransientOfflineRetry(() => getDoc(userDocRef));
      userSnapExists = snap.exists();
    } catch (err) {
      if (isFirestoreOfflineError(err)) {
        pendingProfileSyncRef.current = { user: nextUser, resolvedAdmin };
        setFirestoreOnline(false);
        return;
      }
      handleFirestoreError(err, OperationType.GET, `users/${nextUser.uid}`);
    }

    try {
      if (!userSnapExists) {
        await withTransientOfflineRetry(() =>
          setDoc(userDocRef, {
            uid: nextUser.uid,
            displayName,
            role: resolvedAdmin ? 'researcher' : 'farmer',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      } else {
        await withTransientOfflineRetry(() =>
          updateDoc(userDocRef, {
            displayName,
            updatedAt: serverTimestamp(),
          })
        );
      }
    } catch (err) {
      if (isFirestoreOfflineError(err)) {
        pendingProfileSyncRef.current = { user: nextUser, resolvedAdmin };
        setFirestoreOnline(false);
        return;
      }
      handleFirestoreError(err, OperationType.WRITE, `users/${nextUser.uid}`);
    }

    if (nextUser.email) {
      const privateRef = doc(db, 'users', nextUser.uid, 'private', 'info');
      let privateExists = false;
      try {
        const pSnap = await withTransientOfflineRetry(() => getDoc(privateRef));
        privateExists = pSnap.exists();
      } catch (err) {
        if (isFirestoreOfflineError(err)) {
          pendingProfileSyncRef.current = { user: nextUser, resolvedAdmin };
          setFirestoreOnline(false);
          return;
        }
        handleFirestoreError(err, OperationType.GET, `users/${nextUser.uid}/private/info`);
      }

      if (!privateExists) {
        try {
          await withTransientOfflineRetry(() =>
            setDoc(privateRef, {
              uid: nextUser.uid,
              email: nextUser.email!.slice(0, 200),
              updatedAt: serverTimestamp(),
            })
          );
        } catch (err) {
          if (isFirestoreOfflineError(err)) {
            pendingProfileSyncRef.current = { user: nextUser, resolvedAdmin };
            setFirestoreOnline(false);
            return;
          }
          handleFirestoreError(
            err,
            OperationType.WRITE,
            `users/${nextUser.uid}/private/info`
          );
        }
      }
    }

    pendingProfileSyncRef.current = null;
    setFirestoreOnline(true);
    setAuthError('');
  }, []);

  useEffect(() => {
    let active = true;
    let retryTimerId: ReturnType<typeof setTimeout> | null = null;

    void testConnection().then((ok) => {
      if (active) setFirestoreOnline(ok);
    });

    const triggerPendingProfileSync = () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      if (!firestoreOnlineRef.current) {
        void testConnection({ force: true }).then((ok) => {
          if (active) setFirestoreOnline(ok);
        });
      }
      const pending = pendingProfileSyncRef.current;
      if (!pending) return;
      void (async () => {
        await ensureFirestoreNetworkEnabled();
        try {
          await syncUserProfileDocs(pending.user, pending.resolvedAdmin);
        } catch {
          // Will be retried on next focus or network recovery
        }
      })();
    };

    const handleVisibilityRecovery = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        triggerPendingProfileSync();
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('online', triggerPendingProfileSync);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityRecovery);
    }

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      if (retryTimerId) {
        clearTimeout(retryTimerId);
        retryTimerId = null;
      }
      setUser(nextUser);
      if (!nextUser) {
        pendingProfileSyncRef.current = null;
        setIsFirebaseAdmin(false);
        setAuthReady(true);
        return;
      }

      const emailLower = (nextUser.email ?? '').toLowerCase();
      const isBootstrapAdmin =
        Boolean(nextUser.emailVerified) &&
        BOOTSTRAPPED_ADMIN_EMAILS.includes(emailLower);

      if (isBootstrapAdmin) {
        setIsFirebaseAdmin(true);
      }

      try {
        await ensureFirestoreNetworkEnabled();

        let adminRegistryExists = false;
        try {
          const adminSnap = await withTransientOfflineRetry(() =>
            getDoc(doc(db, 'admins', nextUser.uid))
          );
          adminRegistryExists = adminSnap.exists();
        } catch (err) {
          if (!isFirestoreOfflineError(err)) {
            console.warn('Admin check notice:', err);
          }
        }

        const resolvedAdmin = isBootstrapAdmin || adminRegistryExists;
        if (active) {
          setIsFirebaseAdmin(resolvedAdmin);
          setAuthReady(true);
        }

        // Ensure user profile + isolated private PII doc exist when email is verified
        if (nextUser.emailVerified) {
          await syncUserProfileDocs(nextUser, resolvedAdmin);
          if (active && pendingProfileSyncRef.current) {
            retryTimerId = setTimeout(() => {
              triggerPendingProfileSync();
            }, 10000);
          }
        }
      } catch (err) {
        if (!isFirestoreOfflineError(err)) {
          setAuthError(
            err instanceof Error ? err.message : 'Gagal menyiapkan profil akun Google Anda.'
          );
        } else {
          setFirestoreOnline(false);
        }
      } finally {
        if (active) setAuthReady(true);
      }
    });

    return () => {
      active = false;
      if (retryTimerId) clearTimeout(retryTimerId);
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', triggerPendingProfileSync);
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityRecovery);
      }
      unsubscribe();
    };
  }, [syncUserProfileDocs]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError('');
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(formatAuthErrorMessage(err));
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOutFirebase = useCallback(async () => {
    setAuthError('');
    await signOut(auth);
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError('');
  }, []);

  return (
    <FirebaseContext.Provider
      value={{
        user,
        authReady,
        signingIn,
        isFirebaseAdmin,
        firestoreOnline,
        authError,
        clearAuthError,
        signInWithGoogle,
        signOutFirebase,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
};

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase must be used inside FirebaseProvider');
  }
  return ctx;
}
