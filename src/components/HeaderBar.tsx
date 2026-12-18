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
import type { AppTheme } from '../hooks/useTheme';
import { getActiveSeasonNumber } from '../utils/farmMetrics';
import { PWAInstallButton } from './PWAInstallButton';
import { BrandEmblem } from './BrandLogo';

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
  onToggleTheme: () => void;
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
  subtitle: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}> {
  if (role === 'researcher_admin') {
    return [
      { id: 'peneliti', label: 'Monitoring Riset', subtitle: 'Rekap petani binaan', icon: BarChart3 },
      { id: 'beranda', label: 'Beranda Petak', subtitle: 'Ringkasan agronomi', icon: Home },
      { id: 'kebun', label: 'Lahan & Pupuk', subtitle: 'Varietas, dosis & kios', icon: Sprout },
      { id: 'dokter', label: 'Dokter Jagung', subtitle: 'Hara & PHT terpadu', icon: Stethoscope },
      { id: 'panen', label: 'Panen & Kas', subtitle: '14% KA & buku kas', icon: Wallet },
    ];
  }
  return [
    { id: 'beranda', label: 'Beranda', subtitle: 'Ringkasan agronomi', icon: Home },
    { id: 'kebun', label: 'Lahan & Pupuk', subtitle: 'Varietas, dosis & kios', icon: Sprout },
    { id: 'dokter', label: 'Dokter Jagung', subtitle: 'Hara & PHT terpadu', icon: Stethoscope },
    { id: 'panen', label: 'Panen & Kas', subtitle: '14% KA & buku kas', icon: Wallet },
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
  onToggleTheme,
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
  const isDark = theme === 'dark';

  return (
    <aside
      aria-label="Navigasi Buku Lapangan Jagung"
      className="hidden lg:flex lg:w-64 xl:w-72 shrink-0 flex-col sticky top-0 h-dvh bg-[#F4F3EE] dark:bg-[#131914] border-r border-[#E5E2D9] dark:border-[#27332A] select-none transition-colors"
    >
      {/* Notebook Brand Masthead */}
      <div className="px-4 py-4 border-b border-[#E5E2D9] dark:border-[#27332A]">
        <button
          type="button"
          onClick={() =>
            onChangeTab(canAccessResearcher && role === 'researcher_admin' ? 'peneliti' : 'beranda')
          }
          className="w-full text-left flex items-center gap-3 group"
        >
          <BrandEmblem size="md" className="group-hover:border-[#1C5D24]/40 transition-colors" />
          <span className="min-w-0">
            <span className="block font-display text-lg font-extrabold tracking-tight text-[#1C5D24] dark:text-[#6EE07E] leading-tight truncate">
              Jagung Pintar
            </span>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-[#C25E0A] dark:text-[#FBBF24] mt-0.5 truncate">
              Budidaya Jagung Presisi
            </span>
          </span>
        </button>
      </div>

      {/* Scrollable Rail Content */}
      <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-5">
        {/* Primary Sections */}
        <nav aria-label="Menu Utama Aplikasi" className="space-y-1">
          <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#57534E] dark:text-[#A4B2A6]">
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
                    ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white'
                    : 'text-[#141815] dark:text-[#F1F5F1] hover:bg-[#EAE7DE] dark:hover:bg-[#1E2920]'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-[#FEF3C7]' : 'text-[#1C5D24] dark:text-[#6EE07E]'
                  }`}
                  aria-hidden={true}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold leading-tight truncate">
                    {item.label}
                  </span>
                  <span
                    className={`block text-[11px] truncate ${
                      isActive ? 'text-[#E5E2D9] dark:text-white/80' : 'text-[#57534E] dark:text-[#A4B2A6]'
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
          <div className="space-y-1.5 pt-3 border-t border-[#E5E2D9] dark:border-[#27332A]">
            <label
              htmlFor="sidebar-block-select"
              className="block px-1 text-[10px] font-bold uppercase tracking-wider text-[#57534E] dark:text-[#A4B2A6]"
            >
              Petak Jagung Aktif
            </label>
            <select
              id="sidebar-block-select"
              value={selectedBlockId}
              onChange={(e) => onSelectBlock(e.target.value)}
              className="w-full min-h-[44px] bg-white dark:bg-[#161D17] border border-[#D6D2C5] dark:border-[#344438] rounded-xl px-3 py-2 text-xs font-bold text-[#141815] dark:text-[#F1F5F1] truncate"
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
        <div className="space-y-3 pt-3 border-t border-[#E5E2D9] dark:border-[#27332A]">
          {canAccessResearcher && (
            <>
              <div className="space-y-1.5">
                <div className="px-1 text-[10px] font-bold uppercase tracking-wider text-[#57534E] dark:text-[#A4B2A6]">
                  Peran Akses
                </div>
                <div
                  role="group"
                  aria-label="Pilih Peran Pengguna"
                  className="grid grid-cols-2 gap-1 bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A] rounded-xl p-1"
                >
                  <button
                    type="button"
                    onClick={() => onChangeRole('farmer_binaan')}
                    className={`min-h-[38px] px-2 py-1 text-xs font-bold rounded-lg whitespace-nowrap transition-colors ${
                      role === 'farmer_binaan'
                        ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white'
                        : 'text-[#57534E] dark:text-[#A4B2A6] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E]'
                    }`}
                  >
                    Petani
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeRole('researcher_admin')}
                    className={`min-h-[38px] px-2 py-1 text-xs font-bold rounded-lg whitespace-nowrap flex items-center justify-center gap-1 transition-colors ${
                      role === 'researcher_admin'
                        ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white'
                        : 'text-[#57534E] dark:text-[#A4B2A6] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E]'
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
                  className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-[#9B2226]/40 dark:border-[#7F292E] bg-[#FDECEC] dark:bg-[#2E1517] hover:bg-red-100 dark:hover:bg-[#3F1C1F] text-xs font-bold text-[#9B2226] dark:text-[#FCA5A5] flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Kunci Sesi Peneliti</span>
                </button>
              )}
            </>
          )}

          {role === 'farmer_binaan' && (
            <div className="space-y-1.5">
              <div className="px-1 text-[10px] font-bold uppercase tracking-wider text-[#57534E] dark:text-[#A4B2A6]">
                Tingkat Detail Panduan
              </div>
              <div
                role="group"
                aria-label="Mode Tampilan Petani"
                className="grid grid-cols-2 gap-1 bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A] rounded-xl p-1"
              >
                <button
                  type="button"
                  onClick={() => onChangeFarmerMode('sederhana')}
                  className={`min-h-[38px] px-2 py-1 text-xs font-bold rounded-lg whitespace-nowrap transition-colors ${
                    farmerMode === 'sederhana'
                      ? 'bg-[#B45309] dark:bg-[#C26A0E] text-white'
                      : 'text-[#57534E] dark:text-[#A4B2A6] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E]'
                  }`}
                >
                  Sederhana
                </button>
                <button
                  type="button"
                  onClick={() => onChangeFarmerMode('profesional')}
                  className={`min-h-[38px] px-2 py-1 text-xs font-bold rounded-lg whitespace-nowrap transition-colors ${
                    farmerMode === 'profesional'
                      ? 'bg-[#B45309] dark:bg-[#C26A0E] text-white'
                      : 'text-[#57534E] dark:text-[#A4B2A6] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E]'
                  }`}
                >
                  Profesional
                </button>
              </div>
            </div>
          )}

          {/* Theme Switcher */}
          <div className="space-y-1.5">
            <div className="px-1 text-[10px] font-bold uppercase tracking-wider text-[#57534E] dark:text-[#A4B2A6]">
              Tema Tampilan
            </div>
            <div
              role="group"
              aria-label="Pilih Mode Terang atau Gelap"
              className="grid grid-cols-2 gap-1 bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A] rounded-xl p-1"
            >
              <button
                type="button"
                onClick={() => {
                  if (isDark) onToggleTheme();
                }}
                aria-pressed={!isDark}
                className={`min-h-[38px] px-2 py-1 text-xs font-bold rounded-lg whitespace-nowrap flex items-center justify-center gap-1.5 transition-colors ${
                  !isDark
                    ? 'bg-[#1C5D24] text-white'
                    : 'text-[#57534E] dark:text-[#A4B2A6] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E]'
                }`}
              >
                <Sun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Terang</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!isDark) onToggleTheme();
                }}
                aria-pressed={isDark}
                className={`min-h-[38px] px-2 py-1 text-xs font-bold rounded-lg whitespace-nowrap flex items-center justify-center gap-1.5 transition-colors ${
                  isDark
                    ? 'bg-[#237A30] text-white'
                    : 'text-[#57534E] dark:text-[#A4B2A6] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E]'
                }`}
              >
                <Moon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Gelap</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Profile & Account Area */}
      <div className="p-3.5 border-t border-[#E5E2D9] dark:border-[#27332A] bg-[#F4F3EE] dark:bg-[#131914] space-y-2">
        <PWAInstallButton variant="sidebar" />
        {(blocks.length > 0 || archivedBlockCount > 0) && (
          <button
            type="button"
            onClick={onOpenProfile}
            className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white dark:bg-[#161D17] hover:bg-[#FAFAF7] dark:hover:bg-[#1C251E] border border-[#D6D2C5] dark:border-[#344438] text-xs font-bold text-[#1C5D24] dark:text-[#6EE07E] flex items-center justify-center gap-2 transition-colors"
          >
            <UserCog className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Profil &amp; Lokasi Lahan</span>
          </button>
        )}

        {isAppLockEnabled && onLockAppNow && (
          <button
            type="button"
            onClick={onLockAppNow}
            className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#161D17] hover:bg-[#FAFAF7] dark:hover:bg-[#1C251E] border border-[#D6D2C5] dark:border-[#344438] text-xs font-bold text-[#141815] dark:text-[#F1F5F1] flex items-center justify-center gap-2 transition-colors"
          >
            <Lock className="w-3.5 h-3.5 text-[#1C5D24] dark:text-[#6EE07E] shrink-0" aria-hidden="true" />
            <span>Kunci Layar Aplikasi</span>
          </button>
        )}

        {firebaseAuthReady && (
          firebaseUserName ? (
            <button
              type="button"
              onClick={onSignOutGoogle}
              title={`Keluar akun ${firebaseUserName}`}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white dark:bg-[#161D17] hover:bg-[#EAE7DE] dark:hover:bg-[#1C251E] border border-[#E5E2D9] dark:border-[#27332A] text-xs font-semibold text-[#141815] dark:text-[#F1F5F1] flex items-center justify-between gap-2 min-w-0 transition-colors"
            >
              <span className="truncate">{firebaseUserName}</span>
              <LogOut className="w-3.5 h-3.5 shrink-0 text-[#57534E] dark:text-[#A4B2A6]" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignInGoogle}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white dark:bg-[#161D17] hover:bg-[#EAE7DE] dark:hover:bg-[#1C251E] border border-[#E5E2D9] dark:border-[#27332A] text-xs font-bold text-[#1C5D24] dark:text-[#6EE07E] flex items-center justify-center gap-2 transition-colors"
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
  onToggleTheme,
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
  const isDark = theme === 'dark';

  return (
    <>
      <header className="sticky top-0 z-30 bg-[#FAFAF7]/95 dark:bg-[#0E130F]/95 backdrop-blur-sm border-b border-[#E5E2D9] dark:border-[#27332A] pt-[env(safe-area-inset-top)] transition-colors">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 lg:px-6 h-14 lg:h-16 flex items-center justify-between gap-2 sm:gap-3">
          {/* Left: Contextual Breadcrumb (Laptop/Desktop) / Compact Brand (Mobile/Tablet) */}
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() =>
                onChangeTab(canAccessResearcher && role === 'researcher_admin' ? 'peneliti' : 'beranda')
              }
              className="lg:hidden font-display text-sm sm:text-base font-extrabold tracking-tight text-[#1C5D24] dark:text-[#6EE07E] flex items-center gap-2 min-w-0"
            >
              <BrandEmblem size="sm" />
              <span className="truncate">Jagung Pintar</span>
            </button>

            <div className="hidden lg:flex items-center gap-2 text-xs text-[#57534E] dark:text-[#A4B2A6] min-w-0">
              <span className="font-semibold text-[#57534E] dark:text-[#A4B2A6] shrink-0">Jagung Pintar</span>
              <span aria-hidden="true">/</span>
              <span className="font-bold text-[#141815] dark:text-[#F1F5F1] whitespace-nowrap shrink-0">
                {currentTabMeta?.label}
              </span>
              {activeTab !== 'peneliti' && activeBlock && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate font-medium text-[#1C5D24] dark:text-[#6EE07E] min-w-0">
                    {activeBlock.block_name}
                  </span>
                  <span className="text-[11px] font-bold text-[#57534E] dark:text-[#A4B2A6] whitespace-nowrap shrink-0">
                    (MT {getActiveSeasonNumber(activeBlock)})
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Right: Sync Status + Theme Toggle + Primary CTA */}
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
                  ? 'bg-[#FEF3C7] dark:bg-[#2B200B] border-[#B45309]/50 dark:border-[#785315] text-[#78350F] dark:text-[#FCD34D]'
                  : 'bg-white dark:bg-[#161D17] border-[#E5E2D9] dark:border-[#27332A] text-[#1C5D24] dark:text-[#6EE07E]'
              }`}
            >
              {isOffline ? (
                <>
                  <CloudOff className="w-3.5 h-3.5 text-[#B45309] dark:text-[#FBBF24] shrink-0" aria-hidden="true" />
                  <span className="tabular-nums">
                    <span className="max-[420px]:hidden">Offline </span>({pendingOutboxCount})
                  </span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#1C5D24] dark:text-[#6EE07E] shrink-0" aria-hidden="true" />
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
                className="min-h-[40px] lg:min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#2E7D32] hover:bg-[#1C5D24] dark:bg-[#237A30] dark:hover:bg-[#2C933B] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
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
                className="hidden md:flex min-h-[40px] lg:min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#F4F3EE] dark:bg-[#1C251E] hover:bg-[#EAE7DE] dark:hover:bg-[#243027] border border-[#D6D2C5] dark:border-[#344438] text-[#1C5D24] dark:text-[#6EE07E] text-xs font-bold items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60 transition-colors"
              >
                <CloudUpload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Simpan Cloud</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap'}
              title={isDark ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
              className="min-h-[40px] min-w-[40px] lg:min-h-[42px] lg:px-3 px-2 py-1.5 rounded-xl border border-[#E5E2D9] dark:border-[#27332A] bg-white dark:bg-[#161D17] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E] text-[#141815] dark:text-[#F1F5F1] text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 transition-colors"
            >
              {isDark ? (
                <>
                  <Sun className="w-4 h-4 text-[#FBBF24] shrink-0" aria-hidden="true" />
                  <span className="hidden xl:inline">Terang</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-[#1C5D24] shrink-0" aria-hidden="true" />
                  <span className="hidden xl:inline">Gelap</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenProfile}
              disabled={blocks.length === 0 && archivedBlockCount === 0}
              className="min-h-[40px] lg:min-h-[42px] px-2.5 sm:px-3.5 py-1.5 bg-[#1C5D24] hover:bg-[#2E7D32] dark:bg-[#237A30] dark:hover:bg-[#2C933B] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-bold rounded-xl flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <UserCog className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Edit Profil</span>
            </button>
          </div>
        </div>
      </header>

      {/* Non-sticky Mobile & Portrait Tablet Workspace Control Strip */}
      <div className="lg:hidden bg-[#F4F3EE] dark:bg-[#131914] border-b border-[#E5E2D9] dark:border-[#27332A] px-3 sm:px-4 py-2.5 transition-colors">
        <div className="max-w-6xl mx-auto space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {canAccessResearcher ? (
              <div
                role="group"
                aria-label="Pilih Peran Pengguna Mobile"
                className="inline-flex bg-white dark:bg-[#161D17] border border-[#D6D2C5] dark:border-[#344438] rounded-xl p-0.5"
              >
                <button
                  type="button"
                  onClick={() => onChangeRole('farmer_binaan')}
                  className={`min-h-[36px] px-2.5 py-1 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                    role === 'farmer_binaan'
                      ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white'
                      : 'text-[#57534E] dark:text-[#A4B2A6]'
                  }`}
                >
                  Petani
                </button>
                <button
                  type="button"
                  onClick={() => onChangeRole('researcher_admin')}
                  className={`min-h-[36px] px-2.5 py-1 text-xs font-semibold rounded-lg whitespace-nowrap flex items-center gap-1 transition-colors ${
                    role === 'researcher_admin'
                      ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white'
                      : 'text-[#57534E] dark:text-[#A4B2A6]'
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
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#57534E] dark:text-[#A4B2A6]">
                Mode Panduan
              </span>
            )}

            {role === 'farmer_binaan' ? (
              <div
                role="group"
                aria-label="Mode Tampilan Mobile"
                className="inline-flex bg-white dark:bg-[#161D17] border border-[#D6D2C5] dark:border-[#344438] rounded-xl p-0.5"
              >
                <button
                  type="button"
                  onClick={() => onChangeFarmerMode('sederhana')}
                  className={`min-h-[36px] px-2.5 py-1 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                    farmerMode === 'sederhana'
                      ? 'bg-[#B45309] dark:bg-[#C26A0E] text-white'
                      : 'text-[#57534E] dark:text-[#A4B2A6]'
                  }`}
                >
                  Sederhana
                </button>
                <button
                  type="button"
                  onClick={() => onChangeFarmerMode('profesional')}
                  className={`min-h-[36px] px-2.5 py-1 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                    farmerMode === 'profesional'
                      ? 'bg-[#B45309] dark:bg-[#C26A0E] text-white'
                      : 'text-[#57534E] dark:text-[#A4B2A6]'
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
                    className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[#9B2226]/40 dark:border-[#7F292E] bg-[#FDECEC] dark:bg-[#2E1517] text-xs font-bold text-[#9B2226] dark:text-[#FCA5A5] flex items-center gap-1"
                  >
                    <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>Kunci</span>
                  </button>
                  {firebaseAuthReady && firebaseUserName && (
                    <button
                      type="button"
                      onClick={onSignOutGoogle}
                      aria-label={`Keluar akun ${firebaseUserName}`}
                      className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#161D17] hover:bg-[#EAE7DE] dark:hover:bg-[#1C251E] text-xs font-bold text-[#141815] dark:text-[#F1F5F1] flex items-center gap-1"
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
                className="flex-1 min-w-0 min-h-[42px] bg-white dark:bg-[#161D17] border border-[#D6D2C5] dark:border-[#344438] rounded-xl px-2.5 py-1 text-xs font-bold text-[#141815] dark:text-[#F1F5F1] truncate"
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
                className="min-h-[42px] min-w-[42px] px-2.5 py-1 rounded-xl bg-white dark:bg-[#161D17] border border-[#D6D2C5] dark:border-[#344438] text-xs font-semibold text-[#1C5D24] dark:text-[#6EE07E] flex items-center justify-center shrink-0 transition-colors"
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
                    className="min-h-[42px] px-2.5 py-1 rounded-xl bg-white dark:bg-[#161D17] border border-[#D6D2C5] dark:border-[#344438] text-xs font-semibold text-[#57534E] dark:text-[#A4B2A6] flex items-center gap-1 shrink-0 transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )
              ) : (
                <button
                  type="button"
                  onClick={onSignInGoogle}
                  className="min-h-[42px] px-3 py-1 rounded-xl bg-white dark:bg-[#161D17] border border-[#D6D2C5] dark:border-[#344438] text-xs font-bold text-[#1C5D24] dark:text-[#6EE07E] flex items-center gap-1 shrink-0 transition-colors"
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
