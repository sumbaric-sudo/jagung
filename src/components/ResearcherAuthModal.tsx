import React, { useEffect, useState } from 'react';
import { Lock, Eye, EyeOff, ShieldCheck, X, KeyRound } from 'lucide-react';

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
  const [mode, setMode] = useState<'env' | 'claimed' | 'unconfigured'>('env');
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
      .then((res) => res.json())
      .then((data: AuthStatusResponse) => {
        if (!cancelled && data?.mode) {
          setMode(data.mode);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMsg('Tidak dapat terhubung ke layanan autentikasi server.');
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (isSetupMode) {
      if (password.trim().length < 6) {
        setErrorMsg('Password minimal 6 karakter.');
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
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
      className="fixed inset-0 z-50 bg-[#141815]/60 backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-4"
    >
      <div className="bg-[#FAFAF7] w-full md:max-w-md rounded-t-3xl md:rounded-2xl border border-[#E5E2D9] overflow-hidden max-h-[92dvh] flex flex-col">
        <div className="md:hidden w-10 h-1 bg-[#D6D2C5] rounded-md mx-auto mt-2.5 shrink-0" aria-hidden="true" />
        <div className="px-5 py-3.5 md:py-4 border-b border-[#E5E2D9] bg-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#EEF4EA] border border-[#2C4A1E]/25 flex items-center justify-center text-[#2C4A1E] shrink-0">
              {isSetupMode ? <KeyRound className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <h2 id="researcher-auth-title" className="font-display text-base font-extrabold text-[#141815]">
                {isSetupMode ? 'Buat Password Owner / Peneliti' : 'Akses Terkunci — Peneliti / Owner'}
              </h2>
              <p className="text-xs text-[#57534E]">
                Melindungi kerahasiaan data panen &amp; kas antar-petani
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog password peneliti"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#57534E] hover:bg-[#F4F3EE] shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto space-y-4">
          {statusLoading ? (
            <div className="py-6 text-center text-sm text-[#57534E]">
              Memeriksa status keamanan server...
            </div>
          ) : (
            <>
              <div className="rounded-xl bg-[#F4F3EE] border border-[#E5E2D9] p-3.5 text-xs text-[#57534E] leading-relaxed">
                {isSetupMode ? (
                  <>
                    <strong className="text-[#2C4A1E] block mb-1">
                      Pengaturan Awal Password Peneliti (Owner)
                    </strong>
                    Password peneliti belum dikonfigurasi pada server. Buat password owner sekarang agar tersimpan permanen di server dan melindungi seluruh data petani binaan.
                  </>
                ) : (
                  <>
                    Data semua petani binaan bersifat rahasia. Masukkan password Peneliti / Owner untuk membuka dasbor pemantauan lintas petani.
                    {mode === 'claimed' && (
                      <span className="block mt-1 text-[#2C4A1E] font-medium">
                        Password aktif tersimpan permanen di server dan dapat diubah setelah login.
                      </span>
                    )}
                  </>
                )}
              </div>

              {!isFirebaseAdmin && (
                <div className="rounded-xl bg-[#FEF3C7] border border-[#B45309]/50 p-3 text-xs text-[#78350F] leading-relaxed break-words">
                  <strong>Catatan Izin Cloud Co-Admin:</strong> Akun Google{' '}
                  <span className="font-mono break-all">{userEmail || 'saat ini'}</span> belum terdaftar di daftar admin cloud (<span className="font-mono">/admins</span>). Anda tetap dapat membuka antarmuka peneliti, namun pembacaan penuh data seluruh petani di cloud memerlukan penambahan Co-Admin oleh Owner Utama.
                </div>
              )}

              <div>
                <label
                  htmlFor="researcher-password-input"
                  className="block text-xs font-bold text-[#141815] mb-1"
                >
                  {isSetupMode ? 'Password Baru Peneliti (min. 6 karakter)' : 'Password Peneliti / Owner'}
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
                    className="w-full min-h-[48px] pl-3.5 pr-12 py-2 rounded-xl border border-[#D6D2C5] bg-white text-sm font-semibold text-[#141815]"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#57534E] hover:bg-[#F4F3EE]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {isSetupMode && (
                <div>
                  <label
                    htmlFor="researcher-password-confirm"
                    className="block text-xs font-bold text-[#141815] mb-1"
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
                    className="w-full min-h-[48px] px-3.5 py-2 rounded-xl border border-[#D6D2C5] bg-white text-sm font-semibold text-[#141815]"
                    required
                  />
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-[#FDECEC] border border-[#9B2226] text-xs sm:text-sm font-semibold text-[#9B2226]"
                >
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[48px] px-4 py-2 rounded-xl border border-[#D6D2C5] bg-white text-sm font-semibold text-[#57534E] hover:bg-[#F4F3EE]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 min-h-[48px] px-4 py-2 rounded-xl bg-[#2C4A1E] hover:bg-[#3D632B] disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {submitting
                      ? 'Memverifikasi...'
                      : isSetupMode
                      ? 'Simpan & Masuk Peneliti'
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
