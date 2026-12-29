import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  CloudRain,
  FlaskConical,
  Pencil,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sprout,
  Sun,
  Trash2,
  X,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type {
  BlockProfile,
  FarmerViewMode,
  FertilizationLog,
  FertilizerType,
  LabCorrection,
  PlantingSpacingId,
  SeedStatus,
  SeedVarietyType,
  SoilType,
  Topography,
  TreatmentCohort,
  WeatherState,
} from '../types/agronomy';
import type { AppTheme } from '../hooks/useTheme';
import heroLahanImg from '../assets/images/hero_lahan_soil_1798269543026.jpg';
import senjaLahanImg from '../assets/images/senja_lahan_craft_1798550502989.jpg';
import {
  calculateCornFertilizationPlan,
  checkFertilizerIncompatibility,
  convertSingleFertilizerByOption,
  convertToCompoundNpk,
  ESTIMATED_PRICE_PER_KG_IDR,
  FERTILIZER_LABELS,
  FERTILIZER_NUTRIENT_CONTENT,
  getSackWeightKg,
  SINGLE_FERTILIZER_OPTIONS,
  type NpkFormulaCode,
  type SingleFertilizerOptionId,
} from '../utils/agronomyEngine';
import {
  COMPOUND_FORMULA_SPECS,
  getVarietyCatalogItem,
  PLANTING_SPACING_PRESETS,
} from '../data/fertilizerKnowledge';
import {
  COHORT_LABELS,
  formatIdr,
  getActiveSeasonNumber,
  getRecordSeason,
} from '../utils/farmMetrics';
import {
  DualModeFertilizerSection,
  mapCompoundFormulaToFertilizerType,
  type FertilizationPrefill,
} from './pupuk/DualModeFertilizerSection';
import { CornVarietySelector } from './pupuk/CornVarietySelector';
import { CustomSpacingFields } from './common/CustomSpacingFields';
import { CustomEnumNoteField } from './common/CustomEnumNoteField';
import {
  parseNumericInput,
  parseNumericOr,
  sanitizeNumericInput,
} from '../utils/numericInput';
import {
  calculateCustomSpacingPopulation,
  clampCustomNutrientPct,
  computeCustomSingleFertilizerConversion,
  CUSTOM_OPTION_VALUE,
  formatTaggedNote,
} from '../utils/customOptions';
import { RabEstimatorCard } from './pupuk/RabEstimatorCard';
import { GardenLocationPicker } from './GardenLocationPicker';
import { evaluateForecastAdvisory, isWeatherGateActive } from '../utils/weatherService';

function mapSingleOptionToFertilizerType(optionId: SingleFertilizerOptionId): FertilizerType {
  switch (optionId) {
    case 'UREA_46':
      return 'UREA';
    case 'ZA_21':
      return 'ZA';
    case 'SP36_36':
      return 'SP36';
    case 'TSP_46':
      return 'TSP';
  }
}

interface KebunPupukViewProps {
  block: BlockProfile;
  farmerMode: FarmerViewMode;
  weather: WeatherState;
  fertilizations: FertilizationLog[];
  theme?: AppTheme;
  onAddBlock: (block: Omit<BlockProfile, 'id' | 'created_at'>) => void;
  onOpenProfile?: () => void;
  onUpdateLab: (blockId: string, lab: LabCorrection) => void;
  onAddFertilization: (log: Omit<FertilizationLog, 'id'>) => void;
  onUpdateFertilization?: (
    fertId: string,
    updates: Omit<FertilizationLog, 'id' | 'block_id' | 'season_number'>
  ) => void;
  onDeleteFertilization?: (fertId: string) => void;
}

const SOIL_LABELS: Record<SoilType, string> = {
  mineral_fertile: 'Mineral Subur',
  pmk: 'Lahan Kering Masam (PMK)',
  sandy: 'Berpasir',
  tidal_swamp: 'Pasang Surut / Rawa',
};

const TOPO_LABELS: Record<Topography, string> = {
  flat: 'Datar (<8%)',
  undulating: 'Bergelombang (8–15%)',
  hilly: 'Berbukit (>15%)',
};

export const KebunPupukView: React.FC<KebunPupukViewProps> = ({
  block,
  farmerMode,
  weather,
  fertilizations,
  theme = 'ladang',
  onAddBlock,
  onOpenProfile,
  onUpdateLab,
  onAddFertilization,
  onUpdateFertilization,
  onDeleteFertilization,
}) => {
  const isGenZMalam = theme === 'malam';
  const isSenja = theme === 'senja';
  const isLadang = !isGenZMalam && !isSenja;
  const applyLab = farmerMode === 'profesional';
  const activeSeason = getActiveSeasonNumber(block);
  const [selectedSeason, setSelectedSeason] = useState<number>(activeSeason);

  React.useEffect(() => {
    setSelectedSeason(getActiveSeasonNumber(block));
  }, [block.id, block.active_season]);

  const seasonOptions = useMemo(() => {
    const s = new Set<number>([activeSeason]);
    (block.season_archives ?? []).forEach((a) => s.add(a.season_number));
    fertilizations
      .filter((f) => f.block_id === block.id)
      .forEach((f) => s.add(getRecordSeason(f)));
    return Array.from(s).sort((a, b) => b - a);
  }, [activeSeason, block.id, block.season_archives, fertilizations]);

  const plan = useMemo(
    () => calculateCornFertilizationPlan(block, { applyLabCorrection: applyLab }),
    [block, applyLab]
  );

  const activeVariety = useMemo(
    () => getVarietyCatalogItem(block.variety_code, block.variety_type),
    [block.variety_code, block.variety_type]
  );
  const [showVarietyProfile, setShowVarietyProfile] = useState(false);

  const allBlockFerts = useMemo(
    () =>
      fertilizations
        .filter((f) => f.block_id === block.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [fertilizations, block.id]
  );

  const blockFerts = useMemo(
    () => allBlockFerts.filter((f) => getRecordSeason(f) === selectedSeason),
    [allBlockFerts, selectedSeason]
  );

  const seasonalElementalCompliance = useMemo(() => {
    let appliedN = 0;
    let appliedP = 0;
    let appliedK = 0;
    for (const f of blockFerts) {
      const c = FERTILIZER_NUTRIENT_CONTENT[f.fertilizer_type];
      if (!c) continue;
      appliedN += (Number(f.total_kg) || 0) * c.N;
      appliedP += (Number(f.total_kg) || 0) * c.P2O5;
      appliedK += (Number(f.total_kg) || 0) * c.K2O;
    }
    const tN = plan.targetNutrientsBlock.N;
    const tP = plan.targetNutrientsBlock.P2O5;
    const tK = plan.targetNutrientsBlock.K2O;
    const nPct = tN > 0 ? Math.min(100, Math.round((appliedN / tN) * 100)) : 100;
    const pPct = tP > 0 ? Math.min(100, Math.round((appliedP / tP) * 100)) : 100;
    const kPct = tK > 0 ? Math.min(100, Math.round((appliedK / tK) * 100)) : 100;
    const totalTarget = tN + tP + tK;
    const overallPct =
      totalTarget > 0
        ? Math.min(
            100,
            Math.round(((Math.min(tN, appliedN) + Math.min(tP, appliedP) + Math.min(tK, appliedK)) / totalTarget) * 100)
          )
        : 0;
    return {
      overallPct,
      nPct,
      pPct,
      kPct,
      appliedN: Math.round(appliedN * 10) / 10,
      targetN: Math.round(tN * 10) / 10,
      appliedP: Math.round(appliedP * 10) / 10,
      targetP: Math.round(tP * 10) / 10,
      appliedK: Math.round(appliedK * 10) / 10,
      targetK: Math.round(tK * 10) / 10,
    };
  }, [blockFerts, plan.targetNutrientsBlock]);

  // Add Corn Plot Modal State
  const defaultNewVariety = getVarietyCatalogItem(undefined, 'hibrida');
  const [showAddBlockModal, setShowAddBlockModal] = useState(false);
  const [newFarmerName, setNewFarmerName] = useState('');
  const [newVillageName, setNewVillageName] = useState('Desa Sukamaju');
  const [newGroupCode, setNewGroupCode] = useState('KT-JAGUNG-01');
  const [newCohort, setNewCohort] = useState<TreatmentCohort>('PERLAKUAN_BUDIDAYA_TERPADU');
  const [newBlockName, setNewBlockName] = useState('');
  const [newAreaHa, setNewAreaHa] = useState('1.5');
  const [newPlantingDate, setNewPlantingDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [newVarietyType, setNewVarietyType] = useState<SeedVarietyType>('hibrida');
  const [newVarietyCode, setNewVarietyCode] = useState<string>(defaultNewVariety.code);
  const [newVarietyName, setNewVarietyName] = useState<string>(defaultNewVariety.name);
  const [newSpacing, setNewSpacing] = useState<PlantingSpacingId>('75x20');
  const [newSoilType, setNewSoilType] = useState<SoilType>('mineral_fertile');
  const [newTopography, setNewTopography] = useState<Topography>('flat');
  const [newSeedStatus, setNewSeedStatus] = useState<SeedStatus>('certified');
  const [nbCustomSpacing, setNbCustomSpacing] = useState(false);
  const [nbCustomRowCm, setNbCustomRowCm] = useState('80');
  const [nbCustomColCm, setNbCustomColCm] = useState('20');
  const [nbCustomSeeds, setNbCustomSeeds] = useState('1');
  const [nbCustomSoil, setNbCustomSoil] = useState(false);
  const [nbCustomSoilNote, setNbCustomSoilNote] = useState('');
  const [nbCustomTopo, setNbCustomTopo] = useState(false);
  const [nbCustomTopoNote, setNbCustomTopoNote] = useState('');
  const [nbCustomSeed, setNbCustomSeed] = useState(false);
  const [nbCustomSeedNote, setNbCustomSeedNote] = useState('');
  const [nbCustomCohort, setNbCustomCohort] = useState(false);
  const [nbCustomCohortNote, setNbCustomCohortNote] = useState('');
  const [newLat, setNewLat] = useState<number | null>(null);
  const [newLng, setNewLng] = useState<number | null>(null);
  const [blockError, setBlockError] = useState('');

  // Sub-tabs & compact mobile disclosure toggles
  const [activeKebunTab, setActiveKebunTab] = useState<'dual_mode' | 'pmh_kios' | 'rab' | 'riwayat'>(
    'dual_mode'
  );
  const [showBlockSpecs, setShowBlockSpecs] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [showLabCalibration, setShowLabCalibration] = useState(false);
  const [fertSavedNotice, setFertSavedNotice] = useState('');

  // Fertilization Log Form State (Create + Edit + Custom Cost + Weather Gate)
  const fertFormRef = useRef<HTMLElement | null>(null);
  const [showFertForm, setShowFertForm] = useState(false);
  const [editingFertId, setEditingFertId] = useState<string | null>(null);
  const [fertDate, setFertDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [fertType, setFertType] = useState<FertilizerType>('UREA');
  const [isCustomFertType, setIsCustomFertType] = useState(false);
  const [customFertName, setCustomFertName] = useState('');
  const [customSackKgStr, setCustomSackKgStr] = useState('50');
  const [fertSacks, setFertSacks] = useState('4');
  const [fertActualCostStr, setFertActualCostStr] = useState('');
  const [isCustomCost, setIsCustomCost] = useState(false);
  const [fertLaborCost, setFertLaborCost] = useState('200000');
  const [fertSplitPhase, setFertSplitPhase] = useState(plan.scheduleLabels[0]);
  const [isCustomFertPhase, setIsCustomFertPhase] = useState(false);
  const [customFertPhaseText, setCustomFertPhaseText] = useState('');
  const [fertNotes, setFertNotes] = useState('');
  const [riskConfirmed, setRiskConfirmed] = useState(false);
  const [weatherRiskConfirmed, setWeatherRiskConfirmed] = useState(false);
  const [fertError, setFertError] = useState('');
  const [confirmDeleteFertId, setConfirmDeleteFertId] = useState<string | null>(null);

  React.useEffect(() => {
    if (!editingFertId && !isCustomFertPhase) {
      setFertSplitPhase(plan.scheduleLabels[0]);
    }
  }, [plan.scheduleLabels, editingFertId, isCustomFertPhase]);

  const parsedCustomSackKg = parseNumericInput(customSackKgStr);
  const sackWeight =
    isCustomFertType && Number.isFinite(parsedCustomSackKg) && parsedCustomSackKg > 0
      ? Math.min(1000, parsedCustomSackKg)
      : getSackWeightKg(fertType);
  const fertSacksNum = Math.max(0, parseNumericOr(fertSacks, 0));
  const fertTotalKg = Math.round(fertSacksNum * sackWeight * 10) / 10;
  const fertEstCost = Math.round(fertTotalKg * ESTIMATED_PRICE_PER_KG_IDR[fertType]);

  React.useEffect(() => {
    if (!isCustomCost) {
      setFertActualCostStr(String(fertEstCost));
    }
  }, [fertEstCost, isCustomCost]);

  const fertCostToSave = Math.max(0, Math.round(parseNumericOr(fertActualCostStr, 0) * 100) / 100);

  const handleOpenNewFertForm = () => {
    setEditingFertId(null);
    setFertDate(new Date().toISOString().slice(0, 10));
    setFertType('UREA');
    setIsCustomFertType(false);
    setCustomFertName('');
    setCustomSackKgStr('50');
    setFertSacks('4');
    setIsCustomCost(false);
    setFertLaborCost('200000');
    setFertSplitPhase(plan.scheduleLabels[0]);
    setIsCustomFertPhase(false);
    setCustomFertPhaseText('');
    setFertNotes('');
    setRiskConfirmed(false);
    setWeatherRiskConfirmed(false);
    setFertError('');
    setFertSavedNotice('');
    setShowFertForm(true);
    setTimeout(() => fertFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40);
  };

  const handlePrefillFertilization = (prefill: FertilizationPrefill) => {
    const sw = getSackWeightKg(prefill.fertilizerType);
    const sacks = Math.max(0.1, Math.round((prefill.totalKg / sw) * 10) / 10);
    setEditingFertId(null);
    setFertDate(new Date().toISOString().slice(0, 10));
    setFertType(prefill.fertilizerType);
    setIsCustomFertType(false);
    setCustomFertName('');
    setFertSacks(String(sacks));
    setIsCustomCost(false);
    setFertLaborCost('200000');
    setFertSplitPhase(
      prefill.splitPhase && plan.scheduleLabels.includes(prefill.splitPhase)
        ? prefill.splitPhase
        : plan.scheduleLabels[0]
    );
    setIsCustomFertPhase(false);
    setCustomFertPhaseText('');
    setFertNotes(prefill.sourceNote ?? '');
    setRiskConfirmed(false);
    setWeatherRiskConfirmed(false);
    setFertError('');
    setFertSavedNotice('');
    setShowFertForm(true);
    setTimeout(() => fertFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40);
  };

  const handleStartEditFert = (f: FertilizationLog) => {
    const sw = getSackWeightKg(f.fertilizer_type);
    const estCost = Math.round(f.total_kg * ESTIMATED_PRICE_PER_KG_IDR[f.fertilizer_type]);
    const hasCustom = Math.abs(f.fertilizer_cost_idr - estCost) > 10;
    setEditingFertId(f.id);
    setFertDate(f.date);
    setFertType(f.fertilizer_type);
    setIsCustomFertType(false);
    setCustomFertName('');
    setFertSacks(String(Math.round((f.total_kg / sw) * 10) / 10));
    setIsCustomCost(hasCustom);
    setFertActualCostStr(String(f.fertilizer_cost_idr));
    setFertLaborCost(String(f.labor_cost_idr));
    setFertSplitPhase(f.split_phase || plan.scheduleLabels[0]);
    setIsCustomFertPhase(false);
    setCustomFertPhaseText('');
    setFertNotes(f.notes ?? '');
    setRiskConfirmed(f.risk_override_confirmed);
    setWeatherRiskConfirmed(false);
    setFertError('');
    setShowFertForm(true);
    setTimeout(() => fertFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40);
  };

  const otherSeasonFerts = useMemo(
    () =>
      allBlockFerts.filter(
        (f) => getRecordSeason(f) === activeSeason && f.id !== editingFertId
      ),
    [allBlockFerts, activeSeason, editingFertId]
  );

  const incompatWarning = useMemo(
    () => checkFertilizerIncompatibility(fertType, fertDate, otherSeasonFerts),
    [fertType, fertDate, otherSeasonFerts]
  );

  const weatherAdvisory = useMemo(
    () => evaluateForecastAdvisory(weather.forecast_days ?? []),
    [weather.forecast_days]
  );
  const weatherRequiresConfirm = isWeatherGateActive(weather);

  // Kiosk Converter State
  const [converterMode, setConverterMode] = useState<'single' | 'npk'>('single');
  const [subSourceId, setSubSourceId] = useState<SingleFertilizerOptionId>('UREA_46');
  const [subTargetId, setSubTargetId] = useState<SingleFertilizerOptionId>('ZA_21');
  const [subSourceKg, setSubSourceKg] = useState('150');
  const [subUseCustomSource, setSubUseCustomSource] = useState(false);
  const [subCustomSourceName, setSubCustomSourceName] = useState('');
  const [subCustomSourcePct, setSubCustomSourcePct] = useState('25');
  const [subUseCustomTarget, setSubUseCustomTarget] = useState(false);
  const [subCustomTargetName, setSubCustomTargetName] = useState('');
  const [subCustomTargetPct, setSubCustomTargetPct] = useState('16');
  const [subCustomTargetSackKg, setSubCustomTargetSackKg] = useState('50');

  const sourceSpec = SINGLE_FERTILIZER_OPTIONS[subSourceId];
  const compatibleTargets = useMemo(
    () =>
      Object.values(SINGLE_FERTILIZER_OPTIONS).filter(
        (opt) => opt.nutrientGroup === sourceSpec.nutrientGroup && opt.id !== subSourceId
      ),
    [sourceSpec.nutrientGroup, subSourceId]
  );

  const handleChangeSubSource = (nextSourceId: SingleFertilizerOptionId) => {
    setSubSourceId(nextSourceId);
    const nextGroup = SINGLE_FERTILIZER_OPTIONS[nextSourceId].nutrientGroup;
    const currentTarget = SINGLE_FERTILIZER_OPTIONS[subTargetId];
    if (currentTarget.nutrientGroup !== nextGroup || subTargetId === nextSourceId) {
      const fallbackTarget = Object.values(SINGLE_FERTILIZER_OPTIONS).find(
        (opt) => opt.nutrientGroup === nextGroup && opt.id !== nextSourceId
      );
      if (fallbackTarget) {
        setSubTargetId(fallbackTarget.id);
      }
    }
  };

  const singleConvResult = useMemo(() => {
    const base = convertSingleFertilizerByOption(
      subSourceId,
      subTargetId,
      parseNumericOr(subSourceKg, 0)
    );
    if (!subUseCustomSource && !subUseCustomTarget) return base;
    const srcPct = subUseCustomSource
      ? clampCustomNutrientPct(parseNumericOr(subCustomSourcePct, 0))
      : sourceSpec.gradePercent;
    const tgtSpec = SINGLE_FERTILIZER_OPTIONS[subTargetId];
    const tgtPct = subUseCustomTarget
      ? clampCustomNutrientPct(parseNumericOr(subCustomTargetPct, 0))
      : tgtSpec.gradePercent;
    const sackKg = subUseCustomTarget
      ? Math.max(1, parseNumericOr(subCustomTargetSackKg, 50))
      : getSackWeightKg(mapSingleOptionToFertilizerType(subTargetId));
    const calc = computeCustomSingleFertilizerConversion({
      sourceKg: parseNumericOr(subSourceKg, 0),
      sourcePct: srcPct,
      targetPct: tgtPct,
      targetSackKg: sackKg,
    });
    const ratio = tgtPct > 0 ? srcPct / tgtPct : 0;
    const targetName = subUseCustomTarget
      ? subCustomTargetName.trim() || `Pupuk Kustom (${tgtPct}%)`
      : tgtSpec.label;
    return {
      ...base,
      nutrientName: subUseCustomSource ? 'Hara Kustom' : sourceSpec.nutrientName,
      pureNutrientKg: calc.pureNutrientKg,
      targetKg: calc.targetKg,
      targetSacks: calc.targetSacks,
      sackWeightKg: sackKg,
      targetLabel: targetName,
      equivalenceRatio: ratio,
      isCompatibleGroup: srcPct > 0 && tgtPct > 0,
      agronomicNote: `Dihitung manual dari kadar hara asal ${srcPct}% ke pupuk pengganti ${tgtPct}% (kemasan ${sackKg} kg/sak). Pastikan jenis hara utama (N, P₂O₅, atau K₂O) tetap sama.`,
    };
  }, [
    subSourceId,
    subTargetId,
    subSourceKg,
    subUseCustomSource,
    subCustomSourcePct,
    subUseCustomTarget,
    subCustomTargetName,
    subCustomTargetPct,
    subCustomTargetSackKg,
    sourceSpec,
  ]);

  const [npkFormula, setNpkFormula] = useState<NpkFormulaCode>('NPK_PHONSKA_15_10_12');
  const [npkUseCustom, setNpkUseCustom] = useState(false);
  const [npkCustomName, setNpkCustomName] = useState('NPK Kios Lokal');
  const [npkCustomN, setNpkCustomN] = useState('15');
  const [npkCustomP, setNpkCustomP] = useState('15');
  const [npkCustomK, setNpkCustomK] = useState('15');
  const [npkCustomSackKg, setNpkCustomSackKg] = useState('50');
  const [npkUseSplit, setNpkUseSplit] = useState(false);
  const npkInputKg = useMemo(() => {
    const div = npkUseSplit ? plan.splitsPerSeason : 1;
    const findKg = (t: string) =>
      Math.round(((plan.doses.find((d) => d.type === t)?.kgPerBlockSeason ?? 0) / div) * 10) / 10;
    return {
      ureaKg: findKg('UREA'),
      sp36Kg: findKg('SP36'),
      kclKg: findKg('KCL'),
    };
  }, [plan, npkUseSplit]);

  const npkResult = useMemo(() => {
    const base = convertToCompoundNpk(npkInputKg, npkFormula);
    if (!npkUseCustom) return base;
    const nPct = clampCustomNutrientPct(parseNumericOr(npkCustomN, 0));
    const pPct = clampCustomNutrientPct(parseNumericOr(npkCustomP, 0));
    const kPct = clampCustomNutrientPct(parseNumericOr(npkCustomK, 0));
    const sackKg = Math.max(1, parseNumericOr(npkCustomSackKg, 50));
    const tN = npkInputKg.ureaKg * 0.46;
    const tP = npkInputKg.sp36Kg * 0.36;
    const tK = npkInputKg.kclKg * 0.6;
    const candidates: Array<{ name: string; kg: number }> = [];
    if (tN > 0 && nPct > 0) candidates.push({ name: 'N', kg: tN / (nPct / 100) });
    if (tP > 0 && pPct > 0) candidates.push({ name: 'P₂O₅', kg: tP / (pPct / 100) });
    if (tK > 0 && kPct > 0) candidates.push({ name: 'K₂O', kg: tK / (kPct / 100) });
    candidates.sort((a, b) => a.kg - b.kg);
    const limiting = candidates[0];
    const npkKg = limiting ? Math.round(limiting.kg * 10) / 10 : 0;
    const sN = npkKg * (nPct / 100);
    const sP = npkKg * (pPct / 100);
    const sK = npkKg * (kPct / 100);
    const pct = (got: number, need: number) =>
      need > 0 ? Math.min(100, Math.round((got / need) * 100)) : 100;
    const label = `${npkCustomName.trim() || 'NPK Kustom'} (${nPct}-${pPct}-${kPct})`;
    return {
      ...base,
      formulaLabel: label,
      sackWeightKg: sackKg,
      subsidyStatus: 'NON_SUBSIDI' as const,
      subsidyNote: `Formula NPK kustom ${nPct}-${pPct}-${kPct} (kemasan ${sackKg} kg/sak). Pastikan angka sesuai label karung di kios.`,
      limitingNutrient: limiting?.name || 'N',
      npkKg,
      npkSacks: Math.round((npkKg / sackKg) * 100) / 100,
      coveragePct: {
        N: pct(sN, tN),
        P2O5: pct(sP, tP),
        K2O: pct(sK, tK),
      },
      suppliedByNpkKg: {
        N: Math.round(sN * 10) / 10,
        P2O5: Math.round(sP * 10) / 10,
        K2O: Math.round(sK * 10) / 10,
        S: 0,
        Zn: 0,
      },
      evaluation: {
        ...base.evaluation,
        suitability: 'optimal' as const,
        pathwayTitle: `Kalkulasi Formula Kustom ${label}`,
        badgeLabel: 'Formula Manual',
        summary: `Dosis dijangkar pada unsur pembatas (${limiting?.name || 'N'}) agar tidak terjadi overdosis unsur lain.`,
        recommendation: `Kekurangan hara sisa bisa ditutup dengan Urea/SP-36/KCl tunggal: +${Math.max(0, Math.round(((tN - sN) / 0.46) * 10) / 10)} kg Urea, +${Math.max(0, Math.round(((tP - sP) / 0.36) * 10) / 10)} kg SP-36, +${Math.max(0, Math.round(((tK - sK) / 0.6) * 10) / 10)} kg KCl.`,
      },
    };
  }, [
    npkInputKg,
    npkFormula,
    npkUseCustom,
    npkCustomName,
    npkCustomN,
    npkCustomP,
    npkCustomK,
    npkCustomSackKg,
  ]);

  // BWD / PUTK / Ear-Leaf Lab Correction Form
  const [labBwd, setLabBwd] = useState(String(block.lab_correction?.bwdScore ?? 3.8));
  const [labPh, setLabPh] = useState(String(block.lab_correction?.soilPh ?? 5.6));
  const [labN, setLabN] = useState(String(block.lab_correction?.earLeafNPercent ?? 3.0));
  const [labP, setLabP] = useState(String(block.lab_correction?.earLeafPPercent ?? 0.3));
  const [labK, setLabK] = useState(String(block.lab_correction?.earLeafKPercent ?? 2.0));
  const [labMg, setLabMg] = useState(String(block.lab_correction?.earLeafMgPercent ?? 0.25));
  const [labSavedNotice, setLabSavedNotice] = useState(false);
  const [labError, setLabError] = useState('');

  React.useEffect(() => {
    setLabBwd(String(block.lab_correction?.bwdScore ?? 3.8));
    setLabPh(String(block.lab_correction?.soilPh ?? 5.6));
    setLabN(String(block.lab_correction?.earLeafNPercent ?? 3.0));
    setLabP(String(block.lab_correction?.earLeafPPercent ?? 0.3));
    setLabK(String(block.lab_correction?.earLeafKPercent ?? 2.0));
    setLabMg(String(block.lab_correction?.earLeafMgPercent ?? 0.25));
    setLabSavedNotice(false);
    setLabError('');
  }, [block.id, block.lab_correction]);

  const handleCreateBlock = (e: React.FormEvent) => {
    e.preventDefault();
    const areaNum = parseNumericInput(newAreaHa);
    if (!newFarmerName.trim() || !newVillageName.trim() || !newGroupCode.trim() || !newBlockName.trim()) {
      setBlockError('Lengkapi nama petani, desa, kode kelompok, dan nama petak.');
      return;
    }
    if (!Number.isFinite(areaNum) || areaNum <= 0 || areaNum > 10000) {
      setBlockError('Luas lahan wajib antara 0,1 sampai 10.000 ha.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(newPlantingDate)) {
      setBlockError('Tanggal tanam tidak valid.');
      return;
    }
    if (newVarietyCode === 'CUSTOM' && !newVarietyName.trim()) {
      setBlockError('Isi nama varietas / benih lokal aktual Anda.');
      return;
    }
    const customSpacingRes = nbCustomSpacing
      ? calculateCustomSpacingPopulation(
          areaNum,
          parseNumericInput(nbCustomRowCm),
          parseNumericInput(nbCustomColCm),
          Math.round(parseNumericInput(nbCustomSeeds)) || 1
        )
      : null;
    const plantsPerHa = PLANTING_SPACING_PRESETS[newSpacing]?.plantsPerHa ?? 66667;
    const totalPlants = customSpacingRes
      ? customSpacingRes.totalPlants
      : Math.max(100, Math.round(areaNum * plantsPerHa));
    const effectiveSpacing = customSpacingRes ? customSpacingRes.nearestEnum : newSpacing;

    onAddBlock({
      farmer_name: newFarmerName.trim(),
      village_name: newVillageName.trim(),
      farmer_group_code: newGroupCode.trim().toUpperCase(),
      treatment_cohort: newCohort,
      block_name: newBlockName.trim(),
      area_ha: areaNum,
      planting_date: newPlantingDate,
      planting_spacing: effectiveSpacing,
      variety_type: newVarietyType,
      variety_code: newVarietyCode,
      variety_name: newVarietyName.trim(),
      total_plants: totalPlants,
      soil_type: newSoilType,
      topography: newTopography,
      seed_status: newSeedStatus,
      center_lat: newLat,
      center_lng: newLng,
    });
    setShowAddBlockModal(false);
    setNewFarmerName('');
    setNewBlockName('');
    setNbCustomSpacing(false);
    setNbCustomSoil(false);
    setNbCustomTopo(false);
    setNbCustomSeed(false);
    setNbCustomCohort(false);
    setBlockError('');
    setNewLat(null);
    setNewLng(null);
  };

  const handleSaveFertilization = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fertDate)) {
      setFertError('Format tanggal pemupukan tidak valid.');
      return;
    }
    if (!Number.isFinite(fertSacksNum) || fertSacksNum < 0.1 || fertSacksNum > 100000) {
      setFertError('Jumlah sak pupuk wajib antara 0,1 sampai 100.000 sak.');
      return;
    }
    const actualCostNum = fertActualCostStr.trim() === '' ? 0 : parseNumericInput(fertActualCostStr);
    if (!Number.isFinite(actualCostNum) || actualCostNum < 0 || actualCostNum > 1_000_000_000) {
      setFertError('Biaya beli pupuk wajib berupa angka non-negatif yang wajar.');
      return;
    }
    const laborNum = fertLaborCost.trim() === '' ? 0 : parseNumericInput(fertLaborCost);
    if (!Number.isFinite(laborNum) || laborNum < 0 || laborNum > 1_000_000_000) {
      setFertError('Upah aplikasi harus berupa angka non-negatif yang wajar.');
      return;
    }
    if (incompatWarning.hasConflict && !riskConfirmed) {
      const gap = incompatWarning.requiredMinGapDays ?? 14;
      setFertError(
        `Peringatan inkompatibilitas aktif (< ${gap} hari). Centang kotak konfirmasi risiko jika tetap ingin mencatat.`
      );
      return;
    }
    if (weatherRequiresConfirm && !weatherRiskConfirmed) {
      setFertError(
        'Peringatan Weather Gatekeeper aktif (cuaca tidak optimal). Centang konfirmasi lapangan di bawah jika pemupukan tetap dilakukan.'
      );
      return;
    }

    if (isCustomFertType && !customFertName.trim()) {
      setFertError('Isi nama pupuk aktual yang Anda gunakan.');
      return;
    }
    const finalSplitPhase = (
      isCustomFertPhase ? customFertPhaseText.trim() : fertSplitPhase.trim()
    ).slice(0, 100);
    if (isCustomFertPhase && !finalSplitPhase) {
      setFertError('Isi nama tahap aplikasi pupuk aktual Anda.');
      return;
    }
    const finalNotes = isCustomFertType
      ? formatTaggedNote(
          [
            { label: 'Pupuk', value: customFertName.trim() },
            { label: 'Kemasan', value: `${sackWeight} kg/sak` },
          ],
          fertNotes,
          500
        )
      : fertNotes.trim();

    const commonPayload = {
      date: fertDate,
      fertilizer_type: fertType,
      total_kg: fertTotalKg,
      sacks_used: fertSacksNum,
      fertilizer_cost_idr: fertCostToSave,
      labor_cost_idr: Math.round(laborNum * 100) / 100,
      split_phase: finalSplitPhase || plan.scheduleLabels[0],
      risk_override_confirmed: incompatWarning.hasConflict ? riskConfirmed : false,
      notes: finalNotes || undefined,
    };

    const displayLabel = isCustomFertType ? customFertName.trim() : FERTILIZER_LABELS[fertType];
    if (editingFertId && onUpdateFertilization) {
      onUpdateFertilization(editingFertId, commonPayload);
      setFertSavedNotice(
        `Perubahan pemupukan ${displayLabel} (${fertSacksNum} sak / ${fertTotalKg} kg) disimpan ke Riwayat & Buku Kas.`
      );
    } else {
      onAddFertilization({
        block_id: block.id,
        ...commonPayload,
      });
      setFertSavedNotice(
        `Catatan pemupukan ${displayLabel} (${fertSacksNum} sak / ${fertTotalKg} kg) tersimpan ke Riwayat & Buku Kas.`
      );
    }

    setEditingFertId(null);
    setRiskConfirmed(false);
    setWeatherRiskConfirmed(false);
    setFertError('');
    setShowFertForm(false);
    setSelectedSeason(activeSeason);
    setActiveKebunTab('riwayat');
  };

  const handleSaveLab = (e: React.FormEvent) => {
    e.preventDefault();
    const parseLabField = (raw: string, min: number, max: number, label: string) => {
      const trimmed = raw.trim();
      if (!trimmed) return { valid: true as const, value: undefined };
      const num = parseNumericInput(trimmed);
      if (!Number.isFinite(num) || num < min || num > max) {
        return {
          valid: false as const,
          error: `Nilai ${label} harus berada pada rentang ${min}–${max}.`,
        };
      }
      return { valid: true as const, value: num };
    };

    const rBwd = parseLabField(labBwd, 1, 6, 'Skor BWD');
    const rPh = parseLabField(labPh, 3, 9, 'PUTK pH Tanah');
    const rN = parseLabField(labN, 0, 10, 'Daun Tongkol N (%)');
    const rP = parseLabField(labP, 0, 5, 'Daun Tongkol P (%)');
    const rK = parseLabField(labK, 0, 10, 'Daun Tongkol K (%)');
    const rMg = parseLabField(labMg, 0, 5, 'Daun Tongkol Mg (%)');

    const firstInvalid = [rBwd, rPh, rN, rP, rK, rMg].find((r) => !r.valid);
    if (firstInvalid && !firstInvalid.valid) {
      setLabError(firstInvalid.error);
      setLabSavedNotice(false);
      return;
    }

    setLabError('');
    onUpdateLab(block.id, {
      bwdScore: rBwd.valid ? rBwd.value : undefined,
      soilPh: rPh.valid ? rPh.value : undefined,
      earLeafNPercent: rN.valid ? rN.value : undefined,
      earLeafPPercent: rP.valid ? rP.value : undefined,
      earLeafKPercent: rK.valid ? rK.value : undefined,
      earLeafMgPercent: rMg.valid ? rMg.value : undefined,
    });
    setLabSavedNotice(true);
  };

  return (
    <div className={isGenZMalam ? 'radar-genz-scope space-y-4 sm:space-y-5' : 'space-y-4 sm:space-y-5'}>
      {isGenZMalam ? (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <section className="relative overflow-hidden lg:col-span-7 min-w-0 genz-surface genz-hero-mesh p-5 sm:p-6 flex flex-col">
              <img
                src={heroLahanImg}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-center sm:object-right opacity-90"
              />
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 genz-hero-scrim" />
              <div className="relative z-10 flex flex-1 flex-col justify-between gap-5">
              <div className="space-y-2.5">
                <p className="font-mono text-[11px] sm:text-xs text-tp-muted truncate">
                  {block.farmer_name} · {block.village_name} · {block.farmer_group_code}
                </p>
                <h1 className="font-display text-3xl sm:text-[34px] font-extrabold text-tp-ink leading-[1.08] tracking-tight text-balance break-words">
                  {block.block_name}
                </h1>
                <p className="text-xs sm:text-sm text-tp-muted break-words">
                  {block.variety_name || activeVariety.name} · {SOIL_LABELS[block.soil_type]} · {TOPO_LABELS[block.topography]}
                </p>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-3 pt-4 border-t border-tp-border/70">
                  <div className="min-w-0">
                    <div className="font-mono text-xl sm:text-2xl font-bold text-tp-ink tabular-nums leading-none truncate">
                      {block.area_ha} ha
                    </div>
                    <div className="text-[11px] text-tp-muted mt-1 tabular-nums truncate">
                      {block.total_plants.toLocaleString('id-ID')} tan
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="font-mono text-xl sm:text-2xl font-bold text-tp-primary-text tabular-nums leading-none truncate">
                      {plan.hstDays} HST
                    </div>
                    <div className="text-[11px] text-tp-muted mt-1 truncate">
                      Kelas {plan.landClass}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="font-mono text-xl sm:text-2xl font-bold text-tp-primary-text tabular-nums leading-none truncate">
                      {plan.targetDryGrainTonHa.toFixed(1)}
                    </div>
                    <div className="text-[11px] text-tp-muted mt-1 truncate">
                      Target t/ha
                    </div>
                  </div>
                </div>

                <div className={`grid gap-1.5 sm:gap-2 ${onOpenProfile ? 'grid-cols-3' : 'grid-cols-2'}`}>
                  <button
                    type="button"
                    onClick={() => {
                      if (showFertForm && !editingFertId) {
                        setShowFertForm(false);
                      } else {
                        handleOpenNewFertForm();
                      }
                    }}
                    className="min-h-[44px] px-1.5 sm:px-3.5 py-2 rounded-xl bg-tp-primary hover:bg-tp-primary-hover text-white text-[11px] sm:text-sm font-bold flex items-center justify-center gap-1 whitespace-nowrap truncate genz-pressable"
                  >
                    <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
                    <span>Catat Pupuk</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBlockError('');
                      setShowAddBlockModal(true);
                    }}
                    className="min-h-[44px] px-1.5 sm:px-3.5 py-2 rounded-xl border border-tp-border-strong bg-tp-surface/90 hover:bg-tp-note-hover text-[11px] sm:text-sm font-bold text-tp-ink flex items-center justify-center gap-1 whitespace-nowrap truncate genz-pressable"
                  >
                    <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
                    <span>Petak Baru</span>
                  </button>
                  {onOpenProfile && (
                    <button
                      type="button"
                      onClick={onOpenProfile}
                      className="min-h-[44px] px-1.5 sm:px-3.5 py-2 rounded-xl border border-tp-border bg-tp-note/90 hover:bg-tp-note-hover text-[11px] sm:text-sm font-semibold text-tp-ink flex items-center justify-center gap-1 whitespace-nowrap truncate genz-pressable"
                    >
                      <Pencil className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Edit Petak</span>
                    </button>
                  )}
                </div>
              </div>
              </div>
            </section>

            <section className="lg:col-span-5 min-w-0 genz-surface genz-top-card-bg p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-tp-muted truncate">
                    Kepatuhan Hara · MT {selectedSeason}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowBlockSpecs((v) => !v)}
                    aria-expanded={showBlockSpecs}
                    className="min-h-[34px] px-2.5 rounded-xl bg-tp-note border border-tp-border hover:bg-tp-note-hover text-[11px] font-bold text-tp-ink inline-flex items-center gap-1 whitespace-nowrap shrink-0 genz-pressable"
                  >
                    <span>{showBlockSpecs ? 'Ringkas' : 'Detail Lahan'}</span>
                    {showBlockSpecs ? (
                      <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>

                <div className="flex items-baseline justify-between gap-2">
                  <div className="font-mono text-3xl sm:text-[36px] font-bold text-tp-primary-text tabular-nums leading-none">
                    {seasonalElementalCompliance.overallPct}%
                  </div>
                  <div className="text-xs text-tp-muted tabular-nums text-right">
                    {blockFerts.length} aplikasi tercatat
                  </div>
                </div>

                <div className="space-y-2.5 pt-1">
                  {[
                    {
                      label: 'Nitrogen (N)',
                      pct: seasonalElementalCompliance.nPct,
                      applied: seasonalElementalCompliance.appliedN,
                      target: seasonalElementalCompliance.targetN,
                    },
                    {
                      label: 'Fosfat (P₂O₅)',
                      pct: seasonalElementalCompliance.pPct,
                      applied: seasonalElementalCompliance.appliedP,
                      target: seasonalElementalCompliance.targetP,
                    },
                    {
                      label: 'Kalium (K₂O)',
                      pct: seasonalElementalCompliance.kPct,
                      applied: seasonalElementalCompliance.appliedK,
                      target: seasonalElementalCompliance.targetK,
                    },
                  ].map((item) => (
                    <div key={item.label} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] tabular-nums">
                        <span className="font-semibold text-tp-ink">{item.label}</span>
                        <span className="font-mono text-tp-muted">
                          {item.applied}/{item.target} kg · {item.pct}%
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-tp-note-hover overflow-hidden">
                        <div
                          className="h-full rounded-full bg-tp-primary transition-all"
                          style={{ width: `${item.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-tp-border/70 flex items-center justify-between gap-2 text-[11px]">
                <span className="text-tp-muted truncate">
                  {activeVariety.name} · {activeVariety.harvestDaysRange}
                </span>
                <span className="font-mono text-tp-muted tabular-nums shrink-0">
                  {block.center_lat !== null && block.center_lng !== null
                    ? `${block.center_lat.toFixed(2)}, ${block.center_lng.toFixed(2)}`
                    : 'Tanpa GPS'}
                </span>
              </div>
            </section>
          </div>

          {showBlockSpecs && (
            <section className="genz-surface p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs sm:text-sm [&>div]:min-w-0">
                <div>
                  <div className="text-[11px] text-tp-muted">Luas &amp; Populasi</div>
                  <div className="font-bold text-tp-ink tabular-nums mt-0.5 break-words">
                    {block.area_ha} ha · {block.total_plants.toLocaleString('id-ID')} tan
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-tp-muted">Jarak Tanam</div>
                  <div className="font-bold text-tp-ink tabular-nums mt-0.5 break-words">
                    {PLANTING_SPACING_PRESETS[block.planting_spacing]?.label ?? block.planting_spacing}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-tp-muted">Tanam / Fase</div>
                  <div className="font-bold text-tp-ink tabular-nums mt-0.5 break-words">
                    {block.planting_date} · {plan.phaseLabel}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-tp-muted">Tanah &amp; Topografi</div>
                  <div className="font-bold text-tp-ink mt-0.5 break-words">
                    {SOIL_LABELS[block.soil_type]} · {TOPO_LABELS[block.topography]}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-tp-muted">Varietas &amp; Benih</div>
                  <div className="font-bold text-tp-ink mt-0.5 break-words">
                    {block.variety_name || activeVariety.name} ·{' '}
                    {block.seed_status === 'certified' ? 'Bersertifikat' : 'Turunan (75%)'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-tp-muted">Koordinat GPS</div>
                  <div className="font-mono text-xs font-semibold text-tp-ink mt-0.5 tabular-nums truncate">
                    {block.center_lat !== null && block.center_lng !== null
                      ? `${block.center_lat.toFixed(4)}, ${block.center_lng.toFixed(4)}`
                      : 'Belum direkam'}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-tp-border/70 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-tp-primary-text min-w-0">
                    <Sprout className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      Profil Varietas: {activeVariety.name} · {activeVariety.harvestDaysRange}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowVarietyProfile((v) => !v)}
                    className="text-xs font-bold text-tp-primary-text underline whitespace-nowrap shrink-0"
                  >
                    {showVarietyProfile ? 'Tutup' : 'Keunggulan'}
                  </button>
                </div>
                {showVarietyProfile && (
                  <div className="space-y-2.5 text-xs pt-1">
                    <div className="text-tp-muted">
                      <strong className="text-tp-ink">Produsen:</strong> {activeVariety.producer} ·{' '}
                      <strong className="text-tp-ink">Lahan:</strong> {activeVariety.recommendedLand}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="rounded-xl bg-tp-note/70 p-3.5 space-y-1">
                        <div className="text-[11px] font-bold text-tp-primary-text">Keunggulan</div>
                        <ul className="list-disc list-inside space-y-1 text-tp-ink">
                          {activeVariety.strengths.map((s, idx) => (
                            <li key={idx}>{s}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-xl bg-tp-note/70 p-3.5 space-y-1">
                        <div className="text-[11px] font-bold text-tp-accent-text">Kelemahan &amp; Risiko</div>
                        <ul className="list-disc list-inside space-y-1 text-tp-ink">
                          {activeVariety.weaknesses.map((w, idx) => (
                            <li key={idx}>{w}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}
        </>
      ) : (
        <>
          <section
            className={
              isSenja
                ? 'relative overflow-hidden rounded-2xl border border-tp-border bg-tp-surface senja-hero-mesh p-5 sm:p-6'
                : isLadang
                  ? 'relative overflow-hidden rounded-2xl border border-tp-border bg-tp-surface ladang-hero-mesh p-4 sm:p-5'
                  : 'flex flex-col sm:flex-row sm:items-center justify-between gap-3'
            }
          >
            {(isLadang || isSenja) && (
              <>
                <img
                  src={isSenja ? senjaLahanImg : '/assets/aistudio/IMG_4723_25b46ebd.webp'}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className={`pointer-events-none select-none absolute inset-0 w-full h-full object-cover opacity-100 ${
                    isSenja ? 'object-[right_68%]' : 'object-[center_52%]'
                  }`}
                />
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 ${
                    isSenja ? 'senja-hero-scrim' : 'ladang-hero-scrim'
                  }`}
                />
              </>
            )}
            <div
              className={
                isLadang || isSenja
                  ? 'relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full'
                  : 'contents'
              }
            >
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-extrabold text-tp-ink">
                Lahan Jagung &amp; Pemupukan Presisi
              </h1>
              <p className="text-xs sm:text-sm text-tp-muted mt-0.5">
                Fase HST, matriks Balitsereal, kalkulator kios &amp; catatan pemupukan
              </p>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto shrink-0">
              <button
                type="button"
                onClick={() => {
                  setBlockError('');
                  setShowAddBlockModal(true);
                }}
                className={`min-h-[44px] px-3 sm:px-4 py-2 rounded-xl border border-tp-border-strong hover:bg-tp-note-hover text-xs sm:text-sm font-bold text-tp-ink flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                  isLadang || isSenja ? 'bg-tp-surface/95' : 'bg-tp-surface'
                }`}
              >
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="sm:hidden">Petak Baru</span>
                <span className="hidden sm:inline">Tambah Petak Baru</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (showFertForm && !editingFertId) {
                    setShowFertForm(false);
                  } else {
                    handleOpenNewFertForm();
                  }
                }}
                className="min-h-[44px] px-3 sm:px-4 py-2 rounded-xl bg-tp-primary hover:bg-tp-primary-hover text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Catat Pupuk</span>
              </button>
            </div>
            </div>
          </section>

          <section className="bg-tp-surface rounded-2xl border border-tp-border p-3.5 sm:p-5 space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-[11px] sm:text-xs font-semibold text-tp-muted flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                  <span>{block.farmer_name}</span>
                  <span aria-hidden="true">·</span>
                  <span>{block.village_name}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{block.farmer_group_code}</span>
                </div>
                <div className="flex flex-wrap items-baseline justify-between gap-2 mt-0.5">
                  <h2 className="text-lg sm:text-xl font-extrabold text-tp-ink break-words">
                    {block.block_name}
                  </h2>
                  <div className="flex items-center gap-2 text-xs font-extrabold tabular-nums md:hidden">
                    <span className="text-tp-primary-text">
                      {plan.landClass} · {plan.hstDays} HST
                    </span>
                    <span className="text-tp-muted">·</span>
                    <span className="text-tp-primary-text">
                      Target {plan.targetDryGrainTonHa.toFixed(1)} t/ha
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between md:justify-end gap-2 sm:gap-4">
                <div className="flex items-center gap-2">
                  {onOpenProfile && (
                    <button
                      type="button"
                      onClick={onOpenProfile}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl border border-tp-border-strong bg-tp-surface hover:bg-tp-primary-soft text-xs font-bold text-tp-primary-text flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Edit Petak</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowBlockSpecs((v) => !v)}
                    aria-expanded={showBlockSpecs}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl border border-tp-border bg-tp-note hover:bg-tp-note-hover text-xs font-bold text-tp-ink inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <span>{showBlockSpecs ? 'Ringkas' : 'Detail Lahan'}</span>
                    {showBlockSpecs ? (
                      <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
                <div className="hidden md:block text-right">
                  <div className="text-[11px] font-semibold text-tp-muted">Kelas &amp; Fase</div>
                  <div className="text-lg font-extrabold text-tp-primary-text tabular-nums">
                    {plan.landClass} · {plan.hstDays} HST
                  </div>
                </div>
                <div className="hidden md:block h-9 w-px bg-tp-border shrink-0" />
                <div className="hidden md:block text-right">
                  <div className="text-[11px] font-semibold text-tp-muted">Target Pipilan 14%</div>
                  <div className="text-xl font-extrabold text-tp-primary-text tabular-nums whitespace-nowrap">
                    {plan.targetDryGrainTonHa.toFixed(1)}{' '}
                    <span className="text-xs font-bold">t/ha</span>
                  </div>
                </div>
              </div>
            </div>

            {showBlockSpecs && (
              <div className="pt-3 border-t border-tp-border space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3 text-xs sm:text-sm [&>div]:min-w-0">
                  <div>
                    <div className="text-[11px] text-tp-muted">Luas &amp; Populasi</div>
                    <div className="font-bold text-tp-ink tabular-nums mt-0.5 break-words">
                      {block.area_ha} ha · {block.total_plants.toLocaleString('id-ID')} tan
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-tp-muted">Jarak Tanam</div>
                    <div className="font-bold text-tp-ink tabular-nums mt-0.5 break-words">
                      {PLANTING_SPACING_PRESETS[block.planting_spacing]?.label ?? block.planting_spacing}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-tp-muted">Tanam / Fase</div>
                    <div className="font-bold text-tp-ink tabular-nums mt-0.5 break-words">
                      {block.planting_date} · {plan.phaseLabel}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-tp-muted">Tanah &amp; Topografi</div>
                    <div className="font-bold text-tp-ink mt-0.5 break-words">
                      {SOIL_LABELS[block.soil_type]} · {TOPO_LABELS[block.topography]}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-tp-muted">Varietas &amp; Benih</div>
                    <div className="font-bold text-tp-ink mt-0.5 break-words">
                      {block.variety_name || activeVariety.name} ·{' '}
                      {block.seed_status === 'certified' ? 'Bersertifikat' : 'Turunan (75%)'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-tp-muted">Koordinat GPS</div>
                    <div className="font-mono text-xs font-semibold text-tp-ink mt-0.5 tabular-nums truncate">
                      {block.center_lat !== null && block.center_lng !== null
                        ? `${block.center_lat.toFixed(4)}, ${block.center_lng.toFixed(4)}`
                        : 'Belum direkam'}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl bg-tp-note border border-tp-border p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-tp-primary-text min-w-0">
                      <Sprout className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {activeVariety.name} · {activeVariety.harvestDaysRange}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowVarietyProfile((v) => !v)}
                      className="text-[11px] font-bold text-tp-primary-text underline whitespace-nowrap shrink-0"
                    >
                      {showVarietyProfile ? 'Tutup' : 'Keunggulan'}
                    </button>
                  </div>
                  {showVarietyProfile && (
                    <div className="pt-2 border-t border-tp-border space-y-2 text-xs">
                      <div className="text-tp-muted">
                        <strong className="text-tp-ink">Produsen:</strong> {activeVariety.producer} ·{' '}
                        <strong className="text-tp-ink">Lahan:</strong> {activeVariety.recommendedLand}
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        <div className="rounded-lg bg-tp-surface border border-tp-border p-3 space-y-1">
                          <div className="text-[11px] font-extrabold uppercase text-tp-primary-text">Keunggulan</div>
                          <ul className="list-disc list-inside space-y-1 text-tp-ink">
                            {activeVariety.strengths.map((s, idx) => (
                              <li key={idx}>{s}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="rounded-lg bg-tp-surface border border-tp-border p-3 space-y-1">
                          <div className="text-[11px] font-extrabold uppercase text-tp-accent-icon">Kelemahan &amp; Risiko</div>
                          <ul className="list-disc list-inside space-y-1 text-tp-ink">
                            {activeVariety.weaknesses.map((w, idx) => (
                              <li key={idx}>{w}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </>
      )}

      {plan.isHypotheticalBlanket && (
        <div className="rounded-2xl border border-tp-accent-border bg-tp-accent-soft p-4 flex items-start gap-3 text-tp-accent-text">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <div className="text-sm font-extrabold">
              Rekomendasi Konservatif — Benih Non-Sertifikat (75%)
            </div>
            <p className="text-xs sm:text-sm mt-0.5">
              Karena petak menggunakan benih turunan/non-sertifikat, dosis pupuk dan target hasil dikalibrasi 75% untuk mencegah pemborosan biaya.
            </p>
          </div>
        </div>
      )}

      {/* Mode Profesional: Collapsible BWD + PUTK + Ear-Leaf Calibration */}
      {farmerMode === 'profesional' && (
        <section className="bg-tp-surface rounded-2xl border border-tp-border overflow-hidden">
          <button
            type="button"
            onClick={() => setShowLabCalibration((v) => !v)}
            aria-expanded={showLabCalibration}
            className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-2 bg-tp-note hover:bg-tp-note text-left transition-colors"
          >
            <div className="flex items-center gap-2 min-w-0">
              <FlaskConical className="w-4 h-4 text-tp-primary-text shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-bold text-tp-ink truncate">
                  Kalibrasi BWD, PUTK &amp; Daun Tongkol (Mode Pakar)
                </h2>
                <p className="text-[11px] text-tp-muted tabular-nums truncate">
                  BWD: {labBwd || '—'} · pH PUTK: {labPh || '—'} · N:{labN || '—'}% P:{labP || '—'}% K:{labK || '—'}%
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-bold text-tp-primary-text shrink-0">
              <span className="hidden sm:inline">{showLabCalibration ? 'Tutup' : 'Ubah'}</span>
              {showLabCalibration ? (
                <ChevronUp className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              )}
            </span>
          </button>

          {showLabCalibration && (
          <div className="p-4 sm:p-5 border-t border-tp-border space-y-4">
          <form onSubmit={handleSaveLab} noValidate className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 items-end">
            <div>
              <label htmlFor="lab-bwd" className="block text-xs font-bold text-tp-ink mb-1">
                Skor BWD
              </label>
              <input
                id="lab-bwd"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={labBwd}
                onChange={(e) => setLabBwd(sanitizeNumericInput(e.target.value, { allowDecimal: true }))}
                className="w-full min-h-[44px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-tp-ink text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="lab-ph" className="block text-xs font-bold text-tp-ink mb-1">
                PUTK pH Tanah
              </label>
              <input
                id="lab-ph"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={labPh}
                onChange={(e) => setLabPh(sanitizeNumericInput(e.target.value, { allowDecimal: true }))}
                className="w-full min-h-[44px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-tp-ink text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="lab-n" className="block text-xs font-bold text-tp-ink mb-1">
                Ear Leaf N (%)
              </label>
              <input
                id="lab-n"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={labN}
                onChange={(e) => setLabN(sanitizeNumericInput(e.target.value, { allowDecimal: true }))}
                className="w-full min-h-[44px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-tp-ink text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="lab-p" className="block text-xs font-bold text-tp-ink mb-1">
                Ear Leaf P (%)
              </label>
              <input
                id="lab-p"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={labP}
                onChange={(e) => setLabP(sanitizeNumericInput(e.target.value, { allowDecimal: true }))}
                className="w-full min-h-[44px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-tp-ink text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="lab-k" className="block text-xs font-bold text-tp-ink mb-1">
                Ear Leaf K (%)
              </label>
              <input
                id="lab-k"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={labK}
                onChange={(e) => setLabK(sanitizeNumericInput(e.target.value, { allowDecimal: true }))}
                className="w-full min-h-[44px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-tp-ink text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="lab-mg" className="block text-xs font-bold text-tp-ink mb-1">
                Ear Leaf Mg (%)
              </label>
              <input
                id="lab-mg"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={labMg}
                onChange={(e) => setLabMg(sanitizeNumericInput(e.target.value, { allowDecimal: true }))}
                className="w-full min-h-[44px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-tp-ink text-sm font-semibold tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="col-span-2 sm:col-span-2 lg:col-span-1 min-h-[44px] px-4 py-2 rounded-xl bg-tp-primary hover:bg-tp-primary-hover text-white text-sm font-bold transition-colors"
            >
              Terapkan Kalibrasi
            </button>
          </form>

          {labError && (
            <div role="alert" className="p-3 rounded-xl bg-tp-danger-soft text-tp-danger-text text-xs font-semibold">
              {labError}
            </div>
          )}

          {labSavedNotice && (
            <div className="text-xs font-bold text-tp-primary-text">
              Data BWD, PUTK, dan Daun Tongkol tersimpan; matriks dosis telah dikalibrasi ulang.
            </div>
          )}

          {plan.antagonismAlerts.map((alert, i) => (
            <div
              key={i}
              className="p-3.5 rounded-xl bg-tp-danger-soft border border-tp-danger-border text-sm font-semibold text-tp-danger-text"
            >
              {alert}
            </div>
          ))}

          {plan.labAdjustmentNotes.length > 0 && (
            <ul className="space-y-1 text-xs text-tp-muted list-disc list-inside">
              {plan.labAdjustmentNotes.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          )}
          </div>
          )}
        </section>
      )}

      {/* Fertilization Log Form */}
      {showFertForm && (
        <section
          ref={fertFormRef}
          className="bg-tp-surface rounded-2xl border border-tp-primary-border p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-tp-ink">
                {editingFertId
                  ? 'Edit Catatan Realisasi Pemupukan'
                  : 'Catat Realisasi Pemupukan Petak'}
              </h2>
              <p className="text-xs text-tp-muted">
                Tercatat pada Siklus Berjalan: <strong className="text-tp-ink">Musim Tanam ke-{activeSeason}</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowFertForm(false);
                setEditingFertId(null);
              }}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-tp-muted hover:bg-tp-note shrink-0"
              aria-label="Tutup form catat pemupukan"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSaveFertilization} noValidate className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label htmlFor="fert-date" className="block text-xs font-bold text-tp-ink mb-1">
                  Tanggal Aplikasi
                </label>
                <input
                  id="fert-date"
                  type="date"
                  value={fertDate}
                  onChange={(e) => {
                    setFertDate(e.target.value);
                    setRiskConfirmed(false);
                  }}
                  required
                  className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-tp-ink text-sm tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="fert-type" className="block text-xs font-bold text-tp-ink mb-1">
                  Jenis Pupuk
                </label>
                <select
                  id="fert-type"
                  value={isCustomFertType ? CUSTOM_OPTION_VALUE : fertType}
                  onChange={(e) => {
                    if (e.target.value === CUSTOM_OPTION_VALUE) {
                      setIsCustomFertType(true);
                    } else {
                      setIsCustomFertType(false);
                      setFertType(e.target.value as FertilizerType);
                    }
                    setRiskConfirmed(false);
                  }}
                  className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-tp-ink text-sm font-semibold"
                >
                  {Object.entries(FERTILIZER_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                  <option value={CUSTOM_OPTION_VALUE}>
                    Lainnya (Pupuk organik / merek / kemasan lain)...
                  </option>
                </select>
                {isCustomFertType && (
                  <div className="mt-2 rounded-xl border border-tp-primary-border bg-tp-note p-3 space-y-2">
                    <div>
                      <label htmlFor="fert-custom-name" className="block text-[11px] font-bold text-tp-primary-text mb-1">
                        Nama Pupuk Aktual
                      </label>
                      <input
                        id="fert-custom-name"
                        type="text"
                        maxLength={80}
                        placeholder="Contoh: Pupuk Kandang Sapi / Petroganik / NPK 12-12-17"
                        value={customFertName}
                        onChange={(e) => setCustomFertName(e.target.value)}
                        className="w-full min-h-[42px] px-3 rounded-lg border border-tp-border-strong bg-tp-surface text-xs font-semibold text-tp-ink"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label htmlFor="fert-custom-sack" className="block text-[10px] font-semibold text-tp-muted mb-1">
                          Berat per Sak/Kemasan (kg)
                        </label>
                        <input
                          id="fert-custom-sack"
                          type="text"
                          inputMode="decimal"
                          autoComplete="off"
                          value={customSackKgStr}
                          onChange={(e) =>
                            setCustomSackKgStr(sanitizeNumericInput(e.target.value, { allowDecimal: true }))
                          }
                          className="w-full min-h-[40px] px-2.5 rounded-lg border border-tp-border-strong bg-tp-surface text-xs font-bold tabular-nums text-tp-ink"
                        />
                      </div>
                      <div>
                        <label htmlFor="fert-custom-base" className="block text-[10px] font-semibold text-tp-muted mb-1">
                          Acuan Kelompok Hara
                        </label>
                        <select
                          id="fert-custom-base"
                          value={fertType}
                          onChange={(e) => setFertType(e.target.value as FertilizerType)}
                          className="w-full min-h-[40px] px-2.5 rounded-lg border border-tp-border-strong bg-tp-surface text-xs font-semibold text-tp-ink"
                        >
                          {Object.entries(FERTILIZER_LABELS).map(([k, label]) => (
                            <option key={k} value={k}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="fert-sacks" className="block text-xs font-bold text-tp-ink mb-1">
                  Jumlah Sak ({sackWeight} kg/sak)
                </label>
                <input
                  id="fert-sacks"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="Contoh: 2.5"
                  value={fertSacks}
                  onChange={(e) =>
                    setFertSacks(sanitizeNumericInput(e.target.value, { allowDecimal: true }))
                  }
                  className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-tp-ink text-sm font-bold tabular-nums"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label htmlFor="fert-actual-cost" className="block text-xs font-bold text-tp-ink">
                    Harga Beli Pupuk Riil di Kios (Rp)
                  </label>
                  {isCustomCost && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomCost(false);
                        setFertActualCostStr(String(fertEstCost));
                      }}
                      className="text-[11px] font-bold text-tp-primary-text underline flex items-center gap-0.5 shrink-0"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>Reset Estimasi</span>
                    </button>
                  )}
                </div>
                <input
                  id="fert-actual-cost"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="Contoh: 225000"
                  value={fertActualCostStr}
                  onChange={(e) => {
                    setIsCustomCost(true);
                    setFertActualCostStr(
                      sanitizeNumericInput(e.target.value, { allowDecimal: true })
                    );
                  }}
                  className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-tp-ink text-sm font-bold tabular-nums"
                />
                <div className="text-[11px] text-tp-muted mt-1 tabular-nums">
                  {isCustomCost
                    ? `Harga riil kios (estimasi standar: ${formatIdr(fertEstCost)})`
                    : `Auto-estimasi (@ ${formatIdr(ESTIMATED_PRICE_PER_KG_IDR[fertType])}/kg); ubah sesuai nota e-RDKK/non-subsidi`}
                </div>
              </div>

              <div>
                <label htmlFor="fert-labor" className="block text-xs font-bold text-tp-ink mb-1">
                  Upah Tugal/Tabur (Rp)
                </label>
                <input
                  id="fert-labor"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="Contoh: 200000"
                  value={fertLaborCost}
                  onChange={(e) =>
                    setFertLaborCost(
                      sanitizeNumericInput(e.target.value, { allowDecimal: true })
                    )
                  }
                  className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-tp-ink text-sm font-semibold tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="fert-phase" className="block text-xs font-bold text-tp-ink mb-1">
                  Tahap Jadwal (HST)
                </label>
                <select
                  id="fert-phase"
                  value={isCustomFertPhase ? CUSTOM_OPTION_VALUE : fertSplitPhase}
                  onChange={(e) => {
                    if (e.target.value === CUSTOM_OPTION_VALUE) {
                      setIsCustomFertPhase(true);
                    } else {
                      setIsCustomFertPhase(false);
                      setFertSplitPhase(e.target.value);
                    }
                  }}
                  className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-tp-ink text-sm"
                >
                  {plan.scheduleLabels.map((lbl) => (
                    <option key={lbl} value={lbl}>
                      {lbl}
                    </option>
                  ))}
                  {!plan.scheduleLabels.includes(fertSplitPhase) && fertSplitPhase && !isCustomFertPhase && (
                    <option value={fertSplitPhase}>{fertSplitPhase}</option>
                  )}
                  <option value={CUSTOM_OPTION_VALUE}>
                    Lainnya (Input tahap / HST manual)...
                  </option>
                </select>
                {isCustomFertPhase && (
                  <input
                    id="fert-phase-custom"
                    type="text"
                    maxLength={100}
                    placeholder="Contoh: Susulan III (50 HST) / Semprot daun 28 HST"
                    value={customFertPhaseText}
                    onChange={(e) => setCustomFertPhaseText(e.target.value)}
                    className="mt-2 w-full min-h-[42px] px-3 rounded-lg border border-tp-primary-border bg-tp-note text-xs font-semibold text-tp-ink"
                  />
                )}
              </div>
            </div>

            <div>
              <label htmlFor="fert-notes" className="block text-xs font-bold text-tp-ink mb-1">
                Catatan Lapangan / Kios (Opsional)
              </label>
              <input
                id="fert-notes"
                type="text"
                value={fertNotes}
                onChange={(e) => setFertNotes(e.target.value)}
                placeholder="Mis. Pupuk subsidi e-RDKK Kios Makmur, diaplikasikan tugal pagi hari"
                className="w-full min-h-[44px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-tp-ink placeholder:text-tp-muted/70 text-sm"
              />
            </div>

            <div className="p-3 rounded-xl bg-tp-note border border-tp-border text-xs text-tp-muted flex flex-wrap gap-4 tabular-nums">
              <span>
                Total Berat: <strong className="text-tp-ink">{fertTotalKg} kg</strong>
              </span>
              <span>
                Biaya Pupuk Dicatat: <strong className="text-tp-ink">{formatIdr(fertCostToSave)}</strong>
              </span>
              <span>Otomatis disinkronkan ke Buku Kas</span>
            </div>

            {/* Active Weather Gatekeeper Warning */}
            {weatherRequiresConfirm && (
              <div
                role="alert"
                className={`p-4 rounded-xl border space-y-3 ${
                  weather.status === 'HEAVY_RAIN' || weatherAdvisory.hasHeavyRain48h
                    ? 'bg-tp-danger-soft border-tp-danger-border text-tp-danger-text'
                    : 'bg-tp-accent-soft border-tp-accent-border text-tp-accent-text'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {weather.status === 'HEAVY_RAIN' || weatherAdvisory.hasHeavyRain48h ? (
                    <CloudRain className="w-6 h-6 shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <Sun className="w-6 h-6 shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                  <div>
                    <div className="text-sm font-extrabold">
                      {weather.status === 'HEAVY_RAIN'
                        ? `WEATHER GATEKEEPER · HUJAN LEBAT (${weather.rainfall_7d_mm} mm / 7 Hari)`
                        : weatherAdvisory.hasHeavyRain48h
                          ? `WEATHER GATEKEEPER · PRAKIRAAN HUJAN LEBAT 48 JAM (${weatherAdvisory.forecast48hMm} mm)`
                          : `WEATHER GATEKEEPER · KEMARAU KERING (${weather.dry_days_consecutive} Hari Tanpa Hujan)`}
                    </div>
                    <p className="text-xs sm:text-sm mt-1">
                      {weather.status === 'HEAVY_RAIN'
                        ? 'Risiko tinggi pencucian Nitrogen & Kalium (runoff >30%). Disarankan menunda penaburan di lahan terbuka hingga hujan mereda.'
                        : weatherAdvisory.hasHeavyRain48h
                          ? weatherAdvisory.fertilizer48hWarning
                          : 'Tanah sangat kering: butiran Urea/NPK sulit larut dan rawan penguapan amonia. Lakukan tugal & tutup tanah atau tunggu hujan/irigasi.'}
                    </p>
                  </div>
                </div>

                <label className="flex items-center gap-2.5 min-h-[48px] p-2.5 rounded-lg bg-tp-surface border border-current/40 cursor-pointer text-xs font-bold text-tp-ink">
                  <input
                    type="checkbox"
                    checked={weatherRiskConfirmed}
                    onChange={(e) => setWeatherRiskConfirmed(e.target.checked)}
                    className="w-5 h-5 accent-tp-accent shrink-0"
                  />
                  <span>
                    Saya sudah mengecek kondisi kelembapan &amp; prakiraan hujan langsung di petak (tugal tertutup/irigasi) dan tetap mencatat pemupukan ini.
                  </span>
                </label>
              </div>
            )}

            {incompatWarning.hasConflict && (
              <div
                role="alert"
                className="p-4 rounded-xl bg-tp-danger-soft border border-tp-danger-border text-tp-danger-text space-y-3"
              >
                <div className="flex items-start gap-2.5">
                  <ShieldAlert className="w-6 h-6 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="text-sm font-extrabold">
                      {incompatWarning.riskLevel === 'HIGH_BLOCK'
                        ? 'HIGH_BLOCK · PERINGATAN KERAS INKOMPATIBILITAS PUPUK (JEDA < 21 HARI)'
                        : 'MEDIUM_WARN · PERINGATAN INKOMPATIBILITAS PUPUK (JEDA < 14 HARI)'}
                    </div>
                    <p className="text-sm mt-1">{incompatWarning.summary}</p>
                    <p className="text-xs mt-1">
                      Aturan Jeda Kimiawi: Dolomit–Urea/ZA/NPK wajib minimal 21 hari (HIGH_BLOCK); Dolomit–SP-36/TSP wajib minimal 14 hari (MEDIUM_WARN).
                    </p>
                  </div>
                </div>

                <label className="flex items-center gap-2.5 min-h-[48px] p-2.5 rounded-lg bg-tp-surface border border-tp-danger-border cursor-pointer text-xs font-bold text-tp-ink">
                  <input
                    type="checkbox"
                    checked={riskConfirmed}
                    onChange={(e) => setRiskConfirmed(e.target.checked)}
                    className="w-5 h-5 accent-tp-danger shrink-0"
                  />
                  <span>
                    Saya memahami risiko volatilisasi NH₃ / fiksasi fosfat (&lt;{' '}
                    {incompatWarning.requiredMinGapDays ?? 14} hari) dan tetap ingin mencatat aplikasi ini.
                  </span>
                </label>
              </div>
            )}

            {(incompatWarning.noPhysicalMixNotices?.length ?? 0) > 0 && (
              <div className="p-3.5 rounded-xl bg-tp-accent-soft border border-tp-accent-border text-tp-accent-text text-xs space-y-1">
                <div className="font-extrabold">NO_PHYSICAL_MIX · Larangan Pencampuran Kering</div>
                {incompatWarning.noPhysicalMixNotices.map((msg, i) => (
                  <p key={i}>{msg}</p>
                ))}
              </div>
            )}

            {fertError && (
              <div role="alert" className="p-3 rounded-xl bg-tp-danger-soft text-tp-danger-text text-sm font-semibold">
                {fertError}
              </div>
            )}

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowFertForm(false);
                  setEditingFertId(null);
                }}
                className="min-h-[48px] px-4 py-2 rounded-xl border border-tp-border-strong text-sm font-semibold text-tp-ink hover:bg-tp-note"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={
                  (incompatWarning.hasConflict && !riskConfirmed) ||
                  (weatherRequiresConfirm && !weatherRiskConfirmed)
                }
                className={`min-h-[48px] px-5 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition-colors ${
                  (incompatWarning.hasConflict && !riskConfirmed) ||
                  (weatherRequiresConfirm && !weatherRiskConfirmed)
                    ? 'bg-tp-border text-tp-muted cursor-not-allowed'
                    : 'bg-tp-primary hover:bg-tp-primary-hover text-white'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>{editingFertId ? 'Simpan Perubahan' : 'Simpan Pemupukan'}</span>
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Sub-bagian Lahan dan Pupuk Jagung"
          className={`grid grid-cols-2 sm:flex sm:flex-wrap lg:flex-nowrap w-full lg:w-auto gap-1 self-start p-1 border ${
            isGenZMalam
              ? 'bg-tp-surface border-tp-border rounded-2xl p-1.5'
              : 'bg-tp-surface border-tp-border-strong rounded-xl'
          }`}
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeKebunTab === 'dual_mode'}
            onClick={() => setActiveKebunTab('dual_mode')}
            className={`min-h-[44px] px-2.5 sm:px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors ${
              isGenZMalam ? 'genz-pressable' : ''
            } ${
              activeKebunTab === 'dual_mode'
                ? 'bg-tp-primary text-white'
                : 'text-tp-muted hover:text-tp-ink hover:bg-tp-note'
            }`}
          >
            {isGenZMalam ? (
              <>
                <span className="sm:hidden">Rekomendasi</span>
                <span className="hidden sm:inline">Rekomendasi Dual-Mode</span>
              </>
            ) : (
              'Rekomendasi Dual-Mode'
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeKebunTab === 'pmh_kios'}
            onClick={() => setActiveKebunTab('pmh_kios')}
            className={`min-h-[44px] px-2.5 sm:px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors ${
              isGenZMalam ? 'genz-pressable' : ''
            } ${
              activeKebunTab === 'pmh_kios'
                ? 'bg-tp-primary text-white'
                : 'text-tp-muted hover:text-tp-ink hover:bg-tp-note'
            }`}
          >
            {isGenZMalam ? (
              <>
                <span className="sm:hidden">Balitsereal &amp; Kios</span>
                <span className="hidden sm:inline">Matriks Balitsereal &amp; Kios</span>
              </>
            ) : (
              'Matriks Balitsereal & Kios'
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeKebunTab === 'rab'}
            onClick={() => setActiveKebunTab('rab')}
            className={`min-h-[44px] px-2.5 sm:px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors ${
              isGenZMalam ? 'genz-pressable' : ''
            } ${
              activeKebunTab === 'rab'
                ? 'bg-tp-primary text-white'
                : 'text-tp-muted hover:text-tp-ink hover:bg-tp-note'
            }`}
          >
            {isGenZMalam ? (
              <>
                <span className="sm:hidden">RAB &amp; Benih</span>
                <span className="hidden sm:inline">Estimasi RAB &amp; Benih</span>
              </>
            ) : (
              'Estimasi RAB & Benih'
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeKebunTab === 'riwayat'}
            onClick={() => setActiveKebunTab('riwayat')}
            className={`min-h-[44px] px-2.5 sm:px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 tabular-nums transition-colors ${
              isGenZMalam ? 'genz-pressable' : ''
            } ${
              activeKebunTab === 'riwayat'
                ? 'bg-tp-primary text-white'
                : 'text-tp-muted hover:text-tp-ink hover:bg-tp-note'
            }`}
          >
            {isGenZMalam ? (
              <>
                <span className="sm:hidden">Riwayat ({blockFerts.length})</span>
                <span className="hidden sm:inline">Riwayat Pupuk ({blockFerts.length})</span>
              </>
            ) : (
              `Riwayat Pupuk (${blockFerts.length})`
            )}
          </button>
        </div>

        {fertSavedNotice && (
          <div className="text-xs font-bold text-tp-primary-text flex items-start sm:items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <span className="break-words">{fertSavedNotice}</span>
          </div>
        )}
      </div>

      {activeKebunTab === 'dual_mode' && (
        <DualModeFertilizerSection
          block={block}
          farmerMode={farmerMode}
          genZStyle={isGenZMalam}
          onQuickLogFertilizer={handlePrefillFertilization}
        />
      )}

      {activeKebunTab === 'rab' && (
        <RabEstimatorCard block={block} plan={plan} genZStyle={isGenZMalam} />
      )}

      {/* Tab 2: Balitsereal Dose Matrix & Kiosk Converter */}
      {activeKebunTab === 'pmh_kios' && (
        <div className="space-y-6">
          <section className="bg-tp-surface rounded-2xl border border-tp-border overflow-hidden">
            <div className="px-4 sm:px-5 py-4 border-b border-tp-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold text-tp-ink">
                  Matriks Dosis Rekomendasi Balitsereal ({plan.splitsPerSeason}× Split/Musim)
                </h2>
                <p className="text-xs text-tp-muted mt-0.5 break-words">{plan.splitReason}</p>
              </div>
              <div className="text-xs font-bold text-tp-primary-text break-words">
                {plan.scheduleLabels.join(' · ')}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left border-collapse">
                <thead>
                  <tr className="bg-tp-note border-b border-tp-border text-xs font-bold text-tp-muted uppercase">
                    <th className="px-5 py-3">Jenis Pupuk</th>
                    <th className="px-4 py-3 text-right">Dosis/ha/Musim</th>
                    <th className="px-4 py-3 text-right">Per Aplikasi</th>
                    <th className="px-4 py-3 text-right">Total Petak/Musim</th>
                    <th className="px-5 py-3 text-right">Kebutuhan Sak Kios</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-tp-border text-sm">
                  {plan.doses.map((d) => (
                    <tr key={d.type} className="hover:bg-tp-note">
                      <td className="px-5 py-3.5 font-bold text-tp-ink">
                        {d.name}
                        <div className="text-xs font-normal text-tp-muted tabular-nums">
                          Kemasan {d.sackWeightKg} kg/sak
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold text-tp-ink tabular-nums">
                        {d.kgPerHaSeason.toFixed(1)} kg/ha
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-tp-primary-text">
                        {d.kgPerApplication.toFixed(1)} kg ({d.sacksPerApplication} sak)
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold text-tp-ink tabular-nums">
                        {d.kgPerBlockSeason.toLocaleString('id-ID')} kg
                      </td>
                      <td className="px-5 py-3.5 text-right font-extrabold text-tp-primary-text tabular-nums">
                        {d.totalSacksSeason} sak
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Kiosk Converter */}
          <section className="bg-tp-surface rounded-2xl border border-tp-border p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-2 min-w-0">
                <Calculator className="w-5 h-5 text-tp-primary-text shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-bold text-tp-ink">
                    Kalkulator Konversi Pupuk Kios Jagung
                  </h2>
                  <p className="text-xs text-tp-muted">
                    Substitusi setara Urea ↔ ZA / SP-36 ↔ TSP &amp; konversi majemuk Phonska Subsidi vs Non-Subsidi
                  </p>
                </div>
              </div>

              <div className="inline-flex flex-wrap sm:flex-nowrap max-w-full bg-tp-note border border-tp-border-strong rounded-xl p-1 gap-1 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setConverterMode('single')}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                    converterMode === 'single'
                      ? 'bg-tp-primary text-white'
                      : 'text-tp-muted'
                  }`}
                >
                  Substitusi Tunggal
                </button>
                <button
                  type="button"
                  onClick={() => setConverterMode('npk')}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                    converterMode === 'npk'
                      ? 'bg-tp-primary text-white'
                      : 'text-tp-muted'
                  }`}
                >
                  Konversi ke Majemuk NPK
                </button>
              </div>
            </div>

            {converterMode === 'single' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                <div className="space-y-3 min-w-0">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ['UREA_46', 'ZA_21', 'Urea 46% → ZA 21%'],
                        ['ZA_21', 'UREA_46', 'ZA 21% → Urea 46%'],
                        ['SP36_36', 'TSP_46', 'SP-36 → TSP 46%'],
                        ['TSP_46', 'SP36_36', 'TSP 46% → SP-36'],
                      ] as Array<[SingleFertilizerOptionId, SingleFertilizerOptionId, string]>
                    ).map(([src, tgt, label]) => {
                      const active = subSourceId === src && subTargetId === tgt;
                      return (
                        <button
                          key={`${src}-${tgt}`}
                          type="button"
                          onClick={() => {
                            setSubSourceId(src);
                            setSubTargetId(tgt);
                          }}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
                            active
                              ? 'bg-tp-primary text-white border-tp-primary'
                              : 'bg-tp-note text-tp-ink border-tp-border-strong hover:bg-tp-note-hover'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="sub-source" className="block text-xs font-bold text-tp-ink mb-1">
                        Pupuk Tunggal Acuan
                      </label>
                      <select
                        id="sub-source"
                        value={subUseCustomSource ? CUSTOM_OPTION_VALUE : subSourceId}
                        onChange={(e) => {
                          if (e.target.value === CUSTOM_OPTION_VALUE) {
                            setSubUseCustomSource(true);
                          } else {
                            setSubUseCustomSource(false);
                            handleChangeSubSource(e.target.value as SingleFertilizerOptionId);
                          }
                        }}
                        className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm font-semibold text-tp-ink"
                      >
                        {Object.values(SINGLE_FERTILIZER_OPTIONS).map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                        <option value={CUSTOM_OPTION_VALUE}>Lainnya (Input kadar hara manual)...</option>
                      </select>
                      {subUseCustomSource && (
                        <div className="mt-2 grid grid-cols-2 gap-2 p-2.5 rounded-lg border border-tp-primary-border bg-tp-note">
                          <input
                            type="text"
                            placeholder="Nama pupuk asal"
                            value={subCustomSourceName}
                            onChange={(e) => setSubCustomSourceName(e.target.value)}
                            className="col-span-2 min-h-[38px] px-2.5 rounded-md border border-tp-border-strong bg-tp-surface text-xs font-semibold text-tp-ink"
                          />
                          <label className="text-[10px] font-semibold text-tp-muted col-span-2">
                            Kadar Hara Utama (%)
                            <input
                              type="text"
                              inputMode="decimal"
                              value={subCustomSourcePct}
                              onChange={(e) =>
                                setSubCustomSourcePct(sanitizeNumericInput(e.target.value, { allowDecimal: true }))
                              }
                              className="mt-1 w-full min-h-[38px] px-2.5 rounded-md border border-tp-border-strong bg-tp-surface text-xs font-bold tabular-nums text-tp-ink"
                            />
                          </label>
                        </div>
                      )}
                    </div>
                    <div>
                      <label htmlFor="sub-target" className="block text-xs font-bold text-tp-ink mb-1">
                        Pupuk Pengganti ({sourceSpec.nutrientName})
                      </label>
                      <select
                        id="sub-target"
                        value={subUseCustomTarget ? CUSTOM_OPTION_VALUE : subTargetId}
                        onChange={(e) => {
                          if (e.target.value === CUSTOM_OPTION_VALUE) {
                            setSubUseCustomTarget(true);
                          } else {
                            setSubUseCustomTarget(false);
                            setSubTargetId(e.target.value as SingleFertilizerOptionId);
                          }
                        }}
                        className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm font-semibold text-tp-ink"
                      >
                        {compatibleTargets.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                        <option value={CUSTOM_OPTION_VALUE}>Lainnya (Input kadar hara &amp; sak)...</option>
                      </select>
                      {subUseCustomTarget && (
                        <div className="mt-2 grid grid-cols-2 gap-2 p-2.5 rounded-lg border border-tp-primary-border bg-tp-note">
                          <input
                            type="text"
                            placeholder="Nama pupuk pengganti"
                            value={subCustomTargetName}
                            onChange={(e) => setSubCustomTargetName(e.target.value)}
                            className="col-span-2 min-h-[38px] px-2.5 rounded-md border border-tp-border-strong bg-tp-surface text-xs font-semibold text-tp-ink"
                          />
                          <label className="text-[10px] font-semibold text-tp-muted">
                            Hara (%)
                            <input
                              type="text"
                              inputMode="decimal"
                              value={subCustomTargetPct}
                              onChange={(e) =>
                                setSubCustomTargetPct(sanitizeNumericInput(e.target.value, { allowDecimal: true }))
                              }
                              className="mt-1 w-full min-h-[38px] px-2.5 rounded-md border border-tp-border-strong bg-tp-surface text-xs font-bold tabular-nums text-tp-ink"
                            />
                          </label>
                          <label className="text-[10px] font-semibold text-tp-muted">
                            Berat/Sak (kg)
                            <input
                              type="text"
                              inputMode="decimal"
                              value={subCustomTargetSackKg}
                              onChange={(e) =>
                                setSubCustomTargetSackKg(sanitizeNumericInput(e.target.value, { allowDecimal: true }))
                              }
                              className="mt-1 w-full min-h-[38px] px-2.5 rounded-md border border-tp-border-strong bg-tp-surface text-xs font-bold tabular-nums text-tp-ink"
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="sub-kg" className="block text-xs font-bold text-tp-ink mb-1">
                      Jumlah Pupuk Asal (kg)
                    </label>
                    <input
                      id="sub-kg"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="Contoh: 150"
                      value={subSourceKg}
                      onChange={(e) =>
                        setSubSourceKg(sanitizeNumericInput(e.target.value, { allowDecimal: true }))
                      }
                      className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm font-bold text-tp-ink tabular-nums"
                    />
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-tp-note border border-tp-border space-y-2.5 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold uppercase text-tp-muted">
                      Hasil Konversi Setara {singleConvResult.nutrientName}
                    </div>
                    {singleConvResult.isCompatibleGroup && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-tp-primary-soft text-tp-primary-text tabular-nums">
                        Rasio {singleConvResult.equivalenceRatio.toFixed(3)}×
                      </span>
                    )}
                  </div>
                  <div className="text-sm text-tp-muted tabular-nums">
                    Hara murni {singleConvResult.nutrientName}:{' '}
                    <strong className="text-tp-ink">{singleConvResult.pureNutrientKg} kg</strong>
                  </div>
                  <div className="text-xl font-extrabold text-tp-primary-text tabular-nums break-words">
                    {singleConvResult.targetKg.toLocaleString('id-ID')} kg {singleConvResult.targetLabel}
                  </div>
                  <div className="text-sm font-bold text-tp-primary-text tabular-nums">
                    Kebutuhan Kios: {singleConvResult.targetSacks} sak (@ {singleConvResult.sackWeightKg} kg)
                  </div>
                  <p className="text-xs text-tp-muted pt-1 border-t border-tp-border leading-relaxed">
                    {singleConvResult.agronomicNote}
                  </p>
                  {singleConvResult.targetKg > 0 && (
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() =>
                          handlePrefillFertilization({
                            fertilizerType: mapSingleOptionToFertilizerType(subTargetId),
                            totalKg: singleConvResult.targetKg,
                            sourceNote: `Konversi kios ${singleConvResult.targetLabel} (${singleConvResult.targetKg} kg)`,
                          })
                        }
                        className="min-h-[42px] px-4 py-2 rounded-xl bg-tp-primary hover:bg-tp-primary-hover text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Catat {singleConvResult.targetLabel} ke Realisasi</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-end gap-3">
                  <div className="w-full sm:flex-1 sm:min-w-[260px]">
                    <label htmlFor="npk-formula" className="block text-xs font-bold text-tp-ink mb-1">
                      Formula NPK Tersedia di Kios
                    </label>
                    <select
                      id="npk-formula"
                      value={npkUseCustom ? CUSTOM_OPTION_VALUE : npkFormula}
                      onChange={(e) => {
                        if (e.target.value === CUSTOM_OPTION_VALUE) {
                          setNpkUseCustom(true);
                        } else {
                          setNpkUseCustom(false);
                          setNpkFormula(e.target.value as NpkFormulaCode);
                        }
                      }}
                      className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm font-semibold text-tp-ink"
                    >
                      {Object.values(COMPOUND_FORMULA_SPECS).map((cf) => (
                        <option key={cf.id} value={cf.id}>
                          {cf.label}
                        </option>
                      ))}
                      <option value={CUSTOM_OPTION_VALUE}>
                        Lainnya (Input komposisi N-P-K &amp; kemasan manual)...
                      </option>
                    </select>
                    {npkUseCustom && (
                      <div className="mt-2 rounded-xl border border-tp-primary-border bg-tp-note p-3 grid grid-cols-2 sm:grid-cols-5 gap-2">
                        <input
                          type="text"
                          placeholder="Nama NPK kios"
                          value={npkCustomName}
                          onChange={(e) => setNpkCustomName(e.target.value)}
                          className="col-span-2 sm:col-span-5 min-h-[38px] px-2.5 rounded-lg border border-tp-border-strong bg-tp-surface text-xs font-semibold text-tp-ink"
                        />
                        <label className="text-[10px] font-semibold text-tp-muted">
                          N (%)
                          <input type="text" inputMode="decimal" value={npkCustomN} onChange={(e) => setNpkCustomN(sanitizeNumericInput(e.target.value, { allowDecimal: true }))} className="mt-1 w-full min-h-[38px] px-2 rounded-lg border border-tp-border-strong bg-tp-surface text-xs font-bold tabular-nums text-tp-ink" />
                        </label>
                        <label className="text-[10px] font-semibold text-tp-muted">
                          P₂O₅ (%)
                          <input type="text" inputMode="decimal" value={npkCustomP} onChange={(e) => setNpkCustomP(sanitizeNumericInput(e.target.value, { allowDecimal: true }))} className="mt-1 w-full min-h-[38px] px-2 rounded-lg border border-tp-border-strong bg-tp-surface text-xs font-bold tabular-nums text-tp-ink" />
                        </label>
                        <label className="text-[10px] font-semibold text-tp-muted">
                          K₂O (%)
                          <input type="text" inputMode="decimal" value={npkCustomK} onChange={(e) => setNpkCustomK(sanitizeNumericInput(e.target.value, { allowDecimal: true }))} className="mt-1 w-full min-h-[38px] px-2 rounded-lg border border-tp-border-strong bg-tp-surface text-xs font-bold tabular-nums text-tp-ink" />
                        </label>
                        <label className="text-[10px] font-semibold text-tp-muted col-span-2 sm:col-span-2">
                          Berat / Sak (kg)
                          <input type="text" inputMode="decimal" value={npkCustomSackKg} onChange={(e) => setNpkCustomSackKg(sanitizeNumericInput(e.target.value, { allowDecimal: true }))} className="mt-1 w-full min-h-[38px] px-2 rounded-lg border border-tp-border-strong bg-tp-surface text-xs font-bold tabular-nums text-tp-ink" />
                        </label>
                      </div>
                    )}
                  </div>

                  <div>
                    <span className="block text-xs font-bold text-tp-ink mb-1">Periode Hitung</span>
                    <div className="inline-flex bg-tp-note border border-tp-border-strong rounded-xl p-1 gap-1">
                      <button
                        type="button"
                        onClick={() => setNpkUseSplit(false)}
                        className={`min-h-[38px] px-3 rounded-lg text-xs font-bold transition-colors ${
                          !npkUseSplit
                            ? 'bg-tp-primary text-white'
                            : 'text-tp-muted'
                        }`}
                      >
                        1 Musim Penuh
                      </button>
                      <button
                        type="button"
                        onClick={() => setNpkUseSplit(true)}
                        className={`min-h-[38px] px-3 rounded-lg text-xs font-bold transition-colors ${
                          npkUseSplit
                            ? 'bg-tp-primary text-white'
                            : 'text-tp-muted'
                        }`}
                      >
                        Per 1× Split ({plan.splitsPerSeason}×)
                      </button>
                    </div>
                  </div>
                </div>

                {/* Subsidy Status & Verified Nutrient Confirmation Card */}
                <div
                  className={`p-4 rounded-xl border space-y-1.5 ${
                    npkResult.subsidyStatus === 'SUBSIDI'
                      ? 'bg-tp-primary-soft border-tp-primary-border text-tp-primary-text'
                      : 'bg-tp-accent-soft/75 border-tp-accent-border text-tp-accent-text'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-extrabold uppercase tracking-wide">
                      Status Subsidi:{' '}
                      {npkResult.subsidyStatus === 'SUBSIDI'
                        ? 'Pupuk Bersubsidi Pemerintah (e-RDKK)'
                        : 'Pupuk Non-Subsidi (Komersial)'}
                    </div>
                    <span className="text-[11px] font-mono font-bold tabular-nums">
                      Kemasan {npkResult.sackWeightKg} kg/sak
                    </span>
                  </div>
                  <p className="text-xs text-tp-ink leading-relaxed">{npkResult.subsidyNote}</p>
                </div>

                <div
                  className={`p-4 rounded-xl border space-y-1.5 ${
                    npkResult.evaluation.suitability === 'optimal'
                      ? 'bg-tp-primary-soft/60 border-tp-primary-border text-tp-primary-text'
                      : 'bg-tp-accent-soft border-tp-accent-border text-tp-accent-text'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-extrabold">{npkResult.evaluation.pathwayTitle}</div>
                    <span
                      className={`text-[11px] font-extrabold px-2 py-0.5 rounded-md ${
                        npkResult.evaluation.suitability === 'optimal'
                          ? 'bg-tp-primary text-white'
                          : 'bg-tp-accent text-white'
                      }`}
                    >
                      {npkResult.evaluation.badgeLabel}
                    </span>
                  </div>
                  <p className="text-xs text-tp-ink">{npkResult.evaluation.summary}</p>
                  <p className="text-xs font-semibold text-tp-ink">
                    Rekomendasi: {npkResult.evaluation.recommendation}
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-tp-note border border-tp-border space-y-2.5 min-w-0">
                    <div className="text-xs font-bold uppercase text-tp-muted">
                      Jangkar Unsur Pembatas ({npkResult.limitingNutrient}) — Bebas Overdosis
                    </div>
                    <div className="text-xl sm:text-2xl font-extrabold text-tp-primary-text tabular-nums break-words">
                      {npkResult.npkKg} kg {npkResult.formulaLabel} ({npkResult.npkSacks} sak)
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                      <div className="bg-tp-surface rounded-lg p-2 border border-tp-border">
                        <div className="text-tp-muted">Cakupan N</div>
                        <div className="font-extrabold text-tp-ink">{npkResult.coveragePct.N}%</div>
                      </div>
                      <div className="bg-tp-surface rounded-lg p-2 border border-tp-border">
                        <div className="text-tp-muted">Cakupan P₂O₅</div>
                        <div className="font-extrabold text-tp-ink">{npkResult.coveragePct.P2O5}%</div>
                      </div>
                      <div className="bg-tp-surface rounded-lg p-2 border border-tp-border">
                        <div className="text-tp-muted">Cakupan K₂O</div>
                        <div className="font-extrabold text-tp-ink">{npkResult.coveragePct.K2O}%</div>
                      </div>
                    </div>
                    <div className="text-[11px] font-semibold text-tp-ink tabular-nums space-y-1">
                      <div>
                        {npkResult.suppliedByNpkKg.S > 0
                          ? `Suplai Sulfur bawaan: +${npkResult.suppliedByNpkKg.S} kg S (mencegah daun muda kuning pucat).`
                          : 'Formula ini 0% Sulfur — pantau daun muda dan siapkan ZA bila perlu.'}
                      </div>
                      {npkResult.suppliedByNpkKg.Zn > 0 && (
                        <div className="text-tp-primary-text font-bold">
                          Suplai Seng (Zn) bawaan Phonska Plus: +{npkResult.suppliedByNpkKg.Zn} kg Zn murni (kredit zink aktif).
                        </div>
                      )}
                    </div>
                    {npkResult.npkKg > 0 && (
                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={() =>
                            handlePrefillFertilization({
                              fertilizerType: mapCompoundFormulaToFertilizerType(npkFormula),
                              totalKg: npkResult.npkKg,
                              sourceNote: `Konversi Majemuk ${npkResult.formulaLabel} (${npkUseSplit ? '1x Split' : '1 Musim'})`,
                            })
                          }
                          className="min-h-[42px] px-4 py-2 rounded-xl bg-tp-primary hover:bg-tp-primary-hover text-white text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Catat {npkResult.formulaLabel} ({npkResult.npkKg} kg)</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="p-4 rounded-xl bg-tp-note border border-tp-border space-y-2.5 min-w-0">
                    <div className="text-xs font-bold uppercase text-tp-muted">
                      Kekurangan Hara Wajib Top-Up (Pupuk Tunggal)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-sm tabular-nums text-tp-ink">
                      <div>
                        Urea: <strong>{npkResult.topUpSingleKg.UREA} kg</strong> ({npkResult.topUpSacks.UREA} sak)
                      </div>
                      <div>
                        SP-36: <strong>{npkResult.topUpSingleKg.SP36} kg</strong> ({npkResult.topUpSacks.SP36} sak)
                      </div>
                      <div>
                        KCl: <strong>{npkResult.topUpSingleKg.KCL} kg</strong> ({npkResult.topUpSacks.KCL} sak)
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {npkResult.topUpSingleKg.UREA > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            handlePrefillFertilization({
                              fertilizerType: 'UREA',
                              totalKg: npkResult.topUpSingleKg.UREA,
                              sourceNote: `Top-up Urea pelengkap ${npkResult.formulaLabel}`,
                            })
                          }
                          className="px-2.5 py-1 rounded-lg bg-tp-surface border border-tp-primary-border hover:bg-tp-primary hover:text-white text-[11px] font-bold text-tp-primary-text transition-colors"
                        >
                          Catat Top-Up Urea
                        </button>
                      )}
                      {npkResult.topUpSingleKg.SP36 > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            handlePrefillFertilization({
                              fertilizerType: 'SP36',
                              totalKg: npkResult.topUpSingleKg.SP36,
                              sourceNote: `Top-up SP-36 pelengkap ${npkResult.formulaLabel}`,
                            })
                          }
                          className="px-2.5 py-1 rounded-lg bg-tp-surface border border-tp-primary-border hover:bg-tp-primary hover:text-white text-[11px] font-bold text-tp-primary-text transition-colors"
                        >
                          Catat Top-Up SP-36
                        </button>
                      )}
                      {npkResult.topUpSingleKg.KCL > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            handlePrefillFertilization({
                              fertilizerType: 'KCL',
                              totalKg: npkResult.topUpSingleKg.KCL,
                              sourceNote: `Top-up KCl pelengkap ${npkResult.formulaLabel}`,
                            })
                          }
                          className="px-2.5 py-1 rounded-lg bg-tp-surface border border-tp-primary-border hover:bg-tp-primary hover:text-white text-[11px] font-bold text-tp-primary-text transition-colors"
                        >
                          Catat Top-Up KCl
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-tp-muted pt-1 border-t border-tp-border">
                      Jika memerlukan Dolomit, aplikasikan minimal ≥21 hari sebelum Urea maupun NPK majemuk.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Tab 3: Fertilization History */}
      {activeKebunTab === 'riwayat' && (
        <section className="bg-tp-surface rounded-2xl border border-tp-border overflow-hidden">
          <div className="px-4 sm:px-5 py-4 border-b border-tp-border flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-tp-ink">
                Riwayat Realisasi Pemupukan Petak
              </h2>
              <p className="text-xs text-tp-muted mt-0.5 tabular-nums break-words">
                Kepatuhan hara murni MT {selectedSeason}: <strong className="text-tp-ink">{seasonalElementalCompliance.overallPct}%</strong> · N {seasonalElementalCompliance.appliedN}/{seasonalElementalCompliance.targetN} kg ({seasonalElementalCompliance.nPct}%) · P₂O₅ {seasonalElementalCompliance.appliedP}/{seasonalElementalCompliance.targetP} kg ({seasonalElementalCompliance.pPct}%) · K₂O {seasonalElementalCompliance.appliedK}/{seasonalElementalCompliance.targetK} kg ({seasonalElementalCompliance.kPct}%)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="fert-season-filter" className="text-xs font-bold text-tp-muted">
                Musim:
              </label>
              <select
                id="fert-season-filter"
                value={selectedSeason}
                onChange={(e) => setSelectedSeason(Number(e.target.value))}
                className="min-h-[38px] px-2.5 rounded-lg border border-tp-border-strong bg-tp-surface text-xs font-bold text-tp-ink"
              >
                {seasonOptions.map((sn) => (
                  <option key={sn} value={sn}>
                    MT ke-{sn}{sn === activeSeason ? ' (Aktif)' : ' (Arsip)'}
                  </option>
                ))}
              </select>
              <span className="text-xs font-semibold text-tp-muted tabular-nums">
                {blockFerts.length} aplikasi
              </span>
            </div>
          </div>
          {blockFerts.length === 0 ? (
            <div className="p-6 text-center text-sm text-tp-muted">
              Belum ada catatan pemupukan untuk Musim Tanam ke-{selectedSeason} petak jagung ini.
            </div>
          ) : (
            <div className="divide-y divide-tp-border">
              {blockFerts.map((f) => (
                <div
                  key={f.id}
                  className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-tp-ink break-words">
                      {FERTILIZER_LABELS[f.fertilizer_type]}
                    </div>
                    <div className="text-xs text-tp-muted mt-0.5 tabular-nums break-words">
                      MT {getRecordSeason(f)} · {f.date} · {f.split_phase}
                      {f.risk_override_confirmed && (
                        <span className="text-tp-danger-text font-bold"> · Override Jeda Kimiawi</span>
                      )}
                    </div>
                    {f.notes && <div className="text-xs text-tp-ink mt-1 break-words">{f.notes}</div>}
                  </div>
                  <div className="flex flex-wrap sm:flex-nowrap items-center justify-between sm:justify-end gap-2.5 sm:gap-3 w-full sm:w-auto shrink-0">
                    <div className="text-left sm:text-right tabular-nums">
                      <div className="text-sm font-extrabold text-tp-primary-text">
                        {f.sacks_used} sak ({f.total_kg} kg)
                      </div>
                      <div className="text-xs text-tp-muted">
                        Pupuk {formatIdr(f.fertilizer_cost_idr)} · Upah {formatIdr(f.labor_cost_idr)}
                      </div>
                    </div>

                    {(onUpdateFertilization || onDeleteFertilization) && (
                      <div className="flex items-center gap-1.5">
                        {onUpdateFertilization && (
                          <button
                            type="button"
                            onClick={() => handleStartEditFert(f)}
                            aria-label={`Edit pemupukan ${f.date}`}
                            className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-tp-border-strong bg-tp-surface hover:bg-tp-note-hover text-xs font-bold text-tp-ink flex items-center gap-1"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                        )}
                        {onDeleteFertilization &&
                          (confirmDeleteFertId === f.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteFertilization(f.id);
                                  setConfirmDeleteFertId(null);
                                }}
                                className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-tp-danger text-white text-xs font-bold"
                              >
                                Hapus?
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteFertId(null)}
                                className="min-h-[38px] px-2 py-1.5 rounded-lg border border-tp-border-strong text-xs font-semibold text-tp-muted"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteFertId(f.id)}
                              aria-label={`Hapus pemupukan ${f.date}`}
                              className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-tp-danger-border bg-tp-danger-soft hover:bg-tp-danger-soft/80 text-xs font-bold text-tp-danger-text flex items-center gap-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Hapus</span>
                            </button>
                          ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Add Corn Plot Modal */}
      {showAddBlockModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-block-title"
          className="fixed inset-0 z-50 bg-[#141815]/60 dark:bg-black/75 flex items-end md:items-center justify-center p-0 md:p-4"
        >
          <div className="bg-tp-surface w-full md:max-w-2xl rounded-t-3xl md:rounded-2xl border border-tp-border overflow-hidden max-h-[92dvh] flex flex-col">
            <div className="md:hidden w-10 h-1 bg-tp-border-strong rounded-md mx-auto mt-2.5 shrink-0" aria-hidden="true" />
            <div className="px-5 py-3.5 md:py-4 border-b border-tp-border flex items-center justify-between shrink-0">
              <h2 id="add-block-title" className="text-lg font-bold text-tp-ink">
                Daftarkan Petak Jagung Baru
              </h2>
              <button
                type="button"
                onClick={() => setShowAddBlockModal(false)}
                aria-label="Tutup form tambah petak"
                className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-tp-muted hover:bg-tp-note"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleCreateBlock}
              noValidate
              className="p-4 sm:p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="nb-farmer" className="block text-xs font-bold text-tp-ink mb-1">
                    Nama Petani
                  </label>
                  <input
                    id="nb-farmer"
                    type="text"
                    placeholder="Mis. Slamet Widodo"
                    value={newFarmerName}
                    onChange={(e) => setNewFarmerName(e.target.value)}
                    required
                    className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm text-tp-ink"
                  />
                </div>
                <div>
                  <label htmlFor="nb-village" className="block text-xs font-bold text-tp-ink mb-1">
                    Nama Desa / Kecamatan
                  </label>
                  <input
                    id="nb-village"
                    type="text"
                    value={newVillageName}
                    onChange={(e) => setNewVillageName(e.target.value)}
                    required
                    className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm text-tp-ink"
                  />
                </div>
                <div>
                  <label htmlFor="nb-group" className="block text-xs font-bold text-tp-ink mb-1">
                    Kode Kelompok Tani
                  </label>
                  <input
                    id="nb-group"
                    type="text"
                    value={newGroupCode}
                    onChange={(e) => setNewGroupCode(e.target.value)}
                    required
                    className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm font-mono uppercase text-tp-ink"
                  />
                </div>
                <div>
                  <label htmlFor="nb-cohort" className="block text-xs font-bold text-tp-ink mb-1">
                    Kelompok Perlakuan Riset
                  </label>
                  <select
                    id="nb-cohort"
                    value={nbCustomCohort ? CUSTOM_OPTION_VALUE : newCohort}
                    onChange={(e) => {
                      if (e.target.value === CUSTOM_OPTION_VALUE) {
                        setNbCustomCohort(true);
                      } else {
                        setNbCustomCohort(false);
                        setNewCohort(e.target.value as TreatmentCohort);
                      }
                    }}
                    className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm font-semibold text-tp-ink"
                  >
                    <option value="PERLAKUAN_BUDIDAYA_TERPADU">{COHORT_LABELS.PERLAKUAN_BUDIDAYA_TERPADU}</option>
                    <option value="DEMPLOT_PENDAMPINGAN">{COHORT_LABELS.DEMPLOT_PENDAMPINGAN}</option>
                    <option value="BLOK_KONTROL_SWADAYA">{COHORT_LABELS.BLOK_KONTROL_SWADAYA}</option>
                    <option value={CUSTOM_OPTION_VALUE}>Lainnya (Input program manual)...</option>
                  </select>
                  {nbCustomCohort && (
                    <CustomEnumNoteField<TreatmentCohort>
                      idPrefix="nb-cohort"
                      label="Program Pendampingan Aktual"
                      placeholder="Contoh: Kemitraan Koperasi / Sekolah Lapang"
                      customText={nbCustomCohortNote}
                      onCustomTextChange={setNbCustomCohortNote}
                      baselineValue={newCohort}
                      onBaselineChange={setNewCohort}
                      baselineOptions={[
                        { value: 'PERLAKUAN_BUDIDAYA_TERPADU', label: COHORT_LABELS.PERLAKUAN_BUDIDAYA_TERPADU },
                        { value: 'DEMPLOT_PENDAMPINGAN', label: COHORT_LABELS.DEMPLOT_PENDAMPINGAN },
                        { value: 'BLOK_KONTROL_SWADAYA', label: COHORT_LABELS.BLOK_KONTROL_SWADAYA },
                      ]}
                    />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="nb-block" className="block text-xs font-bold text-tp-ink mb-1">
                    Nama Petak Lahan
                  </label>
                  <input
                    id="nb-block"
                    type="text"
                    placeholder="Petak B - Sawah Tadah Hujan"
                    value={newBlockName}
                    onChange={(e) => setNewBlockName(e.target.value)}
                    required
                    className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm text-tp-ink"
                  />
                </div>
                <div>
                  <label htmlFor="nb-area" className="block text-xs font-bold text-tp-ink mb-1">
                    Luas (ha)
                  </label>
                  <input
                    id="nb-area"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="Contoh: 0.75"
                    value={newAreaHa}
                    onChange={(e) =>
                      setNewAreaHa(sanitizeNumericInput(e.target.value, { allowDecimal: true }))
                    }
                    className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm text-tp-ink tabular-nums"
                  />
                </div>
              </div>

              <CornVarietySelector
                idPrefix="nb"
                varietyType={newVarietyType}
                varietyCode={newVarietyCode}
                varietyName={newVarietyName}
                compact
                onChange={(next) => {
                  setNewVarietyType(next.varietyType);
                  setNewVarietyCode(next.varietyCode);
                  setNewVarietyName(next.varietyName);
                }}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="nb-date" className="block text-xs font-bold text-tp-ink mb-1">
                    Tanggal Tanam
                  </label>
                  <input
                    id="nb-date"
                    type="date"
                    value={newPlantingDate}
                    onChange={(e) => setNewPlantingDate(e.target.value)}
                    required
                    className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm text-tp-ink tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="nb-spacing" className="block text-xs font-bold text-tp-ink mb-1">
                    Jarak Tanam
                  </label>
                  <select
                    id="nb-spacing"
                    value={nbCustomSpacing ? CUSTOM_OPTION_VALUE : newSpacing}
                    onChange={(e) => {
                      if (e.target.value === CUSTOM_OPTION_VALUE) {
                        setNbCustomSpacing(true);
                      } else {
                        setNbCustomSpacing(false);
                        setNewSpacing(e.target.value as PlantingSpacingId);
                      }
                    }}
                    className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm text-tp-ink"
                  >
                    {Object.values(PLANTING_SPACING_PRESETS).map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        {sp.label}
                      </option>
                    ))}
                    <option value={CUSTOM_OPTION_VALUE}>Lainnya (Input jarak cm &amp; biji/lubang)...</option>
                  </select>
                  {nbCustomSpacing && (
                    <CustomSpacingFields
                      idPrefix="nb"
                      areaHa={parseNumericInput(newAreaHa)}
                      rowCm={nbCustomRowCm}
                      colCm={nbCustomColCm}
                      seedsPerHole={nbCustomSeeds}
                      onRowCmChange={setNbCustomRowCm}
                      onColCmChange={setNbCustomColCm}
                      onSeedsPerHoleChange={setNbCustomSeeds}
                    />
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="nb-soil" className="block text-xs font-bold text-tp-ink mb-1">
                    Jenis Tanah
                  </label>
                  <select
                    id="nb-soil"
                    value={nbCustomSoil ? CUSTOM_OPTION_VALUE : newSoilType}
                    onChange={(e) => {
                      if (e.target.value === CUSTOM_OPTION_VALUE) {
                        setNbCustomSoil(true);
                      } else {
                        setNbCustomSoil(false);
                        setNewSoilType(e.target.value as SoilType);
                      }
                    }}
                    className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm text-tp-ink"
                  >
                    <option value="mineral_fertile">Mineral Subur</option>
                    <option value="pmk">Lahan Kering Masam (PMK)</option>
                    <option value="sandy">Berpasir</option>
                    <option value="tidal_swamp">Pasang Surut / Rawa</option>
                    <option value={CUSTOM_OPTION_VALUE}>Lainnya (Input manual)...</option>
                  </select>
                  {nbCustomSoil && (
                    <CustomEnumNoteField<SoilType>
                      idPrefix="nb-soil"
                      label="Jenis Tanah Aktual"
                      placeholder="Mis. Gambut tipis / aluvial"
                      customText={nbCustomSoilNote}
                      onCustomTextChange={setNbCustomSoilNote}
                      baselineValue={newSoilType}
                      onBaselineChange={setNewSoilType}
                      baselineOptions={[
                        { value: 'mineral_fertile', label: 'Mineral Subur' },
                        { value: 'pmk', label: 'Lahan Kering Masam (PMK)' },
                        { value: 'sandy', label: 'Berpasir' },
                        { value: 'tidal_swamp', label: 'Pasang Surut / Rawa' },
                      ]}
                    />
                  )}
                </div>
                <div>
                  <label htmlFor="nb-topo" className="block text-xs font-bold text-tp-ink mb-1">
                    Topografi
                  </label>
                  <select
                    id="nb-topo"
                    value={nbCustomTopo ? CUSTOM_OPTION_VALUE : newTopography}
                    onChange={(e) => {
                      if (e.target.value === CUSTOM_OPTION_VALUE) {
                        setNbCustomTopo(true);
                      } else {
                        setNbCustomTopo(false);
                        setNewTopography(e.target.value as Topography);
                      }
                    }}
                    className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm text-tp-ink"
                  >
                    <option value="flat">Datar (&lt;8%)</option>
                    <option value="undulating">Bergelombang (8–15%)</option>
                    <option value="hilly">Berbukit (&gt;15%)</option>
                    <option value={CUSTOM_OPTION_VALUE}>Lainnya (Input manual)...</option>
                  </select>
                  {nbCustomTopo && (
                    <CustomEnumNoteField<Topography>
                      idPrefix="nb-topo"
                      label="Topografi Aktual"
                      placeholder="Mis. Terasering miring 25%"
                      customText={nbCustomTopoNote}
                      onCustomTextChange={setNbCustomTopoNote}
                      baselineValue={newTopography}
                      onBaselineChange={setNewTopography}
                      baselineOptions={[
                        { value: 'flat', label: 'Datar (<8%)' },
                        { value: 'undulating', label: 'Bergelombang (8–15%)' },
                        { value: 'hilly', label: 'Berbukit (>15%)' },
                      ]}
                    />
                  )}
                </div>
                <div>
                  <label htmlFor="nb-seed" className="block text-xs font-bold text-tp-ink mb-1">
                    Status Benih
                  </label>
                  <select
                    id="nb-seed"
                    value={nbCustomSeed ? CUSTOM_OPTION_VALUE : newSeedStatus}
                    onChange={(e) => {
                      if (e.target.value === CUSTOM_OPTION_VALUE) {
                        setNbCustomSeed(true);
                      } else {
                        setNbCustomSeed(false);
                        setNewSeedStatus(e.target.value as SeedStatus);
                      }
                    }}
                    className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm text-tp-ink"
                  >
                    <option value="certified">Benih Unggul Bersertifikat</option>
                    <option value="non_certified">Turunan / Non-Sertifikat (75%)</option>
                    <option value={CUSTOM_OPTION_VALUE}>Lainnya (Input manual)...</option>
                  </select>
                  {nbCustomSeed && (
                    <CustomEnumNoteField<SeedStatus>
                      idPrefix="nb-seed"
                      label="Status Benih Aktual"
                      placeholder="Mis. Benih F2 sortir sendiri"
                      customText={nbCustomSeedNote}
                      onCustomTextChange={setNbCustomSeedNote}
                      baselineValue={newSeedStatus}
                      onBaselineChange={setNewSeedStatus}
                      baselineOptions={[
                        { value: 'certified', label: 'Setara Bersertifikat (100%)' },
                        { value: 'non_certified', label: 'Setara Non-Sertifikat (75%)' },
                      ]}
                    />
                  )}
                </div>
              </div>

              <GardenLocationPicker
                coords={newLat !== null && newLng !== null ? { lat: newLat, lng: newLng } : null}
                onChangeCoords={(picked) => {
                  setNewLat(picked?.lat ?? null);
                  setNewLng(picked?.lng ?? null);
                }}
                helperText="Pilih titik petak jagung melalui GPS, peta satelit gratis, atau masukkan koordinat lahan langsung."
              />

              {blockError && (
                <div role="alert" className="p-3 rounded-xl bg-tp-danger-soft border border-tp-danger-border text-tp-danger-text text-sm font-semibold">
                  {blockError}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddBlockModal(false)}
                  className="min-h-[48px] px-4 py-2 rounded-xl border border-tp-border-strong text-sm font-semibold text-tp-ink hover:bg-tp-note"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="min-h-[48px] px-5 py-2 rounded-xl bg-tp-primary hover:bg-tp-primary-hover text-white text-sm font-bold"
                >
                  Simpan Petak &amp; Hitung Dosis
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
