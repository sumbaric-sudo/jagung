import type { HaraNutrientId, OptConditionId } from '../../data/dokterJagungKnowledge';
import type { CornZone, SpreadPattern, VisualSymptomId } from '../../types/agronomy';

const DOKTER_DRAFT_STORAGE_KEY = 'bpj_dokter_drafts_v1';

export type DokterSubTab = 'hara' | 'hama' | 'validasi';
export type HamaCategoryFilter = 'ALL' | 'Hama' | 'Penyakit' | 'Vertebrata';

export interface CardCheckDraft {
  checked: number[];
  gps?: string;
  gpsSource?: 'device' | 'block_center';
  notes?: string;
  hasPhoto?: boolean;
}

export interface ValidasiDraft {
  zone: CornZone;
  symptom: VisualSymptomId;
  spread: SpreadPattern;
  checkedDiffIds: string[];
  gps?: string;
  gpsSource?: 'device' | 'block_center';
  notes?: string;
  hasPhoto?: boolean;
}

export interface DokterBlockDraft {
  activeSubTab: DokterSubTab;
  haraExpanded: HaraNutrientId | null;
  haraCards: Partial<Record<HaraNutrientId, CardCheckDraft>>;
  hamaCategory: HamaCategoryFilter;
  hamaExpanded: OptConditionId | null;
  hamaCards: Partial<Record<OptConditionId, CardCheckDraft>>;
  validasi: ValidasiDraft;
}

export function createDefaultDokterDraft(): DokterBlockDraft {
  return {
    activeSubTab: 'hara',
    haraExpanded: 'N',
    haraCards: {},
    hamaCategory: 'ALL',
    hamaExpanded: 'faw_ulat_grayak',
    hamaCards: {},
    validasi: {
      zone: 'whorl_young_leaves',
      symptom: 'faw_whorl_damage',
      spread: 'clustered',
      checkedDiffIds: [],
      gps: undefined,
      gpsSource: undefined,
      notes: '',
      hasPhoto: false,
    },
  };
}

export function loadDokterDraftForBlock(blockId: string): DokterBlockDraft {
  const defaults = createDefaultDokterDraft();
  if (!blockId || typeof window === 'undefined' || !window.localStorage) {
    return defaults;
  }
  try {
    const raw = window.localStorage.getItem(DOKTER_DRAFT_STORAGE_KEY);
    if (!raw) return defaults;
    const all = JSON.parse(raw) as Record<string, Partial<DokterBlockDraft>>;
    const entry = all?.[blockId];
    if (!entry || typeof entry !== 'object') return defaults;

    return {
      activeSubTab:
        entry.activeSubTab === 'hara' ||
        entry.activeSubTab === 'hama' ||
        entry.activeSubTab === 'validasi'
          ? entry.activeSubTab
          : defaults.activeSubTab,
      haraExpanded: entry.haraExpanded !== undefined ? entry.haraExpanded : defaults.haraExpanded,
      haraCards:
        entry.haraCards && typeof entry.haraCards === 'object' ? entry.haraCards : {},
      hamaCategory:
        entry.hamaCategory === 'ALL' ||
        entry.hamaCategory === 'Hama' ||
        entry.hamaCategory === 'Penyakit' ||
        entry.hamaCategory === 'Vertebrata'
          ? entry.hamaCategory
          : defaults.hamaCategory,
      hamaExpanded: entry.hamaExpanded !== undefined ? entry.hamaExpanded : defaults.hamaExpanded,
      hamaCards:
        entry.hamaCards && typeof entry.hamaCards === 'object' ? entry.hamaCards : {},
      validasi:
        entry.validasi && typeof entry.validasi === 'object'
          ? {
              ...defaults.validasi,
              ...entry.validasi,
              checkedDiffIds: Array.isArray(entry.validasi.checkedDiffIds)
                ? entry.validasi.checkedDiffIds
                : [],
            }
          : defaults.validasi,
    };
  } catch {
    return defaults;
  }
}

export function saveDokterDraftForBlock(blockId: string, draft: DokterBlockDraft): void {
  if (!blockId || typeof window === 'undefined' || !window.localStorage) return;
  try {
    const raw = window.localStorage.getItem(DOKTER_DRAFT_STORAGE_KEY);
    const all = raw ? (JSON.parse(raw) as Record<string, DokterBlockDraft>) : {};
    all[blockId] = draft;
    window.localStorage.setItem(DOKTER_DRAFT_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage quota errors cleanly
  }
}
