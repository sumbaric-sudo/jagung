import React, { useMemo, useState } from 'react';
import { BarChart3, Check, Eye, EyeOff } from 'lucide-react';
import type { MonthlyChartPoint } from '../../utils/farmMetrics';
import { formatIdr } from '../../utils/farmMetrics';

export type ChartIndicatorKey = 'income' | 'expense' | 'profit' | 'weight' | 'hpp';

interface IndicatorMeta {
  key: ChartIndicatorKey;
  label: string;
  dotColor: string;
  subtitle: string;
}

const INDICATORS: IndicatorMeta[] = [
  {
    key: 'income',
    label: 'Pemasukan',
    dotColor: '#2E7D32',
    subtitle: 'Total pendapatan penjualan jagung per bulan (Rp)',
  },
  {
    key: 'expense',
    label: 'Pengeluaran',
    dotColor: '#9B2226',
    subtitle: 'Total biaya benih, pupuk, upah, jemur/pipil & angkut per bulan (Rp)',
  },
  {
    key: 'profit',
    label: 'Keuntungan',
    dotColor: '#1C5D24',
    subtitle: 'Selisih otomatis Pemasukan − Pengeluaran per bulan (Rp)',
  },
  {
    key: 'weight',
    label: 'Pipilan 14%',
    dotColor: '#0F766E',
    subtitle: 'Akumulasi hasil panen setara pipilan kering kadar air 14% per bulan (kg)',
  },
  {
    key: 'hpp',
    label: 'HPP / kg',
    dotColor: '#B45309',
    subtitle: 'Biaya pengeluaran dibagi bobot pipilan kering 14% KA bulan berjalan (Rp/kg)',
  },
];

function formatCompactIdr(val: number): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    const jt = abs / 1_000_000;
    return `${sign}${jt >= 10 ? jt.toFixed(0) : jt.toFixed(1)} jt`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000)} rb`;
  }
  return `${sign}${abs}`;
}

function formatCompactKg(val: number): string {
  if (val >= 1000) {
    return `${(val / 1000).toFixed(1)} t`;
  }
  return `${Math.round(val)} kg`;
}

interface PanenIndicatorChartsProps {
  monthlyData: MonthlyChartPoint[];
}

export const PanenIndicatorCharts: React.FC<PanenIndicatorChartsProps> = ({ monthlyData }) => {
  const [activeMap, setActiveMap] = useState<Record<ChartIndicatorKey, boolean>>({
    income: false,
    expense: false,
    profit: false,
    weight: false,
    hpp: false,
  });

  const [focusedMonthKey, setFocusedMonthKey] = useState<string | null>(null);

  const activeKeys = useMemo(
    () => INDICATORS.filter((ind) => activeMap[ind.key]).map((ind) => ind.key),
    [activeMap]
  );

  const activePoint = useMemo(() => {
    if (monthlyData.length === 0) return null;
    if (focusedMonthKey) {
      return (
        monthlyData.find((m) => m.monthKey === focusedMonthKey) ??
        monthlyData[monthlyData.length - 1]
      );
    }
    return monthlyData[monthlyData.length - 1];
  }, [monthlyData, focusedMonthKey]);

  const toggleIndicator = (key: ChartIndicatorKey) => {
    setActiveMap((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const allActive = activeKeys.length === INDICATORS.length;
  const toggleAll = () => {
    const nextVal = !allActive;
    setActiveMap({
      income: nextVal,
      expense: nextVal,
      profit: nextVal,
      weight: nextVal,
      hpp: nextVal,
    });
  };

  const maxIncome = Math.max(1_000_000, ...monthlyData.map((d) => d.incomeIdr));
  const maxExpense = Math.max(500_000, ...monthlyData.map((d) => d.expenseIdr));
  const maxAbsProfit = Math.max(500_000, ...monthlyData.map((d) => Math.abs(d.profitIdr)));
  const maxWeightKg = Math.max(500, ...monthlyData.map((d) => d.dryGrain14Kg));
  const maxHpp = Math.max(500, ...monthlyData.map((d) => d.hppPerKgIdr));

  return (
    <section
      aria-label="Grafik Rekap Otomatis per Indikator"
      className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] p-4 sm:p-5 space-y-3.5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <BarChart3 className="w-5 h-5 text-[#1C5D24] dark:text-[#6EE07E] mt-0.5 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h2 className="text-base font-bold text-[#141815] dark:text-[#F1F5F1] leading-snug">
                Grafik Rekap Otomatis per Indikator
              </h2>
              {activeKeys.length > 0 && (
                <span className="text-[11px] font-bold text-[#1C5D24] dark:text-[#6EE07E] tabular-nums">
                  {activeKeys.length}/{INDICATORS.length} aktif
                </span>
              )}
            </div>
            <p className="text-xs text-[#57534E] dark:text-[#A4B2A6] mt-0.5">
              Pilih indikator di bawah untuk memunculkan grafik bulanan.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleAll}
          className="w-full sm:w-auto min-h-[40px] px-3.5 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-[#F4F3EE] dark:bg-[#1C251E] hover:bg-[#EAE7DE] dark:hover:bg-[#243027] text-xs font-bold text-[#141815] dark:text-[#F1F5F1] flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          {allActive ? (
            <>
              <EyeOff className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Tutup Semua</span>
            </>
          ) : (
            <>
              <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Tampilkan Semua ({INDICATORS.length})</span>
            </>
          )}
        </button>
      </div>

      <div
        role="group"
        aria-label="Pilih Indikator Grafik Panen dan Kas"
        className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2"
      >
        {INDICATORS.map((ind, index) => {
          const isOn = activeMap[ind.key];
          const isLastOdd = index === INDICATORS.length - 1 && INDICATORS.length % 2 === 1;
          return (
            <button
              key={ind.key}
              type="button"
              aria-pressed={isOn}
              onClick={() => toggleIndicator(ind.key)}
              className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-between sm:justify-start gap-2 transition-colors min-w-0 ${
                isLastOdd ? 'col-span-2 sm:col-span-1' : ''
              } ${
                isOn
                  ? 'bg-[#1C5D24] dark:bg-[#237A30] border-[#1C5D24] dark:border-[#237A30] text-white'
                  : 'bg-[#FAFAF7] dark:bg-[#1C251E] border-[#D6D2C5] dark:border-[#344438] text-[#141815] dark:text-[#F1F5F1] hover:bg-[#F0EFE9] dark:hover:bg-[#243027]'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: isOn ? '#FFFFFF' : ind.dotColor }}
                  aria-hidden="true"
                />
                <span className="truncate">{ind.label}</span>
              </span>
              {isOn && <Check className="w-3.5 h-3.5 shrink-0 text-white" aria-hidden="true" />}
            </button>
          );
        })}
      </div>

      {activeKeys.length === 0 ? (
        <div className="rounded-xl bg-[#FAFAF7] dark:bg-[#131914] border border-dashed border-[#D6D2C5] dark:border-[#344438] px-3.5 py-2.5 text-xs text-[#57534E] dark:text-[#A4B2A6] leading-relaxed">
          Grafik disembunyikan agar layar tetap ringkas. Ketuk{' '}
          <strong className="text-[#141815] dark:text-[#F1F5F1]">Keuntungan</strong> atau{' '}
          <strong className="text-[#141815] dark:text-[#F1F5F1]">Pipilan 14%</strong> di atas untuk membuka grafiknya.
        </div>
      ) : monthlyData.length === 0 ? (
        <div className="rounded-xl bg-[#FAFAF7] dark:bg-[#131914] border border-[#E5E2D9] dark:border-[#27332A] p-5 text-center text-xs sm:text-sm text-[#57534E] dark:text-[#A4B2A6]">
          Belum ada data panen atau transaksi kas pada petak ini untuk ditampilkan sebagai grafik.
        </div>
      ) : (
        <div className="space-y-3.5 pt-0.5">
          {activePoint && (
            <div className="rounded-xl bg-[#FAFAF7] dark:bg-[#131914] border border-[#E5E2D9] dark:border-[#27332A] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-extrabold text-[#1C5D24] dark:text-[#6EE07E]">
                  Sorotan {activePoint.monthLabel}
                </span>
                <span className="text-[11px] text-[#57534E] dark:text-[#A4B2A6]">
                  Ketuk batang bulan lain untuk detail
                </span>
              </div>
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 tabular-nums">
                {activeMap.income && (
                  <div className="rounded-lg bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A] px-2.5 py-1.5 min-w-0">
                    <div className="text-[11px] text-[#57534E] dark:text-[#A4B2A6]">Pemasukan</div>
                    <div className="text-xs sm:text-sm font-extrabold text-[#2E7D32] dark:text-[#6EE07E] truncate">
                      {formatIdr(activePoint.incomeIdr)}
                    </div>
                  </div>
                )}
                {activeMap.expense && (
                  <div className="rounded-lg bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A] px-2.5 py-1.5 min-w-0">
                    <div className="text-[11px] text-[#57534E] dark:text-[#A4B2A6]">Pengeluaran</div>
                    <div className="text-xs sm:text-sm font-extrabold text-[#9B2226] dark:text-[#FCA5A5] truncate">
                      {formatIdr(activePoint.expenseIdr)}
                    </div>
                  </div>
                )}
                {activeMap.profit && (
                  <div className="rounded-lg bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A] px-2.5 py-1.5 min-w-0">
                    <div className="text-[11px] text-[#57534E] dark:text-[#A4B2A6]">Keuntungan</div>
                    <div
                      className={`text-xs sm:text-sm font-extrabold truncate ${
                        activePoint.profitIdr >= 0
                          ? 'text-[#1C5D24] dark:text-[#6EE07E]'
                          : 'text-[#9B2226] dark:text-[#FCA5A5]'
                      }`}
                    >
                      {formatIdr(activePoint.profitIdr)}
                    </div>
                  </div>
                )}
                {activeMap.weight && (
                  <div className="rounded-lg bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A] px-2.5 py-1.5 min-w-0">
                    <div className="text-[11px] text-[#57534E] dark:text-[#A4B2A6]">Pipilan 14%</div>
                    <div className="text-xs sm:text-sm font-extrabold text-[#0F766E] dark:text-[#5EEAD4] truncate">
                      {activePoint.dryGrain14Kg.toLocaleString('id-ID')} kg
                    </div>
                  </div>
                )}
                {activeMap.hpp && (
                  <div className="rounded-lg bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A] px-2.5 py-1.5 min-w-0">
                    <div className="text-[11px] text-[#57534E] dark:text-[#A4B2A6]">HPP / kg</div>
                    <div className="text-xs sm:text-sm font-extrabold text-[#B45309] dark:text-[#FCD34D] truncate">
                      {activePoint.dryGrain14Kg > 0
                        ? `${formatIdr(activePoint.hppPerKgIdr)}/kg`
                        : 'Tanpa panen'}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          <div
            className={`grid grid-cols-1 gap-4 ${
              activeKeys.length > 1 ? 'lg:grid-cols-2' : ''
            }`}
          >
            {activeMap.income && (
              <StandardBarChartCard
                title="Grafik Pemasukan Bulanan"
                subtitle={INDICATORS[0].subtitle}
                data={monthlyData}
                getValue={(pt) => pt.incomeIdr}
                maxValue={maxIncome}
                barColorClass="fill-[#2E7D32] dark:fill-[#4ADE80]"
                barActiveColorClass="fill-[#1C5D24] dark:fill-[#86EFAC]"
                formatTick={formatCompactIdr}
                formatBarLabel={formatCompactIdr}
                focusedMonthKey={activePoint?.monthKey ?? null}
                onFocusMonth={setFocusedMonthKey}
                ariaLabel="Grafik Pemasukan Bulanan"
              />
            )}

            {activeMap.expense && (
              <StandardBarChartCard
                title="Grafik Pengeluaran Bulanan"
                subtitle={INDICATORS[1].subtitle}
                data={monthlyData}
                getValue={(pt) => pt.expenseIdr}
                maxValue={maxExpense}
                barColorClass="fill-[#C14B4F] dark:fill-[#F87171]"
                barActiveColorClass="fill-[#9B2226] dark:fill-[#FCA5A5]"
                formatTick={formatCompactIdr}
                formatBarLabel={formatCompactIdr}
                focusedMonthKey={activePoint?.monthKey ?? null}
                onFocusMonth={setFocusedMonthKey}
                ariaLabel="Grafik Pengeluaran Bulanan"
              />
            )}

            {activeMap.profit && (
              <DivergingProfitChartCard
                data={monthlyData}
                maxAbsProfit={maxAbsProfit}
                focusedMonthKey={activePoint?.monthKey ?? null}
                onFocusMonth={setFocusedMonthKey}
              />
            )}

            {activeMap.weight && (
              <StandardBarChartCard
                title="Grafik Pipilan Kering 14% KA Bulanan"
                subtitle={INDICATORS[3].subtitle}
                data={monthlyData}
                getValue={(pt) => pt.dryGrain14Kg}
                maxValue={maxWeightKg}
                barColorClass="fill-[#0F766E] dark:fill-[#2DD4BF]"
                barActiveColorClass="fill-[#115E59] dark:fill-[#5EEAD4]"
                formatTick={formatCompactKg}
                formatBarLabel={formatCompactKg}
                focusedMonthKey={activePoint?.monthKey ?? null}
                onFocusMonth={setFocusedMonthKey}
                ariaLabel="Grafik Pipilan Kering 14% KA Bulanan"
              />
            )}

            {activeMap.hpp && (
              <HppLineChartCard
                data={monthlyData}
                maxHpp={maxHpp}
                focusedMonthKey={activePoint?.monthKey ?? null}
                onFocusMonth={setFocusedMonthKey}
              />
            )}
          </div>
        </div>
      )}
    </section>
  );
};

interface StandardBarChartCardProps {
  title: string;
  subtitle: string;
  data: MonthlyChartPoint[];
  getValue: (pt: MonthlyChartPoint) => number;
  maxValue: number;
  barColorClass: string;
  barActiveColorClass: string;
  formatTick: (val: number) => string;
  formatBarLabel: (val: number) => string;
  focusedMonthKey: string | null;
  onFocusMonth: (monthKey: string) => void;
  ariaLabel: string;
}

const StandardBarChartCard: React.FC<StandardBarChartCardProps> = ({
  title,
  subtitle,
  data,
  getValue,
  maxValue,
  barColorClass,
  barActiveColorClass,
  formatTick,
  formatBarLabel,
  focusedMonthKey,
  onFocusMonth,
  ariaLabel,
}) => {
  const plotLeft = 52;
  const plotRight = 408;
  const plotTop = 24;
  const plotBottom = 165;
  const plotHeight = plotBottom - plotTop;
  const scaleMax = maxValue * 1.18;

  return (
    <div className="rounded-xl border border-[#E5E2D9] dark:border-[#27332A] bg-[#FAFAF7] dark:bg-[#131914] p-3.5 sm:p-4 min-w-0">
      <div className="mb-3">
        <h3 className="text-sm font-bold text-[#141815] dark:text-[#F1F5F1]">{title}</h3>
        <p className="text-xs text-[#57534E] dark:text-[#A4B2A6]">{subtitle}</p>
      </div>
      <div>
        <svg viewBox="0 0 420 198" className="w-full h-auto aspect-[420/198] max-h-52 select-none" role="img" aria-label={ariaLabel}>
          {[0, 0.5, 1].map((t) => {
            const y = plotBottom - t * plotHeight;
            const tickVal = Math.round(scaleMax * t);
            return (
              <g key={t}>
                <line
                  x1={plotLeft}
                  y1={y}
                  x2={plotRight}
                  y2={y}
                  strokeWidth={1}
                  className="stroke-[#E5E2D9] dark:stroke-[#27332A]"
                />
                <text
                  x={plotLeft - 6}
                  y={y + 3}
                  textAnchor="end"
                  fontSize={9}
                  className="fill-[#57534E] dark:fill-[#A4B2A6]"
                >
                  {t === 0 ? '0' : formatTick(tickVal)}
                </text>
              </g>
            );
          })}

          {data.map((pt, idx) => {
            const val = getValue(pt);
            const step = (plotRight - plotLeft) / data.length;
            const barW = Math.min(34, step * 0.56);
            const cx = plotLeft + idx * step + step / 2;
            const barH = val > 0 ? Math.max(3, (val / scaleMax) * plotHeight) : 0;
            const isSelected = focusedMonthKey === pt.monthKey;

            return (
              <g
                key={pt.monthKey}
                className="cursor-pointer"
                onMouseEnter={() => onFocusMonth(pt.monthKey)}
                onClick={() => onFocusMonth(pt.monthKey)}
              >
                {isSelected && (
                  <rect
                    x={cx - step * 0.44}
                    y={plotTop - 6}
                    width={step * 0.88}
                    height={plotHeight + 12}
                    rx={6}
                    className="fill-[#E5E2D9] dark:fill-[#27332A]"
                    opacity={0.55}
                  />
                )}
                {barH > 0 && (
                  <rect
                    x={cx - barW / 2}
                    y={plotBottom - barH}
                    width={barW}
                    height={barH}
                    rx={4}
                    className={isSelected ? barActiveColorClass : barColorClass}
                  />
                )}
                {val > 0 && (
                  <text
                    x={cx}
                    y={Math.max(13, plotBottom - barH - 5)}
                    textAnchor="middle"
                    fontSize={9}
                    fontWeight={700}
                    className="fill-[#141815] dark:fill-[#F1F5F1]"
                  >
                    {formatBarLabel(val)}
                  </text>
                )}
                <text
                  x={cx}
                  y={184}
                  textAnchor="middle"
                  fontSize={10}
                  fontWeight={isSelected ? 700 : 500}
                  className="fill-[#57534E] dark:fill-[#A4B2A6]"
                >
                  {pt.monthLabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

interface DivergingProfitChartCardProps {
  data: MonthlyChartPoint[];
  maxAbsProfit: number;
  focusedMonthKey: string | null;
  onFocusMonth: (monthKey: string) => void;
}

const DivergingProfitChartCard: React.FC<DivergingProfitChartCardProps> = ({
  data,
  maxAbsProfit,
  focusedMonthKey,
  onFocusMonth,
}) => {
  const plotLeft = 52;
  const plotRight = 408;
  const plotTop = 24;
  const plotBottom = 162;
  const hasNegative = data.some((d) => d.profitIdr < 0);
  const zeroY = hasNegative ? (plotTop + plotBottom) / 2 : plotBottom;
  const halfHeight = hasNegative ? (plotBottom - plotTop) / 2 : plotBottom - plotTop;
  const scaleMax = maxAbsProfit * 1.22;

  return (
    <div className="rounded-xl border border-[#E5E2D9] dark:border-[#27332A] bg-[#FAFAF7] dark:bg-[#131914] p-3.5 sm:p-4 min-w-0">
      <div className="mb-3">
        <h3 className="text-sm font-bold text-[#141815] dark:text-[#F1F5F1]">Grafik Keuntungan Bersih Bulanan</h3>
        <p className="text-xs text-[#57534E] dark:text-[#A4B2A6]">
          Hijau menandakan surplus kas; merah menandakan bulan defisit (biaya &gt; pemasukan)
        </p>
      </div>
      <div>
        <svg viewBox="0 0 420 198" className="w-full h-auto aspect-[420/198] max-h-52 select-none" role="img" aria-label="Grafik Keuntungan Bersih Bulanan">
          <line
            x1={plotLeft}
            y1={plotTop}
            x2={plotRight}
            y2={plotTop}
            strokeWidth={1}
            className="stroke-[#E5E2D9] dark:stroke-[#27332A]"
          />
          <text
            x={plotLeft - 6}
            y={plotTop + 3}
            textAnchor="end"
            fontSize={9}
            className="fill-[#57534E] dark:fill-[#A4B2A6]"
          >
            +{formatCompactIdr(Math.round(scaleMax))}
          </text>
          <line
            x1={plotLeft}
            y1={zeroY}
            x2={plotRight}
            y2={zeroY}
            strokeWidth={1.25}
            className="stroke-[#A8A29E] dark:stroke-[#4B5E4F]"
          />
          <text
            x={plotLeft - 6}
            y={zeroY + 3}
            textAnchor="end"
            fontSize={9}
            fontWeight={700}
            className="fill-[#57534E] dark:fill-[#A4B2A6]"
          >
            0
          </text>
          {hasNegative && (
            <>
              <line
                x1={plotLeft}
                y1={plotBottom}
                x2={plotRight}
                y2={plotBottom}
                strokeWidth={1}
                className="stroke-[#E5E2D9] dark:stroke-[#27332A]"
              />
              <text
                x={plotLeft - 6}
                y={plotBottom + 3}
                textAnchor="end"
                fontSize={9}
                className="fill-[#57534E] dark:fill-[#A4B2A6]"
              >
                -{formatCompactIdr(Math.round(scaleMax))}
              </text>
            </>
          )}

          {data.map((pt, idx) => {
            const val = pt.profitIdr;
            const step = (plotRight - plotLeft) / data.length;
            const barW = Math.min(34, step * 0.56);
            const cx = plotLeft + idx * step + step / 2;
            const barH = Math.max(3, (Math.abs(val) / scaleMax) * halfHeight);
            const isPositive = val >= 0;
            const isSelected = focusedMonthKey === pt.monthKey;
            const barY = isPositive ? zeroY - barH : zeroY;
            const labelY = isPositive
              ? Math.max(13, zeroY - barH - 5)
              : Math.min(plotBottom + 11, zeroY + barH + 11);

            return (
              <g
                key={pt.monthKey}
                className="cursor-pointer"
                onMouseEnter={() => onFocusMonth(pt.monthKey)}
                onClick={() => onFocusMonth(pt.monthKey)}
              >
                {isSelected && (
                  <rect
                    x={cx - step * 0.44}
                    y={plotTop - 6}
                    width={step * 0.88}
                    height={plotBottom - plotTop + 14}
                    rx={6}
                    className="fill-[#E5E2D9] dark:fill-[#27332A]"
                    opacity={0.55}
                  />
                )}
                {val !== 0 && (
                  <rect
                    x={cx - barW / 2}
                    y={barY}
                    width={barW}
                    height={barH}
                    rx={4}
                    className={
                      isPositive
                        ? isSelected
                          ? 'fill-[#1C5D24] dark:fill-[#86EFAC]'
                          : 'fill-[#2E7D32] dark:fill-[#4ADE80]'
                        : isSelected
                          ? 'fill-[#7F1D1D] dark:fill-[#FCA5A5]'
                          : 'fill-[#9B2226] dark:fill-[#F87171]'
                    }
                  />
                )}
                {val !== 0 && (
                  <text
                    x={cx}
                    y={labelY}
                    textAnchor="middle"
                    fontSize={8.5}
                    fontWeight={700}
                    className={
                      isPositive
                        ? 'fill-[#1C5D24] dark:fill-[#6EE07E]'
                        : 'fill-[#9B2226] dark:fill-[#FCA5A5]'
                    }
                  >
                    {formatCompactIdr(val)}
                  </text>
                )}
                <text
                  x={cx}
                  y={186}
                  textAnchor="middle"
                  fontSize={10}
                  fontWeight={isSelected ? 700 : 500}
                  className="fill-[#57534E] dark:fill-[#A4B2A6]"
                >
                  {pt.monthLabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

interface HppLineChartCardProps {
  data: MonthlyChartPoint[];
  maxHpp: number;
  focusedMonthKey: string | null;
  onFocusMonth: (monthKey: string) => void;
}

const HppLineChartCard: React.FC<HppLineChartCardProps> = ({
  data,
  maxHpp,
  focusedMonthKey,
  onFocusMonth,
}) => {
  const plotLeft = 52;
  const plotRight = 408;
  const plotTop = 24;
  const plotBottom = 165;
  const plotHeight = plotBottom - plotTop;
  const scaleMax = maxHpp * 1.25;

  const harvestPoints = data
    .map((pt, idx) => ({ pt, idx }))
    .filter(({ pt }) => pt.dryGrain14Kg > 0);

  return (
    <div className="rounded-xl border border-[#E5E2D9] dark:border-[#27332A] bg-[#FAFAF7] dark:bg-[#131914] p-3.5 sm:p-4 min-w-0">
      <div className="mb-3">
        <h3 className="text-sm font-bold text-[#141815] dark:text-[#F1F5F1]">Grafik Tren HPP per kg Pipilan 14% KA</h3>
        <p className="text-xs text-[#57534E] dark:text-[#A4B2A6]">
          Menunjukkan efisiensi biaya per kg pipilan kering pada bulan panen
        </p>
      </div>
      <div>
        <svg viewBox="0 0 420 198" className="w-full h-auto aspect-[420/198] max-h-52 select-none" role="img" aria-label="Grafik Tren HPP per kg Pipilan Kering">
          {[0, 0.5, 1].map((t) => {
            const y = plotBottom - t * plotHeight;
            const tickVal = Math.round(scaleMax * t);
            return (
              <g key={t}>
                <line
                  x1={plotLeft}
                  y1={y}
                  x2={plotRight}
                  y2={y}
                  strokeWidth={1}
                  className="stroke-[#E5E2D9] dark:stroke-[#27332A]"
                />
                <text
                  x={plotLeft - 6}
                  y={y + 3}
                  textAnchor="end"
                  fontSize={9}
                  className="fill-[#57534E] dark:fill-[#A4B2A6]"
                >
                  {t === 0 ? '0' : `${tickVal.toLocaleString('id-ID')}`}
                </text>
              </g>
            );
          })}

          {harvestPoints.length > 1 && (
            <polyline
              fill="none"
              strokeWidth={2.5}
              className="stroke-[#B45309] dark:stroke-[#FBBF24]"
              points={harvestPoints
                .map(({ pt, idx }) => {
                  const step = (plotRight - plotLeft) / data.length;
                  const cx = plotLeft + idx * step + step / 2;
                  const y = plotBottom - (pt.hppPerKgIdr / scaleMax) * plotHeight;
                  return `${cx},${y}`;
                })
                .join(' ')}
            />
          )}

          {data.map((pt, idx) => {
            const step = (plotRight - plotLeft) / data.length;
            const cx = plotLeft + idx * step + step / 2;
            const hasHarvest = pt.dryGrain14Kg > 0;
            const y = plotBottom - (pt.hppPerKgIdr / scaleMax) * plotHeight;
            const isSelected = focusedMonthKey === pt.monthKey;

            return (
              <g
                key={pt.monthKey}
                className="cursor-pointer"
                onMouseEnter={() => onFocusMonth(pt.monthKey)}
                onClick={() => onFocusMonth(pt.monthKey)}
              >
                {isSelected && (
                  <rect
                    x={cx - step * 0.44}
                    y={plotTop - 6}
                    width={step * 0.88}
                    height={plotHeight + 12}
                    rx={6}
                    className="fill-[#E5E2D9] dark:fill-[#27332A]"
                    opacity={0.55}
                  />
                )}
                {hasHarvest ? (
                  <>
                    <circle
                      cx={cx}
                      cy={y}
                      r={isSelected ? 6 : 4.5}
                      strokeWidth={2.2}
                      className={
                        isSelected
                          ? 'fill-[#B45309] dark:fill-[#FBBF24] stroke-[#B45309] dark:stroke-[#FDE68A]'
                          : 'fill-[#FEF3C7] dark:fill-[#2B200B] stroke-[#B45309] dark:stroke-[#FBBF24]'
                      }
                    />
                    <text
                      x={cx}
                      y={Math.max(13, y - 9)}
                      textAnchor="middle"
                      fontSize={9}
                      fontWeight={700}
                      className="fill-[#78350F] dark:fill-[#FCD34D]"
                    >
                      {pt.hppPerKgIdr.toLocaleString('id-ID')}
                    </text>
                  </>
                ) : (
                  <text
                    x={cx}
                    y={plotBottom - 8}
                    textAnchor="middle"
                    fontSize={8}
                    className="fill-[#A8A29E] dark:fill-[#687A6B]"
                  >
                    –
                  </text>
                )}
                <text
                  x={cx}
                  y={184}
                  textAnchor="middle"
                  fontSize={10}
                  fontWeight={isSelected ? 700 : 500}
                  className="fill-[#57534E] dark:fill-[#A4B2A6]"
                >
                  {pt.monthLabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
