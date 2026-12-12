import {
  EXPERT_CORN_NUTRIENT_MATRIX,
  getVarietyCatalogItem,
  PLANTING_SPACING_PRESETS,
  VARIETY_SPECS,
} from '../data/fertilizerKnowledge';
import type {
  BlockProfile,
  CornFertilizationPlan,
  CornPhaseCode,
  FertilizationLog,
  FertilizerDoseItem,
  FertilizerType,
  IncompatibilityWarning,
  LabCorrection,
  LandClass,
  SoilType,
  Topography,
} from '../types/agronomy';

export const FERTILIZER_LABELS: Record<FertilizerType, string> = {
  UREA: 'Urea (46% N)',
  ZA: 'ZA (21% N + 24% S)',
  SP36: 'SP-36 (36% P₂O₅)',
  TSP: 'TSP (46% P₂O₅)',
  KCL: 'KCl / MOP (60% K₂O)',
  DOLOMIT: 'Dolomit (18% MgO)',
  ZNSO4: 'Zinc Sulfat / ZnSO₄ (22% Zn)',
  NPK_PHONSKA: 'NPK Phonska Subsidi (15-10-12+10%S)',
  NPK_PHONSKA_PLUS: 'NPK Phonska Plus Non-Subsidi (15-15-15+9%S+0,2%Zn)',
  NPK_15_15_15: 'NPK 15-15-15 (Komersial Seimbang)',
  NPK_16_16_16: 'NPK 16-16-16 (Mutiara / Larut Cepat)',
};

export const ESTIMATED_PRICE_PER_KG_IDR: Record<FertilizerType, number> = {
  UREA: 2250,
  ZA: 4300,
  SP36: 5400,
  TSP: 7200,
  KCL: 7600,
  DOLOMIT: 1600,
  ZNSO4: 18500,
  NPK_PHONSKA: 2300,
  NPK_PHONSKA_PLUS: 10500,
  NPK_15_15_15: 8800,
  NPK_16_16_16: 14500,
};

export const FERTILIZER_NUTRIENT_CONTENT: Record<
  FertilizerType,
  { N: number; P2O5: number; K2O: number; S: number; MgO: number; Zn: number }
> = {
  UREA: { N: 0.46, P2O5: 0, K2O: 0, S: 0, MgO: 0, Zn: 0 },
  ZA: { N: 0.21, P2O5: 0, K2O: 0, S: 0.24, MgO: 0, Zn: 0 },
  SP36: { N: 0, P2O5: 0.36, K2O: 0, S: 0, MgO: 0, Zn: 0 },
  TSP: { N: 0, P2O5: 0.46, K2O: 0, S: 0, MgO: 0, Zn: 0 },
  KCL: { N: 0, P2O5: 0, K2O: 0.6, S: 0, MgO: 0, Zn: 0 },
  DOLOMIT: { N: 0, P2O5: 0, K2O: 0, S: 0, MgO: 0.18, Zn: 0 },
  ZNSO4: { N: 0, P2O5: 0, K2O: 0, S: 0.11, MgO: 0, Zn: 0.22 },
  NPK_PHONSKA: { N: 0.15, P2O5: 0.1, K2O: 0.12, S: 0.1, MgO: 0, Zn: 0 },
  NPK_PHONSKA_PLUS: { N: 0.15, P2O5: 0.15, K2O: 0.15, S: 0.09, MgO: 0, Zn: 0.002 },
  NPK_15_15_15: { N: 0.15, P2O5: 0.15, K2O: 0.15, S: 0, MgO: 0, Zn: 0 },
  NPK_16_16_16: { N: 0.16, P2O5: 0.16, K2O: 0.16, S: 0, MgO: 0, Zn: 0 },
};

export function getSackWeightKg(type: FertilizerType): number {
  if (type === 'ZNSO4' || type === 'NPK_PHONSKA_PLUS') return 25;
  return 50;
}

export function classifyLand(soilType: SoilType, topography: Topography): LandClass {
  if (soilType === 'tidal_swamp') return 'PASANG_SURUT';
  if (soilType === 'sandy' || topography === 'hilly') return 'S3';
  if (soilType === 'mineral_fertile' && topography === 'flat') return 'S1';
  return 'S2';
}

export function calculateCornHst(
  plantingDate: string,
  referenceDate: string = new Date().toISOString().slice(0, 10)
): number {
  const start = Date.parse(`${plantingDate}T00:00:00Z`);
  const ref = Date.parse(`${referenceDate}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(ref)) return 0;
  return Math.max(0, Math.round((ref - start) / (1000 * 60 * 60 * 24)));
}

export function getCornPhase(
  plantingDate: string,
  referenceDate?: string
): {
  hstDays: number;
  phaseCode: CornPhaseCode;
  phaseLabel: string;
} {
  const hstDays = calculateCornHst(plantingDate, referenceDate);
  if (hstDays === 0) {
    return {
      hstDays,
      phaseCode: 'PRA_TANAM',
      phaseLabel: 'Pra-Tanam / Saat Tanam (0 HST)',
    };
  }
  if (hstDays <= 20) {
    return {
      hstDays,
      phaseCode: 'V1_V5',
      phaseLabel: `Vegetatif Awal (${hstDays} HST · V1–V5)`,
    };
  }
  if (hstDays <= 50) {
    return {
      hstDays,
      phaseCode: 'V6_VT',
      phaseLabel: `Vegetatif Cepat–Malai (${hstDays} HST · V6–VT)`,
    };
  }
  if (hstDays <= 75) {
    return {
      hstDays,
      phaseCode: 'R1_R3',
      phaseLabel: `Silking–Isi Biji (${hstDays} HST · R1–R3)`,
    };
  }
  return {
    hstDays,
    phaseCode: 'R4_R6',
    phaseLabel: `Pemasakan–Panen (${hstDays} HST · R4–R6)`,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function calculateCornFertilizationPlan(
  block: Pick<
    BlockProfile,
    | 'area_ha'
    | 'planting_date'
    | 'planting_spacing'
    | 'variety_type'
    | 'variety_code'
    | 'total_plants'
    | 'soil_type'
    | 'topography'
    | 'seed_status'
    | 'lab_correction'
  >,
  options: { referenceDate?: string; applyLabCorrection?: boolean } = {}
): CornFertilizationPlan {
  const applyLab = options.applyLabCorrection ?? false;
  const landClass = classifyLand(block.soil_type, block.topography);
  const spacingMeta = PLANTING_SPACING_PRESETS[block.planting_spacing] ?? PLANTING_SPACING_PRESETS['75x20'];
  const populationPerHa =
    block.area_ha > 0 && block.total_plants > 0
      ? Math.round(block.total_plants / block.area_ha)
      : spacingMeta.plantsPerHa;

  const phaseMeta = getCornPhase(block.planting_date, options.referenceDate);
  const baseMatrix = EXPERT_CORN_NUTRIENT_MATRIX[landClass];
  const varietySpec = VARIETY_SPECS[block.variety_type] ?? VARIETY_SPECS.hibrida;
  const catalogVariety = block.variety_code
    ? getVarietyCatalogItem(block.variety_code, block.variety_type)
    : null;

  const seedCalibration = block.seed_status === 'non_certified' ? 0.75 : 1.0;
  const isHypotheticalBlanket = block.seed_status === 'non_certified';
  const doseMult = catalogVariety ? catalogVariety.doseMultiplier : varietySpec.doseMultiplier;
  const combinedScale = seedCalibration * doseMult;

  const splitsPerSeason: 2 | 3 =
    (block.variety_type === 'komposit' || block.variety_type === 'jagung_pulut') &&
    block.soil_type === 'mineral_fertile' &&
    block.topography === 'flat'
      ? 2
      : 3;

  const splitReason =
    splitsPerSeason === 3
      ? 'Aplikasi 3× (Dasar 0–7 HST, Susulan I 21–25 HST, Susulan II 35–42 HST) mengoptimalkan serapan N di fase pengisian tongkol dan menekan pencucian hara.'
      : 'Komposit / Pulut pada lahan datar subur dapat dipupuk 2× (Dasar 0–7 HST & Susulan I 25–30 HST) dengan biaya tenaga kerja lebih hemat.';

  const scheduleLabels =
    splitsPerSeason === 3
      ? [
          'Dasar (0–7 HST)',
          'Susulan I (21–25 HST)',
          'Susulan II (35–42 HST / Cek BWD)',
        ]
      : ['Dasar (0–7 HST)', 'Susulan Utama (25–30 HST)'];

  const lab: LabCorrection | undefined = applyLab ? block.lab_correction : undefined;
  const antagonismAlerts: string[] = [];
  const labAdjustmentNotes: string[] = [];

  let nFactor = 1.0;
  let pFactor = 1.0;
  let kFactor = 1.0;
  let mgFactor = 1.0;

  if (lab) {
    if (lab.bwdScore !== undefined && lab.bwdScore < 3.5) {
      nFactor = 1.15;
      labAdjustmentNotes.push(`Skor BWD rendah (${lab.bwdScore} < 3,5): dosis Urea dinaikkan +15% pada susulan.`);
    } else if (lab.bwdScore !== undefined && lab.bwdScore >= 4.5) {
      nFactor = 0.85;
      labAdjustmentNotes.push(`Skor BWD hijau pekat (${lab.bwdScore} ≥ 4,5): hemat dosis Urea susulan -15% untuk mencegah tanaman rebah.`);
    }
    if (lab.earLeafNPercent !== undefined && lab.earLeafNPercent < 2.8) {
      nFactor = Math.max(nFactor, 1.12);
      labAdjustmentNotes.push(`Daun Tongkol N (${lab.earLeafNPercent}% < 2,8%): kalibrasi Urea +12%.`);
    }
    if (lab.earLeafPPercent !== undefined && lab.earLeafPPercent < 0.25) {
      pFactor = 1.15;
      labAdjustmentNotes.push(`Daun Tongkol P (${lab.earLeafPPercent}% < 0,25%): kalibrasi SP-36 +15%.`);
    }
    if (lab.earLeafKPercent !== undefined && lab.earLeafKPercent < 1.8) {
      kFactor = 1.15;
      labAdjustmentNotes.push(`Daun Tongkol K (${lab.earLeafKPercent}% < 1,8%): kalibrasi KCl +15%.`);
    }
    if (lab.earLeafMgPercent !== undefined && lab.earLeafMgPercent < 0.2) {
      mgFactor = 1.2;
      labAdjustmentNotes.push(`Daun Tongkol Mg (${lab.earLeafMgPercent}% < 0,20%): kalibrasi Dolomit +20%.`);
    }
    if (lab.soilPh !== undefined && lab.soilPh < 5.2) {
      mgFactor = Math.max(mgFactor, 1.35);
      labAdjustmentNotes.push(`PUTK pH tanah masam (${lab.soilPh} < 5,2): tingkatkan Dolomit +35% di awal olah tanah.`);
    }
    if (
      lab.earLeafKPercent !== undefined &&
      lab.earLeafMgPercent !== undefined &&
      lab.earLeafMgPercent > 0 &&
      lab.earLeafKPercent / lab.earLeafMgPercent > 11
    ) {
      const ratio = round2(lab.earLeafKPercent / lab.earLeafMgPercent);
      antagonismAlerts.push(
        `Antagonisme K–Mg Daun Tongkol (Rasio ${ratio}:1): Kalium terlalu dominan menekan serapan Magnesium. Prioritaskan Dolomit dan hindari tambahan KCl berlebih.`
      );
    }
  }

  // Convert pure nutrient kg/ha into straight fertilizers
  const ureaHa = round1((baseMatrix.N / 0.46) * combinedScale * nFactor);
  const sp36Ha = round1((baseMatrix.P2O5 / 0.36) * combinedScale * pFactor);
  const kclHa = round1((baseMatrix.K2O / 0.6) * combinedScale * kFactor);
  const dolomitHa = round1((baseMatrix.MgO / 0.18) * combinedScale * mgFactor);
  const znso4Ha = round1((baseMatrix.Zn / 0.22) * combinedScale);

  const rawDoses: Array<{
    type: FertilizerDoseItem['type'];
    name: string;
    kgPerHaSeason: number;
    effectiveSplits: number;
  }> = [
    { type: 'UREA', name: 'Urea (46% N)', kgPerHaSeason: ureaHa, effectiveSplits: splitsPerSeason },
    { type: 'SP36', name: 'SP-36 (36% P₂O₅)', kgPerHaSeason: sp36Ha, effectiveSplits: 1 },
    { type: 'KCL', name: 'KCl / MOP (60% K₂O)', kgPerHaSeason: kclHa, effectiveSplits: 2 },
    { type: 'DOLOMIT', name: 'Dolomit (18% MgO)', kgPerHaSeason: dolomitHa, effectiveSplits: 1 },
    { type: 'ZNSO4', name: 'Zinc Sulfat / ZnSO₄ (22% Zn)', kgPerHaSeason: znso4Ha, effectiveSplits: 1 },
  ];

  const area = Math.max(0.1, block.area_ha);
  const doses: FertilizerDoseItem[] = rawDoses.map((item) => {
    const kgPerBlockSeason = round1(item.kgPerHaSeason * area);
    const kgPerApplication = round1(kgPerBlockSeason / item.effectiveSplits);
    const sackWeightKg = getSackWeightKg(item.type);
    const totalSacksSeason = kgPerBlockSeason > 0 ? Math.ceil(kgPerBlockSeason / sackWeightKg) : 0;
    const sacksPerApplication = kgPerApplication > 0 ? Math.ceil(kgPerApplication / sackWeightKg) : 0;
    return {
      type: item.type,
      name: item.name,
      kgPerHaSeason: item.kgPerHaSeason,
      kgPerBlockSeason,
      kgPerApplication,
      totalSacksSeason,
      sacksPerApplication,
      sackWeightKg,
      estimatedUnitCostIdr: ESTIMATED_PRICE_PER_KG_IDR[item.type],
    };
  });

  // Target grain yield scaled by seed status & variety
  const varietyYieldRatio =
    block.variety_type === 'komposit'
      ? 0.68
      : block.variety_type === 'jagung_pulut'
        ? 0.78
        : block.variety_type === 'jagung_manis'
          ? 0.85
          : 1.0;
  const targetDryGrainTonHa = round1(baseMatrix.targetDryGrainTonHa * varietyYieldRatio * seedCalibration);
  const targetNutrientsBlock = {
    N: round2(ureaHa * area * 0.46),
    P2O5: round2(sp36Ha * area * 0.36),
    K2O: round2(kclHa * area * 0.6),
  };

  return {
    landClass,
    populationPerHa,
    hstDays: phaseMeta.hstDays,
    phaseCode: phaseMeta.phaseCode,
    phaseLabel: phaseMeta.phaseLabel,
    targetDryGrainTonHa,
    calibrationFactor: seedCalibration,
    isHypotheticalBlanket,
    splitsPerSeason,
    splitReason,
    scheduleLabels,
    doses,
    targetNutrientsBlock,
    antagonismAlerts,
    labAdjustmentNotes,
  };
}

function diffDaysInclusive(dateA: string, dateB: string): number {
  const msA = Date.parse(`${dateA}T00:00:00Z`);
  const msB = Date.parse(`${dateB}T00:00:00Z`);
  if (Number.isNaN(msA) || Number.isNaN(msB)) return 999;
  return Math.round(Math.abs(msA - msB) / (1000 * 60 * 60 * 24));
}

export function checkFertilizerIncompatibility(
  newType: FertilizerType,
  newDate: string,
  existingBlockLogs: FertilizationLog[]
): IncompatibilityWarning {
  const isAmmoniumOrNpk = (t: FertilizerType) =>
    t === 'UREA' ||
    t === 'ZA' ||
    t === 'NPK_PHONSKA' ||
    t === 'NPK_PHONSKA_PLUS' ||
    t === 'NPK_15_15_15' ||
    t === 'NPK_16_16_16';
  const isDolomit = (t: FertilizerType) => t === 'DOLOMIT';
  const isPhosphateForDolomit = (t: FertilizerType) => t === 'SP36' || t === 'TSP';
  const isZn = (t: FertilizerType) => t === 'ZNSO4';

  const conflictingLogs: IncompatibilityWarning['conflictingLogs'] = [];
  const noPhysicalMixNotices: string[] = [];

  for (const log of existingBlockLogs) {
    const daysApart = diffDaysInclusive(newDate, log.date);

    // 21-day HIGH_BLOCK: DOLOMIT vs UREA / ZA / NPK
    if (
      daysApart < 21 &&
      ((isAmmoniumOrNpk(newType) && isDolomit(log.fertilizer_type)) ||
        (isDolomit(newType) && isAmmoniumOrNpk(log.fertilizer_type)))
    ) {
      conflictingLogs.push({
        logId: log.id,
        date: log.date,
        fertilizerType: log.fertilizer_type,
        daysApart,
        riskLevel: 'HIGH_BLOCK',
        minGapDays: 21,
        reason: `BAHAYA VOLATILISASI NH₃ · ${FERTILIZER_LABELS[newType]} & ${FERTILIZER_LABELS[log.fertilizer_type]} hanya berjarak ${daysApart} hari (wajib jeda minimal 21 hari agar Nitrogen tidak menguap).`,
      });
    } else if (
      // 14-day MEDIUM_WARN: DOLOMIT vs SP36 / TSP
      daysApart < 14 &&
      ((isPhosphateForDolomit(newType) && isDolomit(log.fertilizer_type)) ||
        (isDolomit(newType) && isPhosphateForDolomit(log.fertilizer_type)))
    ) {
      conflictingLogs.push({
        logId: log.id,
        date: log.date,
        fertilizerType: log.fertilizer_type,
        daysApart,
        riskLevel: 'MEDIUM_WARN',
        minGapDays: 14,
        reason: `PERINGATAN FIKSASI FOSFAT · ${FERTILIZER_LABELS[newType]} & ${FERTILIZER_LABELS[log.fertilizer_type]} berjarak ${daysApart} hari (jeda aman ≥14 hari agar P tidak terikat Kalsium).`,
      });
    } else if (
      daysApart === 0 &&
      ((newType === 'UREA' && isZn(log.fertilizer_type)) ||
        (isZn(newType) && log.fertilizer_type === 'UREA'))
    ) {
      noPhysicalMixNotices.push(
        `NO_PHYSICAL_MIX (0 hari): ${FERTILIZER_LABELS[newType]} & ${FERTILIZER_LABELS[log.fertilizer_type]} boleh diaplikasikan di lubang tugal berbeda, tetapi DILARANG dicampur kering dalam satu ember karena cepat mencair/menggumpal.`
      );
    }
  }

  if (newType === 'UREA') {
    noPhysicalMixNotices.push(
      'Larangan Campur Kering: Jangan mencampur Urea + KCl/ZnSO₄ berjam-jam sebelum tabur; campuran higroskopis cepat meleleh. Tabur segera atau pisahkan lubang tugal.'
    );
  } else if (newType === 'ZNSO4') {
    noPhysicalMixNotices.push(
      'Aplikasi ZnSO₄: Aplikasikan saat pemupukan Dasar (0–7 HST) terpisah dari kapur/Dolomit agar Seng tidak mengendap pada pH tinggi.'
    );
  }

  const highestRisk: IncompatibilityWarning['riskLevel'] = conflictingLogs.some(
    (c) => c.riskLevel === 'HIGH_BLOCK'
  )
    ? 'HIGH_BLOCK'
    : conflictingLogs.length > 0
      ? 'MEDIUM_WARN'
      : noPhysicalMixNotices.length > 0
        ? 'NO_PHYSICAL_MIX'
        : 'NONE';

  const requiredMinGapDays = conflictingLogs.some((c) => c.minGapDays === 21)
    ? 21
    : conflictingLogs.some((c) => c.minGapDays === 14)
      ? 14
      : undefined;

  if (conflictingLogs.length === 0) {
    return {
      hasConflict: false,
      severity: 'none',
      riskLevel: highestRisk,
      conflictingLogs: [],
      summary: '',
      noPhysicalMixNotices,
    };
  }

  return {
    hasConflict: true,
    severity: 'danger',
    riskLevel: highestRisk,
    requiredMinGapDays,
    conflictingLogs,
    summary: conflictingLogs[0].reason,
    noPhysicalMixNotices,
  };
}

export type SingleNutrientGroup = 'N' | 'P2O5';

export type SingleFertilizerOptionId =
  | 'UREA_46'
  | 'ZA_21'
  | 'SP36_36'
  | 'TSP_46';

export interface SingleFertilizerSpec {
  id: SingleFertilizerOptionId;
  label: string;
  shortLabel: string;
  nutrientGroup: SingleNutrientGroup;
  nutrientName: string;
  gradePercent: number;
  fraction: number;
  agronomicNote: string;
}

export const SINGLE_FERTILIZER_OPTIONS: Record<SingleFertilizerOptionId, SingleFertilizerSpec> = {
  UREA_46: {
    id: 'UREA_46',
    label: 'Urea (46% N)',
    shortLabel: 'Urea 46%',
    nutrientGroup: 'N',
    nutrientName: 'Nitrogen (N)',
    gradePercent: 46,
    fraction: 0.46,
    agronomicNote: 'Sumber Nitrogen utama jagung; tugal/timbun agar tidak menguap & jaga jeda ≥21 hari dari Dolomit.',
  },
  ZA_21: {
    id: 'ZA_21',
    label: 'ZA (21% N + 24% S)',
    shortLabel: 'ZA 21%',
    nutrientGroup: 'N',
    nutrientName: 'Nitrogen (N)',
    gradePercent: 21,
    fraction: 0.21,
    agronomicNote: 'Sangat baik jika daun muda jagung menguning (kurang Sulfur); butuh bobot ~2,19× Urea.',
  },
  SP36_36: {
    id: 'SP36_36',
    label: 'SP-36 (36% P₂O₅)',
    shortLabel: 'SP-36 (36%)',
    nutrientGroup: 'P2O5',
    nutrientName: 'Fosfat (P₂O₅)',
    gradePercent: 36,
    fraction: 0.36,
    agronomicNote: 'Sumber Fosfat standar pemupukan Dasar (0–7 HST) jagung; jeda ≥14 hari dari Dolomit.',
  },
  TSP_46: {
    id: 'TSP_46',
    label: 'TSP (46% P₂O₅)',
    shortLabel: 'TSP 46%',
    nutrientGroup: 'P2O5',
    nutrientName: 'Fosfat (P₂O₅)',
    gradePercent: 46,
    fraction: 0.46,
    agronomicNote: 'Fosfat pekat (46% P₂O₅) cepat larut; menghemat jumlah karung saat SP-36 kosong.',
  },
};

export interface FlexibleSingleSubstitutionResult {
  sourceId: SingleFertilizerOptionId;
  targetId: SingleFertilizerOptionId;
  sourceLabel: string;
  targetLabel: string;
  nutrientGroup: SingleNutrientGroup;
  nutrientName: string;
  isCompatibleGroup: boolean;
  pureNutrientKg: number;
  targetKg: number;
  targetSacks: number;
  sackWeightKg: number;
  equivalenceRatio: number;
  agronomicNote: string;
}

export function convertSingleFertilizerByOption(
  sourceId: SingleFertilizerOptionId,
  targetId: SingleFertilizerOptionId,
  sourceKg: number
): FlexibleSingleSubstitutionResult {
  const source = SINGLE_FERTILIZER_OPTIONS[sourceId];
  const target = SINGLE_FERTILIZER_OPTIONS[targetId];
  const safeKg = Number.isFinite(sourceKg) ? Math.max(0, sourceKg) : 0;

  if (source.nutrientGroup !== target.nutrientGroup) {
    return {
      sourceId,
      targetId,
      sourceLabel: source.label,
      targetLabel: target.label,
      nutrientGroup: source.nutrientGroup,
      nutrientName: source.nutrientName,
      isCompatibleGroup: false,
      pureNutrientKg: 0,
      targetKg: 0,
      targetSacks: 0,
      sackWeightKg: 50,
      equivalenceRatio: 0,
      agronomicNote: `${source.label} mengandung ${source.nutrientName}, tidak dapat menggantikan ${target.label} (${target.nutrientName}).`,
    };
  }

  const pureNutrientKg = round2(safeKg * source.fraction);
  const targetKg = round2(pureNutrientKg / target.fraction);
  const equivalenceRatio = Math.round((source.fraction / target.fraction) * 1000) / 1000;

  return {
    sourceId,
    targetId,
    sourceLabel: source.label,
    targetLabel: target.label,
    nutrientGroup: source.nutrientGroup,
    nutrientName: source.nutrientName,
    isCompatibleGroup: true,
    pureNutrientKg,
    targetKg,
    targetSacks: targetKg > 0 ? Math.ceil(targetKg / 50) : 0,
    sackWeightKg: 50,
    equivalenceRatio,
    agronomicNote: target.agronomicNote,
  };
}

export type NpkFormulaCode =
  | 'NPK_PHONSKA_15_10_12'
  | 'NPK_PHONSKA_PLUS_15_15_15'
  | 'NPK_15_15_15'
  | 'NPK_16_16_16';

export interface NpkPathwayEvaluation {
  suitability: 'optimal' | 'partial_substitution';
  badgeLabel: string;
  pathwayTitle: string;
  summary: string;
  recommendation: string;
}

export interface NpkConversionResult {
  formula: NpkFormulaCode;
  formulaLabel: string;
  subsidyStatus: 'SUBSIDI' | 'NON_SUBSIDI';
  subsidyNote: string;
  sackWeightKg: number;
  limitingNutrient: 'N' | 'P₂O₅' | 'K₂O';
  npkKg: number;
  npkSacks: number;
  requiredNutrientsKg: { N: number; P2O5: number; K2O: number };
  suppliedByNpkKg: { N: number; P2O5: number; K2O: number; S: number; Zn: number };
  coveragePct: { N: number; P2O5: number; K2O: number };
  topUpSingleKg: {
    UREA: number;
    SP36: number;
    KCL: number;
  };
  topUpSacks: {
    UREA: number;
    SP36: number;
    KCL: number;
  };
  evaluation: NpkPathwayEvaluation;
}

const NPK_CORN_FRACTIONS: Record<
  NpkFormulaCode,
  {
    label: string;
    subsidyStatus: 'SUBSIDI' | 'NON_SUBSIDI';
    subsidyNote: string;
    sackWeightKg: number;
    N: number;
    P2O5: number;
    K2O: number;
    S: number;
    Zn: number;
  }
> = {
  NPK_PHONSKA_15_10_12: {
    label: 'NPK Phonska Subsidi (15-10-12 + 10% S)',
    subsidyStatus: 'SUBSIDI',
    subsidyNote:
      'PUPUK BERSUBSIDI PEMERINTAH (e-RDKK): granul merah muda kemasan 50 kg dengan kadar resmi 15% N · 10% P₂O₅ · 12% K₂O · 10% Sulfur.',
    sackWeightKg: 50,
    N: 0.15,
    P2O5: 0.1,
    K2O: 0.12,
    S: 0.1,
    Zn: 0,
  },
  NPK_PHONSKA_PLUS_15_15_15: {
    label: 'NPK Phonska Plus Non-Subsidi (15-15-15 + 9% S + 0,2% Zn)',
    subsidyStatus: 'NON_SUBSIDI',
    subsidyNote:
      'NON-SUBSIDI (kemasan 25 kg granul putih): formula 15% N · 15% P₂O₅ · 15% K₂O · 9% S + 2.000 ppm (0,2%) Zink.',
    sackWeightKg: 25,
    N: 0.15,
    P2O5: 0.15,
    K2O: 0.15,
    S: 0.09,
    Zn: 0.002,
  },
  NPK_15_15_15: {
    label: 'NPK 15-15-15 Komersial (Non-Subsidi)',
    subsidyStatus: 'NON_SUBSIDI',
    subsidyNote:
      'NON-SUBSIDI (kemasan 50 kg): 15% N · 15% P₂O₅ · 15% K₂O, tanpa jaminan Sulfur/Zink terstandar.',
    sackWeightKg: 50,
    N: 0.15,
    P2O5: 0.15,
    K2O: 0.15,
    S: 0,
    Zn: 0,
  },
  NPK_16_16_16: {
    label: 'NPK 16-16-16 Mutiara (Non-Subsidi)',
    subsidyStatus: 'NON_SUBSIDI',
    subsidyNote:
      'NON-SUBSIDI (kemasan 50 kg): 16% N · 16% P₂O₅ · 16% K₂O larut cepat, umumnya tanpa Sulfur signifikan.',
    sackWeightKg: 50,
    N: 0.16,
    P2O5: 0.16,
    K2O: 0.16,
    S: 0,
    Zn: 0,
  },
};

function calcCoveragePct(supplied: number, required: number): number {
  if (required <= 0) return supplied > 0 ? 100 : 0;
  return Math.min(100, Math.round((supplied / required) * 100));
}

export function convertToCompoundNpk(
  singlePlanKg: { ureaKg: number; sp36Kg: number; kclKg: number },
  formula: NpkFormulaCode
): NpkConversionResult {
  const grade = NPK_CORN_FRACTIONS[formula];

  const reqN = Math.max(0, (Number(singlePlanKg.ureaKg) || 0) * 0.46);
  const reqP = Math.max(0, (Number(singlePlanKg.sp36Kg) || 0) * 0.36);
  const reqK = Math.max(0, (Number(singlePlanKg.kclKg) || 0) * 0.6);

  const candidates: Array<{ nutrient: 'N' | 'P₂O₅' | 'K₂O'; maxNpkKg: number }> = [
    { nutrient: 'N' as const, maxNpkKg: grade.N > 0 ? reqN / grade.N : Infinity },
    { nutrient: 'P₂O₅' as const, maxNpkKg: grade.P2O5 > 0 ? reqP / grade.P2O5 : Infinity },
    { nutrient: 'K₂O' as const, maxNpkKg: grade.K2O > 0 ? reqK / grade.K2O : Infinity },
  ].filter((c) => Number.isFinite(c.maxNpkKg));

  candidates.sort((a, b) => a.maxNpkKg - b.maxNpkKg);
  const limiting = candidates[0] ?? { nutrient: 'P₂O₅' as const, maxNpkKg: 0 };
  const npkKg = round1(limiting.maxNpkKg);
  const npkSacks = npkKg > 0 ? Math.ceil(npkKg / grade.sackWeightKg) : 0;

  const supN = round2(npkKg * grade.N);
  const supP = round2(npkKg * grade.P2O5);
  const supK = round2(npkKg * grade.K2O);
  const supS = round2(npkKg * grade.S);
  const supZn = round2(npkKg * grade.Zn);

  const remN = Math.max(0, reqN - supN);
  const remP = Math.max(0, reqP - supP);
  const remK = Math.max(0, reqK - supK);

  const topUpUrea = round1(remN / 0.46);
  const topUpSp36 = round1(remP / 0.36);
  const topUpKcl = round1(remK / 0.6);

  const coveragePct = {
    N: calcCoveragePct(supN, reqN),
    P2O5: calcCoveragePct(supP, reqP),
    K2O: calcCoveragePct(supK, reqK),
  };

  const evaluation: NpkPathwayEvaluation =
    formula === 'NPK_PHONSKA_15_10_12'
      ? {
          suitability: 'optimal',
          badgeLabel: 'Pupuk Subsidi · Rekomendasi Utama',
          pathwayTitle: 'NPK Phonska Bersubsidi 15-10-12 + 10% S (Standar Kementan)',
          summary: `Dikunci pada unsur pembatas ${limiting.nutrient} agar bebas overdosis: menyuplai ${coveragePct.N}% N, ${coveragePct.P2O5}% P₂O₅, ${coveragePct.K2O}% K₂O serta +${supS} kg Sulfur.`,
          recommendation:
            'Aplikasikan seluruh NPK Phonska + sisa SP-36 & KCl pada Dasar (0–7 HST) & Susulan I (21–25 HST); lengkapi sisa Urea pada Susulan I & II.',
        }
      : formula === 'NPK_PHONSKA_PLUS_15_15_15'
        ? {
            suitability: 'optimal',
            badgeLabel: 'Non-Subsidi + Sulfur & Zink (25 kg/sak)',
            pathwayTitle: 'NPK Phonska Plus 15-15-15 + 9% S + 0,2% Zn',
            summary: `Dikunci pada unsur pembatas ${limiting.nutrient}: menyuplai ${coveragePct.N}% N, ${coveragePct.P2O5}% P₂O₅, ${coveragePct.K2O}% K₂O, +${supS} kg S, dan +${supZn} kg Zink murni.`,
            recommendation:
              'Sangat baik untuk lahan kekurangan Seng (Zn) atau saat kuota Phonska subsidi habis. Kandungan Zn 0,2% menekan kebutuhan tambahan ZnSO₄ terpisah.',
          }
        : {
            suitability: 'partial_substitution',
            badgeLabel: 'Substitusi Kios Non-Subsidi',
            pathwayTitle: `Jalur Konversi ${grade.label} untuk Lahan Jagung`,
            summary: `Dosis dikunci oleh unsur pembatas ${limiting.nutrient} sehingga tidak terjadi kelebihan P atau K (${coveragePct.N}% N, ${coveragePct.P2O5}% P₂O₅, ${coveragePct.K2O}% K₂O).`,
            recommendation:
              'Karena formula 15-15-15 / 16-16-16 komersial tidak menjamin kadar Sulfur & Zn, pantau pucuk daun muda (gunakan ZA atau ZnSO₄ bila gejala kuning muncul).',
          };

  return {
    formula,
    formulaLabel: grade.label,
    subsidyStatus: grade.subsidyStatus,
    subsidyNote: grade.subsidyNote,
    sackWeightKg: grade.sackWeightKg,
    limitingNutrient: limiting.nutrient,
    npkKg,
    npkSacks,
    requiredNutrientsKg: { N: round2(reqN), P2O5: round2(reqP), K2O: round2(reqK) },
    suppliedByNpkKg: { N: supN, P2O5: supP, K2O: supK, S: supS, Zn: supZn },
    coveragePct,
    topUpSingleKg: { UREA: topUpUrea, SP36: topUpSp36, KCL: topUpKcl },
    topUpSacks: {
      UREA: topUpUrea > 0 ? Math.ceil(topUpUrea / 50) : 0,
      SP36: topUpSp36 > 0 ? Math.ceil(topUpSp36 / 50) : 0,
      KCL: topUpKcl > 0 ? Math.ceil(topUpKcl / 50) : 0,
    },
    evaluation,
  };
}
