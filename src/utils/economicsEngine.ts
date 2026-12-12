import type {
  BlockProfile,
  CornFertilizationPlan,
  FertilizerDoseItem,
  HarvestForm,
  SeedVarietyType,
} from '../types/agronomy';
import { calculateDryShelled14Kg } from './farmMetrics';

export type FeasibilityStatus =
  | 'BELUM_ADA_DATA'
  | 'BELUM_PANEN'
  | 'LAYAK_UNTUNG'
  | 'IMPAS_TIPIS'
  | 'RUGI_EVALUASI';

export interface FarmEconomicsInput {
  totalIncomeIdr: number;
  totalExpenseIdr: number;
  dryGrainKg: number;
  areaHa: number;
  referencePricePerKgIdr?: number;
}

export interface FarmEconomicsResult {
  hppPerKgDryIdr: number;
  avgPricePerKgDryIdr: number;
  effectivePricePerKgDryIdr: number;
  bepPriceIdrPerKg: number;
  bepYieldKg: number;
  bepYieldTonHa: number;
  rcRatio: number;
  bcRatio: number;
  roiPct: number;
  marginPerHaIdr: number;
  feasibilityStatus: FeasibilityStatus;
  feasibilityLabel: string;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function calculateFarmEconomics(input: FarmEconomicsInput): FarmEconomicsResult {
  const income = Math.max(0, Number(input.totalIncomeIdr) || 0);
  const expense = Math.max(0, Number(input.totalExpenseIdr) || 0);
  const dryKg = Math.max(0, Number(input.dryGrainKg) || 0);
  const areaHa = Math.max(0, Number(input.areaHa) || 0);
  const refPrice = Math.max(0, Number(input.referencePricePerKgIdr ?? 5500) || 5500);

  const hppPerKgDryIdr = dryKg > 0 ? Math.round(expense / dryKg) : 0;
  const avgPricePerKgDryIdr = dryKg > 0 && income > 0 ? Math.round(income / dryKg) : 0;
  const effectivePricePerKgDryIdr = avgPricePerKgDryIdr > 0 ? avgPricePerKgDryIdr : refPrice;

  const bepPriceIdrPerKg = hppPerKgDryIdr;
  const bepYieldKg =
    expense > 0 && effectivePricePerKgDryIdr > 0
      ? round1(expense / effectivePricePerKgDryIdr)
      : 0;
  const bepYieldTonHa = areaHa > 0 ? round2(bepYieldKg / 1000 / areaHa) : 0;

  const netMargin = income - expense;
  const rcRatio = expense > 0 ? round2(income / expense) : 0;
  const bcRatio = expense > 0 ? round2(netMargin / expense) : 0;
  const roiPct = expense > 0 ? round1((netMargin / expense) * 100) : 0;
  const marginPerHaIdr = areaHa > 0 ? Math.round(netMargin / areaHa) : 0;

  let feasibilityStatus: FeasibilityStatus;
  let feasibilityLabel: string;

  if (income === 0 && expense === 0) {
    feasibilityStatus = 'BELUM_ADA_DATA';
    feasibilityLabel = 'Belum Ada Transaksi Musim Ini';
  } else if (income === 0) {
    feasibilityStatus = 'BELUM_PANEN';
    feasibilityLabel = 'Masa Budidaya (Menunggu Realisasi Panen)';
  } else if (expense === 0) {
    feasibilityStatus = 'LAYAK_UNTUNG';
    feasibilityLabel = 'Positif (Lengkapi Catatan Biaya untuk R/C Akurat)';
  } else if (rcRatio > 1.15) {
    feasibilityStatus = 'LAYAK_UNTUNG';
    feasibilityLabel = 'Layak & Menguntungkan (R/C > 1,15)';
  } else if (rcRatio >= 1.0) {
    feasibilityStatus = 'IMPAS_TIPIS';
    feasibilityLabel = 'Layak Tipis / Mendekati Impas';
  } else {
    feasibilityStatus = 'RUGI_EVALUASI';
    feasibilityLabel = 'Belum Layak / Perlu Evaluasi Biaya';
  }

  return {
    hppPerKgDryIdr,
    avgPricePerKgDryIdr,
    effectivePricePerKgDryIdr,
    bepPriceIdrPerKg,
    bepYieldKg,
    bepYieldTonHa,
    rcRatio,
    bcRatio,
    roiPct,
    marginPerHaIdr,
    feasibilityStatus,
    feasibilityLabel,
  };
}

export interface WetVsDrySimulationInput {
  wetWeightKg: number;
  wetMoisturePct: number;
  harvestForm: HarvestForm;
  wetPricePerKgIdr: number;
  dry14PricePerKgIdr: number;
  dryingShellingCostPerKgWetIdr: number;
  extraTransportIdr?: number;
}

export type WetVsDryRecommendation = 'JEMUR_14' | 'JUAL_BASAH' | 'IMPAS';

export interface WetVsDrySimulationResult {
  dry14EquivalentKg: number;
  shrinkagePct: number;
  wetGrossRevenueIdr: number;
  dryGrossRevenueIdr: number;
  totalDryingProcessCostIdr: number;
  dryNetRevenueIdr: number;
  netAdvantageDryIdr: number;
  minDry14PriceToBeatWetIdr: number;
  recommendation: WetVsDryRecommendation;
  explanation: string;
}

export function simulateWetVsDrySale(
  input: WetVsDrySimulationInput
): WetVsDrySimulationResult {
  const wetWeightKg = Math.max(0, Number(input.wetWeightKg) || 0);
  const wetMoisturePct = Math.min(45, Math.max(10, Number(input.wetMoisturePct) || 26));
  const wetPrice = Math.max(0, Number(input.wetPricePerKgIdr) || 0);
  const dryPrice = Math.max(0, Number(input.dry14PricePerKgIdr) || 0);
  const processCostPerKg = Math.max(0, Number(input.dryingShellingCostPerKgWetIdr) || 0);
  const extraTransport = Math.max(0, Number(input.extraTransportIdr ?? 0) || 0);

  const dry14EquivalentKg = calculateDryShelled14Kg(
    wetWeightKg,
    wetMoisturePct,
    input.harvestForm
  );
  const shrinkagePct =
    wetWeightKg > 0 ? round1((1 - dry14EquivalentKg / wetWeightKg) * 100) : 0;

  const wetGrossRevenueIdr = Math.round(wetWeightKg * wetPrice);
  const dryGrossRevenueIdr = Math.round(dry14EquivalentKg * dryPrice);
  const totalDryingProcessCostIdr = Math.round(wetWeightKg * processCostPerKg + extraTransport);
  const dryNetRevenueIdr = dryGrossRevenueIdr - totalDryingProcessCostIdr;
  const netAdvantageDryIdr = dryNetRevenueIdr - wetGrossRevenueIdr;

  const minDry14PriceToBeatWetIdr =
    dry14EquivalentKg > 0
      ? Math.ceil((wetGrossRevenueIdr + totalDryingProcessCostIdr) / dry14EquivalentKg)
      : 0;

  let recommendation: WetVsDryRecommendation;
  let explanation: string;

  if (wetWeightKg === 0) {
    recommendation = 'IMPAS';
    explanation = 'Masukkan bobot panen basah untuk membandingkan opsi jual langsung vs jemur ke KA 14%.';
  } else if (netAdvantageDryIdr > 50_000) {
    recommendation = 'JEMUR_14';
    explanation = `Lebih untung dipipil & dijemur ke KA 14% dengan tambahan margin bersih sekitar Rp ${netAdvantageDryIdr.toLocaleString('id-ID')} dibanding jual basah langsung.`;
  } else if (netAdvantageDryIdr < -50_000) {
    recommendation = 'JUAL_BASAH';
    explanation = `Jual langsung saat panen lebih menguntungkan sekitar Rp ${Math.abs(netAdvantageDryIdr).toLocaleString('id-ID')} karena susut bobot ${shrinkagePct}% dan biaya jemur tidak tertutup selisih harga.`;
  } else {
    recommendation = 'IMPAS';
    explanation = `Hasil bersih hampir impas (selisih Rp ${Math.abs(netAdvantageDryIdr).toLocaleString('id-ID')}). Pertimbangkan cuaca penjemuran 48 jam ke depan sebelum menjemur.`;
  }

  return {
    dry14EquivalentKg,
    shrinkagePct,
    wetGrossRevenueIdr,
    dryGrossRevenueIdr,
    totalDryingProcessCostIdr,
    dryNetRevenueIdr,
    netAdvantageDryIdr,
    minDry14PriceToBeatWetIdr,
    recommendation,
    explanation,
  };
}

export type RabPricePreset = 'subsidi' | 'non_subsidi';

export const RAB_FERTILIZER_PRICE_PRESETS: Record<
  RabPricePreset,
  Record<FertilizerDoseItem['type'], number>
> = {
  subsidi: {
    UREA: 2250, // HET Pupuk Bersubsidi
    SP36: 5400, // Harga kios umum (SP-36 non-subsidi)
    KCL: 7600, // Harga kios umum KCl/MOP
    DOLOMIT: 1600,
    ZNSO4: 18500,
  },
  non_subsidi: {
    UREA: 6800,
    SP36: 6200,
    KCL: 9200,
    DOLOMIT: 1800,
    ZNSO4: 21000,
  },
};

export const DEFAULT_SEED_PRICE_PER_KG_IDR: Record<SeedVarietyType, number> = {
  hibrida: 115_000,
  komposit: 35_000,
  jagung_manis: 420_000,
  jagung_pulut: 165_000,
};

// Bobot 1.000 butir benih jagung (kg) untuk estimasi kebutuhan benih per ha (+10% cadangan sulam)
const THOUSAND_KERNEL_WEIGHT_KG: Record<SeedVarietyType, number> = {
  hibrida: 0.245,
  komposit: 0.25,
  jagung_manis: 0.14,
  jagung_pulut: 0.22,
};

export interface PrePlantingRabInput {
  block: Pick<BlockProfile, 'area_ha' | 'variety_type'>;
  plan: Pick<CornFertilizationPlan, 'populationPerHa' | 'doses' | 'targetDryGrainTonHa'>;
  pricePreset: RabPricePreset;
  seedPricePerKgIdr: number;
  landPrepCostPerHaIdr: number;
  laborCostPerHaIdr: number;
  pestMaintenanceCostPerHaIdr: number;
  targetSellingPricePerKgIdr: number;
  customFertilizerPricesPerKg?: Partial<Record<FertilizerDoseItem['type'], number>>;
}

export interface RabFertilizerLineItem {
  type: FertilizerDoseItem['type'];
  name: string;
  kgBlock: number;
  sacksBlock: number;
  sackWeightKg: number;
  pricePerKgIdr: number;
  subtotalIdr: number;
}

export interface PrePlantingRabResult {
  areaHa: number;
  seedKgPerHa: number;
  seedKgBlock: number;
  seedPacks1kg: number;
  seedPacks5kg: number;
  seedCostIdr: number;
  fertilizerItems: RabFertilizerLineItem[];
  fertilizerTotalIdr: number;
  landPrepTotalIdr: number;
  laborTotalIdr: number;
  pestMaintenanceTotalIdr: number;
  totalRabBlockIdr: number;
  totalRabPerHaIdr: number;
  breakEvenYieldTonHa: number;
  projectedGrossRevenueBlockIdr: number;
  projectedNetMarginBlockIdr: number;
  projectedRcRatio: number;
}

export function calculatePrePlantingRab(input: PrePlantingRabInput): PrePlantingRabResult {
  const areaHa = Math.max(0.05, Number(input.block.area_ha) || 0.5);
  const popPerHa = Math.max(20_000, Number(input.plan.populationPerHa) || 66_667);
  const tkw = THOUSAND_KERNEL_WEIGHT_KG[input.block.variety_type] ?? 0.245;

  // +10% cadangan penyulaman benih
  const seedKgPerHa = round1((popPerHa / 1000) * tkw * 1.1);
  const seedKgBlock = round1(seedKgPerHa * areaHa);
  const seedPacks1kg = Math.ceil(seedKgBlock);
  const seedPacks5kg = Math.ceil(seedKgBlock / 5);

  const safeSeedPrice = Math.max(0, Number(input.seedPricePerKgIdr) || 0);
  const seedCostIdr = Math.round(seedKgBlock * safeSeedPrice);

  const presetPrices = RAB_FERTILIZER_PRICE_PRESETS[input.pricePreset];
  const fertilizerItems: RabFertilizerLineItem[] = input.plan.doses.map((dose) => {
    const custom = input.customFertilizerPricesPerKg?.[dose.type];
    const pricePerKgIdr =
      custom !== undefined && Number.isFinite(custom)
        ? Math.max(0, custom)
        : presetPrices[dose.type];
    const subtotalIdr = Math.round(dose.kgPerBlockSeason * pricePerKgIdr);
    return {
      type: dose.type,
      name: dose.name,
      kgBlock: dose.kgPerBlockSeason,
      sacksBlock: dose.totalSacksSeason,
      sackWeightKg: dose.sackWeightKg,
      pricePerKgIdr,
      subtotalIdr,
    };
  });

  const fertilizerTotalIdr = fertilizerItems.reduce((s, item) => s + item.subtotalIdr, 0);
  const landPrepTotalIdr = Math.round(Math.max(0, Number(input.landPrepCostPerHaIdr) || 0) * areaHa);
  const laborTotalIdr = Math.round(Math.max(0, Number(input.laborCostPerHaIdr) || 0) * areaHa);
  const pestMaintenanceTotalIdr = Math.round(
    Math.max(0, Number(input.pestMaintenanceCostPerHaIdr) || 0) * areaHa
  );

  const totalRabBlockIdr =
    seedCostIdr +
    fertilizerTotalIdr +
    landPrepTotalIdr +
    laborTotalIdr +
    pestMaintenanceTotalIdr;
  const totalRabPerHaIdr = Math.round(totalRabBlockIdr / areaHa);

  const targetPrice = Math.max(0, Number(input.targetSellingPricePerKgIdr) || 0);
  const breakEvenYieldTonHa =
    targetPrice > 0 ? round2(totalRabPerHaIdr / targetPrice / 1000) : 0;

  const targetBlockKg = Math.max(0, input.plan.targetDryGrainTonHa) * 1000 * areaHa;
  const projectedGrossRevenueBlockIdr = Math.round(targetBlockKg * targetPrice);
  const projectedNetMarginBlockIdr = projectedGrossRevenueBlockIdr - totalRabBlockIdr;
  const projectedRcRatio =
    totalRabBlockIdr > 0 ? round2(projectedGrossRevenueBlockIdr / totalRabBlockIdr) : 0;

  return {
    areaHa,
    seedKgPerHa,
    seedKgBlock,
    seedPacks1kg,
    seedPacks5kg,
    seedCostIdr,
    fertilizerItems,
    fertilizerTotalIdr,
    landPrepTotalIdr,
    laborTotalIdr,
    pestMaintenanceTotalIdr,
    totalRabBlockIdr,
    totalRabPerHaIdr,
    breakEvenYieldTonHa,
    projectedGrossRevenueBlockIdr,
    projectedNetMarginBlockIdr,
    projectedRcRatio,
  };
}
