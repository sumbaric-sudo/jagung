import React, { useState } from 'react';
import { X } from 'lucide-react';
import type {
  BlockProfile,
  PlantingSpacingId,
  SeedStatus,
  SeedVarietyType,
  SoilType,
  Topography,
  TreatmentCohort,
} from '../../types/agronomy';
import {
  getVarietyCatalogItem,
  PLANTING_SPACING_PRESETS,
} from '../../data/fertilizerKnowledge';
import { COHORT_LABELS } from '../../utils/farmMetrics';
import { parseNumericInput, sanitizeNumericInput } from '../../utils/numericInput';
import {
  calculateCustomSpacingPopulation,
  CUSTOM_OPTION_VALUE,
} from '../../utils/customOptions';
import { CornVarietySelector } from './CornVarietySelector';
import { CustomSpacingFields } from '../common/CustomSpacingFields';
import { CustomEnumNoteField } from '../common/CustomEnumNoteField';
import { GardenLocationPicker } from '../GardenLocationPicker';

interface AddBlockModalProps {
  onClose: () => void;
  onAddBlock: (block: Omit<BlockProfile, 'id' | 'created_at'>) => void;
}

export const AddBlockModal: React.FC<AddBlockModalProps> = ({ onClose, onAddBlock }) => {
  const defaultNewVariety = getVarietyCatalogItem(undefined, 'hibrida');
  const [newFarmerName, setNewFarmerName] = useState('');
  const [newVillageName, setNewVillageName] = useState('Desa Sukamaju');
  const [newGroupCode, setNewGroupCode] = useState('KT-JAGUNG-01');
  const [newCohort, setNewCohort] = useState<TreatmentCohort>('PERLAKUAN_BUDIDAYA_TERPADU');
  const [newBlockName, setNewBlockName] = useState('');
  const [newAreaHa, setNewAreaHa] = useState('1.5');
  const [newPlantingDate, setNewPlantingDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [newVarietyType, setNewVarietyType] = useState<SeedVarietyType>('hibrida');
  const [newVarietyCode, setNewVarietyCode] = useState<string>(defaultNewVariety.code);
  const [newVarietyName, setNewVarietyName] = useState<string>(defaultNewVariety.name);
  const [newSpacing, setNewSpacing] = useState<PlantingSpacingId>('75x20');
  const [newSoilType, setNewSoilType] = useState<SoilType>('mineral_fertile');
  const [newTopography, setNewTopography] = useState<Topography>('flat');
  const [newSeedStatus, setNewSeedStatus] = useState<SeedStatus>('certified');
  const [nbCustomSpacing, setNbCustomSpacing] = useState(false);
  const [nbCustomRowCm, setNbCustomRowCm] = useState('80');
  const [nbCustomColCm, setNbCustomColCm] = useState('20');
  const [nbCustomSeeds, setNbCustomSeeds] = useState('1');
  const [nbCustomSoil, setNbCustomSoil] = useState(false);
  const [nbCustomSoilNote, setNbCustomSoilNote] = useState('');
  const [nbCustomTopo, setNbCustomTopo] = useState(false);
  const [nbCustomTopoNote, setNbCustomTopoNote] = useState('');
  const [nbCustomSeed, setNbCustomSeed] = useState(false);
  const [nbCustomSeedNote, setNbCustomSeedNote] = useState('');
  const [nbCustomCohort, setNbCustomCohort] = useState(false);
  const [nbCustomCohortNote, setNbCustomCohortNote] = useState('');
  const [newLat, setNewLat] = useState<number | null>(null);
  const [newLng, setNewLng] = useState<number | null>(null);
  const [blockError, setBlockError] = useState('');

  const handleCreateBlock = (e: React.FormEvent) => {
    e.preventDefault();
    const areaNum = parseNumericInput(newAreaHa);
    if (!newFarmerName.trim() || !newVillageName.trim() || !newGroupCode.trim() || !newBlockName.trim()) {
      setBlockError('Lengkapi nama petani, desa, kode kelompok, dan nama petak.');
      return;
    }
    if (!Number.isFinite(areaNum) || areaNum <= 0 || areaNum > 10000) {
      setBlockError('Luas lahan wajib antara 0,1 sampai 10.000 ha.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(newPlantingDate)) {
      setBlockError('Tanggal tanam tidak valid.');
      return;
    }
    if (newVarietyCode === 'CUSTOM' && !newVarietyName.trim()) {
      setBlockError('Isi nama varietas / benih lokal aktual Anda.');
      return;
    }
    const customSpacingRes = nbCustomSpacing
      ? calculateCustomSpacingPopulation(
          areaNum,
          parseNumericInput(nbCustomRowCm),
          parseNumericInput(nbCustomColCm),
          Math.round(parseNumericInput(nbCustomSeeds)) || 1
        )
      : null;
    const plantsPerHa = PLANTING_SPACING_PRESETS[newSpacing]?.plantsPerHa ?? 66667;
    const totalPlants = customSpacingRes
      ? customSpacingRes.totalPlants
      : Math.max(100, Math.round(areaNum * plantsPerHa));
    const effectiveSpacing = customSpacingRes ? customSpacingRes.nearestEnum : newSpacing;

    onAddBlock({
      farmer_name: newFarmerName.trim(),
      village_name: newVillageName.trim(),
      farmer_group_code: newGroupCode.trim().toUpperCase(),
      treatment_cohort: newCohort,
      block_name: newBlockName.trim(),
      area_ha: areaNum,
      planting_date: newPlantingDate,
      planting_spacing: effectiveSpacing,
      variety_type: newVarietyType,
      variety_code: newVarietyCode,
      variety_name: newVarietyName.trim(),
      total_plants: totalPlants,
      soil_type: newSoilType,
      topography: newTopography,
      seed_status: newSeedStatus,
      center_lat: newLat,
      center_lng: newLng,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-block-title"
      className="fixed inset-0 z-50 bg-[#141815]/60 dark:bg-black/75 flex items-end md:items-center justify-center p-0 md:p-4"
    >
      <div className="bg-tp-surface w-full md:max-w-2xl rounded-t-3xl md:rounded-2xl border border-tp-border overflow-hidden max-h-[92dvh] flex flex-col">
        <div className="md:hidden w-10 h-1 bg-tp-border-strong rounded-md mx-auto mt-2.5 shrink-0" aria-hidden="true" />
        <div className="px-5 py-3.5 md:py-4 border-b border-tp-border flex items-center justify-between shrink-0">
          <h2 id="add-block-title" className="text-lg font-bold text-tp-ink">
            Daftarkan Petak Jagung Baru
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form tambah petak"
            className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl text-tp-muted hover:bg-tp-note"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleCreateBlock}
          noValidate
          className="p-4 sm:p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="nb-farmer" className="block text-xs font-bold text-tp-ink mb-1">
                Nama Petani
              </label>
              <input
                id="nb-farmer"
                type="text"
                placeholder="Mis. Slamet Widodo"
                value={newFarmerName}
                onChange={(e) => setNewFarmerName(e.target.value)}
                required
                className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm text-tp-ink"
              />
            </div>
            <div>
              <label htmlFor="nb-village" className="block text-xs font-bold text-tp-ink mb-1">
                Nama Desa / Kecamatan
              </label>
              <input
                id="nb-village"
                type="text"
                value={newVillageName}
                onChange={(e) => setNewVillageName(e.target.value)}
                required
                className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm text-tp-ink"
              />
            </div>
            <div>
              <label htmlFor="nb-group" className="block text-xs font-bold text-tp-ink mb-1">
                Kode Kelompok Tani
              </label>
              <input
                id="nb-group"
                type="text"
                value={newGroupCode}
                onChange={(e) => setNewGroupCode(e.target.value)}
                required
                className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm font-mono uppercase text-tp-ink"
              />
            </div>
            <div>
              <label htmlFor="nb-cohort" className="block text-xs font-bold text-tp-ink mb-1">
                Kelompok Perlakuan Riset
              </label>
              <select
                id="nb-cohort"
                value={nbCustomCohort ? CUSTOM_OPTION_VALUE : newCohort}
                onChange={(e) => {
                  if (e.target.value === CUSTOM_OPTION_VALUE) {
                    setNbCustomCohort(true);
                  } else {
                    setNbCustomCohort(false);
                    setNewCohort(e.target.value as TreatmentCohort);
                  }
                }}
                className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm font-semibold text-tp-ink"
              >
                <option value="PERLAKUAN_BUDIDAYA_TERPADU">{COHORT_LABELS.PERLAKUAN_BUDIDAYA_TERPADU}</option>
                <option value="DEMPLOT_PENDAMPINGAN">{COHORT_LABELS.DEMPLOT_PENDAMPINGAN}</option>
                <option value="BLOK_KONTROL_SWADAYA">{COHORT_LABELS.BLOK_KONTROL_SWADAYA}</option>
                <option value={CUSTOM_OPTION_VALUE}>Lainnya (Input program manual)...</option>
              </select>
              {nbCustomCohort && (
                <CustomEnumNoteField<TreatmentCohort>
                  idPrefix="nb-cohort"
                  label="Program Pendampingan Aktual"
                  placeholder="Contoh: Kemitraan Koperasi / Sekolah Lapang"
                  customText={nbCustomCohortNote}
                  onCustomTextChange={setNbCustomCohortNote}
                  baselineValue={newCohort}
                  onBaselineChange={setNewCohort}
                  baselineOptions={[
                    { value: 'PERLAKUAN_BUDIDAYA_TERPADU', label: COHORT_LABELS.PERLAKUAN_BUDIDAYA_TERPADU },
                    { value: 'DEMPLOT_PENDAMPINGAN', label: COHORT_LABELS.DEMPLOT_PENDAMPINGAN },
                    { value: 'BLOK_KONTROL_SWADAYA', label: COHORT_LABELS.BLOK_KONTROL_SWADAYA },
                  ]}
                />
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="nb-block" className="block text-xs font-bold text-tp-ink mb-1">
                Nama Petak Lahan
              </label>
              <input
                id="nb-block"
                type="text"
                placeholder="Petak B - Sawah Tadah Hujan"
                value={newBlockName}
                onChange={(e) => setNewBlockName(e.target.value)}
                required
                className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm text-tp-ink"
              />
            </div>
            <div>
              <label htmlFor="nb-area" className="block text-xs font-bold text-tp-ink mb-1">
                Luas (ha)
              </label>
              <input
                id="nb-area"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="Contoh: 0.75"
                value={newAreaHa}
                onChange={(e) =>
                  setNewAreaHa(sanitizeNumericInput(e.target.value, { allowDecimal: true }))
                }
                className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm text-tp-ink tabular-nums"
              />
            </div>
          </div>

          <CornVarietySelector
            idPrefix="nb"
            varietyType={newVarietyType}
            varietyCode={newVarietyCode}
            varietyName={newVarietyName}
            compact
            onChange={(next) => {
              setNewVarietyType(next.varietyType);
              setNewVarietyCode(next.varietyCode);
              setNewVarietyName(next.varietyName);
            }}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="nb-date" className="block text-xs font-bold text-tp-ink mb-1">
                Tanggal Tanam
              </label>
              <input
                id="nb-date"
                type="date"
                value={newPlantingDate}
                onChange={(e) => setNewPlantingDate(e.target.value)}
                required
                className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm text-tp-ink tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="nb-spacing" className="block text-xs font-bold text-tp-ink mb-1">
                Jarak Tanam
              </label>
              <select
                id="nb-spacing"
                value={nbCustomSpacing ? CUSTOM_OPTION_VALUE : newSpacing}
                onChange={(e) => {
                  if (e.target.value === CUSTOM_OPTION_VALUE) {
                    setNbCustomSpacing(true);
                  } else {
                    setNbCustomSpacing(false);
                    setNewSpacing(e.target.value as PlantingSpacingId);
                  }
                }}
                className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm text-tp-ink"
              >
                {Object.values(PLANTING_SPACING_PRESETS).map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.label}
                  </option>
                ))}
                <option value={CUSTOM_OPTION_VALUE}>Lainnya (Input jarak cm &amp; biji/lubang)...</option>
              </select>
              {nbCustomSpacing && (
                <CustomSpacingFields
                  idPrefix="nb"
                  areaHa={parseNumericInput(newAreaHa)}
                  rowCm={nbCustomRowCm}
                  colCm={nbCustomColCm}
                  seedsPerHole={nbCustomSeeds}
                  onRowCmChange={setNbCustomRowCm}
                  onColCmChange={setNbCustomColCm}
                  onSeedsPerHoleChange={setNbCustomSeeds}
                />
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="nb-soil" className="block text-xs font-bold text-tp-ink mb-1">
                Jenis Tanah
              </label>
              <select
                id="nb-soil"
                value={nbCustomSoil ? CUSTOM_OPTION_VALUE : newSoilType}
                onChange={(e) => {
                  if (e.target.value === CUSTOM_OPTION_VALUE) {
                    setNbCustomSoil(true);
                  } else {
                    setNbCustomSoil(false);
                    setNewSoilType(e.target.value as SoilType);
                  }
                }}
                className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm text-tp-ink"
              >
                <option value="mineral_fertile">Mineral Subur</option>
                <option value="pmk">Lahan Kering Masam (PMK)</option>
                <option value="sandy">Berpasir</option>
                <option value="tidal_swamp">Pasang Surut / Rawa</option>
                <option value={CUSTOM_OPTION_VALUE}>Lainnya (Input manual)...</option>
              </select>
              {nbCustomSoil && (
                <CustomEnumNoteField<SoilType>
                  idPrefix="nb-soil"
                  label="Jenis Tanah Aktual"
                  placeholder="Mis. Gambut tipis / aluvial"
                  customText={nbCustomSoilNote}
                  onCustomTextChange={setNbCustomSoilNote}
                  baselineValue={newSoilType}
                  onBaselineChange={setNewSoilType}
                  baselineOptions={[
                    { value: 'mineral_fertile', label: 'Mineral Subur' },
                    { value: 'pmk', label: 'Lahan Kering Masam (PMK)' },
                    { value: 'sandy', label: 'Berpasir' },
                    { value: 'tidal_swamp', label: 'Pasang Surut / Rawa' },
                  ]}
                />
              )}
            </div>
            <div>
              <label htmlFor="nb-topo" className="block text-xs font-bold text-tp-ink mb-1">
                Topografi
              </label>
              <select
                id="nb-topo"
                value={nbCustomTopo ? CUSTOM_OPTION_VALUE : newTopography}
                onChange={(e) => {
                  if (e.target.value === CUSTOM_OPTION_VALUE) {
                    setNbCustomTopo(true);
                  } else {
                    setNbCustomTopo(false);
                    setNewTopography(e.target.value as Topography);
                  }
                }}
                className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm text-tp-ink"
              >
                <option value="flat">Datar (&lt;8%)</option>
                <option value="undulating">Bergelombang (8–15%)</option>
                <option value="hilly">Berbukit (&gt;15%)</option>
                <option value={CUSTOM_OPTION_VALUE}>Lainnya (Input manual)...</option>
              </select>
              {nbCustomTopo && (
                <CustomEnumNoteField<Topography>
                  idPrefix="nb-topo"
                  label="Topografi Aktual"
                  placeholder="Mis. Terasering miring 25%"
                  customText={nbCustomTopoNote}
                  onCustomTextChange={setNbCustomTopoNote}
                  baselineValue={newTopography}
                  onBaselineChange={setNewTopography}
                  baselineOptions={[
                    { value: 'flat', label: 'Datar (<8%)' },
                    { value: 'undulating', label: 'Bergelombang (8–15%)' },
                    { value: 'hilly', label: 'Berbukit (>15%)' },
                  ]}
                />
              )}
            </div>
            <div>
              <label htmlFor="nb-seed" className="block text-xs font-bold text-tp-ink mb-1">
                Status Benih
              </label>
              <select
                id="nb-seed"
                value={nbCustomSeed ? CUSTOM_OPTION_VALUE : newSeedStatus}
                onChange={(e) => {
                  if (e.target.value === CUSTOM_OPTION_VALUE) {
                    setNbCustomSeed(true);
                  } else {
                    setNbCustomSeed(false);
                    setNewSeedStatus(e.target.value as SeedStatus);
                  }
                }}
                className="w-full min-h-[48px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm text-tp-ink"
              >
                <option value="certified">Benih Unggul Bersertifikat</option>
                <option value="non_certified">Turunan / Non-Sertifikat (75%)</option>
                <option value={CUSTOM_OPTION_VALUE}>Lainnya (Input manual)...</option>
              </select>
              {nbCustomSeed && (
                <CustomEnumNoteField<SeedStatus>
                  idPrefix="nb-seed"
                  label="Status Benih Aktual"
                  placeholder="Mis. Benih F2 sortir sendiri"
                  customText={nbCustomSeedNote}
                  onCustomTextChange={setNbCustomSeedNote}
                  baselineValue={newSeedStatus}
                  onBaselineChange={setNewSeedStatus}
                  baselineOptions={[
                    { value: 'certified', label: 'Setara Bersertifikat (100%)' },
                    { value: 'non_certified', label: 'Setara Non-Sertifikat (75%)' },
                  ]}
                />
              )}
            </div>
          </div>

          <GardenLocationPicker
            coords={newLat !== null && newLng !== null ? { lat: newLat, lng: newLng } : null}
            onChangeCoords={(picked) => {
              setNewLat(picked?.lat ?? null);
              setNewLng(picked?.lng ?? null);
            }}
            helperText="Pilih titik petak jagung melalui GPS, peta satelit gratis, atau masukkan koordinat lahan langsung."
          />

          {blockError && (
            <div role="alert" className="p-3 rounded-xl bg-tp-danger-soft border border-tp-danger-border text-tp-danger-text text-sm font-semibold">
              {blockError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] px-4 py-2 rounded-xl border border-tp-border-strong text-sm font-semibold text-tp-ink hover:bg-tp-note"
            >
              Batal
            </button>
            <button
              type="submit"
              className="min-h-[48px] px-5 py-2 rounded-xl bg-tp-primary hover:bg-tp-primary-hover text-white text-sm font-bold"
            >
              Simpan Petak &amp; Hitung Dosis
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
