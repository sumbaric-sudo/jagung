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
  if (!trimmed) return fallback.slice(0, maxLen);
  return trimmed.slice(0, maxLen);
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

export { sanitizeLabCorrection, sanitizeWeatherSnapshot, sanitizeSeasonArchives };
