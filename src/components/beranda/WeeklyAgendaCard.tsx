import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Sprout,
  Stethoscope,
  Wheat,
} from 'lucide-react';
import type { AgendaItem, WeeklyAgendaResult } from '../../utils/agendaEngine';

interface WeeklyAgendaCardProps {
  agenda: WeeklyAgendaResult;
  varietyName: string;
  onAction: (actionTab: 'kebun' | 'dokter' | 'harvest') => void;
}

function getCategoryIcon(category: AgendaItem['category']) {
  switch (category) {
    case 'fertilization':
      return Sprout;
    case 'recheck':
      return Stethoscope;
    case 'harvest':
      return Wheat;
    case 'weather':
    default:
      return CloudRain;
  }
}

export const WeeklyAgendaCard: React.FC<WeeklyAgendaCardProps> = ({
  agenda,
  varietyName,
  onAction,
}) => {
  const { items, urgentCount, upcomingCount, harvestCountdown } = agenda;
  const [expanded, setExpanded] = useState(() =>
    urgentCount > 0 || (typeof window !== 'undefined' ? window.innerWidth >= 768 : true)
  );

  return (
    <section
      aria-label="Agenda dan Pengingat Minggu Ini"
      className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] overflow-hidden"
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="w-full px-3.5 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#FAFAF7] dark:bg-[#131914] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E] text-left transition-colors"
      >
        <div className="flex items-center justify-between gap-2 w-full sm:w-auto min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#EEF4EA] dark:bg-[#142618] text-[#1C5D24] dark:text-[#6EE07E]">
              <CalendarClock className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-[#141815] dark:text-[#F1F5F1] truncate">
                Agenda Minggu Ini
              </h2>
              <p className="text-[11px] sm:text-xs text-[#57534E] dark:text-[#A4B2A6] tabular-nums truncate">
                {urgentCount > 0
                  ? `${urgentCount} prioritas segera`
                  : 'Semua terkendali'}
                {upcomingCount > 0 ? ` · ${upcomingCount} rencana` : ''}
              </p>
            </div>
          </div>
          <span className="sm:hidden text-[#57534E] dark:text-[#A4B2A6] shrink-0">
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto">
          <div className="rounded-lg border border-[#E5E2D9] dark:border-[#27332A] bg-white dark:bg-[#1C251E] px-2.5 py-1 text-[11px] sm:text-xs tabular-nums truncate">
            <span className="text-[#57534E] dark:text-[#A4B2A6]">Panen ({varietyName}): </span>
            <strong className="text-[#1C5D24] dark:text-[#6EE07E]">
              {harvestCountdown.isReady
                ? `Siap (${harvestCountdown.currentHst}/${harvestCountdown.targetHst} HST)`
                : `±${harvestCountdown.daysRemaining} hr (${harvestCountdown.estimatedDateStr})`}
            </strong>
          </div>
          <span className="hidden sm:inline-flex text-[#57534E] dark:text-[#A4B2A6] shrink-0">
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </div>
      </button>

      {expanded && (
        <div className="p-3.5 sm:p-4 border-t border-[#E5E2D9] dark:border-[#27332A]">
          {items.length === 0 ? (
            <div className="rounded-xl border border-[#1C5D24]/25 dark:border-[#2C5B35] bg-[#EEF4EA]/60 dark:bg-[#142618] p-3 flex items-center gap-2.5 text-xs sm:text-sm text-[#1C5D24] dark:text-[#6EE07E]">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <div>
                <div className="font-bold">Semua agenda minggu ini terkendali.</div>
                <div className="text-[11px] sm:text-xs text-[#3D5236] dark:text-[#A4B2A6] mt-0.5">
                  Tidak ada jadwal pupuk terlewat, cek ulang OPT/hara, maupun hujan ekstrem 48 jam.
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {items.map((item) => {
                const Icon = getCategoryIcon(item.category);
                const isUrgent = item.priority === 'urgent';
                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                      isUrgent
                        ? 'border-[#9B2226]/35 dark:border-[#7F292E] bg-[#FDF5F5] dark:bg-[#2E1517]'
                        : 'border-[#E5E2D9] dark:border-[#27332A] bg-[#FAFAF7] dark:bg-[#131914]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <div
                        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                          isUrgent
                            ? 'bg-[#9B2226] dark:bg-[#B91C1C] text-white'
                            : 'bg-[#FEF3C7] dark:bg-[#2B200B] text-[#B45309] dark:text-[#FBBF24]'
                        }`}
                      >
                        {isUrgent ? (
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="text-xs sm:text-sm font-extrabold text-[#141815] dark:text-[#F1F5F1] break-words">
                            {item.title}
                          </span>
                          <span
                            className={`text-[11px] font-bold uppercase tracking-wide tabular-nums ${
                              isUrgent
                                ? 'text-[#9B2226] dark:text-[#FCA5A5]'
                                : 'text-[#B45309] dark:text-[#FBBF24]'
                            }`}
                          >
                            · {item.dueLabel}
                          </span>
                        </div>
                        <p className="text-xs text-[#4F5D51] dark:text-[#A4B2A6] mt-0.5 leading-snug">{item.detail}</p>
                      </div>
                    </div>

                    {item.actionTab && item.actionLabel && (
                      <button
                        type="button"
                        onClick={() => onAction(item.actionTab!)}
                        className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                          isUrgent
                            ? 'bg-[#9B2226] hover:bg-[#7F1D1D] dark:bg-[#B91C1C] dark:hover:bg-[#991B1B] text-white'
                            : 'bg-[#1C5D24] hover:bg-[#2E7D32] dark:bg-[#237A30] dark:hover:bg-[#2C933B] text-white'
                        }`}
                      >
                        <span>{item.actionLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
