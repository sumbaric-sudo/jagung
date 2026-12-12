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
  onAddBlock,
  onOpenProfile,
  onUpdateLab,
  onAddFertilization,
  onUpdateFertilization,
  onDeleteFertilization,
}) => {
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
  const [newLat, setNewLat] = useState<number | null>(null);
  const [newLng, setNewLng] = useState<number | null>(null);
  const [blockError, setBlockError] = useState('');

  // Sub-tabs
  const [activeKebunTab, setActiveKebunTab] = useState<'dual_mode' | 'pmh_kios' | 'rab' | 'riwayat'>(
    'dual_mode'
  );
  const [fertSavedNotice, setFertSavedNotice] = useState('');

  // Fertilization Log Form State (Create + Edit + Custom Cost + Weather Gate)
  const fertFormRef = useRef<HTMLElement | null>(null);
  const [showFertForm, setShowFertForm] = useState(false);
  const [editingFertId, setEditingFertId] = useState<string | null>(null);
  const [fertDate, setFertDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [fertType, setFertType] = useState<FertilizerType>('UREA');
  const [fertSacks, setFertSacks] = useState('4');
  const [fertActualCostStr, setFertActualCostStr] = useState('');
  const [isCustomCost, setIsCustomCost] = useState(false);
  const [fertLaborCost, setFertLaborCost] = useState('200000');
  const [fertSplitPhase, setFertSplitPhase] = useState(plan.scheduleLabels[0]);
  const [fertNotes, setFertNotes] = useState('');
  const [riskConfirmed, setRiskConfirmed] = useState(false);
  const [weatherRiskConfirmed, setWeatherRiskConfirmed] = useState(false);
  const [fertError, setFertError] = useState('');
  const [confirmDeleteFertId, setConfirmDeleteFertId] = useState<string | null>(null);

  React.useEffect(() => {
    if (!editingFertId) {
      setFertSplitPhase(plan.scheduleLabels[0]);
    }
  }, [plan.scheduleLabels, editingFertId]);

  const sackWeight = getSackWeightKg(fertType);
  const fertSacksNum = Math.max(0, Number(fertSacks) || 0);
  const fertTotalKg = Math.round(fertSacksNum * sackWeight * 10) / 10;
  const fertEstCost = Math.round(fertTotalKg * ESTIMATED_PRICE_PER_KG_IDR[fertType]);

  React.useEffect(() => {
    if (!isCustomCost) {
      setFertActualCostStr(String(fertEstCost));
    }
  }, [fertEstCost, isCustomCost]);

  const fertCostToSave = Math.max(0, Math.round(Number(fertActualCostStr) || 0));

  const handleOpenNewFertForm = () => {
    setEditingFertId(null);
    setFertDate(new Date().toISOString().slice(0, 10));
    setFertType('UREA');
    setFertSacks('4');
    setIsCustomCost(false);
    setFertLaborCost('200000');
    setFertSplitPhase(plan.scheduleLabels[0]);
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
    setFertSacks(String(sacks));
    setIsCustomCost(false);
    setFertLaborCost('200000');
    setFertSplitPhase(
      prefill.splitPhase && plan.scheduleLabels.includes(prefill.splitPhase)
        ? prefill.splitPhase
        : plan.scheduleLabels[0]
    );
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
    setFertSacks(String(Math.round((f.total_kg / sw) * 10) / 10));
    setIsCustomCost(hasCustom);
    setFertActualCostStr(String(f.fertilizer_cost_idr));
    setFertLaborCost(String(f.labor_cost_idr));
    setFertSplitPhase(f.split_phase || plan.scheduleLabels[0]);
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

  const singleConvResult = useMemo(
    () => convertSingleFertilizerByOption(subSourceId, subTargetId, Number(subSourceKg) || 0),
    [subSourceId, subTargetId, subSourceKg]
  );

  const [npkFormula, setNpkFormula] = useState<NpkFormulaCode>('NPK_PHONSKA_15_10_12');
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

  const npkResult = useMemo(
    () => convertToCompoundNpk(npkInputKg, npkFormula),
    [npkInputKg, npkFormula]
  );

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
    const areaNum = Number(newAreaHa);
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
    const plantsPerHa = PLANTING_SPACING_PRESETS[newSpacing]?.plantsPerHa ?? 66667;
    const totalPlants = Math.max(100, Math.round(areaNum * plantsPerHa));

    onAddBlock({
      farmer_name: newFarmerName.trim(),
      village_name: newVillageName.trim(),
      farmer_group_code: newGroupCode.trim().toUpperCase(),
      treatment_cohort: newCohort,
      block_name: newBlockName.trim(),
      area_ha: areaNum,
      planting_date: newPlantingDate,
      planting_spacing: newSpacing,
      variety_type: newVarietyType,
      variety_code: newVarietyCode,
      variety_name: newVarietyName,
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
    if (!Number.isFinite(Number(fertActualCostStr)) || Number(fertActualCostStr) < 0 || Number(fertActualCostStr) > 1_000_000_000) {
      setFertError('Biaya beli pupuk wajib berupa angka non-negatif yang wajar.');
      return;
    }
    const laborNum = Number(fertLaborCost || 0);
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

    const commonPayload = {
      date: fertDate,
      fertilizer_type: fertType,
      total_kg: fertTotalKg,
      sacks_used: fertSacksNum,
      fertilizer_cost_idr: fertCostToSave,
      labor_cost_idr: Math.round(laborNum),
      split_phase: fertSplitPhase,
      risk_override_confirmed: incompatWarning.hasConflict ? riskConfirmed : false,
      notes: fertNotes.trim() || undefined,
    };

    if (editingFertId && onUpdateFertilization) {
      onUpdateFertilization(editingFertId, commonPayload);
      setFertSavedNotice(
        `Perubahan pemupukan ${FERTILIZER_LABELS[fertType]} (${fertSacksNum} sak / ${fertTotalKg} kg) disimpan ke Riwayat & Buku Kas.`
      );
    } else {
      onAddFertilization({
        block_id: block.id,
        ...commonPayload,
      });
      setFertSavedNotice(
        `Catatan pemupukan ${FERTILIZER_LABELS[fertType]} (${fertSacksNum} sak / ${fertTotalKg} kg) tersimpan ke Riwayat & Buku Kas.`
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
      const num = Number(trimmed);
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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#141815]">
            Lahan Jagung &amp; Pemupukan Presisi
          </h1>
          <p className="text-sm text-[#57534E] mt-0.5">
            Kalibrasi fase HST, skor BWD &amp; PUTK, matriks Balitsereal, serta kalkulator pupuk kios
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setBlockError('');
              setShowAddBlockModal(true);
            }}
            className="min-h-[48px] px-4 py-2 rounded-xl border border-[#D6D2C5] bg-white hover:bg-[#F4F3EE] text-sm font-bold text-[#141815] flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Tambah Petak Baru</span>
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
            className="min-h-[48px] px-4 py-2 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] text-white text-sm font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Catat Pemupukan</span>
          </button>
        </div>
      </div>

      {/* Block Profile & HST Card */}
      <section className="bg-white rounded-2xl border border-[#E5E2D9] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E5E2D9] pb-4">
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-[#57534E] flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{block.farmer_name}</span>
              <span aria-hidden="true">·</span>
              <span>{block.village_name}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{block.farmer_group_code}</span>
              <span aria-hidden="true">·</span>
              <span>{COHORT_LABELS[block.treatment_cohort]}</span>
            </div>
            <h2 className="text-xl font-extrabold text-[#141815] mt-1 break-words">{block.block_name}</h2>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-5">
            {onOpenProfile && (
              <button
                type="button"
                onClick={onOpenProfile}
                className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#D6D2C5] bg-white hover:bg-[#EEF4EA] text-xs font-bold text-[#1C5D24] flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Pencil className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Edit Profil Petak</span>
              </button>
            )}
            <div className="text-left md:text-right">
              <div className="text-xs font-semibold text-[#57534E]">Kelas &amp; Fase</div>
              <div className="text-lg sm:text-xl font-extrabold text-[#1C5D24] tabular-nums">
                {plan.landClass} · {plan.hstDays} HST
              </div>
            </div>
            <div className="hidden sm:block h-10 w-px bg-[#E5E2D9] shrink-0" />
            <div className="text-left md:text-right">
              <div className="text-xs font-semibold text-[#57534E]">Target Pipilan 14%</div>
              <div className="text-xl sm:text-2xl font-extrabold text-[#2E7D32] tabular-nums whitespace-nowrap">
                {plan.targetDryGrainTonHa.toFixed(1)}{' '}
                <span className="text-sm font-bold">ton/ha</span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4 text-sm [&>div]:min-w-0">
          <div>
            <div className="text-xs text-[#57534E]">Luas &amp; Populasi</div>
            <div className="font-bold text-[#141815] tabular-nums mt-0.5 break-words">
              {block.area_ha} ha · {block.total_plants.toLocaleString('id-ID')} tan
            </div>
          </div>
          <div>
            <div className="text-xs text-[#57534E]">Jarak Tanam</div>
            <div className="font-bold text-[#141815] tabular-nums mt-0.5 break-words">
              {PLANTING_SPACING_PRESETS[block.planting_spacing]?.label ?? block.planting_spacing}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#57534E]">Tanggal Tanam / Fase</div>
            <div className="font-bold text-[#141815] tabular-nums mt-0.5 break-words">
              {block.planting_date} · {plan.phaseLabel}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#57534E]">Tanah &amp; Topografi</div>
            <div className="font-bold text-[#141815] mt-0.5 break-words">
              {SOIL_LABELS[block.soil_type]} · {TOPO_LABELS[block.topography]}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#57534E]">Varietas &amp; Benih</div>
            <div className="font-bold text-[#141815] mt-0.5 break-words">
              {block.variety_name || activeVariety.name} ·{' '}
              {block.seed_status === 'certified' ? 'Bersertifikat' : 'Turunan (75%)'}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#57534E]">Koordinat GPS</div>
            <div className="font-mono text-xs font-semibold text-[#141815] mt-1 tabular-nums break-all">
              {block.center_lat !== null && block.center_lng !== null
                ? `${block.center_lat.toFixed(4)}, ${block.center_lng.toFixed(4)}`
                : 'Belum direkam'}
            </div>
          </div>
        </div>

        {/* Toggleable Cultivar Characteristics */}
        <div className="rounded-xl bg-[#F4F3EE] border border-[#E5E2D9] p-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#1C5D24]">
              <Sprout className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Profil Varietas: {activeVariety.name} ({activeVariety.producer} · {activeVariety.harvestDaysRange})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowVarietyProfile((v) => !v)}
              className="text-xs font-bold text-[#1C5D24] underline"
            >
              {showVarietyProfile ? 'Sembunyikan Keunggulan & Kelemahan' : 'Lihat Keunggulan & Kelemahan'}
            </button>
          </div>
          {showVarietyProfile && (
            <div className="pt-2 border-t border-[#E5E2D9] space-y-2 text-xs">
              <div className="text-[#57534E]">
                <strong className="text-[#141815]">Rekomendasi Lahan:</strong> {activeVariety.recommendedLand}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <div className="rounded-lg bg-white border border-[#E5E2D9] p-3 space-y-1">
                  <div className="text-[11px] font-extrabold uppercase text-[#1C5D24]">Keunggulan</div>
                  <ul className="list-disc list-inside space-y-1 text-[#141815]">
                    {activeVariety.strengths.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-lg bg-white border border-[#E5E2D9] p-3 space-y-1">
                  <div className="text-[11px] font-extrabold uppercase text-[#B45309]">Kelemahan &amp; Risiko</div>
                  <ul className="list-disc list-inside space-y-1 text-[#141815]">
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

      {plan.isHypotheticalBlanket && (
        <div className="rounded-2xl border border-[#B45309] bg-[#FEF3C7] p-4 flex items-start gap-3 text-[#78350F]">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <div className="text-sm font-extrabold">
              Rekomendasi Konservatif — Benih Non-Sertifikat (75%)
            </div>
            <p className="text-sm mt-0.5">
              Karena petak menggunakan benih turunan/non-sertifikat, dosis pupuk dan target hasil dikalibrasi 75% untuk mencegah pemborosan biaya.
            </p>
          </div>
        </div>
      )}

      {/* Mode Profesional: BWD + PUTK + Ear-Leaf Calibration */}
      {farmerMode === 'profesional' && (
        <section className="bg-white rounded-2xl border border-[#E5E2D9] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <FlaskConical className="w-5 h-5 text-[#1C5D24]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[#141815]">
              Kalibrasi BWD, PUTK Tanah, &amp; Daun Tongkol (R1) — Mode Pakar
            </h2>
          </div>

          <form onSubmit={handleSaveLab} className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 items-end">
            <div>
              <label htmlFor="lab-bwd" className="block text-xs font-bold text-[#141815] mb-1">
                Skor BWD
              </label>
              <input
                id="lab-bwd"
                type="number"
                step="0.1"
                value={labBwd}
                onChange={(e) => setLabBwd(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="lab-ph" className="block text-xs font-bold text-[#141815] mb-1">
                PUTK pH Tanah
              </label>
              <input
                id="lab-ph"
                type="number"
                step="0.1"
                value={labPh}
                onChange={(e) => setLabPh(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="lab-n" className="block text-xs font-bold text-[#141815] mb-1">
                Ear Leaf N (%)
              </label>
              <input
                id="lab-n"
                type="number"
                step="0.01"
                value={labN}
                onChange={(e) => setLabN(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="lab-p" className="block text-xs font-bold text-[#141815] mb-1">
                Ear Leaf P (%)
              </label>
              <input
                id="lab-p"
                type="number"
                step="0.01"
                value={labP}
                onChange={(e) => setLabP(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="lab-k" className="block text-xs font-bold text-[#141815] mb-1">
                Ear Leaf K (%)
              </label>
              <input
                id="lab-k"
                type="number"
                step="0.01"
                value={labK}
                onChange={(e) => setLabK(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="lab-mg" className="block text-xs font-bold text-[#141815] mb-1">
                Ear Leaf Mg (%)
              </label>
              <input
                id="lab-mg"
                type="number"
                step="0.01"
                value={labMg}
                onChange={(e) => setLabMg(e.target.value)}
                className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] text-sm font-semibold tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="col-span-2 sm:col-span-2 lg:col-span-1 min-h-[48px] px-4 py-2 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] text-white text-sm font-bold"
            >
              Terapkan Kalibrasi
            </button>
          </form>

          {labError && (
            <div role="alert" className="p-3 rounded-xl bg-[#FDECEC] text-[#9B2226] text-xs font-semibold">
              {labError}
            </div>
          )}

          {labSavedNotice && (
            <div className="text-xs font-bold text-[#1C5D24]">
              Data BWD, PUTK, dan Daun Tongkol tersimpan; matriks dosis telah dikalibrasi ulang.
            </div>
          )}

          {plan.antagonismAlerts.map((alert, i) => (
            <div
              key={i}
              className="p-3.5 rounded-xl bg-[#FDECEC] border border-[#9B2226] text-sm font-semibold text-[#9B2226]"
            >
              {alert}
            </div>
          ))}

          {plan.labAdjustmentNotes.length > 0 && (
            <ul className="space-y-1 text-xs text-[#57534E] list-disc list-inside">
              {plan.labAdjustmentNotes.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Fertilization Log Form */}
      {showFertForm && (
        <section
          ref={fertFormRef}
          className="bg-white rounded-2xl border border-[#1C5D24] p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-[#141815]">
                {editingFertId
                  ? 'Edit Catatan Realisasi Pemupukan'
                  : 'Catat Realisasi Pemupukan Petak'}
              </h2>
              <p className="text-xs text-[#57534E]">
                Tercatat pada Siklus Berjalan: <strong>Musim Tanam ke-{activeSeason}</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowFertForm(false);
                setEditingFertId(null);
              }}
              className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-[#57534E] hover:bg-[#F4F3EE]"
              aria-label="Tutup form catat pemupukan"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSaveFertilization} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label htmlFor="fert-date" className="block text-xs font-bold text-[#141815] mb-1">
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
                  className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] text-sm tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="fert-type" className="block text-xs font-bold text-[#141815] mb-1">
                  Jenis Pupuk
                </label>
                <select
                  id="fert-type"
                  value={fertType}
                  onChange={(e) => {
                    setFertType(e.target.value as FertilizerType);
                    setRiskConfirmed(false);
                  }}
                  className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] bg-white text-sm font-semibold"
                >
                  {Object.entries(FERTILIZER_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="fert-sacks" className="block text-xs font-bold text-[#141815] mb-1">
                  Jumlah Sak ({sackWeight} kg/sak)
                </label>
                <input
                  id="fert-sacks"
                  type="number"
                  min={0.1}
                  step="0.1"
                  value={fertSacks}
                  onChange={(e) => setFertSacks(e.target.value)}
                  required
                  className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] text-sm font-bold tabular-nums"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label htmlFor="fert-actual-cost" className="block text-xs font-bold text-[#141815]">
                    Harga Beli Pupuk Riil di Kios (Rp)
                  </label>
                  {isCustomCost && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomCost(false);
                        setFertActualCostStr(String(fertEstCost));
                      }}
                      className="text-[11px] font-bold text-[#1C5D24] underline flex items-center gap-0.5"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>Reset Estimasi</span>
                    </button>
                  )}
                </div>
                <input
                  id="fert-actual-cost"
                  type="number"
                  min={0}
                  step={5000}
                  value={fertActualCostStr}
                  onChange={(e) => {
                    setIsCustomCost(true);
                    setFertActualCostStr(e.target.value);
                  }}
                  required
                  className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] text-sm font-bold tabular-nums"
                />
                <div className="text-[11px] text-[#57534E] mt-1 tabular-nums">
                  {isCustomCost
                    ? `Harga riil kios (estimasi standar: ${formatIdr(fertEstCost)})`
                    : `Auto-estimasi (@ ${formatIdr(ESTIMATED_PRICE_PER_KG_IDR[fertType])}/kg); ubah sesuai nota e-RDKK/non-subsidi`}
                </div>
              </div>

              <div>
                <label htmlFor="fert-labor" className="block text-xs font-bold text-[#141815] mb-1">
                  Upah Tugal/Tabur (Rp)
                </label>
                <input
                  id="fert-labor"
                  type="number"
                  min={0}
                  step={10000}
                  value={fertLaborCost}
                  onChange={(e) => setFertLaborCost(e.target.value)}
                  className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] text-sm font-semibold tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="fert-phase" className="block text-xs font-bold text-[#141815] mb-1">
                  Tahap Jadwal (HST)
                </label>
                <select
                  id="fert-phase"
                  value={fertSplitPhase}
                  onChange={(e) => setFertSplitPhase(e.target.value)}
                  className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] bg-white text-sm"
                >
                  {plan.scheduleLabels.map((lbl) => (
                    <option key={lbl} value={lbl}>
                      {lbl}
                    </option>
                  ))}
                  {!plan.scheduleLabels.includes(fertSplitPhase) && fertSplitPhase && (
                    <option value={fertSplitPhase}>{fertSplitPhase}</option>
                  )}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="fert-notes" className="block text-xs font-bold text-[#141815] mb-1">
                Catatan Lapangan / Kios (Opsional)
              </label>
              <input
                id="fert-notes"
                type="text"
                value={fertNotes}
                onChange={(e) => setFertNotes(e.target.value)}
                placeholder="Mis. Pupuk subsidi e-RDKK Kios Makmur, diaplikasikan tugal pagi hari"
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#D6D2C5] text-sm"
              />
            </div>

            <div className="p-3 rounded-xl bg-[#F4F3EE] border border-[#E5E2D9] text-xs text-[#57534E] flex flex-wrap gap-4 tabular-nums">
              <span>
                Total Berat: <strong className="text-[#141815]">{fertTotalKg} kg</strong>
              </span>
              <span>
                Biaya Pupuk Dicatat: <strong className="text-[#141815]">{formatIdr(fertCostToSave)}</strong>
              </span>
              <span>Otomatis disinkronkan ke Buku Kas</span>
            </div>

            {/* Active Weather Gatekeeper Warning */}
            {weatherRequiresConfirm && (
              <div
                role="alert"
                className={`p-4 rounded-xl border space-y-3 ${
                  weather.status === 'HEAVY_RAIN' || weatherAdvisory.hasHeavyRain48h
                    ? 'bg-[#FDECEC] border-[#9B2226] text-[#9B2226]'
                    : 'bg-[#FEF3C7] border-[#B45309] text-[#78350F]'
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

                <label className="flex items-center gap-2.5 min-h-[48px] p-2.5 rounded-lg bg-white border border-current/40 cursor-pointer text-xs font-bold text-[#141815]">
                  <input
                    type="checkbox"
                    checked={weatherRiskConfirmed}
                    onChange={(e) => setWeatherRiskConfirmed(e.target.checked)}
                    className="w-5 h-5 accent-[#B45309]"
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
                className="p-4 rounded-xl bg-[#FDECEC] border border-[#9B2226] text-[#9B2226] space-y-3"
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

                <label className="flex items-center gap-2.5 min-h-[48px] p-2.5 rounded-lg bg-white border border-[#9B2226] cursor-pointer text-xs font-bold text-[#141815]">
                  <input
                    type="checkbox"
                    checked={riskConfirmed}
                    onChange={(e) => setRiskConfirmed(e.target.checked)}
                    className="w-5 h-5 accent-[#9B2226]"
                  />
                  <span>
                    Saya memahami risiko volatilisasi NH₃ / fiksasi fosfat (&lt;{' '}
                    {incompatWarning.requiredMinGapDays ?? 14} hari) dan tetap ingin mencatat aplikasi ini.
                  </span>
                </label>
              </div>
            )}

            {(incompatWarning.noPhysicalMixNotices?.length ?? 0) > 0 && (
              <div className="p-3.5 rounded-xl bg-[#FEF3C7] border border-[#B45309] text-[#78350F] text-xs space-y-1">
                <div className="font-extrabold">NO_PHYSICAL_MIX · Larangan Pencampuran Kering</div>
                {incompatWarning.noPhysicalMixNotices.map((msg, i) => (
                  <p key={i}>{msg}</p>
                ))}
              </div>
            )}

            {fertError && (
              <div role="alert" className="p-3 rounded-xl bg-[#FDECEC] text-[#9B2226] text-sm font-semibold">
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
                className="min-h-[48px] px-4 py-2 rounded-xl border border-[#D6D2C5] text-sm font-semibold text-[#141815]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={
                  (incompatWarning.hasConflict && !riskConfirmed) ||
                  (weatherRequiresConfirm && !weatherRiskConfirmed)
                }
                className={`min-h-[48px] px-5 py-2 rounded-xl text-sm font-bold flex items-center gap-2 ${
                  (incompatWarning.hasConflict && !riskConfirmed) ||
                  (weatherRequiresConfirm && !weatherRiskConfirmed)
                    ? 'bg-[#E5E2D9] text-[#57534E] cursor-not-allowed'
                    : 'bg-[#1C5D24] hover:bg-[#2E7D32] text-white'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>{editingFertId ? 'Simpan Perubahan' : 'Simpan Pemupukan'}</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Workspace Tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Sub-bagian Lahan dan Pupuk Jagung"
          className="grid grid-cols-2 sm:flex sm:flex-wrap lg:flex-nowrap w-full lg:w-auto bg-white border border-[#D6D2C5] rounded-xl p-1 gap-1 self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeKebunTab === 'dual_mode'}
            onClick={() => setActiveKebunTab('dual_mode')}
            className={`min-h-[44px] px-2.5 sm:px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors ${
              activeKebunTab === 'dual_mode'
                ? 'bg-[#1C5D24] text-white'
                : 'text-[#57534E] hover:bg-[#F4F3EE]'
            }`}
          >
            Rekomendasi Dual-Mode
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeKebunTab === 'pmh_kios'}
            onClick={() => setActiveKebunTab('pmh_kios')}
            className={`min-h-[44px] px-2.5 sm:px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors ${
              activeKebunTab === 'pmh_kios'
                ? 'bg-[#1C5D24] text-white'
                : 'text-[#57534E] hover:bg-[#F4F3EE]'
            }`}
          >
            Matriks Balitsereal &amp; Kios
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeKebunTab === 'rab'}
            onClick={() => setActiveKebunTab('rab')}
            className={`min-h-[44px] px-2.5 sm:px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-colors ${
              activeKebunTab === 'rab'
                ? 'bg-[#1C5D24] text-white'
                : 'text-[#57534E] hover:bg-[#F4F3EE]'
            }`}
          >
            Estimasi RAB &amp; Benih
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeKebunTab === 'riwayat'}
            onClick={() => setActiveKebunTab('riwayat')}
            className={`min-h-[44px] px-2.5 sm:px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 tabular-nums transition-colors ${
              activeKebunTab === 'riwayat'
                ? 'bg-[#1C5D24] text-white'
                : 'text-[#57534E] hover:bg-[#F4F3EE]'
            }`}
          >
            Riwayat Pupuk ({blockFerts.length})
          </button>
        </div>

        {fertSavedNotice && (
          <div className="text-xs font-bold text-[#1C5D24] flex items-start sm:items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <span className="break-words">{fertSavedNotice}</span>
          </div>
        )}
      </div>

      {/* Tab 1 */}
      {activeKebunTab === 'dual_mode' && (
        <DualModeFertilizerSection
          block={block}
          farmerMode={farmerMode}
          onQuickLogFertilizer={handlePrefillFertilization}
        />
      )}

      {/* Tab 3: Pre-planting RAB & Seed Estimator */}
      {activeKebunTab === 'rab' && <RabEstimatorCard block={block} plan={plan} />}

      {/* Tab 2: Balitsereal Dose Matrix & Kiosk Converter */}
      {activeKebunTab === 'pmh_kios' && (
        <div className="space-y-6">
          <section className="bg-white rounded-2xl border border-[#E5E2D9] overflow-hidden">
            <div className="px-4 sm:px-5 py-4 border-b border-[#E5E2D9] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#141815]">
                  Matriks Dosis Rekomendasi Balitsereal ({plan.splitsPerSeason}× Split/Musim)
                </h2>
                <p className="text-xs text-[#57534E] mt-0.5 break-words">{plan.splitReason}</p>
              </div>
              <div className="text-xs font-bold text-[#1C5D24] break-words">
                {plan.scheduleLabels.join(' · ')}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left border-collapse">
                <thead>
                  <tr className="bg-[#F4F3EE] border-b border-[#E5E2D9] text-xs font-bold text-[#57534E] uppercase">
                    <th className="px-5 py-3">Jenis Pupuk</th>
                    <th className="px-4 py-3 text-right">Dosis/ha/Musim</th>
                    <th className="px-4 py-3 text-right">Per Aplikasi</th>
                    <th className="px-4 py-3 text-right">Total Petak/Musim</th>
                    <th className="px-5 py-3 text-right">Kebutuhan Sak Kios</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E2D9] text-sm">
                  {plan.doses.map((d) => (
                    <tr key={d.type} className="hover:bg-[#FAFAF7]">
                      <td className="px-5 py-3.5 font-bold text-[#141815]">
                        {d.name}
                        <div className="text-xs font-normal text-[#57534E] tabular-nums">
                          Kemasan {d.sackWeightKg} kg/sak
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums">
                        {d.kgPerHaSeason.toFixed(1)} kg/ha
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-[#2E7D32]">
                        {d.kgPerApplication.toFixed(1)} kg ({d.sacksPerApplication} sak)
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums">
                        {d.kgPerBlockSeason.toLocaleString('id-ID')} kg
                      </td>
                      <td className="px-5 py-3.5 text-right font-extrabold text-[#1C5D24] tabular-nums">
                        {d.totalSacksSeason} sak
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Kiosk Converter */}
          <section className="bg-white rounded-2xl border border-[#E5E2D9] p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Calculator className="w-5 h-5 text-[#1C5D24] shrink-0" aria-hidden="true" />
                <div>
                  <h2 className="text-lg font-bold text-[#141815]">
                    Kalkulator Konversi Pupuk Kios Jagung
                  </h2>
                  <p className="text-xs text-[#57534E]">
                    Substitusi setara Urea ↔ ZA / SP-36 ↔ TSP &amp; konversi majemuk Phonska Subsidi vs Non-Subsidi
                  </p>
                </div>
              </div>

              <div className="inline-flex flex-wrap sm:flex-nowrap max-w-full bg-[#F4F3EE] border border-[#D6D2C5] rounded-xl p-1 gap-1 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setConverterMode('single')}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 ${
                    converterMode === 'single' ? 'bg-[#1C5D24] text-white' : 'text-[#57534E]'
                  }`}
                >
                  Substitusi Tunggal
                </button>
                <button
                  type="button"
                  onClick={() => setConverterMode('npk')}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 ${
                    converterMode === 'npk' ? 'bg-[#1C5D24] text-white' : 'text-[#57534E]'
                  }`}
                >
                  Konversi ke Majemuk NPK
                </button>
              </div>
            </div>

            {converterMode === 'single' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                <div className="space-y-3">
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
                              ? 'bg-[#1C5D24] text-white border-[#1C5D24]'
                              : 'bg-[#F4F3EE] text-[#141815] border-[#D6D2C5] hover:bg-[#EAE7DE]'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="sub-source" className="block text-xs font-bold text-[#141815] mb-1">
                        Pupuk Tunggal Acuan
                      </label>
                      <select
                        id="sub-source"
                        value={subSourceId}
                        onChange={(e) => handleChangeSubSource(e.target.value as SingleFertilizerOptionId)}
                        className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] bg-white text-sm font-semibold"
                      >
                        {Object.values(SINGLE_FERTILIZER_OPTIONS).map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="sub-target" className="block text-xs font-bold text-[#141815] mb-1">
                        Pupuk Pengganti ({sourceSpec.nutrientName})
                      </label>
                      <select
                        id="sub-target"
                        value={subTargetId}
                        onChange={(e) => setSubTargetId(e.target.value as SingleFertilizerOptionId)}
                        className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] bg-white text-sm font-semibold"
                      >
                        {compatibleTargets.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="sub-kg" className="block text-xs font-bold text-[#141815] mb-1">
                      Jumlah Pupuk Asal (kg)
                    </label>
                    <input
                      id="sub-kg"
                      type="number"
                      min={0}
                      step={5}
                      value={subSourceKg}
                      onChange={(e) => setSubSourceKg(e.target.value)}
                      className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] text-sm font-bold tabular-nums"
                    />
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#F4F3EE] border border-[#E5E2D9] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold uppercase text-[#57534E]">
                      Hasil Konversi Setara {singleConvResult.nutrientName}
                    </div>
                    {singleConvResult.isCompatibleGroup && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#EEF4EA] text-[#1C5D24] tabular-nums">
                        Rasio {singleConvResult.equivalenceRatio.toFixed(3)}×
                      </span>
                    )}
                  </div>
                  <div className="text-sm text-[#57534E] tabular-nums">
                    Hara murni {singleConvResult.nutrientName}:{' '}
                    <strong className="text-[#141815]">{singleConvResult.pureNutrientKg} kg</strong>
                  </div>
                  <div className="text-xl font-extrabold text-[#1C5D24] tabular-nums">
                    {singleConvResult.targetKg.toLocaleString('id-ID')} kg {singleConvResult.targetLabel}
                  </div>
                  <div className="text-sm font-bold text-[#2E7D32] tabular-nums">
                    Kebutuhan Kios: {singleConvResult.targetSacks} sak (@ {singleConvResult.sackWeightKg} kg)
                  </div>
                  <p className="text-xs text-[#57534E] pt-1 border-t border-[#E5E2D9]">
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
                        className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] text-white text-xs font-bold inline-flex items-center gap-1.5"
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
                    <label htmlFor="npk-formula" className="block text-xs font-bold text-[#141815] mb-1">
                      Formula NPK Tersedia di Kios
                    </label>
                    <select
                      id="npk-formula"
                      value={npkFormula}
                      onChange={(e) => setNpkFormula(e.target.value as NpkFormulaCode)}
                      className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] bg-white text-sm font-semibold text-[#141815]"
                    >
                      {Object.values(COMPOUND_FORMULA_SPECS).map((cf) => (
                        <option key={cf.id} value={cf.id}>
                          {cf.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <span className="block text-xs font-bold text-[#141815] mb-1">Periode Hitung</span>
                    <div className="inline-flex bg-[#F4F3EE] border border-[#D6D2C5] rounded-xl p-1">
                      <button
                        type="button"
                        onClick={() => setNpkUseSplit(false)}
                        className={`min-h-[38px] px-3 rounded-lg text-xs font-bold ${
                          !npkUseSplit ? 'bg-[#1C5D24] text-white' : 'text-[#57534E]'
                        }`}
                      >
                        1 Musim Penuh
                      </button>
                      <button
                        type="button"
                        onClick={() => setNpkUseSplit(true)}
                        className={`min-h-[38px] px-3 rounded-lg text-xs font-bold ${
                          npkUseSplit ? 'bg-[#1C5D24] text-white' : 'text-[#57534E]'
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
                      ? 'bg-[#EEF4EA] border-[#1C5D24]/40 text-[#1C5D24]'
                      : 'bg-[#FEF3C7]/75 border-[#B45309]/50 text-[#78350F]'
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
                  <p className="text-xs text-[#141815] leading-relaxed">{npkResult.subsidyNote}</p>
                </div>

                <div
                  className={`p-4 rounded-xl border space-y-1.5 ${
                    npkResult.evaluation.suitability === 'optimal'
                      ? 'bg-[#EEF4EA]/60 border-[#1C5D24]/35 text-[#1C5D24]'
                      : 'bg-[#FEF3C7] border-[#B45309] text-[#78350F]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-extrabold">{npkResult.evaluation.pathwayTitle}</div>
                    <span
                      className={`text-[11px] font-extrabold px-2 py-0.5 rounded-md ${
                        npkResult.evaluation.suitability === 'optimal'
                          ? 'bg-[#1C5D24] text-white'
                          : 'bg-[#B45309] text-white'
                      }`}
                    >
                      {npkResult.evaluation.badgeLabel}
                    </span>
                  </div>
                  <p className="text-xs text-[#141815]">{npkResult.evaluation.summary}</p>
                  <p className="text-xs font-semibold text-[#141815]">
                    Rekomendasi: {npkResult.evaluation.recommendation}
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-[#F4F3EE] border border-[#E5E2D9] space-y-2.5">
                    <div className="text-xs font-bold uppercase text-[#57534E]">
                      Jangkar Unsur Pembatas ({npkResult.limitingNutrient}) — Bebas Overdosis
                    </div>
                    <div className="text-xl sm:text-2xl font-extrabold text-[#1C5D24] tabular-nums">
                      {npkResult.npkKg} kg {npkResult.formulaLabel} ({npkResult.npkSacks} sak)
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                      <div className="bg-white rounded-lg p-2 border border-[#E5E2D9]">
                        <div className="text-[#57534E]">Cakupan N</div>
                        <div className="font-extrabold text-[#141815]">{npkResult.coveragePct.N}%</div>
                      </div>
                      <div className="bg-white rounded-lg p-2 border border-[#E5E2D9]">
                        <div className="text-[#57534E]">Cakupan P₂O₅</div>
                        <div className="font-extrabold text-[#141815]">{npkResult.coveragePct.P2O5}%</div>
                      </div>
                      <div className="bg-white rounded-lg p-2 border border-[#E5E2D9]">
                        <div className="text-[#57534E]">Cakupan K₂O</div>
                        <div className="font-extrabold text-[#141815]">{npkResult.coveragePct.K2O}%</div>
                      </div>
                    </div>
                      <div className="text-[11px] font-semibold text-[#141815] tabular-nums space-y-1">
                        <div>
                          {npkResult.suppliedByNpkKg.S > 0
                            ? `Suplai Sulfur bawaan: +${npkResult.suppliedByNpkKg.S} kg S (mencegah daun muda kuning pucat).`
                            : 'Formula ini 0% Sulfur — pantau daun muda dan siapkan ZA bila perlu.'}
                        </div>
                        {npkResult.suppliedByNpkKg.Zn > 0 && (
                          <div className="text-[#1C5D24] font-bold">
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
                            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] text-white text-xs font-bold inline-flex items-center gap-1.5"
                          >
                            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Catat {npkResult.formulaLabel} ({npkResult.npkKg} kg)</span>
                          </button>
                        </div>
                      )}
                    </div>

                  <div className="p-4 rounded-xl bg-[#F4F3EE] border border-[#E5E2D9] space-y-2.5">
                    <div className="text-xs font-bold uppercase text-[#57534E]">
                      Kekurangan Hara Wajib Top-Up (Pupuk Tunggal)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-sm tabular-nums text-[#141815]">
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
                          className="px-2.5 py-1 rounded-lg bg-white border border-[#1C5D24]/40 hover:bg-[#1C5D24] hover:text-white text-[11px] font-bold text-[#1C5D24] transition-colors"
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
                          className="px-2.5 py-1 rounded-lg bg-white border border-[#1C5D24]/40 hover:bg-[#1C5D24] hover:text-white text-[11px] font-bold text-[#1C5D24] transition-colors"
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
                          className="px-2.5 py-1 rounded-lg bg-white border border-[#1C5D24]/40 hover:bg-[#1C5D24] hover:text-white text-[11px] font-bold text-[#1C5D24] transition-colors"
                        >
                          Catat Top-Up KCl
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-[#57534E] pt-1 border-t border-[#E5E2D9]">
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
        <section className="bg-white rounded-2xl border border-[#E5E2D9] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5E2D9] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#141815]">
                Riwayat Realisasi Pemupukan Petak
              </h2>
              <p className="text-xs text-[#57534E] mt-0.5 tabular-nums">
                Kepatuhan hara murni MT {selectedSeason}: <strong>{seasonalElementalCompliance.overallPct}%</strong> · N {seasonalElementalCompliance.appliedN}/{seasonalElementalCompliance.targetN} kg ({seasonalElementalCompliance.nPct}%) · P₂O₅ {seasonalElementalCompliance.appliedP}/{seasonalElementalCompliance.targetP} kg ({seasonalElementalCompliance.pPct}%) · K₂O {seasonalElementalCompliance.appliedK}/{seasonalElementalCompliance.targetK} kg ({seasonalElementalCompliance.kPct}%)
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="fert-season-filter" className="text-xs font-bold text-[#57534E]">
                Musim:
              </label>
              <select
                id="fert-season-filter"
                value={selectedSeason}
                onChange={(e) => setSelectedSeason(Number(e.target.value))}
                className="min-h-[38px] px-2.5 rounded-lg border border-[#D6D2C5] bg-white text-xs font-bold text-[#141815]"
              >
                {seasonOptions.map((sn) => (
                  <option key={sn} value={sn}>
                    MT ke-{sn}{sn === activeSeason ? ' (Aktif)' : ' (Arsip)'}
                  </option>
                ))}
              </select>
              <span className="text-xs font-semibold text-[#57534E] tabular-nums">
                {blockFerts.length} aplikasi
              </span>
            </div>
          </div>
          {blockFerts.length === 0 ? (
            <div className="p-6 text-center text-sm text-[#57534E]">
              Belum ada catatan pemupukan untuk Musim Tanam ke-{selectedSeason} petak jagung ini.
            </div>
          ) : (
            <div className="divide-y divide-[#E5E2D9]">
              {blockFerts.map((f) => (
                <div
                  key={f.id}
                  className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-[#141815] break-words">
                      {FERTILIZER_LABELS[f.fertilizer_type]}
                    </div>
                    <div className="text-xs text-[#57534E] mt-0.5 tabular-nums break-words">
                      MT {getRecordSeason(f)} · {f.date} · {f.split_phase}
                      {f.risk_override_confirmed && (
                        <span className="text-[#9B2226] font-bold"> · Override Jeda Kimiawi</span>
                      )}
                    </div>
                    {f.notes && <div className="text-xs text-[#141815] mt-1 break-words">{f.notes}</div>}
                  </div>
                  <div className="flex flex-wrap sm:flex-nowrap items-center justify-between sm:justify-end gap-2.5 sm:gap-3 w-full sm:w-auto shrink-0">
                    <div className="text-left sm:text-right tabular-nums">
                      <div className="text-sm font-extrabold text-[#1C5D24]">
                        {f.sacks_used} sak ({f.total_kg} kg)
                      </div>
                      <div className="text-xs text-[#57534E]">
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
                            className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#D6D2C5] bg-white hover:bg-[#F4F3EE] text-xs font-bold text-[#141815] flex items-center gap-1"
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
                                className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#9B2226] text-white text-xs font-bold"
                              >
                                Hapus?
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteFertId(null)}
                                className="min-h-[38px] px-2 py-1.5 rounded-lg border border-[#D6D2C5] text-xs font-semibold text-[#57534E]"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteFertId(f.id)}
                              aria-label={`Hapus pemupukan ${f.date}`}
                              className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#9B2226]/35 bg-[#FDECEC] hover:bg-[#FDECEC]/80 text-xs font-bold text-[#9B2226] flex items-center gap-1"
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
          className="fixed inset-0 z-50 bg-[#141815]/60 flex items-end md:items-center justify-center p-0 md:p-4"
        >
          <div className="bg-white w-full md:max-w-2xl rounded-t-3xl md:rounded-2xl border border-[#E5E2D9] overflow-hidden max-h-[92dvh] flex flex-col">
            <div className="md:hidden w-10 h-1 bg-[#D6D2C5] rounded-md mx-auto mt-2.5 shrink-0" aria-hidden="true" />
            <div className="px-5 py-3.5 md:py-4 border-b border-[#E5E2D9] flex items-center justify-between shrink-0">
              <h2 id="add-block-title" className="text-lg font-bold text-[#141815]">
                Daftarkan Petak Jagung Baru
              </h2>
              <button
                type="button"
                onClick={() => setShowAddBlockModal(false)}
                aria-label="Tutup form tambah petak"
                className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-[#57534E] hover:bg-[#F4F3EE]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleCreateBlock}
              className="p-4 sm:p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="nb-farmer" className="block text-xs font-bold text-[#141815] mb-1">
                    Nama Petani
                  </label>
                  <input
                    id="nb-farmer"
                    type="text"
                    placeholder="Mis. Slamet Widodo"
                    value={newFarmerName}
                    onChange={(e) => setNewFarmerName(e.target.value)}
                    required
                    className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="nb-village" className="block text-xs font-bold text-[#141815] mb-1">
                    Nama Desa / Kecamatan
                  </label>
                  <input
                    id="nb-village"
                    type="text"
                    value={newVillageName}
                    onChange={(e) => setNewVillageName(e.target.value)}
                    required
                    className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="nb-group" className="block text-xs font-bold text-[#141815] mb-1">
                    Kode Kelompok Tani
                  </label>
                  <input
                    id="nb-group"
                    type="text"
                    value={newGroupCode}
                    onChange={(e) => setNewGroupCode(e.target.value)}
                    required
                    className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] text-sm font-mono uppercase"
                  />
                </div>
                <div>
                  <label htmlFor="nb-cohort" className="block text-xs font-bold text-[#141815] mb-1">
                    Kelompok Perlakuan Riset
                  </label>
                  <select
                    id="nb-cohort"
                    value={newCohort}
                    onChange={(e) => setNewCohort(e.target.value as TreatmentCohort)}
                    className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] bg-white text-sm font-semibold"
                  >
                    <option value="PERLAKUAN_BUDIDAYA_TERPADU">{COHORT_LABELS.PERLAKUAN_BUDIDAYA_TERPADU}</option>
                    <option value="DEMPLOT_PENDAMPINGAN">{COHORT_LABELS.DEMPLOT_PENDAMPINGAN}</option>
                    <option value="BLOK_KONTROL_SWADAYA">{COHORT_LABELS.BLOK_KONTROL_SWADAYA}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="nb-block" className="block text-xs font-bold text-[#141815] mb-1">
                    Nama Petak Lahan
                  </label>
                  <input
                    id="nb-block"
                    type="text"
                    placeholder="Petak B - Sawah Tadah Hujan"
                    value={newBlockName}
                    onChange={(e) => setNewBlockName(e.target.value)}
                    required
                    className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="nb-area" className="block text-xs font-bold text-[#141815] mb-1">
                    Luas (ha)
                  </label>
                  <input
                    id="nb-area"
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={newAreaHa}
                    onChange={(e) => setNewAreaHa(e.target.value)}
                    required
                    className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] text-sm tabular-nums"
                  />
                </div>
              </div>

              <CornVarietySelector
                idPrefix="nb"
                varietyType={newVarietyType}
                varietyCode={newVarietyCode}
                compact
                onChange={(next) => {
                  setNewVarietyType(next.varietyType);
                  setNewVarietyCode(next.varietyCode);
                  setNewVarietyName(next.varietyName);
                }}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="nb-date" className="block text-xs font-bold text-[#141815] mb-1">
                    Tanggal Tanam
                  </label>
                  <input
                    id="nb-date"
                    type="date"
                    value={newPlantingDate}
                    onChange={(e) => setNewPlantingDate(e.target.value)}
                    required
                    className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="nb-spacing" className="block text-xs font-bold text-[#141815] mb-1">
                    Jarak Tanam
                  </label>
                  <select
                    id="nb-spacing"
                    value={newSpacing}
                    onChange={(e) => setNewSpacing(e.target.value as PlantingSpacingId)}
                    className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] bg-white text-sm"
                  >
                    {Object.values(PLANTING_SPACING_PRESETS).map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        {sp.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="nb-soil" className="block text-xs font-bold text-[#141815] mb-1">
                    Jenis Tanah
                  </label>
                  <select
                    id="nb-soil"
                    value={newSoilType}
                    onChange={(e) => setNewSoilType(e.target.value as SoilType)}
                    className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] bg-white text-sm"
                  >
                    <option value="mineral_fertile">Mineral Subur</option>
                    <option value="pmk">Lahan Kering Masam (PMK)</option>
                    <option value="sandy">Berpasir</option>
                    <option value="tidal_swamp">Pasang Surut / Rawa</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="nb-topo" className="block text-xs font-bold text-[#141815] mb-1">
                    Topografi
                  </label>
                  <select
                    id="nb-topo"
                    value={newTopography}
                    onChange={(e) => setNewTopography(e.target.value as Topography)}
                    className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] bg-white text-sm"
                  >
                    <option value="flat">Datar (&lt;8%)</option>
                    <option value="undulating">Bergelombang (8–15%)</option>
                    <option value="hilly">Berbukit (&gt;15%)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="nb-seed" className="block text-xs font-bold text-[#141815] mb-1">
                    Status Benih
                  </label>
                  <select
                    id="nb-seed"
                    value={newSeedStatus}
                    onChange={(e) => setNewSeedStatus(e.target.value as SeedStatus)}
                    className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] bg-white text-sm"
                  >
                    <option value="certified">Benih Unggul Bersertifikat</option>
                    <option value="non_certified">Turunan / Non-Sertifikat (75%)</option>
                  </select>
                </div>
              </div>

              <GardenLocationPicker
                coords={newLat !== null && newLng !== null ? { lat: newLat, lng: newLng } : null}
                onChangeCoords={(picked) => {
                  setNewLat(picked?.lat ?? null);
                  setNewLng(picked?.lng ?? null);
                }}
                helperText="Pilih titik petak jagung melalui GPS, Google Maps, atau masukkan koordinat lahan langsung."
              />

              {blockError && (
                <div role="alert" className="p-3 rounded-xl bg-[#FDECEC] text-[#9B2226] text-sm font-semibold">
                  {blockError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddBlockModal(false)}
                  className="min-h-[48px] px-4 py-2 rounded-xl border border-[#D6D2C5] text-sm font-semibold text-[#141815]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="min-h-[48px] px-5 py-2 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] text-white text-sm font-bold"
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
