import React, { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import type { FertilizationLog } from '../../types/agronomy';
import { FERTILIZER_LABELS } from '../../utils/agronomyEngine';
import { formatIdr, getRecordSeason } from '../../utils/farmMetrics';

interface SeasonalElementalCompliance {
  appliedN: number;
  appliedP: number;
  appliedK: number;
  targetN: number;
  targetP: number;
  targetK: number;
  nPct: number;
  pPct: number;
  kPct: number;
  overallPct: number;
}

interface FertilizationHistoryCardProps {
  selectedSeason: number;
  activeSeason: number;
  seasonOptions: number[];
  onSelectSeason: (season: number) => void;
  blockFerts: FertilizationLog[];
  seasonalElementalCompliance: SeasonalElementalCompliance;
  canEdit: boolean;
  onEditFert?: (log: FertilizationLog) => void;
  onDeleteFert?: (fertId: string) => void;
}

export const FertilizationHistoryCard: React.FC<FertilizationHistoryCardProps> = ({
  selectedSeason,
  activeSeason,
  seasonOptions,
  onSelectSeason,
  blockFerts,
  seasonalElementalCompliance,
  canEdit,
  onEditFert,
  onDeleteFert,
}) => {
  const [confirmDeleteFertId, setConfirmDeleteFertId] = useState<string | null>(null);

  return (
    <section className="bg-tp-surface rounded-2xl border border-tp-border overflow-hidden">
      <div className="px-4 sm:px-5 py-4 border-b border-tp-border flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-tp-ink">
            Riwayat Realisasi Pemupukan Petak
          </h2>
          <p className="text-xs text-tp-muted mt-0.5 tabular-nums break-words">
            Kepatuhan hara murni MT {selectedSeason}: <strong className="text-tp-ink">{seasonalElementalCompliance.overallPct}%</strong> · N {seasonalElementalCompliance.appliedN}/{seasonalElementalCompliance.targetN} kg ({seasonalElementalCompliance.nPct}%) · P₂O₅ {seasonalElementalCompliance.appliedP}/{seasonalElementalCompliance.targetP} kg ({seasonalElementalCompliance.pPct}%) · K₂O {seasonalElementalCompliance.appliedK}/{seasonalElementalCompliance.targetK} kg ({seasonalElementalCompliance.kPct}%)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="fert-season-filter" className="text-xs font-bold text-tp-muted">
            Musim:
          </label>
          <select
            id="fert-season-filter"
            value={selectedSeason}
            onChange={(e) => onSelectSeason(Number(e.target.value))}
            className="min-h-[38px] px-2.5 rounded-lg border border-tp-border-strong bg-tp-surface text-xs font-bold text-tp-ink"
          >
            {seasonOptions.map((sn) => (
              <option key={sn} value={sn}>
                MT ke-{sn}{sn === activeSeason ? ' (Aktif)' : ' (Arsip)'}
              </option>
            ))}
          </select>
          <span className="text-xs font-semibold text-tp-muted tabular-nums">
            {blockFerts.length} aplikasi
          </span>
        </div>
      </div>
      {blockFerts.length === 0 ? (
        <div className="p-6 text-center text-sm text-tp-muted">
          Belum ada catatan pemupukan untuk Musim Tanam ke-{selectedSeason} petak jagung ini.
        </div>
      ) : (
        <div className="divide-y divide-tp-border">
          {blockFerts.map((f) => (
            <div
              key={f.id}
              className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3"
            >
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-tp-ink break-words">
                  {FERTILIZER_LABELS[f.fertilizer_type]}
                </div>
                <div className="text-xs text-tp-muted mt-0.5 tabular-nums break-words">
                  MT {getRecordSeason(f)} · {f.date} · {f.split_phase}
                  {f.risk_override_confirmed && (
                    <span className="text-tp-danger-text font-bold"> · Override Jeda Kimiawi</span>
                  )}
                </div>
                {f.notes && <div className="text-xs text-tp-ink mt-1 break-words">{f.notes}</div>}
              </div>
              <div className="flex flex-wrap sm:flex-nowrap items-center justify-between sm:justify-end gap-2.5 sm:gap-3 w-full sm:w-auto shrink-0">
                <div className="text-left sm:text-right tabular-nums">
                  <div className="text-sm font-extrabold text-tp-primary-text">
                    {f.sacks_used} sak ({f.total_kg} kg)
                  </div>
                  <div className="text-xs text-tp-muted">
                    Pupuk {formatIdr(f.fertilizer_cost_idr)} · Upah {formatIdr(f.labor_cost_idr)}
                  </div>
                </div>

                {(canEdit || onDeleteFert) && (
                  <div className="flex items-center gap-1.5">
                    {canEdit && onEditFert && (
                      <button
                        type="button"
                        onClick={() => onEditFert(f)}
                        aria-label={`Edit pemupukan ${f.date}`}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-tp-border-strong bg-tp-surface hover:bg-tp-note-hover text-xs font-bold text-tp-ink flex items-center gap-1"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                    )}
                    {onDeleteFert &&
                      (confirmDeleteFertId === f.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteFert(f.id);
                              setConfirmDeleteFertId(null);
                            }}
                            className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-tp-danger text-white text-xs font-bold"
                          >
                            Hapus?
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteFertId(null)}
                            className="min-h-[38px] px-2 py-1.5 rounded-lg border border-tp-border-strong text-xs font-semibold text-tp-muted"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteFertId(f.id)}
                          aria-label={`Hapus pemupukan ${f.date}`}
                          className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-tp-danger-border bg-tp-danger-soft hover:bg-tp-danger-soft/80 text-xs font-bold text-tp-danger-text flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Hapus</span>
                        </button>
                      ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
