import React from 'react';
import {
  AlertTriangle,
  Clock,
  LogOut,
  RefreshCw,
  ShieldX,
  WifiOff,
  X,
} from 'lucide-react';
import type { AppTheme, ThemeMode } from '../hooks/useTheme';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type { UserAccessStatus } from '../firebase/FirebaseContext';
import { BrandFullLockup } from './BrandLogo';
import { ThemeSwitcher } from './ThemeSwitcher';

interface PendingApprovalViewProps {
  status: 'loading' | Exclude<UserAccessStatus, 'approved'>;
  checking: boolean;
  userDisplayName?: string | null;
  userEmail?: string | null;
  errorMessage?: string;
  theme: AppTheme;
  mode: ThemeMode;
  onSelectTheme: (next: AppTheme) => void;
  onSelectMode: (next: ThemeMode) => void;
  onClearError: () => void;
  onRefreshStatus: () => void;
  onSignOut: () => void;
}

export const PendingApprovalView: React.FC<PendingApprovalViewProps> = ({
  status,
  checking,
  userDisplayName,
  userEmail,
  errorMessage,
  theme,
  mode,
  onSelectTheme,
  onSelectMode,
  onClearError,
  onRefreshStatus,
  onSignOut,
}) => {
  const isOnline = useOnlineStatus();
  const isRejected = status === 'rejected';
  const isLoading = status === 'loading';

  const cardSurfaceClass =
    theme === 'malam'
      ? 'bg-tp-surface rounded-lg border border-tp-border-strong border-t-2 border-t-tp-primary-text p-5 sm:p-6 space-y-4'
      : theme === 'senja'
        ? 'bg-tp-surface rounded-3xl border border-tp-border p-6 sm:p-8 space-y-5'
        : 'bg-tp-surface rounded-2xl border border-tp-border p-5 sm:p-6 space-y-4 shadow-xs';

  return (
    <div className="min-h-dvh bg-tp-canvas text-tp-ink flex flex-col justify-between px-4 sm:px-6 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] transition-colors duration-150">
      <div className="w-full max-w-2xl mx-auto flex justify-end pt-1">
        <ThemeSwitcher
          theme={theme}
          mode={mode}
          onSelectTheme={onSelectTheme}
          onSelectMode={onSelectMode}
          variant="compact"
        />
      </div>

      <main className="w-full max-w-md mx-auto my-auto py-4 space-y-4">
        <div className="text-center">
          <BrandFullLockup />
        </div>

        <section
          aria-labelledby="approval-gate-title"
          className={cardSurfaceClass}
        >
          {isLoading ? (
            <div className="py-8 text-center space-y-3">
              <div
                className="w-8 h-8 border-[3px] border-tp-primary/20 border-t-tp-primary-text rounded-full animate-spin mx-auto"
                aria-hidden="true"
              />
              <p className="text-sm font-semibold text-tp-muted">
                Memeriksa status izin akun Anda...
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-col items-center text-center space-y-3">
                <div
                  className={`w-12 h-12 rounded-2xl border flex items-center justify-center ${
                    isRejected
                      ? 'bg-tp-danger-soft border-tp-danger-border text-tp-danger-text'
                      : 'bg-tp-accent-soft border-tp-accent-border text-tp-accent-text'
                  }`}
                >
                  {isRejected ? (
                    <ShieldX className="w-6 h-6" aria-hidden="true" />
                  ) : (
                    <Clock className="w-6 h-6" aria-hidden="true" />
                  )}
                </div>

                <div className="space-y-1.5">
                  <h1
                    id="approval-gate-title"
                    className="text-lg sm:text-xl font-extrabold text-tp-ink"
                  >
                    {isRejected
                      ? 'Akses Akun Belum Disetujui'
                      : 'Menunggu Persetujuan Admin'}
                  </h1>
                  <p className="text-xs sm:text-sm text-tp-muted leading-relaxed">
                    {isRejected
                      ? 'Permintaan akses akun Anda saat ini ditolak atau dicabut oleh administrator. Hubungi admin atau peneliti pendamping bila Anda memerlukan akses kembali.'
                      : 'Akun Anda sudah terdaftar. Untuk menjaga keamanan data lahan, admin perlu menyetujui akun Anda terlebih dahulu sebelum aplikasi dapat digunakan.'}
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-tp-note border border-tp-border px-3.5 py-3 text-xs space-y-1">
                <div className="text-tp-muted font-semibold">Akun terdaftar</div>
                <div className="font-bold text-tp-ink break-words">
                  {userDisplayName || 'Pengguna Baru'}
                </div>
                {userEmail && (
                  <div className="font-mono text-[11px] text-tp-muted break-all">
                    {userEmail}
                  </div>
                )}
              </div>

              {!isOnline && (
                <div
                  role="status"
                  aria-live="polite"
                  className="rounded-xl bg-tp-accent-soft border border-tp-accent-border px-3.5 py-2.5 flex items-start gap-2 text-xs font-semibold text-tp-accent-text"
                >
                  <WifiOff
                    className="w-4 h-4 shrink-0 mt-0.5 text-tp-accent-icon"
                    aria-hidden="true"
                  />
                  <span className="leading-snug">
                    Tidak ada koneksi internet. Sambungkan perangkat untuk memeriksa persetujuan terbaru dari admin.
                  </span>
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-xl bg-tp-danger-soft border border-tp-danger-border px-3.5 py-2.5 flex items-start justify-between gap-2 text-xs font-semibold text-tp-danger-text"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span className="break-words min-w-0">{errorMessage}</span>
                  </div>
                  <button
                    type="button"
                    onClick={onClearError}
                    aria-label="Tutup pesan error"
                    className="p-0.5 rounded-md hover:bg-tp-danger-soft shrink-0"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={onRefreshStatus}
                  disabled={checking}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-tp-primary hover:bg-tp-primary-hover disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
                >
                  <RefreshCw
                    className={`w-4 h-4 shrink-0 ${checking ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{checking ? 'Memeriksa Status...' : 'Periksa Status Izin'}</span>
                </button>

                <button
                  type="button"
                  onClick={onSignOut}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-tp-note hover:bg-tp-note-hover border border-tp-border-strong text-tp-ink text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors"
                >
                  <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Keluar &amp; Ganti Akun Google</span>
                </button>
              </div>
            </>
          )}
        </section>

        <p className="text-center text-xs font-medium text-tp-muted">
          Created and developed by Pebri Adrianto Prasetia
        </p>
      </main>

      <div aria-hidden="true" className="h-2" />
    </div>
  );
};
