import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  KeyRound,
  ShieldCheck,
  ShieldX,
  UserCheck,
  UserX,
} from 'lucide-react';
import {
  fetchAdminDirectoryUsers,
  fetchUserPrivateEmailsBatch,
  grantCoAdminInFirestore,
  revokeCoAdminInFirestore,
  updateUserAccessStatusInFirestore,
  type AdminDirectoryUser,
  type UserAccessStatus,
} from '../../firebase/firestoreSync';
import { auth } from '../../firebase/firebaseApp';
import { formatUserFacingFirestoreError } from '../../firebase/firestoreErrors';
import { paginateItems } from '../../utils/researchAnalyticsEngine';

const DIRECTORY_PAGE_SIZE = 25;

interface AdminAccessSecurityPanelProps {
  researcherToken?: string | null;
  currentUserUid?: string;
  isFirebaseAdmin?: boolean;
  onNotify?: (message: string) => void;
  onResearcherTokenRotated?: (token: string) => void;
}

export const AdminAccessSecurityPanel: React.FC<AdminAccessSecurityPanelProps> = ({
  researcherToken,
  currentUserUid,
  isFirebaseAdmin = false,
  onNotify,
  onResearcherTokenRotated,
}) => {
  const [showSecurityPanel, setShowSecurityPanel] = useState(false);
  const [authServerMode, setAuthServerMode] = useState<
    'env' | 'firestore' | 'claimed' | 'unconfigured' | 'static'
  >('firestore');
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmNewPwd, setConfirmNewPwd] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdFeedback, setPwdFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [directoryUsers, setDirectoryUsers] = useState<AdminDirectoryUser[]>([]);
  const [directoryTruncated, setDirectoryTruncated] = useState(false);
  const [directorySearch, setDirectorySearch] = useState('');
  const [directoryStatusFilter, setDirectoryStatusFilter] = useState<'all' | UserAccessStatus>('all');
  const [directoryPage, setDirectoryPage] = useState(1);
  const [directoryEmailMap, setDirectoryEmailMap] = useState<Record<string, string>>({});
  const [directoryLoading, setDirectoryLoading] = useState(false);
  const [directoryLoadedOnce, setDirectoryLoadedOnce] = useState(false);
  const [directoryError, setDirectoryError] = useState('');
  const [adminMutatingUid, setAdminMutatingUid] = useState<string | null>(null);

  useEffect(() => {
    if (!isFirebaseAdmin || directoryLoadedOnce) return;
    let cancelled = false;
    setDirectoryLoading(true);
    fetchAdminDirectoryUsers()
      .then((res) => {
        if (cancelled) return;
        setDirectoryUsers(res.users);
        setDirectoryTruncated(res.truncated);
        setDirectoryLoadedOnce(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setDirectoryError(
          formatUserFacingFirestoreError(err, 'Gagal memuat daftar pengguna cloud.')
        );
      })
      .finally(() => {
        if (!cancelled) setDirectoryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isFirebaseAdmin, directoryLoadedOnce]);

  useEffect(() => {
    if (!showSecurityPanel) return;
    let cancelled = false;
    const loadAuthStatus = async () => {
      try {
        const headers: Record<string, string> = {};
        if (auth.currentUser) {
          const idToken = await auth.currentUser.getIdToken();
          headers.Authorization = `Bearer ${idToken}`;
        }
        const res = await fetch('/api/researcher-auth/status', { headers });
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) {
          throw new Error('static');
        }
        const data = await res.json();
        if (!cancelled && data?.mode) setAuthServerMode(data.mode);
      } catch {
        if (!cancelled) setAuthServerMode('static');
      }
    };
    void loadAuthStatus();

    if (isFirebaseAdmin && !directoryLoadedOnce) {
      setDirectoryLoading(true);
      setDirectoryError('');
      fetchAdminDirectoryUsers()
        .then((res) => {
          setDirectoryUsers(res.users);
          setDirectoryTruncated(res.truncated);
          setDirectoryLoadedOnce(true);
        })
        .catch((err) => {
          setDirectoryError(
            formatUserFacingFirestoreError(err, 'Gagal memuat daftar pengguna cloud.')
          );
        })
        .finally(() => setDirectoryLoading(false));
    }
    return () => {
      cancelled = true;
    };
  }, [showSecurityPanel, isFirebaseAdmin, directoryLoadedOnce]);

  const handleChangeResearcherPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdFeedback(null);
    if (!researcherToken) {
      setPwdFeedback({ type: 'err', text: 'Sesi peneliti tidak memiliki token aktif.' });
      return;
    }
    if (newPwd.trim().length < 8) {
      setPwdFeedback({ type: 'err', text: 'Password baru minimal 8 karakter.' });
      return;
    }
    if (newPwd !== confirmNewPwd) {
      setPwdFeedback({ type: 'err', text: 'Konfirmasi password baru tidak cocok.' });
      return;
    }
    setPwdSaving(true);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${researcherToken}`,
      };
      if (auth.currentUser) {
        const idToken = await auth.currentUser.getIdToken();
        headers['X-Firebase-Id-Token'] = idToken;
      }
      const res = await fetch('/api/researcher-auth/change-password', {
        method: 'POST',
        headers,
        body: JSON.stringify({ currentPassword: currentPwd, newPassword: newPwd }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPwdFeedback({ type: 'err', text: data?.error || 'Gagal mengganti password peneliti.' });
        return;
      }
      if (typeof data?.token === 'string' && data.token) {
        onResearcherTokenRotated?.(data.token);
      }
      setCurrentPwd('');
      setNewPwd('');
      setConfirmNewPwd('');
      setPwdFeedback({
        type: 'ok',
        text: 'Password peneliti diperbarui di Cloud Firestore. Seluruh sesi lama di perangkat lain otomatis kedaluwarsa.',
      });
      onNotify?.('Password peneliti diperbarui di Cloud Firestore.');
    } catch {
      setPwdFeedback({ type: 'err', text: 'Gagal menghubungi server autentikasi.' });
    } finally {
      setPwdSaving(false);
    }
  };

  const handleToggleCoAdmin = async (target: AdminDirectoryUser, grant: boolean) => {
    setAdminMutatingUid(target.uid);
    setDirectoryError('');
    try {
      if (grant) {
        let resolvedEmail = target.email || directoryEmailMap[target.uid] || '';
        if (!resolvedEmail) {
          const fetched = await fetchUserPrivateEmailsBatch([target.uid]);
          resolvedEmail = fetched[target.uid] || '';
          if (resolvedEmail) {
            setDirectoryEmailMap((prev) => ({ ...prev, [target.uid]: resolvedEmail }));
          }
        }
        await grantCoAdminInFirestore(target.uid, resolvedEmail, currentUserUid || 'owner');
        onNotify?.(`Akses Co-Admin diberikan kepada ${target.displayName}.`);
      } else {
        await revokeCoAdminInFirestore(target.uid);
        onNotify?.(`Akses Co-Admin dicabut dari ${target.displayName}.`);
      }
      const updated = await fetchAdminDirectoryUsers();
      setDirectoryUsers(updated.users);
      setDirectoryTruncated(updated.truncated);
    } catch (err) {
      const asError = err instanceof Error ? err : new Error(String(err));
      setDirectoryError(
        formatUserFacingFirestoreError(asError, 'Gagal memperbarui izin Co-Admin di Firestore.')
      );
    } finally {
      setAdminMutatingUid(null);
    }
  };

  const handleUpdateAccessStatus = async (
    target: AdminDirectoryUser,
    nextStatus: UserAccessStatus
  ) => {
    setAdminMutatingUid(target.uid);
    setDirectoryError('');
    try {
      await updateUserAccessStatusInFirestore(target.uid, nextStatus);
      const label =
        nextStatus === 'approved'
          ? `Akun ${target.displayName} disetujui dan kini dapat menggunakan aplikasi.`
          : nextStatus === 'rejected'
            ? `Akses akun ${target.displayName} ditolak/dicabut.`
            : `Status akun ${target.displayName} dikembalikan ke menunggu persetujuan.`;
      onNotify?.(label);
      const updated = await fetchAdminDirectoryUsers();
      setDirectoryUsers(updated.users);
      setDirectoryTruncated(updated.truncated);
      setDirectoryLoadedOnce(true);
    } catch (err) {
      const asError = err instanceof Error ? err : new Error(String(err));
      setDirectoryError(
        formatUserFacingFirestoreError(asError, 'Gagal memperbarui status izin pengguna di Firestore.')
      );
    } finally {
      setAdminMutatingUid(null);
    }
  };

  const directoryStatusCounts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const u of directoryUsers) {
      if (u.isAdmin || u.accessStatus === 'approved') approved += 1;
      else if (u.accessStatus === 'rejected') rejected += 1;
      else pending += 1;
    }
    return { total: directoryUsers.length, pending, approved, rejected };
  }, [directoryUsers]);

  const filteredDirectoryUsers = useMemo(() => {
    const q = directorySearch.trim().toLowerCase();
    return directoryUsers.filter((u) => {
      if (directoryStatusFilter !== 'all') {
        const effectiveStatus: UserAccessStatus = u.isAdmin ? 'approved' : u.accessStatus;
        if (effectiveStatus !== directoryStatusFilter) return false;
      }
      if (!q) return true;
      const resolvedEmail = (directoryEmailMap[u.uid] || u.email || '').toLowerCase();
      return (
        u.displayName.toLowerCase().includes(q) ||
        resolvedEmail.includes(q) ||
        u.uid.toLowerCase().includes(q)
      );
    });
  }, [directoryUsers, directorySearch, directoryStatusFilter, directoryEmailMap]);

  useEffect(() => {
    setDirectoryPage(1);
  }, [directorySearch, directoryStatusFilter, directoryUsers.length]);

  const pagedDirectoryUsers = useMemo(
    () => paginateItems(filteredDirectoryUsers, directoryPage, DIRECTORY_PAGE_SIZE),
    [filteredDirectoryUsers, directoryPage]
  );

  useEffect(() => {
    if (!showSecurityPanel || !isFirebaseAdmin) return;
    const missingUids = pagedDirectoryUsers.items
      .filter((u) => !u.email && !(u.uid in directoryEmailMap))
      .map((u) => u.uid);
    if (missingUids.length === 0) return;

    let cancelled = false;
    void fetchUserPrivateEmailsBatch(missingUids)
      .then((batch) => {
        if (cancelled) return;
        setDirectoryEmailMap((prev) => ({ ...prev, ...batch }));
      })
      .catch(() => {
        // Non-fatal: UID stays visible as fallback
      });
    return () => {
      cancelled = true;
    };
  }, [showSecurityPanel, isFirebaseAdmin, pagedDirectoryUsers.items, directoryEmailMap]);

  return (
    <section className="no-print bg-tp-surface rounded-2xl border border-tp-border overflow-hidden">
      <button
        type="button"
        onClick={() => setShowSecurityPanel((v) => !v)}
        aria-expanded={showSecurityPanel}
        className="w-full px-3.5 sm:px-5 py-3 sm:py-3.5 flex items-center justify-between gap-2.5 bg-tp-note hover:bg-tp-note text-left transition-colors min-w-0"
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5 text-tp-primary-text shrink-0" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <div className="text-sm sm:text-base font-extrabold text-tp-ink leading-snug flex flex-wrap items-center gap-2">
              <span>Keamanan &amp; Manajemen Akses Pengguna</span>
              {directoryStatusCounts.pending > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-tp-accent-soft border border-tp-accent-border text-tp-accent-text tabular-nums">
                  <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>{directoryStatusCounts.pending} Menunggu Izin</span>
                </span>
              )}
            </div>
            <div className="text-[11px] sm:text-xs text-tp-muted truncate">
              Persetujuan akun baru, password peneliti &amp; izin Co-Admin cloud
            </div>
          </div>
        </div>
        {showSecurityPanel ? (
          <ChevronUp className="w-5 h-5 text-tp-muted shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-5 h-5 text-tp-muted shrink-0" aria-hidden="true" />
        )}
      </button>

      {showSecurityPanel && (
        <div className="p-3.5 sm:p-5 border-t border-tp-border grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 [&>div]:min-w-0">
          {/* Password Change Card */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-extrabold text-tp-ink">
              <KeyRound className="w-4 h-4 text-tp-primary-text" aria-hidden="true" />
              <span>Ubah Password Peneliti / Owner</span>
            </div>

            {authServerMode === 'static' ? (
              <div className="p-4 rounded-xl bg-tp-primary-soft border border-tp-primary-border text-xs text-tp-primary-text leading-relaxed">
                <strong>Mode Hosting Statis Cloud Aktif:</strong> Keamanan Mode Peneliti dilindungi langsung oleh akun Google Admin &amp; aturan Firestore (<span className="font-mono">/admins</span>) di sebelah kanan tanpa memerlukan server berbayar.
              </div>
            ) : authServerMode === 'env' ? (
              <div className="p-4 rounded-xl bg-tp-accent-soft border border-tp-accent-border text-xs text-tp-accent-text leading-relaxed">
                Password peneliti saat ini dikunci oleh variabel lingkungan server (<span className="font-mono">RESEARCHER_PASSWORD</span>). Ubah langsung melalui pengaturan environment server.
              </div>
            ) : (
              <form onSubmit={handleChangeResearcherPassword} className="space-y-3">
                <div>
                  <label htmlFor="res-pwd-cur" className="block text-xs font-bold text-tp-ink mb-1">
                    Password Saat Ini
                  </label>
                  <input
                    id="res-pwd-cur"
                    type="password"
                    value={currentPwd}
                    onChange={(e) => setCurrentPwd(e.target.value)}
                    required
                    className="w-full min-h-[44px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm text-tp-ink"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label htmlFor="res-pwd-new" className="block text-xs font-bold text-tp-ink mb-1">
                      Password Baru (min. 8)
                    </label>
                    <input
                      id="res-pwd-new"
                      type="password"
                      minLength={8}
                      value={newPwd}
                      onChange={(e) => setNewPwd(e.target.value)}
                      required
                      className="w-full min-h-[44px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm text-tp-ink"
                    />
                  </div>
                  <div>
                    <label htmlFor="res-pwd-conf" className="block text-xs font-bold text-tp-ink mb-1">
                      Konfirmasi Password Baru
                    </label>
                    <input
                      id="res-pwd-conf"
                      type="password"
                      value={confirmNewPwd}
                      onChange={(e) => setConfirmNewPwd(e.target.value)}
                      required
                      className="w-full min-h-[44px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm text-tp-ink"
                    />
                  </div>
                </div>
                {pwdFeedback && (
                  <div
                    role="alert"
                    className={`p-3 rounded-xl text-xs font-semibold border ${
                      pwdFeedback.type === 'ok'
                        ? 'bg-tp-primary-soft border-tp-primary-border text-tp-primary-text'
                        : 'bg-tp-danger-soft border-tp-danger-border text-tp-danger-text'
                    }`}
                  >
                    {pwdFeedback.text}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={pwdSaving || !researcherToken}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-tp-primary hover:bg-tp-primary-hover disabled:opacity-50 text-white text-xs sm:text-sm font-bold transition-colors"
                >
                  {pwdSaving ? 'Menyimpan...' : 'Simpan Password Baru'}
                </button>
              </form>
            )}
          </div>

          {/* User Approval & Co-Admin Access Manager */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 text-sm font-extrabold text-tp-ink">
                <UserCheck className="w-4 h-4 text-tp-primary-text" aria-hidden="true" />
                <span>Persetujuan Akun &amp; Co-Admin Cloud</span>
              </div>
              {isFirebaseAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setDirectoryLoading(true);
                    setDirectoryError('');
                    fetchAdminDirectoryUsers()
                      .then((res) => {
                        setDirectoryUsers(res.users);
                        setDirectoryTruncated(res.truncated);
                        setDirectoryLoadedOnce(true);
                      })
                      .catch((err) =>
                        setDirectoryError(
                          formatUserFacingFirestoreError(err, 'Gagal memuat daftar pengguna.')
                        )
                      )
                      .finally(() => setDirectoryLoading(false));
                  }}
                  className="text-xs font-bold text-tp-primary-text underline"
                >
                  Segarkan Daftar
                </button>
              )}
            </div>

            {!isFirebaseAdmin ? (
              <div className="p-4 rounded-xl bg-tp-note border border-tp-border text-xs text-tp-muted leading-relaxed">
                Hanya Owner Utama atau Co-Admin yang terdaftar di Firestore (<span className="font-mono">/admins</span>) yang dapat menyetujui akun baru atau mengelola hak akses Co-Admin cloud.
              </div>
            ) : directoryLoading ? (
              <div className="p-4 rounded-xl bg-tp-note text-xs text-tp-muted">
                Memuat seluruh daftar pengguna terdaftar dari cloud...
              </div>
            ) : directoryError ? (
              <div className="p-3 rounded-xl bg-tp-danger-soft border border-tp-danger-border text-xs font-semibold text-tp-danger-text">
                {directoryError}
              </div>
            ) : directoryUsers.length === 0 ? (
              <div className="p-4 rounded-xl bg-tp-note text-xs text-tp-muted">
                Belum ada akun Google lain yang tercatat pada koleksi pengguna cloud.
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: `Semua (${directoryStatusCounts.total})` },
                      { id: 'pending', label: `Menunggu (${directoryStatusCounts.pending})` },
                      { id: 'approved', label: `Disetujui (${directoryStatusCounts.approved})` },
                      { id: 'rejected', label: `Ditolak (${directoryStatusCounts.rejected})` },
                    ] as Array<{ id: 'all' | UserAccessStatus; label: string }>
                  ).map((tab) => {
                    const active = directoryStatusFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setDirectoryStatusFilter(tab.id)}
                        className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] font-bold tabular-nums transition-colors ${
                          active
                            ? 'bg-tp-primary text-white border-tp-primary'
                            : tab.id === 'pending' && directoryStatusCounts.pending > 0
                              ? 'bg-tp-accent-soft border-tp-accent-border text-tp-accent-text hover:bg-tp-accent-soft/80'
                              : 'bg-tp-surface border-tp-border text-tp-muted hover:text-tp-ink'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <input
                    type="search"
                    value={directorySearch}
                    onChange={(e) => setDirectorySearch(e.target.value)}
                    placeholder="Cari nama, email, atau UID..."
                    aria-label="Cari akun Co-Admin atau petani"
                    className="flex-1 min-h-[40px] px-3 rounded-xl border border-tp-border-strong text-xs bg-tp-surface text-tp-ink"
                  />
                  <span className="text-[11px] font-semibold text-tp-muted shrink-0 tabular-nums">
                    {pagedDirectoryUsers.items.length} / {filteredDirectoryUsers.length} akun
                  </span>
                </div>
                {directoryTruncated && (
                  <div className="p-2.5 rounded-xl bg-tp-accent-soft border border-tp-accent-border text-[11px] font-semibold text-tp-accent-text">
                    Daftar mencapai batas pemuatan halaman maksimum. Sebagian akun di luar batas belum ditampilkan.
                  </div>
                )}
                <div className="divide-y divide-tp-border border border-tp-border rounded-xl max-h-80 overflow-y-auto">
                  {pagedDirectoryUsers.items.length === 0 ? (
                    <div className="p-4 text-xs text-tp-muted text-center">
                      Tidak ada akun yang cocok dengan filter saat ini.
                    </div>
                  ) : (
                    pagedDirectoryUsers.items.map((u) => {
                      const isSelf = Boolean(currentUserUid && u.uid === currentUserUid);
                      const lockedAdmin = u.isBootstrapped || isSelf;
                      const resolvedEmail = directoryEmailMap[u.uid] || u.email || '';
                      const effectiveStatus: UserAccessStatus = u.isAdmin
                        ? 'approved'
                        : u.accessStatus;
                      const isBusy = adminMutatingUid === u.uid;
                      return (
                        <div
                          key={u.uid}
                          className="px-3.5 py-3 flex flex-col gap-2 text-xs"
                        >
                          <div className="flex items-start justify-between gap-2 min-w-0">
                            <div className="min-w-0 flex-1">
                              <div className="font-bold text-tp-ink break-words">
                                {u.displayName}{' '}
                                {u.isBootstrapped && (
                                  <span className="text-[10px] font-extrabold text-tp-primary-text">
                                    (Owner Utama)
                                  </span>
                                )}
                                {isSelf && !u.isBootstrapped && (
                                  <span className="text-[10px] font-bold text-tp-muted">(Anda)</span>
                                )}
                              </div>
                              <div className="text-tp-muted font-mono text-[11px] truncate">
                                {resolvedEmail || u.uid}
                              </div>
                            </div>

                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold shrink-0 ${
                                u.isAdmin
                                  ? 'bg-tp-primary-soft border-tp-primary-border text-tp-primary-text'
                                  : effectiveStatus === 'approved'
                                    ? 'bg-tp-primary-soft border-tp-primary-border text-tp-primary-text'
                                    : effectiveStatus === 'rejected'
                                      ? 'bg-tp-danger-soft border-tp-danger-border text-tp-danger-text'
                                      : 'bg-tp-accent-soft border-tp-accent-border text-tp-accent-text'
                              }`}
                            >
                              {u.isAdmin ? (
                                <>
                                  <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                                  <span>{u.isBootstrapped ? 'Owner' : 'Co-Admin'}</span>
                                </>
                              ) : effectiveStatus === 'approved' ? (
                                <>
                                  <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                  <span>Disetujui</span>
                                </>
                              ) : effectiveStatus === 'rejected' ? (
                                <>
                                  <ShieldX className="w-3 h-3" aria-hidden="true" />
                                  <span>Ditolak</span>
                                </>
                              ) : (
                                <>
                                  <Clock className="w-3 h-3" aria-hidden="true" />
                                  <span>Menunggu</span>
                                </>
                              )}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {u.isAdmin ? (
                              <button
                                type="button"
                                disabled={lockedAdmin || isBusy}
                                onClick={() => void handleToggleCoAdmin(u, false)}
                                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-tp-danger-border bg-tp-danger-soft hover:bg-tp-danger-soft/80 disabled:opacity-45 text-tp-danger-text font-bold flex items-center justify-center gap-1 shrink-0"
                              >
                                <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>
                                  {lockedAdmin
                                    ? 'Admin Permanen'
                                    : isBusy
                                      ? 'Memproses...'
                                      : 'Cabut Co-Admin'}
                                </span>
                              </button>
                            ) : (
                              <>
                                {effectiveStatus !== 'approved' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleUpdateAccessStatus(u, 'approved')}
                                    className="min-h-[34px] px-2.5 py-1 rounded-lg bg-tp-primary hover:bg-tp-primary-hover disabled:opacity-45 text-white font-bold flex items-center justify-center gap-1 shrink-0 transition-colors"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>{isBusy ? 'Memproses...' : 'Setujui'}</span>
                                  </button>
                                )}
                                {effectiveStatus === 'pending' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleUpdateAccessStatus(u, 'rejected')}
                                    className="min-h-[34px] px-2.5 py-1 rounded-lg border border-tp-danger-border bg-tp-danger-soft hover:bg-tp-danger-soft/80 disabled:opacity-45 text-tp-danger-text font-bold flex items-center justify-center gap-1 shrink-0"
                                  >
                                    <ShieldX className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Tolak</span>
                                  </button>
                                )}
                                {effectiveStatus === 'approved' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleUpdateAccessStatus(u, 'rejected')}
                                    className="min-h-[34px] px-2.5 py-1 rounded-lg border border-tp-danger-border bg-tp-danger-soft hover:bg-tp-danger-soft/80 disabled:opacity-45 text-tp-danger-text font-bold flex items-center justify-center gap-1 shrink-0"
                                  >
                                    <ShieldX className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>{isBusy ? 'Memproses...' : 'Cabut Izin'}</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleToggleCoAdmin(u, true)}
                                  className="min-h-[34px] px-2.5 py-1 rounded-lg border border-tp-primary-border bg-tp-primary-soft hover:bg-tp-primary hover:text-white disabled:opacity-45 text-tp-primary-text font-bold flex items-center justify-center gap-1 shrink-0 transition-colors"
                                >
                                  <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>
                                    {isBusy ? 'Memproses...' : 'Jadikan Co-Admin'}
                                  </span>
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
                {pagedDirectoryUsers.totalPages > 1 && (
                  <div className="flex items-center justify-between text-[11px] text-tp-muted">
                    <span className="tabular-nums">
                      Halaman {pagedDirectoryUsers.page}/{pagedDirectoryUsers.totalPages}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={pagedDirectoryUsers.page <= 1}
                        onClick={() => setDirectoryPage((p) => Math.max(1, p - 1))}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg border border-tp-border-strong bg-tp-surface disabled:opacity-40 font-bold text-tp-ink"
                      >
                        Prev
                      </button>
                      <button
                        type="button"
                        disabled={pagedDirectoryUsers.page >= pagedDirectoryUsers.totalPages}
                        onClick={() =>
                          setDirectoryPage((p) =>
                            Math.min(pagedDirectoryUsers.totalPages, p + 1)
                          )
                        }
                        className="min-h-[34px] px-2.5 py-1 rounded-lg border border-tp-border-strong bg-tp-surface disabled:opacity-40 font-bold text-tp-ink"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
