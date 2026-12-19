import type { PlantingSpacingId } from '../types/agronomy';

export const CUSTOM_OPTION_VALUE = '__CUSTOM__';

export interface CustomSpacingResult {
  plantsPerHa: number;
  totalPlants: number;
  nearestEnum: PlantingSpacingId;
  summary: string;
}

/**
 * Computes real planting population from custom row/plant spacing (cm) and seeds per hole,
 * and maps to the closest existing Firestore enum so schema validation stays intact.
 */
export function calculateCustomSpacingPopulation(
  areaHa: number,
  rowCm: number,
  colCm: number,
  seedsPerHole = 1
): CustomSpacingResult | null {
  const safeArea = Number.isFinite(areaHa) && areaHa > 0 ? Math.min(10000, areaHa) : 0;
  const safeRow = Number.isFinite(rowCm) && rowCm >= 10 && rowCm <= 300 ? rowCm : 0;
  const safeCol = Number.isFinite(colCm) && colCm >= 5 && colCm <= 200 ? colCm : 0;
  const safeSeeds = Number.isFinite(seedsPerHole)
    ? Math.min(5, Math.max(1, Math.round(seedsPerHole)))
    : 1;

  if (safeArea <= 0 || safeRow <= 0 || safeCol <= 0) {
    return null;
  }

  const areaPerHoleM2 = (safeRow / 100) * (safeCol / 100);
  const plantsPerHa = Math.round((10000 / areaPerHoleM2) * safeSeeds);
  const totalPlants = Math.min(10000000, Math.max(1, Math.round(plantsPerHa * safeArea)));

  const candidates: Array<{ id: PlantingSpacingId; plantsPerHa: number }> = [
    { id: '70x20', plantsPerHa: 71429 },
    { id: '75x20', plantsPerHa: 66667 },
    { id: '75x25', plantsPerHa: 53333 },
  ];
  let nearestEnum: PlantingSpacingId = '75x20';
  let minDiff = Number.POSITIVE_INFINITY;
  for (const c of candidates) {
    const diff = Math.abs(c.plantsPerHa - plantsPerHa);
    if (diff < minDiff) {
      minDiff = diff;
      nearestEnum = c.id;
    }
  }

  return {
    plantsPerHa,
    totalPlants,
    nearestEnum,
    summary: `${safeRow} × ${safeCol} cm (${safeSeeds} biji/lubang)`,
  };
}

export function clampCustomRendemenPct(raw: number, fallback = 78): number {
  if (!Number.isFinite(raw) || raw <= 0) return fallback;
  return Math.min(100, Math.max(10, Math.round(raw * 10) / 10));
}

export function clampCustomNutrientPct(raw: number): number {
  if (!Number.isFinite(raw)) return 0;
  return Math.min(100, Math.max(0, Math.round(raw * 10) / 10));
}

export function formatTaggedNote(
  tags: Array<{ label: string; value: string }>,
  existingNote: string,
  maxLen = 500
): string {
  const cleanTags = tags
    .map((t) => ({ label: t.label.trim(), value: t.value.trim() }))
    .filter((t) => t.label.length > 0 && t.value.length > 0)
    .map((t) => `[${t.label}: ${t.value}]`);
  const baseNote = existingNote.trim();
  const combined = [...cleanTags, baseNote].filter(Boolean).join(' ');
  return combined.slice(0, maxLen);
}

export function formatCustomCashDescription(
  customCategoryLabel: string,
  description: string,
  maxLen = 240
): string {
  const cleanCat = customCategoryLabel.trim();
  const cleanDesc = description.trim();
  if (!cleanCat) return cleanDesc.slice(0, maxLen);
  const prefix = `[${cleanCat}]`;
  if (cleanDesc.startsWith(prefix)) return cleanDesc.slice(0, maxLen);
  return `${prefix} ${cleanDesc}`.trim().slice(0, maxLen);
}

export function clampCustomAutoLockMinutes(raw: number): number {
  if (!Number.isFinite(raw)) return 5;
  return Math.min(120, Math.max(1, Math.round(raw)));
}

export function computeCustomSingleFertilizerConversion(params: {
  sourceKg: number;
  sourcePct: number;
  targetPct: number;
  targetSackKg: number;
}): { pureNutrientKg: number; targetKg: number; targetSacks: number } {
  const srcKg = Number.isFinite(params.sourceKg) && params.sourceKg > 0 ? params.sourceKg : 0;
  const srcPct = clampCustomNutrientPct(params.sourcePct);
  const tgtPct = clampCustomNutrientPct(params.targetPct);
  const sackKg =
    Number.isFinite(params.targetSackKg) && params.targetSackKg > 0 ? params.targetSackKg : 50;

  if (srcKg <= 0 || srcPct <= 0 || tgtPct <= 0) {
    return { pureNutrientKg: 0, targetKg: 0, targetSacks: 0 };
  }

  const pureNutrientKg = Math.round(srcKg * (srcPct / 100) * 10) / 10;
  const targetKg = Math.round((pureNutrientKg / (tgtPct / 100)) * 10) / 10;
  const targetSacks = Math.round((targetKg / sackKg) * 100) / 100;
  return { pureNutrientKg, targetKg, targetSacks };
}
