import React, { useEffect, useMemo, useState } from 'react';
import { Calculator, Sprout } from 'lucide-react';
import type { BlockProfile, CornFertilizationPlan, FertilizerDoseItem } from '../../types/agronomy';
import {
  calculatePrePlantingRab,
  DEFAULT_SEED_PRICE_PER_KG_IDR,
  RAB_FERTILIZER_PRICE_PRESETS,
  type RabPricePreset,
} from '../../utils/economicsEngine';
import { formatIdr } from '../../utils/farmMetrics';
import { parseNumericOr, sanitizeNumericInput } from '../../utils/numericInput';

interface RabEstimatorCardProps {
  block: BlockProfile;
  plan: CornFertilizationPlan;
  genZStyle?: boolean;
}

export const RabEstimatorCard: React.FC<RabEstimatorCardProps> = ({
  block,
  plan,
  genZStyle = false,
}) => {
  const [pricePreset, setPricePreset] = useState<RabPricePreset>('subsidi');
  const [seedPriceStr, setSeedPriceStr] = useState(() =>
    String(DEFAULT_SEED_PRICE_PER_KG_IDR[block.variety_type] ?? 115_000)
  );
  const [landPrepStr, setLandPrepStr] = useState('1800000');
  const [laborStr, setLaborStr] = useState('3200000');
  const [pestMaintStr, setPestMaintStr] = useState('1200000');
  const [targetSellPriceStr, setTargetSellPriceStr] = useState('5500');
  const [customFertPricesStr, setCustomFertPricesStr] = useState<
    Partial<Record<FertilizerDoseItem['type'], string>>
  >({});

  useEffect(() => {
    setSeedPriceStr(String(DEFAULT_SEED_PRICE_PER_KG_IDR[block.variety_type] ?? 115_000));
  }, [block.id, block.variety_type]);

  const handlePresetChange = (preset: RabPricePreset) => {
    setPricePreset(preset);
    setCustomFertPricesStr({});
  };

  const parsedCustomFertPrices = useMemo(() => {
    const out: Partial<Record<FertilizerDoseItem['type'], number>> = {};
    for (const [k, v] of Object.entries(customFertPricesStr)) {
      if (v !== undefined) {
        out[k as FertilizerDoseItem['type']] = Math.max(0, parseNumericOr(v, 0));
      }
    }
    return out;
  }, [customFertPricesStr]);

  const rab = useMemo(
    () =>
      calculatePrePlantingRab({
        block,
        plan,
        pricePreset,
        seedPricePerKgIdr: parseNumericOr(seedPriceStr, 0),
        landPrepCostPerHaIdr: parseNumericOr(landPrepStr, 0),
        laborCostPerHaIdr: parseNumericOr(laborStr, 0),
        pestMaintenanceCostPerHaIdr: parseNumericOr(pestMaintStr, 0),
        targetSellingPricePerKgIdr: parseNumericOr(targetSellPriceStr, 5500),
        customFertilizerPricesPerKg: parsedCustomFertPrices,
      }),
    [
      block,
      plan,
      pricePreset,
      seedPriceStr,
      landPrepStr,
      laborStr,
      pestMaintStr,
      targetSellPriceStr,
      parsedCustomFertPrices,
    ]
  );

  return (
    <section
      aria-label="Estimasi RAB Pra-Tanam dan Kebutuhan Benih"
      className={
        genZStyle
          ? 'genz-surface overflow-hidden'
          : 'bg-tp-surface rounded-2xl border border-tp-border overflow-hidden'
      }
    >
      <div className="px-4 sm:px-5 py-4 border-b border-tp-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          {genZStyle ? (
            <>
              <p className="text-xs font-medium text-tp-muted">
                Estimasi Modal Pra-Tanam · {block.area_ha} ha
              </p>
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-tp-ink tracking-tight">
                RAB &amp; Kebutuhan Benih
              </h2>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Calculator className="w-4 h-4 text-tp-primary-text shrink-0" aria-hidden="true" />
              <h2 className="text-base sm:text-lg font-bold text-tp-ink">
                Estimasi Modal Pra-Tanam (RAB) &amp; Kebutuhan Benih
              </h2>
            </div>
          )}
          <p className="text-xs text-tp-muted mt-0.5 tabular-nums">
            Populasi {plan.populationPerHa.toLocaleString('id-ID')} tan/ha · matriks pupuk Balitsereal.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:inline-flex bg-tp-note border border-tp-border rounded-xl p-1 gap-1 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={() => handlePresetChange('subsidi')}
            className={`min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
              genZStyle ? 'genz-pressable' : ''
            } ${
              pricePreset === 'subsidi'
                ? 'bg-tp-primary text-white'
                : 'text-tp-muted hover:text-tp-ink hover:bg-tp-surface/80'
            }`}
          >
            Harga Subsidi (e-RDKK)
          </button>
          <button
            type="button"
            onClick={() => handlePresetChange('non_subsidi')}
            className={`min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
              genZStyle ? 'genz-pressable' : ''
            } ${
              pricePreset === 'non_subsidi'
                ? 'bg-tp-primary text-white'
                : 'text-tp-muted hover:text-tp-ink hover:bg-tp-surface/80'
            }`}
          >
            Non-Subsidi (Kios)
          </button>
        </div>
      </div>

      <div className="p-4 sm:p-5 space-y-5">
        <div
          className={
            genZStyle
              ? 'grid grid-cols-2 lg:grid-cols-4 gap-4 pb-5 border-b border-tp-border/70 [&>div]:min-w-0'
              : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 [&>div]:min-w-0'
          }
        >
          <div
            className={
              genZStyle
                ? 'space-y-1'
                : 'p-3.5 rounded-xl bg-tp-primary-soft border border-tp-primary-border'
            }
          >
            <div
              className={
                genZStyle
                  ? 'text-xs font-medium text-tp-muted'
                  : 'text-[11px] font-bold text-tp-primary-text uppercase'
              }
            >
              Total Modal RAB ({block.area_ha} ha)
            </div>
            <div
              className={`${
                genZStyle ? 'text-2xl text-tp-primary-text' : 'text-xl text-tp-ink'
              } font-bold mt-1 font-mono tabular-nums break-words leading-none`}
            >
              {formatIdr(rab.totalRabBlockIdr)}
            </div>
            <div className="text-[11px] text-tp-muted mt-1 font-mono tabular-nums">
              {formatIdr(rab.totalRabPerHaIdr)} / ha
            </div>
          </div>

          <div
            className={
              genZStyle ? 'space-y-1' : 'p-3.5 rounded-xl bg-tp-note border border-tp-border'
            }
          >
            <div
              className={
                genZStyle
                  ? 'text-xs font-medium text-tp-muted'
                  : 'text-[11px] font-bold text-tp-muted uppercase flex items-center gap-1'
              }
            >
              {!genZStyle && (
                <Sprout className="w-3.5 h-3.5 text-tp-primary-text shrink-0" aria-hidden="true" />
              )}
              <span>Kebutuhan Benih (+10% Sulam)</span>
            </div>
            <div
              className={`${
                genZStyle ? 'text-2xl' : 'text-xl'
              } font-bold text-tp-ink mt-1 font-mono tabular-nums leading-none`}
            >
              {rab.seedKgBlock.toLocaleString('id-ID')} kg
            </div>
            <div className="text-[11px] text-tp-muted mt-1 tabular-nums">
              {rab.seedKgPerHa} kg/ha · ±{rab.seedPacks5kg} sak (5 kg) / {rab.seedPacks1kg} bks (1 kg)
            </div>
          </div>

          <div
            className={
              genZStyle ? 'space-y-1' : 'p-3.5 rounded-xl bg-tp-note border border-tp-border'
            }
          >
            <div
              className={
                genZStyle
                  ? 'text-xs font-medium text-tp-muted'
                  : 'text-[11px] font-bold text-tp-muted uppercase'
              }
            >
              BEP Hasil Panen (KA 14%)
            </div>
            <div
              className={`${
                genZStyle ? 'text-2xl' : 'text-xl'
              } font-bold text-tp-ink mt-1 font-mono tabular-nums leading-none`}
            >
              {rab.breakEvenYieldTonHa.toFixed(2)} t/ha
            </div>
            <div className="text-[11px] text-tp-muted mt-1 tabular-nums">
              Target petak: {plan.targetDryGrainTonHa.toFixed(1)} t/ha
            </div>
          </div>

          <div
            className={
              genZStyle ? 'space-y-1' : 'p-3.5 rounded-xl bg-tp-note border border-tp-border'
            }
          >
            <div
              className={
                genZStyle
                  ? 'text-xs font-medium text-tp-muted'
                  : 'text-[11px] font-bold text-tp-muted uppercase'
              }
            >
              Proyeksi Margin · R/C
            </div>
            <div
              className={`${
                genZStyle ? 'text-2xl' : 'text-xl'
              } font-bold mt-1 font-mono tabular-nums break-words leading-none ${
                rab.projectedNetMarginBlockIdr >= 0
                  ? 'text-tp-primary-text'
                  : 'text-tp-danger-text'
              }`}
            >
              {formatIdr(rab.projectedNetMarginBlockIdr)}
            </div>
            <div className="text-[11px] text-tp-muted mt-1 font-mono tabular-nums">
              Est. R/C {rab.projectedRcRatio.toFixed(2)} (jika capai target)
            </div>
          </div>
        </div>

        {/* Editable Cost Assumptions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 [&>div]:min-w-0">
          <div>
            <label htmlFor="rab-seed-price" className="block text-xs font-bold text-tp-ink mb-1">
              Harga Benih (Rp/kg)
            </label>
            <input
              id="rab-seed-price"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={seedPriceStr}
              onChange={(e) =>
                setSeedPriceStr(sanitizeNumericInput(e.target.value, { allowDecimal: true }))
              }
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-tp-border-strong bg-tp-surface text-tp-ink text-sm font-mono tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="rab-land-prep" className="block text-xs font-bold text-tp-ink mb-1">
              Olah Tanah (Rp/ha)
            </label>
            <input
              id="rab-land-prep"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={landPrepStr}
              onChange={(e) =>
                setLandPrepStr(sanitizeNumericInput(e.target.value, { allowDecimal: true }))
              }
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-tp-border-strong bg-tp-surface text-tp-ink text-sm font-mono tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="rab-labor" className="block text-xs font-bold text-tp-ink mb-1">
              Upah Kerja Total (Rp/ha)
            </label>
            <input
              id="rab-labor"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={laborStr}
              onChange={(e) =>
                setLaborStr(sanitizeNumericInput(e.target.value, { allowDecimal: true }))
              }
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-tp-border-strong bg-tp-surface text-tp-ink text-sm font-mono tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="rab-pest" className="block text-xs font-bold text-tp-ink mb-1">
              Pestisida &amp; Rawat (Rp/ha)
            </label>
            <input
              id="rab-pest"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={pestMaintStr}
              onChange={(e) =>
                setPestMaintStr(sanitizeNumericInput(e.target.value, { allowDecimal: true }))
              }
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-tp-border-strong bg-tp-surface text-tp-ink text-sm font-mono tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="rab-target-price" className="block text-xs font-bold text-tp-ink mb-1">
              Asumsi Harga Jual 14% (Rp/kg)
            </label>
            <input
              id="rab-target-price"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={targetSellPriceStr}
              onChange={(e) =>
                setTargetSellPriceStr(
                  sanitizeNumericInput(e.target.value, { allowDecimal: true })
                )
              }
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-tp-border-strong bg-tp-surface text-tp-ink text-sm font-mono tabular-nums"
            />
          </div>
        </div>

        {/* Itemized Fertilizer & Operational Budget Table */}
        <div className="overflow-x-auto -mx-4 sm:mx-0">
          <div className="inline-block min-w-full align-middle px-4 sm:px-0">
            <table className="min-w-full border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-y border-tp-border bg-tp-note text-left text-[11px] font-bold uppercase text-tp-muted">
                  <th className="py-2.5 pr-3 pl-2">Komponen Biaya</th>
                  <th className="py-2.5 px-2 text-right">Kebutuhan Petak</th>
                  <th className="py-2.5 px-2 text-right">Harga Satuan (Rp)</th>
                  <th className="py-2.5 pl-2 pr-2 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-tp-border">
                <tr>
                  <td className="py-2.5 pr-3 pl-2 font-semibold text-tp-ink">
                    Benih Jagung ({block.variety_name || block.variety_type})
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-tp-muted">
                    {rab.seedKgBlock} kg
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-tp-muted">
                    {formatIdr(parseNumericOr(seedPriceStr, 0))}/kg
                  </td>
                  <td className="py-2.5 pl-2 pr-2 text-right font-mono font-bold tabular-nums text-tp-ink">
                    {formatIdr(rab.seedCostIdr)}
                  </td>
                </tr>

                {rab.fertilizerItems.map((item) => {
                  const defaultPresetPrice = RAB_FERTILIZER_PRICE_PRESETS[pricePreset][item.type];
                  const activePriceVal =
                    customFertPricesStr[item.type] !== undefined
                      ? customFertPricesStr[item.type]!
                      : String(defaultPresetPrice);
                  return (
                    <tr key={item.type}>
                      <td className="py-2 pr-3 pl-2 text-tp-ink">
                        <div className="font-semibold">{item.name}</div>
                        <div className="text-[11px] text-tp-muted">
                          ±{item.sacksBlock} sak ({item.sackWeightKg} kg)
                        </div>
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums text-tp-muted">
                        {item.kgBlock} kg
                      </td>
                      <td className="py-2 px-2 text-right">
                        <input
                          type="text"
                          inputMode="decimal"
                          autoComplete="off"
                          aria-label={`Harga per kg ${item.name}`}
                          value={activePriceVal}
                          onChange={(e) =>
                            setCustomFertPricesStr((prev) => ({
                              ...prev,
                              [item.type]: sanitizeNumericInput(e.target.value, {
                                allowDecimal: true,
                              }),
                            }))
                          }
                          className="w-24 min-h-[36px] px-2 py-1 rounded-lg border border-tp-border-strong text-right text-xs font-mono tabular-nums bg-tp-surface text-tp-ink"
                        />
                      </td>
                      <td className="py-2 pl-2 pr-2 text-right font-mono font-bold tabular-nums text-tp-ink">
                        {formatIdr(item.subtotalIdr)}
                      </td>
                    </tr>
                  );
                })}

                <tr>
                  <td className="py-2.5 pr-3 pl-2 text-tp-ink font-semibold">
                    Olah Tanah &amp; Pembuatan Bedengan
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-tp-muted">
                    {block.area_ha} ha
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-tp-muted">
                    {formatIdr(parseNumericOr(landPrepStr, 0))}/ha
                  </td>
                  <td className="py-2.5 pl-2 pr-2 text-right font-mono font-bold tabular-nums text-tp-ink">
                    {formatIdr(rab.landPrepTotalIdr)}
                  </td>
                </tr>

                <tr>
                  <td className="py-2.5 pr-3 pl-2 text-tp-ink font-semibold">
                    Upah Tanam, Pemupukan, Penyiangan &amp; Panen
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-tp-muted">
                    {block.area_ha} ha
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-tp-muted">
                    {formatIdr(parseNumericOr(laborStr, 0))}/ha
                  </td>
                  <td className="py-2.5 pl-2 pr-2 text-right font-mono font-bold tabular-nums text-tp-ink">
                    {formatIdr(rab.laborTotalIdr)}
                  </td>
                </tr>

                <tr>
                  <td className="py-2.5 pr-3 pl-2 text-tp-ink font-semibold">
                    Pestisida PHT, Herbisida &amp; Pengairan
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-tp-muted">
                    {block.area_ha} ha
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-tp-muted">
                    {formatIdr(parseNumericOr(pestMaintStr, 0))}/ha
                  </td>
                  <td className="py-2.5 pl-2 pr-2 text-right font-mono font-bold tabular-nums text-tp-ink">
                    {formatIdr(rab.pestMaintenanceTotalIdr)}
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-tp-primary-text bg-tp-note">
                  <td colSpan={3} className="py-3 pr-3 pl-2 font-extrabold text-tp-ink">
                    TOTAL ESTIMASI MODAL USAHA TANI ({block.area_ha} ha)
                  </td>
                  <td className="py-3 pl-2 pr-2 text-right font-mono text-base font-extrabold tabular-nums text-tp-primary-text">
                    {formatIdr(rab.totalRabBlockIdr)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
};
