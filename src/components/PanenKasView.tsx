import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  TrendingUp,
  Lock,
  Pencil,
  Trash2,
  Calendar,
  BookOpen,
  Scale,
  BarChart3,
} from 'lucide-react';
import type {
  BlockProfile,
  CashbookCategory,
  CashbookEntry,
  DiagnosticReport,
  FarmerViewMode,
  FertilizationLog,
  HarvestLog,
  UserRole,
} from '../types/agronomy';
import {
  buildMonthlyChartData,
  computeBlockMetrics,
  formatIdr,
  getActiveSeasonNumber,
  getRecordSeason,
  HARVEST_FORM_LABELS,
  listBlockSeasons,
} from '../utils/farmMetrics';
import { getCornPhase } from '../utils/agronomyEngine';
import { calculateFarmEconomics } from '../utils/economicsEngine';
import { buildSeasonComparisonRows } from '../utils/seasonComparisonEngine';
import { PanenIndicatorCharts } from './panen/PanenIndicatorCharts';
import { EconomicsBreakEvenCard } from './panen/EconomicsBreakEvenCard';
import { SeasonComparisonCard } from './panen/SeasonComparisonCard';
import { SeasonReportActions } from './panen/SeasonReportActions';
import { parseNumericInput, sanitizeNumericInput } from '../utils/numericInput';
import { CUSTOM_OPTION_VALUE, formatCustomCashDescription } from '../utils/customOptions';

interface PanenKasViewProps {
  block: BlockProfile;
  role: UserRole;
  farmerMode: FarmerViewMode;
  harvests: HarvestLog[];
  fertilizations: FertilizationLog[];
  cashbook: CashbookEntry[];
  diagnostics: DiagnosticReport[];
  onOpenQuickHarvest: () => void;
  onEditHarvest?: (harvest: HarvestLog) => void;
  onDeleteHarvest?: (harvestId: string) => void;
  onAddCashEntry: (entry: Omit<CashbookEntry, 'id'>) => void;
  onUpdateCashEntry?: (
    entryId: string,
    updates: Omit<CashbookEntry, 'id' | 'block_id' | 'season_number'>
  ) => void;
  onDeleteCashEntry?: (entryId: string) => void;
  onRequestResearcherAccess?: () => void;
}

const EXPENSE_CATEGORY_LABELS: Record<Exclude<CashbookCategory, 'harvest'>, string> = {
  seed: 'Pembelian Benih & Olah Tanah',
  fertilizer: 'Pembelian Pupuk',
  fertilizer_labor: 'Upah Tugal / Tabur Pupuk',
  pesticide: 'Pestisida / Pengendalian OPT',
  harvest_labor: 'Upah Panen & Kupas',
  drying_shelling: 'Biaya Pipil & Penjemuran (KA 14%)',
  transport: 'Angkut Hasil Panen',
  maintenance: 'Penyiangan Gulma / Pengairan',
};

export const PanenKasView: React.FC<PanenKasViewProps> = ({
  block,
  role,
  farmerMode,
  harvests,
  fertilizations,
  cashbook,
  diagnostics,
  onOpenQuickHarvest,
  onEditHarvest,
  onDeleteHarvest,
  onAddCashEntry,
  onUpdateCashEntry,
  onDeleteCashEntry,
  onRequestResearcherAccess,
}) => {
  const activeSeason = getActiveSeasonNumber(block);
  const availableSeasons = useMemo(
    () => listBlockSeasons(block, harvests, fertilizations, cashbook, diagnostics),
    [block, harvests, fertilizations, cashbook, diagnostics]
  );

  const [selectedSeason, setSelectedSeason] = useState<number>(activeSeason);
  const [activeSubTab, setActiveSubTab] = useState<'riwayat' | 'analisis' | 'grafik'>('riwayat');
  const [mobileLedgerTab, setMobileLedgerTab] = useState<'panen' | 'kas'>('panen');

  useEffect(() => {
    setSelectedSeason(activeSeason);
  }, [block.id, activeSeason]);

  const [showCashForm, setShowCashForm] = useState(false);
  const [editingCashId, setEditingCashId] = useState<string | null>(null);
  const [cashType, setCashType] = useState<'expense' | 'income'>('expense');
  const [expDate, setExpDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [expCategory, setExpCategory] =
    useState<CashbookCategory>('harvest_labor');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expError, setExpError] = useState('');

  const [confirmDeleteHarvestId, setConfirmDeleteHarvestId] = useState<string | null>(null);
  const [confirmDeleteCashId, setConfirmDeleteCashId] = useState<string | null>(null);

  useEffect(() => {
    setConfirmDeleteHarvestId(null);
    setConfirmDeleteCashId(null);
    setEditingCashId(null);
    setShowCashForm(false);
    setExpError('');
  }, [block.id, selectedSeason]);

  const blockHarvests = useMemo(
    () =>
      harvests
        .filter((h) => h.block_id === block.id && getRecordSeason(h) === selectedSeason)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [harvests, block.id, selectedSeason]
  );

  const blockCash = useMemo(
    () =>
      cashbook
        .filter((c) => c.block_id === block.id && getRecordSeason(c) === selectedSeason)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [cashbook, block.id, selectedSeason]
  );

  const metrics = useMemo(
    () =>
      computeBlockMetrics(block, harvests, fertilizations, cashbook, diagnostics, {
        seasonNumber: selectedSeason,
      }),
    [block, harvests, fertilizations, cashbook, diagnostics, selectedSeason]
  );

  const monthlyData = useMemo(
    () => buildMonthlyChartData(block.id, harvests, cashbook, selectedSeason),
    [block.id, harvests, cashbook, selectedSeason]
  );

  const cornPhase = useMemo(
    () => getCornPhase(block.planting_date),
    [block.planting_date]
  );

  const economics = useMemo(
    () =>
      calculateFarmEconomics({
        totalIncomeIdr: metrics.totalIncomeIdr,
        totalExpenseIdr: metrics.totalExpenseIdr,
        dryGrainKg: metrics.seasonalDryGrainKg,
        areaHa: block.area_ha,
      }),
    [metrics.totalIncomeIdr, metrics.totalExpenseIdr, metrics.seasonalDryGrainKg, block.area_ha]
  );

  const seasonComparisonRows = useMemo(
    () => buildSeasonComparisonRows(block, harvests, fertilizations, cashbook, diagnostics),
    [block, harvests, fertilizations, cashbook, diagnostics]
  );

  const profitMarginPct =
    metrics.totalIncomeIdr > 0
      ? Math.round((metrics.netMarginIdr / metrics.totalIncomeIdr) * 1000) / 10
      : 0;

  const avgSellingPricePerDryKg =
    metrics.seasonalDryGrainKg > 0
      ? Math.round(metrics.totalIncomeIdr / metrics.seasonalDryGrainKg)
      : 0;

  const netMarginPerKg = avgSellingPricePerDryKg - metrics.hppPerKgDryIdr;

  const hppBreakdown = useMemo(() => {
    const seedAndFertCost = blockCash
      .filter(
        (c) =>
          c.type === 'expense' &&
          (c.category === 'seed' || c.category === 'fertilizer' || c.category === 'fertilizer_labor')
      )
      .reduce((s, c) => s + c.amount_idr, 0);
    const harvestDryCost = blockCash
      .filter(
        (c) =>
          c.type === 'expense' &&
          (c.category === 'harvest_labor' ||
            c.category === 'drying_shelling' ||
            c.category === 'transport')
      )
      .reduce((s, c) => s + c.amount_idr, 0);
    const otherCost = blockCash
      .filter(
        (c) => c.type === 'expense' && (c.category === 'pesticide' || c.category === 'maintenance')
      )
      .reduce((s, c) => s + c.amount_idr, 0);
    const kg = Math.max(1, metrics.seasonalDryGrainKg);
    return {
      seedAndFertPerKg: Math.round(seedAndFertCost / kg),
      harvestDryPerKg: Math.round(harvestDryCost / kg),
      otherPerKg: Math.round(otherCost / kg),
    };
  }, [blockCash, metrics.seasonalDryGrainKg]);

  const [isCustomExpCat, setIsCustomExpCat] = useState(false);
  const [customExpCatLabel, setCustomExpCatLabel] = useState('');

  const openNewExpenseForm = () => {
    setEditingCashId(null);
    setCashType('expense');
    setExpDate(new Date().toISOString().slice(0, 10));
    setExpCategory('harvest_labor');
    setIsCustomExpCat(false);
    setCustomExpCatLabel('');
    setExpDesc('');
    setExpAmount('');
    setExpError('');
    setActiveSubTab('riwayat');
    setMobileLedgerTab('kas');
    setShowCashForm(true);
  };

  const openEditCashForm = (entry: CashbookEntry) => {
    setEditingCashId(entry.id);
    setCashType(entry.type);
    setExpDate(entry.date);
    setExpCategory(entry.category);
    setIsCustomExpCat(false);
    setCustomExpCatLabel('');
    setExpDesc(entry.description);
    setExpAmount(String(entry.amount_idr));
    setExpError('');
    setActiveSubTab('riwayat');
    setMobileLedgerTab('kas');
    setShowCashForm(true);
  };

  const handleSaveCash = (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = parseNumericInput(expAmount);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expDate)) {
      setExpError('Format tanggal transaksi tidak valid.');
      return;
    }
    if (!expDesc.trim()) {
      setExpError('Isi keterangan transaksi terlebih dahulu.');
      return;
    }
    if (!Number.isFinite(amountNum) || amountNum <= 0 || amountNum > 10_000_000_000) {
      setExpError('Nominal harus antara Rp 1 sampai Rp 10.000.000.000.');
      return;
    }

    if (cashType === 'expense' && isCustomExpCat && !customExpCatLabel.trim()) {
      setExpError('Isi nama kategori pengeluaran manual Anda.');
      return;
    }

    const finalCategory: CashbookCategory =
      cashType === 'income'
        ? 'harvest'
        : isCustomExpCat || expCategory === 'harvest'
          ? 'maintenance'
          : expCategory;

    const finalDesc =
      cashType === 'expense' && isCustomExpCat
        ? formatCustomCashDescription(customExpCatLabel, expDesc, 240)
        : expDesc.trim().slice(0, 240);

    const finalAmount = Math.round(amountNum * 100) / 100;
    if (editingCashId && onUpdateCashEntry) {
      onUpdateCashEntry(editingCashId, {
        date: expDate,
        type: cashType,
        category: finalCategory,
        description: finalDesc,
        amount_idr: finalAmount,
      });
    } else {
      onAddCashEntry({
        block_id: block.id,
        season_number: selectedSeason,
        date: expDate,
        type: cashType,
        category: finalCategory,
        description: finalDesc,
        amount_idr: finalAmount,
      });
    }
    setEditingCashId(null);
    setIsCustomExpCat(false);
    setCustomExpCatLabel('');
    setExpDesc('');
    setExpAmount('');
    setExpError('');
    setShowCashForm(false);
  };

  const isProfitPositive = metrics.netMarginIdr >= 0;

  return (
    <div className="space-y-3 sm:space-y-5">
      {/* Compact Header & Primary Actions */}
      <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg sm:text-2xl font-extrabold text-[#141815] dark:text-[#F1F5F1]">
              Panen &amp; Buku Kas
            </h1>
            {availableSeasons.length > 1 && (
              <div className="inline-flex items-center gap-1 bg-white dark:bg-[#161D17] border border-[#D6D2C5] dark:border-[#344438] rounded-lg px-2 py-0.5 sm:py-1">
                <Calendar className="w-3.5 h-3.5 text-[#1C5D24] dark:text-[#6EE07E] shrink-0" aria-hidden="true" />
                <label htmlFor="panen-season-select" className="sr-only">
                  Pilih Musim Tanam
                </label>
                <select
                  id="panen-season-select"
                  value={selectedSeason}
                  onChange={(e) => setSelectedSeason(Number(e.target.value))}
                  className="bg-transparent text-xs font-bold text-[#141815] dark:text-[#F1F5F1] focus:outline-none"
                >
                  {availableSeasons.map((mt) => (
                    <option key={mt} value={mt} className="bg-white dark:bg-[#1C251E] text-[#141815] dark:text-[#F1F5F1]">
                      MT {mt} {mt === activeSeason ? '(Aktif)' : '(Arsip)'}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <p className="text-[11px] sm:text-xs text-[#57534E] dark:text-[#A4B2A6] mt-0.5 break-words">
            {block.farmer_name} · {block.block_name} · MT {selectedSeason}
            {selectedSeason === activeSeason ? ' (Aktif)' : ' (Arsip)'}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full lg:w-auto shrink-0">
          <button
            type="button"
            onClick={() => (showCashForm && !editingCashId ? setShowCashForm(false) : openNewExpenseForm())}
            className="justify-center min-h-[40px] sm:min-h-[44px] px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#161D17] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E] text-xs sm:text-sm font-bold text-[#141815] dark:text-[#F1F5F1] flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Catat Biaya</span>
          </button>
          <button
            type="button"
            onClick={onOpenQuickHarvest}
            className="justify-center min-h-[40px] sm:min-h-[44px] px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] dark:bg-[#237A30] dark:hover:bg-[#2C933B] text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Catat Panen</span>
          </button>
        </div>
      </div>

      {/* Compact 2x2 Mobile / 4-Col Desktop Financial & Yield Summary */}
      <section aria-label="Ringkasan Keuangan Usaha Tani Jagung" className="no-print">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3.5 [&>div]:min-w-0">
          <div
            className={`rounded-xl sm:rounded-2xl border p-2.5 sm:p-4 ${
              isProfitPositive
                ? 'bg-[#EEF4EA] dark:bg-[#142618] border-[#1C5D24]/35 dark:border-[#2C5B35]'
                : 'bg-[#FDECEC] dark:bg-[#2E1517] border-[#9B2226] dark:border-[#7F292E]'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] sm:text-xs font-bold uppercase text-[#141815] dark:text-[#F1F5F1] flex items-center gap-1 truncate">
                <TrendingUp
                  className={`w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 ${
                    isProfitPositive ? 'text-[#1C5D24] dark:text-[#6EE07E]' : 'text-[#9B2226] dark:text-[#FCA5A5]'
                  }`}
                  aria-hidden="true"
                />
                <span>Margin Bersih</span>
              </span>
              <span
                className={`text-[9px] sm:text-[10px] font-extrabold px-1.5 py-0.5 rounded shrink-0 ${
                  isProfitPositive
                    ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white'
                    : 'bg-[#9B2226] dark:bg-[#B91C1C] text-white'
                }`}
              >
                {metrics.netMarginIdr > 0 ? 'Untung' : metrics.netMarginIdr < 0 ? 'Rugi' : 'Impas'}
              </span>
            </div>
            <div
              className={`text-sm sm:text-xl font-extrabold mt-0.5 sm:mt-1 tabular-nums truncate ${
                isProfitPositive ? 'text-[#1C5D24] dark:text-[#6EE07E]' : 'text-[#9B2226] dark:text-[#FCA5A5]'
              }`}
            >
              {formatIdr(metrics.netMarginIdr)}
            </div>
            <div className="text-[10px] sm:text-[11px] text-[#57534E] dark:text-[#A4B2A6] mt-0.5 tabular-nums truncate">
              {metrics.totalIncomeIdr > 0 ? `Margin ${profitMarginPct.toFixed(1)}% · ` : ''}R/C {economics.rcRatio.toFixed(2)}
            </div>
          </div>

          <div className="bg-white dark:bg-[#161D17] rounded-xl sm:rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] p-2.5 sm:p-4">
            <div className="text-[10px] sm:text-xs font-bold text-[#57534E] dark:text-[#A4B2A6] uppercase truncate">
              Masuk vs Biaya
            </div>
            <div className="text-xs sm:text-sm font-extrabold text-[#1C5D24] dark:text-[#6EE07E] mt-0.5 sm:mt-1 tabular-nums truncate">
              + {formatIdr(metrics.totalIncomeIdr)}
            </div>
            <div className="text-xs sm:text-sm font-bold text-[#9B2226] dark:text-[#FCA5A5] tabular-nums truncate">
              − {formatIdr(metrics.totalExpenseIdr)}
            </div>
            <div className="text-[10px] sm:text-[11px] text-[#57534E] dark:text-[#A4B2A6] mt-0.5 tabular-nums truncate">
              {blockHarvests.length} panen · {blockCash.length} kas
            </div>
          </div>

          <div className="bg-white dark:bg-[#161D17] rounded-xl sm:rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] p-2.5 sm:p-4">
            <div className="text-[10px] sm:text-xs font-bold text-[#57534E] dark:text-[#A4B2A6] uppercase truncate">
              Pipilan 14% KA
            </div>
            <div className="text-sm sm:text-xl font-extrabold text-[#141815] dark:text-[#F1F5F1] mt-0.5 sm:mt-1 tabular-nums truncate">
              {metrics.seasonalDryGrainKg.toLocaleString('id-ID')} kg
            </div>
            <div className="text-[10px] sm:text-[11px] text-[#57534E] dark:text-[#A4B2A6] mt-0.5 tabular-nums truncate">
              <strong className="text-[#141815] dark:text-[#F1F5F1]">{metrics.yieldTonHa.toFixed(2)} t/ha</strong> · KA {metrics.avgMoisturePct.toFixed(1)}%
            </div>
          </div>

          <div className="bg-white dark:bg-[#161D17] rounded-xl sm:rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] p-2.5 sm:p-4">
            <div className="text-[10px] sm:text-xs font-bold text-[#57534E] dark:text-[#A4B2A6] uppercase truncate">
              HPP Kering 14%
            </div>
            <div className="text-sm sm:text-xl font-extrabold text-[#1C5D24] dark:text-[#6EE07E] mt-0.5 sm:mt-1 tabular-nums truncate">
              {formatIdr(metrics.hppPerKgDryIdr)}/kg
            </div>
            <div className="text-[10px] sm:text-[11px] text-[#57534E] dark:text-[#A4B2A6] mt-0.5 tabular-nums truncate">
              Jual {formatIdr(avgSellingPricePerDryKg)}/kg
              {metrics.seasonalDryGrainKg > 0 && (
                <span
                  className={`font-bold ml-1 ${
                    netMarginPerKg >= 0 ? 'text-[#1C5D24] dark:text-[#6EE07E]' : 'text-[#9B2226] dark:text-[#FCA5A5]'
                  }`}
                >
                  ({netMarginPerKg >= 0 ? '+' : ''}{formatIdr(netMarginPerKg)})
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Compact Export & PDF Bar */}
      <SeasonReportActions
        block={block}
        seasonNumber={selectedSeason}
        hstDays={cornPhase.hstDays}
        phaseLabel={cornPhase.phaseLabel}
        metrics={metrics}
        economics={economics}
        seasonHarvests={blockHarvests}
        seasonCashbook={blockCash}
      />

      {/* 3-Tab Segmented Workspace to Eliminate Long Vertical Scrolling */}
      <div
        role="tablist"
        aria-label="Bagian Panen dan Buku Kas"
        className="no-print grid grid-cols-3 bg-white dark:bg-[#161D17] border border-[#D6D2C5] dark:border-[#27332A] rounded-xl p-1 gap-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'riwayat'}
          onClick={() => setActiveSubTab('riwayat')}
          className={`min-h-[42px] px-2 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
            activeSubTab === 'riwayat'
              ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white'
              : 'text-[#57534E] dark:text-[#A4B2A6] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E]'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="sm:hidden">Panen &amp; Kas</span>
          <span className="hidden sm:inline">Riwayat Panen &amp; Buku Kas</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'analisis'}
          onClick={() => setActiveSubTab('analisis')}
          className={`min-h-[42px] px-2 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
            activeSubTab === 'analisis'
              ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white'
              : 'text-[#57534E] dark:text-[#A4B2A6] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E]'
          }`}
        >
          <Scale className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="sm:hidden">BEP &amp; Musim</span>
          <span className="hidden sm:inline">Analisis BEP &amp; Antar-Musim</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'grafik'}
          onClick={() => setActiveSubTab('grafik')}
          className={`min-h-[42px] px-2 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
            activeSubTab === 'grafik'
              ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white'
              : 'text-[#57534E] dark:text-[#A4B2A6] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E]'
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Grafik Rekap</span>
        </button>
      </div>

      {/* Tab 2: Analisis BEP, HPP Pakar & Perbandingan Antar-Musim */}
      {activeSubTab === 'analisis' && (
        <div className="no-print space-y-4 sm:space-y-5">
          <EconomicsBreakEvenCard
            seasonNumber={selectedSeason}
            areaHa={block.area_ha}
            targetYieldTonHa={metrics.targetYieldTonHa}
            actualYieldTonHa={metrics.yieldTonHa}
            economics={economics}
          />

          {farmerMode === 'profesional' && (
            <section className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] p-4 sm:p-5">
              <h2 className="text-sm sm:text-base font-bold text-[#141815] dark:text-[#F1F5F1]">
                Rincian Struktur HPP per kg Pipilan 14% (Mode Pakar)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 mt-3 [&>div]:min-w-0">
                <div className="p-3 rounded-xl bg-[#F4F3EE] dark:bg-[#1C251E] border border-[#E5E2D9] dark:border-[#27332A]">
                  <div className="text-xs text-[#57534E] dark:text-[#A4B2A6]">Benih, Olah Tanah &amp; Pupuk</div>
                  <div className="text-base sm:text-lg font-extrabold text-[#141815] dark:text-[#F1F5F1] tabular-nums mt-0.5 break-words">
                    {formatIdr(hppBreakdown.seedAndFertPerKg)} / kg
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#F4F3EE] dark:bg-[#1C251E] border border-[#E5E2D9] dark:border-[#27332A]">
                  <div className="text-xs text-[#57534E] dark:text-[#A4B2A6]">Panen, Pipil, Jemur &amp; Angkut</div>
                  <div className="text-base sm:text-lg font-extrabold text-[#141815] dark:text-[#F1F5F1] tabular-nums mt-0.5 break-words">
                    {formatIdr(hppBreakdown.harvestDryPerKg)} / kg
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#F4F3EE] dark:bg-[#1C251E] border border-[#E5E2D9] dark:border-[#27332A]">
                  <div className="text-xs text-[#57534E] dark:text-[#A4B2A6]">Penyiangan &amp; Pengendalian OPT</div>
                  <div className="text-base sm:text-lg font-extrabold text-[#141815] dark:text-[#F1F5F1] tabular-nums mt-0.5 break-words">
                    {formatIdr(hppBreakdown.otherPerKg)} / kg
                  </div>
                </div>
              </div>
            </section>
          )}

          <SeasonComparisonCard
            blockName={block.block_name}
            rows={seasonComparisonRows}
            selectedSeason={selectedSeason}
            onSelectSeason={(mt) => setSelectedSeason(mt)}
          />
        </div>
      )}

      {/* Tab 3: Grafik Rekap Otomatis */}
      {activeSubTab === 'grafik' && (
        <div className="no-print">
          <PanenIndicatorCharts monthlyData={monthlyData} />
        </div>
      )}

      {/* Tab 1: Form Kas Manual + Riwayat Panen & Buku Kas */}
      {activeSubTab === 'riwayat' && showCashForm && (
        <form
          onSubmit={handleSaveCash}
          noValidate
          className="no-print bg-white dark:bg-[#161D17] rounded-2xl border border-[#1C5D24] dark:border-[#2C5B35] p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#141815] dark:text-[#F1F5F1]">
              {editingCashId
                ? 'Edit Transaksi Kas Manual'
                : `Tambah Transaksi Kas Manual (MT ${selectedSeason})`}
            </h2>
            <div className="inline-flex bg-[#F4F3EE] dark:bg-[#1C251E] border border-[#E5E2D9] dark:border-[#344438] rounded-lg p-0.5 text-xs font-bold gap-0.5">
              <button
                type="button"
                onClick={() => {
                  setCashType('expense');
                  if (expCategory === 'harvest') setExpCategory('harvest_labor');
                }}
                className={`px-3 py-1.5 rounded-md transition-colors ${
                  cashType === 'expense'
                    ? 'bg-[#9B2226] dark:bg-[#B91C1C] text-white'
                    : 'text-[#57534E] dark:text-[#A4B2A6]'
                }`}
              >
                Pengeluaran
              </button>
              <button
                type="button"
                onClick={() => {
                  setCashType('income');
                  setExpCategory('harvest');
                }}
                className={`px-3 py-1.5 rounded-md transition-colors ${
                  cashType === 'income'
                    ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white'
                    : 'text-[#57534E] dark:text-[#A4B2A6]'
                }`}
              >
                Pemasukan
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 [&>div]:min-w-0">
            <div>
              <label htmlFor="exp-date" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                Tanggal
              </label>
              <input
                id="exp-date"
                type="date"
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
                required
                className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm text-[#141815] dark:text-[#F1F5F1] tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="exp-category" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                Kategori Transaksi
              </label>
              {cashType === 'income' ? (
                <input
                  id="exp-category"
                  type="text"
                  readOnly
                  value="Pemasukan / Penjualan Hasil"
                  className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] text-sm font-medium bg-[#F4F3EE] dark:bg-[#131914] text-[#57534E] dark:text-[#A4B2A6]"
                />
              ) : (
                <>
                  <select
                    id="exp-category"
                    value={isCustomExpCat ? CUSTOM_OPTION_VALUE : expCategory === 'harvest' ? 'maintenance' : expCategory}
                    onChange={(e) => {
                      if (e.target.value === CUSTOM_OPTION_VALUE) {
                        setIsCustomExpCat(true);
                      } else {
                        setIsCustomExpCat(false);
                        setExpCategory(e.target.value as Exclude<CashbookCategory, 'harvest'>);
                      }
                    }}
                    className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] text-sm font-medium bg-white dark:bg-[#1C251E] text-[#141815] dark:text-[#F1F5F1]"
                  >
                    {Object.entries(EXPENSE_CATEGORY_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                    <option value={CUSTOM_OPTION_VALUE}>Lainnya (Input kategori manual)...</option>
                  </select>
                  {isCustomExpCat && (
                    <input
                      id="exp-category-custom"
                      type="text"
                      maxLength={60}
                      placeholder="Contoh: Sewa lahan / BBM pompa / Karung"
                      value={customExpCatLabel}
                      onChange={(e) => setCustomExpCatLabel(e.target.value)}
                      className="mt-2 w-full min-h-[40px] px-3 rounded-lg border border-[#1C5D24]/30 bg-[#F4F3EE] dark:bg-[#131914] text-xs font-semibold text-[#141815] dark:text-[#F1F5F1]"
                    />
                  )}
                </>
              )}
            </div>
            <div>
              <label htmlFor="exp-desc" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                Keterangan
              </label>
              <input
                id="exp-desc"
                type="text"
                placeholder="Mis. Jasa mesin pemipil & karung"
                value={expDesc}
                onChange={(e) => setExpDesc(e.target.value)}
                required
                className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm text-[#141815] dark:text-[#F1F5F1]"
              />
            </div>
            <div>
              <label htmlFor="exp-amount" className="block text-xs font-bold text-[#141815] dark:text-[#F1F5F1] mb-1">
                Nominal (Rp)
              </label>
              <input
                id="exp-amount"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="Contoh: 450000"
                value={expAmount}
                onChange={(e) =>
                  setExpAmount(sanitizeNumericInput(e.target.value, { allowDecimal: true }))
                }
                className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#1C251E] text-sm font-semibold text-[#141815] dark:text-[#F1F5F1] tabular-nums"
              />
            </div>
          </div>

          {expError && (
            <div role="alert" className="p-3 rounded-xl bg-[#FDECEC] dark:bg-[#2E1517] border border-[#9B2226]/30 dark:border-[#7F292E] text-[#9B2226] dark:text-[#FCA5A5] text-sm font-semibold">
              {expError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setEditingCashId(null);
                setShowCashForm(false);
              }}
              className="min-h-[48px] px-4 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] text-sm font-semibold text-[#141815] dark:text-[#F1F5F1] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E]"
            >
              Tutup
            </button>
            <button
              type="submit"
              className="min-h-[48px] px-5 py-2 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] dark:bg-[#237A30] dark:hover:bg-[#2C933B] text-white text-sm font-bold"
            >
              {editingCashId ? 'Simpan Perubahan Kas' : 'Simpan Transaksi'}
            </button>
          </div>
        </form>
      )}

      {/* Two-Column Split on Desktop / Sub-switch on Mobile: Harvest History & Cashbook */}
      {activeSubTab === 'riwayat' && (
        <div className="no-print space-y-3">
          {/* Mobile quick toggle between Riwayat Panen and Buku Kas */}
          <div className="grid grid-cols-2 lg:hidden bg-[#F4F3EE] dark:bg-[#1C251E] border border-[#E5E2D9] dark:border-[#27332A] rounded-xl p-1 gap-1">
            <button
              type="button"
              onClick={() => setMobileLedgerTab('panen')}
              className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-bold tabular-nums transition-colors ${
                mobileLedgerTab === 'panen'
                  ? 'bg-white dark:bg-[#161D17] text-[#1C5D24] dark:text-[#6EE07E] border border-[#D6D2C5] dark:border-[#344438]'
                  : 'text-[#57534E] dark:text-[#A4B2A6]'
              }`}
            >
              Riwayat Panen ({blockHarvests.length})
            </button>
            <button
              type="button"
              onClick={() => setMobileLedgerTab('kas')}
              className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-bold tabular-nums transition-colors ${
                mobileLedgerTab === 'kas'
                  ? 'bg-white dark:bg-[#161D17] text-[#1C5D24] dark:text-[#6EE07E] border border-[#D6D2C5] dark:border-[#344438]'
                  : 'text-[#57534E] dark:text-[#A4B2A6]'
              }`}
            >
              Buku Kas ({blockCash.length})
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
            <section
              className={`${
                mobileLedgerTab === 'panen' ? 'block' : 'hidden lg:block'
              } bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] overflow-hidden`}
            >
              <div className="px-4 py-3 border-b border-[#E5E2D9] dark:border-[#27332A] flex items-center justify-between gap-2">
                <h2 className="text-sm sm:text-base font-bold text-[#141815] dark:text-[#F1F5F1] min-w-0 truncate">
                  Riwayat Panen Jagung (MT {selectedSeason})
                </h2>
                <span className="text-xs font-semibold text-[#57534E] dark:text-[#A4B2A6] tabular-nums shrink-0">
                  {blockHarvests.length} catatan
                </span>
              </div>
          {blockHarvests.length === 0 ? (
            <div className="p-5 text-center text-xs sm:text-sm text-[#57534E] dark:text-[#A4B2A6]">
              Belum ada riwayat panen pada Musim Tanam {selectedSeason}. Tekan &ldquo;Catat Panen&rdquo; untuk memulai.
            </div>
          ) : (
            <div className="divide-y divide-[#E5E2D9] dark:divide-[#27332A] max-h-[420px] sm:max-h-[520px] overflow-y-auto">
              {blockHarvests.map((h) => (
                <div
                  key={h.id}
                  className="px-3.5 sm:px-5 py-2.5 sm:py-3.5 space-y-1.5 sm:space-y-2.5"
                >
                  {/* Tier 1: Weight & Revenue */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 tabular-nums">
                        <span className="text-sm sm:text-base font-extrabold text-[#141815] dark:text-[#F1F5F1]">
                          {h.dry_shelled_14_kg.toLocaleString('id-ID')} kg
                        </span>
                        <span className="text-[10px] sm:text-[11px] font-semibold text-[#57534E] dark:text-[#A4B2A6]">
                          pipilan 14% KA
                        </span>
                      </div>
                      <div className="text-[11px] sm:text-xs text-[#57534E] dark:text-[#A4B2A6] mt-0.5 tabular-nums">
                        Bruto {h.gross_weight_kg.toLocaleString('id-ID')} kg · KA {h.moisture_pct}% ·{' '}
                        {HARVEST_FORM_LABELS[h.harvest_form].split(' (')[0]}
                      </div>
                    </div>

                    <div className="text-right shrink-0 tabular-nums">
                      <div className="text-sm sm:text-base font-extrabold text-[#1C5D24] dark:text-[#6EE07E]">
                        {formatIdr(h.gross_revenue_idr)}
                      </div>
                      <div className="text-[10px] sm:text-[11px] text-[#57534E] dark:text-[#A4B2A6]">
                        @ {formatIdr(h.price_per_kg_idr)}/kg
                      </div>
                    </div>
                  </div>

                  {/* Tier 2: Date/HST + Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F2EFE8] dark:border-[#202B22]">
                    <div className="text-xs font-medium text-[#57534E] dark:text-[#A4B2A6] tabular-nums">
                      {h.date}
                      {h.hst_at_harvest !== null ? ` · ${h.hst_at_harvest} HST` : ''}
                    </div>

                    {(onEditHarvest || onDeleteHarvest) && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {onEditHarvest && (
                          <button
                            type="button"
                            onClick={() => onEditHarvest(h)}
                            aria-label={`Edit panen ${h.date} ${h.gross_weight_kg} kg`}
                            className="min-h-[36px] px-2.5 rounded-lg border border-[#D6D2C5] dark:border-[#344438] bg-[#FAFAF7] dark:bg-[#1C251E] hover:bg-[#F0EFE9] dark:hover:bg-[#243027] text-xs font-bold text-[#141815] dark:text-[#F1F5F1] inline-flex items-center justify-center gap-1.5 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                        )}
                        {onDeleteHarvest && (
                          confirmDeleteHarvestId === h.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteHarvest(h.id);
                                  setConfirmDeleteHarvestId(null);
                                }}
                                className="min-h-[36px] px-2.5 rounded-lg bg-[#9B2226] dark:bg-[#B91C1C] text-white text-xs font-bold"
                              >
                                Yakin Hapus?
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteHarvestId(null)}
                                className="min-h-[36px] px-2.5 rounded-lg border border-[#D6D2C5] dark:border-[#344438] text-xs font-semibold text-[#57534E] dark:text-[#A4B2A6]"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteHarvestId(h.id)}
                              aria-label={`Hapus panen ${h.date} ${h.gross_weight_kg} kg`}
                              className="min-h-[36px] min-w-[36px] px-2 rounded-lg border border-[#E5E2D9] dark:border-[#7F292E] hover:border-[#9B2226] hover:bg-[#FDECEC] dark:hover:bg-[#2E1517] text-[#9B2226] dark:text-[#FCA5A5] inline-flex items-center justify-center transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

            <section
              className={`${
                mobileLedgerTab === 'kas' ? 'block' : 'hidden lg:block'
              } bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] overflow-hidden`}
            >
              <div className="px-4 py-3 border-b border-[#E5E2D9] dark:border-[#27332A] flex items-center justify-between gap-2">
                <h2 className="text-sm sm:text-base font-bold text-[#141815] dark:text-[#F1F5F1] min-w-0 truncate">
                  Buku Kas Usaha Tani (MT {selectedSeason})
                </h2>
                <span className="text-xs font-semibold text-[#57534E] dark:text-[#A4B2A6] tabular-nums shrink-0">
                  {blockCash.length} transaksi
                </span>
              </div>
          {blockCash.length === 0 ? (
            <div className="p-5 text-center text-xs sm:text-sm text-[#57534E] dark:text-[#A4B2A6]">
              Belum ada transaksi kas pada Musim Tanam {selectedSeason}.
            </div>
          ) : (
            <div className="divide-y divide-[#E5E2D9] dark:divide-[#27332A] max-h-[420px] sm:max-h-[520px] overflow-y-auto">
              {blockCash.map((c) => {
                const isLinked = Boolean(c.linked_ref_id);
                return (
                  <div
                    key={c.id}
                    className="px-3.5 sm:px-5 py-2.5 sm:py-3.5 space-y-1.5 sm:space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-start gap-2 min-w-0 flex-1">
                        {c.type === 'income' ? (
                          <ArrowUpRight className="w-4 h-4 text-[#1C5D24] dark:text-[#6EE07E] mt-0.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <ArrowDownRight className="w-4 h-4 text-[#9B2226] dark:text-[#FCA5A5] mt-0.5 shrink-0" aria-hidden="true" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-xs sm:text-sm font-semibold text-[#141815] dark:text-[#F1F5F1] leading-snug break-words">
                            {c.description}
                          </div>
                          <div className="text-[11px] sm:text-xs text-[#57534E] dark:text-[#A4B2A6] mt-0.5 tabular-nums">
                            {c.date} · {c.category === 'harvest' ? 'Penjualan Jagung' : EXPENSE_CATEGORY_LABELS[c.category]}
                            {isLinked ? ' · Otomatis' : ''}
                          </div>
                        </div>
                      </div>

                      <div
                        className={`text-sm font-extrabold tabular-nums shrink-0 text-right ${
                          c.type === 'income' ? 'text-[#1C5D24] dark:text-[#6EE07E]' : 'text-[#9B2226] dark:text-[#FCA5A5]'
                        }`}
                      >
                        {c.type === 'income' ? '+' : '-'} {formatIdr(c.amount_idr)}
                      </div>
                    </div>

                    {!isLinked && (onUpdateCashEntry || onDeleteCashEntry) && (
                      <div className="flex items-center justify-end gap-1.5 pt-1.5 border-t border-[#F2EFE8] dark:border-[#202B22]">
                        {onUpdateCashEntry && (
                          <button
                            type="button"
                            onClick={() => openEditCashForm(c)}
                            aria-label={`Edit transaksi kas ${c.description}`}
                            className="min-h-[34px] px-2.5 rounded-lg border border-[#D6D2C5] dark:border-[#344438] bg-[#FAFAF7] dark:bg-[#1C251E] hover:bg-[#F0EFE9] dark:hover:bg-[#243027] text-xs font-bold text-[#141815] dark:text-[#F1F5F1] inline-flex items-center justify-center gap-1"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                        )}
                        {onDeleteCashEntry && (
                          confirmDeleteCashId === c.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteCashEntry(c.id);
                                  setConfirmDeleteCashId(null);
                                }}
                                className="min-h-[34px] px-2.5 rounded-lg bg-[#9B2226] dark:bg-[#B91C1C] text-white text-xs font-bold"
                              >
                                Hapus?
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteCashId(null)}
                                className="min-h-[34px] px-2.5 rounded-lg border border-[#D6D2C5] dark:border-[#344438] text-xs font-semibold text-[#57534E] dark:text-[#A4B2A6]"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteCashId(c.id)}
                              aria-label={`Hapus transaksi kas ${c.description}`}
                              className="min-h-[34px] min-w-[34px] px-2 rounded-lg border border-[#E5E2D9] dark:border-[#7F292E] hover:border-[#9B2226] hover:bg-[#FDECEC] dark:hover:bg-[#2E1517] text-[#9B2226] dark:text-[#FCA5A5] inline-flex items-center justify-center"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
            </section>
          </div>
        </div>
      )}

      {role === 'farmer_binaan' && onRequestResearcherAccess && (
        <div className="no-print rounded-xl border border-[#E5E2D9] dark:border-[#27332A] bg-white dark:bg-[#161D17] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-[#57534E] dark:text-[#A4B2A6] min-w-0">
            <Lock className="w-3.5 h-3.5 text-[#1C5D24] dark:text-[#6EE07E] shrink-0" aria-hidden="true" />
            <span className="truncate">Data panen &amp; kas hanya terlihat untuk lahan Anda sendiri.</span>
          </div>
          <button
            type="button"
            onClick={onRequestResearcherAccess}
            className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#D6D2C5] dark:border-[#344438] bg-[#F4F3EE] dark:bg-[#1C251E] hover:bg-[#EAE7DE] dark:hover:bg-[#243027] text-xs font-bold text-[#1C5D24] dark:text-[#6EE07E] flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>Akses Peneliti</span>
          </button>
        </div>
      )}
    </div>
  );
};
