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
  const [wetPriceStr, setWetPriceStr] = useState('4100');
  const [dryPriceStr, setDryPriceStr] = useState('5600');
  const [processCostStr, setProcessCostStr] = useState('300');
  const [extraTransportStr, setExtraTransportStr] = useState('200000');

  const sim = useMemo(
    () =>
      simulateWetVsDrySale({
        wetWeightKg: Number(wetWeightStr) || 0,
        wetMoisturePct: Number(wetMoistureStr) || 26,
        harvestForm,
        wetPricePerKgIdr: Number(wetPriceStr) || 0,
        dry14PricePerKgIdr: Number(dryPriceStr) || 0,
        dryingShellingCostPerKgWetIdr: Number(processCostStr) || 0,
        extraTransportIdr: Number(extraTransportStr) || 0,
      }),
    [
      wetWeightStr,
      wetMoistureStr,
      harvestForm,
      wetPriceStr,
      dryPriceStr,
      processCostStr,
      extraTransportStr,
    ]
  );

  const statusTone =
    economics.feasibilityStatus === 'LAYAK_UNTUNG'
      ? 'bg-[#EEF4EA] text-[#2C4A1E] border-[#2C4A1E]/25'
      : economics.feasibilityStatus === 'RUGI_EVALUASI'
        ? 'bg-[#FDECEC] text-[#9B2226] border-[#9B2226]/30'
        : economics.feasibilityStatus === 'IMPAS_TIPIS'
          ? 'bg-[#FEF3C7] text-[#92400E] border-[#B45309]/30'
          : 'bg-[#F4F3EE] text-[#57534E] border-[#D6D2C5]';

  const bepGapTonHa =
    actualYieldTonHa > 0 && economics.bepYieldTonHa > 0
      ? Math.round((actualYieldTonHa - economics.bepYieldTonHa) * 100) / 100
      : null;

  return (
    <section
      aria-label="Analisis Kelayakan Usaha Tani dan Simulasi Jual Basah vs Jemur"
      className="bg-white rounded-2xl border border-[#E5E2D9] overflow-hidden"
    >
      <div className="px-4 sm:px-5 py-4 border-b border-[#E5E2D9] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-[#2C4A1E] shrink-0" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#141815]">
              Analisis Kelayakan Usaha Tani (MT {seasonNumber})
            </h2>
          </div>
          <p className="text-xs text-[#57534E] mt-0.5">
            Titik impas (BEP), rasio R/C, dan margin per hektare pada petak {areaHa} ha.
          </p>
        </div>

        <div
          className={`self-start sm:self-center px-3 py-1.5 rounded-lg border text-xs font-bold ${statusTone}`}
        >
          {economics.feasibilityLabel}
        </div>
      </div>

      <div className="p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 [&>div]:min-w-0">
          <div className="p-3.5 rounded-xl bg-[#FAFAF7] border border-[#E5E2D9]">
            <div className="text-[11px] font-bold text-[#57534E] uppercase">BEP Produksi</div>
            <div className="text-lg sm:text-xl font-extrabold text-[#141815] mt-1 font-mono tabular-nums break-words">
              {economics.bepYieldTonHa.toFixed(2)} t/ha
            </div>
            <div className="text-[11px] text-[#57534E] mt-1 tabular-nums">
              {economics.bepYieldKg.toLocaleString('id-ID')} kg/petak
              {bepGapTonHa !== null && (
                <>
                  {' · '}
                  <span
                    className={`font-bold ${
                      bepGapTonHa >= 0 ? 'text-[#2C4A1E]' : 'text-[#9B2226]'
                    }`}
                  >
                    {bepGapTonHa >= 0 ? `+${bepGapTonHa.toFixed(2)}` : bepGapTonHa.toFixed(2)} t/ha
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAFAF7] border border-[#E5E2D9]">
            <div className="text-[11px] font-bold text-[#57534E] uppercase">BEP Harga (KA 14%)</div>
            <div className="text-lg sm:text-xl font-extrabold text-[#141815] mt-1 font-mono tabular-nums break-words">
              {economics.bepPriceIdrPerKg > 0
                ? `${formatIdr(economics.bepPriceIdrPerKg)}/kg`
                : 'Belum panen'}
            </div>
            <div className="text-[11px] text-[#57534E] mt-1 tabular-nums">
              Acuan harga: {formatIdr(economics.effectivePricePerKgDryIdr)}/kg
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAFAF7] border border-[#E5E2D9]">
            <div className="text-[11px] font-bold text-[#57534E] uppercase">R/C Ratio · ROI</div>
            <div
              className={`text-lg sm:text-xl font-extrabold mt-1 font-mono tabular-nums break-words ${
                economics.rcRatio >= 1.15
                  ? 'text-[#2C4A1E]'
                  : economics.rcRatio > 0 && economics.rcRatio < 1
                    ? 'text-[#9B2226]'
                    : 'text-[#141815]'
              }`}
            >
              {economics.rcRatio.toFixed(2)}
              <span className="text-xs font-bold text-[#57534E] ml-1.5">
                ({economics.roiPct >= 0 ? '+' : ''}
                {economics.roiPct.toFixed(1)}%)
              </span>
            </div>
            <div className="text-[11px] text-[#57534E] mt-1 tabular-nums">
              B/C Ratio: {economics.bcRatio.toFixed(2)} · Target {targetYieldTonHa.toFixed(1)} t/ha
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAFAF7] border border-[#E5E2D9]">
            <div className="text-[11px] font-bold text-[#57534E] uppercase">Margin / Hektare</div>
            <div
              className={`text-lg sm:text-xl font-extrabold mt-1 font-mono tabular-nums break-words ${
                economics.marginPerHaIdr >= 0 ? 'text-[#2C4A1E]' : 'text-[#9B2226]'
              }`}
            >
              {formatIdr(economics.marginPerHaIdr)}
            </div>
            <div className="text-[11px] text-[#57534E] mt-1 tabular-nums">
              Skala petak {areaHa} ha
            </div>
          </div>
        </div>

        {/* Interactive Wet vs Dry 14% Simulator Toggle */}
        <div className="border-t border-[#E5E2D9] pt-4 no-print">
          <button
            type="button"
            onClick={() => setShowSimulator((prev) => !prev)}
            aria-expanded={showSimulator}
            className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-[#D6D2C5] bg-[#F4F3EE] hover:bg-[#EAE7DE] flex items-center justify-between gap-3 text-left transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Sun className="w-4 h-4 text-[#B45309] shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#141815]">
                  Simulasi Jual Basah Langsung vs Jemur ke KA 14%
                </div>
                <div className="text-xs text-[#57534E]">
                  Hitung susut bobot kadar air, biaya pipil &amp; jemur, serta harga impas KA 14%.
                </div>
              </div>
            </div>
            {showSimulator ? (
              <ChevronUp className="w-4 h-4 text-[#57534E] shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#57534E] shrink-0" aria-hidden="true" />
            )}
          </button>

          {showSimulator && (
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 [&>div]:min-w-0">
                <div>
                  <label
                    htmlFor="sim-wet-weight"
                    className="block text-xs font-bold text-[#141815] mb-1"
                  >
                    Bobot Panen Basah (kg)
                  </label>
                  <input
                    id="sim-wet-weight"
                    type="number"
                    min={0}
                    step={100}
                    value={wetWeightStr}
                    onChange={(e) => setWetWeightStr(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D6D2C5] text-sm font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label
                    htmlFor="sim-wet-moisture"
                    className="block text-xs font-bold text-[#141815] mb-1"
                  >
                    Kadar Air Saat Panen (%)
                  </label>
                  <input
                    id="sim-wet-moisture"
                    type="number"
                    min={14}
                    max={42}
                    step={0.5}
                    value={wetMoistureStr}
                    onChange={(e) => setWetMoistureStr(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D6D2C5] text-sm font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label
                    htmlFor="sim-harvest-form"
                    className="block text-xs font-bold text-[#141815] mb-1"
                  >
                    Bentuk Panen Basah
                  </label>
                  <select
                    id="sim-harvest-form"
                    value={harvestForm}
                    onChange={(e) => setHarvestForm(e.target.value as HarvestForm)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D6D2C5] text-sm bg-white"
                  >
                    <option value="pipilan">Pipilan Basah (100%)</option>
                    <option value="tongkol_kupas">Tongkol Kupas (rendemen 78%)</option>
                    <option value="tongkol_klobot">Tongkol Klobot (rendemen 68%)</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="sim-wet-price"
                    className="block text-xs font-bold text-[#141815] mb-1"
                  >
                    Harga Jual Basah (Rp/kg)
                  </label>
                  <input
                    id="sim-wet-price"
                    type="number"
                    min={0}
                    step={100}
                    value={wetPriceStr}
                    onChange={(e) => setWetPriceStr(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D6D2C5] text-sm font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label
                    htmlFor="sim-dry-price"
                    className="block text-xs font-bold text-[#141815] mb-1"
                  >
                    Harga Jual Kering KA 14% (Rp/kg)
                  </label>
                  <input
                    id="sim-dry-price"
                    type="number"
                    min={0}
                    step={100}
                    value={dryPriceStr}
                    onChange={(e) => setDryPriceStr(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D6D2C5] text-sm font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label
                    htmlFor="sim-process-cost"
                    className="block text-xs font-bold text-[#141815] mb-1"
                  >
                    Biaya Pipil &amp; Jemur (Rp/kg basah)
                  </label>
                  <input
                    id="sim-process-cost"
                    type="number"
                    min={0}
                    step={50}
                    value={processCostStr}
                    onChange={(e) => setProcessCostStr(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D6D2C5] text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 [&>div]:min-w-0">
                <div className="p-3.5 rounded-xl bg-[#FAFAF7] border border-[#E5E2D9]">
                  <div className="text-[11px] font-bold text-[#57534E] uppercase">
                    Opsi A · Jual Basah Langsung
                  </div>
                  <div className="text-lg font-extrabold text-[#141815] mt-1 font-mono tabular-nums">
                    {formatIdr(sim.wetGrossRevenueIdr)}
                  </div>
                  <div className="text-[11px] text-[#57534E] mt-1 tabular-nums">
                    Tanpa susut jemur &amp; tanpa biaya proses
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#FAFAF7] border border-[#E5E2D9]">
                  <div className="text-[11px] font-bold text-[#57534E] uppercase">
                    Opsi B · Jemur ke KA 14% (Bersih)
                  </div>
                  <div className="text-lg font-extrabold text-[#2C4A1E] mt-1 font-mono tabular-nums">
                    {formatIdr(sim.dryNetRevenueIdr)}
                  </div>
                  <div className="text-[11px] text-[#57534E] mt-1 tabular-nums">
                    Setara {sim.dry14EquivalentKg.toLocaleString('id-ID')} kg (susut{' '}
                    {sim.shrinkagePct.toFixed(1)}%) · Biaya {formatIdr(sim.totalDryingProcessCostIdr)}
                  </div>
                </div>

                <div
                  className={`p-3.5 rounded-xl border ${
                    sim.recommendation === 'JEMUR_14'
                      ? 'bg-[#EEF4EA] border-[#2C4A1E]/35'
                      : sim.recommendation === 'JUAL_BASAH'
                        ? 'bg-[#FEF3C7] border-[#B45309]/35'
                        : 'bg-[#F4F3EE] border-[#D6D2C5]'
                  }`}
                >
                  <div className="text-[11px] font-bold text-[#141815] uppercase flex items-center gap-1.5">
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
                    className={`text-lg font-extrabold mt-1 font-mono tabular-nums ${
                      sim.netAdvantageDryIdr >= 0 ? 'text-[#2C4A1E]' : 'text-[#92400E]'
                    }`}
                  >
                    {sim.netAdvantageDryIdr >= 0 ? '+' : ''}
                    {formatIdr(sim.netAdvantageDryIdr)}
                  </div>
                  <div className="text-[11px] text-[#57534E] mt-1 tabular-nums">
                    Harga minimal KA 14% agar untung: {formatIdr(sim.minDry14PriceToBeatWetIdr)}/kg
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#57534E] bg-[#FAFAF7] border border-[#E5E2D9] rounded-xl px-3.5 py-2.5">
                <p className="leading-relaxed text-[#141815]">{sim.explanation}</p>
                <div className="flex items-center gap-2 shrink-0">
                  <label htmlFor="sim-extra-transport" className="text-[11px] font-semibold">
                    Angkut/Karung Tambahan (Rp):
                  </label>
                  <input
                    id="sim-extra-transport"
                    type="number"
                    min={0}
                    step={50000}
                    value={extraTransportStr}
                    onChange={(e) => setExtraTransportStr(e.target.value)}
                    className="w-28 min-h-[36px] px-2 py-1 rounded-lg border border-[#D6D2C5] bg-white text-xs font-mono tabular-nums"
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
