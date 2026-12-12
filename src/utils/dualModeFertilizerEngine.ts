import {
  COMPOUND_FORMULA_SPECS,
  CORN_SPLIT_TEMPLATES,
  EXPERT_CORN_NUTRIENT_MATRIX,
  EXPERT_EVIDENCE_ITEMS,
  getVarietyCatalogItem,
  PLANTING_SPACING_PRESETS,
  VARIETY_SPECS,
  type CompoundFormulaOption,
  type ExpertSlopeKind,
  type FertilizerScheme,
  type PutkStatus,
  type SimpleSoilKind,
  type SimpleVarietyKind,
} from '../data/fertilizerKnowledge';
import type { LandClass, PlantingSpacingId, SeedVarietyType } from '../types/agronomy';
import { getSackWeightKg } from './agronomyEngine';

export interface SimpleRecommendationInput {
  varietyKind: SimpleVarietyKind;
  varietyCode?: string;
  soilKind: SimpleSoilKind;
  spacingId: PlantingSpacingId;
  areaHa: number;
  scheme: FertilizerScheme;
  compoundFormula: CompoundFormulaOption;
  hasManure: boolean;
  manureTonHa: number;
}

export interface SimpleSplitStageRow {
  stageTitle: string;
  hstWindow: string;
  ureaKgBlock: number;
  sp36KgBlock: number;
  kclKgBlock: number;
  dolomitKgBlock: number;
  znso4KgBlock: number;
  npkKgBlock: number;
  notes: string;
}

export interface SimpleRecommendationOutput {
  title: string;
  targetYieldTonHa: number;
  populationTotal: number;
  splitsCount: 2 | 3;
  splitBadge: string;
  scheme: FertilizerScheme;
  compoundLabel: string;
  subsidyStatus?: 'SUBSIDI' | 'NON_SUBSIDI';
  subsidyNote?: string;
  totalSeasonKg: {
    urea: number;
    sp36: number;
    kcl: number;
    dolomit: number;
    znso4: number;
    npk: number;
  };
  stages: SimpleSplitStageRow[];
  sackSummary: Array<{ label: string; kg: number; sacks: number; sackKg: number }>;
  notes: string[];
}

export function mapSimpleSoilToLandClass(soil: SimpleSoilKind): LandClass {
  switch (soil) {
    case 'mineral_subur':
      return 'S1';
    case 'kering_masam':
      return 'S2';
    case 'berpasir_lereng':
      return 'S3';
    case 'pasang_surut':
      return 'PASANG_SURUT';
  }
}

export function calculateSimpleCornRecommendation(
  input: SimpleRecommendationInput
): SimpleRecommendationOutput {
  const area = Math.max(0.1, Number(input.areaHa) || 1);
  const landClass = mapSimpleSoilToLandClass(input.soilKind);
  const base = EXPERT_CORN_NUTRIENT_MATRIX[landClass];
  const varietySpec = VARIETY_SPECS[input.varietyKind as SeedVarietyType] ?? VARIETY_SPECS.hibrida;
  const catalogVariety = input.varietyCode
    ? getVarietyCatalogItem(input.varietyCode, input.varietyKind)
    : null;
  const doseMultiplier = catalogVariety ? catalogVariety.doseMultiplier : varietySpec.doseMultiplier;

  const spacingSpec = PLANTING_SPACING_PRESETS[input.spacingId] ?? PLANTING_SPACING_PRESETS['75x20'];
  const populationTotal = Math.round(spacingSpec.plantsPerHa * area);

  // Organic manure credit: ~4 kg N, 2.5 kg P2O5, 4 kg K2O per ton mature manure (max credit 30%)
  const manureTon = input.hasManure ? Math.min(8, Math.max(0, Number(input.manureTonHa) || 0)) : 0;
  const nCredit = Math.min(base.N * 0.25, manureTon * 4);
  const pCredit = Math.min(base.P2O5 * 0.3, manureTon * 2.5);
  const kCredit = Math.min(base.K2O * 0.3, manureTon * 4);

  const reqN = Math.max(30, base.N * doseMultiplier - nCredit);
  const reqP = Math.max(15, base.P2O5 * doseMultiplier - pCredit);
  const reqK = Math.max(15, base.K2O * doseMultiplier - kCredit);
  const reqMg = base.MgO * doseMultiplier;
  const reqZn = base.Zn * doseMultiplier;

  const round1 = (v: number) => Math.round(v * 10) / 10;

  let ureaBlock = round1((reqN / 0.46) * area);
  let sp36Block = round1((reqP / 0.36) * area);
  let kclBlock = round1((reqK / 0.6) * area);
  const dolomitBlock = round1((reqMg / 0.18) * area);
  let znso4Block = round1((reqZn / 0.22) * area);
  let npkBlock = 0;

  const spec = COMPOUND_FORMULA_SPECS[input.compoundFormula] ?? COMPOUND_FORMULA_SPECS.NPK_PHONSKA_15_10_12;
  let suppliedZnFromNpkKg = 0;

  if (input.scheme === 'majemuk') {
    const reqBlockN = reqN * area;
    const reqBlockP = reqP * area;
    const reqBlockK = reqK * area;
    const maxByN = reqBlockN / spec.nRatio;
    const maxByP = reqBlockP / spec.pRatio;
    const maxByK = reqBlockK / spec.kRatio;
    npkBlock = round1(Math.min(maxByN, maxByP, maxByK));

    const remN = Math.max(0, reqBlockN - npkBlock * spec.nRatio);
    const remP = Math.max(0, reqBlockP - npkBlock * spec.pRatio);
    const remK = Math.max(0, reqBlockK - npkBlock * spec.kRatio);

    ureaBlock = round1(remN / 0.46);
    sp36Block = round1(remP / 0.36);
    kclBlock = round1(remK / 0.6);

    if (spec.znRatio > 0) {
      suppliedZnFromNpkKg = npkBlock * spec.znRatio;
      const remZn = Math.max(0, reqZn * area - suppliedZnFromNpkKg);
      znso4Block = round1(remZn / 0.22);
    }
  }

  const useTwoSplits =
    (input.varietyKind === 'komposit' || input.varietyKind === 'jagung_pulut') &&
    input.soilKind === 'mineral_subur';
  const template = CORN_SPLIT_TEMPLATES[useTwoSplits ? '2_SPLITS' : '3_SPLITS'];

  const stages: SimpleSplitStageRow[] = template.stages.map((st) => {
    const npkStage =
      st.stageCode === 'PRA_TANAM_DASAR'
        ? round1(npkBlock * 0.65)
        : st.stageCode === 'SUSULAN_1_21_25_HST'
          ? round1(npkBlock * 0.35)
          : 0;
    return {
      stageTitle: st.title,
      hstWindow: st.hstWindow,
      ureaKgBlock: round1(ureaBlock * st.ureaShare),
      sp36KgBlock: round1(sp36Block * st.pShare),
      kclKgBlock: round1(kclBlock * st.kShare),
      dolomitKgBlock: round1(dolomitBlock * st.dolomitShare),
      znso4KgBlock: round1(znso4Block * st.znShare),
      npkKgBlock: npkStage,
      notes: st.notes,
    };
  });

  const sackEntries: Array<{ label: string; kg: number; sackKg: number }> = [];
  if (npkBlock > 0) sackEntries.push({ label: spec.shortLabel, kg: npkBlock, sackKg: spec.sackWeightKg });
  if (ureaBlock > 0) sackEntries.push({ label: 'Urea (46% N)', kg: ureaBlock, sackKg: 50 });
  if (sp36Block > 0) sackEntries.push({ label: 'SP-36 (36% P₂O₅)', kg: sp36Block, sackKg: 50 });
  if (kclBlock > 0) sackEntries.push({ label: 'KCl (60% K₂O)', kg: kclBlock, sackKg: 50 });
  if (dolomitBlock > 0) sackEntries.push({ label: 'Dolomit (18% MgO)', kg: dolomitBlock, sackKg: 50 });
  if (znso4Block > 0) sackEntries.push({ label: 'ZnSO₄ (22% Zn)', kg: znso4Block, sackKg: getSackWeightKg('ZNSO4') });

  const notes: string[] = [
    `Estimasi populasi lahan ${area} ha (${spacingSpec.label}): ±${populationTotal.toLocaleString('id-ID')} tanaman.`,
  ];
  if (input.scheme === 'majemuk') {
    notes.push(spec.subsidyNote);
    if (suppliedZnFromNpkKg > 0) {
      notes.push(
        `Kredit Zink dari ${spec.shortLabel} (+${round1(suppliedZnFromNpkKg)} kg Zn murni) memangkas kebutuhan tambahan ZnSO₄ terpisah.`
      );
    }
  }
  if (manureTon > 0) {
    notes.push(
      `Kredit pupuk kandang/kompos ${manureTon} ton/ha memangkas kebutuhan N ${round1(nCredit)} kg, P₂O₅ ${round1(pCredit)} kg, & K₂O ${round1(kCredit)} kg/ha.`
    );
  }
  if (input.soilKind === 'kering_masam' || input.soilKind === 'pasang_surut') {
    notes.push('Aplikasikan Dolomit minimal 14–21 hari sebelum pupuk Dasar agar tidak menguapkan Nitrogen Urea.');
  }

  const varietyYieldRatio =
    input.varietyKind === 'komposit'
      ? 0.68
      : input.varietyKind === 'jagung_pulut'
        ? 0.78
        : input.varietyKind === 'jagung_manis'
          ? 0.85
          : 1.0;

  return {
    title: `${catalogVariety ? catalogVariety.name : varietySpec.label} · ${base.landLabel}`,
    targetYieldTonHa: round1(base.targetDryGrainTonHa * varietyYieldRatio),
    populationTotal,
    splitsCount: template.splits,
    splitBadge: template.label,
    scheme: input.scheme,
    compoundLabel: spec.shortLabel,
    subsidyStatus: input.scheme === 'majemuk' ? spec.subsidyStatus : undefined,
    subsidyNote: input.scheme === 'majemuk' ? spec.subsidyNote : undefined,
    totalSeasonKg: {
      urea: ureaBlock,
      sp36: sp36Block,
      kcl: kclBlock,
      dolomit: dolomitBlock,
      znso4: znso4Block,
      npk: npkBlock,
    },
    stages,
    sackSummary: sackEntries.map((item) => ({
      ...item,
      sacks: Math.ceil(item.kg / item.sackKg),
    })),
    notes,
  };
}

export interface ExpertRecommendationInput {
  varietyType: SeedVarietyType;
  varietyCode?: string;
  slopeKind: ExpertSlopeKind;
  areaHa: number;
  spacingId: PlantingSpacingId;
  seedStatus: 'certified' | 'non_certified';
  phosphateSource: 'SP36' | 'TSP';
  bwdScore: number; // 2.0 - 5.0
  soilPh: number; // 4.0 - 7.5
  putkPStatus: PutkStatus;
  putkKStatus: PutkStatus;
  hasStrawMulchOrManure: boolean;
  manureTonHa: number;
  applySoilWeatherGuard: boolean;
  heavyRainOrRunoff: boolean;
  severeDrought: boolean;
  checkedEvidenceIds: string[];
}

export interface ExpertRecommendationOutput {
  evidenceScore: number;
  evidenceTier: 'HIPOTESIS_AWAL' | 'PERLU_VALIDASI' | 'TERVALIDASI_PRESISI';
  confidenceLabel: string;
  landClass: LandClass;
  pureNutrientsKgHa: { N: number; P2O5: number; K2O: number; MgO: number; S: number; Zn: number };
  singleKgHa: {
    urea: number;
    phosphate: number;
    phosphateLabel: string;
    kcl: number;
    dolomit: number;
    znso4: number;
  };
  totalKgBlock: {
    urea: number;
    phosphate: number;
    kcl: number;
    dolomit: number;
    znso4: number;
  };
  splits: 2 | 3;
  splitDescription: string;
  targetYieldTonHa: number;
  weatherAction: 'LANJUT_APLIKASI' | 'TUNDA_HUJAN_LEBAT' | 'TUNDA_KEKERINGAN';
  weatherAdvice: string;
  calibrationNotes: string[];
}

export function calculateExpertCornRecommendation(
  input: ExpertRecommendationInput
): ExpertRecommendationOutput {
  const landClass: LandClass =
    input.slopeKind === 'datar_irigasi'
      ? 'S1'
      : input.slopeKind === 'kering_tadah_hujan'
        ? 'S2'
        : input.slopeKind === 'berpasir_lereng'
          ? 'S3'
          : 'PASANG_SURUT';

  const base = EXPERT_CORN_NUTRIENT_MATRIX[landClass];
  const varietySpec = VARIETY_SPECS[input.varietyType] ?? VARIETY_SPECS.hibrida;
  const catalogVariety = input.varietyCode
    ? getVarietyCatalogItem(input.varietyCode, input.varietyType)
    : null;
  const doseMultiplier = catalogVariety ? catalogVariety.doseMultiplier : varietySpec.doseMultiplier;
  const seedMult = input.seedStatus === 'non_certified' ? 0.75 : 1.0;

  let nAdj = 1.0;
  let pAdj = 1.0;
  let kAdj = 1.0;
  let mgAdj = 1.0;
  const calibrationNotes: string[] = [];

  if (catalogVariety) {
    calibrationNotes.push(
      `Varietas aktif terpilih: ${catalogVariety.name} (${catalogVariety.harvestDaysRange} · ${catalogVariety.potentialLabel}).`
    );
  }

  if (input.bwdScore < 3.5) {
    nAdj = 1.15;
    calibrationNotes.push(`BWD = ${input.bwdScore} (< 3,5): tambah Urea susulan +15% karena kanopi pucat/defisit N.`);
  } else if (input.bwdScore >= 4.5) {
    nAdj = 0.8;
    calibrationNotes.push(`BWD = ${input.bwdScore} (≥ 4,5): pangkas Urea susulan -20% untuk mencegah kemewahan vegetatif & rebah batang.`);
  } else {
    calibrationNotes.push(`BWD = ${input.bwdScore} (optimal 3,5–4,4): pertahankan dosis N standar Balitsereal.`);
  }

  if (input.putkPStatus === 'rendah') {
    pAdj = 1.2;
    calibrationNotes.push('PUTK P Rendah: dosis Fosfat (SP-36/TSP) ditambah +20%.');
  } else if (input.putkPStatus === 'tinggi') {
    pAdj = 0.65;
    calibrationNotes.push('PUTK P Tinggi: hemat dosis Fosfat -35% (cukup dosis pemeliharaan).');
  }

  if (input.putkKStatus === 'rendah') {
    kAdj = 1.25;
    calibrationNotes.push('PUTK K Rendah: dosis KCl ditambah +25% untuk pengisian biji maksimal.');
  } else if (input.putkKStatus === 'tinggi') {
    kAdj = 0.6;
    calibrationNotes.push('PUTK K Tinggi: hemat KCl -40% untuk mencegah antagonisme serapan Mg.');
  }

  if (input.soilPh < 5.0) {
    mgAdj = 1.5;
    calibrationNotes.push(`pH tanah ${input.soilPh} sangat masam: naikkan Dolomit +50% (berikan 2–3 minggu sebelum pupuk N/P).`);
  } else if (input.soilPh >= 6.2) {
    mgAdj = 0.5;
    calibrationNotes.push(`pH tanah ${input.soilPh} netral: Dolomit cukup dosis pemeliharaan 50%.`);
  }

  const manureTon = input.hasStrawMulchOrManure ? Math.min(10, Math.max(0, input.manureTonHa || 0)) : 0;
  const nCredit = Math.min(40, manureTon * 4);
  const pCredit = Math.min(25, manureTon * 2.5);
  const kCredit = Math.min(40, manureTon * 4);
  if (manureTon > 0) {
    calibrationNotes.push(
      `Kredit bahan organik (${manureTon} ton/ha): menghemat ${Math.round(nCredit)} kg N, ${Math.round(pCredit)} kg P₂O₅, dan ${Math.round(kCredit)} kg K₂O/ha.`
    );
  }

  const pureN = Math.max(30, Math.round((base.N * doseMultiplier * seedMult * nAdj - nCredit) * 10) / 10);
  const pureP = Math.max(15, Math.round((base.P2O5 * doseMultiplier * seedMult * pAdj - pCredit) * 10) / 10);
  const pureK = Math.max(15, Math.round((base.K2O * doseMultiplier * seedMult * kAdj - kCredit) * 10) / 10);
  const pureMg = Math.round(base.MgO * doseMultiplier * seedMult * mgAdj * 10) / 10;
  const pureS = Math.round(base.S * doseMultiplier * seedMult * 10) / 10;
  const pureZn = Math.round(base.Zn * doseMultiplier * seedMult * 10) / 10;

  const pFrac = input.phosphateSource === 'TSP' ? 0.46 : 0.36;
  const round1 = (v: number) => Math.round(v * 10) / 10;
  const area = Math.max(0.1, Number(input.areaHa) || 1);

  const ureaHa = round1(pureN / 0.46);
  const phosphateHa = round1(pureP / pFrac);
  const kclHa = round1(pureK / 0.6);
  const dolomitHa = round1(pureMg / 0.18);
  const znso4Ha = round1(pureZn / 0.22);

  let weatherAction: ExpertRecommendationOutput['weatherAction'] = 'LANJUT_APLIKASI';
  let weatherAdvice =
    'Kelembapan tanah memadai: aplikasikan dengan metode tugal tertutup tanah (5–7 cm dari batang) lalu tutup kembali.';
  if (input.applySoilWeatherGuard && input.heavyRainOrRunoff) {
    weatherAction = 'TUNDA_HUJAN_LEBAT';
    weatherAdvice =
      'TUNDA PEMUPUKAN: Hujan lebat / aliran permukaan aktif berisiko mencuci pupuk Urea dan KCl hingga >40% sebelum terserap akar.';
  } else if (input.applySoilWeatherGuard && input.severeDrought) {
    weatherAction = 'TUNDA_KEKERINGAN';
    weatherAdvice =
      'TUNDA PEMUPUKAN TANAH: Tanah terlalu kering; siram / tunggu hujan minimal sebelum aplikasi tugal agar akar tidak terbakar garam pupuk.';
  }

  const checkedSet = new Set(input.checkedEvidenceIds);
  const evidenceScore = EXPERT_EVIDENCE_ITEMS.reduce(
    (sum, item) => sum + (checkedSet.has(item.id) ? item.weight : 0),
    0
  );
  const evidenceTier =
    evidenceScore >= 75
      ? 'TERVALIDASI_PRESISI'
      : evidenceScore >= 40
        ? 'PERLU_VALIDASI'
        : 'HIPOTESIS_AWAL';
  const confidenceLabel =
    evidenceTier === 'TERVALIDASI_PRESISI'
      ? `Tervalidasi Presisi (${evidenceScore}%)`
      : evidenceTier === 'PERLU_VALIDASI'
        ? `Validasi Parsial (${evidenceScore}%)`
        : `Hipotesis Awal (${evidenceScore}%) — Lengkapi Uji PUTK & BWD`;

  const splits: 2 | 3 =
    input.slopeKind === 'berpasir_lereng' ||
    input.slopeKind === 'pasang_surut' ||
    input.varietyType === 'hibrida' ||
    input.varietyType === 'jagung_manis'
      ? 3
      : 2;

  const varietyYieldRatio =
    input.varietyType === 'komposit'
      ? 0.68
      : input.varietyType === 'jagung_pulut'
        ? 0.78
        : input.varietyType === 'jagung_manis'
          ? 0.85
          : 1.0;

  return {
    evidenceScore,
    evidenceTier,
    confidenceLabel,
    landClass,
    pureNutrientsKgHa: { N: pureN, P2O5: pureP, K2O: pureK, MgO: pureMg, S: pureS, Zn: pureZn },
    singleKgHa: {
      urea: ureaHa,
      phosphate: phosphateHa,
      phosphateLabel: input.phosphateSource === 'TSP' ? 'TSP (46% P₂O₅)' : 'SP-36 (36% P₂O₅)',
      kcl: kclHa,
      dolomit: dolomitHa,
      znso4: znso4Ha,
    },
    totalKgBlock: {
      urea: round1(ureaHa * area),
      phosphate: round1(phosphateHa * area),
      kcl: round1(kclHa * area),
      dolomit: round1(dolomitHa * area),
      znso4: round1(znso4Ha * area),
    },
    splits,
    splitDescription:
      splits === 3
        ? '3× aplikasi (Dasar 0–7 HST 25% N, Susulan I 21–25 HST 40% N, Susulan II 35–42 HST 35% N berpandu BWD)'
        : '2× aplikasi (Dasar 0–7 HST 40% N + Susulan I 25–30 HST 60% N)',
    targetYieldTonHa: round1(base.targetDryGrainTonHa * varietyYieldRatio * seedMult),
    weatherAction,
    weatherAdvice,
    calibrationNotes,
  };
}
