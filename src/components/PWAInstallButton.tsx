import React, { useState } from 'react';
import { Download, Share, PlusSquare, CheckCircle2, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { BrandEmblem } from './BrandLogo';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'sidebar' | 'card';
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'compact',
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Automatically suppress button when running inside installed standalone PWA
  if (isInstalled) {
    if (variant === 'card') {
      return (
        <div
          className={`flex items-center gap-2.5 rounded-xl border border-[#1C5D24]/20 bg-[#1C5D24]/5 px-3.5 py-2.5 text-xs text-[#1C5D24] ${className}`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1C5D24]" />
          <span className="font-semibold">
            Aplikasi sudah terpasang di layar utama (Mode Offline PWA aktif).
          </span>
        </div>
      );
    }
    return null;
  }

  const handleTrigger = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  // For compact/sidebar variants, show when native install prompt is ready OR on iOS Safari
  // For card variant (in Settings modal), always show so users can also read Android/iOS install guide
  const shouldRenderButton = variant === 'card' || isInstallable || isIOS;
  if (!shouldRenderButton) return null;

  const buttonLabel = isInstallable
    ? 'Pasang Aplikasi'
    : isIOS
      ? 'Pasang di iPhone/iPad'
      : 'Panduan Pasang Offline';

  return (
    <>
      {variant === 'sidebar' && (
        <button
          type="button"
          onClick={handleTrigger}
          className={`flex w-full items-center justify-center gap-2 rounded-xl border border-[#1C5D24]/25 bg-[#F4F8F0] px-3 py-2.5 text-xs font-bold text-[#1C5D24] transition-colors hover:bg-[#E7F0DF] min-h-[44px] ${className}`}
        >
          <Download className="h-4 w-4 shrink-0" />
          <span>{buttonLabel}</span>
        </button>
      )}

      {variant === 'compact' && (
        <button
          type="button"
          onClick={handleTrigger}
          className={`inline-flex items-center gap-1.5 rounded-lg border border-[#1C5D24]/30 bg-[#F4F8F0] px-2.5 py-1.5 text-xs font-bold text-[#1C5D24] transition-colors hover:bg-[#E7F0DF] min-h-[40px] ${className}`}
          aria-label={buttonLabel}
        >
          <Download className="h-3.5 w-3.5 shrink-0" />
          <span>Pasang</span>
        </button>
      )}

      {variant === 'card' && (
        <div
          className={`rounded-xl border border-[#D8E2D0] bg-[#F6F9F2] p-3.5 ${className}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <BrandEmblem size="md" className="mt-0.5" />
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#141815]">
                  Pasang di Layar Utama (Mode Offline)
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-[#4F5D51]">
                  Buka Jagung Pintar tanpa sinyal di kebun. Foto panduan hama, kalkulator pupuk,
                  dan catatan kebun tetap bisa diakses offline.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleTrigger}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1C5D24] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#14471B] min-h-[44px] shrink-0"
            >
              <Download className="h-4 w-4 shrink-0" />
              <span>{buttonLabel}</span>
            </button>
          </div>
        </div>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E5E0D5] bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <BrandEmblem size="md" />
                <div>
                  <h3
                    id="pwa-install-guide-title"
                    className="font-display text-base font-bold text-[#141815]"
                  >
                    {isIOS
                      ? 'Pasang di iPhone / iPad (Safari)'
                      : 'Cara Pasang Aplikasi di Perangkat'}
                  </h3>
                  <p className="text-xs text-[#647065]">
                    Akses lebih cepat &amp; siap pakai offline di kebun
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Tutup panduan pasang aplikasi"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#647065] hover:bg-[#F3F1EC] hover:text-[#141815]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2.5 text-sm text-[#2D382E]">
                <li className="flex items-start gap-2.5 rounded-xl bg-[#F8F7F2] p-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1C5D24] text-xs font-bold text-white">
                    1
                  </span>
                  <span className="leading-relaxed">
                    Ketuk ikon <strong className="inline-flex items-center gap-1">Bagikan <Share className="h-3.5 w-3.5 inline text-[#1C5D24]" /></strong> di bilah bawah/atas browser Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2.5 rounded-xl bg-[#F8F7F2] p-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1C5D24] text-xs font-bold text-white">
                    2
                  </span>
                  <span className="leading-relaxed">
                    Gulir ke bawah lalu pilih{' '}
                    <strong className="inline-flex items-center gap-1">
                      Tambah ke Layar Utama <PlusSquare className="h-3.5 w-3.5 inline text-[#1C5D24]" />
                    </strong>
                    .
                  </span>
                </li>
                <li className="flex items-start gap-2.5 rounded-xl bg-[#F8F7F2] p-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1C5D24] text-xs font-bold text-white">
                    3
                  </span>
                  <span className="leading-relaxed">
                    Ketuk <strong>Tambah</strong> di pojok kanan atas. Ikon <strong>JagungPintar</strong> akan muncul di layar utama Anda.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2.5 text-sm text-[#2D382E]">
                <li className="flex items-start gap-2.5 rounded-xl bg-[#F8F7F2] p-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1C5D24] text-xs font-bold text-white">
                    1
                  </span>
                  <span className="leading-relaxed">
                    Di Chrome/Edge Android, ketuk menu titik tiga (<strong>⋮</strong>) di pojok kanan atas, lalu pilih <strong>Tambahkan ke layar utama</strong> atau <strong>Instal aplikasi</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5 rounded-xl bg-[#F8F7F2] p-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1C5D24] text-xs font-bold text-white">
                    2
                  </span>
                  <span className="leading-relaxed">
                    Di laptop (Chrome/Edge), klik ikon <strong>Instal</strong> di ujung kanan bilah alamat browser.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-4 w-full rounded-xl bg-[#1C5D24] py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#14471B] min-h-[44px]"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
};
