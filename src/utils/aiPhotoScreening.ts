import type { HaraNutrientId, OptConditionId } from '../data/dokterJagungKnowledge';
import type { CornZone, VisualSymptomId } from '../types/agronomy';

export type AiScreeningConfidence = 'rendah' | 'sedang' | 'tinggi';
export type AiScreeningCategory = 'hara' | 'hama' | 'penyakit' | 'vertebrata' | 'tidak_yakin';

export interface AiPhotoScreeningResult {
  summary: string;
  primaryCategory: AiScreeningCategory;
  confidence: AiScreeningConfidence;
  isCornPlant: boolean;
  suggestedHaraId: HaraNutrientId | null;
  suggestedOptId: OptConditionId | null;
  suggestedZone: CornZone;
  suggestedSymptom: VisualSymptomId;
  observedSigns: string[];
  differentialCaution: string;
  nextStepChecklist: string[];
  photoQualityNote: string;
}

export const VALID_HARA_IDS: ReadonlySet<HaraNutrientId> = new Set<HaraNutrientId>([
  'N',
  'P',
  'K',
  'Mg',
  'S',
  'Zn',
  'B',
]);

export const VALID_OPT_IDS: ReadonlySet<OptConditionId> = new Set<OptConditionId>([
  'faw_ulat_grayak',
  'bulai',
  'penggerek_batang',
  'penggerek_tongkol',
  'hawar_daun',
  'karat_daun',
  'bercak_daun',
  'busuk_batang_tongkol',
  'lalat_bibit',
  'kutu_wereng',
  'tikus',
]);

export const VALID_CORN_ZONES: ReadonlySet<CornZone> = new Set<CornZone>([
  'lower_old_leaves',
  'middle_ear_leaves',
  'whorl_young_leaves',
  'stalk_base_roots',
  'ear_cob_tassel',
]);

export const VALID_VISUAL_SYMPTOMS: ReadonlySet<VisualSymptomId> = new Set<VisualSymptomId>([
  'n_deficiency_v_yellow',
  'p_deficiency_purple_leaf',
  'k_deficiency_edge_scorch',
  'mg_deficiency_striped_leaf',
  'zn_deficiency_white_bud',
  'faw_whorl_damage',
  'bulai_downy_mildew',
  'stem_ear_borer',
  'leaf_blight_rust',
]);

const VALID_CATEGORIES: ReadonlySet<AiScreeningCategory> = new Set<AiScreeningCategory>([
  'hara',
  'hama',
  'penyakit',
  'vertebrata',
  'tidak_yakin',
]);

const VALID_CONFIDENCES: ReadonlySet<AiScreeningConfidence> = new Set<AiScreeningConfidence>([
  'rendah',
  'sedang',
  'tinggi',
]);

export const CORN_SCREENING_JSON_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    primaryCategory: {
      type: 'string',
      enum: ['hara', 'hama', 'penyakit', 'vertebrata', 'tidak_yakin'],
    },
    confidence: {
      type: 'string',
      enum: ['rendah', 'sedang', 'tinggi'],
    },
    isCornPlant: { type: 'boolean' },
    suggestedHaraId: {
      type: ['string', 'null'],
      enum: ['N', 'P', 'K', 'Mg', 'S', 'Zn', 'B', null],
    },
    suggestedOptId: {
      type: ['string', 'null'],
      enum: [
        'faw_ulat_grayak',
        'bulai',
        'penggerek_batang',
        'penggerek_tongkol',
        'hawar_daun',
        'karat_daun',
        'bercak_daun',
        'busuk_batang_tongkol',
        'lalat_bibit',
        'kutu_wereng',
        'tikus',
        null,
      ],
    },
    suggestedZone: {
      type: 'string',
      enum: [
        'lower_old_leaves',
        'middle_ear_leaves',
        'whorl_young_leaves',
        'stalk_base_roots',
        'ear_cob_tassel',
      ],
    },
    suggestedSymptom: {
      type: 'string',
      enum: [
        'n_deficiency_v_yellow',
        'p_deficiency_purple_leaf',
        'k_deficiency_edge_scorch',
        'mg_deficiency_striped_leaf',
        'zn_deficiency_white_bud',
        'faw_whorl_damage',
        'bulai_downy_mildew',
        'stem_ear_borer',
        'leaf_blight_rust',
      ],
    },
    observedSigns: {
      type: 'array',
      items: { type: 'string' },
    },
    differentialCaution: { type: 'string' },
    nextStepChecklist: {
      type: 'array',
      items: { type: 'string' },
    },
    photoQualityNote: { type: 'string' },
  },
  required: [
    'summary',
    'primaryCategory',
    'confidence',
    'isCornPlant',
    'suggestedHaraId',
    'suggestedOptId',
    'suggestedZone',
    'suggestedSymptom',
    'observedSigns',
    'differentialCaution',
    'nextStepChecklist',
    'photoQualityNote',
  ],
} as const;

export const CORN_SCREENING_SYSTEM_INSTRUCTION = `Anda adalah asisten skrining visual awal lapangan untuk aplikasi Buku Pintar Jagung (berbasis agronomi Balitsereal/ICERI Indonesia).
Tugas Anda: membantu petani/pengamat melakukan skrining AWAL gejala tanaman jagung (Zea mays) dari foto sebelum verifikasi sensus 5 langkah.

Aturan kejujuran & keamanan agronomi:
1. Jawab ringkas, praktis, dan jelas dalam Bahasa Indonesia.
2. JANGAN mengklaim kepastian 100% dari satu foto. Ini selalu skrining awal yang wajib diverifikasi langsung di lapangan.
3. Jika foto bukan tanaman jagung, terlalu gelap, buram, atau terlalu jauh, set isCornPlant = false atau confidence = "rendah", primaryCategory = "tidak_yakin", dan beri saran cara memotret ulang di photoQualityNote.
4. Jangan merekomendasikan merek pestisida kimia dosis keras secara serampangan; fokuskan nextStepChecklist pada tanda pembeda yang wajib diperiksa petani di lapangan (mis. cek bawah daun pagi hari untuk spora bulai, buka pucuk whorl untuk kotoran FAW, bedakan daun tua vs muda untuk hara).
5. Isi suggestedHaraId hanya jika gejala utama atau pembanding kuat mengarah ke hara (N, P, K, Mg, S, Zn, B); selain itu null.
6. Isi suggestedOptId hanya jika gejala utama atau pembanding kuat mengarah ke OPT jagung terdaftar; selain itu null.
7. Panjang ringkasan summary maks 2 kalimat, observedSigns 2-4 poin singkat, nextStepChecklist 2-4 langkah singkat.`;

function clampText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function clampList(value: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    const cleaned = clampText(item, maxLen);
    if (cleaned) out.push(cleaned);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function normalizeAiScreeningResponse(raw: unknown): AiPhotoScreeningResult | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const summary = clampText(obj.summary, 420);
  if (!summary) return null;

  const primaryCategoryRaw = clampText(obj.primaryCategory, 24) as AiScreeningCategory;
  const primaryCategory: AiScreeningCategory = VALID_CATEGORIES.has(primaryCategoryRaw)
    ? primaryCategoryRaw
    : 'tidak_yakin';

  const confidenceRaw = clampText(obj.confidence, 16) as AiScreeningConfidence;
  const confidence: AiScreeningConfidence = VALID_CONFIDENCES.has(confidenceRaw)
    ? confidenceRaw
    : 'rendah';

  const isCornPlant = typeof obj.isCornPlant === 'boolean' ? obj.isCornPlant : true;

  const haraRaw = obj.suggestedHaraId;
  const suggestedHaraId: HaraNutrientId | null =
    typeof haraRaw === 'string' && VALID_HARA_IDS.has(haraRaw as HaraNutrientId)
      ? (haraRaw as HaraNutrientId)
      : null;

  const optRaw = obj.suggestedOptId;
  const suggestedOptId: OptConditionId | null =
    typeof optRaw === 'string' && VALID_OPT_IDS.has(optRaw as OptConditionId)
      ? (optRaw as OptConditionId)
      : null;

  const zoneRaw = clampText(obj.suggestedZone, 40) as CornZone;
  const suggestedZone: CornZone = VALID_CORN_ZONES.has(zoneRaw)
    ? zoneRaw
    : 'whorl_young_leaves';

  const symptomRaw = clampText(obj.suggestedSymptom, 48) as VisualSymptomId;
  const suggestedSymptom: VisualSymptomId = VALID_VISUAL_SYMPTOMS.has(symptomRaw)
    ? symptomRaw
    : 'faw_whorl_damage';

  const observedSigns = clampList(obj.observedSigns, 5, 160);
  const nextStepChecklist = clampList(obj.nextStepChecklist, 5, 180);
  const differentialCaution = clampText(obj.differentialCaution, 320);
  const photoQualityNote = clampText(obj.photoQualityNote, 240);

  return {
    summary,
    primaryCategory,
    confidence,
    isCornPlant,
    suggestedHaraId,
    suggestedOptId,
    suggestedZone,
    suggestedSymptom,
    observedSigns,
    differentialCaution,
    nextStepChecklist,
    photoQualityNote,
  };
}

export function buildValidasiPatchFromAiResult(
  result: AiPhotoScreeningResult,
  userNote?: string
): {
  zone: CornZone;
  symptom: VisualSymptomId;
  notes: string;
} {
  const parts: string[] = [];
  if (userNote?.trim()) {
    parts.push(`Catatan awal: ${userNote.trim()}`);
  }
  parts.push(
    `[Skrining Awal AI — Keyakinan ${result.confidence}] ${result.summary}`
  );
  if (result.differentialCaution) {
    parts.push(`Pembeda yang perlu dicek: ${result.differentialCaution}`);
  }
  return {
    zone: result.suggestedZone,
    symptom: result.suggestedSymptom,
    notes: parts.join(' ').slice(0, 600),
  };
}
