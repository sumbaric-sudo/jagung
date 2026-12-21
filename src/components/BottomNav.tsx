import React from 'react';
import { Home, Sprout, Stethoscope, Wallet, BarChart3, Plus } from 'lucide-react';
import type { ActiveTab, UserRole } from '../types/agronomy';
import type { AppTheme } from '../hooks/useTheme';

interface BottomNavProps {
  role: UserRole;
  activeTab: ActiveTab;
  theme?: AppTheme;
  onChangeTab: (tab: ActiveTab) => void;
  onOpenFabMenu: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  role,
  activeTab,
  theme = 'ladang',
  onChangeTab,
  onOpenFabMenu,
}) => {
  const leftTabs: Array<{ id: ActiveTab; label: string; icon: React.ReactNode }> =
    role === 'researcher_admin'
      ? [
          { id: 'peneliti', label: 'Riset', icon: <BarChart3 className="w-5 h-5" /> },
          { id: 'kebun', label: 'Lahan', icon: <Sprout className="w-5 h-5" /> },
        ]
      : [
          { id: 'beranda', label: 'Beranda', icon: <Home className="w-5 h-5" /> },
          { id: 'kebun', label: 'Lahan', icon: <Sprout className="w-5 h-5" /> },
        ];

  const rightTabs: Array<{ id: ActiveTab; label: string; icon: React.ReactNode }> = [
    { id: 'dokter', label: 'Dokter', icon: <Stethoscope className="w-5 h-5" /> },
    { id: 'panen', label: 'Panen/Kas', icon: <Wallet className="w-5 h-5" /> },
  ];

  // PANEN SENJA — Calm Floating Editorial Dock with focal circular quick action
  if (theme === 'senja') {
    const allTabs = [...leftTabs, ...rightTabs];
    return (
      <nav
        aria-label="Navigasi Editorial Bawah"
        className="lg:hidden fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 right-3 z-40"
      >
        <div className="max-w-md mx-auto bg-tp-surface/95 backdrop-blur-md border border-tp-border rounded-full shadow-lg pl-2.5 pr-1.5 py-1.5 flex items-center gap-1.5">
          <div className="flex-1 grid grid-cols-4 gap-0.5 min-w-0">
            {allTabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onChangeTab(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`min-w-0 min-h-[46px] px-1 flex flex-col items-center justify-center gap-0.5 rounded-full transition-colors ${
                    isActive
                      ? 'bg-tp-primary-soft text-tp-primary-text font-bold'
                      : 'text-tp-muted hover:text-tp-ink font-medium'
                  }`}
                >
                  {tab.icon}
                  <span className="text-[10px] leading-tight whitespace-nowrap truncate max-w-full">
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={onOpenFabMenu}
            aria-label="Menu Aksi Cepat Lapangan"
            className="w-12 h-12 rounded-full bg-tp-primary hover:bg-tp-primary-hover text-white flex items-center justify-center shrink-0 active:scale-95 transition-transform shadow-sm"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>
      </nav>
    );
  }

  // RADAR MALAM — Precision Console Bar with top active bar & square center trigger
  if (theme === 'malam') {
    return (
      <nav
        aria-label="Navigasi Konsol Bawah"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-tp-surface/95 backdrop-blur-md border-t border-tp-border-strong h-[calc(4rem+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] px-1 sm:px-3 transition-colors"
      >
        <div className="grid grid-cols-5 items-stretch h-16 max-w-lg mx-auto">
          {leftTabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeTab(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`min-w-0 min-h-[48px] px-0.5 flex flex-col items-center justify-center gap-0.5 border-t-2 transition-colors ${
                  isActive
                    ? 'border-tp-primary-text text-tp-primary-text font-bold bg-tp-primary-soft/50'
                    : 'border-transparent text-tp-muted font-medium'
                }`}
              >
                {tab.icon}
                <span className="text-[10px] font-mono uppercase tracking-tight leading-tight whitespace-nowrap truncate max-w-full">
                  {tab.label}
                </span>
              </button>
            );
          })}

          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={onOpenFabMenu}
              aria-label="Menu Aksi Cepat Lapangan"
              className="w-12 h-12 rounded-lg bg-tp-primary hover:bg-tp-primary-hover text-white border border-tp-primary-border flex items-center justify-center active:scale-95 transition-transform"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>

          {rightTabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeTab(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`min-w-0 min-h-[48px] px-0.5 flex flex-col items-center justify-center gap-0.5 border-t-2 transition-colors ${
                  isActive
                    ? 'border-tp-primary-text text-tp-primary-text font-bold bg-tp-primary-soft/50'
                    : 'border-transparent text-tp-muted font-medium'
                }`}
              >
                {tab.icon}
                <span className="text-[10px] font-mono uppercase tracking-tight leading-tight whitespace-nowrap truncate max-w-full">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    );
  }

  // PAGI LADANG — Classic Field Notebook Bar with raised circular FAB
  return (
    <nav
      aria-label="Navigasi Bawah Lapangan"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-tp-canvas/95 backdrop-blur-md border-t border-tp-border h-[calc(4rem+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] px-1 sm:px-3 transition-colors"
    >
      <div className="grid grid-cols-5 items-center h-16 max-w-lg mx-auto gap-0.5">
        {leftTabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`min-w-0 min-h-[48px] px-0.5 flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
                isActive
                  ? 'text-tp-primary-text font-bold bg-tp-primary-soft'
                  : 'text-tp-muted font-medium'
              }`}
            >
              {tab.icon}
              <span className="text-[10px] sm:text-[11px] leading-tight whitespace-nowrap truncate max-w-full">
                {tab.label}
              </span>
            </button>
          );
        })}

        {/* Central Floating Action Button (+) */}
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={onOpenFabMenu}
            aria-label="Menu Aksi Cepat Lapangan"
            className="-mt-6 w-14 h-14 rounded-full bg-tp-primary hover:bg-tp-primary-hover text-white border-4 border-tp-canvas shadow-md flex items-center justify-center active:scale-95 transition-transform"
          >
            <Plus className="w-6 h-6" />
          </button>
        </div>

        {rightTabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`min-w-0 min-h-[48px] px-0.5 flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
                isActive
                  ? 'text-tp-primary-text font-bold bg-tp-primary-soft'
                  : 'text-tp-muted font-medium'
              }`}
            >
              {tab.icon}
              <span className="text-[10px] sm:text-[11px] leading-tight whitespace-nowrap truncate max-w-full">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
