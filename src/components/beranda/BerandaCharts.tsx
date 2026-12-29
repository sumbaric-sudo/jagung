import React from 'react';
import type { MonthlyChartPoint } from '../../utils/farmMetrics';

interface BerandaYieldChartProps {
  monthlyData: MonthlyChartPoint[];
  targetBlockTons: number;
  maxDryTons: number;
  maxMoisture: number;
  activeMonthKey: string | null;
  onSelectMonth: (monthKey: string) => void;
  variant: 'cockpit' | 'card';
}

export const BerandaYieldChart: React.FC<BerandaYieldChartProps> = ({
  monthlyData,
  targetBlockTons,
  maxDryTons,
  maxMoisture,
  activeMonthKey,
  onSelectMonth,
  variant,
}) => {
  const isCockpit = variant === 'cockpit';

  return (
    <div className={isCockpit ? 'min-w-0' : 'bg-tp-note rounded-xl border border-tp-border p-3.5 sm:p-4 min-w-0'}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div className="min-w-0">
          <h3 className={isCockpit ? 'text-sm sm:text-base font-bold text-tp-ink' : 'text-base font-bold text-tp-ink'}>
            Pipilan Kering 14% &amp; Kadar Air
          </h3>
          <p className="text-xs text-tp-muted tabular-nums">
            Target total petak musim ini: {targetBlockTons.toFixed(2)} ton kering 14%
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs font-semibold shrink-0">
          <span className={`flex items-center ${isCockpit ? 'gap-1.5' : 'gap-1'} text-tp-primary-text`}>
            <span className={`${isCockpit ? 'w-2.5 h-2.5' : 'w-3 h-3'} rounded-sm bg-tp-primary inline-block`} /> Ton 14%
          </span>
          <span className={`flex items-center ${isCockpit ? 'gap-1.5' : 'gap-1'} text-tp-accent-icon`}>
            <span className="w-3 h-0.5 bg-tp-accent-icon inline-block" /> KA (%)
          </span>
        </div>
      </div>

      {monthlyData.length === 0 ? (
        <div
          className={
            isCockpit
              ? 'h-48 flex items-center justify-center text-sm text-tp-muted text-center px-4'
              : 'h-48 flex items-center justify-center text-sm text-tp-muted'
          }
        >
          Belum ada riwayat panen jagung pada musim ini untuk grafik.
        </div>
      ) : (
        <div>
          <svg
            viewBox="0 0 420 200"
            className={`w-full h-auto aspect-[420/200] select-none ${isCockpit ? 'max-h-64' : 'max-h-56'}`}
            role="img"
            aria-label="Grafik Pipilan Kering 14 Persen dan Kadar Air"
          >
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = 165 - t * 135;
              return (
                <line
                  key={t}
                  x1={36}
                  y1={y}
                  x2={405}
                  y2={y}
                  className="stroke-tp-border"
                  strokeWidth={1}
                />
              );
            })}

            {monthlyData.map((pt, idx) => {
              const step = 360 / monthlyData.length;
              const barW = Math.min(36, step * 0.56);
              const cx = 42 + idx * step + step / 2;
              const dryTons = pt.dryGrain14Kg / 1000;
              const barH = (dryTons / (maxDryTons * 1.35)) * 135;
              const isSelected = activeMonthKey === pt.monthKey;
              const labelInside = barH >= 22;

              return (
                <g
                  key={pt.monthKey}
                  className="cursor-pointer"
                  onMouseEnter={() => onSelectMonth(pt.monthKey)}
                  onClick={() => onSelectMonth(pt.monthKey)}
                >
                  {dryTons > 0 && (
                    <rect
                      x={cx - barW / 2}
                      y={165 - barH}
                      width={barW}
                      height={Math.max(2, barH)}
                      rx={isCockpit ? 6 : 4}
                      className={isSelected ? 'fill-tp-primary' : 'fill-tp-primary/65'}
                    />
                  )}
                  <text
                    x={cx}
                    y={184}
                    textAnchor="middle"
                    fontSize={10}
                    fontWeight={isSelected ? 700 : 500}
                    className="fill-tp-muted"
                  >
                    {pt.monthLabel}
                  </text>
                  {dryTons > 0 && (
                    <text
                      x={cx}
                      y={labelInside ? 165 - barH + 13 : 160 - barH}
                      textAnchor="middle"
                      fontSize={9}
                      fontWeight={700}
                      className={labelInside ? 'fill-white' : 'fill-tp-ink'}
                    >
                      {dryTons.toFixed(1)}t
                    </text>
                  )}
                </g>
              );
            })}

            {monthlyData.filter((d) => d.avgMoisturePct > 0).length > 1 && (
              <polyline
                fill="none"
                className="stroke-tp-accent-icon"
                strokeWidth={2.5}
                points={monthlyData
                  .map((pt, idx) => ({ pt, idx }))
                  .filter(({ pt }) => pt.avgMoisturePct > 0)
                  .map(({ pt, idx }) => {
                    const step = 360 / monthlyData.length;
                    const cx = 42 + idx * step + step / 2;
                    const y = 165 - (pt.avgMoisturePct / (maxMoisture * 1.15)) * 135;
                    return `${cx},${y}`;
                  })
                  .join(' ')}
              />
            )}
            {monthlyData.map((pt, idx) => {
              if (pt.avgMoisturePct <= 0) return null;
              const step = 360 / monthlyData.length;
              const cx = 42 + idx * step + step / 2;
              const y = 165 - (pt.avgMoisturePct / (maxMoisture * 1.15)) * 135;
              return (
                <circle
                  key={`ka-${pt.monthKey}`}
                  cx={cx}
                  cy={y}
                  r={4}
                  className="fill-tp-accent-soft stroke-tp-accent-icon"
                  strokeWidth={2}
                />
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
};

interface BerandaCashChartProps {
  monthlyData: MonthlyChartPoint[];
  maxCash: number;
  activeMonthKey: string | null;
  onSelectMonth: (monthKey: string) => void;
  variant: 'cockpit' | 'card';
}

export const BerandaCashChart: React.FC<BerandaCashChartProps> = ({
  monthlyData,
  maxCash,
  activeMonthKey,
  onSelectMonth,
  variant,
}) => {
  const isCockpit = variant === 'cockpit';

  return (
    <div className={isCockpit ? 'min-w-0' : 'bg-tp-note rounded-xl border border-tp-border p-3.5 sm:p-4 min-w-0'}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div className="min-w-0">
          <h3 className={isCockpit ? 'text-sm sm:text-base font-bold text-tp-ink' : 'text-base font-bold text-tp-ink'}>
            Pendapatan vs Pengeluaran
          </h3>
          <p className="text-xs text-tp-muted">
            Klik atau arahkan ke bulan untuk menyinkronkan grafik
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs font-semibold shrink-0">
          <span className={`flex items-center ${isCockpit ? 'gap-1.5' : 'gap-1'} text-tp-primary-text`}>
            <span className={`${isCockpit ? 'w-2.5 h-2.5' : 'w-3 h-3'} rounded-sm bg-tp-primary inline-block`} /> Masuk
          </span>
          <span className={`flex items-center ${isCockpit ? 'gap-1.5' : 'gap-1'} text-tp-danger-text`}>
            <span className={`${isCockpit ? 'w-2.5 h-2.5' : 'w-3 h-3'} rounded-sm bg-tp-danger inline-block`} /> Keluar
          </span>
        </div>
      </div>

      {monthlyData.length === 0 ? (
        <div
          className={
            isCockpit
              ? 'h-48 flex items-center justify-center text-sm text-tp-muted text-center px-4'
              : 'h-48 flex items-center justify-center text-sm text-tp-muted'
          }
        >
          Belum ada transaksi kas pada petak ini.
        </div>
      ) : (
        <div>
          <svg
            viewBox="0 0 420 200"
            className={`w-full h-auto aspect-[420/200] select-none ${isCockpit ? 'max-h-64' : 'max-h-56'}`}
            role="img"
            aria-label="Grafik Pendapatan vs Pengeluaran Bulanan"
          >
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = 165 - t * 135;
              return (
                <line
                  key={t}
                  x1={36}
                  y1={y}
                  x2={405}
                  y2={y}
                  className="stroke-tp-border"
                  strokeWidth={1}
                />
              );
            })}

            {monthlyData.map((pt, idx) => {
              const step = 360 / monthlyData.length;
              const barW = Math.min(18, step * 0.32);
              const cx = 42 + idx * step + step / 2;
              const incH = (pt.incomeIdr / (maxCash * 1.15)) * 135;
              const expH = (pt.expenseIdr / (maxCash * 1.15)) * 135;
              const isSelected = activeMonthKey === pt.monthKey;

              return (
                <g
                  key={pt.monthKey}
                  className="cursor-pointer"
                  onMouseEnter={() => onSelectMonth(pt.monthKey)}
                  onClick={() => onSelectMonth(pt.monthKey)}
                >
                  {isSelected && (
                    <rect
                      x={cx - step * 0.42}
                      y={18}
                      width={step * 0.84}
                      height={152}
                      rx={isCockpit ? 8 : 6}
                      className="fill-tp-note"
                    />
                  )}
                  {pt.incomeIdr > 0 && (
                    <rect
                      x={cx - barW - 2}
                      y={165 - incH}
                      width={barW}
                      height={Math.max(2, incH)}
                      rx={isCockpit ? 4 : 3}
                      className="fill-tp-primary"
                    />
                  )}
                  {pt.expenseIdr > 0 && (
                    <rect
                      x={cx + 2}
                      y={165 - expH}
                      width={barW}
                      height={Math.max(2, expH)}
                      rx={isCockpit ? 4 : 3}
                      className="fill-tp-danger"
                    />
                  )}
                  <text
                    x={cx}
                    y={184}
                    textAnchor="middle"
                    fontSize={10}
                    fontWeight={isSelected ? 700 : 500}
                    className="fill-tp-muted"
                  >
                    {pt.monthLabel}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
};
