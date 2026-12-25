import React from 'react';
import {
  AlertTriangle,
  Cloud,
  Leaf,
  Lock,
  LogOut,
  Radar,
  ShieldCheck,
  Sprout,
  Wallet,
  WifiOff,
  X,
} from 'lucide-react';
import type { AppTheme, ThemeMode } from '../hooks/useTheme';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { BrandFullLockup } from './BrandLogo';
import { ThemeSwitcher } from './ThemeSwitcher';

interface AuthGateViewProps {
  isCheckingSession: boolean;
  signingIn: boolean;
  needsVerification?: boolean;
  userEmail?: string | null;
  authError: string;
  theme: AppTheme;
  mode: ThemeMode;
  onSelectTheme: (next: AppTheme) => void;
  onSelectMode: (next: ThemeMode) => void;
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
  mode,
  onSelectTheme,
  onSelectMode,
  onClearError,
  onSignInWithGoogle,
  onSignOut,
}) => {
  const isOnline = useOnlineStatus();
  const authCardContent = isCheckingSession ? (
    <div className="py-10 text-center space-y-3">
      <div
        className="w-8 h-8 border-[3px] border-tp-primary/20 border-t-tp-primary-text rounded-full animate-spin mx-auto"
        aria-hidden="true"
      />
      <p className="text-sm font-semibold text-tp-muted">
        Memeriksa sesi akun Google Anda...
      </p>
    </div>
  ) : needsVerification ? (
    <>
      <div className="space-y-1.5">
        <h2
          id="auth-gate-title"
          className="text-lg sm:text-xl font-extrabold text-tp-ink"
        >
          Verifikasi Email Diperlukan
        </h2>
        <p className="text-xs sm:text-sm text-tp-muted leading-relaxed">
          Akun <span className="font-bold text-tp-ink break-all">{userEmail || 'Google Anda'}</span>{' '}
          belum memiliki status email terverifikasi. Demi keamanan data lahan, silakan masuk menggunakan akun Google dengan email terverifikasi.
        </p>
      </div>

      <button
        type="button"
        onClick={onSignOut}
        className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-tp-note hover:bg-tp-note-hover border border-tp-border-strong text-tp-ink text-sm font-bold flex items-center justify-center gap-2 transition-colors"
      >
        <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Keluar &amp; Gunakan Akun Google Lain</span>
      </button>
    </>
  ) : (
    <>
      <div className="space-y-1.5">
        <h2
          id="auth-gate-title"
          className="text-lg sm:text-xl font-extrabold text-tp-ink"
        >
          Daftar atau Masuk dengan Akun Google
        </h2>
        <p className="text-xs sm:text-sm text-tp-muted leading-relaxed">
          Untuk mulai menggunakan aplikasi, buat akun atau masuk langsung menggunakan akun Google Anda. Data petak lahan jagung, catatan panen, dan buku kas akan tersimpan aman atas nama akun Anda.
        </p>
      </div>

      <ul className="space-y-2.5 text-xs sm:text-sm text-tp-ink bg-tp-note rounded-xl border border-tp-border p-3.5 sm:p-4">
        <li className="flex items-start gap-2.5">
          <Cloud className="w-4 h-4 text-tp-primary-text shrink-0 mt-0.5" aria-hidden="true" />
          <span>Otomatis membuat akun baru saat pertama kali masuk dengan Google.</span>
        </li>
        <li className="flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-tp-primary-text shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            Pemupukan berimbang BWD/PUTK, Dokter Jagung, konversi pipilan 14% KA, dan buku kas tersinkron ke cloud.
          </span>
        </li>
        <li className="flex items-start gap-2.5">
          <Lock className="w-4 h-4 text-tp-primary-text shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            Kerahasiaan data antar-petani terjaga; dasbor pemantauan lintas petani tetap dilindungi akses Peneliti.
          </span>
        </li>
      </ul>

      {authError && (
        <div
          role="alert"
          className="rounded-xl bg-tp-danger-soft border border-tp-danger-border px-3.5 py-3 flex items-start justify-between gap-2 text-xs sm:text-sm font-semibold text-tp-danger-text"
        >
          <div className="flex items-start gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span className="break-words min-w-0">{authError}</span>
          </div>
          <button
            type="button"
            onClick={onClearError}
            aria-label="Tutup pesan error"
            className="p-1 rounded-lg hover:bg-tp-danger-soft shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl bg-tp-accent-soft border border-tp-accent-border px-3.5 py-2.5 flex items-start gap-2 text-xs font-semibold text-tp-accent-text"
        >
          <WifiOff className="w-4 h-4 shrink-0 mt-0.5 text-tp-accent-icon" aria-hidden="true" />
          <span className="leading-snug">
            Tidak ada koneksi internet. Login pertama kali memerlukan jaringan; akun yang sudah masuk sebelumnya tetap bisa dibuka offline.
          </span>
        </div>
      )}

      <button
        type="button"
        onClick={onSignInWithGoogle}
        disabled={signingIn}
        className="w-full min-h-[52px] px-5 py-3 rounded-xl bg-tp-primary hover:bg-tp-primary-hover disabled:opacity-60 text-white text-sm sm:text-base font-bold flex items-center justify-center gap-3 transition-colors"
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

      <p className="text-center text-xs text-tp-muted text-balance">
        Pendaftaran instan satu klik tanpa formulir manual atau kata sandi tambahan.
      </p>
    </>
  );

  // PANEN SENJA — Refined Agro-Editorial Split Showcase
  if (theme === 'senja') {
    return (
      <div className="min-h-dvh bg-tp-canvas text-tp-ink flex flex-col justify-between px-5 sm:px-8 lg:px-12 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] transition-colors duration-150">
        <div className="max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-3 py-3 border-b border-tp-border">
          <div className="flex items-center gap-2 text-sm font-display font-bold text-tp-primary-text">
            <Leaf className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Jagung Pintar</span>
            <span className="text-tp-border-strong font-sans font-normal" aria-hidden="true">·</span>
            <span className="font-sans text-xs font-medium text-tp-muted">Jurnal Panen Senja</span>
          </div>
          <ThemeSwitcher
            theme={theme}
            mode={mode}
            onSelectTheme={onSelectTheme}
            onSelectMode={onSelectMode}
            variant="compact"
          />
        </div>

        <div className="max-w-6xl w-full mx-auto my-auto py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
            <div className="flex justify-center lg:justify-start">
              <BrandFullLockup />
            </div>
            <div className="space-y-3.5">
              <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-semibold text-tp-ink leading-[1.12] tracking-tight">
                Catatan panen &amp; agronomi yang hangat dan terukur.
              </h1>
              <p className="text-sm sm:text-base text-tp-muted leading-relaxed max-w-md mx-auto lg:mx-0">
                Rencanakan pemupukan berimbang, pantau jendela cuaca lahan, dan rapikan buku kas musim tanam dalam satu jurnal yang tenang.
              </p>
            </div>
          </div>

          <div className="lg:col-span-6 lg:border-l lg:border-tp-border lg:pl-12">
            <section
              aria-labelledby="auth-gate-title"
              className="bg-tp-surface rounded-3xl border border-tp-border p-6 sm:p-8 space-y-4 transition-colors"
            >
              {authCardContent}
            </section>
          </div>
        </div>

        <p className="max-w-6xl w-full mx-auto text-center lg:text-left text-xs text-tp-muted pt-3 border-t border-tp-border">
          Created and developed by Pebri Adrianto Prasetia
        </p>
      </div>
    );
  }

  // RADAR MALAM — Wide Bento Command Deck
  if (theme === 'malam') {
    return (
      <div className="min-h-dvh bg-tp-canvas text-tp-ink flex flex-col justify-between px-4 sm:px-6 lg:px-10 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] transition-colors duration-150">
        <div className="max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-3 py-2.5 border-b border-tp-border">
          <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-tp-primary-text">
            <Radar className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>JAGUNG PINTAR // RADAR KOKPIT</span>
          </div>
          <ThemeSwitcher
            theme={theme}
            mode={mode}
            onSelectTheme={onSelectTheme}
            onSelectMode={onSelectMode}
            variant="compact"
          />
        </div>

        <div className="max-w-6xl w-full mx-auto my-auto py-6 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Left Bento Deck */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            <div className="flex-1 bg-tp-surface border border-tp-border border-t-2 border-t-tp-primary-border rounded-lg p-6 flex flex-col sm:flex-row items-center gap-6">
              <BrandFullLockup className="shrink-0" />
              <div className="space-y-2 text-center sm:text-left">
                <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-tp-accent-text">
                  PRESISI AGRONOMI DIGITAL
                </span>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-tp-ink tracking-tight leading-tight">
                  Jagung Pintar — Budidaya Jagung Presisi
                </h1>
                <p className="text-xs sm:text-sm text-tp-muted leading-relaxed">
                  Platform komando lapangan terpadu untuk kalkulasi pupuk BWD/PUTK, radar cuaca 5 hari, diagnostik OPT, serta laporan keuangan panen.
                </p>
              </div>
            </div>

            <div className="hidden sm:grid sm:grid-cols-3 gap-3">
              <div className="bg-tp-surface border border-tp-border rounded-lg p-4 space-y-1.5">
                <Sprout className="w-4 h-4 text-tp-primary-text" aria-hidden="true" />
                <div className="font-mono text-xs font-bold text-tp-ink">BWD &amp; PUTK</div>
                <p className="text-[11px] text-tp-muted leading-snug">
                  Dosis pupuk dasar &amp; susulan terkalibrasi populasi dan kelas lahan.
                </p>
              </div>
              <div className="bg-tp-surface border border-tp-border rounded-lg p-4 space-y-1.5">
                <ShieldCheck className="w-4 h-4 text-tp-accent-icon" aria-hidden="true" />
                <div className="font-mono text-xs font-bold text-tp-ink">Dokter Jagung</div>
                <p className="text-[11px] text-tp-muted leading-snug">
                  Identifikasi defisiensi hara &amp; panduan pengendalian hama terpadu.
                </p>
              </div>
              <div className="bg-tp-surface border border-tp-border rounded-lg p-4 space-y-1.5">
                <Wallet className="w-4 h-4 text-tp-primary-text" aria-hidden="true" />
                <div className="font-mono text-xs font-bold text-tp-ink">Panen 14% KA</div>
                <p className="text-[11px] text-tp-muted leading-snug">
                  Konversi pipilan kering otomatis, HPP presisi &amp; ekspor laporan PDF/XLSX.
                </p>
              </div>
            </div>
          </div>

          {/* Right Auth Terminal Card */}
          <section
            aria-labelledby="auth-gate-title"
            className="lg:col-span-5 bg-tp-surface border border-tp-border-strong border-t-2 border-t-tp-primary-text rounded-lg p-5 sm:p-6 space-y-4 flex flex-col justify-center"
          >
            {authCardContent}
          </section>
        </div>

        <p className="max-w-6xl w-full mx-auto text-center font-mono text-[11px] text-tp-muted pt-3 border-t border-tp-border">
          Created and developed by Pebri Adrianto Prasetia
        </p>
      </div>
    );
  }

  // PAGI LADANG — Classic Centered Vertical Notebook Auth Screen
  return (
    <div className="min-h-dvh bg-tp-canvas text-tp-ink flex flex-col justify-between items-center px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] transition-colors duration-150">
      <div className="w-full max-w-2xl flex justify-end pt-1">
        <ThemeSwitcher
          theme={theme}
          mode={mode}
          onSelectTheme={onSelectTheme}
          onSelectMode={onSelectMode}
          variant="compact"
        />
      </div>

      <div className="w-full max-w-md space-y-3 my-auto py-1">
        <div className="text-center space-y-1.5">
          <BrandFullLockup />
          <h1 className="sr-only">Jagung Pintar — Budidaya Jagung Presisi</h1>
          <p className="text-xs sm:text-sm text-tp-muted font-medium max-w-sm mx-auto leading-snug">
            Sistem Pendukung Keputusan &amp; Manajemen Budidaya Jagung Berbasis Lapangan
          </p>
        </div>

        <section
          aria-labelledby="auth-gate-title"
          className="bg-tp-surface rounded-2xl border border-tp-border p-4 sm:p-5 space-y-3.5 shadow-xs transition-colors"
        >
          {authCardContent}
        </section>

        <p className="text-center text-xs font-medium text-tp-muted">
          Created and developed by Pebri Adrianto Prasetia
        </p>
      </div>

      <div aria-hidden="true" className="h-2" />
    </div>
  );
};
