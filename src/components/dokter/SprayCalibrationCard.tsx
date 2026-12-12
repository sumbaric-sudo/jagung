import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Droplets, ShieldAlert } from 'lucide-react';
import type { BlockProfile } from '../../types/agronomy';
import { getCornPhase } from '../../utils/agronomyEngine';
import {
  calculateSprayCalibration,
  getRecommendedSprayVolumeLHa,
  type SprayDoseMode,
  type SprayUnitKind,
} from '../../utils/sprayCalibrationEngine';

interface SprayCalibrationCardProps {
  block: BlockProfile;
}

export const SprayCalibrationCard: React.FC<SprayCalibrationCardProps> = ({ block }) => {
  const phase = useMemo(() => getCornPhase(block.planting_date), [block.planting_date]);
  const recVolume = useMemo(
    () => getRecommendedSprayVolumeLHa(phase.phaseCode),
    [phase.phaseCode]
  );

  const [expanded, setExpanded] = useState(false);
  const [tankVolumeL, setTankVolumeL] = useState<number>(16);
  const [sprayVolStr, setSprayVolStr] = useState<string>(() => String(recVolume.volumeLHa));
  const [doseMode, setDoseMode] = useState<SprayDoseMode>('per_liter');
  const [doseValueStr, setDoseValueStr] = useState<string>('1.5');
  const [unit, setUnit] = useState<SprayUnitKind>('ml');

  useEffect(() => {
    setSprayVolStr(String(recVolume.volumeLHa));
  }, [block.id, recVolume.volumeLHa]);

  const result = useMemo(
    () =>
      calculateSprayCalibration({
        areaHa: block.area_ha,
        tankVolumeL,
        sprayVolumePerHaL: Number(sprayVolStr) || recVolume.volumeLHa,
        doseMode,
        doseValue: Number(doseValueStr) || 0,
        unit,
      }),
    [block.area_ha, tankVolumeL, sprayVolStr, recVolume.volumeLHa, doseMode, doseValueStr, unit]
  );

  const unitShort = unit === 'ml' ? 'ml' : 'g';

  return (
    <section
      aria-label="Kalkulator Kalibrasi Tangki Semprot PHT"
      className="bg-white rounded-2xl border border-[#E5E2D9] overflow-hidden"
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 bg-[#FAFAF7] hover:bg-[#F4F3EE] text-left transition-colors"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Droplets className="w-4 h-4 text-[#2C4A1E] shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-extrabold text-[#141815]">
              Kalkulator Dosis Tangki Semprot PHT (14L / 16L / 20L)
            </h2>
            <p className="text-xs text-[#57534E] mt-0.5">
              Konversi takaran label pestisida/pupuk daun ke dosis per tangki &amp; total kebutuhan untuk petak{' '}
              {block.area_ha} ha ({phase.phaseLabel}).
            </p>
          </div>
        </div>
        {expanded ? (
          <ChevronUp className="w-5 h-5 text-[#57534E] shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-5 h-5 text-[#57534E] shrink-0" aria-hidden="true" />
        )}
      </button>

      {expanded && (
        <div className="p-4 sm:p-5 border-t border-[#E5E2D9] space-y-4">
          <div className="text-xs text-[#2C4A1E] bg-[#EEF4EA] border border-[#2C4A1E]/25 rounded-xl px-3.5 py-2.5">
            <strong>Rekomendasi Volume Semprot Otomatis:</strong> {recVolume.reason}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 [&>div]:min-w-0">
            <div>
              <label htmlFor="spray-tank-size" className="block text-xs font-bold text-[#141815] mb-1">
                Kapasitas Tangki
              </label>
              <select
                id="spray-tank-size"
                value={tankVolumeL}
                onChange={(e) => setTankVolumeL(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D6D2C5] text-sm font-semibold bg-white"
              >
                <option value={14}>14 Liter (Knapsack kecil)</option>
                <option value={16}>16 Liter (Standar petani)</option>
                <option value={20}>20 Liter (Knapsack besar)</option>
              </select>
            </div>

            <div>
              <label htmlFor="spray-vol-ha" className="block text-xs font-bold text-[#141815] mb-1">
                Volume Semprot (L/ha)
              </label>
              <input
                id="spray-vol-ha"
                type="number"
                min={100}
                max={800}
                step={25}
                value={sprayVolStr}
                onChange={(e) => setSprayVolStr(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D6D2C5] text-sm font-mono tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="spray-dose-mode" className="block text-xs font-bold text-[#141815] mb-1">
                Acuan Label Kemasan
              </label>
              <select
                id="spray-dose-mode"
                value={doseMode}
                onChange={(e) => {
                  const next = e.target.value as SprayDoseMode;
                  setDoseMode(next);
                  setDoseValueStr(next === 'per_liter' ? '1.5' : '500');
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D6D2C5] text-sm bg-white"
              >
                <option value="per_liter">Konsentrasi per Liter Air</option>
                <option value="per_ha">Dosis per Hektare</option>
              </select>
            </div>

            <div>
              <label htmlFor="spray-dose-val" className="block text-xs font-bold text-[#141815] mb-1">
                Nilai Dosis ({doseMode === 'per_liter' ? `${unitShort}/L` : `${unitShort}/ha`})
              </label>
              <input
                id="spray-dose-val"
                type="number"
                min={0}
                step={doseMode === 'per_liter' ? 0.25 : 25}
                value={doseValueStr}
                onChange={(e) => setDoseValueStr(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D6D2C5] text-sm font-mono tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="spray-unit" className="block text-xs font-bold text-[#141815] mb-1">
                Satuan Formulasi
              </label>
              <select
                id="spray-unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value as SprayUnitKind)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D6D2C5] text-sm bg-white"
              >
                <option value="ml">Cair (ml / EC / SC / SL)</option>
                <option value="gram">Padat (gram / WP / WG)</option>
              </select>
            </div>
          </div>

          {/* Calculation Results */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 [&>div]:min-w-0">
            <div className="p-3.5 rounded-xl bg-[#EEF4EA] border border-[#2C4A1E]/25">
              <div className="text-[11px] font-bold text-[#2C4A1E] uppercase">
                Takaran per Tangki ({result.tankVolumeL} L)
              </div>
              <div className="text-xl font-extrabold text-[#141815] mt-1 font-mono tabular-nums">
                {result.dosePerTank.toLocaleString('id-ID')} {unitShort}
              </div>
              <div className="text-[11px] text-[#57534E] mt-1 font-mono tabular-nums">
                Setara {result.effectiveConcentrationPerL} {unitShort}/liter air
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#FAFAF7] border border-[#E5E2D9]">
              <div className="text-[11px] font-bold text-[#57534E] uppercase">
                Kebutuhan Tangki ({block.area_ha} ha)
              </div>
              <div className="text-xl font-extrabold text-[#141815] mt-1 font-mono tabular-nums">
                {result.tanksNeededRoundedUp} tangki
              </div>
              <div className="text-[11px] text-[#57534E] mt-1 font-mono tabular-nums">
                Hitungan persis: {result.tanksNeededExact} tangki ({result.totalWaterBlockL} L air)
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#FAFAF7] border border-[#E5E2D9]">
              <div className="text-[11px] font-bold text-[#57534E] uppercase">
                Total Produk Petak
              </div>
              <div className="text-xl font-extrabold text-[#141815] mt-1 font-mono tabular-nums">
                {result.totalProductBlock >= 1000
                  ? `${(result.totalProductBlock / 1000).toFixed(2)} ${unit === 'ml' ? 'L' : 'kg'}`
                  : `${result.totalProductBlock.toLocaleString('id-ID')} ${unitShort}`}
              </div>
              <div className="text-[11px] text-[#57534E] mt-1 font-mono tabular-nums">
                Setara {result.effectiveDosePerHa.toLocaleString('id-ID')} {unitShort}/ha
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#FAFAF7] border border-[#E5E2D9]">
              <div className="text-[11px] font-bold text-[#57534E] uppercase">
                Total Larutan Semprot
              </div>
              <div className="text-xl font-extrabold text-[#141815] mt-1 font-mono tabular-nums">
                {result.totalWaterBlockL.toLocaleString('id-ID')} L
              </div>
              <div className="text-[11px] text-[#57534E] mt-1 font-mono tabular-nums">
                Volume {result.sprayVolumePerHaL} L/ha × {block.area_ha} ha
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAFAF7] border border-[#E5E2D9] space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#141815]">
              <ShieldAlert className="w-3.5 h-3.5 text-[#B45309] shrink-0" aria-hidden="true" />
              <span>Panduan Keselamatan &amp; Efektivitas Aplikasi PHT</span>
            </div>
            <ul className="list-disc pl-4 space-y-1 text-xs text-[#57534E]">
              {result.safetyGuidance.map((tip, idx) => (
                <li key={idx}>{tip}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
};
