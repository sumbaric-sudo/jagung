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
  Plus,
  RefreshCw,
  ShieldCheck,
  Sprout,
  Stethoscope,
  UserCog,
  Wallet,
} from 'lucide-react';
import type {
  ActiveTab,
  BlockProfile,
  FarmerViewMode,
  UserRole,
} from '../types/agronomy';
import { getActiveSeasonNumber } from '../utils/farmMetrics';
import { PWAInstallButton } from './PWAInstallButton';

export interface WorkspaceNavProps {
  role: UserRole;
  farmerMode: FarmerViewMode;
  activeTab: ActiveTab;
  blocks: BlockProfile[];
  archivedBlockCount?: number;
  selectedBlockId: string;
  isOffline: boolean;
  pendingOutboxCount: number;
  isResearcherAuthenticated: boolean;
  firebaseUserName: string | null;
  firebaseAuthReady: boolean;
  isActiveBlockInCloud: boolean;
  cloudSyncing: boolean;
  onChangeRole: (role: UserRole) => void;
  onLockResearcher: () => void;
  onChangeFarmerMode: (mode: FarmerViewMode) => void;
  onChangeTab: (tab: ActiveTab) => void;
  onSelectBlock: (blockId: string) => void;
  onToggleOffline: () => void;
  onSyncNow: () => void;
  onBackupBlockToCloud: () => void;
  onSignInGoogle: () => void;
  onSignOutGoogle: () => void;
  onOpenProfile: () => void;
  onOpenQuickHarvest: () => void;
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
  isResearcherAuthenticated,
  firebaseUserName,
  firebaseAuthReady,
  onChangeRole,
  onLockResearcher,
  onChangeFarmerMode,
  onChangeTab,
  onSelectBlock,
  onSignInGoogle,
  onSignOutGoogle,
  onOpenProfile,
}) => {
  const navItems = getNavItems(role);

  return (
    <aside
      aria-label="Navigasi Buku Lapangan Jagung"
      className="hidden lg:flex lg:w-64 xl:w-72 shrink-0 flex-col sticky top-0 h-dvh bg-[#F4F3EE] border-r border-[#E5E2D9] select-none"
    >
      {/* Notebook Brand Masthead */}
      <div className="px-5 py-5 border-b border-[#E5E2D9]">
        <button
          type="button"
          onClick={() => onChangeTab(role === 'researcher_admin' ? 'peneliti' : 'beranda')}
          className="w-full text-left flex items-center gap-3 group"
        >
          <span className="w-10 h-10 rounded-xl bg-[#2C4A1E] text-[#FEF3C7] flex items-center justify-center shrink-0">
            <Sprout className="w-5 h-5" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block font-display text-lg font-extrabold tracking-tight text-[#141815] leading-tight truncate">
              Buku Pintar Jagung
            </span>
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#B45309] mt-0.5">
              Catatan Agronomi Balitsereal
            </span>
          </span>
        </button>
      </div>

      {/* Scrollable Rail Content */}
      <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-5">
        {/* Primary Sections */}
        <nav aria-label="Menu Utama Aplikasi" className="space-y-1">
          <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#57534E]">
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
                    ? 'bg-[#2C4A1E] text-white'
                    : 'text-[#141815] hover:bg-[#EAE7DE]'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#FEF3C7]' : 'text-[#2C4A1E]'}`}
                  aria-hidden={true}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold leading-tight truncate">
                    {item.label}
                  </span>
                  <span
                    className={`block text-[11px] truncate ${
                      isActive ? 'text-[#E5E2D9]' : 'text-[#57534E]'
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
          <div className="space-y-1.5 pt-3 border-t border-[#E5E2D9]">
            <label
              htmlFor="sidebar-block-select"
              className="block px-1 text-[10px] font-bold uppercase tracking-wider text-[#57534E]"
            >
              Petak Jagung Aktif
            </label>
            <select
              id="sidebar-block-select"
              value={selectedBlockId}
              onChange={(e) => onSelectBlock(e.target.value)}
              className="w-full min-h-[44px] bg-white border border-[#D6D2C5] rounded-xl px-3 py-2 text-xs font-bold text-[#141815] truncate"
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
        <div className="space-y-3 pt-3 border-t border-[#E5E2D9]">
          <div className="space-y-1.5">
            <div className="px-1 text-[10px] font-bold uppercase tracking-wider text-[#57534E]">
              Peran Akses
            </div>
            <div
              role="group"
              aria-label="Pilih Peran Pengguna"
              className="grid grid-cols-2 gap-1 bg-white border border-[#E5E2D9] rounded-xl p-1"
            >
              <button
                type="button"
                onClick={() => onChangeRole('farmer_binaan')}
                className={`min-h-[38px] px-2 py-1 text-xs font-bold rounded-lg whitespace-nowrap transition-colors ${
                  role === 'farmer_binaan'
                    ? 'bg-[#2C4A1E] text-white'
                    : 'text-[#57534E] hover:bg-[#F4F3EE]'
                }`}
              >
                Petani
              </button>
              <button
                type="button"
                onClick={() => onChangeRole('researcher_admin')}
                className={`min-h-[38px] px-2 py-1 text-xs font-bold rounded-lg whitespace-nowrap flex items-center justify-center gap-1 transition-colors ${
                  role === 'researcher_admin'
                    ? 'bg-[#2C4A1E] text-white'
                    : 'text-[#57534E] hover:bg-[#F4F3EE]'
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
              className="w-full min-h-[40px] px-3 py-1.5 rounded-xl border border-[#9B2226]/40 bg-[#FDECEC] hover:bg-red-100 text-xs font-bold text-[#9B2226] flex items-center justify-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Kunci Sesi Peneliti</span>
            </button>
          )}

          {role === 'farmer_binaan' && (
            <div className="space-y-1.5">
              <div className="px-1 text-[10px] font-bold uppercase tracking-wider text-[#57534E]">
                Tingkat Detail Panduan
              </div>
              <div
                role="group"
                aria-label="Mode Tampilan Petani"
                className="grid grid-cols-2 gap-1 bg-white border border-[#E5E2D9] rounded-xl p-1"
              >
                <button
                  type="button"
                  onClick={() => onChangeFarmerMode('sederhana')}
                  className={`min-h-[38px] px-2 py-1 text-xs font-bold rounded-lg whitespace-nowrap transition-colors ${
                    farmerMode === 'sederhana'
                      ? 'bg-[#B45309] text-white'
                      : 'text-[#57534E] hover:bg-[#F4F3EE]'
                  }`}
                >
                  Sederhana
                </button>
                <button
                  type="button"
                  onClick={() => onChangeFarmerMode('profesional')}
                  className={`min-h-[38px] px-2 py-1 text-xs font-bold rounded-lg whitespace-nowrap transition-colors ${
                    farmerMode === 'profesional'
                      ? 'bg-[#B45309] text-white'
                      : 'text-[#57534E] hover:bg-[#F4F3EE]'
                  }`}
                >
                  Profesional
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Profile & Account Area */}
      <div className="p-3.5 border-t border-[#E5E2D9] bg-[#F4F3EE] space-y-2">
        <PWAInstallButton variant="sidebar" />
        {(blocks.length > 0 || archivedBlockCount > 0) && (
          <button
            type="button"
            onClick={onOpenProfile}
            className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white hover:bg-[#FAFAF7] border border-[#D6D2C5] text-xs font-bold text-[#2C4A1E] flex items-center justify-center gap-2"
          >
            <UserCog className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Profil &amp; Lokasi Lahan</span>
          </button>
        )}

        {firebaseAuthReady && (
          firebaseUserName ? (
            <button
              type="button"
              onClick={onSignOutGoogle}
              title={`Keluar akun ${firebaseUserName}`}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white hover:bg-[#EAE7DE] border border-[#E5E2D9] text-xs font-semibold text-[#141815] flex items-center justify-between gap-2 min-w-0"
            >
              <span className="truncate">{firebaseUserName}</span>
              <LogOut className="w-3.5 h-3.5 shrink-0 text-[#57534E]" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignInGoogle}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white hover:bg-[#EAE7DE] border border-[#E5E2D9] text-xs font-bold text-[#2C4A1E] flex items-center justify-center gap-2"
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
  isResearcherAuthenticated,
  firebaseUserName,
  firebaseAuthReady,
  isActiveBlockInCloud,
  cloudSyncing,
  onChangeRole,
  onLockResearcher,
  onChangeFarmerMode,
  onChangeTab,
  onSelectBlock,
  onToggleOffline,
  onSyncNow,
  onBackupBlockToCloud,
  onSignInGoogle,
  onSignOutGoogle,
  onOpenProfile,
  onOpenQuickHarvest,
}) => {
  const navItems = getNavItems(role);
  const currentTabMeta = navItems.find((item) => item.id === activeTab) ?? navItems[0];
  const activeBlock = blocks.find((b) => b.id === selectedBlockId) ?? blocks[0];

  return (
    <>
      <header className="sticky top-0 z-30 bg-[#FAFAF7]/95 backdrop-blur-sm border-b border-[#E5E2D9] pt-[env(safe-area-inset-top)]">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 lg:px-6 h-14 lg:h-16 flex items-center justify-between gap-2 sm:gap-3">
          {/* Left: Contextual Breadcrumb (Laptop/Desktop) / Compact Brand (Mobile/Tablet) */}
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => onChangeTab(role === 'researcher_admin' ? 'peneliti' : 'beranda')}
              className="lg:hidden font-display text-sm sm:text-base font-extrabold tracking-tight text-[#2C4A1E] flex items-center gap-1.5 min-w-0"
            >
              <Sprout className="w-4 h-4 text-[#B45309] shrink-0" aria-hidden="true" />
              <span className="truncate">Buku Pintar Jagung</span>
            </button>

            <div className="hidden lg:flex items-center gap-2 text-xs text-[#57534E] min-w-0">
              <span className="font-semibold text-[#57534E] shrink-0">Buku Lapangan</span>
              <span aria-hidden="true">/</span>
              <span className="font-bold text-[#141815] whitespace-nowrap shrink-0">
                {currentTabMeta?.label}
              </span>
              {activeTab !== 'peneliti' && activeBlock && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate font-medium text-[#2C4A1E] min-w-0">
                    {activeBlock.block_name}
                  </span>
                  <span className="text-[11px] font-bold text-[#57534E] whitespace-nowrap shrink-0">
                    (MT {getActiveSeasonNumber(activeBlock)})
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Right: Sync Status + Primary CTA */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleOffline}
              aria-pressed={isOffline}
              className={`min-h-[40px] lg:min-h-[42px] px-2 sm:px-3 py-1.5 rounded-xl border text-[11px] sm:text-xs font-semibold flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                isOffline
                  ? 'bg-[#FEF3C7] border-[#B45309]/50 text-[#78350F]'
                  : 'bg-white border-[#E5E2D9] text-[#2C4A1E]'
              }`}
            >
              {isOffline ? (
                <>
                  <CloudOff className="w-3.5 h-3.5 text-[#B45309] shrink-0" aria-hidden="true" />
                  <span className="tabular-nums">Offline ({pendingOutboxCount})</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#2C4A1E] shrink-0" aria-hidden="true" />
                  <span className="tabular-nums">
                    {cloudSyncing
                      ? 'Menyinkron...'
                      : pendingOutboxCount > 0
                      ? `Antrean (${pendingOutboxCount})`
                      : 'Tersinkron'}
                  </span>
                </>
              )}
            </button>

            {pendingOutboxCount > 0 && (
              <button
                type="button"
                onClick={onSyncNow}
                aria-label="Sinkronkan Antrean Data"
                className="min-h-[40px] lg:min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#3D632B] hover:bg-[#2C4A1E] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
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
                className="hidden sm:flex min-h-[40px] lg:min-h-[42px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#F4F3EE] hover:bg-[#EAE7DE] border border-[#D6D2C5] text-[#2C4A1E] text-xs font-bold items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <CloudUpload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Simpan Cloud</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenQuickHarvest}
              disabled={blocks.length === 0}
              className="min-h-[40px] lg:min-h-[42px] px-2.5 sm:px-3.5 py-1.5 bg-[#2C4A1E] hover:bg-[#3D632B] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-bold rounded-xl flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                <span className="max-[390px]:hidden">Catat </span>Panen
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Non-sticky Mobile & Portrait Tablet Workspace Control Strip */}
      <div className="lg:hidden bg-[#F4F3EE] border-b border-[#E5E2D9] px-3 sm:px-4 py-2.5">
        <div className="max-w-6xl mx-auto space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              role="group"
              aria-label="Pilih Peran Pengguna Mobile"
              className="inline-flex bg-white border border-[#D6D2C5] rounded-xl p-0.5"
            >
              <button
                type="button"
                onClick={() => onChangeRole('farmer_binaan')}
                className={`min-h-[36px] px-2.5 py-1 text-xs font-semibold rounded-lg whitespace-nowrap ${
                  role === 'farmer_binaan' ? 'bg-[#2C4A1E] text-white' : 'text-[#57534E]'
                }`}
              >
                Petani
              </button>
              <button
                type="button"
                onClick={() => onChangeRole('researcher_admin')}
                className={`min-h-[36px] px-2.5 py-1 text-xs font-semibold rounded-lg whitespace-nowrap flex items-center gap-1 ${
                  role === 'researcher_admin' ? 'bg-[#2C4A1E] text-white' : 'text-[#57534E]'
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

            {role === 'farmer_binaan' ? (
              <div
                role="group"
                aria-label="Mode Tampilan Mobile"
                className="inline-flex bg-white border border-[#D6D2C5] rounded-xl p-0.5"
              >
                <button
                  type="button"
                  onClick={() => onChangeFarmerMode('sederhana')}
                  className={`min-h-[36px] px-2.5 py-1 text-xs font-semibold rounded-lg whitespace-nowrap ${
                    farmerMode === 'sederhana' ? 'bg-[#B45309] text-white' : 'text-[#57534E]'
                  }`}
                >
                  Sederhana
                </button>
                <button
                  type="button"
                  onClick={() => onChangeFarmerMode('profesional')}
                  className={`min-h-[36px] px-2.5 py-1 text-xs font-semibold rounded-lg whitespace-nowrap ${
                    farmerMode === 'profesional' ? 'bg-[#B45309] text-white' : 'text-[#57534E]'
                  }`}
                >
                  Profesional
                </button>
              </div>
            ) : (
              isResearcherAuthenticated && (
                <button
                  type="button"
                  onClick={onLockResearcher}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[#9B2226]/40 bg-[#FDECEC] text-xs font-bold text-[#9B2226] flex items-center gap-1"
                >
                  <Lock className="w-3 h-3" aria-hidden="true" />
                  <span>Kunci</span>
                </button>
              )
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {activeTab !== 'peneliti' && blocks.length > 0 && (
              <select
                aria-label="Pilih Petak Jagung Aktif Mobile"
                value={selectedBlockId}
                onChange={(e) => onSelectBlock(e.target.value)}
                className="flex-1 min-w-0 min-h-[42px] bg-white border border-[#D6D2C5] rounded-xl px-2.5 py-1 text-xs font-bold text-[#141815] truncate"
              >
                {blocks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.farmer_name} — {b.block_name}
                  </option>
                ))}
              </select>
            )}

            {(blocks.length > 0 || archivedBlockCount > 0) && (
              <button
                type="button"
                onClick={onOpenProfile}
                aria-label="Buka Profil Lahan"
                className="min-h-[42px] px-3 py-1 rounded-xl bg-white border border-[#D6D2C5] text-xs font-bold text-[#2C4A1E] flex items-center gap-1 shrink-0"
              >
                <UserCog className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Profil</span>
              </button>
            )}

            <PWAInstallButton variant="compact" />

            {firebaseAuthReady && (
              firebaseUserName ? (
                <button
                  type="button"
                  onClick={onSignOutGoogle}
                  aria-label={`Keluar akun ${firebaseUserName}`}
                  className="min-h-[42px] px-2.5 py-1 rounded-xl bg-white border border-[#D6D2C5] text-xs font-semibold text-[#57534E] flex items-center gap-1 shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onSignInGoogle}
                  className="min-h-[42px] px-3 py-1 rounded-xl bg-white border border-[#D6D2C5] text-xs font-bold text-[#2C4A1E] flex items-center gap-1 shrink-0"
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Masuk</span>
                </button>
              )
            )}
          </div>
        </div>
      </div>
    </>
  );
};
