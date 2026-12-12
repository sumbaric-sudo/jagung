import React, { useMemo, useState } from 'react';
import { BarChart3, Eye, EyeOff } from 'lucide-react';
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
    dotColor: '#3D632B',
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
    dotColor: '#2C4A1E',
    subtitle: 'Selisih otomatis Pemasukan − Pengeluaran per bulan (Rp)',
  },
  {
    key: 'weight',
    label: 'Pipilan Kering 14%',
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
      className="bg-white rounded-2xl border border-[#E5E2D9] p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <BarChart3 className="w-5 h-5 text-[#2C4A1E] mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold text-[#141815]">
              Grafik Rekap Otomatis per Indikator
            </h2>
            <p className="text-xs text-[#57534E] mt-0.5">
              Aktifkan indikator yang ingin dipantau agar tampilan tetap ringkas di layar.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleAll}
          className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#D6D2C5] bg-[#F4F3EE] hover:bg-[#EAE7DE] text-xs font-bold text-[#141815] flex items-center gap-1.5 self-start sm:self-auto whitespace-normal sm:whitespace-nowrap shrink-0"
        >
          {allActive ? (
            <>
              <EyeOff className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Tutup Semua Grafik</span>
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
        className="flex flex-wrap gap-2"
      >
        {INDICATORS.map((ind) => {
          const isOn = activeMap[ind.key];
          return (
            <button
              key={ind.key}
              type="button"
              aria-pressed={isOn}
              onClick={() => toggleIndicator(ind.key)}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-bold flex items-center gap-2 transition-colors max-w-full whitespace-normal text-left sm:whitespace-nowrap ${
                isOn
                  ? 'bg-[#2C4A1E] border-[#2C4A1E] text-white'
                  : 'bg-[#F4F3EE] border-[#D6D2C5] text-[#141815] hover:bg-[#EAE7DE]'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-sm shrink-0 border border-white/40"
                style={{ backgroundColor: isOn ? '#FFFFFF' : ind.dotColor }}
                aria-hidden="true"
              />
              <span>{ind.label}</span>
              <span
                className={`text-[11px] font-semibold px-1.5 py-0.5 rounded-md ${
                  isOn ? 'bg-white/15 text-white' : 'bg-[#E5E2D9] text-[#57534E]'
                }`}
              >
                {isOn ? 'Aktif' : 'Nonaktif'}
              </span>
            </button>
          );
        })}
      </div>

      {activeKeys.length === 0 ? (
        <div className="rounded-xl bg-[#F4F3EE] border border-dashed border-[#D6D2C5] px-4 py-3 text-xs sm:text-sm text-[#57534E]">
          Grafik disembunyikan untuk menghemat ruang. Pilih salah satu tombol indikator di atas (misalnya{' '}
          <strong className="text-[#141815]">Keuntungan</strong> atau{' '}
          <strong className="text-[#141815]">Pipilan Kering 14%</strong>) untuk menampilkan grafik otomatisnya.
        </div>
      ) : monthlyData.length === 0 ? (
        <div className="rounded-xl bg-[#F4F3EE] border border-[#E5E2D9] p-6 text-center text-sm text-[#57534E]">
          Belum ada data panen atau transaksi kas pada petak ini untuk ditampilkan sebagai grafik.
        </div>
      ) : (
        <div className="space-y-4 pt-1">
          {activePoint && (
            <div className="rounded-xl bg-[#F4F3EE] border border-[#E5E2D9] px-4 py-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm tabular-nums">
              <span className="font-extrabold text-[#2C4A1E]">
                Sorotan {activePoint.monthLabel}:
              </span>
              {activeMap.income && (
                <span>
                  Pemasukan:{' '}
                  <strong className="text-[#3D632B]">{formatIdr(activePoint.incomeIdr)}</strong>
                </span>
              )}
              {activeMap.expense && (
                <span>
                  Pengeluaran:{' '}
                  <strong className="text-[#9B2226]">{formatIdr(activePoint.expenseIdr)}</strong>
                </span>
              )}
              {activeMap.profit && (
                <span>
                  Keuntungan:{' '}
                  <strong
                    className={
                      activePoint.profitIdr >= 0 ? 'text-[#2C4A1E]' : 'text-[#9B2226]'
                    }
                  >
                    {formatIdr(activePoint.profitIdr)}
                  </strong>
                </span>
              )}
              {activeMap.weight && (
                <span>
                  Pipilan 14%:{' '}
                  <strong className="text-[#0F766E]">
                    {activePoint.dryGrain14Kg.toLocaleString('id-ID')} kg
                  </strong>
                </span>
              )}
              {activeMap.hpp && (
                <span>
                  HPP/kg:{' '}
                  <strong className="text-[#B45309]">
                    {activePoint.dryGrain14Kg > 0
                      ? `${formatIdr(activePoint.hppPerKgIdr)}/kg`
                      : 'Tanpa panen'}
                  </strong>
                </span>
              )}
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
                barColor="#3D632B"
                barActiveColor="#2C4A1E"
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
                barColor="#C14B4F"
                barActiveColor="#9B2226"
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
                barColor="#0F766E"
                barActiveColor="#115E59"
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
  barColor: string;
  barActiveColor: string;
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
  barColor,
  barActiveColor,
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
    <div className="rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-3.5 sm:p-4 min-w-0">
      <div className="mb-3">
        <h3 className="text-sm font-bold text-[#141815]">{title}</h3>
        <p className="text-xs text-[#57534E]">{subtitle}</p>
      </div>
      <div>
        <svg viewBox="0 0 420 198" className="w-full h-auto aspect-[420/198] max-h-52 select-none" role="img" aria-label={ariaLabel}>
          {[0, 0.5, 1].map((t) => {
            const y = plotBottom - t * plotHeight;
            const tickVal = Math.round(scaleMax * t);
            return (
              <g key={t}>
                <line x1={plotLeft} y1={y} x2={plotRight} y2={y} stroke="#E5E2D9" strokeWidth={1} />
                <text x={plotLeft - 6} y={y + 3} textAnchor="end" fontSize={9} fill="#57534E">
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
                    fill="#E5E2D9"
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
                    fill={isSelected ? barActiveColor : barColor}
                  />
                )}
                {val > 0 && (
                  <text
                    x={cx}
                    y={Math.max(13, plotBottom - barH - 5)}
                    textAnchor="middle"
                    fontSize={9}
                    fontWeight={700}
                    fill="#141815"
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
                  fill="#57534E"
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
    <div className="rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-3.5 sm:p-4 min-w-0">
      <div className="mb-3">
        <h3 className="text-sm font-bold text-[#141815]">Grafik Keuntungan Bersih Bulanan</h3>
        <p className="text-xs text-[#57534E]">
          Hijau menandakan surplus kas; merah menandakan bulan defisit (biaya &gt; pemasukan)
        </p>
      </div>
      <div>
        <svg viewBox="0 0 420 198" className="w-full h-auto aspect-[420/198] max-h-52 select-none" role="img" aria-label="Grafik Keuntungan Bersih Bulanan">
          <line x1={plotLeft} y1={plotTop} x2={plotRight} y2={plotTop} stroke="#E5E2D9" strokeWidth={1} />
          <text x={plotLeft - 6} y={plotTop + 3} textAnchor="end" fontSize={9} fill="#57534E">
            +{formatCompactIdr(Math.round(scaleMax))}
          </text>
          <line x1={plotLeft} y1={zeroY} x2={plotRight} y2={zeroY} stroke="#A8A29E" strokeWidth={1.25} />
          <text x={plotLeft - 6} y={zeroY + 3} textAnchor="end" fontSize={9} fontWeight={700} fill="#57534E">
            0
          </text>
          {hasNegative && (
            <>
              <line x1={plotLeft} y1={plotBottom} x2={plotRight} y2={plotBottom} stroke="#E5E2D9" strokeWidth={1} />
              <text x={plotLeft - 6} y={plotBottom + 3} textAnchor="end" fontSize={9} fill="#57534E">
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
                    fill="#E5E2D9"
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
                    fill={
                      isPositive
                        ? isSelected
                          ? '#2C4A1E'
                          : '#3D632B'
                        : isSelected
                          ? '#7F1D1D'
                          : '#9B2226'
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
                    fill={isPositive ? '#2C4A1E' : '#9B2226'}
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
                  fill="#57534E"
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
    <div className="rounded-xl border border-[#E5E2D9] bg-[#FAFAF7] p-3.5 sm:p-4 min-w-0">
      <div className="mb-3">
        <h3 className="text-sm font-bold text-[#141815]">Grafik Tren HPP per kg Pipilan 14% KA</h3>
        <p className="text-xs text-[#57534E]">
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
                <line x1={plotLeft} y1={y} x2={plotRight} y2={y} stroke="#E5E2D9" strokeWidth={1} />
                <text x={plotLeft - 6} y={y + 3} textAnchor="end" fontSize={9} fill="#57534E">
                  {t === 0 ? '0' : `${tickVal.toLocaleString('id-ID')}`}
                </text>
              </g>
            );
          })}

          {harvestPoints.length > 1 && (
            <polyline
              fill="none"
              stroke="#B45309"
              strokeWidth={2.5}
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
                    fill="#E5E2D9"
                    opacity={0.55}
                  />
                )}
                {hasHarvest ? (
                  <>
                    <circle
                      cx={cx}
                      cy={y}
                      r={isSelected ? 6 : 4.5}
                      fill={isSelected ? '#B45309' : '#FEF3C7'}
                      stroke="#B45309"
                      strokeWidth={2.2}
                    />
                    <text
                      x={cx}
                      y={Math.max(13, y - 9)}
                      textAnchor="middle"
                      fontSize={9}
                      fontWeight={700}
                      fill="#78350F"
                    >
                      {pt.hppPerKgIdr.toLocaleString('id-ID')}
                    </text>
                  </>
                ) : (
                  <text x={cx} y={plotBottom - 8} textAnchor="middle" fontSize={8} fill="#A8A29E">
                    –
                  </text>
                )}
                <text
                  x={cx}
                  y={184}
                  textAnchor="middle"
                  fontSize={10}
                  fontWeight={isSelected ? 700 : 500}
                  fill="#57534E"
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
