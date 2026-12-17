import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, ChevronDown, ChevronUp, MapPin } from 'lucide-react';
import {
  paginateItems,
  type VarietyPerformanceSummary,
  type VillagePerformanceSummary,
} from '../../utils/researchAnalyticsEngine';
import { formatIdr } from '../../utils/farmMetrics';

const VILLAGE_PAGE_SIZE = 10;

interface VarietyPerformanceCardProps {
  varieties: VarietyPerformanceSummary[];
  villages: VillagePerformanceSummary[];
}

export const VarietyPerformanceCard: React.FC<VarietyPerformanceCardProps> = ({
  varieties,
  villages,
}) => {
  const [expanded, setExpanded] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [activeTab, setActiveTab] = useState<'variety' | 'village'>('variety');
  const [villagePage, setVillagePage] = useState(1);

  const pagedVillages = useMemo(
    () => paginateItems(villages, villagePage, VILLAGE_PAGE_SIZE),
    [villages, villagePage]
  );

  useEffect(() => {
    setVillagePage(1);
  }, [villages.length]);

  if (varieties.length === 0 && villages.length === 0) return null;

  const maxVarietyYield = Math.max(1, ...varieties.map((v) => v.avgYieldTonHa));
  const topVariety = varieties[0];

  return (
    <section
      aria-label="Komparasi Kinerja Varietas dan Rekap Desa"
      className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] overflow-hidden"
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="w-full px-3.5 sm:px-5 py-3 sm:py-3.5 flex items-center justify-between gap-2.5 bg-[#FAFAF7] dark:bg-[#131914] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E] text-left transition-colors"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <BarChart3 className="w-4 h-4 text-[#1C5D24] dark:text-[#6EE07E] shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-bold text-[#141815] dark:text-[#F1F5F1] leading-snug">
              Benchmark Varietas &amp; Sebaran Desa
            </h2>
            <p className="text-[11px] sm:text-xs text-[#57534E] dark:text-[#A4B2A6] mt-0.5 tabular-nums truncate">
              {varieties.length} varietas · {villages.length} desa
              {topVariety
                ? ` · Tertinggi: ${topVariety.varietyName} (${topVariety.avgYieldTonHa.toFixed(1)} t/ha)`
                : ''}
            </p>
          </div>
        </div>
        {expanded ? (
          <ChevronUp className="w-5 h-5 text-[#57534E] dark:text-[#A4B2A6] shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-5 h-5 text-[#57534E] dark:text-[#A4B2A6] shrink-0" aria-hidden="true" />
        )}
      </button>

      {expanded && (
        <div className="p-3.5 sm:p-4 border-t border-[#E5E2D9] dark:border-[#27332A] space-y-3.5">
          {/* Symmetrical Tab Switch */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <p className="text-[11px] sm:text-xs text-[#57534E] dark:text-[#A4B2A6]">
              Capaian pipilan 14% KA terhadap potensi katalog, kepatuhan N-P-K, HPP/kg, dan margin/ha.
            </p>
            <div
              role="tablist"
              aria-label="Pilih Dimensi Benchmark Riset"
              className="grid grid-cols-2 w-full sm:w-auto sm:inline-grid bg-[#F4F3EE] dark:bg-[#1C251E] border border-[#D6D2C5] dark:border-[#344438] rounded-xl p-1 gap-1 shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'variety'}
                onClick={() => setActiveTab('variety')}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                  activeTab === 'variety'
                    ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white'
                    : 'text-[#57534E] dark:text-[#A4B2A6] hover:bg-white dark:hover:bg-[#243027]'
                }`}
              >
                Per Varietas ({varieties.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'village'}
                onClick={() => setActiveTab('village')}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                  activeTab === 'village'
                    ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white'
                    : 'text-[#57534E] dark:text-[#A4B2A6] hover:bg-white dark:hover:bg-[#243027]'
                }`}
              >
                Per Desa ({villages.length})
              </button>
            </div>
          </div>

          {activeTab === 'variety' ? (
            <div className="space-y-3.5">
              {/* Compact Visual Bar Comparison */}
              <div className="space-y-2">
                {varieties.slice(0, 6).map((v) => {
                  const pct = Math.min(
                    100,
                    Math.max(4, Math.round((v.avgYieldTonHa / maxVarietyYield) * 100))
                  );
                  return (
                    <div key={v.varietyKey} className="space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs">
                        <div className="font-bold text-[#141815] dark:text-[#F1F5F1] min-w-0">
                          {v.varietyName}{' '}
                          <span className="font-normal text-[#57534E] dark:text-[#A4B2A6]">
                            ({v.plotCount} pt · {v.totalAreaHa} ha)
                          </span>
                          {v.isTopYield && (
                            <span className="ml-1 text-[10px] font-extrabold text-[#1C5D24] dark:text-[#6EE07E]">
                              ★ Tertinggi
                            </span>
                          )}
                        </div>
                        <div className="font-mono tabular-nums text-[#141815] dark:text-[#F1F5F1] font-bold">
                          {v.avgYieldTonHa.toFixed(2)} t/ha{' '}
                          <span className="font-normal text-[11px] text-[#57534E] dark:text-[#A4B2A6]">
                            ({v.potentialAttainmentPct}% pot. {v.catalogPotentialTonHa.toFixed(1)})
                          </span>
                        </div>
                      </div>
                      <div className="h-2 w-full bg-[#F4F3EE] dark:bg-[#1C251E] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            v.isTopYield
                              ? 'bg-[#1C5D24] dark:bg-[#38A849]'
                              : 'bg-[#6A8B57] dark:bg-[#5F8A5B]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Mobile Compact Cards (no horizontal scroll) */}
              <div className="md:hidden space-y-2">
                {varieties.map((v) => (
                  <div
                    key={v.varietyKey}
                    className="p-3 rounded-xl bg-[#FAFAF7] dark:bg-[#131914] border border-[#E5E2D9] dark:border-[#27332A] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-bold text-xs text-[#141815] dark:text-[#F1F5F1] truncate">
                        {v.varietyName}
                      </div>
                      <span className="text-[11px] font-mono text-[#57534E] dark:text-[#A4B2A6] shrink-0 tabular-nums">
                        {v.plotCount} petak · {v.totalAreaHa} ha
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px] tabular-nums">
                      <div>
                        <span className="text-[#57534E] dark:text-[#A4B2A6] block">Rata-rata 14%</span>
                        <strong className="font-mono text-xs text-[#141815] dark:text-[#F1F5F1]">
                          {v.avgYieldTonHa.toFixed(2)} t/ha
                        </strong>
                      </div>
                      <div>
                        <span className="text-[#57534E] dark:text-[#A4B2A6] block">Kepatuhan Hara</span>
                        <strong className="font-mono text-xs text-[#2E7D32] dark:text-[#6EE07E]">
                          {v.avgCompliancePct}%
                        </strong>
                      </div>
                      <div>
                        <span className="text-[#57534E] dark:text-[#A4B2A6] block">HPP / kg</span>
                        <strong className="font-mono text-xs text-[#141815] dark:text-[#F1F5F1]">
                          {v.avgHppPerKgIdr > 0 ? formatIdr(v.avgHppPerKgIdr) : '—'}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[#57534E] dark:text-[#A4B2A6] block">Margin / Ha</span>
                        <strong
                          className={`font-mono text-xs ${
                            v.avgNetMarginPerHaIdr >= 0
                              ? 'text-[#1C5D24] dark:text-[#6EE07E]'
                              : 'text-[#9B2226] dark:text-[#FCA5A5]'
                          }`}
                        >
                          {formatIdr(v.avgNetMarginPerHaIdr)}
                        </strong>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop / Tablet Full Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="min-w-full border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-y border-[#E5E2D9] dark:border-[#27332A] bg-[#FAFAF7] dark:bg-[#131914] text-left text-[11px] font-bold uppercase text-[#57534E] dark:text-[#A4B2A6]">
                      <th className="py-2 pr-3 pl-2">Varietas</th>
                      <th className="py-2 px-2 text-right">Petak / Luas</th>
                      <th className="py-2 px-2 text-right">Rata-rata 14%</th>
                      <th className="py-2 px-2 text-right">Kepatuhan</th>
                      <th className="py-2 px-2 text-right">HPP/kg</th>
                      <th className="py-2 pl-2 pr-2 text-right">Margin / Ha</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E2D9] dark:divide-[#27332A]">
                    {varieties.map((v) => (
                      <tr key={v.varietyKey} className="hover:bg-[#FAFAF7] dark:hover:bg-[#1C251E]/60">
                        <td className="py-2 pr-3 pl-2 font-bold text-[#141815] dark:text-[#F1F5F1] whitespace-nowrap">
                          {v.varietyName}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-[#57534E] dark:text-[#A4B2A6] whitespace-nowrap">
                          {v.plotCount} · {v.totalAreaHa} ha
                        </td>
                        <td className="py-2 px-2 text-right font-mono font-bold tabular-nums text-[#141815] dark:text-[#F1F5F1] whitespace-nowrap">
                          {v.avgYieldTonHa.toFixed(2)} t/ha
                        </td>
                        <td className="py-2 px-2 text-right font-mono font-bold tabular-nums text-[#2E7D32] dark:text-[#6EE07E] whitespace-nowrap">
                          {v.avgCompliancePct}%
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-[#141815] dark:text-[#F1F5F1] whitespace-nowrap">
                          {v.avgHppPerKgIdr > 0 ? formatIdr(v.avgHppPerKgIdr) : '—'}
                        </td>
                        <td
                          className={`py-2 pl-2 pr-2 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                            v.avgNetMarginPerHaIdr >= 0
                              ? 'text-[#1C5D24] dark:text-[#6EE07E]'
                              : 'text-[#9B2226] dark:text-[#FCA5A5]'
                          }`}
                        >
                          {formatIdr(v.avgNetMarginPerHaIdr)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Mobile Compact Village Cards */}
              <div className="md:hidden space-y-2">
                {pagedVillages.items.map((vil) => (
                  <div
                    key={vil.villageName}
                    className="p-3 rounded-xl bg-[#FAFAF7] dark:bg-[#131914] border border-[#E5E2D9] dark:border-[#27332A] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-bold text-xs text-[#141815] dark:text-[#F1F5F1] min-w-0 truncate">
                        <MapPin className="w-3.5 h-3.5 text-[#1C5D24] dark:text-[#6EE07E] shrink-0" aria-hidden="true" />
                        <span className="truncate">{vil.villageName}</span>
                      </span>
                      <span className="text-[11px] font-mono text-[#57534E] dark:text-[#A4B2A6] shrink-0 tabular-nums">
                        {vil.plotCount} pt · {vil.totalAreaHa} ha
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px] tabular-nums">
                      <div>
                        <span className="text-[#57534E] dark:text-[#A4B2A6] block">Hasil 14%</span>
                        <strong className="font-mono text-xs text-[#141815] dark:text-[#F1F5F1]">
                          {vil.avgYieldTonHa.toFixed(2)} t/ha
                        </strong>
                      </div>
                      <div>
                        <span className="text-[#57534E] dark:text-[#A4B2A6] block">Kepatuhan</span>
                        <strong className="font-mono text-xs text-[#2E7D32] dark:text-[#6EE07E]">
                          {vil.avgCompliancePct}%
                        </strong>
                      </div>
                      <div>
                        <span className="text-[#57534E] dark:text-[#A4B2A6] block">Status (H/K/M)</span>
                        <span className="font-mono text-xs font-bold">
                          <span className="text-[#1C5D24] dark:text-[#6EE07E]">{vil.healthCounts.HIJAU}H</span>
                          {' · '}
                          <span className="text-[#B45309] dark:text-[#FCD34D]">{vil.healthCounts.KUNING}K</span>
                          {' · '}
                          <span className="text-[#9B2226] dark:text-[#FCA5A5]">{vil.healthCounts.MERAH}M</span>
                        </span>
                      </div>
                      <div>
                        <span className="text-[#57534E] dark:text-[#A4B2A6] block">Margin / Ha</span>
                        <strong
                          className={`font-mono text-xs ${
                            vil.avgNetMarginPerHaIdr >= 0
                              ? 'text-[#1C5D24] dark:text-[#6EE07E]'
                              : 'text-[#9B2226] dark:text-[#FCA5A5]'
                          }`}
                        >
                          {formatIdr(vil.avgNetMarginPerHaIdr)}
                        </strong>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop / Tablet Full Village Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="min-w-full border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-y border-[#E5E2D9] dark:border-[#27332A] bg-[#FAFAF7] dark:bg-[#131914] text-left text-[11px] font-bold uppercase text-[#57534E] dark:text-[#A4B2A6]">
                      <th className="py-2 pr-3 pl-2">Desa / Wilayah</th>
                      <th className="py-2 px-2 text-right">Petak / Luas</th>
                      <th className="py-2 px-2 text-right">Hasil 14%</th>
                      <th className="py-2 px-2 text-right">Kepatuhan</th>
                      <th className="py-2 px-2 text-right">Status Petak (H/K/M)</th>
                      <th className="py-2 pl-2 pr-2 text-right">Margin / Ha</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E2D9] dark:divide-[#27332A]">
                    {pagedVillages.items.map((vil) => (
                      <tr key={vil.villageName} className="hover:bg-[#FAFAF7] dark:hover:bg-[#1C251E]/60">
                        <td className="py-2 pr-3 pl-2 font-bold text-[#141815] dark:text-[#F1F5F1] whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-[#1C5D24] dark:text-[#6EE07E] shrink-0" aria-hidden="true" />
                            <span>{vil.villageName}</span>
                          </span>
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-[#57534E] dark:text-[#A4B2A6] whitespace-nowrap">
                          {vil.plotCount} · {vil.totalAreaHa} ha
                        </td>
                        <td className="py-2 px-2 text-right font-mono font-bold tabular-nums text-[#141815] dark:text-[#F1F5F1] whitespace-nowrap">
                          {vil.avgYieldTonHa.toFixed(2)} t/ha
                        </td>
                        <td className="py-2 px-2 text-right font-mono font-bold tabular-nums text-[#2E7D32] dark:text-[#6EE07E] whitespace-nowrap">
                          {vil.avgCompliancePct}%
                        </td>
                        <td className="py-2 px-2 text-right font-mono text-xs tabular-nums whitespace-nowrap text-[#57534E] dark:text-[#A4B2A6]">
                          <span className="font-bold text-[#1C5D24] dark:text-[#6EE07E]">
                            {vil.healthCounts.HIJAU}H
                          </span>
                          {' · '}
                          <span className="font-bold text-[#B45309] dark:text-[#FCD34D]">
                            {vil.healthCounts.KUNING}K
                          </span>
                          {' · '}
                          <span className="font-bold text-[#9B2226] dark:text-[#FCA5A5]">
                            {vil.healthCounts.MERAH}M
                          </span>
                        </td>
                        <td
                          className={`py-2 pl-2 pr-2 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                            vil.avgNetMarginPerHaIdr >= 0
                              ? 'text-[#1C5D24] dark:text-[#6EE07E]'
                              : 'text-[#9B2226] dark:text-[#FCA5A5]'
                          }`}
                        >
                          {formatIdr(vil.avgNetMarginPerHaIdr)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {pagedVillages.totalPages > 1 && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] sm:text-xs text-[#57534E] dark:text-[#A4B2A6]">
                  <span className="tabular-nums font-semibold">
                    Hal {pagedVillages.page} / {pagedVillages.totalPages} · {pagedVillages.totalItems} desa
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={pagedVillages.page <= 1}
                      onClick={() => setVillagePage((p) => Math.max(1, p - 1))}
                      className="min-h-[34px] px-3 py-1 rounded-lg border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] hover:bg-[#F4F3EE] dark:hover:bg-[#243027] disabled:opacity-40 font-bold text-[#141815] dark:text-[#F1F5F1] transition-colors"
                    >
                      Prev
                    </button>
                    <button
                      type="button"
                      disabled={pagedVillages.page >= pagedVillages.totalPages}
                      onClick={() => setVillagePage((p) => Math.min(pagedVillages.totalPages, p + 1))}
                      className="min-h-[34px] px-3 py-1 rounded-lg border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] hover:bg-[#F4F3EE] dark:hover:bg-[#243027] disabled:opacity-40 font-bold text-[#141815] dark:text-[#F1F5F1] transition-colors"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
