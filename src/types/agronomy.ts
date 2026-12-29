export type UserRole = 'farmer_binaan' | 'researcher_admin';
export type FarmerViewMode = 'sederhana' | 'profesional';
export type FarmerMode = FarmerViewMode;
export type ActiveTab = 'beranda' | 'kebun' | 'dokter' | 'panen' | 'peneliti';

export type SoilType = 'mineral_fertile' | 'pmk' | 'sandy' | 'tidal_swamp';
export type Topography = 'flat' | 'undulating' | 'hilly';
export type SeedStatus = 'certified' | 'non_certified';
export type SeedVarietyType = 'hibrida' | 'komposit' | 'jagung_manis' | 'jagung_pulut';
export type PlantingSpacingId = '70x20' | '75x20' | '75x25' | 'jajar_legowo';
export type LandClass = 'S1' | 'S2' | 'S3' | 'PASANG_SURUT';

export type TreatmentCohort =
  | 'PERLAKUAN_BUDIDAYA_TERPADU'
  | 'DEMPLOT_PENDAMPINGAN'
  | 'BLOK_KONTROL_SWADAYA';

export type WeatherWindowStatus = 'OPTIMAL' | 'HEAVY_RAIN' | 'DROUGHT';
export type WeatherCondition = WeatherWindowStatus;

export type CornPhaseCode =
  | 'PRA_TANAM'
  | 'V1_V5'
  | 'V6_VT'
  | 'R1_R3'
  | 'R4_R6';

export type FertilizerType =
  | 'UREA'
  | 'ZA'
  | 'SP36'
  | 'TSP'
  | 'KCL'
  | 'DOLOMIT'
  | 'ZNSO4'
  | 'NPK_PHONSKA'
  | 'NPK_PHONSKA_PLUS'
  | 'NPK_15_15_15'
  | 'NPK_16_16_16';

export type HarvestForm = 'pipilan' | 'tongkol_kupas' | 'tongkol_klobot';

export type CashbookEntryType = 'income' | 'expense';
export type CashbookCategory =
  | 'harvest'
  | 'seed'
  | 'fertilizer'
  | 'fertilizer_labor'
  | 'pesticide'
  | 'harvest_labor'
  | 'drying_shelling'
  | 'transport'
  | 'maintenance';

export type CornZone =
  | 'lower_old_leaves'
  | 'middle_ear_leaves'
  | 'whorl_young_leaves'
  | 'stalk_base_roots'
  | 'ear_cob_tassel';

export type SpreadPattern = 'single_random' | 'clustered' | 'uniform';

export type VisualSymptomId =
  | 'n_deficiency_v_yellow'
  | 'p_deficiency_purple_leaf'
  | 'k_deficiency_edge_scorch'
  | 'mg_deficiency_striped_leaf'
  | 'zn_deficiency_white_bud'
  | 'faw_whorl_damage'
  | 'bulai_downy_mildew'
  | 'stem_ear_borer'
  | 'leaf_blight_rust';

export type DiagnosticGateTier =
  | 'LOCKED_SAFE_MODE'
  | 'PROVISIONAL_HYPOTHESIS'
  | 'VERIFIED_FIELD_SCREENING';

export interface LabCorrection {
  earLeafNPercent?: number;
  earLeafPPercent?: number;
  earLeafKPercent?: number;
  earLeafMgPercent?: number;
  bwdScore?: number; // Bagan Warna Daun (2.0 - 5.0)
  soilPh?: number; // PUTK pH tanah
}

export interface SeasonArchiveEntry {
  season_number: number;
  planting_date: string; // YYYY-MM-DD
  closed_at: string; // YYYY-MM-DD
  variety_type: SeedVarietyType;
  variety_code?: string;
  variety_name?: string;
  final_yield_ton_ha: number;
  final_compliance_pct: number;
  final_net_margin_idr: number;
  notes?: string;
}

export interface WeatherForecastDay {
  date: string; // YYYY-MM-DD
  precip_mm: number;
  precip_prob_pct: number;
  temp_max_c: number;
  temp_min_c: number;
}

export interface WeatherState {
  status: WeatherWindowStatus;
  rainfall_7d_mm: number;
  dry_days_consecutive: number;
  forecast_days?: WeatherForecastDay[];
  forecast_48h_mm?: number;
  drying_window_label?: string;
}

export interface BlockWeatherSnapshot extends WeatherState {
  updated_at: string;
}

export interface BlockProfile {
  id: string;
  ownerUid?: string;
  owner_email?: string;
  owner_name?: string;
  farmer_name: string;
  village_name: string;
  farmer_group_code: string;
  treatment_cohort: TreatmentCohort;
  block_name: string;
  area_ha: number;
  planting_date: string; // YYYY-MM-DD
  planting_spacing: PlantingSpacingId;
  variety_type: SeedVarietyType;
  variety_code?: string;
  variety_name?: string;
  total_plants: number;
  soil_type: SoilType;
  topography: Topography;
  seed_status: SeedStatus;
  center_lat: number | null;
  center_lng: number | null;
  lab_correction?: LabCorrection;
  active_season?: number;
  season_archives?: SeasonArchiveEntry[];
  last_weather?: BlockWeatherSnapshot;
  archived?: boolean;
  archived_at?: string;
  created_at: string;
}

export interface HarvestLog {
  id: string;
  block_id: string;
  season_number?: number;
  date: string; // YYYY-MM-DD
  gross_weight_kg: number;
  moisture_pct: number;
  harvest_form: HarvestForm;
  dry_shelled_14_kg: number;
  price_per_kg_idr: number;
  hst_at_harvest: number | null;
  gross_revenue_idr: number;
  notes?: string;
}

export interface FertilizationLog {
  id: string;
  block_id: string;
  season_number?: number;
  date: string; // YYYY-MM-DD
  fertilizer_type: FertilizerType;
  total_kg: number;
  sacks_used: number;
  fertilizer_cost_idr: number;
  labor_cost_idr: number;
  split_phase: string;
  risk_override_confirmed: boolean;
  notes?: string;
}

export interface CashbookEntry {
  id: string;
  block_id: string;
  season_number?: number;
  date: string; // YYYY-MM-DD
  type: CashbookEntryType;
  category: CashbookCategory;
  description: string;
  amount_idr: number;
  linked_ref_id?: string;
}

export interface DiagnosticReport {
  id: string;
  block_id: string;
  season_number?: number;
  date: string; // YYYY-MM-DD
  zone: CornZone;
  symptom: VisualSymptomId;
  source_module?: 'hara' | 'hama';
  condition_code?: string;
  condition_title?: string;
  severity_level?: 'critical' | 'moderate';
  spread_pattern: SpreadPattern;
  has_gps_photo: boolean;
  photo_coords?: string;
  photo_storage_path?: string;
  photo_url?: string;
  gps_source?: 'device' | 'block_center';
  has_fertilizer_history_12m: boolean;
  differential_checks_verified: string[];
  evidence_score: number;
  gate_tier: DiagnosticGateTier;
  recheck_date: string;
  resolution_status?: 'active' | 'resolved';
  resolved_at?: string;
  resolution_note?: string;
  notes?: string;
}

export interface OutboxItem {
  id: string;
  entity_type: 'harvest' | 'fertilization' | 'cashbook' | 'diagnostic' | 'block';
  action: 'create' | 'update' | 'delete';
  payload_id: string;
  target_block_id?: string;
  linked_ids?: string[];
  summary: string;
  created_at: string;
  status: 'pending' | 'synced';
}

export interface FarmAppState {
  role: UserRole;
  farmerMode: FarmerViewMode;
  activeTab: ActiveTab;
  selectedBlockId: string;
  offlineMode?: boolean;
  isOffline?: boolean;
  weather: WeatherState;
  blocks: BlockProfile[];
  harvests: HarvestLog[];
  fertilizations: FertilizationLog[];
  cashbook: CashbookEntry[];
  diagnostics: DiagnosticReport[];
  outbox: OutboxItem[];
}

export interface FertilizerDoseItem {
  type: 'UREA' | 'SP36' | 'KCL' | 'DOLOMIT' | 'ZNSO4';
  name: string;
  kgPerHaSeason: number;
  kgPerBlockSeason: number;
  kgPerApplication: number;
  totalSacksSeason: number;
  sacksPerApplication: number;
  sackWeightKg: number;
  estimatedUnitCostIdr: number;
}

export interface CornFertilizationPlan {
  landClass: LandClass;
  populationPerHa: number;
  hstDays: number;
  phaseCode: CornPhaseCode;
  phaseLabel: string;
  targetDryGrainTonHa: number;
  calibrationFactor: number;
  isHypotheticalBlanket: boolean;
  splitsPerSeason: 2 | 3;
  splitReason: string;
  scheduleLabels: string[];
  doses: FertilizerDoseItem[];
  targetNutrientsBlock: {
    N: number;
    P2O5: number;
    K2O: number;
  };
  antagonismAlerts: string[];
  labAdjustmentNotes: string[];
}

export interface IncompatibilityWarning {
  hasConflict: boolean;
  severity: 'none' | 'danger';
  riskLevel: 'NONE' | 'NO_PHYSICAL_MIX' | 'MEDIUM_WARN' | 'HIGH_BLOCK';
  requiredMinGapDays?: number;
  conflictingLogs: Array<{
    logId: string;
    date: string;
    fertilizerType: FertilizerType;
    daysApart: number;
    riskLevel: 'MEDIUM_WARN' | 'HIGH_BLOCK';
    minGapDays: number;
    reason: string;
  }>;
  summary: string;
  noPhysicalMixNotices: string[];
}

export interface DiagnosticInput {
  zone: CornZone | '';
  symptom: VisualSymptomId | '';
  spread_pattern: SpreadPattern | '';
  has_gps_photo: boolean;
  has_fertilizer_history_12m: boolean;
  differential_checks_verified: string[];
}

export interface ComplianceBreakdown {
  nPct: number;
  pPct: number;
  kPct: number;
  appliedN: number;
  targetN: number;
  appliedP: number;
  targetP: number;
  appliedK: number;
  targetK: number;
}

export interface BlockMetrics {
  blockId: string;
  activeSeasonNumber: number;
  seasonalDryGrainKg: number;
  yieldTonHa: number;
  targetYieldTonHa: number;
  totalIncomeIdr: number;
  totalExpenseIdr: number;
  netMarginIdr: number;
  hppPerKgDryIdr: number;
  compliancePct: number;
  complianceBreakdown: ComplianceBreakdown;
  avgMoisturePct: number;
  healthStatus: 'HIJAU' | 'KUNING' | 'MERAH';
  healthReasons: string[];
}
