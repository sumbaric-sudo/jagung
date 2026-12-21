import React from 'react';
import { ArrowDownRight, ArrowUpRight, Layers } from 'lucide-react';
import type { SeasonComparisonRow } from '../../utils/seasonComparisonEngine';
import { formatIdr } from '../../utils/farmMetrics';

interface SeasonComparisonCardProps {
  blockName: string;
  rows: SeasonComparisonRow[];
  selectedSeason: number;
  onSelectSeason?: (seasonNumber: number) => void;
}

export const SeasonComparisonCard: React.FC<SeasonComparisonCardProps> = ({
  blockName,
  rows,
  selectedSeason,
  onSelectSeason,
}) => {
  if (rows.length === 0) return null;

  const maxYield = Math.max(1, ...rows.map((r) => r.yieldTonHa));

  return (
    <section
      aria-label="Perbandingan Kinerja Antar Musim Tanam"
      className="bg-tp-surface rounded-2xl border border-tp-border overflow-hidden"
    >
      <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-tp-border flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-tp-primary-text shrink-0" aria-hidden="true" />
            <h2 className="text-base font-bold text-tp-ink leading-snug">
              Perbandingan Kinerja Antar-Musim ({blockName})
            </h2>
          </div>
          <p className="text-xs text-tp-muted mt-0.5">
            Tren produktivitas pipilan 14% KA, kepatuhan hara N-P-K, dan margin bersih tiap siklus.
          </p>
        </div>
        <span className="text-xs font-bold text-tp-muted tabular-nums shrink-0 pt-0.5">
          {rows.length} musim
        </span>
      </div>

      {rows.length === 1 ? (
        <div className="p-4 sm:p-5 bg-tp-note space-y-3">
          <div className="grid grid-cols-3 gap-2 sm:gap-3 tabular-nums">
            <div className="rounded-xl bg-tp-surface border border-tp-border p-2.5 sm:p-3">
              <div className="text-[11px] font-semibold text-tp-muted">Hasil 14% KA</div>
              <div className="text-sm sm:text-base font-extrabold text-tp-ink mt-0.5">
                {rows[0].yieldTonHa.toFixed(2)} <span className="text-xs font-semibold text-tp-muted">t/ha</span>
              </div>
            </div>
            <div className="rounded-xl bg-tp-surface border border-tp-border p-2.5 sm:p-3">
              <div className="text-[11px] font-semibold text-tp-muted">Kepatuhan</div>
              <div className="text-sm sm:text-base font-extrabold text-tp-ink mt-0.5">
                {rows[0].compliancePct}%
              </div>
            </div>
            <div className="rounded-xl bg-tp-surface border border-tp-border p-2.5 sm:p-3">
              <div className="text-[11px] font-semibold text-tp-muted">Margin Bersih</div>
              <div
                className={`text-sm sm:text-base font-extrabold mt-0.5 truncate ${
                  rows[0].netMarginIdr >= 0
                    ? 'text-tp-primary-text'
                    : 'text-tp-danger-text'
                }`}
              >
                {formatIdr(rows[0].netMarginIdr)}
              </div>
            </div>
          </div>

          <p className="text-xs text-tp-muted leading-relaxed">
            Baseline <strong className="text-tp-ink">MT {rows[0].seasonNumber}</strong> terekam.
            Grafik tren perbandingan otomatis aktif setelah Anda membuka Musim Tanam berikutnya melalui{' '}
            <strong className="text-tp-ink">Edit Profil → Mulai Musim Tanam Baru</strong>.
          </p>
        </div>
      ) : (
        <div className="p-4 sm:p-5 space-y-4">
          {/* Visual Yield Comparison Bars */}
          <div className="space-y-2.5">
            <div className="text-xs font-bold text-tp-muted tracking-wide uppercase">
              Tren Produktivitas Pipilan Kering 14% KA (ton/ha)
            </div>
            <div className="space-y-2.5">
              {rows.map((row) => {
                const widthPct = Math.min(100, Math.max(4, Math.round((row.yieldTonHa / maxYield) * 100)));
                return (
                  <div key={row.seasonNumber} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="font-bold text-tp-ink min-w-0 truncate">
                        MT {row.seasonNumber}{' '}
                        <span className="font-normal text-tp-muted">
                          · {row.varietyLabel} {row.isActive ? '(Aktif)' : ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 font-mono tabular-nums shrink-0">
                        <span className="font-extrabold text-tp-ink">
                          {row.yieldTonHa.toFixed(2)} t/ha
                        </span>
                        {row.yieldDeltaTonHa !== null && (
                          <span
                            className={`inline-flex items-center text-[11px] font-bold ${
                              row.yieldDeltaTonHa >= 0 ? 'text-tp-primary-text' : 'text-tp-danger-text'
                            }`}
                          >
                            {row.yieldDeltaTonHa >= 0 ? (
                              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            {row.yieldDeltaTonHa >= 0 ? '+' : ''}
                            {row.yieldDeltaTonHa.toFixed(2)}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="h-2.5 w-full bg-tp-note rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          row.isBestYield ? 'bg-tp-primary' : 'bg-tp-primary/65'
                        }`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mobile-First Season Comparison Cards */}
          <div className="md:hidden space-y-2.5">
            {rows.map((row) => {
              const isSelected = row.seasonNumber === selectedSeason;
              return (
                <div
                  key={row.seasonNumber}
                  className={`rounded-xl border p-3 space-y-2.5 transition-colors ${
                    isSelected
                      ? 'border-tp-primary bg-tp-primary-soft/55'
                      : 'border-tp-border bg-tp-note'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        {onSelectSeason ? (
                          <button
                            type="button"
                            onClick={() => onSelectSeason(row.seasonNumber)}
                            className="text-sm font-extrabold text-tp-primary-text hover:underline text-left"
                          >
                            MT {row.seasonNumber} {row.isActive ? '(Aktif)' : ''}
                          </button>
                        ) : (
                          <span className="text-sm font-extrabold text-tp-ink">
                            MT {row.seasonNumber} {row.isActive ? '(Aktif)' : ''}
                          </span>
                        )}
                        {row.isBestYield && (
                          <span className="text-[11px] font-bold text-tp-primary-text">
                            · Hasil Tertinggi
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-tp-muted truncate mt-0.5">
                        {row.varietyLabel} · Tanam {row.plantingDate}
                      </div>
                    </div>

                    {onSelectSeason && !isSelected && (
                      <button
                        type="button"
                        onClick={() => onSelectSeason(row.seasonNumber)}
                        className="min-h-[32px] px-2.5 rounded-lg border border-tp-border-strong bg-tp-surface text-[11px] font-bold text-tp-ink shrink-0"
                      >
                        Lihat
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 tabular-nums">
                    <div className="rounded-lg bg-tp-surface border border-tp-border px-2.5 py-2">
                      <div className="text-[11px] text-tp-muted">Hasil (14% KA)</div>
                      <div className="text-sm font-extrabold text-tp-ink">
                        {row.yieldTonHa.toFixed(2)} t/ha
                      </div>
                    </div>

                    <div className="rounded-lg bg-tp-surface border border-tp-border px-2.5 py-2">
                      <div className="text-[11px] text-tp-muted">Kepatuhan Hara</div>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-sm font-extrabold text-tp-ink">
                          {row.compliancePct}%
                        </span>
                        {row.complianceDeltaPct !== null && (
                          <span
                            className={`text-[11px] font-bold ${
                              row.complianceDeltaPct >= 0
                                ? 'text-tp-primary-text'
                                : 'text-tp-danger-text'
                            }`}
                          >
                            {row.complianceDeltaPct >= 0 ? '+' : ''}
                            {row.complianceDeltaPct}%
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="rounded-lg bg-tp-surface border border-tp-border px-2.5 py-2">
                      <div className="text-[11px] text-tp-muted">HPP / kg</div>
                      <div className="text-sm font-bold text-tp-ink truncate">
                        {row.hppPerKgDryIdr > 0 ? formatIdr(row.hppPerKgDryIdr) : '—'}
                      </div>
                    </div>

                    <div className="rounded-lg bg-tp-surface border border-tp-border px-2.5 py-2">
                      <div className="text-[11px] text-tp-muted">Margin Bersih</div>
                      <div
                        className={`text-sm font-extrabold truncate ${
                          row.netMarginIdr >= 0
                            ? 'text-tp-primary-text'
                            : 'text-tp-danger-text'
                        }`}
                      >
                        {formatIdr(row.netMarginIdr)}
                      </div>
                      {row.marginDeltaIdr !== null && (
                        <div
                          className={`text-[10px] font-semibold truncate ${
                            row.marginDeltaIdr >= 0
                              ? 'text-tp-primary-text'
                              : 'text-tp-danger-text'
                          }`}
                        >
                          {row.marginDeltaIdr >= 0 ? '+' : ''}
                          {formatIdr(row.marginDeltaIdr)}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Crisp Desktop Tabular Comparison Grid */}
          <div className="hidden md:block overflow-x-auto">
            <table className="min-w-full border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-y border-tp-border bg-tp-note text-left text-[11px] font-bold uppercase text-tp-muted">
                  <th className="py-2.5 pr-3 pl-2.5">Musim</th>
                  <th className="py-2.5 px-2.5">Varietas</th>
                  <th className="py-2.5 px-2.5 text-right">Hasil (14%)</th>
                  <th className="py-2.5 px-2.5 text-right">Kepatuhan</th>
                  <th className="py-2.5 px-2.5 text-right">HPP/kg</th>
                  <th className="py-2.5 pl-2.5 pr-2.5 text-right">Margin Bersih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-tp-border">
                {rows.map((row) => {
                  const isSelected = row.seasonNumber === selectedSeason;
                  return (
                    <tr
                      key={row.seasonNumber}
                      className={`${
                        isSelected
                          ? 'bg-tp-primary-soft/60'
                          : 'hover:bg-tp-note'
                      } transition-colors`}
                    >
                      <td className="py-2.5 pr-3 pl-2.5 whitespace-nowrap">
                        {onSelectSeason ? (
                          <button
                            type="button"
                            onClick={() => onSelectSeason(row.seasonNumber)}
                            className="text-left font-bold text-tp-primary-text hover:underline"
                          >
                            MT {row.seasonNumber} {row.isActive ? '(Aktif)' : ''}
                          </button>
                        ) : (
                          <span className="font-bold text-tp-ink">
                            MT {row.seasonNumber} {row.isActive ? '(Aktif)' : ''}
                          </span>
                        )}
                        <div className="text-[11px] text-tp-muted font-mono tabular-nums">
                          {row.plantingDate}
                        </div>
                      </td>
                      <td className="py-2.5 px-2.5 text-tp-ink max-w-[180px] truncate">
                        {row.varietyLabel}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="font-bold text-tp-ink">
                          {row.yieldTonHa.toFixed(2)} t/ha
                        </div>
                        {row.isBestYield && (
                          <div className="text-[10px] font-bold text-tp-primary-text">Tertinggi</div>
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                        <span className="font-bold text-tp-ink">{row.compliancePct}%</span>
                        {row.complianceDeltaPct !== null && (
                          <div
                            className={`text-[10px] font-semibold ${
                              row.complianceDeltaPct >= 0 ? 'text-tp-primary-text' : 'text-tp-danger-text'
                            }`}
                          >
                            {row.complianceDeltaPct >= 0 ? '+' : ''}
                            {row.complianceDeltaPct}%
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap text-tp-ink">
                        {row.hppPerKgDryIdr > 0 ? formatIdr(row.hppPerKgDryIdr) : '—'}
                      </td>
                      <td className="py-2.5 pl-2.5 pr-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                        <div
                          className={`font-bold ${
                            row.netMarginIdr >= 0 ? 'text-tp-primary-text' : 'text-tp-danger-text'
                          }`}
                        >
                          {formatIdr(row.netMarginIdr)}
                        </div>
                        {row.marginDeltaIdr !== null && (
                          <div
                            className={`text-[10px] font-semibold ${
                              row.marginDeltaIdr >= 0 ? 'text-tp-primary-text' : 'text-tp-danger-text'
                            }`}
                          >
                            {row.marginDeltaIdr >= 0 ? '+' : ''}
                            {formatIdr(row.marginDeltaIdr)}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
