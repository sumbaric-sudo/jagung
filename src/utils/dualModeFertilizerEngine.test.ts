import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateExpertCornRecommendation,
  calculateSimpleCornRecommendation,
  mapSimpleSoilToLandClass,
} from './dualModeFertilizerEngine';
import { EXPERT_EVIDENCE_ITEMS } from '../data/fertilizerKnowledge';

test('mapSimpleSoilToLandClass maps all 4 corn soil conditions accurately', () => {
  assert.equal(mapSimpleSoilToLandClass('mineral_subur'), 'S1');
  assert.equal(mapSimpleSoilToLandClass('kering_masam'), 'S2');
  assert.equal(mapSimpleSoilToLandClass('berpasir_lereng'), 'S3');
  assert.equal(mapSimpleSoilToLandClass('pasang_surut'), 'PASANG_SURUT');
});

test('calculateSimpleCornRecommendation handles 2-split Komposit vs 3-split Hibrida, manure credit, and NPK Phonska conversion', () => {
  const kompositSubur = calculateSimpleCornRecommendation({
    varietyKind: 'komposit',
    soilKind: 'mineral_subur',
    spacingId: '75x20',
    areaHa: 1,
    scheme: 'tunggal',
    compoundFormula: 'NPK_PHONSKA_15_10_12',
    hasManure: false,
    manureTonHa: 0,
  });
  assert.equal(kompositSubur.splitsCount, 2);
  assert.equal(kompositSubur.stages.length, 2);
  assert.equal(kompositSubur.totalSeasonKg.npk, 0);

  const hibridaManurePhonska = calculateSimpleCornRecommendation({
    varietyKind: 'hibrida',
    soilKind: 'kering_masam',
    spacingId: '75x20',
    areaHa: 1.5,
    scheme: 'majemuk',
    compoundFormula: 'NPK_PHONSKA_15_10_12',
    hasManure: true,
    manureTonHa: 4,
  });
  assert.equal(hibridaManurePhonska.splitsCount, 3);
  assert.equal(hibridaManurePhonska.stages.length, 3);
  assert.ok(hibridaManurePhonska.totalSeasonKg.npk > 0);
  assert.ok(hibridaManurePhonska.notes.some((n) => n.includes('Kredit pupuk kandang')));
  assert.ok(hibridaManurePhonska.notes.some((n) => n.includes('Dolomit minimal 14–21 hari')));

  const hibridaNoManure = calculateSimpleCornRecommendation({
    varietyKind: 'hibrida',
    soilKind: 'kering_masam',
    spacingId: '75x20',
    areaHa: 1.5,
    scheme: 'tunggal',
    compoundFormula: 'NPK_PHONSKA_15_10_12',
    hasManure: false,
    manureTonHa: 0,
  });
  // Manure credit reduces total N/P/K applied compared to zero manure
  const totalPureNWithManure =
    hibridaManurePhonska.totalSeasonKg.npk * 0.15 + hibridaManurePhonska.totalSeasonKg.urea * 0.46;
  const totalPureNWithoutManure = hibridaNoManure.totalSeasonKg.urea * 0.46;
  assert.ok(totalPureNWithManure < totalPureNWithoutManure);
});

test('calculateSimpleCornRecommendation supports NPK Phonska Plus 25kg + Zn credit, jagung_pulut 2-split, and varietyCode scaling', () => {
  const phonskaSub = calculateSimpleCornRecommendation({
    varietyKind: 'hibrida',
    varietyCode: 'NK_7328_SUMO',
    soilKind: 'mineral_subur',
    spacingId: '75x20',
    areaHa: 1,
    scheme: 'majemuk',
    compoundFormula: 'NPK_PHONSKA_15_10_12',
    hasManure: false,
    manureTonHa: 0,
  });
  assert.equal(phonskaSub.subsidyStatus, 'SUBSIDI');
  const subNpkSack = phonskaSub.sackSummary.find((s) => s.label.includes('Phonska'));
  assert.equal(subNpkSack?.sackKg, 50);

  const phonskaPlus = calculateSimpleCornRecommendation({
    varietyKind: 'hibrida',
    varietyCode: 'NK_7328_SUMO',
    soilKind: 'mineral_subur',
    spacingId: '75x20',
    areaHa: 1,
    scheme: 'majemuk',
    compoundFormula: 'NPK_PHONSKA_PLUS_15_15_15',
    hasManure: false,
    manureTonHa: 0,
  });
  assert.equal(phonskaPlus.subsidyStatus, 'NON_SUBSIDI');
  const plusNpkSack = phonskaPlus.sackSummary.find((s) => s.label.includes('Phonska Plus'));
  assert.equal(plusNpkSack?.sackKg, 25);
  assert.ok(phonskaPlus.totalSeasonKg.znso4 < phonskaSub.totalSeasonKg.znso4);

  const pulutRec = calculateSimpleCornRecommendation({
    varietyKind: 'jagung_pulut',
    varietyCode: 'PULUT_URI_1',
    soilKind: 'mineral_subur',
    spacingId: '75x20',
    areaHa: 1,
    scheme: 'tunggal',
    compoundFormula: 'NPK_PHONSKA_15_10_12',
    hasManure: false,
    manureTonHa: 0,
  });
  assert.equal(pulutRec.splitsCount, 2);
  assert.ok(pulutRec.title.includes('Pulut URI-1'));
});

test('calculateExpertCornRecommendation calibrates BWD, PUTK P/K, soil pH Dolomit, and TSP substitution', () => {
  const lowBwdAcid = calculateExpertCornRecommendation({
    varietyType: 'hibrida',
    slopeKind: 'kering_tadah_hujan',
    areaHa: 1,
    spacingId: '75x20',
    seedStatus: 'certified',
    phosphateSource: 'TSP',
    bwdScore: 2.9,
    soilPh: 4.7,
    putkPStatus: 'rendah',
    putkKStatus: 'rendah',
    hasStrawMulchOrManure: false,
    manureTonHa: 0,
    applySoilWeatherGuard: false,
    heavyRainOrRunoff: false,
    severeDrought: false,
    checkedEvidenceIds: [],
  });

  const highBwdNeutral = calculateExpertCornRecommendation({
    varietyType: 'hibrida',
    slopeKind: 'kering_tadah_hujan',
    areaHa: 1,
    spacingId: '75x20',
    seedStatus: 'certified',
    phosphateSource: 'SP36',
    bwdScore: 4.7,
    soilPh: 6.4,
    putkPStatus: 'tinggi',
    putkKStatus: 'tinggi',
    hasStrawMulchOrManure: false,
    manureTonHa: 0,
    applySoilWeatherGuard: false,
    heavyRainOrRunoff: false,
    severeDrought: false,
    checkedEvidenceIds: [],
  });

  assert.ok(lowBwdAcid.pureNutrientsKgHa.N > highBwdNeutral.pureNutrientsKgHa.N);
  assert.ok(lowBwdAcid.pureNutrientsKgHa.P2O5 > highBwdNeutral.pureNutrientsKgHa.P2O5);
  assert.ok(lowBwdAcid.pureNutrientsKgHa.K2O > highBwdNeutral.pureNutrientsKgHa.K2O);
  assert.ok(lowBwdAcid.pureNutrientsKgHa.MgO > highBwdNeutral.pureNutrientsKgHa.MgO);
  assert.equal(lowBwdAcid.singleKgHa.phosphateLabel, 'TSP (46% P₂O₅)');
});

test('calculateExpertCornRecommendation triggers Weather Guard delays and computes evidence score tiers', () => {
  const rainDelay = calculateExpertCornRecommendation({
    varietyType: 'hibrida',
    slopeKind: 'datar_irigasi',
    areaHa: 1,
    spacingId: '75x20',
    seedStatus: 'certified',
    phosphateSource: 'SP36',
    bwdScore: 3.8,
    soilPh: 5.8,
    putkPStatus: 'sedang',
    putkKStatus: 'sedang',
    hasStrawMulchOrManure: false,
    manureTonHa: 0,
    applySoilWeatherGuard: true,
    heavyRainOrRunoff: true,
    severeDrought: false,
    checkedEvidenceIds: [],
  });
  assert.equal(rainDelay.weatherAction, 'TUNDA_HUJAN_LEBAT');
  assert.equal(rainDelay.evidenceTier, 'HIPOTESIS_AWAL');

  const droughtDelay = calculateExpertCornRecommendation({
    varietyType: 'hibrida',
    slopeKind: 'datar_irigasi',
    areaHa: 1,
    spacingId: '75x20',
    seedStatus: 'certified',
    phosphateSource: 'SP36',
    bwdScore: 3.8,
    soilPh: 5.8,
    putkPStatus: 'sedang',
    putkKStatus: 'sedang',
    hasStrawMulchOrManure: false,
    manureTonHa: 0,
    applySoilWeatherGuard: true,
    heavyRainOrRunoff: false,
    severeDrought: true,
    checkedEvidenceIds: EXPERT_EVIDENCE_ITEMS.map((item) => item.id),
  });
  assert.equal(droughtDelay.weatherAction, 'TUNDA_KEKERINGAN');
  assert.equal(droughtDelay.evidenceScore, 100);
  assert.equal(droughtDelay.evidenceTier, 'TERVALIDASI_PRESISI');
});
