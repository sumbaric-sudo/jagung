import React, { useState } from 'react';
import { BarChart3, MapPin } from 'lucide-react';
import type {
  VarietyPerformanceSummary,
  VillagePerformanceSummary,
} from '../../utils/researchAnalyticsEngine';
import { formatIdr } from '../../utils/farmMetrics';

interface VarietyPerformanceCardProps {
  varieties: VarietyPerformanceSummary[];
  villages: VillagePerformanceSummary[];
}

export const VarietyPerformanceCard: React.FC<VarietyPerformanceCardProps> = ({
  varieties,
  villages,
}) => {
  const [activeTab, setActiveTab] = useState<'variety' | 'village'>('variety');

  if (varieties.length === 0 && villages.length === 0) return null;

  const maxVarietyYield = Math.max(1, ...varieties.map((v) => v.avgYieldTonHa));

  return (
    <section
      aria-label="Komparasi Kinerja Varietas dan Rekap Desa"
      className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] overflow-hidden"
    >
      <div className="px-4 sm:px-5 py-4 border-b border-[#E5E2D9] dark:border-[#27332A] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#1C5D24] dark:text-[#6EE07E] shrink-0" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-[#141815] dark:text-[#F1F5F1]">
              Benchmark Kinerja Varietas &amp; Sebaran Desa
            </h2>
          </div>
          <p className="text-xs text-[#57534E] dark:text-[#A4B2A6] mt-0.5">
            Evaluasi capaian produktivitas pipilan 14% KA terhadap potensi katalog dan kepatuhan hara N-P-K.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Pilih Dimensi Benchmark Riset"
          className="inline-flex bg-[#F4F3EE] dark:bg-[#1C251E] border border-[#D6D2C5] dark:border-[#344438] rounded-xl p-1 gap-1 self-start sm:self-center shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'variety'}
            onClick={() => setActiveTab('variety')}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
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
            className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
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
        <div className="p-4 sm:p-5 space-y-5">
          {/* Yield Visual Bar Comparison */}
          <div className="space-y-2.5">
            {varieties.slice(0, 6).map((v) => {
              const pct = Math.min(100, Math.max(4, Math.round((v.avgYieldTonHa / maxVarietyYield) * 100)));
              return (
                <div key={v.varietyKey} className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="font-bold text-[#141815] dark:text-[#F1F5F1]">
                      {v.varietyName}{' '}
                      <span className="font-normal text-[#57534E] dark:text-[#A4B2A6]">
                        · {v.plotCount} petak ({v.totalAreaHa} ha)
                      </span>
                      {v.isTopYield && (
                        <span className="ml-1.5 text-[11px] font-extrabold text-[#1C5D24] dark:text-[#6EE07E]">
                          · Tertinggi
                        </span>
                      )}
                    </div>
                    <div className="font-mono tabular-nums text-[#141815] dark:text-[#F1F5F1] font-bold">
                      {v.avgYieldTonHa.toFixed(2)} t/ha{' '}
                      <span className="font-normal text-[#57534E] dark:text-[#A4B2A6]">
                        (potensi {v.catalogPotentialTonHa.toFixed(1)} t/ha · {v.potentialAttainmentPct}%)
                      </span>
                    </div>
                  </div>
                  <div className="h-2.5 w-full bg-[#F4F3EE] dark:bg-[#1C251E] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        v.isTopYield ? 'bg-[#1C5D24] dark:bg-[#38A849]' : 'bg-[#6A8B57] dark:bg-[#5F8A5B]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="overflow-x-auto -mx-4 sm:mx-0">
            <div className="inline-block min-w-full align-middle px-4 sm:px-0">
              <table className="min-w-full border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-y border-[#E5E2D9] dark:border-[#27332A] bg-[#FAFAF7] dark:bg-[#131914] text-left text-[11px] font-bold uppercase text-[#57534E] dark:text-[#A4B2A6]">
                    <th className="py-2.5 pr-3 pl-2">Varietas</th>
                    <th className="py-2.5 px-2 text-right">Petak / Luas</th>
                    <th className="py-2.5 px-2 text-right">Rata-rata 14%</th>
                    <th className="py-2.5 px-2 text-right">Kepatuhan</th>
                    <th className="py-2.5 px-2 text-right">HPP/kg</th>
                    <th className="py-2.5 pl-2 pr-2 text-right">Margin / Ha</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E2D9] dark:divide-[#27332A]">
                  {varieties.map((v) => (
                    <tr key={v.varietyKey} className="hover:bg-[#FAFAF7] dark:hover:bg-[#1C251E]/60">
                      <td className="py-2.5 pr-3 pl-2 font-bold text-[#141815] dark:text-[#F1F5F1] whitespace-nowrap">
                        {v.varietyName}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#57534E] dark:text-[#A4B2A6] whitespace-nowrap">
                        {v.plotCount} · {v.totalAreaHa} ha
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-bold tabular-nums text-[#141815] dark:text-[#F1F5F1] whitespace-nowrap">
                        {v.avgYieldTonHa.toFixed(2)} t/ha
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-bold tabular-nums text-[#2E7D32] dark:text-[#6EE07E] whitespace-nowrap">
                        {v.avgCompliancePct}%
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#141815] dark:text-[#F1F5F1] whitespace-nowrap">
                        {v.avgHppPerKgIdr > 0 ? formatIdr(v.avgHppPerKgIdr) : '—'}
                      </td>
                      <td
                        className={`py-2.5 pl-2 pr-2 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                          v.avgNetMarginPerHaIdr >= 0 ? 'text-[#1C5D24] dark:text-[#6EE07E]' : 'text-[#9B2226] dark:text-[#FCA5A5]'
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
        </div>
      ) : (
        <div className="p-4 sm:p-5">
          <div className="overflow-x-auto -mx-4 sm:mx-0">
            <div className="inline-block min-w-full align-middle px-4 sm:px-0">
              <table className="min-w-full border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-y border-[#E5E2D9] dark:border-[#27332A] bg-[#FAFAF7] dark:bg-[#131914] text-left text-[11px] font-bold uppercase text-[#57534E] dark:text-[#A4B2A6]">
                    <th className="py-2.5 pr-3 pl-2">Desa / Wilayah</th>
                    <th className="py-2.5 px-2 text-right">Petak / Luas</th>
                    <th className="py-2.5 px-2 text-right">Hasil 14%</th>
                    <th className="py-2.5 px-2 text-right">Kepatuhan</th>
                    <th className="py-2.5 px-2 text-right">Status Petak (H/K/M)</th>
                    <th className="py-2.5 pl-2 pr-2 text-right">Margin / Ha</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E2D9] dark:divide-[#27332A]">
                  {villages.map((vil) => (
                    <tr key={vil.villageName} className="hover:bg-[#FAFAF7] dark:hover:bg-[#1C251E]/60">
                      <td className="py-2.5 pr-3 pl-2 font-bold text-[#141815] dark:text-[#F1F5F1] whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#1C5D24] dark:text-[#6EE07E] shrink-0" aria-hidden="true" />
                          <span>{vil.villageName}</span>
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#57534E] dark:text-[#A4B2A6] whitespace-nowrap">
                        {vil.plotCount} · {vil.totalAreaHa} ha
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-bold tabular-nums text-[#141815] dark:text-[#F1F5F1] whitespace-nowrap">
                        {vil.avgYieldTonHa.toFixed(2)} t/ha
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-bold tabular-nums text-[#2E7D32] dark:text-[#6EE07E] whitespace-nowrap">
                        {vil.avgCompliancePct}%
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-xs tabular-nums whitespace-nowrap text-[#57534E] dark:text-[#A4B2A6]">
                        <span className="font-bold text-[#1C5D24] dark:text-[#6EE07E]">{vil.healthCounts.HIJAU}H</span>
                        {' · '}
                        <span className="font-bold text-[#B45309] dark:text-[#FCD34D]">{vil.healthCounts.KUNING}K</span>
                        {' · '}
                        <span className="font-bold text-[#9B2226] dark:text-[#FCA5A5]">{vil.healthCounts.MERAH}M</span>
                      </td>
                      <td
                        className={`py-2.5 pl-2 pr-2 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                          vil.avgNetMarginPerHaIdr >= 0 ? 'text-[#1C5D24] dark:text-[#6EE07E]' : 'text-[#9B2226] dark:text-[#FCA5A5]'
                        }`}
                      >
                        {formatIdr(vil.avgNetMarginPerHaIdr)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
