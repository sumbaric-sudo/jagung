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
}

export const RabEstimatorCard: React.FC<RabEstimatorCardProps> = ({ block, plan }) => {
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
      className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] overflow-hidden"
    >
      <div className="px-4 sm:px-5 py-4 border-b border-[#E5E2D9] dark:border-[#27332A] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-[#1C5D24] dark:text-[#6EE07E] shrink-0" aria-hidden="true" />
            <h2 className="text-base sm:text-lg font-bold text-[#141815] dark:text-[#F1F5F1]">
              Estimasi Modal Pra-Tanam (RAB) &amp; Kebutuhan Benih
            </h2>
          </div>
          <p className="text-xs text-[#57534E] dark:text-[#A4B2A6] mt-0.5">
            Dihitung otomatis dari luas {block.area_ha} ha, populasi{' '}
            {plan.populationPerHa.toLocaleString('id-ID')} tan/ha, dan matriks pupuk Balitsereal.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:inline-flex bg-[#F4F3EE] dark:bg-[#131914] border border-[#D6D2C5] dark:border-[#344438] rounded-xl p-1 gap-1 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={() => handlePresetChange('subsidi')}
            className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
              pricePreset === 'subsidi'
                ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white'
                : 'text-[#57534E] dark:text-[#A4B2A6] hover:bg-white dark:hover:bg-[#1C251E]'
            }`}
          >
            Harga Subsidi (e-RDKK)
          </button>
          <button
            type="button"
            onClick={() => handlePresetChange('non_subsidi')}
            className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
              pricePreset === 'non_subsidi'
                ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white'
                : 'text-[#57534E] dark:text-[#A4B2A6] hover:bg-white dark:hover:bg-[#1C251E]'
            }`}
          >
            Non-Subsidi (Kios)
          </button>
        </div>
      </div>

      <div className="p-4 sm:p-5 space-y-5">
        {/* Top Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 [&>div]:min-w-0">
          <div className="p-3.5 rounded-xl bg-[#EEF4EA] dark:bg-[#142618] border border-[#1C5D24]/25 dark:border-[#2C5B35]">
            <div className="text-[11px] font-bold text-[#1C5D24] dark:text-[#6EE07E] uppercase">
              Total Modal RAB ({block.area_ha} ha)
            </div>
            <div className="text-xl font-extrabold text-[#141815] dark:text-[#F1F5F1] mt-1 font-mono tabular-nums break-words">
              {formatIdr(rab.totalRabBlockIdr)}
            </div>
            <div className="text-[11px] text-[#57534E] dark:text-[#A4B2A6] mt-1 font-mono tabular-nums">
              {formatIdr(rab.totalRabPerHaIdr)} / ha
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAFAF7] dark:bg-[#131914] border border-[#E5E2D9] dark:border-[#27332A]">
            <div className="text-[11px] font-bold text-[#57534E] dark:text-[#A4B2A6] uppercase flex items-center gap-1">
              <Sprout className="w-3.5 h-3.5 text-[#1C5D24] dark:text-[#6EE07E] shrink-0" aria-hidden="true" />
              <span>Kebutuhan Benih (+10% Sulam)</span>
            </div>
            <div className="text-xl font-extrabold text-[#141815] dark:text-[#F1F5F1] mt-1 font-mono tabular-nums">
              {rab.seedKgBlock.toLocaleString('id-ID')} kg
            </div>
            <div className="text-[11px] text-[#57534E] dark:text-[#A4B2A6] mt-1 tabular-nums">
              {rab.seedKgPerHa} kg/ha · ±{rab.seedPacks5kg} sak (5 kg) / {rab.seedPacks1kg} bks (1 kg)
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAFAF7] dark:bg-[#131914] border border-[#E5E2D9] dark:border-[#27332A]">
            <div className="text-[11px] font-bold text-[#57534E] dark:text-[#A4B2A6] uppercase">
              BEP Hasil Panen (KA 14%)
            </div>
            <div className="text-xl font-extrabold text-[#141815] dark:text-[#F1F5F1] mt-1 font-mono tabular-nums">
              {rab.breakEvenYieldTonHa.toFixed(2)} t/ha
            </div>
            <div className="text-[11px] text-[#57534E] dark:text-[#A4B2A6] mt-1 tabular-nums">
              Target petak: {plan.targetDryGrainTonHa.toFixed(1)} t/ha
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAFAF7] dark:bg-[#131914] border border-[#E5E2D9] dark:border-[#27332A]">
            <div className="text-[11px] font-bold text-[#57534E] dark:text-[#A4B2A6] uppercase">
              Proyeksi Margin · R/C
            </div>
            <div
              className={`text-xl font-extrabold mt-1 font-mono tabular-nums break-words ${
                rab.projectedNetMarginBlockIdr >= 0
                  ? 'text-[#1C5D24] dark:text-[#6EE07E]'
                  : 'text-[#9B2226] dark:text-[#FCA5A5]'
              }`}
            >
              {formatIdr(rab.projectedNetMarginBlockIdr)}
            </div>
            <div className="text-[11px] text-[#57534E] dark:text-[#A4B2A6] mt-1 font-mono tabular-nums">
              Est. R/C {rab.projectedRcRatio.toFixed(2)} (jika capai target)
            </div>
          </div>
        </div>

        {/* Editable Cost Assumptions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 [&>div]:min-w-0">
          <div>
            <label htmlFor="rab-seed-price" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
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
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-[#141815] dark:text-[#F1F5F1] text-sm font-mono tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="rab-land-prep" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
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
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-[#141815] dark:text-[#F1F5F1] text-sm font-mono tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="rab-labor" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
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
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-[#141815] dark:text-[#F1F5F1] text-sm font-mono tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="rab-pest" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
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
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-[#141815] dark:text-[#F1F5F1] text-sm font-mono tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="rab-target-price" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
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
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-[#141815] dark:text-[#F1F5F1] text-sm font-mono tabular-nums"
            />
          </div>
        </div>

        {/* Itemized Fertilizer & Operational Budget Table */}
        <div className="overflow-x-auto -mx-4 sm:mx-0">
          <div className="inline-block min-w-full align-middle px-4 sm:px-0">
            <table className="min-w-full border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-y border-[#E5E2D9] dark:border-[#27332A] bg-[#FAFAF7] dark:bg-[#131914] text-left text-[11px] font-bold uppercase text-[#57534E] dark:text-[#A4B2A6]">
                  <th className="py-2.5 pr-3 pl-2">Komponen Biaya</th>
                  <th className="py-2.5 px-2 text-right">Kebutuhan Petak</th>
                  <th className="py-2.5 px-2 text-right">Harga Satuan (Rp)</th>
                  <th className="py-2.5 pl-2 pr-2 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E2D9] dark:divide-[#27332A]">
                <tr>
                  <td className="py-2.5 pr-3 pl-2 font-semibold text-[#141815] dark:text-[#F1F5F1]">
                    Benih Jagung ({block.variety_name || block.variety_type})
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#57534E] dark:text-[#A4B2A6]">
                    {rab.seedKgBlock} kg
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#57534E] dark:text-[#A4B2A6]">
                    {formatIdr(parseNumericOr(seedPriceStr, 0))}/kg
                  </td>
                  <td className="py-2.5 pl-2 pr-2 text-right font-mono font-bold tabular-nums text-[#141815] dark:text-[#F1F5F1]">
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
                      <td className="py-2 pr-3 pl-2 text-[#141815] dark:text-[#F1F5F1]">
                        <div className="font-semibold">{item.name}</div>
                        <div className="text-[11px] text-[#57534E] dark:text-[#A4B2A6]">
                          ±{item.sacksBlock} sak ({item.sackWeightKg} kg)
                        </div>
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums text-[#57534E] dark:text-[#A4B2A6]">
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
                          className="w-24 min-h-[36px] px-2 py-1 rounded-lg border border-[#D6D2C5] dark:border-[#344438] text-right text-xs font-mono tabular-nums bg-white dark:bg-[#1C251E] text-[#141815] dark:text-[#F1F5F1]"
                        />
                      </td>
                      <td className="py-2 pl-2 pr-2 text-right font-mono font-bold tabular-nums text-[#141815] dark:text-[#F1F5F1]">
                        {formatIdr(item.subtotalIdr)}
                      </td>
                    </tr>
                  );
                })}

                <tr>
                  <td className="py-2.5 pr-3 pl-2 text-[#141815] dark:text-[#F1F5F1] font-semibold">
                    Olah Tanah &amp; Pembuatan Bedengan
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#57534E] dark:text-[#A4B2A6]">
                    {block.area_ha} ha
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#57534E] dark:text-[#A4B2A6]">
                    {formatIdr(parseNumericOr(landPrepStr, 0))}/ha
                  </td>
                  <td className="py-2.5 pl-2 pr-2 text-right font-mono font-bold tabular-nums text-[#141815] dark:text-[#F1F5F1]">
                    {formatIdr(rab.landPrepTotalIdr)}
                  </td>
                </tr>

                <tr>
                  <td className="py-2.5 pr-3 pl-2 text-[#141815] dark:text-[#F1F5F1] font-semibold">
                    Upah Tanam, Pemupukan, Penyiangan &amp; Panen
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#57534E] dark:text-[#A4B2A6]">
                    {block.area_ha} ha
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#57534E] dark:text-[#A4B2A6]">
                    {formatIdr(parseNumericOr(laborStr, 0))}/ha
                  </td>
                  <td className="py-2.5 pl-2 pr-2 text-right font-mono font-bold tabular-nums text-[#141815] dark:text-[#F1F5F1]">
                    {formatIdr(rab.laborTotalIdr)}
                  </td>
                </tr>

                <tr>
                  <td className="py-2.5 pr-3 pl-2 text-[#141815] dark:text-[#F1F5F1] font-semibold">
                    Pestisida PHT, Herbisida &amp; Pengairan
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#57534E] dark:text-[#A4B2A6]">
                    {block.area_ha} ha
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#57534E] dark:text-[#A4B2A6]">
                    {formatIdr(parseNumericOr(pestMaintStr, 0))}/ha
                  </td>
                  <td className="py-2.5 pl-2 pr-2 text-right font-mono font-bold tabular-nums text-[#141815] dark:text-[#F1F5F1]">
                    {formatIdr(rab.pestMaintenanceTotalIdr)}
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-[#141815] dark:border-[#6EE07E]/60 bg-[#FAFAF7] dark:bg-[#131914]">
                  <td colSpan={3} className="py-3 pr-3 pl-2 font-extrabold text-[#141815] dark:text-[#F1F5F1]">
                    TOTAL ESTIMASI MODAL USAHA TANI ({block.area_ha} ha)
                  </td>
                  <td className="py-3 pl-2 pr-2 text-right font-mono text-base font-extrabold tabular-nums text-[#1C5D24] dark:text-[#6EE07E]">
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
