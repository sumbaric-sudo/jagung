import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Moon,
  Newspaper,
  Palette,
  PanelLeft,
  Radar,
  Sun,
} from 'lucide-react';
import { APP_THEMES, type AppTheme, type ThemeMode } from '../hooks/useTheme';

interface ThemeSwitcherProps {
  theme: AppTheme;
  mode: ThemeMode;
  onSelectTheme: (next: AppTheme) => void;
  onSelectMode: (next: ThemeMode) => void;
  variant?: 'sidebar' | 'popover' | 'compact' | 'dock';
}

interface MenuPositionStyle {
  top: number;
  left: number;
  maxHeight: number;
  width: number;
}

function ThemeArchetypeIcon({
  id,
  className = 'w-4 h-4',
}: {
  id: AppTheme;
  className?: string;
}) {
  if (id === 'senja') return <Newspaper className={className} aria-hidden={true} />;
  if (id === 'malam') return <Radar className={className} aria-hidden={true} />;
  return <PanelLeft className={className} aria-hidden={true} />;
}

export const ThemeSwitcher: React.FC<ThemeSwitcherProps> = ({
  theme,
  mode,
  onSelectTheme,
  onSelectMode,
  variant = 'popover',
}) => {
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<MenuPositionStyle | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const isDark = mode === 'dark';

  const computeMenuPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 12;
    const gap = 8;
    const width = Math.min(320, Math.max(240, vw - margin * 2));

    let left: number;
    let top: number;
    let maxHeight: number;

    const maxAllowed = Math.max(140, vh - margin * 2);

    if (variant === 'dock') {
      // Open cleanly beside the compact left rail, clamped vertically within viewport
      left = Math.min(vw - width - margin, Math.max(margin, rect.right + 12));
      const desiredTop = Math.max(margin, rect.top - 140);
      const estHeight = Math.min(360, maxAllowed);
      top = Math.max(margin, Math.min(desiredTop, vh - estHeight - margin));
      maxHeight = Math.min(maxAllowed, Math.max(140, vh - top - margin));
    } else {
      // Always anchor right below the trigger button (never floats upward off-screen)
      left = Math.min(vw - width - margin, Math.max(margin, rect.right - width));
      top = Math.max(margin, rect.bottom + gap);
      maxHeight = Math.min(maxAllowed, Math.max(140, vh - top - margin));

      // If viewport below trigger is extremely cramped (<200px), shift top upward while staying on-screen
      if (vh - top - margin < 200) {
        maxHeight = maxAllowed;
        top = Math.max(margin, vh - maxHeight - margin);
      }
    }

    setMenuPos({ top, left, maxHeight, width });
  }, [variant]);

  useLayoutEffect(() => {
    if (!open || (variant !== 'popover' && variant !== 'dock')) return;
    computeMenuPosition();
  }, [open, variant, computeMenuPosition]);

  useEffect(() => {
    if (!open || (variant !== 'popover' && variant !== 'dock')) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onViewportChange = () => {
      computeMenuPosition();
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('scroll', onViewportChange, true);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('scroll', onViewportChange, true);
    };
  }, [open, variant, computeMenuPosition]);

  const active = APP_THEMES.find((t) => t.id === theme) ?? APP_THEMES[0];

  if (variant === 'sidebar') {
    return (
      <div className="space-y-2">
        <div
          role="group"
          aria-label="Pilih Tata Letak & Tema"
          className="grid grid-cols-3 gap-1 bg-tp-surface border border-tp-border rounded-xl p-1"
        >
          {APP_THEMES.map((item) => {
            const isActive = theme === item.id;
            const swatches = item.swatches[mode];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTheme(item.id)}
                aria-pressed={isActive}
                title={`${item.label} — ${item.concept}`}
                className={`min-h-[48px] px-1 py-1.5 rounded-lg flex flex-col items-center justify-center gap-1 transition-colors ${
                  isActive
                    ? 'bg-tp-primary text-white'
                    : 'text-tp-muted hover:bg-tp-note hover:text-tp-ink'
                }`}
              >
                <span className="flex items-center gap-0.5" aria-hidden="true">
                  {swatches.map((color, idx) => (
                    <span
                      key={idx}
                      className={`w-2 h-2 rounded-full border ${
                        isActive ? 'border-white/50' : 'border-black/15 dark:border-white/25'
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </span>
                <span className="text-[11px] font-bold leading-none whitespace-nowrap">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>

        <div
          role="group"
          aria-label="Pilih Mode Terang atau Gelap"
          className="grid grid-cols-2 gap-1 bg-tp-surface border border-tp-border rounded-xl p-1"
        >
          <button
            type="button"
            onClick={() => onSelectMode('light')}
            aria-pressed={!isDark}
            className={`min-h-[38px] px-2 py-1 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
              !isDark
                ? 'bg-tp-accent text-white'
                : 'text-tp-muted hover:bg-tp-note hover:text-tp-ink'
            }`}
          >
            <Sun className="w-3.5 h-3.5 shrink-0" aria-hidden={true} />
            <span>Terang</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectMode('dark')}
            aria-pressed={isDark}
            className={`min-h-[38px] px-2 py-1 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
              isDark
                ? 'bg-tp-accent text-white'
                : 'text-tp-muted hover:bg-tp-note hover:text-tp-ink'
            }`}
          >
            <Moon className="w-3.5 h-3.5 shrink-0" aria-hidden={true} />
            <span>Gelap</span>
          </button>
        </div>
      </div>
    );
  }

  if (variant === 'compact') {
    return (
      <div className="flex flex-wrap items-center justify-end gap-1.5">
        <div
          role="group"
          aria-label="Pilih Tema & Tata Letak"
          className="inline-flex items-center gap-1 bg-tp-surface border border-tp-border rounded-xl p-1"
        >
          {APP_THEMES.map((item) => {
            const isActive = theme === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTheme(item.id)}
                aria-pressed={isActive}
                aria-label={`Tema ${item.label}`}
                title={`${item.label} — ${item.concept}`}
                className={`min-h-[40px] px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-tp-primary text-white'
                    : 'text-tp-muted hover:bg-tp-note hover:text-tp-ink'
                }`}
              >
                <ThemeArchetypeIcon id={item.id} className="w-3.5 h-3.5 shrink-0" />
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onSelectMode(isDark ? 'light' : 'dark')}
          aria-label={isDark ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
          aria-pressed={isDark}
          title={isDark ? 'Mode Gelap aktif — ketuk untuk Terang' : 'Mode Terang aktif — ketuk untuk Gelap'}
          className="min-h-[48px] px-3 py-1.5 rounded-xl bg-tp-surface border border-tp-border hover:bg-tp-note text-tp-ink text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
        >
          {isDark ? (
            <>
              <Moon className="w-3.5 h-3.5 text-tp-accent-icon shrink-0" aria-hidden={true} />
              <span>Gelap</span>
            </>
          ) : (
            <>
              <Sun className="w-3.5 h-3.5 text-tp-accent-icon shrink-0" aria-hidden={true} />
              <span>Terang</span>
            </>
          )}
        </button>
      </div>
    );
  }

  const menuNode =
    open && menuPos && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label="Pilihan Tema & Mode"
            style={{
              position: 'fixed',
              top: `${menuPos.top}px`,
              left: `${menuPos.left}px`,
              width: `${menuPos.width}px`,
              maxHeight: `${menuPos.maxHeight}px`,
            }}
            className="z-[80] rounded-2xl border border-tp-border-strong bg-tp-surface shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Sticky menu header with independent Light / Dark mode toggle */}
            <div className="px-3 py-2.5 flex items-center justify-between gap-2 border-b border-tp-border bg-tp-surface shrink-0">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-tp-ink min-w-0">
                <Palette className="w-3.5 h-3.5 text-tp-primary-text shrink-0" aria-hidden={true} />
                <span className="truncate">Gaya &amp; Tata Letak</span>
              </span>

              <div
                role="group"
                aria-label="Mode Warna"
                className="inline-flex items-center gap-0.5 bg-tp-note border border-tp-border rounded-lg p-0.5 shrink-0"
              >
                <button
                  type="button"
                  onClick={() => onSelectMode('light')}
                  aria-pressed={!isDark}
                  className={`min-h-[32px] px-2 rounded-md text-[11px] font-bold inline-flex items-center gap-1 transition-colors ${
                    !isDark
                      ? 'bg-tp-surface text-tp-ink shadow-xs'
                      : 'text-tp-muted hover:text-tp-ink'
                  }`}
                >
                  <Sun className="w-3 h-3 shrink-0" aria-hidden={true} />
                  <span>Terang</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectMode('dark')}
                  aria-pressed={isDark}
                  className={`min-h-[32px] px-2 rounded-md text-[11px] font-bold inline-flex items-center gap-1 transition-colors ${
                    isDark
                      ? 'bg-tp-surface text-tp-ink shadow-xs'
                      : 'text-tp-muted hover:text-tp-ink'
                  }`}
                >
                  <Moon className="w-3 h-3 shrink-0" aria-hidden={true} />
                  <span>Gelap</span>
                </button>
              </div>
            </div>

            {/* Scrollable theme list */}
            <div className="p-2 space-y-1.5 flex-1 overflow-y-auto overscroll-contain touch-pan-y min-h-0">
              {APP_THEMES.map((item) => {
                const isActive = theme === item.id;
                const swatches = item.swatches[mode];
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={isActive}
                    onClick={() => {
                      onSelectTheme(item.id);
                      setOpen(false);
                    }}
                    className={`w-full text-left px-2.5 py-2.5 rounded-xl flex items-start gap-3 transition-colors ${
                      isActive
                        ? 'bg-tp-primary-soft border border-tp-primary-border text-tp-ink'
                        : 'border border-transparent hover:bg-tp-note text-tp-ink'
                    }`}
                  >
                    <div
                      className="w-11 h-11 rounded-xl border border-black/10 dark:border-white/15 shrink-0 overflow-hidden grid grid-cols-2 grid-rows-2 mt-0.5"
                      aria-hidden="true"
                    >
                      <div className="col-span-2" style={{ backgroundColor: swatches[0] }} />
                      <div style={{ backgroundColor: swatches[1] }} />
                      <div style={{ backgroundColor: swatches[2] }} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-tp-ink truncate">
                          {item.label}
                        </span>
                        {isActive ? (
                          <Check
                            className="w-4 h-4 text-tp-primary-text shrink-0"
                            aria-hidden={true}
                          />
                        ) : (
                          <span className="text-[10px] font-bold uppercase tracking-wider text-tp-muted shrink-0">
                            {item.layoutLabel}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-bold text-tp-primary-text mt-0.5">
                        {item.concept}
                      </div>
                      <p className="text-[11px] text-tp-muted leading-snug mt-0.5">
                        {item.tagline}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div ref={containerRef} className="flex items-center gap-1.5 shrink-0 relative">
      {/* Independent 1-tap Light / Dark toggle inside popover variant */}
      {variant === 'popover' && (
        <button
          type="button"
          onClick={() => onSelectMode(isDark ? 'light' : 'dark')}
          aria-label={isDark ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap'}
          title={isDark ? `Tema ${active.label}: Beralih ke Terang` : `Tema ${active.label}: Beralih ke Gelap`}
          className="min-h-[40px] min-w-[40px] lg:min-h-[42px] px-2.5 py-1.5 rounded-xl border border-tp-border bg-tp-surface hover:bg-tp-note text-tp-ink text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 transition-colors"
        >
          {isDark ? (
            <Moon className="w-4 h-4 text-tp-accent-icon shrink-0" aria-hidden={true} />
          ) : (
            <Sun className="w-4 h-4 text-tp-accent-icon shrink-0" aria-hidden={true} />
          )}
          <span className="hidden 2xl:inline whitespace-nowrap">
            {isDark ? 'Gelap' : 'Terang'}
          </span>
        </button>
      )}

      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Pilih tema tampilan (aktif: ${active.label}, mode ${isDark ? 'gelap' : 'terang'})`}
        title={`Tema aktif: ${active.label} (${isDark ? 'Gelap' : 'Terang'})`}
        className={
          variant === 'dock'
            ? 'w-12 h-12 rounded-xl border border-tp-border bg-tp-surface hover:bg-tp-note text-tp-primary-text flex items-center justify-center transition-colors'
            : 'min-h-[40px] min-w-[40px] lg:min-h-[42px] lg:px-3 px-2 py-1.5 rounded-xl border border-tp-border bg-tp-surface hover:bg-tp-note text-tp-ink text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 transition-colors'
        }
      >
        <ThemeArchetypeIcon id={active.id} className="w-4 h-4 text-tp-primary-text shrink-0" />
        {variant !== 'dock' && (
          <span className="hidden xl:inline whitespace-nowrap">{active.shortLabel}</span>
        )}
      </button>

      {menuNode}
    </div>
  );
};
