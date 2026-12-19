import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Droplets, Scale, ShieldAlert, Sparkles } from 'lucide-react';
import type { BlockProfile } from '../../types/agronomy';
import { getCornPhase } from '../../utils/agronomyEngine';
import {
  calculateSprayCalibration,
  getRecommendedSprayVolumeLHa,
  type SprayDoseMode,
  type SprayUnitKind,
} from '../../utils/sprayCalibrationEngine';
import type { SprayPresetPayload } from './ChemicalOptionList';
import type { ScreeningMode } from '../../utils/diagnosticEngine';
import { parseNumericInput, parseNumericOr, sanitizeNumericInput } from '../../utils/numericInput';
import { CUSTOM_OPTION_VALUE } from '../../utils/customOptions';

interface SprayCalibrationCardProps {
  block: BlockProfile;
  mode?: ScreeningMode;
  preset?: SprayPresetPayload | null;
}

export const SprayCalibrationCard: React.FC<SprayCalibrationCardProps> = ({
  block,
  mode = 'simple',
  preset,
}) => {
  const isExpert = mode === 'expert';
  const phase = useMemo(() => getCornPhase(block.planting_date), [block.planting_date]);
  const recVolume = useMemo(
    () => getRecommendedSprayVolumeLHa(phase.phaseCode),
    [phase.phaseCode]
  );

  const [expanded, setExpanded] = useState(false);
  const [tankVolumeL, setTankVolumeL] = useState<number>(16);
  const [isCustomTank, setIsCustomTank] = useState(false);
  const [customTankStr, setCustomTankStr] = useState('18');
  const [sprayVolStr, setSprayVolStr] = useState<string>(() => String(recVolume.volumeLHa));
  const [doseMode, setDoseMode] = useState<SprayDoseMode>('per_liter');
  const [isPerTankMode, setIsPerTankMode] = useState(false);
  const [doseValueStr, setDoseValueStr] = useState<string>('1.5');
  const [unit, setUnit] = useState<SprayUnitKind>('ml');
  const [isCustomUnit, setIsCustomUnit] = useState(false);
  const [customUnitLabel, setCustomUnitLabel] = useState('tutup');
  const [activePresetLabel, setActivePresetLabel] = useState<string>('');

  useEffect(() => {
    setSprayVolStr(String(recVolume.volumeLHa));
  }, [block.id, recVolume.volumeLHa]);

  useEffect(() => {
    if (!preset) return;
    setExpanded(true);
    setDoseMode(preset.doseMode);
    setIsPerTankMode(false);
    setDoseValueStr(String(preset.doseValue));
    setUnit(preset.unit);
    setIsCustomUnit(false);
    setActivePresetLabel(preset.label);
    const el = document.getElementById('spray-calibration-card');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [preset]);

  const effectiveTankL = isCustomTank
    ? Math.min(2000, Math.max(1, parseNumericInput(customTankStr) || 16))
    : tankVolumeL;
  const rawDoseVal = parseNumericOr(doseValueStr, 0);
  const effectiveDoseMode: SprayDoseMode = isPerTankMode ? 'per_liter' : doseMode;
  const effectiveDoseValue = isPerTankMode ? rawDoseVal / effectiveTankL : rawDoseVal;

  const result = useMemo(
    () =>
      calculateSprayCalibration({
        areaHa: block.area_ha,
        tankVolumeL: effectiveTankL,
        sprayVolumePerHaL: parseNumericOr(sprayVolStr, recVolume.volumeLHa),
        doseMode: effectiveDoseMode,
        doseValue: effectiveDoseValue,
        unit,
      }),
    [block.area_ha, effectiveTankL, sprayVolStr, recVolume.volumeLHa, effectiveDoseMode, effectiveDoseValue, unit]
  );

  const unitShort = isCustomUnit
    ? customUnitLabel.trim() || 'satuan'
    : unit === 'ml'
      ? 'ml'
      : 'g';

  return (
    <section
      id="spray-calibration-card"
      aria-label="Kalkulator Kalibrasi Tangki Semprot PHT"
      className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] overflow-hidden"
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 bg-[#FAFAF7] dark:bg-[#131914] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E] text-left transition-colors"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Droplets className="w-4 h-4 text-[#1C5D24] dark:text-[#6EE07E] shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-extrabold text-[#141815] dark:text-[#F1F5F1]">
              {isExpert
                ? 'Kalkulator Dosis Tangki Semprot PHT (14L / 16L / 20L)'
                : 'Kalkulator Takaran Tangki Semprot (14L / 16L / 20L)'}
            </h2>
            <p className="text-xs text-[#57534E] dark:text-[#A4B2A6] mt-0.5">
              {isExpert
                ? `Konversi takaran label pestisida/pupuk daun ke dosis per tangki, takaran praktis (sdm, sdt, tutup botol), & total kebutuhan petak ${block.area_ha} ha (${phase.phaseLabel}).`
                : `Hitung cepat berapa sendok / tutup botol obat atau pupuk daun per tangki dan berapa total tangki untuk kebun ${block.area_ha} ha.`}
            </p>
          </div>
        </div>
        {expanded ? (
          <ChevronUp className="w-5 h-5 text-[#57534E] dark:text-[#A4B2A6] shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-5 h-5 text-[#57534E] dark:text-[#A4B2A6] shrink-0" aria-hidden="true" />
        )}
      </button>

      {expanded && (
        <div className="p-4 sm:p-5 border-t border-[#E5E2D9] dark:border-[#27332A] space-y-4">
          {activePresetLabel && (
            <div className="text-xs text-[#1C5D24] dark:text-[#6EE07E] bg-[#EEF4EA] dark:bg-[#142618] border border-[#1C5D24]/30 dark:border-[#2C5B35] rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="break-words">
                  <strong>Preset produk aktif:</strong> {activePresetLabel}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActivePresetLabel('')}
                className="text-[11px] font-bold underline underline-offset-2 shrink-0"
              >
                Tutup label
              </button>
            </div>
          )}

          <div className="text-xs text-[#1C5D24] dark:text-[#6EE07E] bg-[#EEF4EA] dark:bg-[#142618] border border-[#1C5D24]/25 dark:border-[#2C5B35] rounded-xl px-3.5 py-2.5">
            <strong>Rekomendasi Volume Semprot Otomatis:</strong> {recVolume.reason}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 [&>div]:min-w-0">
            <div>
              <label htmlFor="spray-tank-size" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                {isExpert ? 'Kapasitas Tangki' : 'Ukuran Tangki Semprot'}
              </label>
              <select
                id="spray-tank-size"
                value={isCustomTank ? CUSTOM_OPTION_VALUE : String(tankVolumeL)}
                onChange={(e) => {
                  if (e.target.value === CUSTOM_OPTION_VALUE) {
                    setIsCustomTank(true);
                  } else {
                    setIsCustomTank(false);
                    setTankVolumeL(Number(e.target.value));
                  }
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] text-sm font-semibold bg-white dark:bg-[#1C251E] text-[#141815] dark:text-[#F1F5F1]"
              >
                <option value="14">14 Liter (Tangki kecil)</option>
                <option value="16">16 Liter (Tangki standar petani)</option>
                <option value="20">20 Liter (Tangki besar)</option>
                <option value={CUSTOM_OPTION_VALUE}>Lainnya (Input liter manual)...</option>
              </select>
              {isCustomTank && (
                <input
                  id="spray-tank-custom"
                  type="text"
                  inputMode="decimal"
                  placeholder="Contoh: 25 atau 200"
                  value={customTankStr}
                  onChange={(e) =>
                    setCustomTankStr(sanitizeNumericInput(e.target.value, { allowDecimal: true }))
                  }
                  aria-label="Kapasitas tangki kustom dalam liter"
                  className="mt-1.5 w-full min-h-[38px] px-2.5 rounded-lg border border-[#1C5D24]/30 bg-[#F4F3EE] dark:bg-[#131914] text-xs font-mono font-bold tabular-nums text-[#141815] dark:text-[#F1F5F1]"
                />
              )}
            </div>

            <div>
              <label htmlFor="spray-vol-ha" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                {isExpert ? 'Volume Semprot (L/ha)' : 'Air Semprot per Ha (L/ha)'}
              </label>
              <input
                id="spray-vol-ha"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={sprayVolStr}
                onChange={(e) => setSprayVolStr(sanitizeNumericInput(e.target.value))}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-[#141815] dark:text-[#F1F5F1] text-sm font-mono tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="spray-dose-mode" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                {isExpert ? 'Acuan Label Kemasan' : 'Cara Hitung Kemasan'}
              </label>
              <select
                id="spray-dose-mode"
                value={isPerTankMode ? CUSTOM_OPTION_VALUE : doseMode}
                onChange={(e) => {
                  if (e.target.value === CUSTOM_OPTION_VALUE) {
                    setIsPerTankMode(true);
                    setDoseValueStr('25');
                  } else {
                    const next = e.target.value as SprayDoseMode;
                    setIsPerTankMode(false);
                    setDoseMode(next);
                    setDoseValueStr(next === 'per_liter' ? '1.5' : '500');
                  }
                  setActivePresetLabel('');
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] text-sm bg-white dark:bg-[#1C251E] text-[#141815] dark:text-[#F1F5F1]"
              >
                <option value="per_liter">Takaran per 1 Liter Air</option>
                <option value="per_ha">Takaran per 1 Hektare</option>
                <option value={CUSTOM_OPTION_VALUE}>Lainnya: Takaran per 1 Tangki</option>
              </select>
            </div>

            <div>
              <label htmlFor="spray-dose-val" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                {isExpert ? 'Nilai Dosis' : 'Angka Takaran'} (
                {isPerTankMode
                  ? `${unitShort}/tangki`
                  : doseMode === 'per_liter'
                    ? `${unitShort}/L`
                    : `${unitShort}/ha`}
                )
              </label>
              <input
                id="spray-dose-val"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={doseValueStr}
                onChange={(e) => {
                  setDoseValueStr(sanitizeNumericInput(e.target.value));
                  setActivePresetLabel('');
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-[#141815] dark:text-[#F1F5F1] text-sm font-mono tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="spray-unit" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                {isExpert ? 'Satuan Formulasi' : 'Bentuk Obat / Pupuk'}
              </label>
              <select
                id="spray-unit"
                value={isCustomUnit ? CUSTOM_OPTION_VALUE : unit}
                onChange={(e) => {
                  if (e.target.value === CUSTOM_OPTION_VALUE) {
                    setIsCustomUnit(true);
                  } else {
                    setIsCustomUnit(false);
                    setUnit(e.target.value as SprayUnitKind);
                  }
                  setActivePresetLabel('');
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] text-sm bg-white dark:bg-[#1C251E] text-[#141815] dark:text-[#F1F5F1]"
              >
                <option value="ml">Cair (ml)</option>
                <option value="gram">Bubuk / Butiran (gram)</option>
                <option value={CUSTOM_OPTION_VALUE}>Lainnya (Satuan manual)...</option>
              </select>
              {isCustomUnit && (
                <input
                  id="spray-unit-custom"
                  type="text"
                  maxLength={24}
                  placeholder="Mis. tutup / sachet / sendok"
                  value={customUnitLabel}
                  onChange={(e) => setCustomUnitLabel(e.target.value)}
                  aria-label="Label satuan kustom"
                  className="mt-1.5 w-full min-h-[38px] px-2.5 rounded-lg border border-[#1C5D24]/30 bg-[#F4F3EE] dark:bg-[#131914] text-xs font-semibold text-[#141815] dark:text-[#F1F5F1]"
                />
              )}
            </div>
          </div>

          {/* Calculation Results */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 [&>div]:min-w-0">
            <div className="p-3.5 rounded-xl bg-[#EEF4EA] dark:bg-[#142618] border border-[#1C5D24]/30 dark:border-[#2C5B35]">
              <div className="text-[11px] font-bold text-[#1C5D24] dark:text-[#6EE07E] uppercase">
                Takaran per Tangki ({result.tankVolumeL} L)
              </div>
              <div className="text-xl font-extrabold text-[#141815] dark:text-[#F1F5F1] mt-1 font-mono tabular-nums">
                {result.dosePerTank.toLocaleString('id-ID')} {unitShort}
              </div>
              <div className="text-[11px] text-[#57534E] dark:text-[#A4B2A6] mt-1 font-mono tabular-nums">
                Setara {result.effectiveConcentrationPerL} {unitShort}/liter air
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#FAFAF7] dark:bg-[#1C251E] border border-[#E5E2D9] dark:border-[#27332A]">
              <div className="text-[11px] font-bold text-[#57534E] dark:text-[#A4B2A6] uppercase">
                Kebutuhan Tangki ({block.area_ha} ha)
              </div>
              <div className="text-xl font-extrabold text-[#141815] dark:text-[#F1F5F1] mt-1 font-mono tabular-nums">
                {result.tanksNeededRoundedUp} tangki
              </div>
              <div className="text-[11px] text-[#57534E] dark:text-[#A4B2A6] mt-1 font-mono tabular-nums">
                Hitungan persis: {result.tanksNeededExact} tangki ({result.totalWaterBlockL} L air)
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#FAFAF7] dark:bg-[#1C251E] border border-[#E5E2D9] dark:border-[#27332A]">
              <div className="text-[11px] font-bold text-[#57534E] dark:text-[#A4B2A6] uppercase">
                Total Produk Petak
              </div>
              <div className="text-xl font-extrabold text-[#141815] dark:text-[#F1F5F1] mt-1 font-mono tabular-nums">
                {result.totalProductBlock >= 1000
                  ? `${(result.totalProductBlock / 1000).toFixed(2)} ${unit === 'ml' ? 'L' : 'kg'}`
                  : `${result.totalProductBlock.toLocaleString('id-ID')} ${unitShort}`}
              </div>
              <div className="text-[11px] text-[#57534E] dark:text-[#A4B2A6] mt-1 font-mono tabular-nums">
                Setara {result.effectiveDosePerHa.toLocaleString('id-ID')} {unitShort}/ha
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#FAFAF7] dark:bg-[#1C251E] border border-[#E5E2D9] dark:border-[#27332A]">
              <div className="text-[11px] font-bold text-[#57534E] dark:text-[#A4B2A6] uppercase">
                Total Larutan Semprot
              </div>
              <div className="text-xl font-extrabold text-[#141815] dark:text-[#F1F5F1] mt-1 font-mono tabular-nums">
                {result.totalWaterBlockL.toLocaleString('id-ID')} L
              </div>
              <div className="text-[11px] text-[#57534E] dark:text-[#A4B2A6] mt-1 font-mono tabular-nums">
                Volume {result.sprayVolumePerHaL} L/ha × {block.area_ha} ha
              </div>
            </div>
          </div>

          {/* Practical Farmer Household Measures Box */}
          <div className="p-3.5 rounded-xl bg-[#EEF4EA] dark:bg-[#142618] border border-[#1C5D24]/30 dark:border-[#2C5B35] space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#1C5D24] dark:text-[#6EE07E]">
              <Scale className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {isExpert
                  ? 'Konversi Takaran Praktis Petani (Sendok Makan / Sendok Teh / Tutup Botol)'
                  : 'Takaran Sendok Makan / Sendok Teh / Tutup Botol'}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-lg bg-white/85 dark:bg-[#161D17] border border-[#1C5D24]/20 dark:border-[#27332A] px-3 py-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#57534E] dark:text-[#A4B2A6]">
                  Per 1 Tangki ({result.tankVolumeL} Liter)
                </div>
                <div className="font-bold text-[#141815] dark:text-[#F1F5F1] mt-0.5 break-words">
                  {result.practicalPerTank.summary}
                </div>
              </div>
              <div className="rounded-lg bg-white/85 dark:bg-[#161D17] border border-[#1C5D24]/20 dark:border-[#27332A] px-3 py-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#57534E] dark:text-[#A4B2A6]">
                  Per 1 Liter Air
                </div>
                <div className="font-bold text-[#141815] dark:text-[#F1F5F1] mt-0.5 break-words">
                  {result.practicalPerLiter.summary}
                </div>
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#FAFAF7] dark:bg-[#131914] border border-[#E5E2D9] dark:border-[#27332A] space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#141815] dark:text-[#F1F5F1]">
              <ShieldAlert className="w-3.5 h-3.5 text-[#B45309] dark:text-[#FBBF24] shrink-0" aria-hidden="true" />
              <span>
                {isExpert ? 'Panduan Keselamatan & Efektivitas Aplikasi PHT' : 'Aturan Aman Menyemprot'}
              </span>
            </div>
            <ul className="list-disc pl-4 space-y-1 text-xs text-[#57534E] dark:text-[#A4B2A6]">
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
