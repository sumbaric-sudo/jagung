import React, { useEffect, useState } from 'react';
import { Lock, Eye, EyeOff, ShieldCheck, X, KeyRound } from 'lucide-react';
import { auth } from '../firebase/firebaseApp';

interface AuthStatusResponse {
  mode: 'env' | 'claimed' | 'unconfigured';
  configured: boolean;
  authenticated: boolean;
}

interface ResearcherAuthModalProps {
  isOpen: boolean;
  userEmail?: string;
  isFirebaseAdmin?: boolean;
  onClose: () => void;
  onAuthenticated: (token: string) => void;
}

export const ResearcherAuthModal: React.FC<ResearcherAuthModalProps> = ({
  isOpen,
  userEmail = '',
  isFirebaseAdmin = false,
  onClose,
  onAuthenticated,
}) => {
  const [statusLoading, setStatusLoading] = useState(false);
  const [mode, setMode] = useState<'env' | 'claimed' | 'unconfigured' | 'firebase_admin_only'>('env');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setErrorMsg('');
    setStatusLoading(true);

    let cancelled = false;
    fetch('/api/researcher-auth/status')
      .then(async (res) => {
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) {
          throw new Error('static_host');
        }
        return (await res.json()) as AuthStatusResponse;
      })
      .then((data: AuthStatusResponse) => {
        if (!cancelled && data?.mode) {
          setMode(data.mode);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setMode('firebase_admin_only');
        }
      })
      .finally(() => {
        if (!cancelled) setStatusLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const isSetupMode = mode === 'unconfigured';
  const isStaticAdminMode = mode === 'firebase_admin_only';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (isStaticAdminMode) {
      if (!isFirebaseAdmin) {
        setErrorMsg(
          'Akses ditolak. Akun Google ini belum terdaftar sebagai Owner/Co-Admin pada daftar admin cloud (/admins).'
        );
        return;
      }
      onAuthenticated('firebase-admin-session');
      onClose();
      return;
    }

    if (isSetupMode) {
      if (!isFirebaseAdmin || !auth.currentUser) {
        setErrorMsg(
          'Hanya akun Google Owner terdaftar yang dapat mengatur password peneliti pertama kali.'
        );
        return;
      }
      if (password.trim().length < 8) {
        setErrorMsg('Password peneliti minimal 8 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Konfirmasi password tidak cocok.');
        return;
      }
    } else if (!password) {
      setErrorMsg('Masukkan password peneliti terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = isSetupMode
        ? '/api/researcher-auth/setup'
        : '/api/researcher-auth/login';
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (isSetupMode && auth.currentUser) {
        const idToken = await auth.currentUser.getIdToken();
        headers.Authorization = `Bearer ${idToken}`;
      }
      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok || !data?.token) {
        setErrorMsg(data?.error || 'Autentikasi gagal. Periksa kembali password Anda.');
        return;
      }
      onAuthenticated(data.token);
      onClose();
    } catch {
      setErrorMsg('Gagal menghubungi server autentikasi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="researcher-auth-title"
      className="fixed inset-0 z-50 bg-[#141815]/60 dark:bg-black/75 backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-4"
    >
      <div className="bg-[#FAFAF7] dark:bg-[#131914] w-full md:max-w-md rounded-t-3xl md:rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] overflow-hidden max-h-[92dvh] flex flex-col shadow-xl">
        <div className="md:hidden w-10 h-1 bg-[#D6D2C5] dark:bg-[#344438] rounded-md mx-auto mt-2 shrink-0" aria-hidden="true" />
        <div className="px-4 py-3 md:px-5 md:py-3.5 border-b border-[#E5E2D9] dark:border-[#27332A] bg-white dark:bg-[#161D17] flex items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#EEF4EA] dark:bg-[#142618] border border-[#1C5D24]/25 dark:border-[#2C5B35] flex items-center justify-center text-[#1C5D24] dark:text-[#6EE07E] shrink-0">
              {isSetupMode ? <KeyRound className="w-4 h-4 sm:w-5 sm:h-5" /> : <Lock className="w-4 h-4 sm:w-5 sm:h-5" />}
            </div>
            <div className="min-w-0">
              <h2 id="researcher-auth-title" className="font-display text-sm sm:text-base font-extrabold text-[#141815] dark:text-[#F1F5F1] break-words leading-snug">
                {isSetupMode
                  ? 'Buat Password Owner / Peneliti'
                  : isStaticAdminMode
                    ? 'Verifikasi Admin Peneliti (Cloud)'
                    : 'Akses Terkunci — Peneliti / Owner'}
              </h2>
              <p className="text-[11px] sm:text-xs text-[#57534E] dark:text-[#A4B2A6]">
                Melindungi kerahasiaan data panen &amp; kas antar-petani
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog password peneliti"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#57534E] dark:text-[#A4B2A6] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E] shrink-0 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 pb-[max(1rem,env(safe-area-inset-bottom))] overflow-y-auto space-y-3">
          {statusLoading ? (
            <div className="py-5 text-center text-xs sm:text-sm text-[#57534E] dark:text-[#A4B2A6]">
              Memeriksa status keamanan server...
            </div>
          ) : (
            <>
              <div className="rounded-xl bg-[#F4F3EE] dark:bg-[#1C251E] border border-[#E5E2D9] dark:border-[#27332A] p-3 text-xs text-[#57534E] dark:text-[#A4B2A6] leading-relaxed">
                {isStaticAdminMode ? (
                  isFirebaseAdmin ? (
                    <>
                      <strong className="text-[#1C5D24] dark:text-[#6EE07E] block mb-1 break-all">
                        Akun Admin Terverifikasi ({userEmail})
                      </strong>
                      Aplikasi berjalan pada mode hosting statis cloud. Hak akses Dasbor Peneliti diverifikasi langsung oleh aturan keamanan Firebase Firestore (<span className="font-mono">/admins</span>).
                    </>
                  ) : (
                    <>
                      <strong className="text-[#9B2226] dark:text-[#FCA5A5] block mb-1">
                        Khusus Akun Owner / Co-Admin Terdaftar
                      </strong>
                      Akun Google <span className="font-mono break-all">{userEmail || 'saat ini'}</span> bukan Admin Peneliti. Minta Owner Utama menambahkan akun Anda di panel Co-Admin agar dapat membuka Dasbor Peneliti.
                    </>
                  )
                ) : isSetupMode ? (
                  <>
                    <strong className="text-[#1C5D24] dark:text-[#6EE07E] block mb-1">
                      Pengaturan Awal Password Peneliti (Owner)
                    </strong>
                    Password peneliti belum dikonfigurasi pada server. Buat password owner sekarang agar tersimpan permanen di server dan melindungi seluruh data petani binaan.
                  </>
                ) : (
                  <>
                    Data semua petani binaan bersifat rahasia. Masukkan password Peneliti / Owner untuk membuka dasbor pemantauan lintas petani.
                    {mode === 'claimed' && (
                      <span className="block mt-1 text-[#1C5D24] dark:text-[#6EE07E] font-medium">
                        Password aktif tersimpan permanen di server dan dapat diubah setelah login.
                      </span>
                    )}
                  </>
                )}
              </div>

              {!isFirebaseAdmin && !isStaticAdminMode && (
                <div className="rounded-xl bg-[#FEF3C7] dark:bg-[#2B200B] border border-[#B45309]/50 dark:border-[#785315] p-3 text-xs text-[#78350F] dark:text-[#FCD34D] leading-relaxed break-words">
                  <strong>Catatan Izin Cloud Co-Admin:</strong> Akun Google{' '}
                  <span className="font-mono break-all">{userEmail || 'saat ini'}</span> belum terdaftar di daftar admin cloud (<span className="font-mono">/admins</span>). Anda tetap dapat membuka antarmuka peneliti, namun pembacaan penuh data seluruh petani di cloud memerlukan penambahan Co-Admin oleh Owner Utama.
                </div>
              )}

              {!isStaticAdminMode && (
                <>
                  <div>
                    <label
                      htmlFor="researcher-password-input"
                      className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1"
                    >
                      {isSetupMode ? 'Password Baru Peneliti (min. 8 karakter)' : 'Password Peneliti / Owner'}
                    </label>
                    <div className="relative">
                      <input
                        id="researcher-password-input"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoFocus
                        autoComplete={isSetupMode ? 'new-password' : 'current-password'}
                        placeholder="Masukkan password..."
                        className="w-full min-h-[48px] pl-3.5 pr-12 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-semibold text-[#141815] dark:text-[#F1F5F1]"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                        className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#57534E] dark:text-[#A4B2A6] hover:bg-[#F4F3EE] dark:hover:bg-[#243027]"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {isSetupMode && (
                    <div>
                      <label
                        htmlFor="researcher-password-confirm"
                        className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1"
                      >
                        Konfirmasi Password
                      </label>
                      <input
                        id="researcher-password-confirm"
                        type={showPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        autoComplete="new-password"
                        placeholder="Ulangi password..."
                        className="w-full min-h-[48px] px-3.5 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-semibold text-[#141815] dark:text-[#F1F5F1]"
                        required
                      />
                    </div>
                  )}
                </>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-[#FDECEC] dark:bg-[#2E1517] border border-[#9B2226] dark:border-[#7F292E] text-xs sm:text-sm font-semibold text-[#9B2226] dark:text-[#FCA5A5]"
                >
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[48px] px-4 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-semibold text-[#57534E] dark:text-[#A4B2A6] hover:bg-[#F4F3EE] dark:hover:bg-[#243027] transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting || ((isStaticAdminMode || isSetupMode) && !isFirebaseAdmin)}
                  className="flex-1 min-h-[48px] px-4 py-2 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] dark:bg-[#237A30] dark:hover:bg-[#2C933B] disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {submitting
                      ? 'Memverifikasi...'
                      : isStaticAdminMode
                        ? isFirebaseAdmin
                          ? 'Masuk Peneliti (Admin Google)'
                          : 'Akses Khusus Admin'
                        : isSetupMode
                          ? isFirebaseAdmin
                            ? 'Simpan & Masuk Peneliti'
                            : 'Setup Khusus Owner'
                          : 'Buka Akses Peneliti'}
                  </span>
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
};
