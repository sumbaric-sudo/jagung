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

export type UserAccessStatus = 'pending' | 'approved' | 'rejected';

const ACCESS_CACHE_PREFIX = 'bpj_access_status_v1_';

function readCachedAccessStatus(uid: string): UserAccessStatus | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(`${ACCESS_CACHE_PREFIX}${uid}`);
    if (raw === 'approved' || raw === 'pending' || raw === 'rejected') return raw;
    return null;
  } catch {
    return null;
  }
}

function writeCachedAccessStatus(uid: string, status: UserAccessStatus): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(`${ACCESS_CACHE_PREFIX}${uid}`, status);
  } catch {
    // Non-fatal storage limitation
  }
}

function clearCachedAccessStatus(uid: string): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.removeItem(`${ACCESS_CACHE_PREFIX}${uid}`);
  } catch {
    // Non-fatal storage limitation
  }
}

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  isFirebaseAdmin: boolean;
  accessStatus: 'loading' | UserAccessStatus;
  checkingAccess: boolean;
  firestoreOnline: boolean;
  authError: string;
  clearAuthError: () => void;
  refreshAccessStatus: () => Promise<void>;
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
  const [accessStatus, setAccessStatus] = useState<'loading' | UserAccessStatus>('loading');
  const [checkingAccess, setCheckingAccess] = useState(false);
  const [firestoreOnline, setFirestoreOnline] = useState(true);
  const [authError, setAuthError] = useState('');

  const pendingProfileSyncRef = useRef<{ user: User; resolvedAdmin: boolean } | null>(null);
  const firestoreOnlineRef = useRef(true);
  firestoreOnlineRef.current = firestoreOnline;
  const userRef = useRef<User | null>(null);
  userRef.current = user;

  const syncUserProfileDocs = useCallback(
    async (nextUser: User, resolvedAdmin: boolean): Promise<UserAccessStatus | null> => {
      if (!nextUser.emailVerified) return null;

      const displayName = (
        nextUser.displayName ||
        nextUser.email ||
        'Petani Jagung'
      ).slice(0, 120);

      const userDocRef = doc(db, 'users', nextUser.uid);
      let userSnapExists = false;
      let existingAccessStatus: unknown;
      try {
        const snap = await withTransientOfflineRetry(() => getDoc(userDocRef));
        userSnapExists = snap.exists();
        if (userSnapExists) {
          existingAccessStatus = snap.data()?.accessStatus;
        }
      } catch (err) {
        if (isFirestoreOfflineError(err)) {
          pendingProfileSyncRef.current = { user: nextUser, resolvedAdmin };
          setFirestoreOnline(false);
          return null;
        }
        handleFirestoreError(err, OperationType.GET, `users/${nextUser.uid}`);
      }

      const resolvedStatus: UserAccessStatus = resolvedAdmin
        ? 'approved'
        : userSnapExists
          ? existingAccessStatus === 'approved' || existingAccessStatus === 'rejected'
            ? existingAccessStatus
            : 'pending'
          : 'pending';

      setAccessStatus(resolvedStatus);
      if (resolvedStatus === 'approved') {
        writeCachedAccessStatus(nextUser.uid, 'approved');
      } else {
        clearCachedAccessStatus(nextUser.uid);
      }

      try {
        if (!userSnapExists) {
          await withTransientOfflineRetry(() =>
            setDoc(userDocRef, {
              uid: nextUser.uid,
              displayName,
              role: resolvedAdmin ? 'researcher' : 'farmer',
              accessStatus: resolvedAdmin ? 'approved' : 'pending',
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
          return resolvedStatus;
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
            return resolvedStatus;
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
              return resolvedStatus;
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
      return resolvedStatus;
    },
    []
  );

  const checkAdminAndAccess = useCallback(
    async (targetUser: User): Promise<void> => {
      const emailLower = (targetUser.email ?? '').toLowerCase();
      const isBootstrapAdmin =
        Boolean(targetUser.emailVerified) &&
        BOOTSTRAPPED_ADMIN_EMAILS.includes(emailLower);

      await ensureFirestoreNetworkEnabled();

      let adminRegistryExists = false;
      try {
        const adminSnap = await withTransientOfflineRetry(() =>
          getDoc(doc(db, 'admins', targetUser.uid))
        );
        adminRegistryExists = adminSnap.exists();
      } catch (err) {
        if (!isFirestoreOfflineError(err)) {
          console.warn('Admin check notice:', err);
        }
      }

      const resolvedAdmin = isBootstrapAdmin || adminRegistryExists;
      setIsFirebaseAdmin(resolvedAdmin);

      if (resolvedAdmin) {
        setAccessStatus('approved');
        writeCachedAccessStatus(targetUser.uid, 'approved');
      }

      if (targetUser.emailVerified) {
        const resolvedStatus = await syncUserProfileDocs(targetUser, resolvedAdmin);
        if (!resolvedStatus && !resolvedAdmin) {
          const cached = readCachedAccessStatus(targetUser.uid);
          setAccessStatus(cached === 'approved' ? 'approved' : 'pending');
        }
      } else {
        setAccessStatus('pending');
      }
    },
    [syncUserProfileDocs]
  );

  const refreshAccessStatus = useCallback(async () => {
    const current = userRef.current;
    if (!current || !current.emailVerified) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setAuthError('Tidak ada koneksi internet. Hubungkan perangkat ke jaringan untuk memeriksa status izin.');
      return;
    }
    setCheckingAccess(true);
    setAuthError('');
    try {
      await checkAdminAndAccess(current);
    } catch (err) {
      if (isFirestoreOfflineError(err)) {
        setFirestoreOnline(false);
        setAuthError('Gagal terhubung ke server. Periksa koneksi internet Anda lalu coba lagi.');
      } else {
        setAuthError(
          err instanceof Error ? err.message : 'Gagal memeriksa status izin akun Anda.'
        );
      }
    } finally {
      setCheckingAccess(false);
    }
  }, [checkAdminAndAccess]);

  useEffect(() => {
    let active = true;
    let retryTimerId: ReturnType<typeof setTimeout> | null = null;
    let autoRetryAttempts = 0;
    const MAX_AUTO_RETRY_ATTEMPTS = 3;

    let scheduleAutoRetry: (delayMs?: number) => void = () => {};

    const triggerPendingProfileSync = () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      if (!firestoreOnlineRef.current) {
        void testConnection({ force: true }).then((ok) => {
          if (!active) return;
          setFirestoreOnline(ok);
          if (ok) {
            autoRetryAttempts = 0;
          } else {
            scheduleAutoRetry(12000);
          }
        });
      }
      const pending = pendingProfileSyncRef.current;
      if (!pending) return;
      void (async () => {
        await ensureFirestoreNetworkEnabled();
        try {
          await syncUserProfileDocs(pending.user, pending.resolvedAdmin);
          autoRetryAttempts = 0;
        } catch {
          scheduleAutoRetry(12000);
        }
      })();
    };

    scheduleAutoRetry = (delayMs = 8000) => {
      if (!active || retryTimerId || autoRetryAttempts >= MAX_AUTO_RETRY_ATTEMPTS) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      autoRetryAttempts += 1;
      retryTimerId = setTimeout(() => {
        retryTimerId = null;
        if (!active) return;
        triggerPendingProfileSync();
      }, delayMs);
    };

    void testConnection().then((ok) => {
      if (!active) return;
      setFirestoreOnline(ok);
      if (ok) {
        autoRetryAttempts = 0;
      } else {
        scheduleAutoRetry(8000);
      }
    });

    const handleVisibilityRecovery = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        autoRetryAttempts = 0;
        triggerPendingProfileSync();
      }
    };

    const handleOnlineRecovery = () => {
      autoRetryAttempts = 0;
      triggerPendingProfileSync();
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleOnlineRecovery);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityRecovery);
    }

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      if (retryTimerId) {
        clearTimeout(retryTimerId);
        retryTimerId = null;
      }
      autoRetryAttempts = 0;
      setUser(nextUser);
      if (!nextUser) {
        pendingProfileSyncRef.current = null;
        setIsFirebaseAdmin(false);
        setAccessStatus('loading');
        setAuthReady(true);
        return;
      }

      const emailLower = (nextUser.email ?? '').toLowerCase();
      const isBootstrapAdmin =
        Boolean(nextUser.emailVerified) &&
        BOOTSTRAPPED_ADMIN_EMAILS.includes(emailLower);

      if (isBootstrapAdmin) {
        setIsFirebaseAdmin(true);
        setAccessStatus('approved');
        writeCachedAccessStatus(nextUser.uid, 'approved');
      } else {
        setAccessStatus('loading');
      }

      const browserOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
      if (browserOffline) {
        if (nextUser.emailVerified) {
          pendingProfileSyncRef.current = { user: nextUser, resolvedAdmin: isBootstrapAdmin };
        }
        if (active) {
          const cached = readCachedAccessStatus(nextUser.uid);
          setAccessStatus(isBootstrapAdmin || cached === 'approved' ? 'approved' : 'pending');
          setFirestoreOnline(false);
          setAuthReady(true);
        }
        return;
      }

      try {
        await checkAdminAndAccess(nextUser);
        if (active && pendingProfileSyncRef.current) {
          scheduleAutoRetry(10000);
        }
      } catch (err) {
        if (!isFirestoreOfflineError(err)) {
          if (active && !isBootstrapAdmin) {
            setAccessStatus('pending');
          }
          setAuthError(
            err instanceof Error ? err.message : 'Gagal menyiapkan profil akun Google Anda.'
          );
        } else {
          if (nextUser.emailVerified && !pendingProfileSyncRef.current) {
            pendingProfileSyncRef.current = { user: nextUser, resolvedAdmin: isBootstrapAdmin };
          }
          const cached = readCachedAccessStatus(nextUser.uid);
          if (active) {
            setAccessStatus(isBootstrapAdmin || cached === 'approved' ? 'approved' : 'pending');
            setFirestoreOnline(false);
            scheduleAutoRetry(8000);
          }
        }
      } finally {
        if (active) setAuthReady(true);
      }
    });

    return () => {
      active = false;
      if (retryTimerId) clearTimeout(retryTimerId);
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', handleOnlineRecovery);
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityRecovery);
      }
      unsubscribe();
    };
  }, [syncUserProfileDocs, checkAdminAndAccess]);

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
    const uid = userRef.current?.uid;
    if (uid) clearCachedAccessStatus(uid);
    setAuthError('');
    setAccessStatus('loading');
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
        accessStatus,
        checkingAccess,
        firestoreOnline,
        authError,
        clearAuthError,
        refreshAccessStatus,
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
