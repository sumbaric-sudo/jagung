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
  genZStyle?: boolean;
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
  genZStyle = false,
  onAction,
}) => {
  const { items, urgentCount, upcomingCount, harvestCountdown } = agenda;
  const [expanded, setExpanded] = useState(() =>
    urgentCount > 0 || (typeof window !== 'undefined' ? window.innerWidth >= 768 : true)
  );

  if (genZStyle) {
    return (
      <section
        aria-label="Agenda dan Pengingat Minggu Ini"
        className="genz-surface h-full flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 flex items-start justify-between gap-3 border-b border-tp-border/70">
          <div className="min-w-0">
            <p className="text-xs font-medium text-tp-muted">Agenda Minggu Ini</p>
            <h2 className="font-display text-xl font-extrabold text-tp-ink tracking-tight mt-0.5 tabular-nums">
              {urgentCount > 0
                ? `${urgentCount} prioritas segera`
                : 'Semua terkendali'}
            </h2>
            <p className="text-xs text-tp-muted mt-0.5 tabular-nums">
              {harvestCountdown.isReady
                ? `Panen ${varietyName} siap (${harvestCountdown.currentHst}/${harvestCountdown.targetHst} HST)`
                : `Estimasi panen ${varietyName} ±${harvestCountdown.daysRemaining} hr (${harvestCountdown.estimatedDateStr})`}
              {upcomingCount > 0 ? ` · ${upcomingCount} rencana` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            aria-label={expanded ? 'Ciutkan agenda minggu ini' : 'Buka agenda minggu ini'}
            className="min-h-[40px] min-w-[40px] rounded-xl bg-tp-note border border-tp-border flex items-center justify-center text-tp-ink shrink-0 hover:bg-tp-note-hover genz-pressable"
          >
            {expanded ? (
              <ChevronUp className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {expanded && (
          <div className="flex-1 flex flex-col">
            {items.length === 0 ? (
              <div className="p-5 flex items-start gap-3 text-sm">
                <div className="w-9 h-9 rounded-xl bg-tp-primary-soft text-tp-primary-text flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4.5 h-4.5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-tp-ink">Tidak ada tugas mendesak</div>
                  <p className="text-xs text-tp-muted mt-0.5 leading-relaxed">
                    Jadwal pupuk, cek ulang OPT/hara, dan cuaca 48 jam dalam kondisi aman.
                  </p>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-tp-border/70">
                {items.map((item) => {
                  const Icon = getCategoryIcon(item.category);
                  const isUrgent = item.priority === 'urgent';
                  return (
                    <div
                      key={item.id}
                      className="px-5 py-3.5 flex flex-col gap-2.5 hover:bg-tp-note/40 transition-colors"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                            isUrgent
                              ? 'bg-tp-danger-soft text-tp-danger-text'
                              : 'bg-tp-accent-soft text-tp-accent-icon'
                          }`}
                        >
                          {isUrgent ? (
                            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Icon className="h-4 w-4" aria-hidden="true" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                            <span className="text-sm font-bold text-tp-ink break-words">
                              {item.title}
                            </span>
                            <span
                              className={`text-[11px] font-mono font-semibold tabular-nums ${
                                isUrgent ? 'text-tp-danger-text' : 'text-tp-accent-text'
                              }`}
                            >
                              {item.dueLabel}
                            </span>
                          </div>
                          <p className="text-xs text-tp-muted mt-0.5 leading-snug">
                            {item.detail}
                          </p>
                        </div>
                      </div>

                      {item.actionTab && item.actionLabel && (
                        <div className="pl-11">
                          <button
                            type="button"
                            onClick={() => onAction(item.actionTab!)}
                            className={`min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap genz-pressable ${
                              isUrgent
                                ? 'bg-tp-danger hover:opacity-90 text-white'
                                : 'bg-tp-primary hover:bg-tp-primary-hover text-white'
                            }`}
                          >
                            <span>{item.actionLabel}</span>
                            <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          </button>
                        </div>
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
  }

  return (
    <section
      aria-label="Agenda dan Pengingat Minggu Ini"
      className="bg-tp-surface rounded-2xl border border-tp-border overflow-hidden"
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="w-full px-3.5 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-tp-note hover:bg-tp-note text-left transition-colors"
      >
        <div className="flex items-center justify-between gap-2 w-full sm:w-auto min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-tp-primary-soft text-tp-primary-text">
              <CalendarClock className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-tp-ink truncate">
                Agenda Minggu Ini
              </h2>
              <p className="text-[11px] sm:text-xs text-tp-muted tabular-nums truncate">
                {urgentCount > 0
                  ? `${urgentCount} prioritas segera`
                  : 'Semua terkendali'}
                {upcomingCount > 0 ? ` · ${upcomingCount} rencana` : ''}
              </p>
            </div>
          </div>
          <span className="sm:hidden text-tp-muted shrink-0">
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto">
          <div className="rounded-lg border border-tp-border bg-tp-surface px-2.5 py-1 text-[11px] sm:text-xs tabular-nums truncate">
            <span className="text-tp-muted">Panen ({varietyName}): </span>
            <strong className="text-tp-primary-text">
              {harvestCountdown.isReady
                ? `Siap (${harvestCountdown.currentHst}/${harvestCountdown.targetHst} HST)`
                : `±${harvestCountdown.daysRemaining} hr (${harvestCountdown.estimatedDateStr})`}
            </strong>
          </div>
          <span className="hidden sm:inline-flex text-tp-muted shrink-0">
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </div>
      </button>

      {expanded && (
        <div className="p-3.5 sm:p-4 border-t border-tp-border">
          {items.length === 0 ? (
            <div className="rounded-xl border border-tp-primary-border bg-tp-primary-soft/60 p-3 flex items-center gap-2.5 text-xs sm:text-sm text-tp-primary-text">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <div>
                <div className="font-bold">Semua agenda minggu ini terkendali.</div>
                <div className="text-[11px] sm:text-xs text-tp-muted mt-0.5">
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
                        ? 'border-tp-danger-border bg-tp-danger-soft'
                        : 'border-tp-border bg-tp-note'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <div
                        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                          isUrgent
                            ? 'bg-tp-danger text-white'
                            : 'bg-tp-accent-soft text-tp-accent-icon'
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
                          <span className="text-xs sm:text-sm font-extrabold text-tp-ink break-words">
                            {item.title}
                          </span>
                          <span
                            className={`text-[11px] font-bold uppercase tracking-wide tabular-nums ${
                              isUrgent
                                ? 'text-tp-danger-text'
                                : 'text-tp-accent-icon'
                            }`}
                          >
                            · {item.dueLabel}
                          </span>
                        </div>
                        <p className="text-xs text-tp-muted mt-0.5 leading-snug">{item.detail}</p>
                      </div>
                    </div>

                    {item.actionTab && item.actionLabel && (
                      <button
                        type="button"
                        onClick={() => onAction(item.actionTab!)}
                        className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                          isUrgent
                            ? 'bg-tp-danger hover:opacity-90 text-white'
                            : 'bg-tp-primary hover:bg-tp-primary-hover text-white'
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
