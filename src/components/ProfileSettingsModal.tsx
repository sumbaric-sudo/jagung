import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  CheckCircle2,
  CloudRain,
  Compass,
  KeyRound,
  MapPin,
  RotateCcw,
  ShieldCheck,
  Sprout,
  Sun,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  getVarietyCatalogItem,
  PLANTING_SPACING_PRESETS,
} from '../data/fertilizerKnowledge';
import type {
  BlockProfileUpdates,
  StartNewSeasonInput,
  UserCoordinates,
  WeatherForecastExtras,
} from '../store/useFarmStore';
import type {
  BlockProfile,
  PlantingSpacingId,
  SeedStatus,
  SeedVarietyType,
  SoilType,
  Topography,
  TreatmentCohort,
  UserRole,
  WeatherState,
  WeatherWindowStatus,
} from '../types/agronomy';
import { formatIdr, getActiveSeasonNumber } from '../utils/farmMetrics';
import { GardenLocationPicker, type LocationPickSource } from './GardenLocationPicker';
import { PWAInstallButton } from './PWAInstallButton';
import { CornVarietySelector } from './pupuk/CornVarietySelector';
import { CustomSpacingFields } from './common/CustomSpacingFields';
import { CustomEnumNoteField } from './common/CustomEnumNoteField';
import { AccountSecurityCard } from './security/AccountSecurityCard';
import {
  calculateCustomSpacingPopulation,
  CUSTOM_OPTION_VALUE,
} from '../utils/customOptions';
import type { StoredAppLockConfig } from '../utils/appLock';
import { parseNumericInput, sanitizeNumericInput } from '../utils/numericInput';

export interface BlockRecordCountSummary {
  harvests: number;
  fertilizations: number;
  cashbook: number;
  diagnostics: number;
}

interface ProfileSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  blocks: BlockProfile[];
  archivedBlocks?: BlockProfile[];
  recordCountsByBlock?: Record<string, BlockRecordCountSummary>;
  activeBlockId: string;
  userDisplayName: string;
  userEmail: string;
  userUid?: string;
  role: UserRole;
  weather: WeatherState;
  userCoords: UserCoordinates | null;
  appLockConfig?: StoredAppLockConfig | null;
  onAppLockChanged?: (next: StoredAppLockConfig | null) => void;
  onLockAppNow?: () => void;
  onSaveBlockProfile: (blockId: string, updates: BlockProfileUpdates) => void;
  onStartNewSeason?: (blockId: string, params: StartNewSeasonInput) => void;
  onArchiveBlock?: (blockId: string) => void;
  onRestoreBlock?: (blockId: string) => void;
  onDeleteBlock?: (blockId: string) => void;
  onUpdateWeather: (
    status: WeatherWindowStatus,
    rainfall7d: number,
    dryDays: number,
    coords?: UserCoordinates | null,
    extras?: WeatherForecastExtras
  ) => void;
  onSyncLocationAndWeather?: (
    coords: UserCoordinates,
    blockId?: string
  ) => Promise<{
    ok: boolean;
    status?: WeatherWindowStatus;
    rainfall7d?: number;
    dryDays?: number;
    error?: string;
  }>;
  onResetLocationOnboarding: () => void;
}

type ModalTab = 'garden' | 'account_weather' | 'security';

export const ProfileSettingsModal: React.FC<ProfileSettingsModalProps> = ({
  isOpen,
  onClose,
  blocks,
  archivedBlocks = [],
  recordCountsByBlock = {},
  activeBlockId,
  userDisplayName,
  userEmail,
  userUid = '',
  role,
  weather,
  userCoords,
  appLockConfig = null,
  onAppLockChanged,
  onLockAppNow,
  onSaveBlockProfile,
  onStartNewSeason,
  onArchiveBlock,
  onRestoreBlock,
  onDeleteBlock,
  onUpdateWeather,
  onSyncLocationAndWeather,
  onResetLocationOnboarding,
}) => {
  const [tab, setTab] = useState<ModalTab>('garden');
  const [editBlockId, setEditBlockId] = useState<string>(activeBlockId || blocks[0]?.id || '');
  const [pendingDeleteBlockId, setPendingDeleteBlockId] = useState<string | null>(null);

  const [farmerName, setFarmerName] = useState('');
  const [blockName, setBlockName] = useState('');
  const [villageName, setVillageName] = useState('');
  const [groupCode, setGroupCode] = useState('');
  const [cohort, setCohort] = useState<TreatmentCohort>('PERLAKUAN_BUDIDAYA_TERPADU');
  const [areaHa, setAreaHa] = useState('');
  const [plantingDate, setPlantingDate] = useState('');
  const [varietyType, setVarietyType] = useState<SeedVarietyType>('hibrida');
  const [varietyCode, setVarietyCode] = useState<string>('BISI_18');
  const [varietyName, setVarietyName] = useState<string>('BISI-18 (Hibrida)');
  const [plantingSpacing, setPlantingSpacing] = useState<PlantingSpacingId>('75x20');
  const [totalPlants, setTotalPlants] = useState('');
  const [soilType, setSoilType] = useState<SoilType>('mineral_fertile');
  const [topography, setTopography] = useState<Topography>('flat');
  const [seedStatus, setSeedStatus] = useState<SeedStatus>('certified');
  const [coords, setCoords] = useState<UserCoordinates | null>(null);
  const [formError, setFormError] = useState('');

  // New Planting Season form state
  const [showNewSeasonPanel, setShowNewSeasonPanel] = useState(false);
  const [nextSeasonDate, setNextSeasonDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [nextSeasonVarietyType, setNextSeasonVarietyType] = useState<SeedVarietyType>('hibrida');
  const [nextSeasonVarietyCode, setNextSeasonVarietyCode] = useState<string>('BISI_18');
  const [nextSeasonVarietyName, setNextSeasonVarietyName] = useState<string>('BISI-18 (Hibrida)');
  const [nextSeasonNote, setNextSeasonNote] = useState('');

  const [isCustomSpacing, setIsCustomSpacing] = useState(false);
  const [customRowCm, setCustomRowCm] = useState('80');
  const [customColCm, setCustomColCm] = useState('20');
  const [customSeedsPerHole, setCustomSeedsPerHole] = useState('1');
  const [isCustomSoil, setIsCustomSoil] = useState(false);
  const [customSoilNote, setCustomSoilNote] = useState('');
  const [isCustomTopo, setIsCustomTopo] = useState(false);
  const [customTopoNote, setCustomTopoNote] = useState('');
  const [isCustomSeed, setIsCustomSeed] = useState(false);
  const [customSeedNote, setCustomSeedNote] = useState('');
  const [isCustomCohort, setIsCustomCohort] = useState(false);
  const [customCohortNote, setCustomCohortNote] = useState('');

  const [detectingLoc, setDetectingLoc] = useState(false);
  const [locNotice, setLocNotice] = useState('');
  const [locError, setLocError] = useState('');

  const selectedBlock = blocks.find((b) => b.id === editBlockId) ?? blocks[0];
  const prevOpenRef = useRef(false);
  const prevSyncedBlockIdRef = useRef<string | null>(null);
  const weatherSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (weatherSyncTimerRef.current) clearTimeout(weatherSyncTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const justOpened = isOpen && !prevOpenRef.current;
    prevOpenRef.current = isOpen;
    if (!isOpen) {
      prevSyncedBlockIdRef.current = null;
      return;
    }
    if (!justOpened) return;
    setTab('garden');
    setEditBlockId(activeBlockId || blocks[0]?.id || '');
    setShowNewSeasonPanel(false);
    setPendingDeleteBlockId(null);
    setNextSeasonNote('');
    setFormError('');
    setLocError('');
    setLocNotice('');
  }, [isOpen, activeBlockId, blocks]);

  useEffect(() => {
    if (!isOpen || !selectedBlock) return;
    if (prevSyncedBlockIdRef.current === selectedBlock.id) return;
    prevSyncedBlockIdRef.current = selectedBlock.id;
    const resolvedVariety = getVarietyCatalogItem(
      selectedBlock.variety_code,
      selectedBlock.variety_type
    );
    setFarmerName(selectedBlock.farmer_name);
    setBlockName(selectedBlock.block_name);
    setVillageName(selectedBlock.village_name);
    setGroupCode(selectedBlock.farmer_group_code);
    setCohort(selectedBlock.treatment_cohort);
    setAreaHa(String(selectedBlock.area_ha));
    setPlantingDate(selectedBlock.planting_date);
    const isExistingCustom = selectedBlock.variety_code === 'CUSTOM';
    setVarietyType(selectedBlock.variety_type);
    setVarietyCode(isExistingCustom ? 'CUSTOM' : resolvedVariety.code);
    setVarietyName(selectedBlock.variety_name || resolvedVariety.name);
    setPlantingSpacing(selectedBlock.planting_spacing);
    setTotalPlants(String(selectedBlock.total_plants));
    setSoilType(selectedBlock.soil_type);
    setTopography(selectedBlock.topography);
    setSeedStatus(selectedBlock.seed_status);
    setIsCustomSpacing(false);
    setIsCustomSoil(false);
    setIsCustomTopo(false);
    setIsCustomSeed(false);
    setIsCustomCohort(false);
    setCoords(
      selectedBlock.center_lat !== null && selectedBlock.center_lng !== null
        ? { lat: selectedBlock.center_lat, lng: selectedBlock.center_lng }
        : null
    );
    setNextSeasonDate(new Date().toISOString().slice(0, 10));
    setNextSeasonVarietyType(selectedBlock.variety_type);
    setNextSeasonVarietyCode(isExistingCustom ? 'CUSTOM' : resolvedVariety.code);
    setNextSeasonVarietyName(selectedBlock.variety_name || resolvedVariety.name);
    setNextSeasonNote('');
    setShowNewSeasonPanel(false);
    setFormError('');
  }, [isOpen, selectedBlock]);

  const runWeatherLocationSync = useCallback(
    async (picked: UserCoordinates) => {
      setLocError('');
      setLocNotice('');
      setDetectingLoc(true);
      try {
        if (onSyncLocationAndWeather) {
          const res = await onSyncLocationAndWeather(picked, selectedBlock?.id);
          if (res.ok) {
            setLocNotice(
              `Lokasi (${picked.lat.toFixed(4)}, ${picked.lng.toFixed(4)}) & Weather Gatekeeper tersinkron · Hujan 7 hari: ${res.rainfall7d ?? weather.rainfall_7d_mm} mm.`
            );
          } else {
            setLocError(
              res.error ||
                'Koordinat lahan disimpan, tetapi sinkronisasi satelit cuaca tertunda. Anda dapat memilih kondisi cuaca manual di bawah.'
            );
          }
        }
      } finally {
        setDetectingLoc(false);
      }
    },
    [onSyncLocationAndWeather, selectedBlock?.id, weather.rainfall_7d_mm]
  );

  const handleWeatherTabCoordsCommitted = useCallback(
    (picked: UserCoordinates, source: LocationPickSource) => {
      setCoords(picked);
      if (weatherSyncTimerRef.current) {
        clearTimeout(weatherSyncTimerRef.current);
        weatherSyncTimerRef.current = null;
      }
      if (source === 'manual') {
        weatherSyncTimerRef.current = setTimeout(() => {
          void runWeatherLocationSync(picked);
        }, 450);
      } else {
        void runWeatherLocationSync(picked);
      }
    },
    [runWeatherLocationSync]
  );

  if (!isOpen) return null;

  const handleSavePlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBlock) return;
    setFormError('');

    const cleanFarmer = farmerName.trim();
    const cleanBlock = blockName.trim();
    const cleanVillage = villageName.trim();
    const cleanGroup = groupCode.trim().toUpperCase();
    const areaNum = parseNumericInput(areaHa);
    const plantsNum = Math.round(parseNumericInput(totalPlants));

    if (!cleanFarmer || cleanFarmer.length > 120) {
      setFormError('Nama petani / pemilik lahan wajib diisi (maksimal 120 karakter).');
      return;
    }
    if (!cleanBlock || cleanBlock.length > 120) {
      setFormError('Nama petak / lahan wajib diisi (maksimal 120 karakter).');
      return;
    }
    if (!cleanVillage || cleanVillage.length > 120) {
      setFormError('Desa / kecamatan lahan wajib diisi (maksimal 120 karakter).');
      return;
    }
    if (!cleanGroup || cleanGroup.length > 64) {
      setFormError('Kelompok tani wajib diisi (maksimal 64 karakter).');
      return;
    }
    if (!Number.isFinite(areaNum) || areaNum <= 0 || areaNum > 10000) {
      setFormError('Luas lahan wajib berada di antara 0,1 sampai 10.000 hektar.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(plantingDate)) {
      setFormError('Tanggal tanam wajib diisi (YYYY-MM-DD).');
      return;
    }
    if (varietyCode === 'CUSTOM' && !varietyName.trim()) {
      setFormError('Isi nama varietas / benih lokal aktual Anda.');
      return;
    }
    if (!Number.isFinite(plantsNum) || plantsNum < 1 || plantsNum > 10000000) {
      setFormError('Populasi tanaman jagung wajib antara 1 sampai 10.000.000 tanaman.');
      return;
    }

    onSaveBlockProfile(selectedBlock.id, {
      farmer_name: cleanFarmer,
      village_name: cleanVillage,
      farmer_group_code: cleanGroup,
      treatment_cohort: cohort,
      block_name: cleanBlock,
      area_ha: areaNum,
      planting_date: plantingDate,
      planting_spacing: plantingSpacing,
      variety_type: varietyType,
      variety_code: varietyCode,
      variety_name: varietyName,
      total_plants: plantsNum,
      soil_type: soilType,
      topography,
      seed_status: seedStatus,
      center_lat: coords?.lat ?? null,
      center_lng: coords?.lng ?? null,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#141815]/60 dark:bg-black/75 backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
    >
      <div className="bg-white dark:bg-[#161D17] w-full md:max-w-2xl max-h-[92dvh] rounded-t-3xl md:rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] shadow-xl flex flex-col overflow-hidden">
        <div className="md:hidden w-10 h-1 bg-[#D6D2C5] dark:bg-[#344438] rounded-md mx-auto mt-2.5 shrink-0" aria-hidden="true" />
        <div className="px-5 py-3.5 md:py-4 border-b border-[#E5E2D9] dark:border-[#27332A] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 id="profile-modal-title" className="text-lg sm:text-xl font-extrabold text-[#141815] dark:text-[#F1F5F1]">
              Profil &amp; Data Lahan Jagung
            </h2>
            <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A4B2A6] mt-0.5">
              Perbarui tanggal tanam, varietas, jarak tanam, koordinat peta, atau kondisi cuaca setempat.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela profil"
            className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E5E2D9] dark:border-[#27332A] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E] flex items-center justify-center text-[#57534E] dark:text-[#A4B2A6] shrink-0 transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="px-5 pt-3 pb-2 border-b border-[#E5E2D9] dark:border-[#27332A] bg-[#F4F3EE] dark:bg-[#131914] flex items-center gap-2 shrink-0 overflow-x-auto">
          <button
            type="button"
            onClick={() => setTab('garden')}
            className={`min-h-[42px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors ${
              tab === 'garden'
                ? 'bg-[#1C5D24] dark:bg-[#237A30] border-[#1C5D24] dark:border-[#237A30] text-white'
                : 'bg-white dark:bg-[#1C251E] border-[#D6D2C5] dark:border-[#344438] text-[#141815] dark:text-[#F1F5F1] hover:bg-[#FAFAF7] dark:hover:bg-[#243027]'
            }`}
          >
            <Sprout className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Data Petak &amp; Lahan</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('account_weather')}
            className={`min-h-[42px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors ${
              tab === 'account_weather'
                ? 'bg-[#1C5D24] dark:bg-[#237A30] border-[#1C5D24] dark:border-[#237A30] text-white'
                : 'bg-white dark:bg-[#1C251E] border-[#D6D2C5] dark:border-[#344438] text-[#141815] dark:text-[#F1F5F1] hover:bg-[#FAFAF7] dark:hover:bg-[#243027]'
            }`}
          >
            <Compass className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Akun &amp; Lokasi Cuaca</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('security')}
            className={`min-h-[42px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors ${
              tab === 'security'
                ? 'bg-[#1C5D24] dark:bg-[#237A30] border-[#1C5D24] dark:border-[#237A30] text-white'
                : 'bg-white dark:bg-[#1C251E] border-[#D6D2C5] dark:border-[#344438] text-[#141815] dark:text-[#F1F5F1] hover:bg-[#FAFAF7] dark:hover:bg-[#243027]'
            }`}
          >
            <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Keamanan Akun</span>
          </button>
        </div>

        <div className="p-4 sm:p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto space-y-5">
          {tab === 'garden' ? (
            <div className="space-y-5">
              {!selectedBlock ? (
                <div className="p-5 rounded-xl border border-[#E5E2D9] dark:border-[#27332A] bg-[#F4F3EE] dark:bg-[#131914] text-center text-sm text-[#57534E] dark:text-[#A4B2A6]">
                  {archivedBlocks.length > 0
                    ? 'Tidak ada petak aktif saat ini. Pulihkan petak di bagian Arsip Petak di bawah.'
                    : 'Belum ada petak lahan yang dapat diedit.'}
                </div>
              ) : (
                <>
                  <form onSubmit={handleSavePlot} noValidate className="space-y-4">
                    {blocks.length > 1 && (
                      <div className="p-3.5 rounded-xl bg-[#EEF4EA] dark:bg-[#142618] border border-[#1C5D24]/25 dark:border-[#2C5B35] space-y-1.5">
                        <label
                          htmlFor="profile-block-select"
                          className="block text-xs font-extrabold uppercase tracking-wide text-[#1C5D24] dark:text-[#6EE07E]"
                        >
                          Pilih Petak Lahan yang Ingin Diubah
                        </label>
                        <select
                          id="profile-block-select"
                          value={selectedBlock.id}
                          onChange={(e) => setEditBlockId(e.target.value)}
                          className="w-full min-h-[46px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-bold text-[#141815] dark:text-[#F1F5F1]"
                        >
                          {blocks.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.farmer_name} — {b.block_name} ({b.village_name})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 [&>div]:min-w-0">
                      <div>
                        <label htmlFor="prof-farmer" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                          Nama Petani / Pemilik Lahan
                        </label>
                        <input
                          id="prof-farmer"
                          type="text"
                          required
                          value={farmerName}
                          onChange={(e) => setFarmerName(e.target.value)}
                          className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-semibold text-[#141815] dark:text-[#F1F5F1]"
                        />
                      </div>

                      <div>
                        <label htmlFor="prof-block" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                          Nama Petak / Lahan
                        </label>
                        <input
                          id="prof-block"
                          type="text"
                          required
                          value={blockName}
                          onChange={(e) => setBlockName(e.target.value)}
                          className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-semibold text-[#141815] dark:text-[#F1F5F1]"
                        />
                      </div>

                      <div>
                        <label htmlFor="prof-village" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                          Desa / Kecamatan Lahan
                        </label>
                        <input
                          id="prof-village"
                          type="text"
                          required
                          value={villageName}
                          onChange={(e) => setVillageName(e.target.value)}
                          className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-semibold text-[#141815] dark:text-[#F1F5F1]"
                        />
                      </div>

                      <div>
                        <label htmlFor="prof-group" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                          Kelompok Tani / Poktan
                        </label>
                        <input
                          id="prof-group"
                          type="text"
                          required
                          value={groupCode}
                          onChange={(e) => setGroupCode(e.target.value)}
                          className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-semibold text-[#141815] dark:text-[#F1F5F1]"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <CornVarietySelector
                          idPrefix="prof"
                          varietyType={varietyType}
                          varietyCode={varietyCode}
                          varietyName={varietyName}
                          compact
                          onChange={(next) => {
                            setVarietyType(next.varietyType);
                            setVarietyCode(next.varietyCode);
                            setVarietyName(next.varietyName);
                          }}
                        />
                      </div>

                      <div>
                        <label htmlFor="prof-planting-date" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                          Tanggal Tanam
                        </label>
                        <input
                          id="prof-planting-date"
                          type="date"
                          required
                          value={plantingDate}
                          onChange={(e) => setPlantingDate(e.target.value)}
                          className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-bold tabular-nums text-[#141815] dark:text-[#F1F5F1]"
                        />
                      </div>

                      <div>
                        <label htmlFor="prof-area" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                          Luas Lahan (Hektar)
                        </label>
                        <input
                          id="prof-area"
                          type="text"
                          inputMode="decimal"
                          autoComplete="off"
                          placeholder="Contoh: 0.75"
                          value={areaHa}
                          onChange={(e) =>
                            setAreaHa(sanitizeNumericInput(e.target.value, { allowDecimal: true }))
                          }
                          className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-bold tabular-nums text-[#141815] dark:text-[#F1F5F1]"
                        />
                      </div>

                      <div>
                        <label htmlFor="prof-spacing" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                          Jarak Tanam
                        </label>
                        <select
                          id="prof-spacing"
                          value={isCustomSpacing ? CUSTOM_OPTION_VALUE : plantingSpacing}
                          onChange={(e) => {
                            if (e.target.value === CUSTOM_OPTION_VALUE) {
                              setIsCustomSpacing(true);
                              const areaNum = parseNumericInput(areaHa);
                              const res = calculateCustomSpacingPopulation(
                                Number.isFinite(areaNum) && areaNum > 0 ? areaNum : 1,
                                parseNumericInput(customRowCm),
                                parseNumericInput(customColCm),
                                Math.round(parseNumericInput(customSeedsPerHole)) || 1
                              );
                              if (res) {
                                setPlantingSpacing(res.nearestEnum);
                                if (Number.isFinite(areaNum) && areaNum > 0) {
                                  setTotalPlants(String(res.totalPlants));
                                }
                              }
                            } else {
                              const next = e.target.value as PlantingSpacingId;
                              setIsCustomSpacing(false);
                              setPlantingSpacing(next);
                              const areaNum = parseNumericInput(areaHa);
                              if (Number.isFinite(areaNum) && areaNum > 0) {
                                setTotalPlants(
                                  String(Math.round(areaNum * PLANTING_SPACING_PRESETS[next].plantsPerHa))
                                );
                              }
                            }
                          }}
                          className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-semibold text-[#141815] dark:text-[#F1F5F1]"
                        >
                          {Object.values(PLANTING_SPACING_PRESETS).map((sp) => (
                            <option key={sp.id} value={sp.id}>
                              {sp.label}
                            </option>
                          ))}
                          <option value={CUSTOM_OPTION_VALUE}>
                            Lainnya (Input jarak cm &amp; biji/lubang)...
                          </option>
                        </select>
                        {isCustomSpacing && (
                          <CustomSpacingFields
                            idPrefix="prof"
                            areaHa={parseNumericInput(areaHa)}
                            rowCm={customRowCm}
                            colCm={customColCm}
                            seedsPerHole={customSeedsPerHole}
                            onRowCmChange={(v) => {
                              setCustomRowCm(v);
                              const res = calculateCustomSpacingPopulation(
                                parseNumericInput(areaHa),
                                parseNumericInput(v),
                                parseNumericInput(customColCm),
                                Math.round(parseNumericInput(customSeedsPerHole)) || 1
                              );
                              if (res) {
                                setPlantingSpacing(res.nearestEnum);
                                setTotalPlants(String(res.totalPlants));
                              }
                            }}
                            onColCmChange={(v) => {
                              setCustomColCm(v);
                              const res = calculateCustomSpacingPopulation(
                                parseNumericInput(areaHa),
                                parseNumericInput(customRowCm),
                                parseNumericInput(v),
                                Math.round(parseNumericInput(customSeedsPerHole)) || 1
                              );
                              if (res) {
                                setPlantingSpacing(res.nearestEnum);
                                setTotalPlants(String(res.totalPlants));
                              }
                            }}
                            onSeedsPerHoleChange={(v) => {
                              setCustomSeedsPerHole(v);
                              const res = calculateCustomSpacingPopulation(
                                parseNumericInput(areaHa),
                                parseNumericInput(customRowCm),
                                parseNumericInput(customColCm),
                                Math.round(parseNumericInput(v)) || 1
                              );
                              if (res) {
                                setPlantingSpacing(res.nearestEnum);
                                setTotalPlants(String(res.totalPlants));
                              }
                            }}
                          />
                        )}
                      </div>

                      <div>
                        <label htmlFor="prof-plants" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                          Populasi Tanaman
                        </label>
                        <input
                          id="prof-plants"
                          type="text"
                          inputMode="decimal"
                          autoComplete="off"
                          placeholder="Contoh: 66667"
                          value={totalPlants}
                          onChange={(e) =>
                            setTotalPlants(
                              sanitizeNumericInput(e.target.value, { allowDecimal: true })
                            )
                          }
                          className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-bold tabular-nums text-[#141815] dark:text-[#F1F5F1]"
                        />
                      </div>

                      <div>
                        <label htmlFor="prof-soil" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                          Jenis Tanah / Tipologi
                        </label>
                        <select
                          id="prof-soil"
                          value={isCustomSoil ? CUSTOM_OPTION_VALUE : soilType}
                          onChange={(e) => {
                            if (e.target.value === CUSTOM_OPTION_VALUE) {
                              setIsCustomSoil(true);
                            } else {
                              setIsCustomSoil(false);
                              setSoilType(e.target.value as SoilType);
                            }
                          }}
                          className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-semibold text-[#141815] dark:text-[#F1F5F1]"
                        >
                          <option value="mineral_fertile">Mineral Subur / Irigasi</option>
                          <option value="pmk">Lahan Kering Masam / PMK</option>
                          <option value="sandy">Tanah Berpasir</option>
                          <option value="tidal_swamp">Lahan Pasang Surut / Rawa Lebak</option>
                          <option value={CUSTOM_OPTION_VALUE}>Lainnya (Input jenis tanah manual)...</option>
                        </select>
                        {isCustomSoil && (
                          <CustomEnumNoteField<SoilType>
                            idPrefix="prof-soil"
                            label="Jenis Tanah Aktual"
                            placeholder="Contoh: Tanah gambut tipis / lempung berbatu"
                            customText={customSoilNote}
                            onCustomTextChange={setCustomSoilNote}
                            baselineValue={soilType}
                            onBaselineChange={setSoilType}
                            baselineOptions={[
                              { value: 'mineral_fertile', label: 'Mineral Subur / Irigasi' },
                              { value: 'pmk', label: 'Lahan Kering Masam / PMK' },
                              { value: 'sandy', label: 'Tanah Berpasir' },
                              { value: 'tidal_swamp', label: 'Pasang Surut / Rawa Lebak' },
                            ]}
                          />
                        )}
                      </div>

                      <div>
                        <label htmlFor="prof-topo" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                          Topografi Lahan
                        </label>
                        <select
                          id="prof-topo"
                          value={isCustomTopo ? CUSTOM_OPTION_VALUE : topography}
                          onChange={(e) => {
                            if (e.target.value === CUSTOM_OPTION_VALUE) {
                              setIsCustomTopo(true);
                            } else {
                              setIsCustomTopo(false);
                              setTopography(e.target.value as Topography);
                            }
                          }}
                          className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-semibold text-[#141815] dark:text-[#F1F5F1]"
                        >
                          <option value="flat">Datar (&lt;8%)</option>
                          <option value="undulating">Bergelombang (8–15%)</option>
                          <option value="hilly">Berbukit / Teras (&gt;15%)</option>
                          <option value={CUSTOM_OPTION_VALUE}>Lainnya (Input kondisi lereng)...</option>
                        </select>
                        {isCustomTopo && (
                          <CustomEnumNoteField<Topography>
                            idPrefix="prof-topo"
                            label="Kemiringan / Bentuk Lahan Aktual"
                            placeholder="Contoh: Lereng terasering 25%"
                            customText={customTopoNote}
                            onCustomTextChange={setCustomTopoNote}
                            baselineValue={topography}
                            onBaselineChange={setTopography}
                            baselineOptions={[
                              { value: 'flat', label: 'Datar (<8%)' },
                              { value: 'undulating', label: 'Bergelombang (8–15%)' },
                              { value: 'hilly', label: 'Berbukit / Teras (>15%)' },
                            ]}
                          />
                        )}
                      </div>

                      <div className="sm:col-span-2">
                        <label htmlFor="prof-seed" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                          Mutu Benih
                        </label>
                        <select
                          id="prof-seed"
                          value={isCustomSeed ? CUSTOM_OPTION_VALUE : seedStatus}
                          onChange={(e) => {
                            if (e.target.value === CUSTOM_OPTION_VALUE) {
                              setIsCustomSeed(true);
                            } else {
                              setIsCustomSeed(false);
                              setSeedStatus(e.target.value as SeedStatus);
                            }
                          }}
                          className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-semibold text-[#141815] dark:text-[#F1F5F1]"
                        >
                          <option value="certified">Benih Unggul Bersertifikat</option>
                          <option value="non_certified">Benih Turunan / Non-Sertifikat (75%)</option>
                          <option value={CUSTOM_OPTION_VALUE}>Lainnya (Input asal / mutu benih)...</option>
                        </select>
                        {isCustomSeed && (
                          <CustomEnumNoteField<SeedStatus>
                            idPrefix="prof-seed"
                            label="Asal / Mutu Benih Aktual"
                            placeholder="Contoh: Benih F2 sortir sendiri / bantuan dinas"
                            customText={customSeedNote}
                            onCustomTextChange={setCustomSeedNote}
                            baselineValue={seedStatus}
                            onBaselineChange={setSeedStatus}
                            baselineOptions={[
                              { value: 'certified', label: 'Setara Benih Unggul Bersertifikat (100%)' },
                              { value: 'non_certified', label: 'Setara Benih Turunan / Non-Sertifikat (75%)' },
                            ]}
                          />
                        )}
                      </div>

                      <div className="sm:col-span-2">
                        <label htmlFor="prof-cohort" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                          Program Pendampingan
                        </label>
                        <select
                          id="prof-cohort"
                          value={isCustomCohort ? CUSTOM_OPTION_VALUE : cohort}
                          onChange={(e) => {
                            if (e.target.value === CUSTOM_OPTION_VALUE) {
                              setIsCustomCohort(true);
                            } else {
                              setIsCustomCohort(false);
                              setCohort(e.target.value as TreatmentCohort);
                            }
                          }}
                          className="w-full min-h-[48px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-semibold text-[#141815] dark:text-[#F1F5F1]"
                        >
                          <option value="PERLAKUAN_BUDIDAYA_TERPADU">
                            Perlakuan Budidaya Terpadu (BWD + PUTK)
                          </option>
                          <option value="DEMPLOT_PENDAMPINGAN">Demplot Pendampingan Kelompok</option>
                          <option value="BLOK_KONTROL_SWADAYA">Petak Kontrol Swadaya / Mandiri</option>
                          <option value={CUSTOM_OPTION_VALUE}>Lainnya (Input nama program manual)...</option>
                        </select>
                        {isCustomCohort && (
                          <CustomEnumNoteField<TreatmentCohort>
                            idPrefix="prof-cohort"
                            label="Nama Program Pendampingan Aktual"
                            placeholder="Contoh: Kemitraan Koperasi / Sekolah Lapang"
                            customText={customCohortNote}
                            onCustomTextChange={setCustomCohortNote}
                            baselineValue={cohort}
                            onBaselineChange={setCohort}
                            baselineOptions={[
                              { value: 'PERLAKUAN_BUDIDAYA_TERPADU', label: 'Perlakuan Budidaya Terpadu' },
                              { value: 'DEMPLOT_PENDAMPINGAN', label: 'Demplot Pendampingan Kelompok' },
                              { value: 'BLOK_KONTROL_SWADAYA', label: 'Petak Kontrol Swadaya / Mandiri' },
                            ]}
                          />
                        )}
                      </div>
                    </div>

                    <GardenLocationPicker
                      key={selectedBlock.id}
                      coords={coords}
                      onChangeCoords={(picked) => {
                        setCoords(picked);
                        setLocNotice('');
                        setLocError('');
                      }}
                      syncingWeather={detectingLoc}
                      weatherSyncNotice={locNotice}
                      helperText="Perubahan titik koordinat akan tersimpan saat Anda menekan Simpan Perubahan Lahan. Gunakan tombol di bawah jika ingin langsung mengecek cuaca titik ini."
                    />

                    {coords && (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {onSyncLocationAndWeather ? (
                          <button
                            type="button"
                            disabled={detectingLoc}
                            onClick={() => void runWeatherLocationSync(coords)}
                            className="text-xs font-bold text-[#1C5D24] dark:text-[#6EE07E] hover:underline disabled:opacity-50"
                          >
                            {detectingLoc ? 'Mengecek cuaca...' : 'Cek & sinkronkan cuaca titik ini'}
                          </button>
                        ) : (
                          <span />
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setCoords(null);
                            setLocNotice('');
                            setLocError('');
                          }}
                          className="text-xs font-semibold text-[#57534E] dark:text-[#A4B2A6] hover:text-[#9B2226] dark:hover:text-[#FCA5A5] underline"
                        >
                          Kosongkan koordinat petak ini
                        </button>
                      </div>
                    )}

                    {locError && (
                      <div
                        role="status"
                        className="p-3 rounded-xl bg-[#FEF3C7] dark:bg-[#2B200B] border border-[#B45309]/40 dark:border-[#785315] text-xs font-semibold text-[#78350F] dark:text-[#FCD34D]"
                      >
                        {locError}
                      </div>
                    )}

                    {formError && (
                      <div
                        role="alert"
                        className="p-3 rounded-xl bg-[#FDECEC] dark:bg-[#2E1517] border border-[#9B2226] dark:border-[#7F292E] text-xs font-bold text-[#9B2226] dark:text-[#FCA5A5]"
                      >
                        {formError}
                      </div>
                    )}

                    <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2 border-t border-[#E5E2D9] dark:border-[#27332A]">
                      <button
                        type="button"
                        onClick={onClose}
                        className="min-h-[48px] px-5 py-2.5 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] hover:bg-[#F4F3EE] dark:hover:bg-[#243027] text-sm font-bold text-[#141815] dark:text-[#F1F5F1] transition-colors"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] dark:bg-[#237A30] dark:hover:bg-[#2C933B] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
                      >
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        <span>Simpan Perubahan Lahan</span>
                      </button>
                    </div>
                  </form>

                  {/* Musim Tanam & Arsip Siklus */}
                  <div className="p-4 rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] bg-[#FAFAF7] dark:bg-[#131914] space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#1C5D24] dark:text-[#6EE07E]">
                          <Archive className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Musim Tanam &amp; Arsip Siklus</span>
                        </div>
                        <p className="text-xs text-[#57534E] dark:text-[#A4B2A6] mt-0.5 tabular-nums">
                          Siklus berjalan:{' '}
                          <strong className="text-[#141815] dark:text-[#F1F5F1]">
                            Musim Tanam ke-{getActiveSeasonNumber(selectedBlock)}
                          </strong>{' '}
                          · Mulai tanam:{' '}
                          <strong className="text-[#141815] dark:text-[#F1F5F1]">{selectedBlock.planting_date}</strong>
                        </p>
                      </div>
                      {onStartNewSeason && (
                        <button
                          type="button"
                          onClick={() => setShowNewSeasonPanel((v) => !v)}
                          className="min-h-[42px] px-3.5 py-1.5 rounded-xl border border-[#1C5D24] dark:border-[#2C5B35] bg-white dark:bg-[#1C251E] hover:bg-[#EEF4EA] dark:hover:bg-[#243027] text-xs font-bold text-[#1C5D24] dark:text-[#6EE07E] shrink-0 transition-colors"
                        >
                          {showNewSeasonPanel ? 'Tutup Form Musim Baru' : 'Mulai Musim Tanam Baru'}
                        </button>
                      )}
                    </div>

                    {showNewSeasonPanel && onStartNewSeason && (
                      <div className="p-3.5 rounded-xl border border-[#1C5D24]/30 dark:border-[#2C5B35] bg-white dark:bg-[#161D17] space-y-3">
                        <div className="text-xs text-[#57534E] dark:text-[#A4B2A6] leading-relaxed">
                          Menutup dan mengarsipkan ringkasan hasil, kepatuhan, dan margin{' '}
                          <strong className="text-[#141815] dark:text-[#F1F5F1]">
                            Musim Tanam ke-{getActiveSeasonNumber(selectedBlock)}
                          </strong>{' '}
                          agar perhitungan musim baru (MT {getActiveSeasonNumber(selectedBlock) + 1}) bersih dan terpisah.
                          Riwayat lama tetap dapat dilihat pada filter musim.
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label htmlFor="next-season-date" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                              Tanggal Tanam Musim Baru
                            </label>
                            <input
                              id="next-season-date"
                              type="date"
                              value={nextSeasonDate}
                              onChange={(e) => setNextSeasonDate(e.target.value)}
                              className="w-full min-h-[44px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-bold tabular-nums text-[#141815] dark:text-[#F1F5F1]"
                            />
                          </div>
                          <div>
                            <label htmlFor="next-season-note" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                              Catatan Penutupan MT {getActiveSeasonNumber(selectedBlock)} (Opsional)
                            </label>
                            <input
                              id="next-season-note"
                              type="text"
                              value={nextSeasonNote}
                              onChange={(e) => setNextSeasonNote(e.target.value)}
                              placeholder="Mis. panen selesai, lahan olah sempurna"
                              className="w-full min-h-[44px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm text-[#141815] dark:text-[#F1F5F1]"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <CornVarietySelector
                              idPrefix="next-season"
                              varietyType={nextSeasonVarietyType}
                              varietyCode={nextSeasonVarietyCode}
                              compact
                              onChange={(next) => {
                                setNextSeasonVarietyType(next.varietyType);
                                setNextSeasonVarietyCode(next.varietyCode);
                                setNextSeasonVarietyName(next.varietyName);
                              }}
                            />
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setShowNewSeasonPanel(false)}
                            className="min-h-[42px] px-3.5 py-1.5 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-xs font-semibold text-[#57534E] dark:text-[#A4B2A6] hover:bg-[#F4F3EE] dark:hover:bg-[#243027]"
                          >
                            Batal
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (!/^\d{4}-\d{2}-\d{2}$/.test(nextSeasonDate)) {
                                setFormError('Tanggal tanam musim baru wajib diisi (YYYY-MM-DD).');
                                return;
                              }
                              onStartNewSeason(selectedBlock.id, {
                                newPlantingDate: nextSeasonDate,
                                varietyType: nextSeasonVarietyType,
                                varietyCode: nextSeasonVarietyCode,
                                varietyName: nextSeasonVarietyName,
                                archiveNotes: nextSeasonNote,
                              });
                              setShowNewSeasonPanel(false);
                              onClose();
                            }}
                            className="min-h-[42px] px-4 py-1.5 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] dark:bg-[#237A30] dark:hover:bg-[#2C933B] text-white text-xs font-bold transition-colors"
                          >
                            Arsipkan &amp; Mulai MT ke-{getActiveSeasonNumber(selectedBlock) + 1}
                          </button>
                        </div>
                      </div>
                    )}

                    {selectedBlock.season_archives && selectedBlock.season_archives.length > 0 && (
                      <div className="space-y-2 pt-1">
                        <div className="text-[11px] font-bold uppercase tracking-wide text-[#57534E] dark:text-[#A4B2A6]">
                          Arsip Musim Sebelumnya ({selectedBlock.season_archives.length})
                        </div>
                        <div className="space-y-1.5">
                          {selectedBlock.season_archives.map((arch) => (
                            <div
                              key={arch.season_number}
                              className="p-2.5 rounded-xl bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs tabular-nums"
                            >
                              <div>
                                <strong className="text-[#141815] dark:text-[#F1F5F1]">
                                  MT ke-{arch.season_number} · {arch.variety_name || arch.variety_type}
                                </strong>
                                <div className="text-[#57534E] dark:text-[#A4B2A6]">
                                  {arch.planting_date} s/d {arch.closed_at}
                                  {arch.notes ? ` · ${arch.notes}` : ''}
                                </div>
                              </div>
                              <div className="flex flex-wrap items-center gap-3 font-mono font-bold text-[#141815] dark:text-[#F1F5F1]">
                                <span>{arch.final_yield_ton_ha.toFixed(1)} t/ha</span>
                                <span className="text-[#2E7D32] dark:text-[#6EE07E]">{arch.final_compliance_pct}% patuh</span>
                                <span>{formatIdr(arch.final_net_margin_idr)}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Arsip & Penghapusan Petak Lahan */}
                  {(onArchiveBlock || onDeleteBlock) && (() => {
                    const counts = recordCountsByBlock[selectedBlock.id] ?? {
                      harvests: 0,
                      fertilizations: 0,
                      cashbook: 0,
                      diagnostics: 0,
                    };
                    const totalRecords =
                      counts.harvests + counts.fertilizations + counts.cashbook + counts.diagnostics;
                    const isConfirmingDelete = pendingDeleteBlockId === selectedBlock.id;

                    return (
                      <div className="p-4 rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] bg-white dark:bg-[#161D17] space-y-3">
                        <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#57534E] dark:text-[#A4B2A6]">
                          <Archive className="w-4 h-4 shrink-0 text-[#B45309] dark:text-[#FBBF24]" aria-hidden="true" />
                          <span>Arsip &amp; Penghapusan Petak</span>
                        </div>
                        <p className="text-xs text-[#57534E] dark:text-[#A4B2A6] leading-relaxed">
                          <strong className="text-[#141815] dark:text-[#F1F5F1]">Arsipkan</strong> untuk menyembunyikan petak dari daftar aktif tanpa menghapus catatan panen, pupuk, atau kas.{' '}
                          <strong className="text-[#141815] dark:text-[#F1F5F1]">Hapus Permanen</strong> akan menghapus petak beserta seluruh riwayat di dalamnya secara permanen.
                        </p>

                        <div className="flex flex-wrap items-center gap-2.5">
                          {onArchiveBlock && (
                            <button
                              type="button"
                              onClick={() => {
                                setPendingDeleteBlockId(null);
                                onArchiveBlock(selectedBlock.id);
                              }}
                              className="min-h-[44px] px-4 py-2 rounded-xl border border-[#B45309]/50 dark:border-[#785315] bg-[#FEF3C7] dark:bg-[#2B200B] hover:bg-[#FDE68A] dark:hover:bg-[#3A2B0E] text-[#78350F] dark:text-[#FCD34D] text-xs font-bold flex items-center gap-1.5 transition-colors"
                            >
                              <Archive className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span>Arsipkan Petak Ini</span>
                            </button>
                          )}

                          {onDeleteBlock && !isConfirmingDelete && (
                            <button
                              type="button"
                              onClick={() => setPendingDeleteBlockId(selectedBlock.id)}
                              className="min-h-[44px] px-4 py-2 rounded-xl border border-[#9B2226]/40 dark:border-[#7F292E] bg-[#FDECEC] dark:bg-[#2E1517] hover:bg-red-100 dark:hover:bg-[#3B1B1E] text-[#9B2226] dark:text-[#FCA5A5] text-xs font-bold flex items-center gap-1.5 transition-colors"
                            >
                              <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span>Hapus Permanen Petak</span>
                            </button>
                          )}
                        </div>

                        {onDeleteBlock && isConfirmingDelete && (
                          <div
                            role="alert"
                            className="p-3.5 rounded-xl bg-[#FDECEC] dark:bg-[#2E1517] border border-[#9B2226] dark:border-[#7F292E] space-y-3"
                          >
                            <div className="flex items-start gap-2 text-xs text-[#9B2226] dark:text-[#FCA5A5]">
                              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                              <div className="space-y-1">
                                <div className="font-extrabold">
                                  Konfirmasi Hapus Permanen: &ldquo;{selectedBlock.block_name}&rdquo;
                                </div>
                                <p className="leading-relaxed">
                                  Tindakan ini tidak dapat dibatalkan. Total{' '}
                                  <strong className="tabular-nums">{totalRecords} catatan</strong> terkait akan ikut terhapus:{' '}
                                  <span className="font-mono font-bold tabular-nums">
                                    {counts.harvests} panen, {counts.fertilizations} pemupukan, {counts.cashbook} kas, {counts.diagnostics} field log
                                  </span>
                                  .
                                </p>
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setPendingDeleteBlockId(null)}
                                className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-xs font-bold text-[#141815] dark:text-[#F1F5F1]"
                              >
                                Batal
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setPendingDeleteBlockId(null);
                                  onDeleteBlock(selectedBlock.id);
                                  if (blocks.length <= 1) {
                                    onClose();
                                  }
                                }}
                                className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#9B2226] hover:bg-red-900 dark:bg-[#B91C1C] dark:hover:bg-[#DC2626] text-white text-xs font-bold flex items-center gap-1.5"
                              >
                                <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>Ya, Hapus Permanen Petak Ini</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </>
              )}

              {/* Daftar Petak Diarsipkan */}
              {archivedBlocks.length > 0 && (
                <div className="p-4 rounded-2xl border border-[#B45309]/35 dark:border-[#785315] bg-[#FEF3C7]/45 dark:bg-[#2B200B]/70 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#78350F] dark:text-[#FCD34D]">
                      <Archive className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Petak Diarsipkan ({archivedBlocks.length})</span>
                    </div>
                  </div>
                  <div className="space-y-2.5">
                    {archivedBlocks.map((ab) => {
                      const counts = recordCountsByBlock[ab.id] ?? {
                        harvests: 0,
                        fertilizations: 0,
                        cashbook: 0,
                        diagnostics: 0,
                      };
                      const isConfirming = pendingDeleteBlockId === ab.id;
                      return (
                        <div
                          key={ab.id}
                          className="p-3 rounded-xl bg-white dark:bg-[#161D17] border border-[#E5E2D9] dark:border-[#27332A] space-y-2.5"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-extrabold text-[#141815] dark:text-[#F1F5F1] break-words">
                                {ab.block_name} ·{' '}
                                <span className="font-semibold text-[#57534E] dark:text-[#A4B2A6]">{ab.farmer_name}</span>
                              </div>
                              <div className="text-[11px] text-[#57534E] dark:text-[#A4B2A6] tabular-nums">
                                {ab.village_name} · {ab.area_ha} ha · MT {getActiveSeasonNumber(ab)}
                                {ab.archived_at ? ` · Diarsipkan ${ab.archived_at}` : ''}
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {onRestoreBlock && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPendingDeleteBlockId(null);
                                    onRestoreBlock(ab.id);
                                  }}
                                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] dark:bg-[#237A30] dark:hover:bg-[#2C933B] text-white text-xs font-bold flex items-center gap-1.5"
                                >
                                  <ArchiveRestore className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  <span>Pulihkan Petak</span>
                                </button>
                              )}
                              {onDeleteBlock && !isConfirming && (
                                <button
                                  type="button"
                                  onClick={() => setPendingDeleteBlockId(ab.id)}
                                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#9B2226]/40 dark:border-[#7F292E] bg-[#FDECEC] dark:bg-[#2E1517] text-[#9B2226] dark:text-[#FCA5A5] text-xs font-bold flex items-center gap-1"
                                >
                                  <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  <span>Hapus</span>
                                </button>
                              )}
                            </div>
                          </div>

                          {onDeleteBlock && isConfirming && (
                            <div
                              role="alert"
                              className="p-3 rounded-xl bg-[#FDECEC] dark:bg-[#2E1517] border border-[#9B2226] dark:border-[#7F292E] space-y-2 text-xs text-[#9B2226] dark:text-[#FCA5A5]"
                            >
                              <div className="font-bold">
                                Hapus permanen &ldquo;{ab.block_name}&rdquo; beserta {counts.harvests} panen, {counts.fertilizations} pupuk, {counts.cashbook} kas, {counts.diagnostics} log?
                              </div>
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setPendingDeleteBlockId(null)}
                                  className="min-h-[36px] px-3 py-1 rounded-lg border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] font-bold text-[#141815] dark:text-[#F1F5F1]"
                                >
                                  Batal
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPendingDeleteBlockId(null);
                                    onDeleteBlock(ab.id);
                                  }}
                                  className="min-h-[36px] px-3 py-1 rounded-lg bg-[#9B2226] dark:bg-[#B91C1C] text-white font-bold"
                                >
                                  Ya, Hapus Permanen
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              <PWAInstallButton variant="card" />
              <div className="p-4 rounded-xl border border-[#E5E2D9] dark:border-[#27332A] bg-[#F4F3EE] dark:bg-[#131914] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-[#1C5D24] dark:text-[#6EE07E]">
                    <User className="w-4 h-4" aria-hidden="true" />
                    <span>Akun Google Terdaftar</span>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-white dark:bg-[#1C251E] border border-[#D6D2C5] dark:border-[#344438] text-xs font-bold text-[#141815] dark:text-[#F1F5F1]">
                    {role === 'researcher_admin' && (
                      <ShieldCheck className="w-3.5 h-3.5 text-[#1C5D24] dark:text-[#6EE07E]" aria-hidden="true" />
                    )}
                    {role === 'researcher_admin' ? 'Peneliti / Owner' : 'Petani Binaan'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div>
                    <div className="text-xs text-[#57534E] dark:text-[#A4B2A6]">Nama Akun Google</div>
                    <div className="font-bold text-[#141815] dark:text-[#F1F5F1] break-words">
                      {userDisplayName || '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#57534E] dark:text-[#A4B2A6]">Email</div>
                    <div className="font-semibold text-[#141815] dark:text-[#F1F5F1] break-all">
                      {userEmail || '—'}
                    </div>
                  </div>
                </div>
                <p className="text-xs text-[#57534E] dark:text-[#A4B2A6]">
                  Nama petani pada laporan agronomi dapat diubah bebas pada tab{' '}
                  <button
                    type="button"
                    onClick={() => setTab('garden')}
                    className="font-bold text-[#1C5D24] dark:text-[#6EE07E] underline"
                  >
                    Data Petak &amp; Lahan
                  </button>
                  .
                </p>
              </div>

              <div className="p-4 rounded-xl border border-[#E5E2D9] dark:border-[#27332A] bg-white dark:bg-[#161D17] space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#1C5D24] dark:text-[#6EE07E]">
                      <MapPin className="w-4 h-4" aria-hidden="true" />
                      <span>Lokasi &amp; Cuaca Setempat Saat Ini</span>
                    </div>
                    <div className="text-sm font-bold text-[#141815] dark:text-[#F1F5F1] mt-1">
                      {weather.status === 'OPTIMAL'
                        ? 'Lembap / Optimal untuk Pemupukan Jagung'
                        : weather.status === 'HEAVY_RAIN'
                          ? 'Hujan Lebat (>120 mm) — Tunda Pemupukan'
                          : 'Kemarau / Kering — Tunda Pemupukan'}
                    </div>
                    <div className="text-xs text-[#57534E] dark:text-[#A4B2A6] mt-0.5 tabular-nums">
                      Curah hujan 7 hari:{' '}
                      <strong className="text-[#141815] dark:text-[#F1F5F1]">{weather.rainfall_7d_mm} mm</strong> · Hari kering:{' '}
                      <strong className="text-[#141815] dark:text-[#F1F5F1]">{weather.dry_days_consecutive} hari</strong>
                      {userCoords && (
                        <>
                          {' · '}GPS:{' '}
                          <span className="font-mono">
                            {userCoords.lat.toFixed(4)}, {userCoords.lng.toFixed(4)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <GardenLocationPicker
                  key={`weather-loc-${selectedBlock?.id ?? 'default'}`}
                  coords={coords ?? userCoords}
                  onChangeCoords={(picked) => setCoords(picked)}
                  onCoordsCommitted={handleWeatherTabCoordsCommitted}
                  title="Atur Titik Lokasi & Sinkronisasi Weather Gatekeeper"
                  helperText="Pilih lokasi lahan lewat GPS sekarang, cari desa atau ketuk langsung di peta satelit gratis, atau masukkan koordinat lahan agar Weather Gatekeeper langsung menyesuaikan."
                  defaultOpenOption="none"
                  syncingWeather={detectingLoc}
                  weatherSyncNotice={locNotice}
                />

                <div className="space-y-2">
                  <div className="text-xs font-bold text-[#57534E] dark:text-[#A4B2A6]">
                    Atau pilih kondisi cuaca setempat secara manual:
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateWeather('OPTIMAL', 48, 2);
                        setLocError('');
                        setLocNotice('Kondisi cuaca diubah ke Lembap / Optimal (48 mm).');
                      }}
                      className={`min-h-[46px] p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                        weather.status === 'OPTIMAL'
                          ? 'bg-[#1C5D24] dark:bg-[#237A30] border-[#1C5D24] dark:border-[#237A30] text-white'
                          : 'bg-[#EEF4EA] dark:bg-[#142618] border-[#1C5D24]/40 dark:border-[#2C5B35] text-[#1C5D24] dark:text-[#6EE07E]'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Lembap / Optimal</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateWeather('HEAVY_RAIN', 148, 0);
                        setLocError('');
                        setLocNotice('Kondisi cuaca diubah ke Hujan Lebat (>120 mm).');
                      }}
                      className={`min-h-[46px] p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                        weather.status === 'HEAVY_RAIN'
                          ? 'bg-[#9B2226] dark:bg-[#B91C1C] border-[#9B2226] dark:border-[#B91C1C] text-white'
                          : 'bg-[#FDECEC] dark:bg-[#2E1517] border-[#9B2226] dark:border-[#7F292E] text-[#9B2226] dark:text-[#FCA5A5]'
                      }`}
                    >
                      <CloudRain className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Hujan Lebat</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateWeather('DROUGHT', 4, 16);
                        setLocError('');
                        setLocNotice('Kondisi cuaca diubah ke Kemarau / Kering.');
                      }}
                      className={`min-h-[46px] p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                        weather.status === 'DROUGHT'
                          ? 'bg-[#B45309] dark:bg-[#D97706] border-[#B45309] dark:border-[#D97706] text-white'
                          : 'bg-[#FEF3C7] dark:bg-[#2B200B] border-[#B45309] dark:border-[#785315] text-[#78350F] dark:text-[#FCD34D]'
                      }`}
                    >
                      <Sun className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Kemarau / Kering</span>
                    </button>
                  </div>
                </div>

                {locNotice && (
                  <div className="p-3 rounded-xl bg-[#EEF4EA] dark:bg-[#142618] border border-[#1C5D24]/30 dark:border-[#2C5B35] text-xs font-semibold text-[#1C5D24] dark:text-[#6EE07E]">
                    {locNotice}
                  </div>
                )}

                {locError && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-[#FEF3C7] dark:bg-[#2B200B] border border-[#B45309] dark:border-[#785315] text-xs font-semibold text-[#78350F] dark:text-[#FCD34D]"
                  >
                    {locError}
                  </div>
                )}

                <div className="pt-3 border-t border-[#E5E2D9] dark:border-[#27332A] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <p className="text-xs text-[#57534E] dark:text-[#A4B2A6]">
                    Ingin mengulang layar pengaturan lokasi awal saat login?
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onResetLocationOnboarding();
                      onClose();
                    }}
                    className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] hover:bg-[#F4F3EE] dark:hover:bg-[#243027] text-xs font-bold text-[#141815] dark:text-[#F1F5F1] flex items-center justify-center gap-1.5 shrink-0 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ulangi Pengisian Lokasi Awal</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'security' && (
            <AccountSecurityCard
              uid={userUid || userEmail || 'local-user'}
              userDisplayName={userDisplayName}
              userEmail={userEmail}
              currentConfig={appLockConfig}
              onConfigUpdated={(next) => {
                onAppLockChanged?.(next);
              }}
              onLockNow={
                onLockAppNow
                  ? () => {
                      onClose();
                      onLockAppNow();
                    }
                  : undefined
              }
            />
          )}
        </div>
      </div>
    </div>
  );
};
