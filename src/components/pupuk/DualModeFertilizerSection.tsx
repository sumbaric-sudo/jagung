import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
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
  const [simpleSoil, setSimpleSoil] = useState<SimpleSoilKind>(initial.simpleSoil);
  const [simpleSpacing, setSimpleSpacing] = useState<PlantingSpacingId>(block.planting_spacing);
  const [simpleAreaHa, setSimpleAreaHa] = useState<string>(String(block.area_ha));
  const [simpleScheme, setSimpleScheme] = useState<FertilizerScheme>('tunggal');
  const [simpleCompoundFormula, setSimpleCompoundFormula] =
    useState<CompoundFormulaOption>('NPK_PHONSKA_15_10_12');
  const [simpleHasManure, setSimpleHasManure] = useState(false);
  const [simpleManureTon, setSimpleManureTon] = useState('2');
  const [showStageRef, setShowStageRef] = useState(false);

  // Mode Pakar State
  const [pilotCode, setPilotCode] = useState('');
  const [expertVariety, setExpertVariety] = useState<SeedVarietyType>(block.variety_type);
  const [expertVarietyCode, setExpertVarietyCode] = useState<string>(initial.varietyCode);
  const [expertSlopeKind, setExpertSlopeKind] = useState<ExpertSlopeKind>(initial.slopeKind);
  const [expertSpacing, setExpertSpacing] = useState<PlantingSpacingId>(block.planting_spacing);
  const [expertAreaHa, setExpertAreaHa] = useState<string>(String(block.area_ha));
  const [expertSeedStatus, setExpertSeedStatus] = useState<SeedStatus>(block.seed_status);
  const [expertPhosphate, setExpertPhosphate] = useState<'SP36' | 'TSP'>('SP36');
  const [expertBwd, setExpertBwd] = useState<number>(initial.bwdScore);
  const [expertPh, setExpertPh] = useState<number>(initial.soilPh);
  const [expertPutkP, setExpertPutkP] = useState<PutkStatus>('sedang');
  const [expertPutkK, setExpertPutkK] = useState<PutkStatus>('sedang');
  const [expertManure, setExpertManure] = useState(false);
  const [expertManureTon, setExpertManureTon] = useState('2.5');
  const [weatherGuard, setWeatherGuard] = useState(true);
  const [heavyRain, setHeavyRain] = useState(false);
  const [drought, setDrought] = useState(false);
  const [evidenceChecklist, setEvidenceChecklist] = useState<string[]>(initial.evidenceIds);

  useEffect(() => {
    const d = deriveDefaultsFromBlock(block);
    setSimpleVariety(block.variety_type);
    setSimpleVarietyCode(d.varietyCode);
    setSimpleSoil(d.simpleSoil);
    setSimpleSpacing(block.planting_spacing);
    setSimpleAreaHa(String(block.area_ha));

    setPilotCode('');
    setExpertVariety(block.variety_type);
    setExpertVarietyCode(d.varietyCode);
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
        areaHa: Math.max(0.1, Number(simpleAreaHa) || 1),
        scheme: simpleScheme,
        compoundFormula: simpleCompoundFormula,
        hasManure: simpleHasManure,
        manureTonHa: Number(simpleManureTon) || 0,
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
        areaHa: Math.max(0.1, Number(expertAreaHa) || 1),
        spacingId: expertSpacing,
        seedStatus: expertSeedStatus,
        phosphateSource: expertPhosphate,
        bwdScore: expertBwd,
        soilPh: expertPh,
        putkPStatus: expertPutkP,
        putkKStatus: expertPutkK,
        hasStrawMulchOrManure: expertManure,
        manureTonHa: Number(expertManureTon) || 0,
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
      className="bg-white rounded-2xl border border-[#E5E2D9] overflow-hidden"
    >
      {/* Header & Mode Switch */}
      <div className="p-4 sm:p-5 border-b border-[#E5E2D9] flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4 bg-[#F4F3EE]">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-[#2C4A1E]">
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Rekomendasi Pemupukan Jagung Dual-Mode (Balitsereal)</span>
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold text-[#141815] mt-1">
            {advisoryMode === 'sederhana'
              ? 'Mode Sederhana — Panduan Split Pupuk Petani & Kredit Kompos'
              : 'Mode Pakar — Kalibrasi BWD, PUTK, & Gerbang Cuaca Presisi'}
          </h2>
        </div>

        <div
          role="group"
          aria-label="Mode Rekomendasi Pupuk Jagung"
          className="inline-flex flex-wrap sm:flex-nowrap max-w-full bg-white border border-[#D6D2C5] rounded-xl p-1 gap-1 shrink-0 self-start"
        >
          <button
            type="button"
            onClick={() => {
              setAutoSyncFarmerMode(false);
              setAdvisoryMode('sederhana');
            }}
            aria-pressed={advisoryMode === 'sederhana'}
            className={`min-h-[42px] px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-bold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
              advisoryMode === 'sederhana'
                ? 'bg-[#2C4A1E] text-white'
                : 'text-[#57534E] hover:bg-[#F4F3EE]'
            }`}
          >
            Mode Sederhana
          </button>
          <button
            type="button"
            onClick={() => {
              setAutoSyncFarmerMode(false);
              setAdvisoryMode('pakar');
            }}
            aria-pressed={advisoryMode === 'pakar'}
            className={`min-h-[42px] px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-bold rounded-lg whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors ${
              advisoryMode === 'pakar'
                ? 'bg-[#2C4A1E] text-white'
                : 'text-[#57534E] hover:bg-[#F4F3EE]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Mode Pakar (BWD + PUTK)</span>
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
              onChange={(next) => {
                setSimpleVariety(next.varietyType);
                setSimpleVarietyCode(next.varietyCode);
              }}
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 [&>div]:min-w-0">
              <div>
                <label htmlFor="dm-soil" className="block text-xs font-bold text-[#141815] mb-1">
                  Tipe Lahan Jagung
                </label>
                <select
                  id="dm-soil"
                  value={simpleSoil}
                  onChange={(e) => setSimpleSoil(e.target.value as SimpleSoilKind)}
                  className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] bg-white text-sm font-semibold text-[#141815]"
                >
                  <option value="mineral_subur">Mineral Subur / Irigasi (S1)</option>
                  <option value="kering_masam">Lahan Kering Masam / PMK (S2)</option>
                  <option value="berpasir_lereng">Berpasir / Lereng (S3)</option>
                  <option value="pasang_surut">Pasang Surut / Rawa</option>
                </select>
              </div>

              <div>
                <label htmlFor="dm-spacing" className="block text-xs font-bold text-[#141815] mb-1">
                  Jarak Tanam
                </label>
                <select
                  id="dm-spacing"
                  value={simpleSpacing}
                  onChange={(e) => setSimpleSpacing(e.target.value as PlantingSpacingId)}
                  className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] bg-white text-sm font-semibold text-[#141815]"
                >
                  {Object.values(PLANTING_SPACING_PRESETS).map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="dm-area" className="block text-xs font-bold text-[#141815] mb-1">
                  Luas Petak (ha)
                </label>
                <input
                  id="dm-area"
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={simpleAreaHa}
                  onChange={(e) => setSimpleAreaHa(e.target.value)}
                  className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] text-sm font-bold tabular-nums text-[#141815]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[#F4F3EE] border border-[#E5E2D9] space-y-2.5">
                <div className="text-xs font-bold text-[#141815]">Skema Pupuk di Kios</div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSimpleScheme('tunggal')}
                    className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-bold border ${
                      simpleScheme === 'tunggal'
                        ? 'bg-[#2C4A1E] text-white border-[#2C4A1E]'
                        : 'bg-white text-[#141815] border-[#D6D2C5]'
                    }`}
                  >
                    Pupuk Tunggal (Urea + SP-36 + KCl)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimpleScheme('majemuk')}
                    className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-bold border ${
                      simpleScheme === 'majemuk'
                        ? 'bg-[#2C4A1E] text-white border-[#2C4A1E]'
                        : 'bg-white text-[#141815] border-[#D6D2C5]'
                    }`}
                  >
                    Berbasis Majemuk NPK + Top-Up
                  </button>
                </div>

                {simpleScheme === 'majemuk' && (
                  <div className="space-y-2">
                    <select
                      value={simpleCompoundFormula}
                      onChange={(e) => setSimpleCompoundFormula(e.target.value as CompoundFormulaOption)}
                      aria-label="Pilih formula NPK majemuk"
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[#D6D2C5] bg-white text-xs sm:text-sm font-semibold text-[#141815]"
                    >
                      {Object.values(COMPOUND_FORMULA_SPECS).map((cf) => (
                        <option key={cf.id} value={cf.id}>
                          {cf.label}
                        </option>
                      ))}
                    </select>

                    <div
                      className={`p-3 rounded-lg border text-xs space-y-1 ${
                        selectedCompoundSpec.subsidyStatus === 'SUBSIDI'
                          ? 'bg-[#EEF4EA] border-[#2C4A1E]/30 text-[#2C4A1E]'
                          : 'bg-[#FEF3C7]/80 border-[#B45309]/40 text-[#78350F]'
                      }`}
                    >
                      <div className="font-extrabold flex flex-wrap items-center justify-between gap-2">
                        <span>{selectedCompoundSpec.subsidyBadge}</span>
                        <span className="font-mono text-[11px] tabular-nums">
                          {selectedCompoundSpec.granuleColor} · {selectedCompoundSpec.sackWeightKg} kg/sak
                        </span>
                      </div>
                      <p className="leading-relaxed text-[#141815]">
                        {selectedCompoundSpec.subsidyNote}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 rounded-xl bg-[#F4F3EE] border border-[#E5E2D9] space-y-2.5">
                <label className="flex items-center gap-2.5 cursor-pointer text-xs sm:text-sm font-bold text-[#141815]">
                  <input
                    type="checkbox"
                    checked={simpleHasManure}
                    onChange={(e) => setSimpleHasManure(e.target.checked)}
                    className="w-4 h-4 accent-[#2C4A1E]"
                  />
                  <span>Memakai Pupuk Kandang / Kompos Matang Saat Olah Tanah</span>
                </label>
                {simpleHasManure && (
                  <div className="flex items-center gap-3">
                    <label htmlFor="dm-manure" className="text-xs font-semibold text-[#57534E]">
                      Dosis kompos (ton/ha):
                    </label>
                    <input
                      id="dm-manure"
                      type="number"
                      min="0.5"
                      max="8"
                      step="0.5"
                      value={simpleManureTon}
                      onChange={(e) => setSimpleManureTon(e.target.value)}
                      className="w-24 min-h-[40px] px-2.5 rounded-lg border border-[#D6D2C5] bg-white text-sm font-bold tabular-nums text-[#141815]"
                    />
                  </div>
                )}
                <p className="text-xs text-[#57534E]">
                  Kompos matang menghemat kebutuhan Urea, SP-36, dan KCl sekaligus memperbaiki kapasitas tukar kation tanah.
                </p>
              </div>
            </div>

            {/* Summary KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 [&>div]:min-w-0">
              <div className="p-4 rounded-xl bg-[#EEF4EA] border border-[#2C4A1E]/25">
                <div className="text-xs font-bold text-[#2C4A1E]">Target Pipilan Kering 14% KA</div>
                <div className="text-xl sm:text-2xl font-extrabold text-[#2C4A1E] tabular-nums mt-1 break-words">
                  {simplePlan.targetYieldTonHa.toFixed(1)} ton/ha
                </div>
              </div>
              <div className="p-4 rounded-xl bg-[#F4F3EE] border border-[#E5E2D9]">
                <div className="text-xs font-bold text-[#57534E]">Estimasi Populasi Petak</div>
                <div className="text-xl sm:text-2xl font-extrabold text-[#141815] tabular-nums mt-1 break-words">
                  {simplePlan.populationTotal.toLocaleString('id-ID')} tanaman
                </div>
              </div>
              <div className="p-4 rounded-xl bg-[#FEF3C7]/70 border border-[#B45309]/35">
                <div className="text-xs font-bold text-[#78350F]">Jadwal Pemupukan Musim Ini</div>
                <div className="text-sm font-extrabold text-[#78350F] mt-1 break-words">
                  {simplePlan.splitBadge}
                </div>
              </div>
            </div>

            {/* Split Schedule Table */}
            <div className="overflow-x-auto border border-[#E5E2D9] rounded-xl">
              <table className="w-full min-w-[680px] text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-[#F4F3EE] border-b border-[#E5E2D9] text-xs font-bold text-[#57534E] uppercase">
                    <th className="px-4 py-3">Tahap Aplikasi</th>
                    {simpleScheme === 'majemuk' && <th className="px-3 py-3 text-right">NPK</th>}
                    <th className="px-3 py-3 text-right">Urea</th>
                    <th className="px-3 py-3 text-right">SP-36</th>
                    <th className="px-3 py-3 text-right">KCl</th>
                    <th className="px-3 py-3 text-right">Dolomit</th>
                    <th className="px-3 py-3 text-right">ZnSO₄</th>
                    <th className="px-4 py-3">Panduan Lapang</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E2D9]">
                  {simplePlan.stages.map((st) => {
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
                      <tr key={st.stageTitle} className="hover:bg-[#FAFAF7] align-top">
                        <td className="px-4 py-3 font-bold text-[#141815]">
                          {st.stageTitle}
                          <div className="text-[11px] font-semibold text-[#2C4A1E]">{st.hstWindow}</div>
                        </td>
                        {simpleScheme === 'majemuk' && (
                          <td className="px-3 py-3 text-right font-bold tabular-nums text-[#2C4A1E]">
                            {st.npkKgBlock} kg
                          </td>
                        )}
                        <td className="px-3 py-3 text-right font-bold tabular-nums">{st.ureaKgBlock} kg</td>
                        <td className="px-3 py-3 text-right tabular-nums">{st.sp36KgBlock} kg</td>
                        <td className="px-3 py-3 text-right tabular-nums">{st.kclKgBlock} kg</td>
                        <td className="px-3 py-3 text-right tabular-nums">{st.dolomitKgBlock} kg</td>
                        <td className="px-3 py-3 text-right tabular-nums">{st.znso4KgBlock} kg</td>
                        <td className="px-4 py-3 text-xs text-[#57534E] space-y-2">
                          <div>{st.notes}</div>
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
                                  className="px-2.5 py-1 rounded-lg bg-[#EEF4EA] border border-[#2C4A1E]/30 hover:bg-[#2C4A1E] hover:text-white text-[11px] font-bold text-[#2C4A1E] transition-colors tabular-nums"
                                >
                                  Catat {qi.label} ({qi.kg} kg)
                                </button>
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Sack Summary */}
            <div className="flex flex-wrap gap-2">
              {simplePlan.sackSummary.map((s) => (
                <div
                  key={s.label}
                  className="px-3 py-2 rounded-xl bg-[#F4F3EE] border border-[#E5E2D9] text-xs tabular-nums"
                >
                  <span className="font-bold text-[#141815]">{s.label}:</span>{' '}
                  <strong className="text-[#2C4A1E]">
                    {s.kg} kg ({s.sacks} sak @{s.sackKg} kg)
                  </strong>
                </div>
              ))}
            </div>

            {simplePlan.notes.length > 0 && (
              <ul className="space-y-1 text-xs text-[#57534E] list-disc list-inside">
                {simplePlan.notes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            )}

            {/* Collapsible Corn Growth Stages Table */}
            <div className="border border-[#E5E2D9] rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setShowStageRef((v) => !v)}
                className="w-full px-4 py-3 bg-[#F4F3EE] hover:bg-[#EAE7DE] flex items-center justify-between text-xs sm:text-sm font-bold text-[#141815]"
              >
                <span>Tabel Referensi Fase Pertumbuhan Jagung (0–115 HST)</span>
                {showStageRef ? (
                  <ChevronUp className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
              {showStageRef && (
                <div className="overflow-x-auto border-t border-[#E5E2D9]">
                  <table className="w-full min-w-[640px] text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#FAFAF7] border-b border-[#E5E2D9] font-bold text-[#57534E] uppercase">
                        <th className="px-4 py-2.5">Rentang HST</th>
                        <th className="px-4 py-2.5">Fase</th>
                        <th className="px-4 py-2.5">Fokus Fisiologis</th>
                        <th className="px-4 py-2.5">Prioritas Hara &amp; Air</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E2D9]">
                      {CORN_GROWTH_STAGE_STANDARDS.map((row) => (
                        <tr key={row.phase}>
                          <td className="px-4 py-2.5 font-bold text-[#2C4A1E] whitespace-nowrap">
                            {row.hstRange}
                          </td>
                          <td className="px-4 py-2.5 font-semibold text-[#141815]">{row.stageName}</td>
                          <td className="px-4 py-2.5 text-[#57534E]">{row.physiologicalFocus}</td>
                          <td className="px-4 py-2.5 text-[#141815]">{row.nutrientPriority}</td>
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
            <div className="p-4 rounded-xl bg-[#F4F3EE] border border-[#E5E2D9] space-y-3">
              <div className="text-xs font-bold text-[#141815]">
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
                        ? 'bg-[#2C4A1E] text-white border-[#2C4A1E]'
                        : 'bg-white text-[#141815] border-[#D6D2C5] hover:bg-[#FAFAF7]'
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
              onChange={(next) => {
                setExpertVariety(next.varietyType);
                setExpertVarietyCode(next.varietyCode);
              }}
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 [&>div]:min-w-0">
              <div>
                <label htmlFor="ex-slope" className="block text-xs font-bold text-[#141815] mb-1">
                  Tipologi Lahan
                </label>
                <select
                  id="ex-slope"
                  value={expertSlopeKind}
                  onChange={(e) => setExpertSlopeKind(e.target.value as ExpertSlopeKind)}
                  className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] bg-white text-sm font-semibold text-[#141815]"
                >
                  <option value="datar_irigasi">Datar Irigasi (S1)</option>
                  <option value="kering_tadah_hujan">Kering Tadah Hujan / PMK (S2)</option>
                  <option value="berpasir_lereng">Berpasir / Lereng (S3)</option>
                  <option value="pasang_surut">Pasang Surut / Rawa</option>
                </select>
              </div>
              <div>
                <label htmlFor="ex-p-src" className="block text-xs font-bold text-[#141815] mb-1">
                  Sumber Fosfat Dasar
                </label>
                <select
                  id="ex-p-src"
                  value={expertPhosphate}
                  onChange={(e) => setExpertPhosphate(e.target.value as 'SP36' | 'TSP')}
                  className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] bg-white text-sm font-semibold text-[#141815]"
                >
                  <option value="SP36">SP-36 (36% P₂O₅)</option>
                  <option value="TSP">TSP (46% P₂O₅)</option>
                </select>
              </div>
              <div>
                <label htmlFor="ex-area" className="block text-xs font-bold text-[#141815] mb-1">
                  Luas Petak (ha) &amp; Benih
                </label>
                <div className="flex gap-2">
                  <input
                    id="ex-area"
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={expertAreaHa}
                    onChange={(e) => setExpertAreaHa(e.target.value)}
                    className="w-24 min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] text-sm font-bold tabular-nums text-[#141815]"
                  />
                  <select
                    value={expertSeedStatus}
                    onChange={(e) => setExpertSeedStatus(e.target.value as SeedStatus)}
                    aria-label="Status benih"
                    className="flex-1 min-h-[48px] px-2.5 rounded-xl border border-[#D6D2C5] bg-white text-xs font-semibold text-[#141815]"
                  >
                    <option value="certified">Benih Sertifikat</option>
                    <option value="non_certified">Turunan (75%)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* BWD + PUTK Calibration Controls */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 p-4 rounded-xl bg-[#F4F3EE] border border-[#E5E2D9]">
              <div>
                <div className="flex items-center justify-between text-xs font-bold text-[#141815] mb-1">
                  <label htmlFor="ex-bwd">Skor BWD Daun Jagung</label>
                  <span className="font-mono text-[#2C4A1E]">{expertBwd.toFixed(1)}</span>
                </div>
                <input
                  id="ex-bwd"
                  type="range"
                  min={2.0}
                  max={5.0}
                  step={0.1}
                  value={expertBwd}
                  onChange={(e) => setExpertBwd(Number(e.target.value))}
                  className="w-full accent-[#2C4A1E]"
                />
                <div className="flex justify-between text-[10px] text-[#57534E]">
                  <span>2,0 (Kuning)</span>
                  <span>3,5–4,4 (Ideal)</span>
                  <span>5,0 (Pekat)</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-bold text-[#141815] mb-1">
                  <label htmlFor="ex-ph">pH Tanah (PUTK)</label>
                  <span className="font-mono text-[#2C4A1E]">{expertPh.toFixed(1)}</span>
                </div>
                <input
                  id="ex-ph"
                  type="range"
                  min={4.0}
                  max={7.5}
                  step={0.1}
                  value={expertPh}
                  onChange={(e) => setExpertPh(Number(e.target.value))}
                  className="w-full accent-[#2C4A1E]"
                />
                <div className="flex justify-between text-[10px] text-[#57534E]">
                  <span>4,0 Masam</span>
                  <span>5,5–6,5 Ideal</span>
                  <span>7,5 Basa</span>
                </div>
              </div>

              <div>
                <label htmlFor="ex-putk-p" className="block text-xs font-bold text-[#141815] mb-1">
                  Status Fosfor Tanah (PUTK)
                </label>
                <select
                  id="ex-putk-p"
                  value={expertPutkP}
                  onChange={(e) => setExpertPutkP(e.target.value as PutkStatus)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D6D2C5] bg-white text-xs sm:text-sm font-semibold text-[#141815]"
                >
                  <option value="rendah">Rendah (+20% P)</option>
                  <option value="sedang">Sedang (Standar)</option>
                  <option value="tinggi">Tinggi (Hemat -35% P)</option>
                </select>
              </div>

              <div>
                <label htmlFor="ex-putk-k" className="block text-xs font-bold text-[#141815] mb-1">
                  Status Kalium Tanah (PUTK)
                </label>
                <select
                  id="ex-putk-k"
                  value={expertPutkK}
                  onChange={(e) => setExpertPutkK(e.target.value as PutkStatus)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#D6D2C5] bg-white text-xs sm:text-sm font-semibold text-[#141815]"
                >
                  <option value="rendah">Rendah (+25% K)</option>
                  <option value="sedang">Sedang (Standar)</option>
                  <option value="tinggi">Tinggi (Hemat -40% K)</option>
                </select>
              </div>
            </div>

            {/* Weather & Manure Guard Toggles */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-white border border-[#E5E2D9] space-y-2">
                <div className="text-xs font-bold text-[#141815]">
                  Simulasi Gerbang Cuaca &amp; Pencucian Hara
                </div>
                <div className="flex flex-wrap gap-3 text-xs font-semibold">
                  <label className="flex items-center gap-2 cursor-pointer text-[#141815]">
                    <input
                      type="checkbox"
                      checked={weatherGuard}
                      onChange={(e) => setWeatherGuard(e.target.checked)}
                      className="w-4 h-4 accent-[#2C4A1E]"
                    />
                    <span>Aktifkan Weather Gatekeeper</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-[#9B2226]">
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
                  <label className="flex items-center gap-2 cursor-pointer text-[#B45309]">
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

              <div className="p-4 rounded-xl bg-white border border-[#E5E2D9] space-y-2">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-[#141815]">
                  <input
                    type="checkbox"
                    checked={expertManure}
                    onChange={(e) => setExpertManure(e.target.checked)}
                    className="w-4 h-4 accent-[#2C4A1E]"
                  />
                  <span>Kredit Mulsa Jerami / Pupuk Kandang (ton/ha)</span>
                </label>
                {expertManure && (
                  <input
                    type="number"
                    min="0.5"
                    max="10"
                    step="0.5"
                    value={expertManureTon}
                    onChange={(e) => setExpertManureTon(e.target.value)}
                    className="w-28 min-h-[40px] px-3 rounded-lg border border-[#D6D2C5] text-sm font-bold tabular-nums text-[#141815]"
                  />
                )}
              </div>
            </div>

            {/* Evidence Checklist */}
            <div className="p-4 rounded-xl bg-[#F4F3EE] border border-[#E5E2D9] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-bold text-[#141815]">
                  Checklist Kelengkapan Bukti Lapangan
                </span>
                <span
                  className={`text-xs font-extrabold px-2.5 py-1 rounded-lg ${
                    expertPlan.evidenceTier === 'TERVALIDASI_PRESISI'
                      ? 'bg-[#EEF4EA] text-[#2C4A1E]'
                      : expertPlan.evidenceTier === 'PERLU_VALIDASI'
                        ? 'bg-[#FEF3C7] text-[#78350F]'
                        : 'bg-[#FDECEC] text-[#9B2226]'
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
                      className={`flex items-center gap-2.5 p-2.5 rounded-lg border cursor-pointer text-xs ${
                        checked
                          ? 'bg-[#EEF4EA] border-[#2C4A1E]/40 font-semibold text-[#2C4A1E]'
                          : 'bg-white border-[#E5E2D9] text-[#57534E]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleEvidenceItem(ev.id)}
                        className="w-4 h-4 accent-[#2C4A1E]"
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
                  ? 'bg-[#EEF4EA] border-[#2C4A1E]/40 text-[#2C4A1E]'
                  : expertPlan.weatherAction === 'TUNDA_HUJAN_LEBAT'
                    ? 'bg-[#FDECEC] border-[#9B2226] text-[#9B2226]'
                    : 'bg-[#FEF3C7] border-[#B45309] text-[#78350F]'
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
              <div className="p-4 rounded-xl bg-white border border-[#E5E2D9] space-y-2.5 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase text-[#57534E]">
                    Kebutuhan Hara Murni (kg/ha) &amp; Target Hasil
                  </span>
                  <span className="text-xs font-extrabold text-[#2C4A1E]">
                    Kelas {expertPlan.landClass} · Target {expertPlan.targetYieldTonHa.toFixed(1)} t/ha
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs tabular-nums">
                  <div className="p-2 rounded-lg bg-[#F4F3EE]">
                    N: <strong>{expertPlan.pureNutrientsKgHa.N} kg</strong>
                  </div>
                  <div className="p-2 rounded-lg bg-[#F4F3EE]">
                    P₂O₅: <strong>{expertPlan.pureNutrientsKgHa.P2O5} kg</strong>
                  </div>
                  <div className="p-2 rounded-lg bg-[#F4F3EE]">
                    K₂O: <strong>{expertPlan.pureNutrientsKgHa.K2O} kg</strong>
                  </div>
                  <div className="p-2 rounded-lg bg-[#F4F3EE]">
                    MgO: <strong>{expertPlan.pureNutrientsKgHa.MgO} kg</strong>
                  </div>
                  <div className="p-2 rounded-lg bg-[#F4F3EE]">
                    Sulfur: <strong>{expertPlan.pureNutrientsKgHa.S} kg</strong>
                  </div>
                  <div className="p-2 rounded-lg bg-[#F4F3EE]">
                    Zn: <strong>{expertPlan.pureNutrientsKgHa.Zn} kg</strong>
                  </div>
                </div>
                <div className="text-xs text-[#57534E] pt-1">
                  <strong className="text-[#141815]">Jadwal Split ({expertPlan.splits}×):</strong>{' '}
                  {expertPlan.splitDescription}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#F4F3EE] border border-[#E5E2D9] space-y-2.5">
                <div className="text-xs font-bold uppercase text-[#57534E]">
                  Total Pupuk Petak ({expertAreaHa} ha) vs Dosis/ha
                </div>
                <div className="space-y-2 text-xs sm:text-sm tabular-nums text-[#141815]">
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
                            className="min-h-[36px] px-3 py-1 rounded-lg bg-[#EEF4EA] border border-[#2C4A1E]/30 hover:bg-[#2C4A1E] hover:text-white text-[11px] font-bold text-[#2C4A1E] transition-colors shrink-0"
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
              <div className="p-4 rounded-xl bg-[#EEF4EA]/80 border border-[#2C4A1E]/25 space-y-1.5 text-xs text-[#141815]">
                <div className="font-extrabold text-[#2C4A1E]">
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

        {/* Guardrails Footer */}
        <div className="p-3.5 rounded-xl bg-[#FEF3C7]/70 border border-[#B45309]/35 text-xs text-[#78350F] space-y-1">
          <div className="font-extrabold flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Aturan Keselamatan Agronomi Jagung</span>
          </div>
          <p>{CORN_GUARDRAILS.splitNitrogenRule}</p>
          <p>{CORN_GUARDRAILS.dolomitGapRule}</p>
          <p>{CORN_GUARDRAILS.bwdSusulanRule}</p>
        </div>
      </div>
    </section>
  );
};
