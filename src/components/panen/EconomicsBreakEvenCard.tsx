import React, { useMemo, useState } from 'react';
import {
  Calculator,
  ChevronDown,
  ChevronUp,
  Scale,
  Sun,
} from 'lucide-react';
import type { HarvestForm } from '../../types/agronomy';
import {
  simulateWetVsDrySale,
  type FarmEconomicsResult,
} from '../../utils/economicsEngine';
import { formatIdr } from '../../utils/farmMetrics';
import { parseNumericInput, parseNumericOr, sanitizeNumericInput } from '../../utils/numericInput';
import { clampCustomRendemenPct, CUSTOM_OPTION_VALUE } from '../../utils/customOptions';

interface EconomicsBreakEvenCardProps {
  seasonNumber: number;
  areaHa: number;
  targetYieldTonHa: number;
  actualYieldTonHa: number;
  economics: FarmEconomicsResult;
}

export const EconomicsBreakEvenCard: React.FC<EconomicsBreakEvenCardProps> = ({
  seasonNumber,
  areaHa,
  targetYieldTonHa,
  actualYieldTonHa,
  economics,
}) => {
  const [showSimulator, setShowSimulator] = useState(false);

  // Interactive Wet vs Dry Simulator state
  const [wetWeightStr, setWetWeightStr] = useState('5000');
  const [wetMoistureStr, setWetMoistureStr] = useState('26');
  const [harvestForm, setHarvestForm] = useState<HarvestForm>('pipilan');
  const [isCustomForm, setIsCustomForm] = useState(false);
  const [customRendemenStr, setCustomRendemenStr] = useState('75');
  const [wetPriceStr, setWetPriceStr] = useState('4100');
  const [dryPriceStr, setDryPriceStr] = useState('5600');
  const [processCostStr, setProcessCostStr] = useState('300');
  const [extraTransportStr, setExtraTransportStr] = useState('200000');

  const customRendemenPct = clampCustomRendemenPct(parseNumericInput(customRendemenStr), 75);

  const sim = useMemo(() => {
    const wetKg = parseNumericOr(wetWeightStr, 0);
    const effectiveWetKg = isCustomForm ? wetKg * (customRendemenPct / 100) : wetKg;
    const base = simulateWetVsDrySale({
      wetWeightKg: effectiveWetKg,
      wetMoisturePct: parseNumericOr(wetMoistureStr, 26),
      harvestForm: isCustomForm ? 'pipilan' : harvestForm,
      wetPricePerKgIdr: parseNumericOr(wetPriceStr, 0),
      dry14PricePerKgIdr: parseNumericOr(dryPriceStr, 0),
      dryingShellingCostPerKgWetIdr: parseNumericOr(processCostStr, 0),
      extraTransportIdr: parseNumericOr(extraTransportStr, 0),
    });
    if (!isCustomForm) return base;
    const wetPrice = parseNumericOr(wetPriceStr, 0);
    const processCost = Math.round(
      wetKg * parseNumericOr(processCostStr, 0) + parseNumericOr(extraTransportStr, 0)
    );
    const actualWetRevenue = Math.round(wetKg * wetPrice);
    const netDryRevenue = Math.round(base.dryGrossRevenueIdr - processCost);
    const netAdv = netDryRevenue - actualWetRevenue;
    const shrinkagePct =
      wetKg > 0 ? Math.round(((wetKg - base.dry14EquivalentKg) / wetKg) * 1000) / 10 : 0;
    const minDryPrice =
      base.dry14EquivalentKg > 0
        ? Math.ceil((actualWetRevenue + processCost) / base.dry14EquivalentKg)
        : 0;
    const rec: 'JEMUR_14' | 'JUAL_BASAH' | 'IMPAS' =
      Math.abs(netAdv) < Math.max(50000, actualWetRevenue * 0.02)
        ? 'IMPAS'
        : netAdv > 0
          ? 'JEMUR_14'
          : 'JUAL_BASAH';
    return {
      ...base,
      shrinkagePct,
      wetGrossRevenueIdr: actualWetRevenue,
      totalDryingProcessCostIdr: processCost,
      dryNetRevenueIdr: netDryRevenue,
      netAdvantageDryIdr: netAdv,
      minDry14PriceToBeatWetIdr: minDryPrice,
      recommendation: rec,
    };
  }, [
    wetWeightStr,
    wetMoistureStr,
    harvestForm,
    isCustomForm,
    customRendemenPct,
    wetPriceStr,
    dryPriceStr,
    processCostStr,
    extraTransportStr,
  ]);

  const statusTone =
    economics.feasibilityStatus === 'LAYAK_UNTUNG'
      ? 'bg-tp-primary-soft text-tp-primary-text border-tp-primary-border'
      : economics.feasibilityStatus === 'RUGI_EVALUASI'
        ? 'bg-tp-danger-soft text-tp-danger-text border-tp-danger-border'
        : economics.feasibilityStatus === 'IMPAS_TIPIS'
          ? 'bg-tp-accent-soft text-tp-accent-text border-tp-accent-border'
          : 'bg-tp-note text-tp-muted border-tp-border-strong';

  const bepGapTonHa =
    actualYieldTonHa > 0 && economics.bepYieldTonHa > 0
      ? Math.round((actualYieldTonHa - economics.bepYieldTonHa) * 100) / 100
      : null;

  return (
    <section
      aria-label="Analisis Kelayakan Usaha Tani dan Simulasi Jual Basah vs Jemur"
      className="bg-tp-surface rounded-2xl border border-tp-border overflow-hidden"
    >
      <div className="px-3.5 sm:px-5 py-3 sm:py-4 border-b border-tp-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-tp-primary-text shrink-0" aria-hidden="true" />
            <h2 className="text-sm sm:text-base font-bold text-tp-ink">
              Analisis Kelayakan Usaha Tani (MT {seasonNumber})
            </h2>
          </div>
          <p className="text-[11px] sm:text-xs text-tp-muted mt-0.5">
            Titik impas (BEP), rasio R/C, dan margin per hektare pada petak {areaHa} ha.
          </p>
        </div>

        <div
          className={`self-start sm:self-center px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg border text-[11px] sm:text-xs font-bold ${statusTone}`}
        >
          {economics.feasibilityLabel}
        </div>
      </div>

      <div className="p-3 sm:p-5 space-y-3">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 [&>div]:min-w-0">
          <div className="p-2.5 sm:p-3 rounded-xl bg-tp-note border border-tp-border">
            <div className="text-[10px] sm:text-[11px] font-bold text-tp-muted uppercase">BEP Produksi</div>
            <div className="text-sm sm:text-xl font-extrabold text-tp-ink mt-0.5 sm:mt-1 font-mono tabular-nums break-words">
              {economics.bepYieldTonHa.toFixed(2)} t/ha
            </div>
            <div className="text-[10px] sm:text-[11px] text-tp-muted mt-0.5 tabular-nums truncate">
              {economics.bepYieldKg.toLocaleString('id-ID')} kg
              {bepGapTonHa !== null && (
                <>
                  {' · '}
                  <span
                    className={`font-bold ${
                      bepGapTonHa >= 0 ? 'text-tp-primary-text' : 'text-tp-danger-text'
                    }`}
                  >
                    {bepGapTonHa >= 0 ? `+${bepGapTonHa.toFixed(2)}` : bepGapTonHa.toFixed(2)}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="p-2.5 sm:p-3 rounded-xl bg-tp-note border border-tp-border">
            <div className="text-[10px] sm:text-[11px] font-bold text-tp-muted uppercase">BEP Harga (14%)</div>
            <div className="text-sm sm:text-xl font-extrabold text-tp-ink mt-0.5 sm:mt-1 font-mono tabular-nums break-words">
              {economics.bepPriceIdrPerKg > 0
                ? `${formatIdr(economics.bepPriceIdrPerKg)}/kg`
                : 'Belum panen'}
            </div>
            <div className="text-[10px] sm:text-[11px] text-tp-muted mt-0.5 tabular-nums truncate">
              Acuan: {formatIdr(economics.effectivePricePerKgDryIdr)}/kg
            </div>
          </div>

          <div className="p-2.5 sm:p-3 rounded-xl bg-tp-note border border-tp-border">
            <div className="text-[10px] sm:text-[11px] font-bold text-tp-muted uppercase">R/C · ROI</div>
            <div
              className={`text-sm sm:text-xl font-extrabold mt-0.5 sm:mt-1 font-mono tabular-nums break-words ${
                economics.rcRatio >= 1.15
                  ? 'text-tp-primary-text'
                  : economics.rcRatio > 0 && economics.rcRatio < 1
                    ? 'text-tp-danger-text'
                    : 'text-tp-ink'
              }`}
            >
              {economics.rcRatio.toFixed(2)}
              <span className="text-[10px] sm:text-[11px] font-bold text-tp-muted ml-1">
                ({economics.roiPct >= 0 ? '+' : ''}
                {economics.roiPct.toFixed(0)}%)
              </span>
            </div>
            <div className="text-[10px] sm:text-[11px] text-tp-muted mt-0.5 tabular-nums truncate">
              B/C {economics.bcRatio.toFixed(2)} · Target {targetYieldTonHa.toFixed(1)} t
            </div>
          </div>

          <div className="p-2.5 sm:p-3 rounded-xl bg-tp-note border border-tp-border">
            <div className="text-[10px] sm:text-[11px] font-bold text-tp-muted uppercase">Margin / Ha</div>
            <div
              className={`text-sm sm:text-xl font-extrabold mt-0.5 sm:mt-1 font-mono tabular-nums break-words ${
                economics.marginPerHaIdr >= 0 ? 'text-tp-primary-text' : 'text-tp-danger-text'
              }`}
            >
              {formatIdr(economics.marginPerHaIdr)}
            </div>
            <div className="text-[10px] sm:text-[11px] text-tp-muted mt-0.5 tabular-nums truncate">
              Luas petak {areaHa} ha
            </div>
          </div>
        </div>

        {/* Interactive Wet vs Dry 14% Simulator Toggle */}
        <div className="border-t border-tp-border pt-4 no-print">
          <button
            type="button"
            onClick={() => setShowSimulator((prev) => !prev)}
            aria-expanded={showSimulator}
            className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-tp-border-strong bg-tp-note hover:bg-tp-note-hover flex items-center justify-between gap-3 text-left transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Sun className="w-4 h-4 text-tp-accent-icon shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <div className="text-sm font-bold text-tp-ink">
                  Simulasi Jual Basah Langsung vs Jemur ke KA 14%
                </div>
                <div className="text-xs text-tp-muted">
                  Hitung susut bobot kadar air, biaya pipil &amp; jemur, serta harga impas KA 14%.
                </div>
              </div>
            </div>
            {showSimulator ? (
              <ChevronUp className="w-4 h-4 text-tp-muted shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4 text-tp-muted shrink-0" aria-hidden="true" />
            )}
          </button>

          {showSimulator && (
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 [&>div]:min-w-0">
                <div>
                  <label
                    htmlFor="sim-wet-weight"
                    className="block text-xs font-bold text-tp-ink mb-1"
                  >
                    Bobot Panen Basah (kg)
                  </label>
                  <input
                    id="sim-wet-weight"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={wetWeightStr}
                    onChange={(e) => setWetWeightStr(sanitizeNumericInput(e.target.value))}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-tp-border-strong bg-tp-surface text-sm text-tp-ink font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label
                    htmlFor="sim-wet-moisture"
                    className="block text-xs font-bold text-tp-ink mb-1"
                  >
                    Kadar Air Saat Panen (%)
                  </label>
                  <input
                    id="sim-wet-moisture"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={wetMoistureStr}
                    onChange={(e) => setWetMoistureStr(sanitizeNumericInput(e.target.value))}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-tp-border-strong bg-tp-surface text-sm text-tp-ink font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label
                    htmlFor="sim-harvest-form"
                    className="block text-xs font-bold text-tp-ink mb-1"
                  >
                    Bentuk Panen Basah
                  </label>
                  <select
                    id="sim-harvest-form"
                    value={isCustomForm ? CUSTOM_OPTION_VALUE : harvestForm}
                    onChange={(e) => {
                      if (e.target.value === CUSTOM_OPTION_VALUE) {
                        setIsCustomForm(true);
                      } else {
                        setIsCustomForm(false);
                        setHarvestForm(e.target.value as HarvestForm);
                      }
                    }}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-tp-border-strong text-sm bg-tp-surface text-tp-ink"
                  >
                    <option value="pipilan">Pipilan Basah (100%)</option>
                    <option value="tongkol_kupas">Tongkol Kupas (rendemen 78%)</option>
                    <option value="tongkol_klobot">Tongkol Klobot (rendemen 68%)</option>
                    <option value={CUSTOM_OPTION_VALUE}>Lainnya (Input rendemen %)...</option>
                  </select>
                  {isCustomForm && (
                    <label className="mt-1.5 block text-[10px] font-semibold text-tp-muted">
                      Rendemen Biji (%)
                      <input
                        type="text"
                        inputMode="decimal"
                        value={customRendemenStr}
                        onChange={(e) =>
                          setCustomRendemenStr(sanitizeNumericInput(e.target.value, { allowDecimal: true }))
                        }
                        className="mt-0.5 w-full min-h-[38px] px-2.5 rounded-lg border border-tp-border-strong bg-tp-surface text-xs font-mono font-bold tabular-nums text-tp-ink"
                      />
                    </label>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="sim-wet-price"
                    className="block text-xs font-bold text-tp-ink mb-1"
                  >
                    Harga Jual Basah (Rp/kg)
                  </label>
                  <input
                    id="sim-wet-price"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={wetPriceStr}
                    onChange={(e) =>
                      setWetPriceStr(sanitizeNumericInput(e.target.value, { allowDecimal: true }))
                    }
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-tp-border-strong bg-tp-surface text-sm text-tp-ink font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label
                    htmlFor="sim-dry-price"
                    className="block text-xs font-bold text-tp-ink mb-1"
                  >
                    Harga Jual Kering KA 14% (Rp/kg)
                  </label>
                  <input
                    id="sim-dry-price"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={dryPriceStr}
                    onChange={(e) =>
                      setDryPriceStr(sanitizeNumericInput(e.target.value, { allowDecimal: true }))
                    }
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-tp-border-strong bg-tp-surface text-sm text-tp-ink font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label
                    htmlFor="sim-process-cost"
                    className="block text-xs font-bold text-tp-ink mb-1"
                  >
                    Biaya Pipil &amp; Jemur (Rp/kg basah)
                  </label>
                  <input
                    id="sim-process-cost"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={processCostStr}
                    onChange={(e) =>
                      setProcessCostStr(
                        sanitizeNumericInput(e.target.value, { allowDecimal: true })
                      )
                    }
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-tp-border-strong bg-tp-surface text-sm text-tp-ink font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 [&>div]:min-w-0">
                <div className="p-3.5 rounded-xl bg-tp-note border border-tp-border">
                  <div className="text-[11px] font-bold text-tp-muted uppercase">
                    Opsi A · Jual Basah Langsung
                  </div>
                  <div className="text-lg font-extrabold text-tp-ink mt-1 font-mono tabular-nums break-words">
                    {formatIdr(sim.wetGrossRevenueIdr)}
                  </div>
                  <div className="text-[11px] text-tp-muted mt-1 tabular-nums">
                    Tanpa susut jemur &amp; tanpa biaya proses
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-tp-note border border-tp-border">
                  <div className="text-[11px] font-bold text-tp-muted uppercase">
                    Opsi B · Jemur ke KA 14% (Bersih)
                  </div>
                  <div className="text-lg font-extrabold text-tp-primary-text mt-1 font-mono tabular-nums break-words">
                    {formatIdr(sim.dryNetRevenueIdr)}
                  </div>
                  <div className="text-[11px] text-tp-muted mt-1 tabular-nums">
                    Setara {sim.dry14EquivalentKg.toLocaleString('id-ID')} kg (susut{' '}
                    {sim.shrinkagePct.toFixed(1)}%) · Biaya {formatIdr(sim.totalDryingProcessCostIdr)}
                  </div>
                </div>

                <div
                  className={`p-3.5 rounded-xl border ${
                    sim.recommendation === 'JEMUR_14'
                      ? 'bg-tp-primary-soft border-tp-primary-border'
                      : sim.recommendation === 'JUAL_BASAH'
                        ? 'bg-tp-accent-soft border-tp-accent-border'
                        : 'bg-tp-note border-tp-border-strong'
                  }`}
                >
                  <div className="text-[11px] font-bold text-tp-ink uppercase flex items-center gap-1.5">
                    <Calculator className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {sim.recommendation === 'JEMUR_14'
                        ? 'Saran: Jemur ke KA 14%'
                        : sim.recommendation === 'JUAL_BASAH'
                          ? 'Saran: Jual Basah'
                          : 'Hasil Hampir Impas'}
                    </span>
                  </div>
                  <div
                    className={`text-lg font-extrabold mt-1 font-mono tabular-nums break-words ${
                      sim.netAdvantageDryIdr >= 0 ? 'text-tp-primary-text' : 'text-tp-accent-text'
                    }`}
                  >
                    {sim.netAdvantageDryIdr >= 0 ? '+' : ''}
                    {formatIdr(sim.netAdvantageDryIdr)}
                  </div>
                  <div className="text-[11px] text-tp-muted mt-1 tabular-nums">
                    Harga minimal KA 14% agar untung: {formatIdr(sim.minDry14PriceToBeatWetIdr)}/kg
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-tp-muted bg-tp-note border border-tp-border rounded-xl px-3.5 py-2.5">
                <p className="leading-relaxed text-tp-ink">{sim.explanation}</p>
                <div className="flex items-center gap-2 shrink-0">
                  <label htmlFor="sim-extra-transport" className="text-[11px] font-semibold">
                    Angkut/Karung Tambahan (Rp):
                  </label>
                  <input
                    id="sim-extra-transport"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={extraTransportStr}
                    onChange={(e) =>
                      setExtraTransportStr(
                        sanitizeNumericInput(e.target.value, { allowDecimal: true })
                      )
                    }
                    className="w-28 min-h-[36px] px-2 py-1 rounded-lg border border-tp-border-strong bg-tp-surface text-xs text-tp-ink font-mono tabular-nums"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
