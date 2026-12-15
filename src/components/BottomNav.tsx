import React from 'react';
import { Home, Sprout, Stethoscope, Wallet, BarChart3, Plus } from 'lucide-react';
import type { ActiveTab, UserRole } from '../types/agronomy';

interface BottomNavProps {
  role: UserRole;
  activeTab: ActiveTab;
  onChangeTab: (tab: ActiveTab) => void;
  onOpenFabMenu: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  role,
  activeTab,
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

  return (
    <nav
      aria-label="Navigasi Bawah Lapangan"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#FAFAF7]/95 dark:bg-[#0E130F]/95 backdrop-blur-md border-t border-[#E5E2D9] dark:border-[#27332A] h-[calc(4rem+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] px-1 sm:px-3 transition-colors"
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
                  ? 'text-[#1C5D24] dark:text-[#6EE07E] font-bold bg-[#EEF4EA] dark:bg-[#142618]'
                  : 'text-[#57534E] dark:text-[#A4B2A6] font-medium'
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
            className="-mt-6 w-14 h-14 rounded-full bg-[#1C5D24] hover:bg-[#2E7D32] dark:bg-[#237A30] dark:hover:bg-[#2C933B] text-white border-4 border-[#FAFAF7] dark:border-[#0E130F] shadow-md flex items-center justify-center active:scale-95 transition-transform"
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
                  ? 'text-[#1C5D24] dark:text-[#6EE07E] font-bold bg-[#EEF4EA] dark:bg-[#142618]'
                  : 'text-[#57534E] dark:text-[#A4B2A6] font-medium'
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
