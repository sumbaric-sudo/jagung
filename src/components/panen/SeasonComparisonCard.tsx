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
      className="bg-white rounded-2xl border border-[#E5E2D9] overflow-hidden"
    >
      <div className="px-4 sm:px-5 py-4 border-b border-[#E5E2D9] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#2C4A1E] shrink-0" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#141815]">
              Perbandingan Kinerja Antar-Musim ({blockName})
            </h2>
          </div>
          <p className="text-xs text-[#57534E] mt-0.5">
            Evaluasi tren produktivitas pipilan 14% KA, kepatuhan hara N-P-K, dan margin bersih tiap siklus.
          </p>
        </div>
        <span className="text-xs font-bold text-[#57534E] tabular-nums shrink-0">
          {rows.length} musim tercatat
        </span>
      </div>

      {rows.length === 1 ? (
        <div className="p-4 sm:p-5 bg-[#FAFAF7] text-xs sm:text-sm text-[#57534E] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <strong className="text-[#141815]">Baseline Musim Tanam {rows[0].seasonNumber} terekam:</strong>{' '}
            {rows[0].yieldTonHa.toFixed(2)} ton/ha · Kepatuhan {rows[0].compliancePct}% · Margin{' '}
            {formatIdr(rows[0].netMarginIdr)}. Grafik tren perbandingan otomatis aktif saat Anda membuka Musim Tanam berikutnya lewat menu{' '}
            <span className="font-semibold text-[#141815]">Pengaturan Petak → Mulai Musim Tanam Baru</span>.
          </div>
        </div>
      ) : (
        <div className="p-4 sm:p-5 space-y-5">
          {/* Visual Yield Comparison Bars */}
          <div className="space-y-2.5">
            <div className="text-xs font-bold text-[#57534E] uppercase">
              Tren Produktivitas Setara Pipilan Kering 14% KA (ton/ha)
            </div>
            <div className="space-y-2">
              {rows.map((row) => {
                const widthPct = Math.min(100, Math.max(4, Math.round((row.yieldTonHa / maxYield) * 100)));
                return (
                  <div key={row.seasonNumber} className="space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="font-bold text-[#141815]">
                        MT {row.seasonNumber}{' '}
                        <span className="font-normal text-[#57534E]">
                          · {row.varietyLabel} {row.isActive ? '(Aktif)' : '(Arsip)'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 font-mono tabular-nums">
                        <span className="font-extrabold text-[#141815]">
                          {row.yieldTonHa.toFixed(2)} t/ha
                        </span>
                        {row.yieldDeltaTonHa !== null && (
                          <span
                            className={`inline-flex items-center text-[11px] font-bold ${
                              row.yieldDeltaTonHa >= 0 ? 'text-[#2C4A1E]' : 'text-[#9B2226]'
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
                    <div className="h-2.5 w-full bg-[#F4F3EE] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          row.isBestYield ? 'bg-[#2C4A1E]' : 'bg-[#6A8B57]'
                        }`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Crisp Tabular Comparison Grid */}
          <div className="overflow-x-auto -mx-4 sm:mx-0">
            <div className="inline-block min-w-full align-middle px-4 sm:px-0">
              <table className="min-w-full border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-y border-[#E5E2D9] bg-[#FAFAF7] text-left text-[11px] font-bold uppercase text-[#57534E]">
                    <th className="py-2.5 pr-3 pl-2">Musim</th>
                    <th className="py-2.5 px-2">Varietas</th>
                    <th className="py-2.5 px-2 text-right">Hasil (14%)</th>
                    <th className="py-2.5 px-2 text-right">Kepatuhan</th>
                    <th className="py-2.5 px-2 text-right">HPP/kg</th>
                    <th className="py-2.5 pl-2 pr-2 text-right">Margin Bersih</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E2D9]">
                  {rows.map((row) => {
                    const isSelected = row.seasonNumber === selectedSeason;
                    return (
                      <tr
                        key={row.seasonNumber}
                        className={`${
                          isSelected ? 'bg-[#EEF4EA]/60' : 'hover:bg-[#FAFAF7]'
                        } transition-colors`}
                      >
                        <td className="py-2.5 pr-3 pl-2 whitespace-nowrap">
                          {onSelectSeason ? (
                            <button
                              type="button"
                              onClick={() => onSelectSeason(row.seasonNumber)}
                              className="text-left font-bold text-[#2C4A1E] hover:underline"
                            >
                              MT {row.seasonNumber} {row.isActive ? '(Aktif)' : ''}
                            </button>
                          ) : (
                            <span className="font-bold text-[#141815]">
                              MT {row.seasonNumber} {row.isActive ? '(Aktif)' : ''}
                            </span>
                          )}
                          <div className="text-[11px] text-[#57534E] font-mono tabular-nums">
                            {row.plantingDate}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-[#141815] max-w-[160px] truncate">
                          {row.varietyLabel}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                          <div className="font-bold text-[#141815]">
                            {row.yieldTonHa.toFixed(2)} t/ha
                          </div>
                          {row.isBestYield && (
                            <div className="text-[10px] font-bold text-[#2C4A1E]">Tertinggi</div>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                          <span className="font-bold text-[#141815]">{row.compliancePct}%</span>
                          {row.complianceDeltaPct !== null && (
                            <div
                              className={`text-[10px] font-semibold ${
                                row.complianceDeltaPct >= 0 ? 'text-[#2C4A1E]' : 'text-[#9B2226]'
                              }`}
                            >
                              {row.complianceDeltaPct >= 0 ? '+' : ''}
                              {row.complianceDeltaPct}%
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums whitespace-nowrap text-[#141815]">
                          {row.hppPerKgDryIdr > 0 ? formatIdr(row.hppPerKgDryIdr) : '—'}
                        </td>
                        <td className="py-2.5 pl-2 pr-2 text-right font-mono tabular-nums whitespace-nowrap">
                          <div
                            className={`font-bold ${
                              row.netMarginIdr >= 0 ? 'text-[#2C4A1E]' : 'text-[#9B2226]'
                            }`}
                          >
                            {formatIdr(row.netMarginIdr)}
                          </div>
                          {row.marginDeltaIdr !== null && (
                            <div
                              className={`text-[10px] font-semibold ${
                                row.marginDeltaIdr >= 0 ? 'text-[#2C4A1E]' : 'text-[#9B2226]'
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
        </div>
      )}
    </section>
  );
};
