import React, { useMemo, useRef, useState } from 'react';
import { X, Scale, Sprout, Camera, Check } from 'lucide-react';
import type { BlockProfile, HarvestForm, HarvestLog } from '../types/agronomy';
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
  onClose: () => void;
  onSaveHarvest: (harvest: Omit<HarvestLog, 'id'>) => void;
  onUpdateHarvest?: (
    harvestId: string,
    updates: Omit<HarvestLog, 'id' | 'block_id' | 'season_number'>
  ) => void;
  onGoToFertilization: () => void;
  onGoToDoctor: () => void;
}

export const QuickActionModal: React.FC<QuickActionModalProps> = ({
  isOpen,
  initialMode,
  blocks,
  selectedBlockId,
  editingHarvest = null,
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

  const isEditing = Boolean(editingHarvest);
  const prevOpenRef = useRef(false);
  const prevEditIdRef = useRef<string | null>(null);

  React.useEffect(() => {
    const justOpened = isOpen && !prevOpenRef.current;
    const editTargetId = editingHarvest?.id ?? null;
    const editTargetChanged = isOpen && editTargetId !== prevEditIdRef.current;
    prevOpenRef.current = isOpen;
    prevEditIdRef.current = editTargetId;

    if (!isOpen || (!justOpened && !editTargetChanged)) return;
    setErrorMsg('');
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
    }
  }, [isOpen, initialMode, selectedBlockId, editingHarvest, blocks]);

  const activeBlock = useMemo(
    () => blocks.find((b) => b.id === blockId) ?? blocks[0],
    [blocks, blockId]
  );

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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-modal-title"
      className="fixed inset-0 z-50 bg-[#141815]/60 dark:bg-black/75 backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-4"
    >
      <div className="bg-[#FAFAF7] dark:bg-[#131914] w-full md:max-w-lg rounded-t-3xl md:rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] overflow-hidden max-h-[92dvh] flex flex-col shadow-xl">
        <div className="md:hidden w-10 h-1 bg-[#D6D2C5] dark:bg-[#344438] rounded-md mx-auto mt-2.5 shrink-0" aria-hidden="true" />
        <div className="px-5 py-3.5 md:py-4 border-b border-[#E5E2D9] dark:border-[#27332A] bg-white dark:bg-[#161D17] flex items-center justify-between gap-2 shrink-0">
          <h2 id="quick-modal-title" className="font-display text-lg font-bold text-[#141815] dark:text-[#F1F5F1] min-w-0 truncate">
            {mode === 'menu'
              ? 'Aksi Cepat Lapangan Jagung'
              : isEditing
                ? 'Edit Catatan Panen Jagung'
                : 'Catat Panen Jagung (<30 Detik)'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela aksi cepat"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#57534E] dark:text-[#A4B2A6] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E] shrink-0 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto">
          {mode === 'menu' ? (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => setMode('harvest')}
                className="w-full min-h-[56px] p-4 rounded-xl border border-[#1C5D24] dark:border-[#237A30] bg-[#1C5D24] hover:bg-[#2E7D32] dark:bg-[#237A30] dark:hover:bg-[#2C933B] text-white flex items-center gap-3 text-left transition-colors"
              >
                <Scale className="w-6 h-6 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="font-bold text-base">Catat Panen Jagung (&lt;30 Detik)</div>
                  <div className="text-xs text-[#EEF4EA] dark:text-[#D9F9DD]">
                    Konversi otomatis setara Pipilan Kering 14% KA, hitung HST, &amp; masuk Buku Kas
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoToFertilization();
                }}
                className="w-full min-h-[56px] p-4 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#161D17] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E] text-[#141815] dark:text-[#F1F5F1] flex items-center gap-3 text-left transition-colors"
              >
                <Sprout className="w-6 h-6 text-[#2E7D32] dark:text-[#6EE07E] shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="font-bold text-base">Catat Pemupukan Dasar / Susulan</div>
                  <div className="text-xs text-[#57534E] dark:text-[#A4B2A6]">
                    Dilengkapi penjaga jeda Dolomit–Urea (21 hari) &amp; Dolomit–SP36 (14 hari)
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoToDoctor();
                }}
                className="w-full min-h-[56px] p-4 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#161D17] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E] text-[#141815] dark:text-[#F1F5F1] flex items-center gap-3 text-left transition-colors"
              >
                <Camera className="w-6 h-6 text-[#B45309] dark:text-[#FBBF24] shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="font-bold text-base">Skrining FAW, Bulai &amp; Hara</div>
                  <div className="text-xs text-[#57534E] dark:text-[#A4B2A6]">
                    Buka Dokter Jagung dengan gerbang bukti lapangan &amp; rotasi IRAC/FRAC
                  </div>
                </div>
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitHarvest} noValidate className="space-y-4">
              <div>
                <label htmlFor="harvest-block" className="block text-sm font-semibold text-[#141815] dark:text-[#F1F5F1] mb-1">
                  Pilih Petak Lahan Jagung
                </label>
                <select
                  id="harvest-block"
                  value={blockId}
                  disabled={isEditing}
                  onChange={(e) => setBlockId(e.target.value)}
                  className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] disabled:bg-[#F4F3EE] dark:disabled:bg-[#161D17] disabled:text-[#57534E] dark:disabled:text-[#A4B2A6] text-sm font-medium text-[#141815] dark:text-[#F1F5F1]"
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
                  <label htmlFor="harvest-date" className="block text-sm font-semibold text-[#141815] dark:text-[#F1F5F1] mb-1">
                    Tanggal Panen
                  </label>
                  <input
                    id="harvest-date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                    className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-medium text-[#141815] dark:text-[#F1F5F1] tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="harvest-form" className="block text-sm font-semibold text-[#141815] dark:text-[#F1F5F1] mb-1">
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
                    className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-xs sm:text-sm font-semibold text-[#141815] dark:text-[#F1F5F1]"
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
                    <div className="mt-2 rounded-xl border border-[#1C5D24]/25 bg-[#F4F3EE] dark:bg-[#131914] p-2.5 space-y-2">
                      <input
                        id="harvest-form-custom"
                        type="text"
                        maxLength={80}
                        placeholder="Contoh: Jagung rebus muda / tongkol setengah kupas"
                        value={customFormLabel}
                        onChange={(e) => setCustomFormLabel(e.target.value)}
                        className="w-full min-h-[40px] px-2.5 rounded-lg border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-xs font-semibold text-[#141815] dark:text-[#F1F5F1]"
                      />
                      <label className="block text-[10px] font-semibold text-[#57534E] dark:text-[#A4B2A6]">
                        Rendemen Biji Kering (%) — rentang 10–100%
                        <input
                          type="text"
                          inputMode="decimal"
                          value={customRendemenStr}
                          onChange={(e) =>
                            setCustomRendemenStr(sanitizeNumericInput(e.target.value, { allowDecimal: true }))
                          }
                          className="mt-1 w-full min-h-[38px] px-2.5 rounded-lg border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-xs font-bold tabular-nums text-[#141815] dark:text-[#F1F5F1]"
                        />
                      </label>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 [&>div]:min-w-0">
                <div>
                  <label htmlFor="harvest-weight" className="block text-sm font-semibold text-[#141815] dark:text-[#F1F5F1] mb-1">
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
                    className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-semibold text-[#141815] dark:text-[#F1F5F1] tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="harvest-moisture" className="block text-sm font-semibold text-[#141815] dark:text-[#F1F5F1] mb-1">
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
                    className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-semibold text-[#141815] dark:text-[#F1F5F1] tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="harvest-price" className="block text-sm font-semibold text-[#141815] dark:text-[#F1F5F1] mb-1">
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
                    className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-semibold text-[#141815] dark:text-[#F1F5F1] tabular-nums"
                  />
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#FEF3C7]/70 dark:bg-[#2B200B] border border-[#B45309]/40 dark:border-[#785315] space-y-2">
                <div className="text-xs font-bold uppercase tracking-wide text-[#78350F] dark:text-[#FCD34D]">
                  Konversi Otomatis Standar SNI 14% KA
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1 [&>div]:min-w-0">
                  <div>
                    <div className="text-xs text-[#57534E] dark:text-[#A4B2A6]">Setara Pipilan 14%</div>
                    <div className="font-mono text-sm sm:text-base font-extrabold text-[#1C5D24] dark:text-[#6EE07E] tabular-nums break-words">
                      {preview.dryShelled14Kg.toLocaleString('id-ID')} kg
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#57534E] dark:text-[#A4B2A6]">Umur Panen</div>
                    <div className="font-mono text-sm sm:text-base font-bold text-[#141815] dark:text-[#F1F5F1] tabular-nums">
                      {preview.hstAtHarvest !== null ? `${preview.hstAtHarvest} HST` : '—'}
                    </div>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <div className="text-xs text-[#57534E] dark:text-[#A4B2A6]">Pendapatan Kotor</div>
                    <div className="font-mono text-sm sm:text-base font-extrabold text-[#2E7D32] dark:text-[#6EE07E] tabular-nums break-words">
                      {formatIdr(preview.grossRevenueIdr)}
                    </div>
                  </div>
                </div>
              </div>

              {errorMsg && (
                <div role="alert" className="p-3 rounded-xl bg-[#FDECEC] dark:bg-[#2E1517] border border-[#9B2226] dark:border-[#7F292E] text-sm font-medium text-[#9B2226] dark:text-[#FCA5A5]">
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[48px] px-4 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-semibold text-[#57534E] dark:text-[#A4B2A6] hover:bg-[#F4F3EE] dark:hover:bg-[#243027] transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[48px] px-4 py-2 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] dark:bg-[#237A30] dark:hover:bg-[#2C933B] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
                >
                  <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {isEditing ? 'Simpan Perubahan Panen' : 'Simpan Panen & Masuk Kas'}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
