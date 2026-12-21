import React from 'react';
import {
  BarChart3,
  CheckCircle2,
  CloudOff,
  CloudUpload,
  Home,
  Lock,
  LogIn,
  LogOut,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sprout,
  Stethoscope,
  Sun,
  UserCog,
  Wallet,
} from 'lucide-react';
import type {
  ActiveTab,
  BlockProfile,
  FarmerViewMode,
  UserRole,
} from '../types/agronomy';
import type { AppTheme, ThemeMode } from '../hooks/useTheme';
import { getActiveSeasonNumber } from '../utils/farmMetrics';
import { PWAInstallButton } from './PWAInstallButton';
import { BrandEmblem } from './BrandLogo';
import { ThemeSwitcher } from './ThemeSwitcher';

export interface WorkspaceNavProps {
  role: UserRole;
  farmerMode: FarmerViewMode;
  activeTab: ActiveTab;
  blocks: BlockProfile[];
  archivedBlockCount?: number;
  selectedBlockId: string;
  isOffline: boolean;
  pendingOutboxCount: number;
  canAccessResearcher: boolean;
  isResearcherAuthenticated: boolean;
  isAppLockEnabled?: boolean;
  firebaseUserName: string | null;
  firebaseAuthReady: boolean;
  isActiveBlockInCloud: boolean;
  cloudSyncing: boolean;
  theme: AppTheme;
  mode: ThemeMode;
  onSelectTheme: (next: AppTheme) => void;
  onSelectMode: (next: ThemeMode) => void;
  onChangeRole: (role: UserRole) => void;
  onLockResearcher: () => void;
  onLockAppNow?: () => void;
  onChangeFarmerMode: (mode: FarmerViewMode) => void;
  onChangeTab: (tab: ActiveTab) => void;
  onSelectBlock: (blockId: string) => void;
  onToggleOffline: () => void;
  onSyncNow: () => void;
  onBackupBlockToCloud: () => void;
  onSignInGoogle: () => void;
  onSignOutGoogle: () => void;
  onOpenProfile: () => void;
}

function getNavItems(role: UserRole): Array<{
  id: ActiveTab;
  label: string;
  shortLabel: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}> {
  if (role === 'researcher_admin') {
    return [
      { id: 'peneliti', label: 'Monitoring Riset', shortLabel: 'Riset', subtitle: 'Rekap petani binaan', icon: BarChart3 },
      { id: 'beranda', label: 'Beranda Petak', shortLabel: 'Beranda', subtitle: 'Ringkasan agronomi', icon: Home },
      { id: 'kebun', label: 'Lahan & Pupuk', shortLabel: 'Pupuk', subtitle: 'Varietas, dosis & kios', icon: Sprout },
      { id: 'dokter', label: 'Dokter Jagung', shortLabel: 'Dokter', subtitle: 'Hara & PHT terpadu', icon: Stethoscope },
      { id: 'panen', label: 'Panen & Kas', shortLabel: 'Panen', subtitle: '14% KA & buku kas', icon: Wallet },
    ];
  }
  return [
    { id: 'beranda', label: 'Beranda', shortLabel: 'Beranda', subtitle: 'Ringkasan agronomi', icon: Home },
    { id: 'kebun', label: 'Lahan & Pupuk', shortLabel: 'Pupuk', subtitle: 'Varietas, dosis & kios', icon: Sprout },
    { id: 'dokter', label: 'Dokter Jagung', shortLabel: 'Dokter', subtitle: 'Hara & PHT terpadu', icon: Stethoscope },
    { id: 'panen', label: 'Panen & Kas', shortLabel: 'Panen', subtitle: '14% KA & buku kas', icon: Wallet },
  ];
}

export const SidebarRail: React.FC<WorkspaceNavProps> = ({
  role,
  farmerMode,
  activeTab,
  blocks,
  archivedBlockCount = 0,
  selectedBlockId,
  canAccessResearcher,
  isResearcherAuthenticated,
  isAppLockEnabled = false,
  firebaseUserName,
  firebaseAuthReady,
  theme,
  mode,
  onSelectTheme,
  onSelectMode,
  onChangeRole,
  onLockResearcher,
  onLockAppNow,
  onChangeFarmerMode,
  onChangeTab,
  onSelectBlock,
  onSignInGoogle,
  onSignOutGoogle,
  onOpenProfile,
}) => {
  const navItems = getNavItems(canAccessResearcher ? role : 'farmer_binaan');
  const isDark = mode === 'dark';

  // PANEN SENJA uses a top horizontal Magazine Masthead instead of a left sidebar
  if (theme === 'senja') {
    return null;
  }

  // RADAR MALAM uses a compact floating Icon-Dock Command Rail
  if (theme === 'malam') {
    return (
      <aside
        aria-label="Dok Komando Radar Malam"
        className="hidden lg:flex lg:w-[82px] shrink-0 flex-col items-center justify-between sticky top-0 h-dvh py-3 px-2 bg-tp-surface border-r border-tp-border select-none z-30 transition-colors"
      >
        <div className="flex flex-col items-center gap-3 w-full">
          <button
            type="button"
            onClick={() =>
              onChangeTab(canAccessResearcher && role === 'researcher_admin' ? 'peneliti' : 'beranda')
            }
            title="Jagung Pintar — Kokpit Radar"
            className="w-12 h-12 rounded-lg flex items-center justify-center hover:bg-tp-note transition-colors"
          >
            <BrandEmblem size="md" />
          </button>

          <div className="w-8 h-px bg-tp-border" aria-hidden="true" />

          <nav aria-label="Menu Utama Kokpit" className="flex flex-col items-center gap-1.5 w-full">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  title={`${item.label} — ${item.subtitle}`}
                  className={`relative w-full min-h-[52px] rounded-lg flex flex-col items-center justify-center gap-1 transition-colors ${
                    isActive
                      ? 'bg-tp-primary-soft text-tp-primary-text font-bold'
                      : 'text-tp-muted hover:bg-tp-note hover:text-tp-ink'
                  }`}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-2 bottom-2 w-0.5 rounded-r bg-tp-primary-text"
                    />
                  )}
                  <Icon className="w-5 h-5 shrink-0" aria-hidden={true} />
                  <span className="text-[10px] font-mono uppercase tracking-tight leading-none">
                    {item.shortLabel}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col items-center gap-2 w-full">
          <div className="w-8 h-px bg-tp-border" aria-hidden="true" />

          <button
            type="button"
            onClick={() => onSelectMode(isDark ? 'light' : 'dark')}
            aria-label={isDark ? 'Mode Terang' : 'Mode Gelap'}
            title={isDark ? 'Beralih ke Radar Terang' : 'Beralih ke Radar Gelap'}
            className="w-12 h-12 rounded-lg border border-tp-border bg-tp-note hover:bg-tp-note-hover text-tp-accent-icon flex items-center justify-center transition-colors"
          >
            {isDark ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>

          <ThemeSwitcher
            theme={theme}
            mode={mode}
            onSelectTheme={onSelectTheme}
            onSelectMode={onSelectMode}
            variant="dock"
          />

          {(blocks.length > 0 || archivedBlockCount > 0) && (
            <button
              type="button"
              onClick={onOpenProfile}
              aria-label="Profil & Lokasi Lahan"
              title="Profil & Lokasi Lahan"
              className="w-12 h-12 rounded-lg border border-tp-border bg-tp-surface hover:bg-tp-note text-tp-primary-text flex items-center justify-center transition-colors"
            >
              <UserCog className="w-4 h-4" />
            </button>
          )}

          {isAppLockEnabled && onLockAppNow && (
            <button
              type="button"
              onClick={onLockAppNow}
              aria-label="Kunci layar"
              title="Kunci layar aplikasi"
              className="w-12 h-12 rounded-lg border border-tp-border bg-tp-surface hover:bg-tp-note text-tp-ink flex items-center justify-center transition-colors"
            >
              <Lock className="w-4 h-4" />
            </button>
          )}

          {firebaseAuthReady && firebaseUserName && (
            <button
              type="button"
              onClick={onSignOutGoogle}
              aria-label={`Keluar akun ${firebaseUserName}`}
              title={`Keluar (${firebaseUserName})`}
              className="w-12 h-12 rounded-lg border border-tp-border bg-tp-surface hover:bg-tp-danger-soft text-tp-muted hover:text-tp-danger-text flex items-center justify-center transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </aside>
    );
  }

  // PAGI LADANG — Classic Full Left Field-Notebook Sidebar
  return (
    <aside
      aria-label="Navigasi Buku Lapangan Jagung"
      className="hidden lg:flex lg:w-64 xl:w-72 shrink-0 flex-col sticky top-0 h-dvh bg-tp-note border-r border-tp-border select-none transition-colors"
    >
      {/* Notebook Brand Masthead */}
      <div className="px-4 py-4 border-b border-tp-border">
        <button
          type="button"
          onClick={() =>
            onChangeTab(canAccessResearcher && role === 'researcher_admin' ? 'peneliti' : 'beranda')
          }
          className="w-full text-left flex items-center gap-3 group"
        >
          <BrandEmblem size="md" className="group-hover:border-tp-primary-border transition-colors" />
          <span className="min-w-0">
            <span className="block font-display text-lg font-extrabold tracking-tight text-tp-primary-text leading-tight truncate">
              Jagung Pintar
            </span>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-tp-accent-icon mt-0.5 truncate">
              Budidaya Jagung Presisi
            </span>
          </span>
        </button>
      </div>

      {/* Scrollable Rail Content */}
      <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-5">
        {/* Primary Sections */}
        <nav aria-label="Menu Utama Aplikasi" className="space-y-1">
          <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-tp-muted">
            Lembar Kerja
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full min-h-[48px] px-3 py-2 rounded-xl flex items-center gap-3 text-left transition-colors ${
                  isActive
                    ? 'bg-tp-primary text-white'
                    : 'text-tp-ink hover:bg-tp-note-hover'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-amber-100' : 'text-tp-primary-text'
                  }`}
                  aria-hidden={true}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold leading-tight truncate">
                    {item.label}
                  </span>
                  <span
                    className={`block text-[11px] truncate ${
                      isActive ? 'text-white/85' : 'text-tp-muted'
                    }`}
                  >
                    {item.subtitle}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>

        {/* Active Corn Plot Switcher */}
        {activeTab !== 'peneliti' && blocks.length > 0 && (
          <div className="space-y-1.5 pt-3 border-t border-tp-border">
            <label
              htmlFor="sidebar-block-select"
              className="block px-1 text-[10px] font-bold uppercase tracking-wider text-tp-muted"
            >
              Petak Jagung Aktif
            </label>
            <select
              id="sidebar-block-select"
              value={selectedBlockId}
              onChange={(e) => onSelectBlock(e.target.value)}
              className="w-full min-h-[44px] bg-tp-surface border border-tp-border-strong rounded-xl px-3 py-2 text-xs font-bold text-tp-ink truncate"
            >
              {blocks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.farmer_name} — {b.block_name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Role & Adaptive View Mode */}
        <div className="space-y-3 pt-3 border-t border-tp-border">
          {canAccessResearcher && (
            <>
              <div className="space-y-1.5">
                <div className="px-1 text-[10px] font-bold uppercase tracking-wider text-tp-muted">
                  Peran Akses
                </div>
                <div
                  role="group"
                  aria-label="Pilih Peran Pengguna"
                  className="grid grid-cols-2 gap-1 bg-tp-surface border border-tp-border rounded-xl p-1"
                >
                  <button
                    type="button"
                    onClick={() => onChangeRole('farmer_binaan')}
                    className={`min-h-[38px] px-2 py-1 text-xs font-bold rounded-lg whitespace-nowrap transition-colors ${
                      role === 'farmer_binaan'
                        ? 'bg-tp-primary text-white'
                        : 'text-tp-muted hover:bg-tp-note'
                    }`}
                  >
                    Petani
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeRole('researcher_admin')}
                    className={`min-h-[38px] px-2 py-1 text-xs font-bold rounded-lg whitespace-nowrap flex items-center justify-center gap-1 transition-colors ${
                      role === 'researcher_admin'
                        ? 'bg-tp-primary text-white'
                        : 'text-tp-muted hover:bg-tp-note'
                    }`}
                  >
                    {isResearcherAuthenticated ? (
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>Peneliti</span>
                  </button>
                </div>
              </div>

              {role === 'researcher_admin' && isResearcherAuthenticated && (
                <button
                  type="button"
                  onClick={onLockResearcher}
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-tp-danger-border bg-tp-danger-soft hover:opacity-90 text-xs font-bold text-tp-danger-text flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Kunci Sesi Peneliti</span>
                </button>
              )}
            </>
          )}

          {role === 'farmer_binaan' && (
            <div className="space-y-1.5">
              <div className="px-1 text-[10px] font-bold uppercase tracking-wider text-tp-muted">
                Tingkat Detail Panduan
              </div>
              <div
                role="group"
                aria-label="Mode Tampilan Petani"
                className="grid grid-cols-2 gap-1 bg-tp-surface border border-tp-border rounded-xl p-1"
              >
                <button
                  type="button"
                  onClick={() => onChangeFarmerMode('sederhana')}
                  className={`min-h-[38px] px-2 py-1 text-xs font-bold rounded-lg whitespace-nowrap transition-colors ${
                    farmerMode === 'sederhana'
                      ? 'bg-tp-accent text-white'
                      : 'text-tp-muted hover:bg-tp-note'
                  }`}
                >
                  Sederhana
                </button>
                <button
                  type="button"
                  onClick={() => onChangeFarmerMode('profesional')}
                  className={`min-h-[38px] px-2 py-1 text-xs font-bold rounded-lg whitespace-nowrap transition-colors ${
                    farmerMode === 'profesional'
                      ? 'bg-tp-accent text-white'
                      : 'text-tp-muted hover:bg-tp-note'
                  }`}
                >
                  Profesional
                </button>
              </div>
            </div>
          )}

          {/* Theme & Mode Switcher */}
          <div className="space-y-1.5">
            <div className="px-1 text-[10px] font-bold uppercase tracking-wider text-tp-muted">
              Tema, Tata Letak &amp; Mode
            </div>
            <ThemeSwitcher
              theme={theme}
              mode={mode}
              onSelectTheme={onSelectTheme}
              onSelectMode={onSelectMode}
              variant="sidebar"
            />
          </div>
        </div>
      </div>

      {/* Bottom Profile & Account Area */}
      <div className="p-3.5 border-t border-tp-border bg-tp-note space-y-2">
        <PWAInstallButton variant="sidebar" />
        {(blocks.length > 0 || archivedBlockCount > 0) && (
          <button
            type="button"
            onClick={onOpenProfile}
            className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-tp-surface hover:bg-tp-note border border-tp-border-strong text-xs font-bold text-tp-primary-text flex items-center justify-center gap-2 transition-colors"
          >
            <UserCog className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Profil &amp; Lokasi Lahan</span>
          </button>
        )}

        {isAppLockEnabled && onLockAppNow && (
          <button
            type="button"
            onClick={onLockAppNow}
            className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-tp-surface hover:bg-tp-note border border-tp-border-strong text-xs font-bold text-tp-ink flex items-center justify-center gap-2 transition-colors"
          >
            <Lock className="w-3.5 h-3.5 text-tp-primary-text shrink-0" aria-hidden="true" />
            <span>Kunci Layar Aplikasi</span>
          </button>
        )}

        {firebaseAuthReady && (
          firebaseUserName ? (
            <button
              type="button"
              onClick={onSignOutGoogle}
              title={`Keluar akun ${firebaseUserName}`}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-tp-surface hover:bg-tp-note-hover border border-tp-border text-xs font-semibold text-tp-ink flex items-center justify-between gap-2 min-w-0 transition-colors"
            >
              <span className="truncate">{firebaseUserName}</span>
              <LogOut className="w-3.5 h-3.5 shrink-0 text-tp-muted" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignInGoogle}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-tp-surface hover:bg-tp-note-hover border border-tp-border text-xs font-bold text-tp-primary-text flex items-center justify-center gap-2 transition-colors"
            >
              <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Masuk Google</span>
            </button>
          )
        )}
      </div>
    </aside>
  );
};

export const HeaderBar: React.FC<WorkspaceNavProps> = ({
  role,
  farmerMode,
  activeTab,
  blocks,
  archivedBlockCount = 0,
  selectedBlockId,
  isOffline,
  pendingOutboxCount,
  canAccessResearcher,
  isResearcherAuthenticated,
  isAppLockEnabled = false,
  firebaseUserName,
  firebaseAuthReady,
  isActiveBlockInCloud,
  cloudSyncing,
  theme,
  mode,
  onSelectTheme,
  onSelectMode,
  onChangeRole,
  onLockResearcher,
  onLockAppNow,
  onChangeFarmerMode,
  onChangeTab,
  onSelectBlock,
  onToggleOffline,
  onSyncNow,
  onBackupBlockToCloud,
  onSignInGoogle,
  onSignOutGoogle,
  onOpenProfile,
}) => {
  const navItems = getNavItems(canAccessResearcher ? role : 'farmer_binaan');
  const currentTabMeta = navItems.find((item) => item.id === activeTab) ?? navItems[0];
  const activeBlock = blocks.find((b) => b.id === selectedBlockId) ?? blocks[0];

  const isEditorial = theme === 'senja';
  const isCockpit = theme === 'malam';

  return (
    <>
      <header
        className={`sticky top-0 z-30 backdrop-blur-md pt-[env(safe-area-inset-top)] transition-colors ${
          isEditorial
            ? 'bg-tp-surface/95 border-b border-tp-border-strong'
            : isCockpit
              ? 'bg-tp-surface/95 border-b border-tp-border-strong'
              : 'bg-tp-canvas/95 border-b border-tp-border'
        }`}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-6 h-14 lg:h-16 flex items-center justify-between gap-2 sm:gap-3">
          {/* Left Region: Distinct per theme */}
          <div className="flex items-center gap-2.5 min-w-0">
            {isEditorial ? (
              <button
                type="button"
                onClick={() =>
                  onChangeTab(canAccessResearcher && role === 'researcher_admin' ? 'peneliti' : 'beranda')
                }
                className="flex items-center gap-2.5 min-w-0 group text-left"
              >
                <BrandEmblem size="sm" />
                <span className="min-w-0">
                  <span className="block font-display text-lg sm:text-2xl font-semibold tracking-tight text-tp-primary-text leading-none truncate">
                    Jagung Pintar
                  </span>
                  <span className="hidden sm:block text-[11px] font-medium text-tp-muted mt-0.5 truncate">
                    Jurnal Panen Senja
                  </span>
                </span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() =>
                    onChangeTab(canAccessResearcher && role === 'researcher_admin' ? 'peneliti' : 'beranda')
                  }
                  className="lg:hidden font-display text-sm sm:text-base font-extrabold tracking-tight text-tp-primary-text flex items-center gap-2 min-w-0"
                >
                  <BrandEmblem size="sm" />
                  <span className="truncate">Jagung Pintar</span>
                </button>

                <div className="hidden lg:flex items-center gap-2 text-xs text-tp-muted min-w-0">
                  {isCockpit ? (
                    <>
                      <span className="font-mono font-bold uppercase tracking-wider text-tp-primary-text shrink-0">
                        {currentTabMeta?.label}
                      </span>
                      <span aria-hidden="true">/</span>
                      {activeTab !== 'peneliti' && activeBlock ? (
                        <select
                          aria-label="Pilih Petak Jagung Aktif"
                          value={selectedBlockId}
                          onChange={(e) => onSelectBlock(e.target.value)}
                          className="min-h-[36px] bg-tp-note border border-tp-border rounded-md px-2.5 py-1 text-xs font-bold text-tp-ink max-w-[260px] truncate"
                        >
                          {blocks.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.block_name} · {b.farmer_name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="font-bold text-tp-ink">Jagung Pintar Kokpit</span>
                      )}
                      {activeTab !== 'peneliti' && activeBlock && (
                        <span className="font-mono text-[11px] font-bold text-tp-accent-text whitespace-nowrap shrink-0">
                          MT-{getActiveSeasonNumber(activeBlock)}
                        </span>
                      )}
                    </>
                  ) : (
                    <>
                      <span className="font-semibold text-tp-muted shrink-0">Jagung Pintar</span>
                      <span aria-hidden="true">/</span>
                      <span className="font-bold text-tp-ink whitespace-nowrap shrink-0">
                        {currentTabMeta?.label}
                      </span>
                      {activeTab !== 'peneliti' && activeBlock && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate font-medium text-tp-primary-text min-w-0">
                            {activeBlock.block_name}
                          </span>
                          <span className="text-[11px] font-bold text-tp-muted whitespace-nowrap shrink-0">
                            (MT {getActiveSeasonNumber(activeBlock)})
                          </span>
                        </>
                      )}
                    </>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Center Inline Plot Selector in Panen Senja desktop */}
          {isEditorial && activeTab !== 'peneliti' && blocks.length > 0 && (
            <div className="hidden xl:flex items-center gap-2 min-w-0">
              <label htmlFor="senja-header-plot" className="text-xs font-medium text-tp-muted shrink-0">
                Petak
              </label>
              <select
                id="senja-header-plot"
                aria-label="Pilih Petak Editorial"
                value={selectedBlockId}
                onChange={(e) => onSelectBlock(e.target.value)}
                className="min-h-[38px] bg-transparent border-b border-tp-border-strong hover:border-tp-primary-text px-1.5 py-1 text-xs font-semibold text-tp-ink max-w-[250px] truncate focus:outline-none transition-colors"
              >
                {blocks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.block_name} — {b.farmer_name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Right Region: Sync + Theme/Mode + Primary CTA */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleOffline}
              aria-pressed={isOffline}
              aria-label={
                isOffline
                  ? `Mode Offline aktif, ${pendingOutboxCount} antrean`
                  : pendingOutboxCount > 0
                    ? `Status online, ${pendingOutboxCount} antrean belum tersinkron`
                    : 'Status sinkronisasi cloud: tersinkron'
              }
              title={isOffline ? 'Mode Offline aktif' : 'Status sinkronisasi cloud'}
              className={`min-h-[40px] lg:min-h-[42px] px-2 sm:px-3 py-1.5 rounded-xl border text-[11px] sm:text-xs font-semibold flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                isOffline
                  ? 'bg-tp-accent-soft border-tp-accent-border text-tp-accent-text'
                  : 'bg-tp-surface border-tp-border text-tp-primary-text'
              }`}
            >
              {isOffline ? (
                <>
                  <CloudOff className="w-3.5 h-3.5 text-tp-accent-icon shrink-0" aria-hidden="true" />
                  <span className="tabular-nums">
                    <span className="max-[420px]:hidden">Offline </span>({pendingOutboxCount})
                  </span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-tp-primary-text shrink-0" aria-hidden="true" />
                  <span className="tabular-nums max-[420px]:hidden">
                    {cloudSyncing
                      ? 'Menyinkron...'
                      : pendingOutboxCount > 0
                        ? `Antrean (${pendingOutboxCount})`
                        : 'Tersinkron'}
                  </span>
                  {pendingOutboxCount > 0 && (
                    <span className="tabular-nums min-[421px]:hidden">({pendingOutboxCount})</span>
                  )}
                </>
              )}
            </button>

            {pendingOutboxCount > 0 && (
              <button
                type="button"
                onClick={onSyncNow}
                aria-label="Sinkronkan Antrean Data"
                className="min-h-[40px] lg:min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-tp-primary hover:bg-tp-primary-hover text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Sinkronkan</span>
              </button>
            )}

            {firebaseUserName && selectedBlockId && !isActiveBlockInCloud && !isOffline && (
              <button
                type="button"
                onClick={onBackupBlockToCloud}
                disabled={cloudSyncing}
                className="hidden md:flex min-h-[40px] lg:min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-tp-note hover:bg-tp-note-hover border border-tp-border-strong text-tp-primary-text text-xs font-bold items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60 transition-colors"
              >
                <CloudUpload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Simpan Cloud</span>
              </button>
            )}

            <ThemeSwitcher
              theme={theme}
              mode={mode}
              onSelectTheme={onSelectTheme}
              onSelectMode={onSelectMode}
              variant="popover"
            />

            <button
              type="button"
              onClick={onOpenProfile}
              disabled={blocks.length === 0 && archivedBlockCount === 0}
              className="min-h-[40px] lg:min-h-[42px] px-2.5 sm:px-3.5 py-1.5 bg-tp-primary hover:bg-tp-primary-hover disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-bold rounded-xl flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <UserCog className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Edit Profil</span>
            </button>
          </div>
        </div>

        {/* PANEN SENJA — Clean Horizontal Editorial Underline Navigation (Desktop) */}
        {isEditorial && (
          <div className="hidden lg:block border-t border-tp-border bg-tp-canvas/90">
            <div className="max-w-7xl mx-auto px-6 h-12 flex items-center justify-between gap-4">
              <nav aria-label="Menu Utama Editorial" className="flex items-center gap-7 h-full">
                {navItems.map((item) => {
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onChangeTab(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`h-full px-0.5 inline-flex items-center text-[13px] border-b-2 transition-colors whitespace-nowrap ${
                        isActive
                          ? 'border-tp-primary text-tp-primary-text font-bold'
                          : 'border-transparent text-tp-muted font-medium hover:text-tp-ink'
                      }`}
                    >
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>

              <div className="flex items-center gap-2.5 shrink-0">
                {canAccessResearcher && (
                  <div
                    role="group"
                    aria-label="Peran Pengguna Editorial"
                    className="inline-flex bg-tp-surface border border-tp-border rounded-lg p-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => onChangeRole('farmer_binaan')}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors ${
                        role === 'farmer_binaan' ? 'bg-tp-primary text-white' : 'text-tp-muted hover:text-tp-ink'
                      }`}
                    >
                      Petani
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeRole('researcher_admin')}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded-md inline-flex items-center gap-1 transition-colors ${
                        role === 'researcher_admin' ? 'bg-tp-primary text-white' : 'text-tp-muted hover:text-tp-ink'
                      }`}
                    >
                      {isResearcherAuthenticated ? <ShieldCheck className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                      <span>Peneliti</span>
                    </button>
                  </div>
                )}

                {role === 'farmer_binaan' && (
                  <div
                    role="group"
                    aria-label="Mode Panduan Editorial"
                    className="inline-flex bg-tp-surface border border-tp-border rounded-lg p-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => onChangeFarmerMode('sederhana')}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors ${
                        farmerMode === 'sederhana' ? 'bg-tp-accent text-white' : 'text-tp-muted hover:text-tp-ink'
                      }`}
                    >
                      Sederhana
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeFarmerMode('profesional')}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors ${
                        farmerMode === 'profesional' ? 'bg-tp-accent text-white' : 'text-tp-muted hover:text-tp-ink'
                      }`}
                    >
                      Profesional
                    </button>
                  </div>
                )}

                {role === 'researcher_admin' && isResearcherAuthenticated && (
                  <button
                    type="button"
                    onClick={onLockResearcher}
                    className="px-2.5 py-1 rounded-lg border border-tp-danger-border bg-tp-danger-soft text-[11px] font-bold text-tp-danger-text inline-flex items-center gap-1"
                  >
                    <Lock className="w-3 h-3" />
                    <span>Kunci Riset</span>
                  </button>
                )}

                {firebaseAuthReady && firebaseUserName && (
                  <button
                    type="button"
                    onClick={onSignOutGoogle}
                    title={`Keluar akun ${firebaseUserName}`}
                    className="px-2.5 py-1 rounded-lg border border-tp-border bg-tp-surface hover:bg-tp-note text-[11px] font-semibold text-tp-muted hover:text-tp-ink inline-flex items-center gap-1.5 max-w-[160px]"
                  >
                    <span className="truncate">{firebaseUserName}</span>
                    <LogOut className="w-3 h-3 shrink-0" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* RADAR MALAM — Inline Desktop Role & Mode Control Strip */}
        {isCockpit && (
          <div className="hidden lg:block border-t border-tp-border bg-tp-note/60">
            <div className="max-w-7xl mx-auto px-6 h-10 flex items-center justify-between gap-4 text-[11px]">
              <div className="flex items-center gap-3 font-mono text-tp-muted">
                <span className="font-bold text-tp-primary-text">JAGUNG PINTAR // RADAR</span>
                <span aria-hidden="true">·</span>
                <span>{currentTabMeta?.subtitle}</span>
              </div>
              <div className="flex items-center gap-2">
                {canAccessResearcher && (
                  <div className="inline-flex bg-tp-surface border border-tp-border rounded-md p-0.5">
                    <button
                      type="button"
                      onClick={() => onChangeRole('farmer_binaan')}
                      className={`px-2 py-0.5 font-mono font-bold rounded-sm transition-colors ${
                        role === 'farmer_binaan' ? 'bg-tp-primary text-white' : 'text-tp-muted hover:text-tp-ink'
                      }`}
                    >
                      PETANI
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeRole('researcher_admin')}
                      className={`px-2 py-0.5 font-mono font-bold rounded-sm inline-flex items-center gap-1 transition-colors ${
                        role === 'researcher_admin' ? 'bg-tp-primary text-white' : 'text-tp-muted hover:text-tp-ink'
                      }`}
                    >
                      {isResearcherAuthenticated ? <ShieldCheck className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                      <span>PENELITI</span>
                    </button>
                  </div>
                )}

                {role === 'farmer_binaan' && (
                  <div className="inline-flex bg-tp-surface border border-tp-border rounded-md p-0.5">
                    <button
                      type="button"
                      onClick={() => onChangeFarmerMode('sederhana')}
                      className={`px-2 py-0.5 font-mono font-bold rounded-sm transition-colors ${
                        farmerMode === 'sederhana' ? 'bg-tp-accent text-white' : 'text-tp-muted hover:text-tp-ink'
                      }`}
                    >
                      RINGKAS
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeFarmerMode('profesional')}
                      className={`px-2 py-0.5 font-mono font-bold rounded-sm transition-colors ${
                        farmerMode === 'profesional' ? 'bg-tp-accent text-white' : 'text-tp-muted hover:text-tp-ink'
                      }`}
                    >
                      PRO
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Non-sticky Mobile & Portrait Tablet Workspace Control Strip */}
      <div className="lg:hidden bg-tp-note border-b border-tp-border px-3 sm:px-4 py-2.5 transition-colors">
        <div className="max-w-6xl mx-auto space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {canAccessResearcher ? (
              <div
                role="group"
                aria-label="Pilih Peran Pengguna Mobile"
                className="inline-flex bg-tp-surface border border-tp-border-strong rounded-xl p-0.5"
              >
                <button
                  type="button"
                  onClick={() => onChangeRole('farmer_binaan')}
                  className={`min-h-[36px] px-2.5 py-1 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                    role === 'farmer_binaan'
                      ? 'bg-tp-primary text-white'
                      : 'text-tp-muted'
                  }`}
                >
                  Petani
                </button>
                <button
                  type="button"
                  onClick={() => onChangeRole('researcher_admin')}
                  className={`min-h-[36px] px-2.5 py-1 text-xs font-semibold rounded-lg whitespace-nowrap flex items-center gap-1 transition-colors ${
                    role === 'researcher_admin'
                      ? 'bg-tp-primary text-white'
                      : 'text-tp-muted'
                  }`}
                >
                  {isResearcherAuthenticated ? (
                    <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
                  ) : (
                    <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                  )}
                  <span>Peneliti</span>
                </button>
              </div>
            ) : (
              <span className="text-[11px] font-bold uppercase tracking-wider text-tp-muted">
                Mode Panduan
              </span>
            )}

            {role === 'farmer_binaan' ? (
              <div
                role="group"
                aria-label="Mode Tampilan Mobile"
                className="inline-flex bg-tp-surface border border-tp-border-strong rounded-xl p-0.5"
              >
                <button
                  type="button"
                  onClick={() => onChangeFarmerMode('sederhana')}
                  className={`min-h-[36px] px-2.5 py-1 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                    farmerMode === 'sederhana'
                      ? 'bg-tp-accent text-white'
                      : 'text-tp-muted'
                  }`}
                >
                  Sederhana
                </button>
                <button
                  type="button"
                  onClick={() => onChangeFarmerMode('profesional')}
                  className={`min-h-[36px] px-2.5 py-1 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                    farmerMode === 'profesional'
                      ? 'bg-tp-accent text-white'
                      : 'text-tp-muted'
                  }`}
                >
                  Profesional
                </button>
              </div>
            ) : (
              canAccessResearcher &&
              isResearcherAuthenticated && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onLockResearcher}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg border border-tp-danger-border bg-tp-danger-soft text-xs font-bold text-tp-danger-text flex items-center gap-1"
                  >
                    <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>Kunci</span>
                  </button>
                  {firebaseAuthReady && firebaseUserName && (
                    <button
                      type="button"
                      onClick={onSignOutGoogle}
                      aria-label={`Keluar akun ${firebaseUserName}`}
                      className="min-h-[36px] px-2.5 py-1 rounded-lg border border-tp-border-strong bg-tp-surface hover:bg-tp-note-hover text-xs font-bold text-tp-ink flex items-center gap-1"
                    >
                      <LogOut className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>Keluar</span>
                    </button>
                  )}
                </div>
              )
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {activeTab !== 'peneliti' && blocks.length > 0 && (
              <select
                aria-label="Pilih Petak Jagung Aktif Mobile"
                value={selectedBlockId}
                onChange={(e) => onSelectBlock(e.target.value)}
                className="flex-1 min-w-0 min-h-[42px] bg-tp-surface border border-tp-border-strong rounded-xl px-2.5 py-1 text-xs font-bold text-tp-ink truncate"
              >
                {blocks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.farmer_name} — {b.block_name}
                  </option>
                ))}
              </select>
            )}

            <PWAInstallButton variant="compact" />

            {isAppLockEnabled && onLockAppNow && (
              <button
                type="button"
                onClick={onLockAppNow}
                aria-label="Kunci layar aplikasi"
                title="Kunci layar aplikasi"
                className="min-h-[42px] min-w-[42px] px-2.5 py-1 rounded-xl bg-tp-surface border border-tp-border-strong text-xs font-semibold text-tp-primary-text flex items-center justify-center shrink-0 transition-colors"
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}

            {firebaseAuthReady &&
              (firebaseUserName ? (
                role !== 'researcher_admin' && (
                  <button
                    type="button"
                    onClick={onSignOutGoogle}
                    aria-label={`Keluar akun ${firebaseUserName}`}
                    className="min-h-[42px] px-2.5 py-1 rounded-xl bg-tp-surface border border-tp-border-strong text-xs font-semibold text-tp-muted flex items-center gap-1 shrink-0 transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )
              ) : (
                <button
                  type="button"
                  onClick={onSignInGoogle}
                  className="min-h-[42px] px-3 py-1 rounded-xl bg-tp-surface border border-tp-border-strong text-xs font-bold text-tp-primary-text flex items-center gap-1 shrink-0 transition-colors"
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Masuk</span>
                </button>
              ))}
          </div>
        </div>
      </div>
    </>
  );
};
