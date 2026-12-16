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
      className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] overflow-hidden"
    >
      <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-[#E5E2D9] dark:border-[#27332A] flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#1C5D24] dark:text-[#6EE07E] shrink-0" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#141815] dark:text-[#F1F5F1] leading-snug">
              Perbandingan Kinerja Antar-Musim ({blockName})
            </h2>
          </div>
          <p className="text-xs text-[#57534E] dark:text-[#A4B2A6] mt-0.5">
            Tren produktivitas pipilan 14% KA, kepatuhan hara N-P-K, dan margin bersih tiap siklus.
          </p>
        </div>
        <span className="text-xs font-bold text-[#57534E] dark:text-[#A4B2A6] tabular-nums shrink-0 pt-0.5">
          {rows.length} musim
        </span>
      </div>

      {rows.length === 1 ? (
        <div className="p-4 sm:p-5 bg-[#FAFAF7] dark:bg-[#131914] space-y-3">
          <div className="grid grid-cols-3 gap-2 sm:gap-3 tabular-nums">
            <div className="rounded-xl bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A] p-2.5 sm:p-3">
              <div className="text-[11px] font-semibold text-[#57534E] dark:text-[#A4B2A6]">Hasil 14% KA</div>
              <div className="text-sm sm:text-base font-extrabold text-[#141815] dark:text-[#F1F5F1] mt-0.5">
                {rows[0].yieldTonHa.toFixed(2)} <span className="text-xs font-semibold text-[#57534E] dark:text-[#A4B2A6]">t/ha</span>
              </div>
            </div>
            <div className="rounded-xl bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A] p-2.5 sm:p-3">
              <div className="text-[11px] font-semibold text-[#57534E] dark:text-[#A4B2A6]">Kepatuhan</div>
              <div className="text-sm sm:text-base font-extrabold text-[#141815] dark:text-[#F1F5F1] mt-0.5">
                {rows[0].compliancePct}%
              </div>
            </div>
            <div className="rounded-xl bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A] p-2.5 sm:p-3">
              <div className="text-[11px] font-semibold text-[#57534E] dark:text-[#A4B2A6]">Margin Bersih</div>
              <div
                className={`text-sm sm:text-base font-extrabold mt-0.5 truncate ${
                  rows[0].netMarginIdr >= 0
                    ? 'text-[#1C5D24] dark:text-[#6EE07E]'
                    : 'text-[#9B2226] dark:text-[#FCA5A5]'
                }`}
              >
                {formatIdr(rows[0].netMarginIdr)}
              </div>
            </div>
          </div>

          <p className="text-xs text-[#57534E] dark:text-[#A4B2A6] leading-relaxed">
            Baseline <strong className="text-[#141815] dark:text-[#F1F5F1]">MT {rows[0].seasonNumber}</strong> terekam.
            Grafik tren perbandingan otomatis aktif setelah Anda membuka Musim Tanam berikutnya melalui{' '}
            <strong className="text-[#141815] dark:text-[#F1F5F1]">Edit Profil → Mulai Musim Tanam Baru</strong>.
          </p>
        </div>
      ) : (
        <div className="p-4 sm:p-5 space-y-4">
          {/* Visual Yield Comparison Bars */}
          <div className="space-y-2.5">
            <div className="text-xs font-bold text-[#57534E] dark:text-[#A4B2A6] tracking-wide uppercase">
              Tren Produktivitas Pipilan Kering 14% KA (ton/ha)
            </div>
            <div className="space-y-2.5">
              {rows.map((row) => {
                const widthPct = Math.min(100, Math.max(4, Math.round((row.yieldTonHa / maxYield) * 100)));
                return (
                  <div key={row.seasonNumber} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="font-bold text-[#141815] dark:text-[#F1F5F1] min-w-0 truncate">
                        MT {row.seasonNumber}{' '}
                        <span className="font-normal text-[#57534E] dark:text-[#A4B2A6]">
                          · {row.varietyLabel} {row.isActive ? '(Aktif)' : ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 font-mono tabular-nums shrink-0">
                        <span className="font-extrabold text-[#141815] dark:text-[#F1F5F1]">
                          {row.yieldTonHa.toFixed(2)} t/ha
                        </span>
                        {row.yieldDeltaTonHa !== null && (
                          <span
                            className={`inline-flex items-center text-[11px] font-bold ${
                              row.yieldDeltaTonHa >= 0 ? 'text-[#1C5D24] dark:text-[#6EE07E]' : 'text-[#9B2226] dark:text-[#FCA5A5]'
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
                    <div className="h-2.5 w-full bg-[#F4F3EE] dark:bg-[#1C251E] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          row.isBestYield ? 'bg-[#1C5D24] dark:bg-[#38A849]' : 'bg-[#6A8B57] dark:bg-[#5F8A5B]'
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
                      ? 'border-[#1C5D24] dark:border-[#38A849] bg-[#EEF4EA]/55 dark:bg-[#142618]'
                      : 'border-[#E5E2D9] dark:border-[#27332A] bg-[#FAFAF7] dark:bg-[#131914]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        {onSelectSeason ? (
                          <button
                            type="button"
                            onClick={() => onSelectSeason(row.seasonNumber)}
                            className="text-sm font-extrabold text-[#1C5D24] dark:text-[#6EE07E] hover:underline text-left"
                          >
                            MT {row.seasonNumber} {row.isActive ? '(Aktif)' : ''}
                          </button>
                        ) : (
                          <span className="text-sm font-extrabold text-[#141815] dark:text-[#F1F5F1]">
                            MT {row.seasonNumber} {row.isActive ? '(Aktif)' : ''}
                          </span>
                        )}
                        {row.isBestYield && (
                          <span className="text-[11px] font-bold text-[#1C5D24] dark:text-[#6EE07E]">
                            · Hasil Tertinggi
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#57534E] dark:text-[#A4B2A6] truncate mt-0.5">
                        {row.varietyLabel} · Tanam {row.plantingDate}
                      </div>
                    </div>

                    {onSelectSeason && !isSelected && (
                      <button
                        type="button"
                        onClick={() => onSelectSeason(row.seasonNumber)}
                        className="min-h-[32px] px-2.5 rounded-lg border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#161D17] text-[11px] font-bold text-[#141815] dark:text-[#F1F5F1] shrink-0"
                      >
                        Lihat
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 tabular-nums">
                    <div className="rounded-lg bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A] px-2.5 py-2">
                      <div className="text-[11px] text-[#57534E] dark:text-[#A4B2A6]">Hasil (14% KA)</div>
                      <div className="text-sm font-extrabold text-[#141815] dark:text-[#F1F5F1]">
                        {row.yieldTonHa.toFixed(2)} t/ha
                      </div>
                    </div>

                    <div className="rounded-lg bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A] px-2.5 py-2">
                      <div className="text-[11px] text-[#57534E] dark:text-[#A4B2A6]">Kepatuhan Hara</div>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-sm font-extrabold text-[#141815] dark:text-[#F1F5F1]">
                          {row.compliancePct}%
                        </span>
                        {row.complianceDeltaPct !== null && (
                          <span
                            className={`text-[11px] font-bold ${
                              row.complianceDeltaPct >= 0
                                ? 'text-[#1C5D24] dark:text-[#6EE07E]'
                                : 'text-[#9B2226] dark:text-[#FCA5A5]'
                            }`}
                          >
                            {row.complianceDeltaPct >= 0 ? '+' : ''}
                            {row.complianceDeltaPct}%
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="rounded-lg bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A] px-2.5 py-2">
                      <div className="text-[11px] text-[#57534E] dark:text-[#A4B2A6]">HPP / kg</div>
                      <div className="text-sm font-bold text-[#141815] dark:text-[#F1F5F1] truncate">
                        {row.hppPerKgDryIdr > 0 ? formatIdr(row.hppPerKgDryIdr) : '—'}
                      </div>
                    </div>

                    <div className="rounded-lg bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A] px-2.5 py-2">
                      <div className="text-[11px] text-[#57534E] dark:text-[#A4B2A6]">Margin Bersih</div>
                      <div
                        className={`text-sm font-extrabold truncate ${
                          row.netMarginIdr >= 0
                            ? 'text-[#1C5D24] dark:text-[#6EE07E]'
                            : 'text-[#9B2226] dark:text-[#FCA5A5]'
                        }`}
                      >
                        {formatIdr(row.netMarginIdr)}
                      </div>
                      {row.marginDeltaIdr !== null && (
                        <div
                          className={`text-[10px] font-semibold truncate ${
                            row.marginDeltaIdr >= 0
                              ? 'text-[#1C5D24] dark:text-[#6EE07E]'
                              : 'text-[#9B2226] dark:text-[#FCA5A5]'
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
                <tr className="border-y border-[#E5E2D9] dark:border-[#27332A] bg-[#FAFAF7] dark:bg-[#131914] text-left text-[11px] font-bold uppercase text-[#57534E] dark:text-[#A4B2A6]">
                  <th className="py-2.5 pr-3 pl-2.5">Musim</th>
                  <th className="py-2.5 px-2.5">Varietas</th>
                  <th className="py-2.5 px-2.5 text-right">Hasil (14%)</th>
                  <th className="py-2.5 px-2.5 text-right">Kepatuhan</th>
                  <th className="py-2.5 px-2.5 text-right">HPP/kg</th>
                  <th className="py-2.5 pl-2.5 pr-2.5 text-right">Margin Bersih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E2D9] dark:divide-[#27332A]">
                {rows.map((row) => {
                  const isSelected = row.seasonNumber === selectedSeason;
                  return (
                    <tr
                      key={row.seasonNumber}
                      className={`${
                        isSelected
                          ? 'bg-[#EEF4EA]/60 dark:bg-[#142618]'
                          : 'hover:bg-[#FAFAF7] dark:hover:bg-[#1C251E]/60'
                      } transition-colors`}
                    >
                      <td className="py-2.5 pr-3 pl-2.5 whitespace-nowrap">
                        {onSelectSeason ? (
                          <button
                            type="button"
                            onClick={() => onSelectSeason(row.seasonNumber)}
                            className="text-left font-bold text-[#1C5D24] dark:text-[#6EE07E] hover:underline"
                          >
                            MT {row.seasonNumber} {row.isActive ? '(Aktif)' : ''}
                          </button>
                        ) : (
                          <span className="font-bold text-[#141815] dark:text-[#F1F5F1]">
                            MT {row.seasonNumber} {row.isActive ? '(Aktif)' : ''}
                          </span>
                        )}
                        <div className="text-[11px] text-[#57534E] dark:text-[#A4B2A6] font-mono tabular-nums">
                          {row.plantingDate}
                        </div>
                      </td>
                      <td className="py-2.5 px-2.5 text-[#141815] dark:text-[#F1F5F1] max-w-[180px] truncate">
                        {row.varietyLabel}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="font-bold text-[#141815] dark:text-[#F1F5F1]">
                          {row.yieldTonHa.toFixed(2)} t/ha
                        </div>
                        {row.isBestYield && (
                          <div className="text-[10px] font-bold text-[#1C5D24] dark:text-[#6EE07E]">Tertinggi</div>
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                        <span className="font-bold text-[#141815] dark:text-[#F1F5F1]">{row.compliancePct}%</span>
                        {row.complianceDeltaPct !== null && (
                          <div
                            className={`text-[10px] font-semibold ${
                              row.complianceDeltaPct >= 0 ? 'text-[#1C5D24] dark:text-[#6EE07E]' : 'text-[#9B2226] dark:text-[#FCA5A5]'
                            }`}
                          >
                            {row.complianceDeltaPct >= 0 ? '+' : ''}
                            {row.complianceDeltaPct}%
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap text-[#141815] dark:text-[#F1F5F1]">
                        {row.hppPerKgDryIdr > 0 ? formatIdr(row.hppPerKgDryIdr) : '—'}
                      </td>
                      <td className="py-2.5 pl-2.5 pr-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                        <div
                          className={`font-bold ${
                            row.netMarginIdr >= 0 ? 'text-[#1C5D24] dark:text-[#6EE07E]' : 'text-[#9B2226] dark:text-[#FCA5A5]'
                          }`}
                        >
                          {formatIdr(row.netMarginIdr)}
                        </div>
                        {row.marginDeltaIdr !== null && (
                          <div
                            className={`text-[10px] font-semibold ${
                              row.marginDeltaIdr >= 0 ? 'text-[#1C5D24] dark:text-[#6EE07E]' : 'text-[#9B2226] dark:text-[#FCA5A5]'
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
