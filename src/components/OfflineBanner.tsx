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
      className={`border-b px-4 py-2 text-xs font-medium ${
        showOffline
          ? 'border-amber-200 bg-amber-50 text-amber-950'
          : 'border-[#1C5D24]/20 bg-[#F3F8EE] text-[#1C5D24]'
      }`}
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <WifiOff className="h-4 w-4 shrink-0 text-amber-700" />
          <span className="leading-snug">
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
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1C5D24] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#14471B] min-h-[34px] shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Sinkronkan Sekarang</span>
          </button>
        )}
      </div>
    </div>
  );
};
