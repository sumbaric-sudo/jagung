import blueprint from '../../firebase-blueprint.json';
import type {
  BlockProfile,
  BlockWeatherSnapshot,
  CashbookEntry,
  DiagnosticReport,
  FertilizationLog,
  HarvestLog,
  LabCorrection,
  SeasonArchiveEntry,
} from '../types/agronomy';

type BlueprintProp = {
  maxLength?: number;
  minLength?: number;
  pattern?: string;
  enum?: string[];
};

const entities = blueprint.entities;

function getMaxLen(
  entityKey: keyof typeof entities,
  field: string,
  fallback: number
): number {
  const props = entities[entityKey].properties as Record<string, BlueprintProp>;
  return props[field]?.maxLength ?? fallback;
}

function getPattern(
  entityKey: keyof typeof entities,
  field: string,
  fallback: string
): RegExp {
  const props = entities[entityKey].properties as Record<string, BlueprintProp>;
  return new RegExp(props[field]?.pattern ?? fallback);
}

const ID_REGEX = getPattern('BlockProfile', 'id', '^[a-zA-Z0-9_\\-]+$');
const DATE_REGEX = getPattern('BlockProfile', 'created_at', '^\\d{4}-\\d{2}-\\d{2}$');

export function sanitizeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, getMaxLen('BlockProfile', 'id', 128));
  if (!ID_REGEX.test(cleaned) || cleaned.length === 0) {
    return `doc-${Date.now()}`;
  }
  return cleaned;
}

function clampString(val: string | undefined, maxLen: number, fallback = '-'): string {
  const trimmed = (val ?? '').trim();
  const base = trimmed || fallback;
  if (typeof TextEncoder === 'undefined') {
    return base.slice(0, maxLen);
  }
  const encoder = new TextEncoder();
  if (encoder.encode(base).length <= maxLen && base.length <= maxLen) {
    return base;
  }
  let out = '';
  let bytes = 0;
  for (const ch of base) {
    const chBytes = encoder.encode(ch).length;
    if (out.length + ch.length > maxLen || bytes + chBytes > maxLen) break;
    out += ch;
    bytes += chBytes;
  }
  return out;
}

function normalizeDate(raw: string | undefined): string {
  const s = (raw ?? '').trim();
  if (DATE_REGEX.test(s)) return s;
  if (s.length >= 10 && DATE_REGEX.test(s.slice(0, 10))) return s.slice(0, 10);
  return new Date().toISOString().slice(0, 10);
}

function normalizeEnum<T extends string>(
  raw: unknown,
  allowed: readonly T[],
  fallback: T
): T {
  return typeof raw === 'string' && (allowed as readonly string[]).includes(raw)
    ? (raw as T)
    : fallback;
}

const VALID_TREATMENT_COHORTS = [
  'PERLAKUAN_BUDIDAYA_TERPADU',
  'DEMPLOT_PENDAMPINGAN',
  'BLOK_KONTROL_SWADAYA',
] as const;
const VALID_SPACING = ['70x20', '75x20', '75x25', 'jajar_legowo'] as const;
const VALID_VARIETY_TYPES = ['hibrida', 'komposit', 'jagung_manis', 'jagung_pulut'] as const;
const VALID_SOIL_TYPES = ['mineral_fertile', 'pmk', 'sandy', 'tidal_swamp'] as const;
const VALID_TOPOGRAPHIES = ['flat', 'undulating', 'hilly'] as const;
const VALID_SEED_STATUS = ['certified', 'non_certified'] as const;

function sanitizeLabCorrection(lab?: LabCorrection): LabCorrection | null {
  if (!lab) return null;
  const out: LabCorrection = {};
  if (typeof lab.earLeafNPercent === 'number' && Number.isFinite(lab.earLeafNPercent)) {
    out.earLeafNPercent = Math.min(10, Math.max(0, lab.earLeafNPercent));
  }
  if (typeof lab.earLeafPPercent === 'number' && Number.isFinite(lab.earLeafPPercent)) {
    out.earLeafPPercent = Math.min(5, Math.max(0, lab.earLeafPPercent));
  }
  if (typeof lab.earLeafKPercent === 'number' && Number.isFinite(lab.earLeafKPercent)) {
    out.earLeafKPercent = Math.min(10, Math.max(0, lab.earLeafKPercent));
  }
  if (typeof lab.earLeafMgPercent === 'number' && Number.isFinite(lab.earLeafMgPercent)) {
    out.earLeafMgPercent = Math.min(5, Math.max(0, lab.earLeafMgPercent));
  }
  if (typeof lab.bwdScore === 'number' && Number.isFinite(lab.bwdScore)) {
    out.bwdScore = Math.min(6, Math.max(1, lab.bwdScore));
  }
  if (typeof lab.soilPh === 'number' && Number.isFinite(lab.soilPh)) {
    out.soilPh = Math.min(14, Math.max(0, lab.soilPh));
  }
  return Object.keys(out).length > 0 ? out : null;
}

function sanitizeWeatherSnapshot(w?: BlockWeatherSnapshot | null): BlockWeatherSnapshot | null {
  if (!w) return null;
  const status = w.status === 'HEAVY_RAIN' || w.status === 'DROUGHT' ? w.status : 'OPTIMAL';
  const out: BlockWeatherSnapshot = {
    status,
    rainfall_7d_mm: Math.min(5000, Math.max(0, Number(w.rainfall_7d_mm) || 0)),
    dry_days_consecutive: Math.min(365, Math.max(0, Math.round(Number(w.dry_days_consecutive) || 0))),
    updated_at: clampString(w.updated_at, 64, new Date().toISOString()),
  };
  if (typeof w.forecast_48h_mm === 'number' && Number.isFinite(w.forecast_48h_mm)) {
    out.forecast_48h_mm = Math.round(Math.min(2000, Math.max(0, w.forecast_48h_mm)) * 10) / 10;
  }
  if (typeof w.drying_window_label === 'string' && w.drying_window_label.trim()) {
    out.drying_window_label = clampString(w.drying_window_label, 160, '');
  }
  if (Array.isArray(w.forecast_days) && w.forecast_days.length > 0) {
    out.forecast_days = w.forecast_days.slice(0, 5).map((d) => ({
      date: normalizeDate(d.date),
      precip_mm: Math.round(Math.min(1000, Math.max(0, Number(d.precip_mm) || 0)) * 10) / 10,
      precip_prob_pct: Math.min(100, Math.max(0, Math.round(Number(d.precip_prob_pct) || 0))),
      temp_max_c: Math.round(Math.min(60, Math.max(-20, Number(d.temp_max_c) || 31)) * 10) / 10,
      temp_min_c: Math.round(Math.min(60, Math.max(-20, Number(d.temp_min_c) || 23)) * 10) / 10,
    }));
  }
  return out;
}

function sanitizeSeasonArchives(archives?: SeasonArchiveEntry[] | null): SeasonArchiveEntry[] | null {
  if (!Array.isArray(archives) || archives.length === 0) return null;
  return archives.slice(0, 25).map((arc) => ({
    season_number: Math.min(100, Math.max(1, Math.round(Number(arc.season_number) || 1))),
    planting_date: normalizeDate(arc.planting_date),
    closed_at: normalizeDate(arc.closed_at),
    variety_type: normalizeEnum(arc.variety_type, VALID_VARIETY_TYPES, 'hibrida'),
    ...(arc.variety_code && arc.variety_code.trim()
      ? { variety_code: sanitizeDocId(arc.variety_code).slice(0, 64) }
      : {}),
    ...(arc.variety_name && arc.variety_name.trim()
      ? { variety_name: clampString(arc.variety_name, 120, '') }
      : {}),
    final_yield_ton_ha: Math.min(100, Math.max(0, Number(arc.final_yield_ton_ha) || 0)),
    final_compliance_pct: Math.min(100, Math.max(0, Math.round(Number(arc.final_compliance_pct) || 0))),
    final_net_margin_idr: Number.isFinite(Number(arc.final_net_margin_idr))
      ? Math.round(Number(arc.final_net_margin_idr))
      : 0,
    ...(arc.notes && arc.notes.trim() ? { notes: clampString(arc.notes, 240, '') } : {}),
  }));
}

function normalizeSeasonNum(raw?: number): number {
  return typeof raw === 'number' && Number.isFinite(raw) ? Math.min(100, Math.max(1, Math.round(raw))) : 1;
}

export function buildFirestoreBlockPayload(
  block: BlockProfile,
  ownerUid: string
): Record<string, unknown> {
  return {
    id: sanitizeDocId(block.id),
    ownerUid: sanitizeDocId(ownerUid),
    farmer_name: clampString(block.farmer_name, getMaxLen('BlockProfile', 'farmer_name', 120)),
    village_name: clampString(block.village_name, getMaxLen('BlockProfile', 'village_name', 120)),
    farmer_group_code: clampString(
      block.farmer_group_code,
      getMaxLen('BlockProfile', 'farmer_group_code', 64)
    ),
    treatment_cohort: normalizeEnum(
      block.treatment_cohort,
      VALID_TREATMENT_COHORTS,
      'PERLAKUAN_BUDIDAYA_TERPADU'
    ),
    block_name: clampString(block.block_name, getMaxLen('BlockProfile', 'block_name', 120)),
    area_ha: Math.min(10000, Math.max(0.01, Number(block.area_ha) || 1)),
    planting_date: normalizeDate(block.planting_date),
    planting_spacing: normalizeEnum(block.planting_spacing, VALID_SPACING, '75x20'),
    variety_type: normalizeEnum(block.variety_type, VALID_VARIETY_TYPES, 'hibrida'),
    variety_code:
      block.variety_code && block.variety_code.trim()
        ? sanitizeDocId(block.variety_code).slice(0, 64)
        : null,
    variety_name:
      block.variety_name && block.variety_name.trim()
        ? clampString(block.variety_name, getMaxLen('BlockProfile', 'variety_name', 120), '')
        : null,
    total_plants: Math.min(10000000, Math.max(1, Math.round(Number(block.total_plants) || 66667))),
    soil_type: normalizeEnum(block.soil_type, VALID_SOIL_TYPES, 'mineral_fertile'),
    topography: normalizeEnum(block.topography, VALID_TOPOGRAPHIES, 'flat'),
    seed_status: normalizeEnum(block.seed_status, VALID_SEED_STATUS, 'certified'),
    center_lat:
      typeof block.center_lat === 'number' && Number.isFinite(block.center_lat)
        ? Math.min(90, Math.max(-90, block.center_lat))
        : null,
    center_lng:
      typeof block.center_lng === 'number' && Number.isFinite(block.center_lng)
        ? Math.min(180, Math.max(-180, block.center_lng))
        : null,
    lab_correction: sanitizeLabCorrection(block.lab_correction),
    active_season: normalizeSeasonNum(block.active_season),
    season_archives: sanitizeSeasonArchives(block.season_archives),
    last_weather: sanitizeWeatherSnapshot(block.last_weather),
    archived: Boolean(block.archived),
    archived_at: block.archived && block.archived_at ? normalizeDate(block.archived_at) : null,
    created_at: normalizeDate(block.created_at),
  };
}

export function buildFirestoreHarvestPayload(
  h: HarvestLog,
  ownerUid: string
): Record<string, unknown> {
  return {
    id: sanitizeDocId(h.id),
    block_id: sanitizeDocId(h.block_id),
    ownerUid: sanitizeDocId(ownerUid),
    season_number: normalizeSeasonNum(h.season_number),
    date: normalizeDate(h.date),
    gross_weight_kg: Math.min(10000000, Math.max(0.5, Number(h.gross_weight_kg) || 1)),
    moisture_pct: Math.min(50, Math.max(5, Number(h.moisture_pct) || 14)),
    harvest_form: h.harvest_form,
    dry_shelled_14_kg: Math.min(10000000, Math.max(0, Number(h.dry_shelled_14_kg) || 0)),
    price_per_kg_idr: Math.min(
      1000000,
      Math.max(1, Math.round((Number(h.price_per_kg_idr) || 1) * 100) / 100)
    ),
    hst_at_harvest:
      typeof h.hst_at_harvest === 'number' && Number.isFinite(h.hst_at_harvest)
        ? Math.min(365, Math.max(0, Math.round(h.hst_at_harvest)))
        : null,
    gross_revenue_idr: Math.max(0, Math.round(Number(h.gross_revenue_idr) || 0)),
    notes: h.notes ? clampString(h.notes, getMaxLen('HarvestLog', 'notes', 500), '') : null,
  };
}

export function buildFirestoreFertilizationPayload(
  f: FertilizationLog,
  ownerUid: string
): Record<string, unknown> {
  return {
    id: sanitizeDocId(f.id),
    block_id: sanitizeDocId(f.block_id),
    ownerUid: sanitizeDocId(ownerUid),
    season_number: normalizeSeasonNum(f.season_number),
    date: normalizeDate(f.date),
    fertilizer_type: f.fertilizer_type,
    total_kg: Math.min(1000000, Math.max(0.1, Number(f.total_kg) || 1)),
    sacks_used: Math.min(100000, Math.max(0.01, Number(f.sacks_used) || 0.1)),
    fertilizer_cost_idr: Math.max(
      0,
      Math.round((Number(f.fertilizer_cost_idr) || 0) * 100) / 100
    ),
    labor_cost_idr: Math.max(0, Math.round((Number(f.labor_cost_idr) || 0) * 100) / 100),
    split_phase: clampString(f.split_phase, getMaxLen('FertilizationLog', 'split_phase', 100)),
    risk_override_confirmed: Boolean(f.risk_override_confirmed),
    notes: f.notes ? clampString(f.notes, getMaxLen('FertilizationLog', 'notes', 500), '') : null,
  };
}

export function buildFirestoreCashbookPayload(
  c: CashbookEntry,
  ownerUid: string
): Record<string, unknown> {
  return {
    id: sanitizeDocId(c.id),
    block_id: sanitizeDocId(c.block_id),
    ownerUid: sanitizeDocId(ownerUid),
    season_number: normalizeSeasonNum(c.season_number),
    date: normalizeDate(c.date),
    type: c.type,
    category: c.category,
    description: clampString(c.description, getMaxLen('CashbookEntry', 'description', 240)),
    amount_idr: Math.max(0, Math.round((Number(c.amount_idr) || 0) * 100) / 100),
    linked_ref_id: c.linked_ref_id ? sanitizeDocId(c.linked_ref_id) : null,
  };
}

export function buildFirestoreDiagnosticPayload(
  d: DiagnosticReport,
  ownerUid: string
): Record<string, unknown> {
  const checks = Array.isArray(d.differential_checks_verified)
    ? d.differential_checks_verified.slice(0, 10).map((s) => String(s).slice(0, 100))
    : [];

  return {
    id: sanitizeDocId(d.id),
    block_id: sanitizeDocId(d.block_id),
    ownerUid: sanitizeDocId(ownerUid),
    season_number: normalizeSeasonNum(d.season_number),
    date: normalizeDate(d.date),
    zone: d.zone,
    symptom: d.symptom,
    spread_pattern: d.spread_pattern,
    has_gps_photo: Boolean(d.has_gps_photo),
    photo_coords: d.photo_coords
      ? clampString(d.photo_coords, getMaxLen('DiagnosticReport', 'photo_coords', 64), '')
      : null,
    photo_storage_path:
      typeof d.photo_storage_path === 'string' &&
      /^blocks\/[a-zA-Z0-9_-]+\/diagnostics\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(
        d.photo_storage_path
      ) &&
      d.photo_storage_path.length <= getMaxLen('DiagnosticReport', 'photo_storage_path', 256)
        ? d.photo_storage_path
        : null,
    photo_url:
      typeof d.photo_url === 'string' &&
      /^https:\/\/firebasestorage\.googleapis\.com\/.*$/.test(d.photo_url) &&
      d.photo_url.length <= getMaxLen('DiagnosticReport', 'photo_url', 512)
        ? d.photo_url
        : null,
    gps_source: d.gps_source === 'device' || d.gps_source === 'block_center' ? d.gps_source : null,
    has_fertilizer_history_12m: Boolean(d.has_fertilizer_history_12m),
    differential_checks_verified: checks,
    evidence_score: Math.min(100, Math.max(0, Number(d.evidence_score) || 0)),
    gate_tier: d.gate_tier,
    recheck_date: normalizeDate(d.recheck_date),
    resolution_status:
      d.resolution_status === 'resolved' || d.resolution_status === 'active'
        ? d.resolution_status
        : null,
    resolved_at: d.resolved_at ? normalizeDate(d.resolved_at) : null,
    resolution_note: d.resolution_note
      ? clampString(d.resolution_note, getMaxLen('DiagnosticReport', 'resolution_note', 500), '')
      : null,
    notes: d.notes ? clampString(d.notes, getMaxLen('DiagnosticReport', 'notes', 1000), '') : null,
    source_module: d.source_module ?? null,
    condition_code: d.condition_code
      ? clampString(d.condition_code, getMaxLen('DiagnosticReport', 'condition_code', 64), '')
      : null,
    condition_title: d.condition_title
      ? clampString(d.condition_title, getMaxLen('DiagnosticReport', 'condition_title', 160), '')
      : null,
    severity_level: d.severity_level ?? null,
  };
}

const BLOCK_ALLOWED_KEYS: string[] = Object.keys(entities.BlockProfile.properties);
const BLOCK_REQUIRED_KEYS: string[] = [...entities.BlockProfile.required];

export interface BlockSchemaDiagnostic {
  exists: boolean;
  idMatchesDoc: boolean;
  hasValidOwnerUid: boolean;
  ownerMatchesAuth: boolean;
  hasValidCreatedAtStr: boolean;
  hasTimestampCreatedAt: boolean;
  hasTimestampUpdatedAt: boolean;
  updatedAtType?: string;
  missingRequiredKeys: string[];
  unknownKeys: string[];
}

function isFirestoreTimestampLike(value: unknown): boolean {
  return Boolean(
    value &&
      typeof value === 'object' &&
      typeof (value as { toMillis?: unknown }).toMillis === 'function'
  );
}

/**
 * Returns strictly non-PII structural schema checks (booleans & key names only,
 * never document values) to pinpoint why a block update/repair failed rules.
 */
export function summarizeBlockSchemaForDiag(
  docId: string,
  authUid: string | null | undefined,
  existingData: Record<string, unknown> | null | undefined
): BlockSchemaDiagnostic {
  if (!existingData) {
    return {
      exists: false,
      idMatchesDoc: false,
      hasValidOwnerUid: false,
      ownerMatchesAuth: false,
      hasValidCreatedAtStr: false,
      hasTimestampCreatedAt: false,
      hasTimestampUpdatedAt: false,
      missingRequiredKeys: [],
      unknownKeys: [],
    };
  }
  const allowedSet = new Set(BLOCK_ALLOWED_KEYS);
  const keys = Object.keys(existingData);
  const ownerUid = typeof existingData.ownerUid === 'string' ? existingData.ownerUid : '';
  return {
    exists: true,
    idMatchesDoc: existingData.id === docId,
    hasValidOwnerUid: ID_REGEX.test(ownerUid) && ownerUid.length <= 128,
    ownerMatchesAuth: Boolean(authUid && ownerUid === authUid),
    hasValidCreatedAtStr:
      typeof existingData.created_at === 'string' && DATE_REGEX.test(existingData.created_at),
    hasTimestampCreatedAt: isFirestoreTimestampLike(existingData.createdAt),
    hasTimestampUpdatedAt: isFirestoreTimestampLike(existingData.updatedAt),
    updatedAtType: !('updatedAt' in existingData)
      ? 'missing'
      : existingData.updatedAt === null
        ? 'null'
        : isFirestoreTimestampLike(existingData.updatedAt)
          ? 'ts'
          : Array.isArray(existingData.updatedAt)
            ? 'list'
            : typeof existingData.updatedAt === 'object'
              ? 'map'
              : typeof existingData.updatedAt,
    missingRequiredKeys: BLOCK_REQUIRED_KEYS.filter((k) => !(k in existingData)).slice(0, 12),
    unknownKeys: keys.filter((k) => !allowedSet.has(k)).slice(0, 12),
  };
}

function isValidDateStrStrict(v: unknown): boolean {
  return typeof v === 'string' && v.length === 10 && DATE_REGEX.test(v);
}

function isValidIdStrict(v: unknown, maxLen = 128): boolean {
  return typeof v === 'string' && v.length >= 1 && v.length <= maxLen && ID_REGEX.test(v);
}

function isFiniteInRange(v: unknown, min: number, max: number, strictMin = false): boolean {
  if (typeof v !== 'number' || !Number.isFinite(v)) return false;
  return (strictMin ? v > min : v >= min) && v <= max;
}

/**
 * Mirrors firestore.rules isValidBlock + nested schema validators.
 * Returns ONLY failing predicate names (never field values or PII).
 */
export function listBlockRuleFailures(
  data: Record<string, unknown> | null | undefined,
  docId: string,
  authUid?: string | null,
  options?: { requireTimestamps?: boolean }
): string[] {
  if (!data || typeof data !== 'object') return ['block.exists'];
  const failures: string[] = [];
  const allowedSet = new Set(BLOCK_ALLOWED_KEYS);
  const requireTimestamps = options?.requireTimestamps !== false;

  for (const k of BLOCK_REQUIRED_KEYS) {
    if (!requireTimestamps && (k === 'createdAt' || k === 'updatedAt')) continue;
    if (!(k in data)) failures.push(`missing.${k}`);
  }
  for (const k of Object.keys(data)) {
    if (!allowedSet.has(k)) failures.push(`unknown.${k}`);
  }

  if (!isValidIdStrict(data.id) || data.id !== docId) failures.push('id');
  if (!isValidIdStrict(data.ownerUid)) failures.push('ownerUid');
  if (authUid && typeof data.ownerUid === 'string' && data.ownerUid !== authUid) {
    failures.push('ownerMatchesAuth');
  }
  if (typeof data.farmer_name !== 'string' || data.farmer_name.length < 1 || data.farmer_name.length > 120) {
    failures.push('farmer_name');
  }
  if (typeof data.village_name !== 'string' || data.village_name.length < 1 || data.village_name.length > 120) {
    failures.push('village_name');
  }
  if (
    typeof data.farmer_group_code !== 'string' ||
    data.farmer_group_code.length < 1 ||
    data.farmer_group_code.length > 64
  ) {
    failures.push('farmer_group_code');
  }
  if (!VALID_TREATMENT_COHORTS.includes(data.treatment_cohort as (typeof VALID_TREATMENT_COHORTS)[number])) {
    failures.push('treatment_cohort');
  }
  if (typeof data.block_name !== 'string' || data.block_name.length < 1 || data.block_name.length > 120) {
    failures.push('block_name');
  }
  if (!isFiniteInRange(data.area_ha, 0, 10000, true)) failures.push('area_ha');
  if (!isValidDateStrStrict(data.planting_date)) failures.push('planting_date');
  if (!VALID_SPACING.includes(data.planting_spacing as (typeof VALID_SPACING)[number])) {
    failures.push('planting_spacing');
  }
  if (!VALID_VARIETY_TYPES.includes(data.variety_type as (typeof VALID_VARIETY_TYPES)[number])) {
    failures.push('variety_type');
  }
  if ('variety_code' in data && data.variety_code !== null && !isValidIdStrict(data.variety_code, 64)) {
    failures.push('variety_code');
  }
  if (
    'variety_name' in data &&
    data.variety_name !== null &&
    (typeof data.variety_name !== 'string' || data.variety_name.length > 120)
  ) {
    failures.push('variety_name');
  }
  if (!isFiniteInRange(data.total_plants, 0, 10000000, true)) failures.push('total_plants');
  if (!VALID_SOIL_TYPES.includes(data.soil_type as (typeof VALID_SOIL_TYPES)[number])) {
    failures.push('soil_type');
  }
  if (!VALID_TOPOGRAPHIES.includes(data.topography as (typeof VALID_TOPOGRAPHIES)[number])) {
    failures.push('topography');
  }
  if (!VALID_SEED_STATUS.includes(data.seed_status as (typeof VALID_SEED_STATUS)[number])) {
    failures.push('seed_status');
  }
  if ('center_lat' in data && data.center_lat !== null && !isFiniteInRange(data.center_lat, -90, 90)) {
    failures.push('center_lat');
  }
  if ('center_lng' in data && data.center_lng !== null && !isFiniteInRange(data.center_lng, -180, 180)) {
    failures.push('center_lng');
  }
  if ('active_season' in data && data.active_season !== null && !isFiniteInRange(data.active_season, 1, 100)) {
    failures.push('active_season');
  }
  if ('archived' in data && data.archived !== null && typeof data.archived !== 'boolean') {
    failures.push('archived');
  }
  if ('archived_at' in data && data.archived_at !== null && !isValidDateStrStrict(data.archived_at)) {
    failures.push('archived_at');
  }
  if (!isValidDateStrStrict(data.created_at)) failures.push('created_at');
  if (requireTimestamps) {
    if (!isFirestoreTimestampLike(data.createdAt)) failures.push('createdAt');
    if (!isFirestoreTimestampLike(data.updatedAt)) failures.push('updatedAt');
  }

  if ('lab_correction' in data && data.lab_correction !== null) {
    const lab = data.lab_correction as Record<string, unknown>;
    const labAllowed = new Set([
      'earLeafNPercent',
      'earLeafPPercent',
      'earLeafKPercent',
      'earLeafMgPercent',
      'bwdScore',
      'soilPh',
    ]);
    if (typeof lab !== 'object' || Array.isArray(lab)) {
      failures.push('lab_correction.type');
    } else {
      for (const k of Object.keys(lab)) {
        if (!labAllowed.has(k)) failures.push(`lab_correction.unknown.${k}`);
      }
      if ('earLeafNPercent' in lab && lab.earLeafNPercent !== null && !isFiniteInRange(lab.earLeafNPercent, 0, 10)) {
        failures.push('lab_correction.N');
      }
      if ('earLeafPPercent' in lab && lab.earLeafPPercent !== null && !isFiniteInRange(lab.earLeafPPercent, 0, 5)) {
        failures.push('lab_correction.P');
      }
      if ('earLeafKPercent' in lab && lab.earLeafKPercent !== null && !isFiniteInRange(lab.earLeafKPercent, 0, 10)) {
        failures.push('lab_correction.K');
      }
      if ('earLeafMgPercent' in lab && lab.earLeafMgPercent !== null && !isFiniteInRange(lab.earLeafMgPercent, 0, 5)) {
        failures.push('lab_correction.Mg');
      }
      if ('bwdScore' in lab && lab.bwdScore !== null && !isFiniteInRange(lab.bwdScore, 1, 6)) {
        failures.push('lab_correction.bwd');
      }
      if ('soilPh' in lab && lab.soilPh !== null && !isFiniteInRange(lab.soilPh, 0, 14)) {
        failures.push('lab_correction.ph');
      }
    }
  }

  if ('last_weather' in data && data.last_weather !== null) {
    const w = data.last_weather as Record<string, unknown>;
    const wReq = ['status', 'rainfall_7d_mm', 'dry_days_consecutive', 'updated_at'];
    const wAllowed = new Set([
      ...wReq,
      'forecast_48h_mm',
      'drying_window_label',
      'forecast_days',
    ]);
    if (typeof w !== 'object' || Array.isArray(w)) {
      failures.push('last_weather.type');
    } else {
      for (const k of wReq) {
        if (!(k in w)) failures.push(`last_weather.missing.${k}`);
      }
      for (const k of Object.keys(w)) {
        if (!wAllowed.has(k)) failures.push(`last_weather.unknown.${k}`);
      }
      if (!['OPTIMAL', 'HEAVY_RAIN', 'DROUGHT'].includes(String(w.status))) {
        failures.push('last_weather.status');
      }
      if (!isFiniteInRange(w.rainfall_7d_mm, 0, 5000)) failures.push('last_weather.rainfall_7d_mm');
      if (!isFiniteInRange(w.dry_days_consecutive, 0, 365)) failures.push('last_weather.dry_days_consecutive');
      if (typeof w.updated_at !== 'string' || w.updated_at.length > 64) {
        failures.push('last_weather.updated_at');
      }
      if ('forecast_48h_mm' in w && w.forecast_48h_mm !== null && !isFiniteInRange(w.forecast_48h_mm, 0, 2000)) {
        failures.push('last_weather.forecast_48h_mm');
      }
      if (
        'drying_window_label' in w &&
        w.drying_window_label !== null &&
        (typeof w.drying_window_label !== 'string' || w.drying_window_label.length > 160)
      ) {
        failures.push('last_weather.drying_window_label');
      }
      if ('forecast_days' in w && w.forecast_days !== null) {
        if (!Array.isArray(w.forecast_days) || w.forecast_days.length > 5) {
          failures.push('last_weather.forecast_days.list');
        } else if (w.forecast_days.length > 0) {
          const d0 = w.forecast_days[0] as Record<string, unknown>;
          const dReq = ['date', 'precip_mm', 'precip_prob_pct', 'temp_max_c', 'temp_min_c'];
          const dAllowed = new Set(dReq);
          if (!d0 || typeof d0 !== 'object' || Array.isArray(d0)) {
            failures.push('last_weather.forecast_days[0].type');
          } else {
            for (const k of dReq) {
              if (!(k in d0)) failures.push(`last_weather.forecast_days[0].missing.${k}`);
            }
            for (const k of Object.keys(d0)) {
              if (!dAllowed.has(k)) failures.push(`last_weather.forecast_days[0].unknown.${k}`);
            }
            if (!isValidDateStrStrict(d0.date)) failures.push('last_weather.forecast_days[0].date');
            if (!isFiniteInRange(d0.precip_mm, 0, 1000)) failures.push('last_weather.forecast_days[0].precip_mm');
            if (!isFiniteInRange(d0.precip_prob_pct, 0, 100)) {
              failures.push('last_weather.forecast_days[0].precip_prob_pct');
            }
            if (!isFiniteInRange(d0.temp_max_c, -20, 60)) failures.push('last_weather.forecast_days[0].temp_max_c');
            if (!isFiniteInRange(d0.temp_min_c, -20, 60)) failures.push('last_weather.forecast_days[0].temp_min_c');
          }
        }
      }
    }
  }

  if ('season_archives' in data && data.season_archives !== null) {
    if (!Array.isArray(data.season_archives) || data.season_archives.length > 25) {
      failures.push('season_archives.list');
    } else if (data.season_archives.length > 0) {
      const a0 = data.season_archives[0] as Record<string, unknown>;
      const aReq = [
        'season_number',
        'planting_date',
        'closed_at',
        'variety_type',
        'final_yield_ton_ha',
        'final_compliance_pct',
        'final_net_margin_idr',
      ];
      const aAllowed = new Set([...aReq, 'variety_code', 'variety_name', 'notes']);
      if (!a0 || typeof a0 !== 'object' || Array.isArray(a0)) {
        failures.push('season_archives[0].type');
      } else {
        for (const k of aReq) {
          if (!(k in a0)) failures.push(`season_archives[0].missing.${k}`);
        }
        for (const k of Object.keys(a0)) {
          if (!aAllowed.has(k)) failures.push(`season_archives[0].unknown.${k}`);
        }
        if (!isFiniteInRange(a0.season_number, 1, 100)) failures.push('season_archives[0].season_number');
        if (!isValidDateStrStrict(a0.planting_date)) failures.push('season_archives[0].planting_date');
        if (!isValidDateStrStrict(a0.closed_at)) failures.push('season_archives[0].closed_at');
        if (!VALID_VARIETY_TYPES.includes(a0.variety_type as (typeof VALID_VARIETY_TYPES)[number])) {
          failures.push('season_archives[0].variety_type');
        }
        if ('variety_code' in a0 && a0.variety_code !== null && !isValidIdStrict(a0.variety_code, 64)) {
          failures.push('season_archives[0].variety_code');
        }
        if (
          'variety_name' in a0 &&
          a0.variety_name !== null &&
          (typeof a0.variety_name !== 'string' || a0.variety_name.length > 120)
        ) {
          failures.push('season_archives[0].variety_name');
        }
        if (!isFiniteInRange(a0.final_yield_ton_ha, 0, 100)) failures.push('season_archives[0].final_yield_ton_ha');
        if (!isFiniteInRange(a0.final_compliance_pct, 0, 100)) {
          failures.push('season_archives[0].final_compliance_pct');
        }
        if (typeof a0.final_net_margin_idr !== 'number' || !Number.isFinite(a0.final_net_margin_idr)) {
          failures.push('season_archives[0].final_net_margin_idr');
        }
        if ('notes' in a0 && a0.notes !== null && (typeof a0.notes !== 'string' || a0.notes.length > 500)) {
          failures.push('season_archives[0].notes');
        }
      }
    }
  }

  return failures.slice(0, 20);
}

export interface BlockUpdateDiagSummary {
  changedKeys: string[];
  immutability: {
    idEqual: boolean;
    ownerUidEqual: boolean;
    createdAtStrEqual: boolean;
    createdAtIsTs: boolean;
    updatedAtIsTs: boolean;
  };
  nestedDiag: {
    hasLab: boolean;
    labKeyCount: number;
    hasWeather: boolean;
    forecastDaysLen: number;
    dryingLabelChars: number;
    dryingLabelBytes: number;
    seasonArchivesLen: number;
    hasVarietyCode: boolean;
    hasVarietyName: boolean;
    archived: boolean;
    hasArchivedAt: boolean;
    hasLat: boolean;
    hasLng: boolean;
  };
}

function stableJsonForDiff(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'object') {
    if (isFirestoreTimestampLike(value)) {
      return `ts:${(value as { toMillis: () => number }).toMillis()}`;
    }
    if (Array.isArray(value)) {
      return `[${value.map(stableJsonForDiff).join(',')}]`;
    }
    const obj = value as Record<string, unknown>;
    const sorted = Object.keys(obj)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableJsonForDiff(obj[k])}`);
    return `{${sorted.join(',')}}`;
  }
  return JSON.stringify(value);
}

function utf8ByteLength(str: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str).length;
  }
  return str.length;
}

/**
 * Summarizes strictly non-PII structural facts about a failing block update
 * (changed key names, immutability booleans, nested counts & byte lengths).
 */
export function summarizeBlockUpdateDiag(
  docId: string,
  existingData: Record<string, unknown>,
  updatePayload: Record<string, unknown>,
  mergedIncoming: Record<string, unknown>
): BlockUpdateDiagSummary {
  const changedKeys = Object.keys(updatePayload).filter((key) => {
    if (key === 'updatedAt') return true;
    return stableJsonForDiff(existingData[key]) !== stableJsonForDiff(updatePayload[key]);
  });

  const lab =
    mergedIncoming.lab_correction && typeof mergedIncoming.lab_correction === 'object'
      ? (mergedIncoming.lab_correction as Record<string, unknown>)
      : null;
  const weather =
    mergedIncoming.last_weather && typeof mergedIncoming.last_weather === 'object'
      ? (mergedIncoming.last_weather as Record<string, unknown>)
      : null;
  const dryingLabel =
    weather && typeof weather.drying_window_label === 'string' ? weather.drying_window_label : '';

  return {
    changedKeys: changedKeys.slice(0, 28),
    immutability: {
      idEqual: existingData.id === docId && mergedIncoming.id === docId,
      ownerUidEqual: existingData.ownerUid === mergedIncoming.ownerUid,
      createdAtStrEqual: existingData.created_at === mergedIncoming.created_at,
      createdAtIsTs: isFirestoreTimestampLike(existingData.createdAt),
      updatedAtIsTs: isFirestoreTimestampLike(existingData.updatedAt),
    },
    nestedDiag: {
      hasLab: Boolean(lab),
      labKeyCount: lab ? Object.keys(lab).length : 0,
      hasWeather: Boolean(weather),
      forecastDaysLen:
        weather && Array.isArray(weather.forecast_days) ? weather.forecast_days.length : 0,
      dryingLabelChars: dryingLabel.length,
      dryingLabelBytes: utf8ByteLength(dryingLabel),
      seasonArchivesLen: Array.isArray(mergedIncoming.season_archives)
        ? mergedIncoming.season_archives.length
        : 0,
      hasVarietyCode:
        typeof mergedIncoming.variety_code === 'string' && mergedIncoming.variety_code.length > 0,
      hasVarietyName:
        typeof mergedIncoming.variety_name === 'string' && mergedIncoming.variety_name.length > 0,
      archived: mergedIncoming.archived === true,
      hasArchivedAt:
        typeof mergedIncoming.archived_at === 'string' && mergedIncoming.archived_at.length > 0,
      hasLat: typeof mergedIncoming.center_lat === 'number',
      hasLng: typeof mergedIncoming.center_lng === 'number',
    },
  };
}

export {
  BLOCK_ALLOWED_KEYS,
  BLOCK_REQUIRED_KEYS,
  sanitizeLabCorrection,
  sanitizeWeatherSnapshot,
  sanitizeSeasonArchives,
};
