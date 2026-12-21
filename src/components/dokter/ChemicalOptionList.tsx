import React, { useState } from 'react';
import {
  Calculator,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  FlaskConical,
  Info,
  Scale,
  Store,
} from 'lucide-react';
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
  collapsible?: boolean;
  defaultOpen?: boolean;
  collapsedSummary?: string;
  onApplySprayPreset?: (preset: SprayPresetPayload) => void;
}

export const ChemicalOptionList: React.FC<ChemicalOptionListProps> = ({
  title,
  subtitle,
  options,
  gateLocked = false,
  mode = 'simple',
  collapsible = false,
  defaultOpen = true,
  collapsedSummary,
  onApplySprayPreset,
}) => {
  const [isOpen, setIsOpen] = useState(collapsible ? defaultOpen : true);

  if (!options || options.length === 0) return null;

  const isExpert = mode === 'expert';
  const showBody = !collapsible || isOpen;

  const summaryHint =
    collapsedSummary ||
    (isExpert
      ? `${options.length} produk terdaftar · ketuk untuk lihat bahan aktif, dosis, takaran & jadwal`
      : `${options.length} pilihan · ketuk untuk lihat merek pengganti, takaran sendok/tutup & cara pakai`);

  const bodyContent = (
    <div className={collapsible ? 'space-y-3 px-3.5 sm:px-4 pb-3.5 sm:pb-4 pt-3 border-t border-tp-border' : 'space-y-3'}>
      {collapsible && subtitle && (
        <p className="text-xs text-tp-muted leading-relaxed">
          {subtitle}
        </p>
      )}

      {gateLocked && (
        <div className="rounded-xl border bg-tp-accent-soft border-tp-accent-border px-3 py-2 text-xs font-semibold text-tp-accent-text leading-snug">
          {isExpert
            ? 'Referensi saja · Gerbang verifikasi PHT/hara belum terbuka.'
            : 'Sebagai catatan dulu · Centang gejala di atas sampai tanda jelas sebelum beli atau semprot obat/pupuk.'}
        </div>
      )}

      {/* Product Cards — compact scannable flow on mobile, 2 columns on xl desktop */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
        {options.map((opt, idx) => {
          const categoryLabel = isExpert
            ? opt.resistanceGroup
            : opt.simpleCategory || opt.resistanceGroup;

          return (
            <div
              key={`${opt.tradeNames}-${idx}`}
              className="rounded-xl border border-tp-border bg-tp-note p-3.5 sm:p-4 space-y-2.5 flex flex-col justify-between min-w-0"
            >
              <div className="space-y-2.5 min-w-0">
                {/* Concise Two-Part Header: Method + Role (zero redundant uppercase shouting) */}
                <div className="space-y-1 min-w-0">
                  {(opt.applicationMethod || categoryLabel) && (
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] sm:text-xs leading-snug">
                      {opt.applicationMethod && (
                        <span className="font-extrabold text-tp-accent-icon">
                          {opt.applicationMethod}
                        </span>
                      )}
                      {opt.applicationMethod && categoryLabel && (
                        <span className="text-tp-muted/75" aria-hidden="true">
                          ·
                        </span>
                      )}
                      {categoryLabel && (
                        <span className="font-semibold text-tp-muted">
                          {categoryLabel}
                        </span>
                      )}
                    </div>
                  )}

                  <h6 className="text-sm sm:text-base font-extrabold text-tp-ink leading-snug break-words">
                    {opt.tradeNames}
                  </h6>

                  <p className="text-xs text-tp-primary-text font-semibold leading-snug break-words">
                    <span className="text-tp-muted font-medium">
                      {isExpert ? 'Bahan aktif: ' : 'Kandungan: '}
                    </span>
                    {opt.activeIngredient}
                  </p>
                </div>

                {/* Alternative Brands in Kiosk */}
                {opt.alternativeBrands && opt.alternativeBrands.length > 0 && (
                  <div className="rounded-lg bg-tp-surface border border-tp-border/80 px-2.5 py-2 flex items-start gap-2 text-xs text-tp-muted leading-snug">
                    <Store
                      className="w-3.5 h-3.5 text-tp-primary-text shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span className="min-w-0 break-words">
                      <strong className="text-tp-ink">
                        Pengganti di kios:
                      </strong>{' '}
                      {opt.alternativeBrands.join(', ')}
                    </span>
                  </div>
                )}

                {/* Dosage Spec Pair (compact 2-col on sm+, tight divider stack on xs) */}
                <div className="rounded-xl bg-tp-surface border border-tp-border divide-y sm:divide-y-0 sm:divide-x divide-tp-border grid grid-cols-1 sm:grid-cols-2">
                  <div className="px-3 py-2 min-w-0">
                    <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wide text-tp-muted">
                      {isExpert ? 'Dosis / Konsentrasi' : 'Takaran per Liter / Lahan'}
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-tp-ink mt-0.5 leading-snug break-words tabular-nums">
                      {opt.dosePerLiter}
                    </div>
                  </div>
                  <div className="px-3 py-2 min-w-0">
                    <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wide text-tp-muted">
                      {isExpert ? 'Per Tangki 16 L / Ha' : 'Per 1 Tangki (16 Liter)'}
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-tp-ink mt-0.5 leading-snug break-words tabular-nums">
                      {opt.dosePerTank16L}
                    </div>
                  </div>
                </div>

                {/* Practical Household Measure (sdm / sdt / tutup botol) */}
                <div className="rounded-xl bg-tp-primary-soft border border-tp-primary-border px-3 py-2.5 flex items-start gap-2">
                  <Scale
                    className="w-4 h-4 text-tp-primary-text shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 text-xs sm:text-sm text-tp-ink leading-snug break-words">
                    <div className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wide text-tp-primary-text">
                      {isExpert
                        ? 'Takaran Praktis (sdm / sdt / tutup)'
                        : 'Takaran Sendok / Tutup Botol'}
                    </div>
                    <div className="font-semibold mt-0.5">{opt.practicalMeasure}</div>
                  </div>
                </div>

                {/* Schedule & Rotation */}
                <div className="pt-2 border-t border-tp-border/80 flex items-start gap-2 text-xs text-tp-muted leading-relaxed">
                  <CalendarClock
                    className="w-3.5 h-3.5 text-tp-accent-icon shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 break-words">
                    <strong className="text-tp-ink">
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
                    className="w-full sm:w-auto min-h-[42px] px-3.5 py-2 rounded-xl bg-tp-surface hover:bg-tp-primary-soft border border-tp-primary-border text-xs font-bold text-tp-primary-text inline-flex items-center justify-center gap-2 transition-colors"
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

      <div className="flex items-start gap-2 text-[11px] sm:text-xs text-tp-muted leading-relaxed">
        <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-tp-muted" aria-hidden="true" />
        <span>
          {isExpert
            ? 'Merek dagang di atas adalah contoh produk terdaftar yang umum tersedia di kios tani Indonesia (dapat diganti merek lain berbahan aktif & konsentrasi setara). Ukuran tutup botol tiap kemasan berbeda (umumnya 10–15 ml); selalu cek gelas takar bawaan dan label resmi produk.'
            : 'Kalau merek utama kosong di kios terdekat, Bapak/Ibu bisa minta merek pengganti di atas atau tanya ke penjual obat yang kandungannya sama. Ukuran tutup botol beda-beda (biasanya 10–15 ml), jadi sebaiknya pakai gelas takar bawaan botol atau sendok makan rumah.'}
        </span>
      </div>
    </div>
  );

  if (collapsible) {
    return (
      <div className="rounded-xl bg-tp-surface border border-tp-border overflow-hidden">
        <button
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          aria-expanded={isOpen}
          className="w-full min-h-[54px] px-3.5 sm:px-4 py-3 text-left flex items-center justify-between gap-3 hover:bg-tp-note transition-colors"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <FlaskConical
              className="w-4 h-4 text-tp-primary-text shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h5 className="text-sm sm:text-base font-extrabold text-tp-ink leading-snug break-words">
                {title}
              </h5>
              <p className="text-xs text-tp-muted mt-0.5 leading-snug">
                {summaryHint}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-tp-primary-text shrink-0">
            <span>{isOpen ? 'Tutup' : 'Lihat'}</span>
            {isOpen ? (
              <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
          </span>
        </button>

        {showBody && bodyContent}
      </div>
    );
  }

  return (
    <div className="space-y-3 pt-3.5 border-t border-tp-border">
      {/* Section Heading */}
      <div className="flex items-start gap-2 min-w-0">
        <FlaskConical
          className="w-4 h-4 text-tp-primary-text shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <div className="min-w-0">
          <h5 className="text-sm sm:text-base font-extrabold text-tp-ink leading-snug">
            {title}
          </h5>
          {subtitle && (
            <p className="text-xs text-tp-muted mt-0.5 leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {bodyContent}
    </div>
  );
};
