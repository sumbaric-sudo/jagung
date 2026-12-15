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
          ? 'border-amber-200 dark:border-[#785315] bg-amber-50 dark:bg-[#2B200B] text-amber-950 dark:text-[#FCD34D]'
          : 'border-[#1C5D24]/20 dark:border-[#2C5B35] bg-[#F3F8EE] dark:bg-[#142618] text-[#1C5D24] dark:text-[#6EE07E]'
      }`}
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <WifiOff className="h-4 w-4 shrink-0 text-amber-700 dark:text-[#FBBF24]" />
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
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1C5D24] dark:bg-[#237A30] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#14471B] dark:hover:bg-[#2C933B] min-h-[34px] shrink-0 transition-colors"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Sinkronkan Sekarang</span>
          </button>
        )}
      </div>
    </div>
  );
};
