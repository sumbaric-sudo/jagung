import React from 'react';
import { WifiOff, RefreshCw } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface OfflineBannerProps {
  isOfflineMode: boolean;
  pendingCount: number;
  onSyncNow?: () => void;
}

export const OfflineBanner: React.FC<OfflineBannerProps> = ({
  isOfflineMode,
  pendingCount,
  onSyncNow,
}) => {
  const browserOnline = useOnlineStatus();
  const showOffline = !browserOnline || isOfflineMode;

  if (!showOffline && pendingCount === 0) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`border-b px-3 sm:px-4 py-2 text-xs font-medium transition-colors ${
        showOffline
          ? 'border-tp-accent-border bg-tp-accent-soft text-tp-accent-text'
          : 'border-tp-primary-border bg-tp-primary-soft text-tp-primary-text'
      }`}
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <WifiOff className="h-4 w-4 shrink-0 text-tp-accent-icon" />
          <span className="leading-snug break-words">
            {showOffline
              ? `Mode Offline Aktif — Data tersimpan aman di perangkat${
                  pendingCount > 0 ? ` (${pendingCount} catatan menunggu sinkronisasi)` : ''
                }.`
              : `${pendingCount} catatan lokal siap disinkronkan ke cloud.`}
          </span>
        </div>
        {!showOffline && pendingCount > 0 && onSyncNow && (
          <button
            type="button"
            onClick={onSyncNow}
            className="inline-flex items-center gap-1.5 rounded-lg bg-tp-primary px-3 py-1.5 text-xs font-bold text-white hover:bg-tp-primary-hover min-h-[34px] shrink-0 transition-colors"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Sinkronkan Sekarang</span>
          </button>
        )}
      </div>
    </div>
  );
};
