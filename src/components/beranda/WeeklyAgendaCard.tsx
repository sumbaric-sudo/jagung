import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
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

  return (
    <section
      aria-label="Agenda dan Pengingat Minggu Ini"
      className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E5E2D9] dark:border-[#27332A] pb-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF4EA] dark:bg-[#142618] text-[#1C5D24] dark:text-[#6EE07E]">
            <CalendarClock className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-extrabold text-[#141815] dark:text-[#F1F5F1]">
              Agenda &amp; Pengingat Minggu Ini
            </h2>
            <p className="text-xs text-[#57534E] dark:text-[#A4B2A6] tabular-nums">
              {urgentCount > 0
                ? `${urgentCount} prioritas segera`
                : 'Tidak ada tugas mendesak'}
              {upcomingCount > 0 ? ` · ${upcomingCount} rencana 7 hari ke depan` : ''}
            </p>
          </div>
        </div>

        {/* Harvest Countdown Summary */}
        <div className="rounded-xl border border-[#E5E2D9] dark:border-[#27332A] bg-[#F8F7F2] dark:bg-[#1C251E] px-3 py-2 text-xs tabular-nums shrink-0">
          <span className="text-[#57534E] dark:text-[#A4B2A6] font-medium">Estimasi Panen ({varietyName}): </span>
          <strong className="text-[#1C5D24] dark:text-[#6EE07E]">
            {harvestCountdown.isReady
              ? `Siap Panen (${harvestCountdown.currentHst}/${harvestCountdown.targetHst} HST)`
              : `±${harvestCountdown.daysRemaining} hari (${harvestCountdown.estimatedDateStr})`}
          </strong>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-[#1C5D24]/25 dark:border-[#2C5B35] bg-[#EEF4EA]/60 dark:bg-[#142618] p-4 flex items-center gap-3 text-sm text-[#1C5D24] dark:text-[#6EE07E]">
          <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
          <div>
            <div className="font-bold">Semua agenda minggu ini terkendali.</div>
            <div className="text-xs text-[#3D5236] dark:text-[#A4B2A6] mt-0.5">
              Tidak ada jadwal pemupukan terlewat, cek ulang kasus OPT/hara, maupun peringatan hujan ekstrem 48 jam ke depan.
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => {
            const Icon = getCategoryIcon(item.category);
            const isUrgent = item.priority === 'urgent';
            return (
              <div
                key={item.id}
                className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  isUrgent
                    ? 'border-[#9B2226]/35 dark:border-[#7F292E] bg-[#FDF5F5] dark:bg-[#2E1517]'
                    : 'border-[#E5E2D9] dark:border-[#27332A] bg-[#FAFAF7] dark:bg-[#131914]'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      isUrgent
                        ? 'bg-[#9B2226] dark:bg-[#B91C1C] text-white'
                        : 'bg-[#FEF3C7] dark:bg-[#2B200B] text-[#B45309] dark:text-[#FBBF24]'
                    }`}
                  >
                    {isUrgent ? (
                      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-sm font-extrabold text-[#141815] dark:text-[#F1F5F1] break-words">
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
                    <p className="text-xs text-[#4F5D51] dark:text-[#A4B2A6] mt-1 leading-relaxed">{item.detail}</p>
                  </div>
                </div>

                {item.actionTab && item.actionLabel && (
                  <button
                    type="button"
                    onClick={() => onAction(item.actionTab!)}
                    className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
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
    </section>
  );
};
