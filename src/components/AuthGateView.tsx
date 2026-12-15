import React from 'react';
import { AlertTriangle, Lock, ShieldCheck, Cloud, LogOut, Moon, Sun, X } from 'lucide-react';
import type { AppTheme } from '../hooks/useTheme';
import { BrandFullLockup } from './BrandLogo';

interface AuthGateViewProps {
  isCheckingSession: boolean;
  signingIn: boolean;
  needsVerification?: boolean;
  userEmail?: string | null;
  authError: string;
  theme: AppTheme;
  onToggleTheme: () => void;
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
  theme,
  onToggleTheme,
  onClearError,
  onSignInWithGoogle,
  onSignOut,
}) => {
  const isDark = theme === 'dark';

  return (
    <div className="min-h-dvh bg-[#FAFAF7] dark:bg-[#0E130F] text-[#141815] dark:text-[#F1F5F1] flex flex-col justify-between items-center px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] transition-colors duration-150">
      {/* Top utility bar with Theme Toggle */}
      <div className="w-full max-w-md flex justify-end pt-1">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap'}
          className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#E5E2D9] dark:border-[#27332A] bg-white dark:bg-[#161D17] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E] text-xs font-bold text-[#141815] dark:text-[#F1F5F1] inline-flex items-center gap-1.5 transition-colors"
        >
          {isDark ? (
            <>
              <Sun className="w-4 h-4 text-[#FBBF24] shrink-0" aria-hidden="true" />
              <span>Mode Terang</span>
            </>
          ) : (
            <>
              <Moon className="w-4 h-4 text-[#1C5D24] shrink-0" aria-hidden="true" />
              <span>Mode Gelap</span>
            </>
          )}
        </button>
      </div>

      <div className="w-full max-w-md space-y-4 my-auto py-2">
        <div className="text-center space-y-2">
          <BrandFullLockup />
          <h1 className="sr-only">Jagung Pintar — Budidaya Jagung Presisi</h1>
          <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A4B2A6] font-medium max-w-sm mx-auto leading-relaxed">
            Sistem Pendukung Keputusan &amp; Manajemen Budidaya Jagung Berbasis Lapangan
          </p>
        </div>

        <section
          aria-labelledby="auth-gate-title"
          className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] p-4 sm:p-6 space-y-4 shadow-[0_1px_2px_rgba(20,24,21,0.04)] dark:shadow-none transition-colors"
        >
          {isCheckingSession ? (
            <div className="py-10 text-center space-y-3">
              <div
                className="w-8 h-8 border-[3px] border-[#1C5D24]/20 dark:border-[#6EE07E]/20 border-t-[#1C5D24] dark:border-t-[#6EE07E] rounded-full animate-spin mx-auto"
                aria-hidden="true"
              />
              <p className="text-sm font-semibold text-[#57534E] dark:text-[#A4B2A6]">
                Memeriksa sesi akun Google Anda...
              </p>
            </div>
          ) : needsVerification ? (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <h2 id="auth-gate-title" className="font-display text-lg font-extrabold text-[#141815] dark:text-[#F1F5F1]">
                  Verifikasi Email Google Diperlukan
                </h2>
                <p className="text-sm text-[#57534E] dark:text-[#A4B2A6] leading-relaxed break-words">
                  Akun Google <strong className="text-[#141815] dark:text-[#F1F5F1] break-all">{userEmail || 'Anda'}</strong> belum memiliki status email terverifikasi. Gunakan akun Google terverifikasi untuk melanjutkan.
                </p>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] dark:bg-[#237A30] dark:hover:bg-[#2C933B] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>Ganti Akun Google</span>
              </button>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <h2 id="auth-gate-title" className="font-display text-lg sm:text-xl font-extrabold text-[#141815] dark:text-[#F1F5F1]">
                  Daftar atau Masuk dengan Akun Google
                </h2>
                <p className="text-sm text-[#57534E] dark:text-[#A4B2A6] leading-relaxed">
                  Untuk mulai menggunakan aplikasi, buat akun atau masuk langsung menggunakan akun Google Anda. Data petak lahan jagung, catatan panen, dan buku kas akan tersimpan aman atas nama akun Anda.
                </p>
              </div>

              <ul className="space-y-2.5 p-3.5 rounded-xl bg-[#F4F3EE] dark:bg-[#1C251E] border border-[#E5E2D9] dark:border-[#27332A] text-xs sm:text-sm text-[#141815] dark:text-[#F1F5F1]">
                <li className="flex items-start gap-2.5">
                  <Cloud className="w-4 h-4 text-[#2E7D32] dark:text-[#6EE07E] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Otomatis membuat akun baru saat pertama kali masuk dengan Google.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#2E7D32] dark:text-[#6EE07E] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Pemupukan berimbang BWD/PUTK, Dokter Jagung, konversi pipilan 14% KA, dan buku kas tersinkron ke cloud.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-[#2E7D32] dark:text-[#6EE07E] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Kerahasiaan data antar-petani terjaga; dasbor pemantauan lintas petani tetap dilindungi akses Peneliti.
                  </span>
                </li>
              </ul>

              {authError && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#FDECEC] dark:bg-[#2E1517] border border-[#9B2226] dark:border-[#7F292E] px-3.5 py-3 flex items-start justify-between gap-2 text-xs sm:text-sm font-semibold text-[#9B2226] dark:text-[#FCA5A5]"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span className="break-words min-w-0">{authError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={onClearError}
                    aria-label="Tutup pesan error"
                    className="p-1 rounded-lg hover:bg-red-100 dark:hover:bg-[#421D20] shrink-0"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={onSignInWithGoogle}
                disabled={signingIn}
                className="w-full min-h-[52px] px-5 py-3 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] dark:bg-[#237A30] dark:hover:bg-[#2C933B] disabled:opacity-60 text-white text-sm sm:text-base font-bold flex items-center justify-center gap-3 transition-colors"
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

              <p className="text-center text-xs text-[#57534E] dark:text-[#A4B2A6]">
                Pendaftaran instan satu klik tanpa formulir manual atau kata sandi tambahan.
              </p>
            </>
          )}
        </section>

        <p className="text-center text-xs font-medium text-[#57534E] dark:text-[#A4B2A6]">
          Created and developed by Pebri Adrianto Prasetia
        </p>
      </div>

      <div aria-hidden="true" className="h-2" />
    </div>
  );
};
