import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Calculator,
  Camera,
  Check,
  ChevronRight,
  Scale,
  Search,
  SlidersHorizontal,
  Sprout,
  X,
} from 'lucide-react';
import type { BlockProfile, HarvestForm, HarvestLog } from '../types/agronomy';
import type { AppTheme } from '../hooks/useTheme';
import {
  calculateHarvestPreview,
  formatIdr,
  HARVEST_FORM_LABELS,
} from '../utils/farmMetrics';
import { parseNumericInput, sanitizeNumericInput } from '../utils/numericInput';
import {
  clampCustomRendemenPct,
  CUSTOM_OPTION_VALUE,
  formatTaggedNote,
} from '../utils/customOptions';

export type QuickModalMode = 'menu' | 'harvest';

interface QuickActionModalProps {
  isOpen: boolean;
  initialMode: QuickModalMode;
  blocks: BlockProfile[];
  selectedBlockId: string;
  harvests: HarvestLog[];
  editingHarvest?: HarvestLog | null;
  theme?: AppTheme;
  onClose: () => void;
  onSaveHarvest: (harvest: Omit<HarvestLog, 'id'>) => void;
  onUpdateHarvest?: (
    harvestId: string,
    updates: Omit<HarvestLog, 'id' | 'block_id' | 'season_number'>
  ) => void;
  onGoToFertilization: () => void;
  onGoToDoctor: () => void;
}

interface QuickActionEntry {
  id: 'harvest' | 'fertilizer' | 'doctor';
  num: string;
  shortcut: string;
  title: string;
  shortTitle: string;
  description: string;
  editorialNote: string;
  ctaLabel: string;
  keywords: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  tone: 'primary' | 'sprout' | 'accent';
}

const QUICK_ACTION_ENTRIES: readonly QuickActionEntry[] = [
  {
    id: 'harvest',
    num: '01',
    shortcut: '1',
    title: 'Catat Panen Jagung',
    shortTitle: 'Catat Panen',
    description:
      'Konversi otomatis setara Pipilan Kering 14% KA, hitung HST, dan langsung masuk Buku Kas.',
    editorialNote:
      'Timbang jagung dalam bentuk pipilan atau tongkol lalu masukkan kadar air aktual. Sistem langsung menyamakan bobot ke standar kering 14% dan mencatat omzet kotor musim ini.',
    ctaLabel: 'Buka Formulir Panen',
    keywords: 'panen timbang pipilan tongkol kadar air ka kas jual omzet',
    icon: Scale,
    tone: 'primary',
  },
  {
    id: 'fertilizer',
    num: '02',
    shortcut: '2',
    title: 'Pemupukan Berimbang',
    shortTitle: 'Pemupukan',
    description:
      'Catat pemupukan dasar atau susulan dengan penjaga jeda Dolomit–Urea (21 hari) dan SP36 (14 hari).',
    editorialNote:
      'Atur jadwal Urea, NPK, SP36, KCl, atau kapur pertanian tanpa risiko benturan reaksi kimia. Pengingat jarak hari bekerja otomatis mengikuti tanggal aplikasi sebelumnya.',
    ctaLabel: 'Buka Menu Lahan & Pupuk',
    keywords: 'pupuk urea npk sp36 kcl dolomit dasar susulan bwd putk',
    icon: Sprout,
    tone: 'sprout',
  },
  {
    id: 'doctor',
    num: '03',
    shortcut: '3',
    title: 'Dokter Jagung',
    shortTitle: 'Dokter Jagung',
    description:
      'Skrining ulat grayak (FAW), penyakit bulai, dan gejala hara berbasis bukti lapangan.',
    editorialNote:
      'Kenali serangan hama, penyakit daun, atau kekurangan unsur hara lebih awal agar rotasi bahan aktif tetap efektif dan tidak menguras biaya semprot.',
    ctaLabel: 'Mulai Skrining OPT',
    keywords: 'dokter hama penyakit faw ulat bulai hara defisiensi daun opt semprot',
    icon: Camera,
    tone: 'accent',
  },
];

interface HarvestPreset {
  id: string;
  label: string;
  detail: string;
  form: HarvestForm;
  moisturePct: string;
}

const HARVEST_PRESETS: readonly HarvestPreset[] = [
  { id: 'pipilan-18', label: 'Pipilan 18%', detail: 'Setengah kering', form: 'pipilan', moisturePct: '18' },
  { id: 'pipilan-22', label: 'Pipilan 22%', detail: 'Panen basah', form: 'pipilan', moisturePct: '22' },
  { id: 'tongkol-26', label: 'Tongkol 26%', detail: 'Tongkol kupas', form: 'tongkol_kupas', moisturePct: '26' },
];

const SHORT_FORM_LABELS: Record<HarvestForm, string> = {
  pipilan: 'Pipilan',
  tongkol_kupas: 'Tongkol Kupas',
  tongkol_klobot: 'Klobot',
};

function computeDaysSincePlanting(plantingDate?: string, refDate?: string): number | null {
  if (!plantingDate || !/^\d{4}-\d{2}-\d{2}$/.test(plantingDate)) return null;
  const start = new Date(`${plantingDate}T00:00:00`).getTime();
  const endStr = refDate && /^\d{4}-\d{2}-\d{2}$/.test(refDate) ? refDate : new Date().toISOString().slice(0, 10);
  const end = new Date(`${endStr}T00:00:00`).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
  return Math.max(0, Math.round((end - start) / 86400000));
}

export const QuickActionModal: React.FC<QuickActionModalProps> = ({
  isOpen,
  initialMode,
  blocks,
  selectedBlockId,
  harvests,
  editingHarvest = null,
  theme = 'ladang',
  onClose,
  onSaveHarvest,
  onUpdateHarvest,
  onGoToFertilization,
  onGoToDoctor,
}) => {
  const [mode, setMode] = useState<QuickModalMode>(initialMode);
  const [blockId, setBlockId] = useState<string>(selectedBlockId);
  const [date, setDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [harvestForm, setHarvestForm] = useState<HarvestForm>('pipilan');
  const [isCustomHarvestForm, setIsCustomHarvestForm] = useState(false);
  const [customFormLabel, setCustomFormLabel] = useState('');
  const [customRendemenStr, setCustomRendemenStr] = useState('75');
  const [grossWeightKg, setGrossWeightKg] = useState<string>('3500');
  const [moisturePct, setMoisturePct] = useState<string>('22');
  const [pricePerKgIdr, setPricePerKgIdr] = useState<string>('4800');
  const [errorMsg, setErrorMsg] = useState<string>('');

  // Theme-specific interactive states
  const [commandQuery, setCommandQuery] = useState<string>('');
  const [drawerTab, setDrawerTab] = useState<'actions' | 'calc'>('actions');
  const [calcWeightKg, setCalcWeightKg] = useState<number>(3500);
  const [calcMoisturePct, setCalcMoisturePct] = useState<number>(22);
  const [calcForm, setCalcForm] = useState<HarvestForm>('pipilan');

  const isEditing = Boolean(editingHarvest);
  const isEditorial = theme === 'senja';
  const isDrawer = theme === 'malam';

  const prevOpenRef = useRef(false);
  const prevEditIdRef = useRef<string | null>(null);
  const commandInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const justOpened = isOpen && !prevOpenRef.current;
    const editTargetId = editingHarvest?.id ?? null;
    const editTargetChanged = isOpen && editTargetId !== prevEditIdRef.current;
    prevOpenRef.current = isOpen;
    prevEditIdRef.current = editTargetId;

    if (!isOpen || (!justOpened && !editTargetChanged)) return;
    setErrorMsg('');
    setCommandQuery('');
    setDrawerTab('actions');
    if (editingHarvest) {
      setMode('harvest');
      setBlockId(editingHarvest.block_id);
      setDate(editingHarvest.date);
      setHarvestForm(editingHarvest.harvest_form);
      setIsCustomHarvestForm(false);
      setCustomFormLabel('');
      setCustomRendemenStr('75');
      setGrossWeightKg(String(editingHarvest.gross_weight_kg));
      setMoisturePct(String(editingHarvest.moisture_pct));
      setPricePerKgIdr(String(editingHarvest.price_per_kg_idr));
    } else {
      setMode(initialMode);
      setBlockId(selectedBlockId || blocks[0]?.id || '');
      setDate(new Date().toISOString().slice(0, 10));
      setHarvestForm('pipilan');
      setIsCustomHarvestForm(false);
      setCustomFormLabel('');
      setCustomRendemenStr('75');
      setGrossWeightKg('3500');
      setMoisturePct('22');
      setPricePerKgIdr('4800');
      setCalcWeightKg(3500);
      setCalcMoisturePct(22);
      setCalcForm('pipilan');
    }
  }, [isOpen, initialMode, selectedBlockId, editingHarvest, blocks]);

  const activeBlock = useMemo(
    () => blocks.find((b) => b.id === blockId) ?? blocks[0],
    [blocks, blockId]
  );

  // Real season summary for the active block (zero mock stats)
  const blockStats = useMemo(() => {
    const rows = activeBlock ? harvests.filter((h) => h.block_id === activeBlock.id) : [];
    const totalDryKg = rows.reduce((sum, r) => sum + (Number.isFinite(r.dry_shelled_14_kg) ? r.dry_shelled_14_kg : 0), 0);
    const totalRevIdr = rows.reduce((sum, r) => sum + (Number.isFinite(r.gross_revenue_idr) ? r.gross_revenue_idr : 0), 0);
    const todayHst = computeDaysSincePlanting(activeBlock?.planting_date);
    return {
      count: rows.length,
      totalDryKg: Math.round(totalDryKg * 10) / 10,
      totalRevIdr: Math.round(totalRevIdr),
      todayHst,
    };
  }, [activeBlock, harvests]);

  const filteredActions = useMemo(() => {
    const q = commandQuery.trim().toLowerCase();
    if (!q) return QUICK_ACTION_ENTRIES;
    return QUICK_ACTION_ENTRIES.filter((entry) =>
      `${entry.title} ${entry.shortTitle} ${entry.description} ${entry.keywords} ${entry.num}`
        .toLowerCase()
        .includes(q)
    );
  }, [commandQuery]);

  const calcPreview = useMemo(
    () =>
      calculateHarvestPreview({
        grossWeightKg: calcWeightKg,
        moisturePct: calcMoisturePct,
        harvestForm: calcForm,
        pricePerKgIdr: parseNumericInput(pricePerKgIdr) || 4800,
        plantingDate: activeBlock?.planting_date,
        harvestDate: date,
      }),
    [calcWeightKg, calcMoisturePct, calcForm, pricePerKgIdr, activeBlock?.planting_date, date]
  );

  const triggerAction = (actionId: QuickActionEntry['id']) => {
    if (actionId === 'harvest') {
      setMode('harvest');
    } else if (actionId === 'fertilizer') {
      onClose();
      onGoToFertilization();
    } else {
      onClose();
      onGoToDoctor();
    }
  };

  const applyPresetToHarvest = (preset: HarvestPreset) => {
    setIsCustomHarvestForm(false);
    setHarvestForm(preset.form);
    setMoisturePct(preset.moisturePct);
    setMode('harvest');
  };

  const applyCalculatorToHarvest = () => {
    setIsCustomHarvestForm(false);
    setHarvestForm(calcForm);
    setGrossWeightKg(String(calcWeightKg));
    setMoisturePct(String(calcMoisturePct));
    setMode('harvest');
  };

  // Keyboard shortcuts: Escape closes; in Radar Malam drawer, keys 1-3 trigger actions quickly
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (
        isDrawer &&
        mode === 'menu' &&
        drawerTab === 'actions' &&
        document.activeElement !== commandInputRef.current &&
        document.activeElement?.tagName !== 'SELECT' &&
        document.activeElement?.tagName !== 'INPUT' &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        if (e.key === '1') {
          e.preventDefault();
          setMode('harvest');
        } else if (e.key === '2') {
          e.preventDefault();
          onClose();
          onGoToFertilization();
        } else if (e.key === '3') {
          e.preventDefault();
          onClose();
          onGoToDoctor();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isDrawer, mode, drawerTab, onClose, onGoToFertilization, onGoToDoctor]);

  const weightNum = parseNumericInput(grossWeightKg);
  const moistureNum = parseNumericInput(moisturePct);
  const priceNum = parseNumericInput(pricePerKgIdr);
  const customRendemenPct = clampCustomRendemenPct(parseNumericInput(customRendemenStr), 75);

  const preview = useMemo(() => {
    const base = calculateHarvestPreview({
      grossWeightKg: Number.isFinite(weightNum) ? weightNum : 0,
      moisturePct: Number.isFinite(moistureNum) ? moistureNum : 14,
      harvestForm: isCustomHarvestForm ? 'pipilan' : harvestForm,
      pricePerKgIdr: Number.isFinite(priceNum) ? priceNum : 0,
      plantingDate: activeBlock?.planting_date,
      harvestDate: date,
    });
    if (!isCustomHarvestForm) return base;
    const adjustedDryKg = Math.round(base.dryShelled14Kg * (customRendemenPct / 100) * 10) / 10;
    return {
      ...base,
      dryShelled14Kg: adjustedDryKg,
    };
  }, [
    weightNum,
    moistureNum,
    harvestForm,
    isCustomHarvestForm,
    customRendemenPct,
    priceNum,
    activeBlock?.planting_date,
    date,
  ]);

  if (!isOpen) return null;

  const handleSubmitHarvest = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedBlockId = blockId || activeBlock?.id || '';
    if (!resolvedBlockId) {
      setErrorMsg('Pilih petak lahan jagung terlebih dahulu.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setErrorMsg('Format tanggal panen tidak valid.');
      return;
    }
    if (!Number.isFinite(weightNum) || weightNum < 1 || weightNum > 10000000) {
      setErrorMsg('Bobot panen (kg) wajib antara 1 sampai 10.000.000 kg.');
      return;
    }
    if (!Number.isFinite(moistureNum) || moistureNum < 8 || moistureNum > 45) {
      setErrorMsg('Kadar air biji (%) wajib berada di antara 8% sampai 45%.');
      return;
    }
    const roundedPrice = Math.round(priceNum * 100) / 100;
    if (!Number.isFinite(priceNum) || roundedPrice < 1 || roundedPrice > 1000000) {
      setErrorMsg('Harga jual jagung (Rp/kg) wajib antara Rp 1 sampai Rp 1.000.000/kg.');
      return;
    }
    if (isCustomHarvestForm && !customFormLabel.trim()) {
      setErrorMsg('Isi nama bentuk hasil panen aktual Anda.');
      return;
    }

    const customNotes = isCustomHarvestForm
      ? formatTaggedNote(
          [
            { label: 'Bentuk', value: customFormLabel.trim() },
            { label: 'Rendemen', value: `${customRendemenPct}%` },
          ],
          editingHarvest?.notes || '',
          500
        )
      : editingHarvest?.notes;

    const payload = {
      date,
      gross_weight_kg: weightNum,
      moisture_pct: moistureNum,
      harvest_form: harvestForm,
      dry_shelled_14_kg: preview.dryShelled14Kg,
      price_per_kg_idr: roundedPrice,
      hst_at_harvest: preview.hstAtHarvest,
      gross_revenue_idr: preview.grossRevenueIdr,
      ...(customNotes ? { notes: customNotes } : {}),
    };

    if (editingHarvest && onUpdateHarvest) {
      onUpdateHarvest(editingHarvest.id, payload);
    } else {
      onSaveHarvest({
        block_id: resolvedBlockId,
        ...payload,
      });
    }
    onClose();
  };

  // Shared accessible harvest form fields (styled & laid out uniquely per theme container)
  const renderHarvestForm = (options?: { hidePreview?: boolean; showMoistureSlider?: boolean; stickyFooter?: boolean }) => (
    <form onSubmit={handleSubmitHarvest} noValidate className="space-y-4">
      <div>
        <label htmlFor="harvest-block" className="block text-sm font-semibold text-tp-ink mb-1">
          Pilih Petak Lahan Jagung
        </label>
        <select
          id="harvest-block"
          value={blockId}
          disabled={isEditing}
          onChange={(e) => setBlockId(e.target.value)}
          className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-tp-border-strong bg-tp-surface disabled:bg-tp-note disabled:text-tp-muted text-sm font-medium text-tp-ink"
        >
          {blocks.map((b) => (
            <option key={b.id} value={b.id}>
              {b.farmer_name} — {b.block_name}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 [&>div]:min-w-0">
        <div>
          <label htmlFor="harvest-date" className="block text-sm font-semibold text-tp-ink mb-1">
            Tanggal Panen
          </label>
          <input
            id="harvest-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
            className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-tp-border-strong bg-tp-surface text-sm font-medium text-tp-ink tabular-nums"
          />
        </div>
        <div>
          <label htmlFor="harvest-form" className="block text-sm font-semibold text-tp-ink mb-1">
            Bentuk Hasil Panen
          </label>
          <select
            id="harvest-form"
            value={isCustomHarvestForm ? CUSTOM_OPTION_VALUE : harvestForm}
            onChange={(e) => {
              if (e.target.value === CUSTOM_OPTION_VALUE) {
                setIsCustomHarvestForm(true);
              } else {
                setIsCustomHarvestForm(false);
                setHarvestForm(e.target.value as HarvestForm);
              }
            }}
            className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-tp-border-strong bg-tp-surface text-xs sm:text-sm font-semibold text-tp-ink"
          >
            {(Object.keys(HARVEST_FORM_LABELS) as HarvestForm[]).map((key) => (
              <option key={key} value={key}>
                {HARVEST_FORM_LABELS[key]}
              </option>
            ))}
            <option value={CUSTOM_OPTION_VALUE}>
              Lainnya (Input bentuk &amp; rendemen manual)...
            </option>
          </select>
          {isCustomHarvestForm && (
            <div className="mt-2 rounded-xl border border-tp-primary-border bg-tp-note p-2.5 space-y-2">
              <input
                id="harvest-form-custom"
                type="text"
                maxLength={80}
                placeholder="Contoh: Jagung rebus muda / tongkol setengah kupas"
                value={customFormLabel}
                onChange={(e) => setCustomFormLabel(e.target.value)}
                className="w-full min-h-[40px] px-2.5 rounded-lg border border-tp-border-strong bg-tp-surface text-xs font-semibold text-tp-ink"
              />
              <label className="block text-[11px] font-semibold text-tp-muted">
                Rendemen Biji Kering (%) — rentang 10–100%
                <input
                  type="text"
                  inputMode="decimal"
                  value={customRendemenStr}
                  onChange={(e) =>
                    setCustomRendemenStr(sanitizeNumericInput(e.target.value, { allowDecimal: true }))
                  }
                  className="mt-1 w-full min-h-[40px] px-2.5 rounded-lg border border-tp-border-strong bg-tp-surface text-xs font-bold tabular-nums text-tp-ink"
                />
              </label>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 [&>div]:min-w-0">
        <div>
          <label htmlFor="harvest-weight" className="block text-sm font-semibold text-tp-ink mb-1">
            Bobot Jual / Basah (kg)
          </label>
          <input
            id="harvest-weight"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={grossWeightKg}
            onChange={(e) => setGrossWeightKg(sanitizeNumericInput(e.target.value))}
            placeholder="Contoh: 3500"
            className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-tp-border-strong bg-tp-surface text-sm font-semibold text-tp-ink tabular-nums"
          />
        </div>
        <div>
          <label htmlFor="harvest-moisture" className="block text-sm font-semibold text-tp-ink mb-1">
            Kadar Air (%)
          </label>
          <input
            id="harvest-moisture"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={moisturePct}
            onChange={(e) => setMoisturePct(sanitizeNumericInput(e.target.value))}
            placeholder="Contoh: 22"
            className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-tp-border-strong bg-tp-surface text-sm font-semibold text-tp-ink tabular-nums"
          />
        </div>
        <div>
          <label htmlFor="harvest-price" className="block text-sm font-semibold text-tp-ink mb-1">
            Harga Jual (Rp/kg)
          </label>
          <input
            id="harvest-price"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={pricePerKgIdr}
            onChange={(e) =>
              setPricePerKgIdr(sanitizeNumericInput(e.target.value, { allowDecimal: true }))
            }
            placeholder="Contoh: 4800,5"
            className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-tp-border-strong bg-tp-surface text-sm font-semibold text-tp-ink tabular-nums"
          />
        </div>
      </div>

      {options?.showMoistureSlider && (
        <div className="pt-1 pb-2 border-b border-dashed border-tp-border-strong">
          <div className="flex items-center justify-between text-xs font-semibold text-tp-muted mb-1.5">
            <label htmlFor="harvest-moisture-slider">Geser Cepat Kadar Air</label>
            <span className="font-mono font-bold text-tp-ink tabular-nums">
              {Number.isFinite(moistureNum) ? `${Math.min(45, Math.max(8, moistureNum))}%` : '—'}
            </span>
          </div>
          <input
            id="harvest-moisture-slider"
            type="range"
            min={10}
            max={38}
            step={0.5}
            value={Number.isFinite(moistureNum) ? Math.min(38, Math.max(10, moistureNum)) : 22}
            onChange={(e) => setMoisturePct(e.target.value)}
            className="w-full h-2 accent-[var(--tp-primary)] cursor-pointer"
          />
          <div className="flex justify-between text-[11px] text-tp-muted tabular-nums mt-1">
            <span>10%</span>
            <span>Standar 14%</span>
            <span>26%</span>
            <span>38%</span>
          </div>
        </div>
      )}

      {!options?.hidePreview && (
        isDrawer ? (
          <div className="grid grid-cols-3 divide-x divide-tp-border border-y border-tp-border py-3">
            <div className="pr-2.5 min-w-0">
              <div className="text-[11px] font-medium text-tp-muted truncate">Pipilan 14%</div>
              <div className="font-mono text-sm font-bold text-tp-primary-text tabular-nums mt-0.5 truncate">
                {preview.dryShelled14Kg.toLocaleString('id-ID')} kg
              </div>
            </div>
            <div className="px-2.5 min-w-0">
              <div className="text-[11px] font-medium text-tp-muted truncate">Umur HST</div>
              <div className="font-mono text-sm font-bold text-tp-ink tabular-nums mt-0.5 truncate">
                {preview.hstAtHarvest !== null ? `${preview.hstAtHarvest} hari` : '—'}
              </div>
            </div>
            <div className="pl-2.5 min-w-0">
              <div className="text-[11px] font-medium text-tp-muted truncate">Omzet Kotor</div>
              <div className="font-mono text-sm font-bold text-tp-primary-text tabular-nums mt-0.5 truncate">
                {formatIdr(preview.grossRevenueIdr)}
              </div>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-tp-accent-soft/70 border border-tp-accent-border space-y-2">
            <div className="text-xs font-bold text-tp-accent-text">
              Konversi Otomatis Standar SNI 14% KA
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1 [&>div]:min-w-0">
              <div>
                <div className="text-xs text-tp-muted">Setara Pipilan 14%</div>
                <div className="font-mono text-sm sm:text-base font-bold text-tp-primary-text tabular-nums break-words">
                  {preview.dryShelled14Kg.toLocaleString('id-ID')} kg
                </div>
              </div>
              <div>
                <div className="text-xs text-tp-muted">Umur Panen</div>
                <div className="font-mono text-sm sm:text-base font-bold text-tp-ink tabular-nums">
                  {preview.hstAtHarvest !== null ? `${preview.hstAtHarvest} HST` : '—'}
                </div>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <div className="text-xs text-tp-muted">Pendapatan Kotor</div>
                <div className="font-mono text-sm sm:text-base font-bold text-tp-primary-text tabular-nums break-words">
                  {formatIdr(preview.grossRevenueIdr)}
                </div>
              </div>
            </div>
          </div>
        )
      )}

      {errorMsg && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-tp-danger-soft border border-tp-danger-border text-sm font-medium text-tp-danger-text"
        >
          {errorMsg}
        </div>
      )}

      <div
        className={`flex items-center gap-2.5 pt-2 ${
          options?.stickyFooter
            ? 'sticky bottom-0 bg-tp-surface/95 backdrop-blur-md border-t border-tp-border -mx-5 px-5 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] mt-4'
            : ''
        }`}
      >
        <button
          type="button"
          onClick={isEditing || initialMode === 'harvest' ? onClose : () => setMode('menu')}
          className={`min-h-[48px] px-5 py-2.5 border border-tp-border-strong bg-tp-surface text-sm font-semibold text-tp-muted hover:text-tp-ink hover:bg-tp-note-hover transition-colors whitespace-nowrap ${
            isDrawer ? 'rounded-2xl genz-pressable' : 'rounded-xl'
          }`}
        >
          {isEditing || initialMode === 'harvest' ? 'Batal' : 'Kembali'}
        </button>
        <button
          type="submit"
          className={`flex-1 min-h-[48px] px-5 py-2.5 bg-tp-primary hover:bg-tp-primary-hover text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
            isDrawer ? 'rounded-2xl genz-pressable' : 'rounded-xl'
          }`}
        >
          <Check className="w-4 h-4 shrink-0" aria-hidden={true} />
          <span>{isEditing ? 'Simpan Perubahan' : 'Simpan Panen & Kas'}</span>
        </button>
      </div>
    </form>
  );

  // =========================================================================
  // 2. PANEN SENJA — SLEEK TOP EDITORIAL CURTAIN (Simple, warm, edge-anchored)
  // =========================================================================
  if (isEditorial) {
    const storyTileStyles: Record<QuickActionEntry['id'], { box: string; num: string; sub: string; arrow: string }> = {
      harvest: {
        box: 'bg-tp-primary text-white hover:bg-tp-primary-hover',
        num: 'text-white/90',
        sub: 'text-white/85',
        arrow: 'border-white/30 bg-white/10 text-white',
      },
      fertilizer: {
        box: 'bg-tp-note text-tp-ink hover:bg-tp-note-hover border border-tp-border',
        num: 'text-tp-primary-text',
        sub: 'text-tp-muted',
        arrow: 'border-tp-border-strong bg-tp-surface text-tp-ink',
      },
      doctor: {
        box: 'bg-tp-accent-soft text-tp-accent-text hover:opacity-95 border border-tp-accent-border',
        num: 'text-tp-accent-icon',
        sub: 'text-tp-accent-text/85',
        arrow: 'border-tp-accent-border bg-tp-surface text-tp-accent-text',
      },
    };

    const shortSubtitles: Record<QuickActionEntry['id'], string> = {
      harvest: 'Pipilan 14% KA & buku kas',
      fertilizer: 'Jeda Dolomit & dosis susulan',
      doctor: 'Skrining FAW, bulai & hara',
    };

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-modal-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="fixed inset-0 z-50 bg-[#1B120C]/55 dark:bg-black/70 backdrop-blur-[2px] flex flex-col justify-start qa-fade-in"
      >
        <div className="w-full bg-tp-surface border-b border-tp-border-strong shadow-2xl rounded-b-[2rem] max-h-[92dvh] flex flex-col overflow-hidden pt-[env(safe-area-inset-top)] qa-curtain-drop">
          {/* Minimal single-line curtain header */}
          <div className="max-w-6xl w-full mx-auto px-5 sm:px-8 pt-5 pb-4 flex items-center justify-between gap-3 shrink-0">
            <div className="min-w-0 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <h2
                id="quick-modal-title"
                className="font-display text-xl sm:text-2xl font-semibold text-tp-ink leading-tight truncate"
              >
                {mode === 'menu'
                  ? 'Aksi Cepat'
                  : isEditing
                    ? 'Edit Panen'
                    : 'Catat Panen'}
              </h2>
              {activeBlock && (
                <span className="text-xs sm:text-sm text-tp-muted truncate">
                  · {activeBlock.block_name}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup aksi cepat"
              className="min-h-[42px] px-3.5 rounded-full border border-tp-border bg-tp-canvas hover:bg-tp-note text-xs font-semibold text-tp-ink inline-flex items-center gap-1.5 shrink-0 transition-colors"
            >
              <span>Tutup</span>
              <X className="w-4 h-4" aria-hidden={true} />
            </button>
          </div>

          <div className="overflow-y-auto overscroll-contain">
            {mode === 'menu' ? (
              <div className="max-w-6xl w-full mx-auto px-5 sm:px-8 pb-6 sm:pb-7 space-y-5">
                {/* Sweeping horizontal trio of simple sculptural story tiles */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
                  {QUICK_ACTION_ENTRIES.map((entry) => {
                    const st = storyTileStyles[entry.id];
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => triggerAction(entry.id)}
                        className={`min-h-[120px] sm:min-h-[168px] p-5 sm:p-6 rounded-3xl text-left flex flex-col justify-between gap-4 transition-all group active:scale-[0.99] ${st.box}`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <span
                            className={`font-display text-4xl sm:text-5xl font-semibold leading-none tabular-nums ${st.num}`}
                          >
                            {entry.num}
                          </span>
                          <span
                            className={`w-10 h-10 rounded-full border flex items-center justify-center shrink-0 transition-transform group-hover:translate-x-1 ${st.arrow}`}
                            aria-hidden={true}
                          >
                            <ArrowRight className="w-4 h-4" />
                          </span>
                        </div>
                        <div>
                          <div className="font-display text-xl sm:text-2xl font-semibold leading-tight">
                            {entry.shortTitle}
                          </div>
                          <p className={`text-xs sm:text-sm mt-1 leading-snug ${st.sub}`}>
                            {shortSubtitles[entry.id]}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Whisper-quiet single-line season summary (real data, zero boxes) */}
                <div className="pt-3 border-t border-tp-border flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-tp-muted">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                    {blockStats.todayHst !== null && (
                      <>
                        <span>Umur {blockStats.todayHst} HST</span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <span>{blockStats.count} panen tercatat</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-tp-ink">
                      {blockStats.totalDryKg.toLocaleString('id-ID')} kg pipilan 14%
                    </span>
                  </div>
                  <span className="hidden sm:inline">Tekan Esc untuk menutup</span>
                </div>
              </div>
            ) : (
              /* Compact 2-Column Editorial Harvest Form inside the top curtain */
              <div className="max-w-5xl w-full mx-auto px-5 sm:px-8 pb-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-4 rounded-3xl bg-tp-note p-5 space-y-4">
                  <div className="text-xs font-medium text-tp-muted">
                    Ringkasan konversi 14% KA
                  </div>
                  <div>
                    <div className="font-display text-4xl font-semibold text-tp-ink tabular-nums leading-none">
                      {preview.dryShelled14Kg.toLocaleString('id-ID')}
                      <span className="text-base font-sans font-medium text-tp-muted ml-1">kg</span>
                    </div>
                    <div className="text-xs text-tp-muted mt-1">Setara pipilan kering</div>
                  </div>
                  <div className="pt-3 border-t border-tp-border">
                    <div className="font-display text-2xl font-semibold text-tp-primary-text tabular-nums break-words">
                      {formatIdr(preview.grossRevenueIdr)}
                    </div>
                    <div className="text-xs text-tp-muted mt-0.5 tabular-nums">
                      Estimasi omzet
                      {preview.hstAtHarvest !== null ? ` · ${preview.hstAtHarvest} HST` : ''}
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-8">
                  {renderHarvestForm({ hidePreview: true })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 3. RADAR MALAM — RIGHT-EDGE SLIDE-OVER COCKPIT DRAWER + KA CALCULATOR
  // =========================================================================
  if (isDrawer) {
    const calcLossKg = Math.max(0, Math.round((calcWeightKg - calcPreview.dryShelled14Kg) * 10) / 10);
    const calcYieldPct =
      calcWeightKg > 0
        ? Math.min(100, Math.max(0, Math.round((calcPreview.dryShelled14Kg / calcWeightKg) * 1000) / 10))
        : 0;
    const calcLossPct = Math.round((100 - calcYieldPct) * 10) / 10;
    const isSearching = commandQuery.trim().length > 0;

    if (mode === 'menu') {
      return (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu Aksi Cepat"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="radar-genz-scope fixed inset-0 z-50 bg-[#050A0F]/62 backdrop-blur-md flex flex-col justify-end md:justify-center items-center px-3.5 sm:px-5 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))] md:py-8 qa-fade-in"
        >
          <div
            className="w-full max-w-[440px] md:max-w-[490px] max-h-full flex flex-col gap-2.5"
            onClick={(e) => {
              if (e.target === e.currentTarget) onClose();
            }}
          >
            <div className="px-1 flex items-center justify-between gap-3 text-white qa-fade-in shrink-0">
              <div className="min-w-0 flex items-center gap-2 text-xs sm:text-[13px] font-medium text-white/90 truncate">
                {blocks.length > 1 ? (
                  <select
                    aria-label="Pilih petak aktif"
                    value={blockId}
                    onChange={(e) => setBlockId(e.target.value)}
                    className="min-w-0 max-w-[230px] min-h-[36px] px-3 py-1 rounded-full bg-white/14 hover:bg-white/20 backdrop-blur-md border border-white/20 text-xs font-semibold text-white truncate cursor-pointer [&>option]:text-tp-ink [&>option]:bg-tp-surface"
                  >
                    {blocks.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.block_name} · {b.area_ha} ha
                      </option>
                    ))}
                  </select>
                ) : (
                  activeBlock && (
                    <span className="font-semibold text-white drop-shadow truncate">
                      {activeBlock.block_name} · {activeBlock.area_ha} ha
                    </span>
                  )
                )}
              </div>
              <div className="text-[11px] sm:text-xs font-mono text-white/80 tabular-nums whitespace-nowrap shrink-0 drop-shadow">
                {blockStats.todayHst !== null ? `${blockStats.todayHst} HST` : '—'}
                {blockStats.count > 0 ? ` · ${blockStats.totalDryKg.toLocaleString('id-ID')} kg` : ''}
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-2.5 py-0.5">
              {drawerTab === 'actions' ? (
                isSearching ? (
                  <div className="space-y-2.5">
                    {filteredActions.length === 0 ? (
                      <div className="rounded-[1.5rem] bg-tp-surface/95 backdrop-blur-xl border border-tp-border p-6 text-center text-sm text-tp-muted shadow-xl qa-stack-pop">
                        Tidak ada aksi cocok untuk &ldquo;{commandQuery}&rdquo;.
                      </div>
                    ) : (
                      filteredActions.map((entry, idx) => {
                        const Icon = entry.icon;
                        const isPrimary = entry.tone === 'primary';
                        return (
                          <button
                            key={entry.id}
                            type="button"
                            onClick={() => triggerAction(entry.id)}
                            style={{ animationDelay: `${idx * 40}ms` }}
                            className={`qa-stack-pop w-full rounded-[1.45rem] backdrop-blur-xl border shadow-xl px-4 py-3.5 text-left flex items-center gap-3.5 transition-colors group genz-pressable ${
                              isPrimary
                                ? 'bg-tp-primary text-white border-tp-primary hover:bg-tp-primary-hover'
                                : entry.tone === 'accent'
                                  ? 'bg-tp-surface/95 text-tp-ink border-tp-accent-border/80 hover:bg-tp-surface'
                                  : 'bg-tp-surface/95 text-tp-ink border-tp-border hover:border-tp-primary-border'
                            }`}
                          >
                            <span
                              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                                isPrimary
                                  ? 'bg-white/15 text-white'
                                  : entry.tone === 'accent'
                                    ? 'bg-tp-accent-soft text-tp-accent-icon'
                                    : 'bg-tp-primary-soft text-tp-primary-text'
                              }`}
                            >
                              <Icon className="w-5 h-5" aria-hidden={true} />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="font-display text-base font-bold leading-tight truncate">
                                {entry.title}
                              </div>
                              <p
                                className={`text-xs leading-snug mt-0.5 truncate ${
                                  isPrimary ? 'text-white/85' : 'text-tp-muted'
                                }`}
                              >
                                {entry.description}
                              </p>
                            </div>
                            <ArrowUpRight
                              className={`w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                                isPrimary ? 'text-white/90' : 'text-tp-muted'
                              }`}
                              aria-hidden={true}
                            />
                          </button>
                        );
                      })
                    )}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div
                      style={{ animationDelay: '75ms' }}
                      className="qa-stack-pop relative overflow-hidden rounded-[1.6rem] bg-tp-primary text-white shadow-2xl border border-white/15 p-4 sm:p-5"
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-12 -right-12 w-36 h-36 rounded-full bg-white/12 blur-2xl"
                      />
                      <button
                        type="button"
                        onClick={() => triggerAction('harvest')}
                        className="relative w-full text-left flex items-center gap-3.5 group genz-pressable"
                      >
                        <span className="w-12 h-12 rounded-2xl bg-white/16 flex items-center justify-center shrink-0">
                          <Scale className="w-6 h-6 text-white" aria-hidden={true} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="font-display text-xl font-bold tracking-tight leading-tight">
                            Catat Panen
                          </div>
                          <p className="text-xs text-white/85 mt-0.5 truncate">
                            Konversi otomatis 14% KA &amp; masuk Buku Kas
                          </p>
                        </div>
                        <span className="w-9 h-9 rounded-full bg-white/16 flex items-center justify-center shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                          <ArrowUpRight className="w-4 h-4 text-white" aria-hidden={true} />
                        </span>
                      </button>

                      <div className="relative mt-3.5 pt-3 border-t border-white/18 grid grid-cols-3 gap-1.5">
                        {HARVEST_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => applyPresetToHarvest(preset)}
                            className="min-h-[42px] px-2 py-1.5 rounded-xl bg-white/14 hover:bg-white/24 text-left transition-colors genz-pressable"
                          >
                            <div className="font-mono text-[11px] font-bold text-white whitespace-nowrap truncate">
                              {preset.label}
                            </div>
                            <div className="text-[10px] text-white/80 truncate">
                              {preset.detail}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => triggerAction('fertilizer')}
                      style={{ animationDelay: '35ms' }}
                      className="qa-stack-pop w-full rounded-[1.45rem] bg-tp-surface/95 backdrop-blur-xl border border-tp-border hover:border-tp-primary-border shadow-xl px-4 py-3.5 text-left flex items-center gap-3.5 transition-colors group genz-pressable"
                    >
                      <span className="w-11 h-11 rounded-2xl bg-tp-primary-soft text-tp-primary-text flex items-center justify-center shrink-0">
                        <Sprout className="w-5 h-5" aria-hidden={true} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="font-display text-base font-bold text-tp-ink leading-tight truncate">
                          Dosis Pupuk
                        </div>
                        <p className="text-xs text-tp-muted mt-0.5 truncate">
                          Catat dosis &amp; penjaga jeda Dolomit–Urea
                        </p>
                      </div>
                      <span className="w-8 h-8 rounded-full bg-tp-note border border-tp-border flex items-center justify-center shrink-0 text-tp-muted group-hover:text-tp-primary-text transition-colors">
                        <span className="hidden md:inline font-mono text-xs font-bold">2</span>
                        <ArrowUpRight className="md:hidden w-4 h-4" aria-hidden={true} />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => triggerAction('doctor')}
                      style={{ animationDelay: '0ms' }}
                      className="qa-stack-pop w-full rounded-[1.45rem] bg-tp-surface/95 backdrop-blur-xl border border-tp-accent-border/80 hover:border-tp-accent-border shadow-xl px-4 py-3.5 text-left flex items-center gap-3.5 transition-colors group genz-pressable"
                    >
                      <span className="w-11 h-11 rounded-2xl bg-tp-accent-soft text-tp-accent-icon flex items-center justify-center shrink-0">
                        <Camera className="w-5 h-5" aria-hidden={true} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="font-display text-base font-bold text-tp-ink leading-tight truncate">
                          Dokter Jagung
                        </div>
                        <p className="text-xs text-tp-muted mt-0.5 truncate">
                          Skrining ulat grayak, bulai &amp; hara daun
                        </p>
                      </div>
                      <span className="w-8 h-8 rounded-full bg-tp-accent-soft/70 border border-tp-accent-border/70 flex items-center justify-center shrink-0 text-tp-accent-text transition-colors">
                        <span className="hidden md:inline font-mono text-xs font-bold">3</span>
                        <ArrowUpRight className="md:hidden w-4 h-4" aria-hidden={true} />
                      </span>
                    </button>
                  </div>
                )
              ) : (
                <div className="qa-stack-pop rounded-[1.6rem] bg-tp-surface/96 backdrop-blur-xl border border-tp-border shadow-2xl p-4 sm:p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-tp-muted">
                        Setara Pipilan Kering 14%
                      </div>
                      <div className="font-mono text-3xl font-bold text-tp-primary-text tabular-nums leading-tight mt-0.5">
                        {calcPreview.dryShelled14Kg.toLocaleString('id-ID')}
                        <span className="text-sm font-sans font-semibold text-tp-muted ml-1.5">kg</span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[11px] text-tp-muted">Rendemen</div>
                      <div className="font-mono text-base font-bold text-tp-ink tabular-nums">
                        {calcYieldPct}%
                      </div>
                    </div>
                  </div>

                  <div className="h-3 w-full rounded-full bg-tp-border overflow-hidden flex">
                    <div
                      className="h-full bg-tp-primary transition-all duration-150"
                      style={{ width: `${calcYieldPct}%` }}
                      aria-hidden={true}
                    />
                    <div
                      className="h-full bg-tp-accent transition-all duration-150"
                      style={{ width: `${Math.max(0, 100 - calcYieldPct)}%` }}
                      aria-hidden={true}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs text-tp-muted -mt-1.5">
                    <span>Bersih {calcPreview.dryShelled14Kg.toLocaleString('id-ID')} kg</span>
                    <span className="font-mono text-tp-accent-text tabular-nums">
                      Susut {calcLossKg.toLocaleString('id-ID')} kg ({calcLossPct}%)
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1 p-1 bg-tp-note border border-tp-border rounded-2xl">
                    {(['pipilan', 'tongkol_kupas', 'tongkol_klobot'] as HarvestForm[]).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setCalcForm(f)}
                        className={`min-h-[40px] px-2 py-1.5 rounded-xl text-[11px] font-bold transition-colors whitespace-nowrap truncate genz-pressable ${
                          calcForm === f
                            ? 'bg-tp-primary text-white shadow-xs'
                            : 'text-tp-muted hover:text-tp-ink'
                        }`}
                      >
                        {SHORT_FORM_LABELS[f]}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs sm:text-sm">
                        <label htmlFor="calc-weight-slider" className="font-semibold text-tp-ink">
                          Bobot Awal
                        </label>
                        <span className="font-mono font-bold text-tp-ink tabular-nums">
                          {calcWeightKg.toLocaleString('id-ID')} kg
                        </span>
                      </div>
                      <input
                        id="calc-weight-slider"
                        type="range"
                        min={100}
                        max={10000}
                        step={100}
                        value={calcWeightKg}
                        onChange={(e) => setCalcWeightKg(Number(e.target.value))}
                        className="w-full h-2 accent-[var(--tp-primary)] cursor-pointer"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs sm:text-sm">
                        <label htmlFor="calc-moisture-slider" className="font-semibold text-tp-ink">
                          Kadar Air Aktual
                        </label>
                        <span className="font-mono font-bold text-tp-ink tabular-nums">
                          {calcMoisturePct}%
                        </span>
                      </div>
                      <input
                        id="calc-moisture-slider"
                        type="range"
                        min={12}
                        max={38}
                        step={0.5}
                        value={calcMoisturePct}
                        onChange={(e) => setCalcMoisturePct(Number(e.target.value))}
                        className="w-full h-2 accent-[var(--tp-accent)] cursor-pointer"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={applyCalculatorToHarvest}
                    className="w-full min-h-[46px] px-4 py-2 rounded-2xl bg-tp-primary hover:bg-tp-primary-hover text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors genz-pressable"
                  >
                    <span>Pakai Angka ke Form Panen</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden={true} />
                  </button>
                </div>
              )}
            </div>

            <div className="shrink-0 flex items-center gap-2 pt-0.5">
              <div className="flex-1 min-w-0 flex items-center gap-2 px-4 min-h-[48px] rounded-full bg-tp-surface/95 backdrop-blur-xl border border-tp-border shadow-xl focus-within:border-tp-primary-text transition-colors">
                <Search className="w-4 h-4 text-tp-muted shrink-0" aria-hidden={true} />
                <input
                  ref={commandInputRef}
                  type="text"
                  value={commandQuery}
                  onChange={(e) => {
                    setCommandQuery(e.target.value);
                    if (drawerTab !== 'actions') setDrawerTab('actions');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && filteredActions.length > 0) {
                      e.preventDefault();
                      triggerAction(filteredActions[0].id);
                    }
                  }}
                  placeholder="Cari panen, pupuk, faw..."
                  aria-label="Filter aksi cepat"
                  className="w-full min-w-0 bg-transparent text-sm text-tp-ink placeholder:text-tp-muted focus:outline-none"
                />
                {commandQuery && (
                  <button
                    type="button"
                    onClick={() => setCommandQuery('')}
                    className="min-h-[30px] px-2 rounded-full text-xs font-semibold text-tp-muted hover:text-tp-ink hover:bg-tp-note transition-colors whitespace-nowrap"
                  >
                    Reset
                  </button>
                )}
              </div>

              <button
                type="button"
                aria-pressed={drawerTab === 'calc'}
                onClick={() => setDrawerTab((prev) => (prev === 'calc' ? 'actions' : 'calc'))}
                className={`min-h-[48px] px-3.5 rounded-full backdrop-blur-xl border shadow-xl inline-flex items-center justify-center gap-1.5 text-xs font-bold whitespace-nowrap shrink-0 transition-colors genz-pressable ${
                  drawerTab === 'calc'
                    ? 'bg-tp-primary text-white border-tp-primary'
                    : 'bg-tp-surface/95 text-tp-ink border-tp-border hover:border-tp-primary-border'
                }`}
              >
                {drawerTab === 'calc' ? (
                  <>
                    <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden={true} />
                    <span>Menu</span>
                  </>
                ) : (
                  <>
                    <Calculator className="w-3.5 h-3.5 shrink-0" aria-hidden={true} />
                    <span>KA 14%</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup panel aksi cepat"
                className="hidden md:flex w-[48px] h-[48px] rounded-full bg-white text-[#0D1418] hover:bg-neutral-100 shadow-2xl items-center justify-center shrink-0 qa-hub-spin genz-pressable"
              >
                <X className="w-5 h-5" aria-hidden={true} />
              </button>
            </div>

            <div className="md:hidden shrink-0 flex flex-col items-center pt-1">
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup panel aksi cepat"
                className="qa-hub-spin w-12 h-12 rounded-full bg-white text-[#0D1418] shadow-2xl flex items-center justify-center active:scale-95 transition-transform"
              >
                <X className="w-5 h-5" aria-hidden={true} />
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-modal-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="radar-genz-scope fixed inset-0 z-50 bg-[#050A0F]/65 backdrop-blur-md flex items-end md:items-center justify-center p-0 md:p-6 qa-fade-in"
      >
        <div className="bg-tp-surface w-full md:max-w-[540px] max-h-[91dvh] md:max-h-[88dvh] rounded-t-[1.75rem] md:rounded-[1.75rem] border border-tp-border shadow-2xl flex flex-col overflow-hidden qa-sheet-up">
          <div className="genz-hero-mesh px-5 pt-2.5 md:pt-5 pb-4 border-b border-tp-border shrink-0 space-y-3">
            <div
              className="md:hidden w-10 h-1 bg-tp-border-strong/80 rounded-full mx-auto"
              aria-hidden={true}
            />
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                {activeBlock && (
                  <p className="text-xs font-medium text-tp-muted truncate">
                    {activeBlock.block_name} · {activeBlock.area_ha} ha
                    {blockStats.todayHst !== null ? ` · ${blockStats.todayHst} HST` : ''}
                  </p>
                )}
                <h2
                  id="quick-modal-title"
                  className="font-display text-xl font-bold tracking-tight text-tp-ink leading-tight mt-0.5 truncate"
                >
                  {isEditing ? 'Edit Catatan Panen' : 'Catat Panen Jagung'}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup panel aksi cepat"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full border border-tp-border bg-tp-surface/85 text-tp-muted hover:text-tp-ink hover:bg-tp-note-hover transition-colors shrink-0 genz-pressable"
              >
                <X className="w-4 h-4" aria-hidden={true} />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain p-5 pb-0">
            {renderHarvestForm({ stickyFooter: true, showMoistureSlider: true })}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 1. PAGI LADANG — FLOATING RADIAL ARC SPEED-DIAL (NO BOX in menu mode!)
  // =========================================================================
  if (mode === 'menu') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Menu Aksi Cepat Lapangan"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="fixed inset-0 z-50 bg-[#101812]/72 dark:bg-black/78 backdrop-blur-[3px] flex flex-col justify-end items-center lg:items-end lg:pr-12 pb-[max(1.25rem,env(safe-area-inset-bottom))] px-4 qa-fade-in"
      >
        <div
          className="relative w-full max-w-[360px] flex flex-col items-center select-none"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          {/* Floating unboxed context label */}
          {activeBlock && (
            <div className="mb-3 text-center text-white qa-fade-in">
              <p className="text-xs font-medium text-white/80">Petak Aktif</p>
              <p className="font-display text-base font-bold leading-tight drop-shadow">
                {activeBlock.block_name} · {activeBlock.area_ha} ha
              </p>
            </div>
          )}

          {/* Arc Fan Stage with subtle curved guide line linking 3 circular thumb nodes */}
          <div className="relative w-[332px] h-[230px]">
            <svg
              viewBox="0 0 332 230"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden={true}
            >
              <path
                d="M 54 124 Q 166 -20 278 124"
                fill="none"
                stroke="rgba(255,255,255,0.48)"
                strokeWidth="1.5"
                strokeDasharray="4 6"
              />
              <line
                x1="166"
                y1="202"
                x2="54"
                y2="124"
                stroke="rgba(255,255,255,0.24)"
                strokeWidth="1"
              />
              <line
                x1="166"
                y1="202"
                x2="166"
                y2="52"
                stroke="rgba(255,255,255,0.24)"
                strokeWidth="1"
              />
              <line
                x1="166"
                y1="202"
                x2="278"
                y2="124"
                stroke="rgba(255,255,255,0.24)"
                strokeWidth="1"
              />
            </svg>

            {/* Left Arc Node: Pemupukan */}
            <button
              type="button"
              onClick={() => triggerAction('fertilizer')}
              style={
                {
                  '--qa-from-x': '112px',
                  '--qa-from-y': '78px',
                  animationDelay: '45ms',
                } as React.CSSProperties
              }
              className="qa-radial-pop absolute left-0 top-[92px] w-[108px] flex flex-col items-center gap-2 group focus-visible:outline-white"
            >
              <span className="w-[64px] h-[64px] rounded-full bg-tp-surface border-2 border-tp-accent-border text-tp-accent-icon shadow-xl flex items-center justify-center transition-transform group-hover:scale-105 group-active:scale-95">
                <Sprout className="w-7 h-7" aria-hidden={true} />
              </span>
              <span className="text-xs font-bold text-white drop-shadow whitespace-nowrap">
                Pemupukan
              </span>
            </button>

            {/* Top Center Hero Node: Catat Panen */}
            <button
              type="button"
              onClick={() => triggerAction('harvest')}
              style={
                {
                  '--qa-from-x': '0px',
                  '--qa-from-y': '150px',
                  animationDelay: '0ms',
                } as React.CSSProperties
              }
              className="qa-radial-pop absolute left-1/2 -ml-[62px] top-[12px] w-[124px] flex flex-col items-center gap-2 group focus-visible:outline-white"
            >
              <span className="w-[80px] h-[80px] rounded-full bg-tp-primary hover:bg-tp-primary-hover text-white border-4 border-white/90 shadow-2xl flex items-center justify-center transition-transform group-hover:scale-105 group-active:scale-95">
                <Scale className="w-9 h-9" aria-hidden={true} />
              </span>
              <span className="text-sm font-bold text-white drop-shadow whitespace-nowrap">
                Catat Panen
              </span>
            </button>

            {/* Right Arc Node: Dokter Jagung */}
            <button
              type="button"
              onClick={() => triggerAction('doctor')}
              style={
                {
                  '--qa-from-x': '-112px',
                  '--qa-from-y': '78px',
                  animationDelay: '85ms',
                } as React.CSSProperties
              }
              className="qa-radial-pop absolute right-0 top-[92px] w-[108px] flex flex-col items-center gap-2 group focus-visible:outline-white"
            >
              <span className="w-[64px] h-[64px] rounded-full bg-tp-surface border-2 border-tp-primary-border text-tp-primary-text shadow-xl flex items-center justify-center transition-transform group-hover:scale-105 group-active:scale-95">
                <Camera className="w-7 h-7" aria-hidden={true} />
              </span>
              <span className="text-xs font-bold text-white drop-shadow whitespace-nowrap">
                Dokter Jagung
              </span>
            </button>

            {/* Bottom Hub Close Button (echoes the circular + button turned 45°) */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup menu aksi cepat"
              className="qa-hub-spin absolute left-1/2 -ml-[28px] bottom-0 w-14 h-14 rounded-full bg-white text-[#141815] shadow-2xl flex items-center justify-center hover:bg-neutral-100 active:scale-95 transition-transform"
            >
              <X className="w-6 h-6" aria-hidden={true} />
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="mt-3 text-xs font-semibold text-white/80 hover:text-white inline-flex items-center gap-1 transition-colors"
          >
            <span>Ketuk area gelap untuk kembali</span>
            <ChevronRight className="w-3.5 h-3.5" aria-hidden={true} />
          </button>
        </div>
      </div>
    );
  }

  // Pagi Ladang Harvest Mode — Field Notebook Bottom Sheet with moisture slider
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-[#141815]/60 dark:bg-black/75 backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-4 qa-fade-in"
    >
      <div className="bg-tp-note w-full md:max-w-lg rounded-t-3xl md:rounded-2xl border border-tp-border overflow-hidden max-h-[92dvh] flex flex-col shadow-xl qa-sheet-up">
        <div
          className="md:hidden w-10 h-1 bg-tp-border-strong rounded-md mx-auto mt-2.5 shrink-0"
          aria-hidden={true}
        />
        <div className="px-5 py-3.5 md:py-4 border-b border-dashed border-tp-border-strong bg-tp-surface flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h2
              id="quick-modal-title"
              className="font-display text-lg font-bold text-tp-ink truncate"
            >
              {isEditing ? 'Edit Catatan Panen Jagung' : 'Catat Panen Jagung'}
            </h2>
            {activeBlock && (
              <p className="text-xs text-tp-muted truncate">
                Buku Petak · {activeBlock.block_name} · {activeBlock.area_ha} ha
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela catat panen"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-tp-muted hover:bg-tp-note shrink-0 transition-colors"
          >
            <X className="w-5 h-5" aria-hidden={true} />
          </button>
        </div>

        <div className="p-4 sm:p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto overscroll-contain">
          {renderHarvestForm({ showMoistureSlider: true })}
        </div>
      </div>
    </div>
  );
};
