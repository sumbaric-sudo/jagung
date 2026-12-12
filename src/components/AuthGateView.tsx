import React from 'react';
import { AlertTriangle, Lock, ShieldCheck, Wheat, Cloud, LogOut, X } from 'lucide-react';

interface AuthGateViewProps {
  isCheckingSession: boolean;
  signingIn: boolean;
  needsVerification?: boolean;
  userEmail?: string | null;
  authError: string;
  onClearError: () => void;
  onSignInWithGoogle: () => void;
  onSignOut: () => void;
}

export const AuthGateView: React.FC<AuthGateViewProps> = ({
  isCheckingSession,
  signingIn,
  needsVerification = false,
  userEmail,
  authError,
  onClearError,
  onSignInWithGoogle,
  onSignOut,
}) => {
  return (
    <div className="min-h-dvh bg-[#FAFAF7] text-[#141815] flex flex-col justify-center items-center px-4 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2.5">
          <div className="w-12 h-12 rounded-2xl bg-[#2C4A1E] text-white flex items-center justify-center mx-auto">
            <Wheat className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="text-[11px] font-bold uppercase tracking-widest text-[#B45309]">
            Maize Field Notebook · Agronomi Indonesia
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#2C4A1E]">
            Buku Pintar Jagung
          </h1>
          <p className="text-xs sm:text-sm text-[#57534E] font-medium">
            Sistem Pendukung Keputusan &amp; Manajemen Budidaya Jagung Berbasis Lapangan
          </p>
        </div>

        <section
          aria-labelledby="auth-gate-title"
          className="bg-white rounded-2xl border border-[#E5E2D9] p-6 sm:p-7 space-y-5"
        >
          {isCheckingSession ? (
            <div className="py-10 text-center space-y-3">
              <div
                className="w-8 h-8 border-[3px] border-[#2C4A1E]/20 border-t-[#2C4A1E] rounded-full animate-spin mx-auto"
                aria-hidden="true"
              />
              <p className="text-sm font-semibold text-[#57534E]">
                Memeriksa sesi akun Google Anda...
              </p>
            </div>
          ) : needsVerification ? (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <h2 id="auth-gate-title" className="font-display text-lg font-extrabold text-[#141815]">
                  Verifikasi Email Google Diperlukan
                </h2>
                <p className="text-sm text-[#57534E] leading-relaxed break-words">
                  Akun Google <strong className="text-[#141815] break-all">{userEmail || 'Anda'}</strong> belum memiliki status email terverifikasi. Gunakan akun Google terverifikasi untuk melanjutkan.
                </p>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#2C4A1E] hover:bg-[#3D632B] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>Ganti Akun Google</span>
              </button>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <h2 id="auth-gate-title" className="font-display text-lg sm:text-xl font-extrabold text-[#141815]">
                  Daftar atau Masuk dengan Akun Google
                </h2>
                <p className="text-sm text-[#57534E] leading-relaxed">
                  Untuk mulai menggunakan aplikasi, buat akun atau masuk langsung menggunakan akun Google Anda. Data petak lahan jagung, catatan panen, dan buku kas akan tersimpan aman atas nama akun Anda.
                </p>
              </div>

              <ul className="space-y-2.5 p-3.5 rounded-xl bg-[#F4F3EE] border border-[#E5E2D9] text-xs sm:text-sm text-[#141815]">
                <li className="flex items-start gap-2.5">
                  <Cloud className="w-4 h-4 text-[#3D632B] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Otomatis membuat akun baru saat pertama kali masuk dengan Google.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#3D632B] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Pemupukan berimbang BWD/PUTK, Dokter Jagung, konversi pipilan 14% KA, dan buku kas tersinkron ke cloud.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-[#3D632B] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Kerahasiaan data antar-petani terjaga; dasbor pemantauan lintas petani tetap dilindungi akses Peneliti.
                  </span>
                </li>
              </ul>

              {authError && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#FDECEC] border border-[#9B2226] px-3.5 py-3 flex items-start justify-between gap-2 text-xs sm:text-sm font-semibold text-[#9B2226]"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span className="break-words min-w-0">{authError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={onClearError}
                    aria-label="Tutup pesan error"
                    className="p-1 rounded-lg hover:bg-red-100 shrink-0"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={onSignInWithGoogle}
                disabled={signingIn}
                className="w-full min-h-[52px] px-5 py-3 rounded-xl bg-[#2C4A1E] hover:bg-[#3D632B] disabled:opacity-60 text-white text-sm sm:text-base font-bold flex items-center justify-center gap-3 transition-colors"
              >
                <span className="w-6 h-6 rounded-lg bg-white flex items-center justify-center shrink-0">
                  <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z"
                    />
                  </svg>
                </span>
                <span>
                  {signingIn ? 'Menghubungkan Akun Google...' : 'Daftar / Masuk dengan Google'}
                </span>
              </button>

              <p className="text-center text-xs text-[#57534E]">
                Pendaftaran instan satu klik tanpa formulir manual atau kata sandi tambahan.
              </p>
            </>
          )}
        </section>

        <p className="text-center text-xs font-medium text-[#57534E]">
          Created and developed by Pebri Adrianto Prasetia
        </p>
      </div>
    </div>
  );
};
