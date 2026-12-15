import type { CornPhaseCode } from '../types/agronomy';

export type SprayDoseMode = 'per_liter' | 'per_ha';
export type SprayUnitKind = 'ml' | 'gram';

export interface SprayCalibrationInput {
  areaHa: number;
  tankVolumeL: number;
  sprayVolumePerHaL: number;
  doseMode: SprayDoseMode;
  doseValue: number;
  unit: SprayUnitKind;
}

export interface PracticalMeasureBreakdown {
  sdmExact: number;
  sdtExact: number;
  cap10mlExact: number | null;
  cap15mlExact: number | null;
  summary: string;
}

export interface SprayCalibrationResult {
  areaHa: number;
  tankVolumeL: number;
  sprayVolumePerHaL: number;
  totalWaterBlockL: number;
  tanksNeededExact: number;
  tanksNeededRoundedUp: number;
  dosePerTank: number;
  totalProductBlock: number;
  effectiveDosePerHa: number;
  effectiveConcentrationPerL: number;
  unit: SprayUnitKind;
  practicalPerTank: PracticalMeasureBreakdown;
  practicalPerLiter: PracticalMeasureBreakdown;
  safetyGuidance: string[];
}

export function getRecommendedSprayVolumeLHa(phaseCode: CornPhaseCode): {
  volumeLHa: number;
  reason: string;
} {
  switch (phaseCode) {
    case 'PRA_TANAM':
    case 'V1_V5':
      return {
        volumeLHa: 250,
        reason: 'Fase vegetatif awal (V1–V5): kanopi masih pendek, volume semprot optimal 200–300 L/ha.',
      };
    case 'V6_VT':
      return {
        volumeLHa: 400,
        reason: 'Fase vegetatif cepat–malai (V6–VT): kanopi rimbun, volume semprot optimal 350–450 L/ha.',
      };
    case 'R1_R3':
    case 'R4_R6':
      return {
        volumeLHa: 500,
        reason: 'Fase generatif–pengisian tongkol (R1–R6): tanaman tinggi penuh, volume semprot optimal 450–500 L/ha.',
      };
  }
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function formatIdNum(n: number): string {
  return n.toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  });
}

/**
 * Converts ml or gram dosage into practical Indonesian farmer household measures:
 * - Liquid (ml): 1 sdt = 5 ml, 1 sdm = 15 ml, bottle cap reference = 10 ml & 15 ml
 * - Solid powder/granule (gram): 1 sdt peres ≈ 4 g, 1 sdm peres ≈ 10 g
 */
export function computePracticalMeasure(
  amount: number,
  unit: SprayUnitKind
): PracticalMeasureBreakdown {
  const safe = Math.max(0, Number(amount) || 0);
  if (safe === 0) {
    return {
      sdmExact: 0,
      sdtExact: 0,
      cap10mlExact: unit === 'ml' ? 0 : null,
      cap15mlExact: unit === 'ml' ? 0 : null,
      summary: '0 sdm / 0 sdt',
    };
  }

  if (unit === 'ml') {
    const sdmExact = round2(safe / 15);
    const sdtExact = round2(safe / 5);
    const cap10mlExact = round2(safe / 10);
    const cap15mlExact = round2(safe / 15);

    const spoonPart =
      safe < 10
        ? `± ${formatIdNum(sdtExact)} sdt (${formatIdNum(sdmExact)} sdm)`
        : `± ${formatIdNum(sdmExact)} sdm (${formatIdNum(sdtExact)} sdt)`;
    const capPart = `± ${formatIdNum(cap10mlExact)} tutup botol 10 ml (atau ${formatIdNum(cap15mlExact)} tutup 15 ml)`;

    return {
      sdmExact,
      sdtExact,
      cap10mlExact,
      cap15mlExact,
      summary: `${spoonPart} · ${capPart}`,
    };
  }

  // Solid WP/WG/SG/powder
  const sdmExact = round2(safe / 10);
  const sdtExact = round2(safe / 4);
  const summary =
    safe < 8
      ? `± ${formatIdNum(sdtExact)} sdt peres (± ${formatIdNum(sdmExact)} sdm peres)`
      : `± ${formatIdNum(sdmExact)} sdm peres (atau ± ${formatIdNum(sdtExact)} sdt peres)`;

  return {
    sdmExact,
    sdtExact,
    cap10mlExact: null,
    cap15mlExact: null,
    summary,
  };
}

export function calculateSprayCalibration(
  input: SprayCalibrationInput
): SprayCalibrationResult {
  const areaHa = Math.max(0.05, Number(input.areaHa) || 0.5);
  const tankVolumeL = Math.max(5, Math.min(30, Number(input.tankVolumeL) || 16));
  const sprayVolumePerHaL = Math.max(100, Math.min(800, Number(input.sprayVolumePerHaL) || 350));
  const safeDose = Math.max(0, Number(input.doseValue) || 0);

  const totalWaterBlockL = round1(sprayVolumePerHaL * areaHa);
  const tanksNeededExact = round2(totalWaterBlockL / tankVolumeL);
  const tanksNeededRoundedUp = Math.ceil(tanksNeededExact);

  let effectiveConcentrationPerL: number;
  let effectiveDosePerHa: number;

  if (input.doseMode === 'per_liter') {
    effectiveConcentrationPerL = round2(safeDose);
    effectiveDosePerHa = round1(safeDose * sprayVolumePerHaL);
  } else {
    effectiveDosePerHa = round1(safeDose);
    effectiveConcentrationPerL = round2(safeDose / sprayVolumePerHaL);
  }

  const dosePerTank = round1(effectiveConcentrationPerL * tankVolumeL);
  const totalProductBlock = round1(effectiveDosePerHa * areaHa);

  const practicalPerTank = computePracticalMeasure(dosePerTank, input.unit);
  const practicalPerLiter = computePracticalMeasure(effectiveConcentrationPerL, input.unit);

  const safetyGuidance = [
    'Lakukan penyemprotan pagi hari (06.00–09.30) atau sore (15.30–17.30) saat angin tenang untuk menghindari drift dan penguapan cepat.',
    'Takaran praktis (1 sdm cair ≈ 15 ml, 1 sdt cair ≈ 5 ml, 1 sdm bubuk peres ≈ 10 g, tutup botol ≈ 10–15 ml) bersifat panduan cepat—selalu cek gelas takar bawaan atau label kemasan resmi.',
    'Untuk pengendalian ulat grayak (FAW), arahkan nozel tepat ke pucuk/corong daun muda (whorl) agar larutan mencapai larva.',
    'Gunakan APD lengkap (masker, sarung tangan, celana panjang) dan rotasi bahan aktif sesuai kode IRAC/FRAC agar OPT tidak kebal.',
  ];

  return {
    areaHa,
    tankVolumeL,
    sprayVolumePerHaL,
    totalWaterBlockL,
    tanksNeededExact,
    tanksNeededRoundedUp,
    dosePerTank,
    totalProductBlock,
    effectiveDosePerHa,
    effectiveConcentrationPerL,
    unit: input.unit,
    practicalPerTank,
    practicalPerLiter,
    safetyGuidance,
  };
}
