import React from 'react';
import { Calculator, CalendarClock, FlaskConical, Info, Scale, Store } from 'lucide-react';
import type { ChemicalProductOption } from '../../data/dokterJagungKnowledge';
import type { ScreeningMode } from '../../utils/diagnosticEngine';

export interface SprayPresetPayload {
  doseMode: 'per_liter' | 'per_ha';
  doseValue: number;
  unit: 'ml' | 'gram';
  label: string;
  ts: number;
}

interface ChemicalOptionListProps {
  title: string;
  subtitle?: string;
  options: ChemicalProductOption[];
  gateLocked?: boolean;
  mode?: ScreeningMode;
  onApplySprayPreset?: (preset: SprayPresetPayload) => void;
}

export const ChemicalOptionList: React.FC<ChemicalOptionListProps> = ({
  title,
  subtitle,
  options,
  gateLocked = false,
  mode = 'simple',
  onApplySprayPreset,
}) => {
  if (!options || options.length === 0) return null;

  const isExpert = mode === 'expert';

  return (
    <div className="space-y-3.5 pt-3 border-t border-[#E5E2D9] dark:border-[#27332A]">
      {/* Section Heading */}
      <div className="space-y-2">
        <div className="flex items-start gap-2 min-w-0">
          <FlaskConical
            className="w-4 h-4 text-[#1C5D24] dark:text-[#6EE07E] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <h5 className="text-sm sm:text-base font-extrabold text-[#141815] dark:text-[#F1F5F1] leading-snug">
              {title}
            </h5>
            {subtitle && (
              <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A4B2A6] mt-0.5 leading-relaxed">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {gateLocked && (
          <div className="rounded-lg border bg-[#FEF3C7] dark:bg-[#2B200B] border-[#D97706]/50 dark:border-[#785315] px-3 py-2 text-xs font-bold text-[#92400E] dark:text-[#FCD34D] leading-snug">
            {isExpert
              ? 'Referensi saja · Gerbang verifikasi PHT/hara belum terbuka.'
              : 'Sebagai catatan dulu · Centang gejala di atas sampai tanda jelas sebelum beli atau semprot obat/pupuk.'}
          </div>
        )}
      </div>

      {/* Product Cards — vertical clean flow on mobile, 2 columns on desktop */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
        {options.map((opt, idx) => {
          const categoryLabel = isExpert
            ? opt.resistanceGroup
            : opt.simpleCategory || opt.resistanceGroup;
          const topMetaParts = [opt.applicationMethod, categoryLabel].filter(Boolean);

          return (
            <div
              key={`${opt.tradeNames}-${idx}`}
              className="rounded-xl border border-[#E5E2D9] dark:border-[#27332A] bg-[#FAFAF7] dark:bg-[#131914] p-4 space-y-3 flex flex-col justify-between min-w-0"
            >
              <div className="space-y-3 min-w-0">
                {/* Quiet unboxed kicker + Full-width Title + Active Ingredient */}
                <div className="space-y-1.5 min-w-0">
                  {topMetaParts.length > 0 && (
                    <div className="text-[11px] font-bold uppercase tracking-wide text-[#B45309] dark:text-[#FBBF24] leading-snug">
                      {topMetaParts.join(' · ')}
                    </div>
                  )}

                  <h6 className="text-sm sm:text-base font-extrabold text-[#141815] dark:text-[#F1F5F1] leading-snug break-words">
                    {opt.tradeNames}
                  </h6>

                  <p className="text-xs sm:text-sm text-[#1C5D24] dark:text-[#6EE07E] font-semibold leading-snug break-words">
                    <span className="text-[#57534E] dark:text-[#A4B2A6] font-medium">
                      {isExpert ? 'Bahan aktif: ' : 'Kandungan: '}
                    </span>
                    {opt.activeIngredient}
                  </p>

                  {opt.alternativeBrands && opt.alternativeBrands.length > 0 && (
                    <div className="flex items-start gap-1.5 pt-1 text-xs text-[#57534E] dark:text-[#A4B2A6] leading-snug">
                      <Store
                        className="w-3.5 h-3.5 text-[#1C5D24] dark:text-[#6EE07E] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span className="min-w-0 break-words">
                        <strong className="text-[#141815] dark:text-[#F1F5F1]">
                          Merek pengganti di kios:
                        </strong>{' '}
                        {opt.alternativeBrands.join(', ')}
                      </span>
                    </div>
                  )}
                </div>

                {/* Clean Dosage Row (1-col mobile, 2-col tablet+) */}
                <div className="rounded-xl bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A] divide-y sm:divide-y-0 sm:divide-x divide-[#E5E2D9] dark:divide-[#27332A] grid grid-cols-1 sm:grid-cols-2">
                  <div className="px-3 py-2.5 min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wide text-[#57534E] dark:text-[#A4B2A6]">
                      {isExpert ? 'Dosis / Konsentrasi' : 'Takaran per Liter / Lahan'}
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-[#141815] dark:text-[#F1F5F1] mt-0.5 leading-snug break-words">
                      {opt.dosePerLiter}
                    </div>
                  </div>
                  <div className="px-3 py-2.5 min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wide text-[#57534E] dark:text-[#A4B2A6]">
                      {isExpert ? 'Per Tangki 16 L / Ha' : 'Per 1 Tangki (16 Liter)'}
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-[#141815] dark:text-[#F1F5F1] mt-0.5 leading-snug break-words">
                      {opt.dosePerTank16L}
                    </div>
                  </div>
                </div>

                {/* Highlighted Practical Household Measure (sdm / sdt / tutup botol) */}
                <div className="rounded-xl bg-[#EEF4EA] dark:bg-[#142618] border border-[#1C5D24]/30 dark:border-[#2C5B35] px-3.5 py-2.5 flex items-start gap-2.5">
                  <Scale
                    className="w-4 h-4 text-[#1C5D24] dark:text-[#6EE07E] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 text-xs sm:text-sm text-[#141815] dark:text-[#F1F5F1] leading-snug break-words">
                    <div className="text-[11px] font-extrabold uppercase tracking-wide text-[#1C5D24] dark:text-[#6EE07E] mb-0.5">
                      {isExpert
                        ? 'Takaran Praktis (sdm / sdt / tutup botol)'
                        : 'Takaran Sendok / Tutup Botol'}
                    </div>
                    <div className="font-semibold">{opt.practicalMeasure}</div>
                  </div>
                </div>

                {/* Schedule & Rotation */}
                <div className="flex items-start gap-2 text-xs sm:text-sm text-[#57534E] dark:text-[#A4B2A6] leading-relaxed">
                  <CalendarClock
                    className="w-4 h-4 text-[#B45309] dark:text-[#FBBF24] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 break-words">
                    <strong className="text-[#141815] dark:text-[#F1F5F1]">
                      {isExpert ? 'Jadwal & rotasi: ' : 'Waktu & cara pakai: '}
                    </strong>
                    {opt.applicationSchedule}
                  </div>
                </div>
              </div>

              {opt.calculatorPreset && onApplySprayPreset && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      onApplySprayPreset({
                        ...opt.calculatorPreset!,
                        ts: Date.now(),
                      })
                    }
                    className="w-full sm:w-auto min-h-[42px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#1C251E] hover:bg-[#EEF4EA] dark:hover:bg-[#142618] border border-[#1C5D24]/40 dark:border-[#2C5B35] text-xs sm:text-sm font-bold text-[#1C5D24] dark:text-[#6EE07E] inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <Calculator className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Hitung di Kalkulator Tangki</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex items-start gap-2 text-xs text-[#57534E] dark:text-[#A4B2A6] leading-relaxed">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#57534E] dark:text-[#A4B2A6]" aria-hidden="true" />
        <span>
          {isExpert
            ? 'Merek dagang di atas adalah contoh produk terdaftar yang umum tersedia di kios tani Indonesia (dapat diganti merek lain berbahan aktif & konsentrasi setara). Ukuran tutup botol tiap kemasan berbeda (umumnya 10–15 ml); selalu cek gelas takar bawaan dan label resmi produk.'
            : 'Kalau merek utama kosong di kios terdekat, Bapak/Ibu bisa minta merek pengganti di atas atau tanya ke penjual obat yang kandungannya sama. Ukuran tutup botol beda-beda (biasanya 10–15 ml), jadi sebaiknya pakai gelas takar bawaan botol atau sendok makan rumah.'}
        </span>
      </div>
    </div>
  );
};
