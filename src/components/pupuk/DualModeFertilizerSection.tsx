import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Leaf,
  Lock,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import type {
  BlockProfile,
  FarmerViewMode,
  FertilizerType,
  PlantingSpacingId,
  SeedStatus,
  SeedVarietyType,
} from '../../types/agronomy';
import {
  COMPOUND_FORMULA_SPECS,
  CORN_GROWTH_STAGE_STANDARDS,
  CORN_GUARDRAILS,
  EXPERT_EVIDENCE_ITEMS,
  getVarietyCatalogItem,
  PILOT_CORN_BENCHMARKS,
  PLANTING_SPACING_PRESETS,
  type CompoundFormulaOption,
  type ExpertSlopeKind,
  type FertilizerScheme,
  type PutkStatus,
  type SimpleSoilKind,
} from '../../data/fertilizerKnowledge';
import {
  calculateExpertCornRecommendation,
  calculateSimpleCornRecommendation,
} from '../../utils/dualModeFertilizerEngine';
import { CornVarietySelector } from './CornVarietySelector';
import { CustomSpacingFields } from '../common/CustomSpacingFields';
import { CustomEnumNoteField } from '../common/CustomEnumNoteField';
import { parseNumericInput, parseNumericOr, sanitizeNumericInput } from '../../utils/numericInput';
import {
  calculateCustomSpacingPopulation,
  clampCustomNutrientPct,
  CUSTOM_OPTION_VALUE,
} from '../../utils/customOptions';

export interface FertilizationPrefill {
  fertilizerType: FertilizerType;
  totalKg: number;
  splitPhase?: string;
  sourceNote?: string;
}

export function mapCompoundFormulaToFertilizerType(
  formula: CompoundFormulaOption
): FertilizerType {
  switch (formula) {
    case 'NPK_PHONSKA_15_10_12':
      return 'NPK_PHONSKA';
    case 'NPK_PHONSKA_PLUS_15_15_15':
      return 'NPK_PHONSKA_PLUS';
    case 'NPK_15_15_15':
      return 'NPK_15_15_15';
    case 'NPK_16_16_16':
      return 'NPK_16_16_16';
  }
}

interface DualModeFertilizerSectionProps {
  block: BlockProfile;
  farmerMode: FarmerViewMode;
  onQuickLogFertilizer?: (prefill: FertilizationPrefill) => void;
}

function deriveDefaultsFromBlock(block: BlockProfile) {
  const simpleSoil: SimpleSoilKind =
    block.soil_type === 'tidal_swamp'
      ? 'pasang_surut'
      : block.soil_type === 'sandy' || block.topography === 'hilly'
        ? 'berpasir_lereng'
        : block.soil_type === 'mineral_fertile' && block.topography === 'flat'
          ? 'mineral_subur'
          : 'kering_masam';

  const slopeKind: ExpertSlopeKind =
    block.soil_type === 'tidal_swamp'
      ? 'pasang_surut'
      : block.soil_type === 'sandy' || block.topography === 'hilly'
        ? 'berpasir_lereng'
        : block.soil_type === 'mineral_fertile' && block.topography === 'flat'
          ? 'datar_irigasi'
          : 'kering_tadah_hujan';

  const evidenceIds: string[] = [];
  if (block.lab_correction?.soilPh !== undefined) evidenceIds.push('putk_soil_test');
  if (block.lab_correction?.bwdScore !== undefined) evidenceIds.push('bwd_leaf_check');
  if (block.seed_status === 'certified') evidenceIds.push('seed_cert_pop');
  if (block.lab_correction?.earLeafNPercent !== undefined) evidenceIds.push('ear_leaf_r1');

  const resolvedVariety = getVarietyCatalogItem(block.variety_code, block.variety_type);

  return {
    simpleSoil,
    slopeKind,
    evidenceIds,
    varietyCode: resolvedVariety.code,
    bwdScore: block.lab_correction?.bwdScore ?? 3.8,
    soilPh: block.lab_correction?.soilPh ?? 5.6,
  };
}

export const DualModeFertilizerSection: React.FC<DualModeFertilizerSectionProps> = ({
  block,
  farmerMode,
  onQuickLogFertilizer,
}) => {
  const initial = useMemo(() => deriveDefaultsFromBlock(block), [block]);

  const [advisoryMode, setAdvisoryMode] = useState<'sederhana' | 'pakar'>(
    farmerMode === 'profesional' ? 'pakar' : 'sederhana'
  );
  const [autoSyncFarmerMode, setAutoSyncFarmerMode] = useState(true);

  useEffect(() => {
    if (autoSyncFarmerMode) {
      setAdvisoryMode(farmerMode === 'profesional' ? 'pakar' : 'sederhana');
    }
  }, [farmerMode, autoSyncFarmerMode]);

  // Mode Sederhana State
  const [simpleVariety, setSimpleVariety] = useState<SeedVarietyType>(block.variety_type);
  const [simpleVarietyCode, setSimpleVarietyCode] = useState<string>(initial.varietyCode);
  const [simpleVarietyName, setSimpleVarietyName] = useState<string>(block.variety_name || '');
  const [simpleSoil, setSimpleSoil] = useState<SimpleSoilKind>(initial.simpleSoil);
  const [simpleCustomSoil, setSimpleCustomSoil] = useState(false);
  const [simpleCustomSoilNote, setSimpleCustomSoilNote] = useState('');
  const [simpleSpacing, setSimpleSpacing] = useState<PlantingSpacingId>(block.planting_spacing);
  const [simpleCustomSpacing, setSimpleCustomSpacing] = useState(false);
  const [simpleRowCm, setSimpleRowCm] = useState('80');
  const [simpleColCm, setSimpleColCm] = useState('20');
  const [simpleSeedsHole, setSimpleSeedsHole] = useState('1');
  const [simpleAreaHa, setSimpleAreaHa] = useState<string>(String(block.area_ha));
  const [simpleScheme, setSimpleScheme] = useState<FertilizerScheme>('tunggal');
  const [simpleCompoundFormula, setSimpleCompoundFormula] =
    useState<CompoundFormulaOption>('NPK_PHONSKA_15_10_12');
  const [simpleCustomNpk, setSimpleCustomNpk] = useState(false);
  const [simpleCustomNpkName, setSimpleCustomNpkName] = useState('NPK Kios Lokal');
  const [simpleCustomN, setSimpleCustomN] = useState('15');
  const [simpleCustomP, setSimpleCustomP] = useState('15');
  const [simpleCustomK, setSimpleCustomK] = useState('15');
  const [simpleCustomSackKg, setSimpleCustomSackKg] = useState('50');
  const [simpleHasManure, setSimpleHasManure] = useState(false);
  const [simpleManureTon, setSimpleManureTon] = useState('2');
  const [showSimpleDoseTable, setShowSimpleDoseTable] = useState(false);
  const [showStageRef, setShowStageRef] = useState(false);
  const [showGuardrails, setShowGuardrails] = useState(false);

  // Mode Pakar State
  const [pilotCode, setPilotCode] = useState('');
  const [expertVariety, setExpertVariety] = useState<SeedVarietyType>(block.variety_type);
  const [expertVarietyCode, setExpertVarietyCode] = useState<string>(initial.varietyCode);
  const [expertVarietyName, setExpertVarietyName] = useState<string>(block.variety_name || '');
  const [expertSlopeKind, setExpertSlopeKind] = useState<ExpertSlopeKind>(initial.slopeKind);
  const [exCustomSlope, setExCustomSlope] = useState(false);
  const [exCustomSlopeNote, setExCustomSlopeNote] = useState('');
  const [expertSpacing, setExpertSpacing] = useState<PlantingSpacingId>(block.planting_spacing);
  const [expertAreaHa, setExpertAreaHa] = useState<string>(String(block.area_ha));
  const [expertSeedStatus, setExpertSeedStatus] = useState<SeedStatus>(block.seed_status);
  const [exCustomSeed, setExCustomSeed] = useState(false);
  const [exCustomSeedNote, setExCustomSeedNote] = useState('');
  const [expertPhosphate, setExpertPhosphate] = useState<'SP36' | 'TSP'>('SP36');
  const [exCustomP, setExCustomP] = useState(false);
  const [exCustomPName, setExCustomPName] = useState('Fosfat Lokal');
  const [exCustomPPct, setExCustomPPct] = useState('28');
  const [expertBwd, setExpertBwd] = useState<number>(initial.bwdScore);
  const [expertPh, setExpertPh] = useState<number>(initial.soilPh);
  const [expertPutkP, setExpertPutkP] = useState<PutkStatus>('sedang');
  const [exCustomPutkP, setExCustomPutkP] = useState(false);
  const [exCustomPutkPNote, setExCustomPutkPNote] = useState('');
  const [expertPutkK, setExpertPutkK] = useState<PutkStatus>('sedang');
  const [exCustomPutkK, setExCustomPutkK] = useState(false);
  const [exCustomPutkKNote, setExCustomPutkKNote] = useState('');
  const [expertManure, setExpertManure] = useState(false);
  const [expertManureTon, setExpertManureTon] = useState('2.5');
  const [weatherGuard, setWeatherGuard] = useState(true);
  const [heavyRain, setHeavyRain] = useState(false);
  const [drought, setDrought] = useState(false);
  const [evidenceChecklist, setEvidenceChecklist] = useState<string[]>(initial.evidenceIds);

  useEffect(() => {
    const d = deriveDefaultsFromBlock(block);
    setSimpleVariety(block.variety_type);
    setSimpleVarietyCode(block.variety_code === 'CUSTOM' ? 'CUSTOM' : d.varietyCode);
    setSimpleVarietyName(block.variety_name || '');
    setSimpleSoil(d.simpleSoil);
    setSimpleSpacing(block.planting_spacing);
    setSimpleAreaHa(String(block.area_ha));

    setPilotCode('');
    setExpertVariety(block.variety_type);
    setExpertVarietyCode(block.variety_code === 'CUSTOM' ? 'CUSTOM' : d.varietyCode);
    setExpertVarietyName(block.variety_name || '');
    setExpertSlopeKind(d.slopeKind);
    setExpertSpacing(block.planting_spacing);
    setExpertAreaHa(String(block.area_ha));
    setExpertSeedStatus(block.seed_status);
    setExpertBwd(d.bwdScore);
    setExpertPh(d.soilPh);
    setEvidenceChecklist(d.evidenceIds);
  }, [block]);

  const handleSelectPilot = (code: string) => {
    setPilotCode(code);
    const p = PILOT_CORN_BENCHMARKS.find((item) => item.code === code);
    if (!p) return;
    if (p.variety.includes('Lamuru')) {
      setExpertVariety('komposit');
      setExpertVarietyCode('LAMURU');
    } else if (p.variety.includes('NK212')) {
      setExpertVariety('hibrida');
      setExpertVarietyCode('NK_212');
    } else if (p.variety.includes('Nasa-29')) {
      setExpertVariety('hibrida');
      setExpertVarietyCode('NASA_29');
    } else {
      setExpertVariety('hibrida');
      setExpertVarietyCode('BISI_18');
    }
    setExpertSlopeKind(
      p.landClass === 'S1'
        ? 'datar_irigasi'
        : p.landClass === 'S2'
          ? 'kering_tadah_hujan'
          : p.landClass === 'S3'
            ? 'berpasir_lereng'
            : 'pasang_surut'
    );
    setExpertSeedStatus('certified');
  };

  const toggleEvidenceItem = (id: string) => {
    setEvidenceChecklist((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const simplePlan = useMemo(
    () =>
      calculateSimpleCornRecommendation({
        varietyKind: simpleVariety,
        varietyCode: simpleVarietyCode,
        soilKind: simpleSoil,
        spacingId: simpleSpacing,
        areaHa: Math.max(0.1, parseNumericOr(simpleAreaHa, 1)),
        scheme: simpleScheme,
        compoundFormula: simpleCompoundFormula,
        hasManure: simpleHasManure,
        manureTonHa: Math.max(0, parseNumericOr(simpleManureTon, 0)),
      }),
    [
      simpleVariety,
      simpleVarietyCode,
      simpleSoil,
      simpleSpacing,
      simpleAreaHa,
      simpleScheme,
      simpleCompoundFormula,
      simpleHasManure,
      simpleManureTon,
    ]
  );

  const expertPlan = useMemo(
    () =>
      calculateExpertCornRecommendation({
        varietyType: expertVariety,
        varietyCode: expertVarietyCode,
        slopeKind: expertSlopeKind,
        areaHa: Math.max(0.1, parseNumericOr(expertAreaHa, 1)),
        spacingId: expertSpacing,
        seedStatus: expertSeedStatus,
        phosphateSource: expertPhosphate,
        bwdScore: expertBwd,
        soilPh: expertPh,
        putkPStatus: expertPutkP,
        putkKStatus: expertPutkK,
        hasStrawMulchOrManure: expertManure,
        manureTonHa: Math.max(0, parseNumericOr(expertManureTon, 0)),
        applySoilWeatherGuard: weatherGuard,
        heavyRainOrRunoff: heavyRain,
        severeDrought: drought,
        checkedEvidenceIds: evidenceChecklist,
      }),
    [
      expertVariety,
      expertVarietyCode,
      expertSlopeKind,
      expertAreaHa,
      expertSpacing,
      expertSeedStatus,
      expertPhosphate,
      expertBwd,
      expertPh,
      expertPutkP,
      expertPutkK,
      expertManure,
      expertManureTon,
      weatherGuard,
      heavyRain,
      drought,
      evidenceChecklist,
    ]
  );

  const selectedCompoundSpec = COMPOUND_FORMULA_SPECS[simpleCompoundFormula];

  return (
    <section
      aria-label="Rekomendasi Pemupukan Jagung Dual-Mode"
      className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] overflow-hidden"
    >
      {/* Header & Polished Symmetrical Mode Switch */}
      <div className="p-4 sm:p-5 border-b border-[#E5E2D9] dark:border-[#27332A] flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[#F4F3EE] dark:bg-[#131914]">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 text-[11px] sm:text-xs font-extrabold uppercase tracking-wide text-[#1C5D24] dark:text-[#6EE07E]">
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Rekomendasi Pemupukan Jagung Dual-Mode (Balitsereal)</span>
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold text-[#141815] dark:text-[#F1F5F1] leading-snug">
            {advisoryMode === 'sederhana'
              ? 'Panduan Pupuk & Jadwal Tabur Petani'
              : 'Mode Pakar — Kalibrasi BWD, PUTK & Gerbang Cuaca Presisi'}
          </h2>
        </div>

        <div
          role="group"
          aria-label="Mode Rekomendasi Pupuk Jagung"
          className="grid grid-cols-2 w-full sm:w-auto sm:inline-grid sm:min-w-[300px] bg-white dark:bg-[#161D17] border border-[#D6D2C5] dark:border-[#344438] rounded-xl p-1 gap-1 shrink-0"
        >
          <button
            type="button"
            onClick={() => {
              setAutoSyncFarmerMode(false);
              setAdvisoryMode('sederhana');
            }}
            aria-pressed={advisoryMode === 'sederhana'}
            className={`min-h-[44px] px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold rounded-lg whitespace-nowrap inline-flex items-center justify-center gap-1.5 transition-colors ${
              advisoryMode === 'sederhana'
                ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white shadow-xs'
                : 'text-[#57534E] dark:text-[#A4B2A6] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E]'
            }`}
          >
            <Leaf className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Mode Sederhana</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setAutoSyncFarmerMode(false);
              setAdvisoryMode('pakar');
            }}
            aria-pressed={advisoryMode === 'pakar'}
            className={`min-h-[44px] px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold rounded-lg whitespace-nowrap inline-flex items-center justify-center gap-1.5 transition-colors ${
              advisoryMode === 'pakar'
                ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white shadow-xs'
                : 'text-[#57534E] dark:text-[#A4B2A6] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Mode Pakar</span>
          </button>
        </div>
      </div>

      {/* BODY */}
      <div className="p-4 sm:p-5 space-y-6">
        {advisoryMode === 'sederhana' ? (
          <>
            <CornVarietySelector
              idPrefix="dm"
              varietyType={simpleVariety}
              varietyCode={simpleVarietyCode}
              varietyName={simpleVarietyName}
              onChange={(next) => {
                setSimpleVariety(next.varietyType);
                setSimpleVarietyCode(next.varietyCode);
                setSimpleVarietyName(next.varietyName);
              }}
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 [&>div]:min-w-0">
              <div>
                <label htmlFor="dm-soil" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                  Tipe Lahan Jagung
                </label>
                <select
                  id="dm-soil"
                  value={simpleCustomSoil ? CUSTOM_OPTION_VALUE : simpleSoil}
                  onChange={(e) => {
                    if (e.target.value === CUSTOM_OPTION_VALUE) {
                      setSimpleCustomSoil(true);
                    } else {
                      setSimpleCustomSoil(false);
                      setSimpleSoil(e.target.value as SimpleSoilKind);
                    }
                  }}
                  className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-semibold text-[#141815] dark:text-[#F1F5F1]"
                >
                  <option value="mineral_subur">Mineral Subur / Irigasi (S1)</option>
                  <option value="kering_masam">Lahan Kering Masam / PMK (S2)</option>
                  <option value="berpasir_lereng">Berpasir / Lereng (S3)</option>
                  <option value="pasang_surut">Pasang Surut / Rawa</option>
                  <option value={CUSTOM_OPTION_VALUE}>Lainnya (Input tipe lahan manual)...</option>
                </select>
                {simpleCustomSoil && (
                  <CustomEnumNoteField<SimpleSoilKind>
                    idPrefix="dm-soil"
                    label="Tipe Lahan Aktual"
                    placeholder="Contoh: Tanah gambut tipis / sawah bekas tebu"
                    customText={simpleCustomSoilNote}
                    onCustomTextChange={setSimpleCustomSoilNote}
                    baselineValue={simpleSoil}
                    onBaselineChange={setSimpleSoil}
                    baselineOptions={[
                      { value: 'mineral_subur', label: 'Mineral Subur / Irigasi (S1)' },
                      { value: 'kering_masam', label: 'Lahan Kering Masam / PMK (S2)' },
                      { value: 'berpasir_lereng', label: 'Berpasir / Lereng (S3)' },
                      { value: 'pasang_surut', label: 'Pasang Surut / Rawa' },
                    ]}
                  />
                )}
              </div>

              <div>
                <label htmlFor="dm-spacing" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                  Jarak Tanam
                </label>
                <select
                  id="dm-spacing"
                  value={simpleCustomSpacing ? CUSTOM_OPTION_VALUE : simpleSpacing}
                  onChange={(e) => {
                    if (e.target.value === CUSTOM_OPTION_VALUE) {
                      setSimpleCustomSpacing(true);
                    } else {
                      setSimpleCustomSpacing(false);
                      setSimpleSpacing(e.target.value as PlantingSpacingId);
                    }
                  }}
                  className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-semibold text-[#141815] dark:text-[#F1F5F1]"
                >
                  {Object.values(PLANTING_SPACING_PRESETS).map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.label}
                    </option>
                  ))}
                  <option value={CUSTOM_OPTION_VALUE}>Lainnya (Input jarak cm manual)...</option>
                </select>
                {simpleCustomSpacing && (
                  <CustomSpacingFields
                    idPrefix="dm"
                    areaHa={parseNumericInput(simpleAreaHa)}
                    rowCm={simpleRowCm}
                    colCm={simpleColCm}
                    seedsPerHole={simpleSeedsHole}
                    onRowCmChange={(v) => {
                      setSimpleRowCm(v);
                      const res = calculateCustomSpacingPopulation(
                        parseNumericOr(simpleAreaHa, 1),
                        parseNumericInput(v),
                        parseNumericInput(simpleColCm),
                        Math.round(parseNumericInput(simpleSeedsHole)) || 1
                      );
                      if (res) setSimpleSpacing(res.nearestEnum);
                    }}
                    onColCmChange={(v) => {
                      setSimpleColCm(v);
                      const res = calculateCustomSpacingPopulation(
                        parseNumericOr(simpleAreaHa, 1),
                        parseNumericInput(simpleRowCm),
                        parseNumericInput(v),
                        Math.round(parseNumericInput(simpleSeedsHole)) || 1
                      );
                      if (res) setSimpleSpacing(res.nearestEnum);
                    }}
                    onSeedsPerHoleChange={(v) => {
                      setSimpleSeedsHole(v);
                      const res = calculateCustomSpacingPopulation(
                        parseNumericOr(simpleAreaHa, 1),
                        parseNumericInput(simpleRowCm),
                        parseNumericInput(simpleColCm),
                        Math.round(parseNumericInput(v)) || 1
                      );
                      if (res) setSimpleSpacing(res.nearestEnum);
                    }}
                  />
                )}
              </div>

              <div>
                <label htmlFor="dm-area" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                  Luas Petak (ha)
                </label>
                <input
                  id="dm-area"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="Contoh: 1.5"
                  value={simpleAreaHa}
                  onChange={(e) =>
                    setSimpleAreaHa(sanitizeNumericInput(e.target.value, { allowDecimal: true }))
                  }
                  className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-bold tabular-nums text-[#141815] dark:text-[#F1F5F1]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[#F4F3EE] dark:bg-[#131914] border border-[#E5E2D9] dark:border-[#27332A] space-y-2.5">
                <div className="text-xs font-bold text-[#141815] dark:text-[#F1F5F1]">Pilihan Pupuk yang Dipakai</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSimpleScheme('tunggal')}
                    className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold border transition-colors text-center ${
                      simpleScheme === 'tunggal'
                        ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white border-[#1C5D24] dark:border-[#237A30]'
                        : 'bg-white dark:bg-[#161D17] text-[#141815] dark:text-[#F1F5F1] border-[#D6D2C5] dark:border-[#344438]'
                    }`}
                  >
                    Pupuk Tunggal (Urea + SP-36 + KCl)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimpleScheme('majemuk')}
                    className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold border transition-colors text-center ${
                      simpleScheme === 'majemuk'
                        ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white border-[#1C5D24] dark:border-[#237A30]'
                        : 'bg-white dark:bg-[#161D17] text-[#141815] dark:text-[#F1F5F1] border-[#D6D2C5] dark:border-[#344438]'
                    }`}
                  >
                    Pupuk NPK + Tambahan Urea/KCl
                  </button>
                </div>

                {simpleScheme === 'majemuk' && (
                  <div className="space-y-2">
                    <select
                      value={simpleCustomNpk ? CUSTOM_OPTION_VALUE : simpleCompoundFormula}
                      onChange={(e) => {
                        if (e.target.value === CUSTOM_OPTION_VALUE) {
                          setSimpleCustomNpk(true);
                        } else {
                          setSimpleCustomNpk(false);
                          setSimpleCompoundFormula(e.target.value as CompoundFormulaOption);
                        }
                      }}
                      aria-label="Pilih formula NPK majemuk"
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-xs sm:text-sm font-semibold text-[#141815] dark:text-[#F1F5F1]"
                    >
                      {Object.values(COMPOUND_FORMULA_SPECS).map((cf) => (
                        <option key={cf.id} value={cf.id}>
                          {cf.label}
                        </option>
                      ))}
                      <option value={CUSTOM_OPTION_VALUE}>Lainnya (Input komposisi NPK manual)...</option>
                    </select>
                    {simpleCustomNpk && (
                      <div className="rounded-lg border border-[#1C5D24]/25 bg-white dark:bg-[#161D17] p-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px]">
                        <input
                          type="text"
                          placeholder="Nama NPK kios (mis. NPK 12-12-17)"
                          value={simpleCustomNpkName}
                          onChange={(e) => setSimpleCustomNpkName(e.target.value)}
                          className="col-span-2 sm:col-span-4 min-h-[36px] px-2.5 rounded-md border border-[#D6D2C5] dark:border-[#344438] bg-[#FAFAF7] dark:bg-[#1C251E] text-xs font-semibold text-[#141815] dark:text-[#F1F5F1]"
                        />
                        <label className="font-semibold text-[#57534E] dark:text-[#A4B2A6]">
                          N (%)
                          <input type="text" inputMode="decimal" value={simpleCustomN} onChange={(e) => setSimpleCustomN(sanitizeNumericInput(e.target.value, { allowDecimal: true }))} className="mt-0.5 w-full min-h-[34px] px-2 rounded border border-[#D6D2C5] dark:border-[#344438] bg-[#FAFAF7] dark:bg-[#1C251E] text-xs font-bold tabular-nums text-[#141815] dark:text-[#F1F5F1]" />
                        </label>
                        <label className="font-semibold text-[#57534E] dark:text-[#A4B2A6]">
                          P₂O₅ (%)
                          <input type="text" inputMode="decimal" value={simpleCustomP} onChange={(e) => setSimpleCustomP(sanitizeNumericInput(e.target.value, { allowDecimal: true }))} className="mt-0.5 w-full min-h-[34px] px-2 rounded border border-[#D6D2C5] dark:border-[#344438] bg-[#FAFAF7] dark:bg-[#1C251E] text-xs font-bold tabular-nums text-[#141815] dark:text-[#F1F5F1]" />
                        </label>
                        <label className="font-semibold text-[#57534E] dark:text-[#A4B2A6]">
                          K₂O (%)
                          <input type="text" inputMode="decimal" value={simpleCustomK} onChange={(e) => setSimpleCustomK(sanitizeNumericInput(e.target.value, { allowDecimal: true }))} className="mt-0.5 w-full min-h-[34px] px-2 rounded border border-[#D6D2C5] dark:border-[#344438] bg-[#FAFAF7] dark:bg-[#1C251E] text-xs font-bold tabular-nums text-[#141815] dark:text-[#F1F5F1]" />
                        </label>
                        <label className="font-semibold text-[#57534E] dark:text-[#A4B2A6]">
                          Sak (kg)
                          <input type="text" inputMode="decimal" value={simpleCustomSackKg} onChange={(e) => setSimpleCustomSackKg(sanitizeNumericInput(e.target.value, { allowDecimal: true }))} className="mt-0.5 w-full min-h-[34px] px-2 rounded border border-[#D6D2C5] dark:border-[#344438] bg-[#FAFAF7] dark:bg-[#1C251E] text-xs font-bold tabular-nums text-[#141815] dark:text-[#F1F5F1]" />
                        </label>
                        <p className="col-span-2 sm:col-span-4 text-[11px] text-[#57534E] dark:text-[#A4B2A6]">
                          Tercatat: <strong>{simpleCustomNpkName || 'NPK Kustom'}</strong> ({clampCustomNutrientPct(parseNumericOr(simpleCustomN, 0))}-{clampCustomNutrientPct(parseNumericOr(simpleCustomP, 0))}-{clampCustomNutrientPct(parseNumericOr(simpleCustomK, 0))}, {parseNumericOr(simpleCustomSackKg, 50)} kg/sak). Untuk hitung konversi sak akurat gunakan tab <strong>Konversi Kios</strong>.
                        </p>
                      </div>
                    )}

                    <div
                      className={`p-3 rounded-lg border text-xs space-y-1 ${
                        selectedCompoundSpec.subsidyStatus === 'SUBSIDI'
                          ? 'bg-[#EEF4EA] dark:bg-[#142618] border-[#1C5D24]/30 dark:border-[#2C5B35] text-[#1C5D24] dark:text-[#6EE07E]'
                          : 'bg-[#FEF3C7]/80 dark:bg-[#2B200B] border-[#B45309]/40 dark:border-[#785315] text-[#78350F] dark:text-[#FCD34D]'
                      }`}
                    >
                      <div className="font-extrabold flex flex-wrap items-center justify-between gap-2">
                        <span>{selectedCompoundSpec.subsidyBadge}</span>
                        <span className="font-mono text-[11px] tabular-nums">
                          {selectedCompoundSpec.granuleColor} · {selectedCompoundSpec.sackWeightKg} kg/sak
                        </span>
                      </div>
                      <p className="leading-relaxed text-[#141815] dark:text-[#D5DFD6]">
                        {selectedCompoundSpec.subsidyNote}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 rounded-xl bg-[#F4F3EE] dark:bg-[#131914] border border-[#E5E2D9] dark:border-[#27332A] space-y-2.5">
                <label className="flex items-center gap-2.5 cursor-pointer text-xs sm:text-sm font-bold text-[#141815] dark:text-[#F1F5F1]">
                  <input
                    type="checkbox"
                    checked={simpleHasManure}
                    onChange={(e) => setSimpleHasManure(e.target.checked)}
                    className="w-4 h-4 accent-[#1C5D24]"
                  />
                  <span>Memakai Pupuk Kandang / Kompos Matang Saat Olah Tanah</span>
                </label>
                {simpleHasManure && (
                  <div className="flex items-center gap-3">
                    <label htmlFor="dm-manure" className="text-xs font-semibold text-[#57534E] dark:text-[#A4B2A6]">
                      Dosis kompos (ton/ha):
                    </label>
                    <input
                      id="dm-manure"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="2.5"
                      value={simpleManureTon}
                      onChange={(e) =>
                        setSimpleManureTon(
                          sanitizeNumericInput(e.target.value, { allowDecimal: true })
                        )
                      }
                      className="w-24 min-h-[40px] px-2.5 rounded-lg border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-bold tabular-nums text-[#141815] dark:text-[#F1F5F1]"
                    />
                  </div>
                )}
                <p className="text-xs text-[#57534E] dark:text-[#A4B2A6]">
                  Pupuk kandang/kompos matang membantu menghemat Urea, SP-36, dan KCl sekaligus membuat tanah lebih gembur dan subur.
                </p>
              </div>
            </div>

            {/* Summary KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 [&>div]:min-w-0">
              <div className="p-4 rounded-xl bg-[#EEF4EA] dark:bg-[#142618] border border-[#1C5D24]/25 dark:border-[#2C5B35]">
                <div className="text-xs font-bold text-[#1C5D24] dark:text-[#6EE07E]">Perkiraan Hasil Pipilan Kering</div>
                <div className="text-xl sm:text-2xl font-extrabold text-[#1C5D24] dark:text-[#6EE07E] tabular-nums mt-1 break-words">
                  {simplePlan.targetYieldTonHa.toFixed(1)} ton/ha
                </div>
              </div>
              <div className="p-4 rounded-xl bg-[#F4F3EE] dark:bg-[#131914] border border-[#E5E2D9] dark:border-[#27332A]">
                <div className="text-xs font-bold text-[#57534E] dark:text-[#A4B2A6]">Perkiraan Jumlah Batang</div>
                <div className="text-xl sm:text-2xl font-extrabold text-[#141815] dark:text-[#F1F5F1] tabular-nums mt-1 break-words">
                  {simplePlan.populationTotal.toLocaleString('id-ID')} batang
                </div>
              </div>
              <div className="p-4 rounded-xl bg-[#FEF3C7]/70 dark:bg-[#2B200B] border border-[#B45309]/35 dark:border-[#785315]">
                <div className="text-xs font-bold text-[#78350F] dark:text-[#FCD34D]">Jadwal Tabur Pupuk</div>
                <div className="text-sm font-extrabold text-[#78350F] dark:text-[#FCD34D] mt-1 break-words">
                  {simplePlan.splitBadge}
                </div>
              </div>
            </div>

            {/* Collapsible Split Schedule & Season Totals Table */}
            <div className="border border-[#E5E2D9] dark:border-[#27332A] rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setShowSimpleDoseTable((v) => !v)}
                aria-expanded={showSimpleDoseTable}
                className="w-full px-4 py-3 bg-[#F4F3EE] dark:bg-[#131914] hover:bg-[#EAE7DE] dark:hover:bg-[#1C251E] flex items-center justify-between gap-2 text-xs sm:text-sm font-bold text-[#141815] dark:text-[#F1F5F1] transition-colors text-left"
              >
                <span>Tabel Dosis &amp; Panduan Lapangan</span>
                {showSimpleDoseTable ? (
                  <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
              </button>

              {showSimpleDoseTable && (
                <div className="p-3 sm:p-4 border-t border-[#E5E2D9] dark:border-[#27332A] space-y-2 bg-white dark:bg-[#161D17]">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#57534E] dark:text-[#A4B2A6] xl:hidden">
                    <span>Geser tabel ke samping untuk melihat dosis &amp; panduan lapang</span>
                  </div>
                  <div className="overflow-x-auto border border-[#E5E2D9] dark:border-[#27332A] rounded-xl">
                    <table
                      className={`w-full ${
                        simpleScheme === 'majemuk' ? 'min-w-[880px] xl:min-w-0' : 'min-w-[820px] xl:min-w-0'
                      } text-left border-collapse text-xs sm:text-sm`}
                    >
                      <thead>
                        <tr className="bg-[#F4F3EE] dark:bg-[#131914] border-b border-[#E5E2D9] dark:border-[#27332A] text-[10px] sm:text-[11px] font-bold text-[#57534E] dark:text-[#A4B2A6] uppercase">
                          <th className="px-2.5 py-2.5 min-w-[115px] max-w-[155px]">Tahap Aplikasi</th>
                          {simpleScheme === 'majemuk' && (
                            <th className="px-1.5 py-2.5 text-right whitespace-nowrap w-[58px]">NPK</th>
                          )}
                          <th className="px-1.5 py-2.5 text-right whitespace-nowrap w-[58px]">Urea</th>
                          <th className="px-1.5 py-2.5 text-right whitespace-nowrap w-[58px]">SP-36</th>
                          <th className="px-1.5 py-2.5 text-right whitespace-nowrap w-[54px]">KCl</th>
                          <th className="px-1.5 py-2.5 text-right whitespace-nowrap w-[62px]">Dolomit</th>
                          <th className="px-1.5 py-2.5 text-right whitespace-nowrap w-[60px]">ZnSO₄</th>
                          <th className="px-2.5 py-2.5 min-w-[185px]">Panduan Lapang</th>
                          <th className="px-2.5 py-2.5 min-w-[165px] w-[180px] border-l border-[#E5E2D9] dark:border-[#27332A]">
                            Total Musim &amp; Sak
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E2D9] dark:divide-[#27332A] text-[#141815] dark:text-[#F1F5F1]">
                        {simplePlan.stages.map((st, idx) => {
                          const quickStageItems: Array<{ label: string; type: FertilizerType; kg: number }> = [
                            ...(simpleScheme === 'majemuk' && st.npkKgBlock > 0
                              ? [
                                  {
                                    label: 'NPK',
                                    type: mapCompoundFormulaToFertilizerType(simpleCompoundFormula),
                                    kg: st.npkKgBlock,
                                  },
                                ]
                              : []),
                            ...(st.ureaKgBlock > 0 ? [{ label: 'Urea', type: 'UREA' as const, kg: st.ureaKgBlock }] : []),
                            ...(st.sp36KgBlock > 0 ? [{ label: 'SP-36', type: 'SP36' as const, kg: st.sp36KgBlock }] : []),
                            ...(st.kclKgBlock > 0 ? [{ label: 'KCl', type: 'KCL' as const, kg: st.kclKgBlock }] : []),
                            ...(st.dolomitKgBlock > 0 ? [{ label: 'Dolomit', type: 'DOLOMIT' as const, kg: st.dolomitKgBlock }] : []),
                            ...(st.znso4KgBlock > 0 ? [{ label: 'ZnSO₄', type: 'ZNSO4' as const, kg: st.znso4KgBlock }] : []),
                          ];
                          return (
                            <tr key={st.stageTitle} className="hover:bg-[#FAFAF7] dark:hover:bg-[#1C251E] align-top">
                              <td className="px-2.5 py-2.5 font-bold text-[#141815] dark:text-[#F1F5F1] min-w-[115px] max-w-[155px]">
                                <div>{st.stageTitle}</div>
                                <div className="text-[11px] font-semibold text-[#1C5D24] dark:text-[#6EE07E] mt-0.5">
                                  {st.hstWindow}
                                </div>
                              </td>
                              {simpleScheme === 'majemuk' && (
                                <td className="px-1.5 py-2.5 text-right font-bold tabular-nums whitespace-nowrap text-[#1C5D24] dark:text-[#6EE07E]">
                                  {st.npkKgBlock} kg
                                </td>
                              )}
                              <td className="px-1.5 py-2.5 text-right font-bold tabular-nums whitespace-nowrap">
                                {st.ureaKgBlock} kg
                              </td>
                              <td className="px-1.5 py-2.5 text-right tabular-nums whitespace-nowrap">
                                {st.sp36KgBlock} kg
                              </td>
                              <td className="px-1.5 py-2.5 text-right tabular-nums whitespace-nowrap">
                                {st.kclKgBlock} kg
                              </td>
                              <td className="px-1.5 py-2.5 text-right tabular-nums whitespace-nowrap">
                                {st.dolomitKgBlock} kg
                              </td>
                              <td className="px-1.5 py-2.5 text-right tabular-nums whitespace-nowrap">
                                {st.znso4KgBlock} kg
                              </td>
                              <td className="px-2.5 py-2.5 min-w-[185px] text-xs text-[#57534E] dark:text-[#A4B2A6] space-y-2">
                                <p className="leading-relaxed text-[#141815]/90 dark:text-[#D5DFD6]">
                                  {st.notes}
                                </p>
                                {onQuickLogFertilizer && quickStageItems.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5">
                                    {quickStageItems.map((qi) => (
                                      <button
                                        key={`${st.stageTitle}-${qi.type}`}
                                        type="button"
                                        onClick={() =>
                                          onQuickLogFertilizer({
                                            fertilizerType: qi.type,
                                            totalKg: qi.kg,
                                            splitPhase: `${st.stageTitle} (${st.hstWindow})`,
                                            sourceNote: `Dari Mode Sederhana: ${st.stageTitle}`,
                                          })
                                        }
                                        className="min-h-[30px] px-2 py-1 rounded-lg bg-[#EEF4EA] dark:bg-[#142618] border border-[#1C5D24]/30 dark:border-[#2C5B35] hover:bg-[#1C5D24] dark:hover:bg-[#237A30] hover:text-white text-[11px] font-bold text-[#1C5D24] dark:text-[#6EE07E] whitespace-nowrap transition-colors tabular-nums"
                                      >
                                        Catat {qi.label} ({qi.kg} kg)
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </td>
                              {idx === 0 && (
                                <td
                                  rowSpan={simplePlan.stages.length}
                                  className="px-2.5 py-2.5 min-w-[165px] w-[180px] align-top border-l border-[#E5E2D9] dark:border-[#27332A] bg-[#FAFAF7] dark:bg-[#131914]"
                                >
                                  <div className="space-y-1.5">
                                    {simplePlan.sackSummary.map((s) => (
                                      <div
                                        key={s.label}
                                        className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A] text-[11px] leading-snug tabular-nums"
                                      >
                                        <div className="font-bold text-[#141815] dark:text-[#F1F5F1]">
                                          {s.label}
                                        </div>
                                        <div className="font-extrabold text-[#1C5D24] dark:text-[#6EE07E]">
                                          {s.kg} kg ({s.sacks} sak @{s.sackKg} kg)
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {simplePlan.notes.length > 0 && (
              <ul className="space-y-1 text-xs text-[#57534E] dark:text-[#A4B2A6] list-disc list-inside">
                {simplePlan.notes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            )}

            {/* Collapsible Corn Growth Stages Table */}
            <div className="border border-[#E5E2D9] dark:border-[#27332A] rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setShowStageRef((v) => !v)}
                className="w-full px-4 py-3 bg-[#F4F3EE] dark:bg-[#131914] hover:bg-[#EAE7DE] dark:hover:bg-[#1C251E] flex items-center justify-between text-xs sm:text-sm font-bold text-[#141815] dark:text-[#F1F5F1] transition-colors"
              >
                <span>Tabel Referensi Fase Pertumbuhan Jagung (0–115 HST)</span>
                {showStageRef ? (
                  <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
              </button>
              {showStageRef && (
                <div className="overflow-x-auto border-t border-[#E5E2D9] dark:border-[#27332A]">
                  <table className="w-full min-w-[640px] text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#FAFAF7] dark:bg-[#131914] border-b border-[#E5E2D9] dark:border-[#27332A] font-bold text-[#57534E] dark:text-[#A4B2A6] uppercase">
                        <th className="px-4 py-2.5">Rentang HST</th>
                        <th className="px-4 py-2.5">Fase</th>
                        <th className="px-4 py-2.5">Fokus Fisiologis</th>
                        <th className="px-4 py-2.5">Prioritas Hara &amp; Air</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E2D9] dark:divide-[#27332A]">
                      {CORN_GROWTH_STAGE_STANDARDS.map((row) => (
                        <tr key={row.phase}>
                          <td className="px-4 py-2.5 font-bold text-[#1C5D24] dark:text-[#6EE07E] whitespace-nowrap">
                            {row.hstRange}
                          </td>
                          <td className="px-4 py-2.5 font-semibold text-[#141815] dark:text-[#F1F5F1]">{row.stageName}</td>
                          <td className="px-4 py-2.5 text-[#57534E] dark:text-[#A4B2A6]">{row.physiologicalFocus}</td>
                          <td className="px-4 py-2.5 text-[#141815] dark:text-[#D5DFD6]">{row.nutrientPriority}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            {/* Mode Pakar Controls */}
            <div className="p-4 rounded-xl bg-[#F4F3EE] dark:bg-[#131914] border border-[#E5E2D9] dark:border-[#27332A] space-y-3">
              <div className="text-xs font-bold text-[#141815] dark:text-[#F1F5F1]">
                Benchmark Petak Percontohan Jagung (Balitsereal)
              </div>
              <div className="flex flex-wrap gap-2">
                {PILOT_CORN_BENCHMARKS.map((pb) => (
                  <button
                    key={pb.code}
                    type="button"
                    onClick={() => handleSelectPilot(pb.code)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                      pilotCode === pb.code
                        ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white border-[#1C5D24] dark:border-[#237A30]'
                        : 'bg-white dark:bg-[#161D17] text-[#141815] dark:text-[#F1F5F1] border-[#D6D2C5] dark:border-[#344438] hover:bg-[#FAFAF7] dark:hover:bg-[#1C251E]'
                    }`}
                  >
                    {pb.code} · {pb.variety} ({pb.typology})
                  </button>
                ))}
              </div>
            </div>

            <CornVarietySelector
              idPrefix="ex"
              varietyType={expertVariety}
              varietyCode={expertVarietyCode}
              varietyName={expertVarietyName}
              onChange={(next) => {
                setExpertVariety(next.varietyType);
                setExpertVarietyCode(next.varietyCode);
                setExpertVarietyName(next.varietyName);
              }}
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 [&>div]:min-w-0">
              <div>
                <label htmlFor="ex-slope" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                  Tipologi Lahan
                </label>
                <select
                  id="ex-slope"
                  value={exCustomSlope ? CUSTOM_OPTION_VALUE : expertSlopeKind}
                  onChange={(e) => {
                    if (e.target.value === CUSTOM_OPTION_VALUE) {
                      setExCustomSlope(true);
                    } else {
                      setExCustomSlope(false);
                      setExpertSlopeKind(e.target.value as ExpertSlopeKind);
                    }
                  }}
                  className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-semibold text-[#141815] dark:text-[#F1F5F1]"
                >
                  <option value="datar_irigasi">Datar Irigasi (S1)</option>
                  <option value="kering_tadah_hujan">Kering Tadah Hujan / PMK (S2)</option>
                  <option value="berpasir_lereng">Berpasir / Lereng (S3)</option>
                  <option value="pasang_surut">Pasang Surut / Rawa</option>
                  <option value={CUSTOM_OPTION_VALUE}>Lainnya (Input tipologi manual)...</option>
                </select>
                {exCustomSlope && (
                  <CustomEnumNoteField<ExpertSlopeKind>
                    idPrefix="ex-slope"
                    label="Tipologi Lahan Aktual"
                    placeholder="Contoh: Tanah vulkanik lereng 18%"
                    customText={exCustomSlopeNote}
                    onCustomTextChange={setExCustomSlopeNote}
                    baselineValue={expertSlopeKind}
                    onBaselineChange={setExpertSlopeKind}
                    baselineOptions={[
                      { value: 'datar_irigasi', label: 'Datar Irigasi (S1)' },
                      { value: 'kering_tadah_hujan', label: 'Kering Tadah Hujan / PMK (S2)' },
                      { value: 'berpasir_lereng', label: 'Berpasir / Lereng (S3)' },
                      { value: 'pasang_surut', label: 'Pasang Surut / Rawa' },
                    ]}
                  />
                )}
              </div>
              <div>
                <label htmlFor="ex-p-src" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                  Sumber Fosfat Dasar
                </label>
                <select
                  id="ex-p-src"
                  value={exCustomP ? CUSTOM_OPTION_VALUE : expertPhosphate}
                  onChange={(e) => {
                    if (e.target.value === CUSTOM_OPTION_VALUE) {
                      setExCustomP(true);
                    } else {
                      setExCustomP(false);
                      setExpertPhosphate(e.target.value as 'SP36' | 'TSP');
                    }
                  }}
                  className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-semibold text-[#141815] dark:text-[#F1F5F1]"
                >
                  <option value="SP36">SP-36 (36% P₂O₅)</option>
                  <option value="TSP">TSP (46% P₂O₅)</option>
                  <option value={CUSTOM_OPTION_VALUE}>Lainnya (Input pupuk P manual)...</option>
                </select>
                {exCustomP && (
                  <div className="mt-2 rounded-xl border border-[#1C5D24]/25 bg-[#F4F3EE] dark:bg-[#131914] p-2.5 grid grid-cols-2 gap-2 text-[10px]">
                    <input
                      type="text"
                      placeholder="Nama pupuk fosfat (mis. RP / SP-26)"
                      value={exCustomPName}
                      onChange={(e) => setExCustomPName(e.target.value)}
                      className="col-span-2 min-h-[36px] px-2.5 rounded-md border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-xs font-semibold text-[#141815] dark:text-[#F1F5F1]"
                    />
                    <label className="col-span-2 font-semibold text-[#57534E] dark:text-[#A4B2A6]">
                      Kadar P₂O₅ (%)
                      <input
                        type="text"
                        inputMode="decimal"
                        value={exCustomPPct}
                        onChange={(e) => setExCustomPPct(sanitizeNumericInput(e.target.value, { allowDecimal: true }))}
                        className="mt-0.5 w-full min-h-[34px] px-2 rounded border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-xs font-bold tabular-nums text-[#141815] dark:text-[#F1F5F1]"
                      />
                    </label>
                  </div>
                )}
              </div>
              <div>
                <label htmlFor="ex-area" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                  Luas Petak (ha) &amp; Benih
                </label>
                <div className="flex gap-2">
                  <input
                    id="ex-area"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="1.5"
                    value={expertAreaHa}
                    onChange={(e) =>
                      setExpertAreaHa(sanitizeNumericInput(e.target.value, { allowDecimal: true }))
                    }
                    className="w-24 min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-bold tabular-nums text-[#141815] dark:text-[#F1F5F1]"
                  />
                  <select
                    value={exCustomSeed ? CUSTOM_OPTION_VALUE : expertSeedStatus}
                    onChange={(e) => {
                      if (e.target.value === CUSTOM_OPTION_VALUE) {
                        setExCustomSeed(true);
                      } else {
                        setExCustomSeed(false);
                        setExpertSeedStatus(e.target.value as SeedStatus);
                      }
                    }}
                    aria-label="Status benih"
                    className="flex-1 min-w-0 min-h-[48px] px-2.5 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-xs font-semibold text-[#141815] dark:text-[#F1F5F1]"
                  >
                    <option value="certified">Benih Sertifikat</option>
                    <option value="non_certified">Turunan (75%)</option>
                    <option value={CUSTOM_OPTION_VALUE}>Lainnya...</option>
                  </select>
                </div>
                {exCustomSeed && (
                  <CustomEnumNoteField<SeedStatus>
                    idPrefix="ex-seed"
                    label="Mutu / Asal Benih Aktual"
                    placeholder="Mis. Benih lokal seleksi sendiri"
                    customText={exCustomSeedNote}
                    onCustomTextChange={setExCustomSeedNote}
                    baselineValue={expertSeedStatus}
                    onBaselineChange={setExpertSeedStatus}
                    baselineOptions={[
                      { value: 'certified', label: 'Setara Sertifikat (100%)' },
                      { value: 'non_certified', label: 'Setara Turunan (75%)' },
                    ]}
                  />
                )}
              </div>
            </div>

            {/* BWD + PUTK Calibration Controls */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 p-4 rounded-xl bg-[#F4F3EE] dark:bg-[#131914] border border-[#E5E2D9] dark:border-[#27332A]">
              <div>
                <div className="flex items-center justify-between text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                  <label htmlFor="ex-bwd">Skor BWD Daun Jagung</label>
                  <span className="font-mono text-[#1C5D24] dark:text-[#6EE07E]">{expertBwd.toFixed(1)}</span>
                </div>
                <input
                  id="ex-bwd"
                  type="range"
                  min={2.0}
                  max={5.0}
                  step={0.1}
                  value={expertBwd}
                  onChange={(e) => setExpertBwd(Number(e.target.value))}
                  className="w-full accent-[#1C5D24]"
                />
                <div className="flex justify-between text-[10px] text-[#57534E] dark:text-[#A4B2A6]">
                  <span>2,0 (Kuning)</span>
                  <span>3,5–4,4 (Ideal)</span>
                  <span>5,0 (Pekat)</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                  <label htmlFor="ex-ph">pH Tanah (PUTK)</label>
                  <span className="font-mono text-[#1C5D24] dark:text-[#6EE07E]">{expertPh.toFixed(1)}</span>
                </div>
                <input
                  id="ex-ph"
                  type="range"
                  min={4.0}
                  max={7.5}
                  step={0.1}
                  value={expertPh}
                  onChange={(e) => setExpertPh(Number(e.target.value))}
                  className="w-full accent-[#1C5D24]"
                />
                <div className="flex justify-between text-[10px] text-[#57534E] dark:text-[#A4B2A6]">
                  <span>4,0 Masam</span>
                  <span>5,5–6,5 Ideal</span>
                  <span>7,5 Basa</span>
                </div>
              </div>

              <div>
                <label htmlFor="ex-putk-p" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                  Status Fosfor Tanah (PUTK)
                </label>
                <select
                  id="ex-putk-p"
                  value={exCustomPutkP ? CUSTOM_OPTION_VALUE : expertPutkP}
                  onChange={(e) => {
                    if (e.target.value === CUSTOM_OPTION_VALUE) {
                      setExCustomPutkP(true);
                    } else {
                      setExCustomPutkP(false);
                      setExpertPutkP(e.target.value as PutkStatus);
                    }
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-xs sm:text-sm font-semibold text-[#141815] dark:text-[#F1F5F1]"
                >
                  <option value="rendah">Rendah (+20% P)</option>
                  <option value="sedang">Sedang (Standar)</option>
                  <option value="tinggi">Tinggi (Hemat -35% P)</option>
                  <option value={CUSTOM_OPTION_VALUE}>Lainnya (Input hasil lab P)...</option>
                </select>
                {exCustomPutkP && (
                  <CustomEnumNoteField<PutkStatus>
                    idPrefix="ex-putk-p"
                    label="Nilai Lab / Catatan P Tanah"
                    placeholder="Contoh: 18 ppm P-Olsen"
                    customText={exCustomPutkPNote}
                    onCustomTextChange={setExCustomPutkPNote}
                    baselineValue={expertPutkP}
                    onBaselineChange={setExpertPutkP}
                    baselineOptions={[
                      { value: 'rendah', label: 'Rendah (+20% P)' },
                      { value: 'sedang', label: 'Sedang (Standar)' },
                      { value: 'tinggi', label: 'Tinggi (Hemat -35% P)' },
                    ]}
                  />
                )}
              </div>

              <div>
                <label htmlFor="ex-putk-k" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                  Status Kalium Tanah (PUTK)
                </label>
                <select
                  id="ex-putk-k"
                  value={exCustomPutkK ? CUSTOM_OPTION_VALUE : expertPutkK}
                  onChange={(e) => {
                    if (e.target.value === CUSTOM_OPTION_VALUE) {
                      setExCustomPutkK(true);
                    } else {
                      setExCustomPutkK(false);
                      setExpertPutkK(e.target.value as PutkStatus);
                    }
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-xs sm:text-sm font-semibold text-[#141815] dark:text-[#F1F5F1]"
                >
                  <option value="rendah">Rendah (+25% K)</option>
                  <option value="sedang">Sedang (Standar)</option>
                  <option value="tinggi">Tinggi (Hemat -40% K)</option>
                  <option value={CUSTOM_OPTION_VALUE}>Lainnya (Input hasil lab K)...</option>
                </select>
                {exCustomPutkK && (
                  <CustomEnumNoteField<PutkStatus>
                    idPrefix="ex-putk-k"
                    label="Nilai Lab / Catatan K Tanah"
                    placeholder="Contoh: 0,4 me/100g K-dd"
                    customText={exCustomPutkKNote}
                    onCustomTextChange={setExCustomPutkKNote}
                    baselineValue={expertPutkK}
                    onBaselineChange={setExpertPutkK}
                    baselineOptions={[
                      { value: 'rendah', label: 'Rendah (+25% K)' },
                      { value: 'sedang', label: 'Sedang (Standar)' },
                      { value: 'tinggi', label: 'Tinggi (Hemat -40% K)' },
                    ]}
                  />
                )}
              </div>
            </div>

            {/* Weather & Manure Guard Toggles */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-white dark:bg-[#131914] border border-[#E5E2D9] dark:border-[#27332A] space-y-2">
                <div className="text-xs font-bold text-[#141815] dark:text-[#F1F5F1]">
                  Simulasi Gerbang Cuaca &amp; Pencucian Hara
                </div>
                <div className="flex flex-wrap gap-3 text-xs font-semibold">
                  <label className="flex items-center gap-2 cursor-pointer text-[#141815] dark:text-[#F1F5F1]">
                    <input
                      type="checkbox"
                      checked={weatherGuard}
                      onChange={(e) => setWeatherGuard(e.target.checked)}
                      className="w-4 h-4 accent-[#1C5D24]"
                    />
                    <span>Aktifkan Weather Gatekeeper</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-[#9B2226] dark:text-[#FCA5A5]">
                    <input
                      type="checkbox"
                      checked={heavyRain}
                      onChange={(e) => {
                        setHeavyRain(e.target.checked);
                        if (e.target.checked) setDrought(false);
                      }}
                      className="w-4 h-4 accent-[#9B2226]"
                    />
                    <span>Hujan Lebat &gt;120 mm</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-[#B45309] dark:text-[#FBBF24]">
                    <input
                      type="checkbox"
                      checked={drought}
                      onChange={(e) => {
                        setDrought(e.target.checked);
                        if (e.target.checked) setHeavyRain(false);
                      }}
                      className="w-4 h-4 accent-[#B45309]"
                    />
                    <span>Kekeringan &gt;10 hari</span>
                  </label>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-white dark:bg-[#131914] border border-[#E5E2D9] dark:border-[#27332A] space-y-2">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-[#141815] dark:text-[#F1F5F1]">
                  <input
                    type="checkbox"
                    checked={expertManure}
                    onChange={(e) => setExpertManure(e.target.checked)}
                    className="w-4 h-4 accent-[#1C5D24]"
                  />
                  <span>Kredit Mulsa Jerami / Pupuk Kandang (ton/ha)</span>
                </label>
                {expertManure && (
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    aria-label="Dosis mulsa atau pupuk kandang (ton/ha)"
                    placeholder="2.5"
                    value={expertManureTon}
                    onChange={(e) =>
                      setExpertManureTon(
                        sanitizeNumericInput(e.target.value, { allowDecimal: true })
                      )
                    }
                    className="w-28 min-h-[40px] px-3 rounded-lg border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-bold tabular-nums text-[#141815] dark:text-[#F1F5F1]"
                  />
                )}
              </div>
            </div>

            {/* Evidence Checklist */}
            <div className="p-4 rounded-xl bg-[#F4F3EE] dark:bg-[#131914] border border-[#E5E2D9] dark:border-[#27332A] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-bold text-[#141815] dark:text-[#F1F5F1]">
                  Checklist Kelengkapan Bukti Lapangan
                </span>
                <span
                  className={`text-xs font-extrabold px-2.5 py-1 rounded-lg ${
                    expertPlan.evidenceTier === 'TERVALIDASI_PRESISI'
                      ? 'bg-[#EEF4EA] dark:bg-[#142618] text-[#1C5D24] dark:text-[#6EE07E]'
                      : expertPlan.evidenceTier === 'PERLU_VALIDASI'
                        ? 'bg-[#FEF3C7] dark:bg-[#2B200B] text-[#78350F] dark:text-[#FCD34D]'
                        : 'bg-[#FDECEC] dark:bg-[#2E1517] text-[#9B2226] dark:text-[#FCA5A5]'
                  }`}
                >
                  {expertPlan.confidenceLabel}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {EXPERT_EVIDENCE_ITEMS.map((ev) => {
                  const checked = evidenceChecklist.includes(ev.id);
                  return (
                    <label
                      key={ev.id}
                      className={`flex items-center gap-2.5 p-2.5 rounded-lg border cursor-pointer text-xs transition-colors ${
                        checked
                          ? 'bg-[#EEF4EA] dark:bg-[#142618] border-[#1C5D24]/40 dark:border-[#2C5B35] font-semibold text-[#1C5D24] dark:text-[#6EE07E]'
                          : 'bg-white dark:bg-[#161D17] border-[#E5E2D9] dark:border-[#27332A] text-[#57534E] dark:text-[#A4B2A6]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleEvidenceItem(ev.id)}
                        className="w-4 h-4 accent-[#1C5D24]"
                      />
                      <span className="flex-1">{ev.label}</span>
                      <span className="font-mono text-[11px] font-bold">+{ev.weight}%</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Weather Gatekeeper Output Banner */}
            <div
              className={`p-4 rounded-xl border flex items-start gap-3 ${
                expertPlan.weatherAction === 'LANJUT_APLIKASI'
                  ? 'bg-[#EEF4EA] dark:bg-[#142618] border-[#1C5D24]/40 dark:border-[#2C5B35] text-[#1C5D24] dark:text-[#6EE07E]'
                  : expertPlan.weatherAction === 'TUNDA_HUJAN_LEBAT'
                    ? 'bg-[#FDECEC] dark:bg-[#2E1517] border-[#9B2226] dark:border-[#7F292E] text-[#9B2226] dark:text-[#FCA5A5]'
                    : 'bg-[#FEF3C7] dark:bg-[#2B200B] border-[#B45309] dark:border-[#785315] text-[#78350F] dark:text-[#FCD34D]'
              }`}
            >
              {expertPlan.weatherAction === 'LANJUT_APLIKASI' ? (
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <Lock className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div className="text-xs sm:text-sm">
                <div className="font-extrabold">
                  Keputusan Gerbang Cuaca: {expertPlan.weatherAction.replaceAll('_', ' ')}
                </div>
                <p className="mt-0.5">{expertPlan.weatherAdvice}</p>
              </div>
            </div>

            {/* Precision Output Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-white dark:bg-[#131914] border border-[#E5E2D9] dark:border-[#27332A] space-y-2.5 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase text-[#57534E] dark:text-[#A4B2A6]">
                    Kebutuhan Hara Murni (kg/ha) &amp; Target Hasil
                  </span>
                  <span className="text-xs font-extrabold text-[#1C5D24] dark:text-[#6EE07E]">
                    Kelas {expertPlan.landClass} · Target {expertPlan.targetYieldTonHa.toFixed(1)} t/ha
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs tabular-nums text-[#141815] dark:text-[#F1F5F1]">
                  <div className="p-2 rounded-lg bg-[#F4F3EE] dark:bg-[#1C251E]">
                    N: <strong>{expertPlan.pureNutrientsKgHa.N} kg</strong>
                  </div>
                  <div className="p-2 rounded-lg bg-[#F4F3EE] dark:bg-[#1C251E]">
                    P₂O₅: <strong>{expertPlan.pureNutrientsKgHa.P2O5} kg</strong>
                  </div>
                  <div className="p-2 rounded-lg bg-[#F4F3EE] dark:bg-[#1C251E]">
                    K₂O: <strong>{expertPlan.pureNutrientsKgHa.K2O} kg</strong>
                  </div>
                  <div className="p-2 rounded-lg bg-[#F4F3EE] dark:bg-[#1C251E]">
                    MgO: <strong>{expertPlan.pureNutrientsKgHa.MgO} kg</strong>
                  </div>
                  <div className="p-2 rounded-lg bg-[#F4F3EE] dark:bg-[#1C251E]">
                    Sulfur: <strong>{expertPlan.pureNutrientsKgHa.S} kg</strong>
                  </div>
                  <div className="p-2 rounded-lg bg-[#F4F3EE] dark:bg-[#1C251E]">
                    Zn: <strong>{expertPlan.pureNutrientsKgHa.Zn} kg</strong>
                  </div>
                </div>
                <div className="text-xs text-[#57534E] dark:text-[#A4B2A6] pt-1">
                  <strong className="text-[#141815] dark:text-[#F1F5F1]">Jadwal Split ({expertPlan.splits}×):</strong>{' '}
                  {expertPlan.splitDescription}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#F4F3EE] dark:bg-[#131914] border border-[#E5E2D9] dark:border-[#27332A] space-y-2.5">
                <div className="text-xs font-bold uppercase text-[#57534E] dark:text-[#A4B2A6]">
                  Total Pupuk Petak ({expertAreaHa} ha) vs Dosis/ha
                </div>
                <div className="space-y-2 text-xs sm:text-sm tabular-nums text-[#141815] dark:text-[#F1F5F1]">
                  {(
                    [
                      {
                        label: 'Urea (46% N)',
                        type: 'UREA' as const,
                        blockKg: expertPlan.totalKgBlock.urea,
                        haKg: expertPlan.singleKgHa.urea,
                      },
                      {
                        label: expertPlan.singleKgHa.phosphateLabel,
                        type: expertPhosphate as FertilizerType,
                        blockKg: expertPlan.totalKgBlock.phosphate,
                        haKg: expertPlan.singleKgHa.phosphate,
                      },
                      {
                        label: 'KCl (60% K₂O)',
                        type: 'KCL' as const,
                        blockKg: expertPlan.totalKgBlock.kcl,
                        haKg: expertPlan.singleKgHa.kcl,
                      },
                      {
                        label: 'Dolomit (18% MgO)',
                        type: 'DOLOMIT' as const,
                        blockKg: expertPlan.totalKgBlock.dolomit,
                        haKg: expertPlan.singleKgHa.dolomit,
                      },
                      {
                        label: 'Zinc Sulfat (ZnSO₄)',
                        type: 'ZNSO4' as const,
                        blockKg: expertPlan.totalKgBlock.znso4,
                        haKg: expertPlan.singleKgHa.znso4,
                      },
                    ]
                  ).map((row) => (
                    <div key={row.label} className="flex flex-wrap items-center justify-between gap-2">
                      <span>{row.label}</span>
                      <div className="flex items-center gap-2">
                        <strong>
                          {row.blockKg} kg petak ({row.haKg} kg/ha)
                        </strong>
                        {onQuickLogFertilizer && row.blockKg > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              onQuickLogFertilizer({
                                fertilizerType: row.type,
                                totalKg: row.blockKg,
                                sourceNote: `Dari Mode Pakar (${row.label})`,
                              })
                            }
                            className="min-h-[36px] px-3 py-1 rounded-lg bg-[#EEF4EA] dark:bg-[#142618] border border-[#1C5D24]/30 dark:border-[#2C5B35] hover:bg-[#1C5D24] dark:hover:bg-[#237A30] hover:text-white text-[11px] font-bold text-[#1C5D24] dark:text-[#6EE07E] transition-colors shrink-0"
                          >
                            Catat
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {expertPlan.calibrationNotes.length > 0 && (
              <div className="p-4 rounded-xl bg-[#EEF4EA]/80 dark:bg-[#142618] border border-[#1C5D24]/25 dark:border-[#2C5B35] space-y-1.5 text-xs text-[#141815] dark:text-[#D5DFD6]">
                <div className="font-extrabold text-[#1C5D24] dark:text-[#6EE07E]">
                  Catatan Kalibrasi Presisi (BWD, PUTK &amp; Varietas):
                </div>
                <ul className="list-disc list-inside space-y-0.5">
                  {expertPlan.calibrationNotes.map((n, i) => (
                    <li key={i}>{n}</li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}

        {/* Collapsible Guardrails Footer — Compact style matching Growth Stage Reference Table */}
        <div className="border border-[#E5E2D9] dark:border-[#27332A] rounded-xl overflow-hidden">
          <button
            type="button"
            onClick={() => setShowGuardrails((v) => !v)}
            aria-expanded={showGuardrails}
            className="w-full px-4 py-3 bg-[#FEF3C7]/55 dark:bg-[#2B200B] hover:bg-[#FEF3C7] dark:hover:bg-[#35270D] flex items-center justify-between gap-2 text-xs sm:text-sm font-bold text-[#78350F] dark:text-[#FCD34D] transition-colors text-left"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <ShieldAlert
                className="w-4 h-4 shrink-0 text-[#B45309] dark:text-[#FBBF24]"
                aria-hidden="true"
              />
              <span>Aturan Keselamatan Agronomi Jagung</span>
            </span>
            {showGuardrails ? (
              <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
          </button>

          {showGuardrails && (
            <div className="p-3.5 sm:p-4 border-t border-[#E5E2D9] dark:border-[#27332A] bg-[#FEF3C7]/25 dark:bg-[#1B1508]/60">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {[
                  {
                    num: '1',
                    title: 'Bagi Dosis Urea (2×–3×)',
                    body: CORN_GUARDRAILS.splitNitrogenRule,
                  },
                  {
                    num: '2',
                    title: 'Jeda Kapur Dolomit',
                    body: CORN_GUARDRAILS.dolomitGapRule,
                  },
                  {
                    num: '3',
                    title: 'Kalibrasi Susulan II (BWD)',
                    body: CORN_GUARDRAILS.bwdSusulanRule,
                  },
                ].map((rule) => (
                  <div
                    key={rule.num}
                    className="rounded-xl bg-white/90 dark:bg-[#161D17] border border-[#B45309]/25 dark:border-[#785315]/60 p-3 space-y-1 min-w-0"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#92400E] dark:text-[#FCD34D]">
                      <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-[#FEF3C7] dark:bg-[#3A2B0E] border border-[#B45309]/30 dark:border-[#785315] font-mono text-[11px] shrink-0">
                        {rule.num}
                      </span>
                      <span className="leading-snug">{rule.title}</span>
                    </div>
                    <p className="text-xs text-[#78350F] dark:text-[#FDE68A]/90 leading-relaxed">
                      {rule.body}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
