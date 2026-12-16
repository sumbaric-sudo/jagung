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

  const openNewExpenseForm = () => {
    setEditingCashId(null);
    setCashType('expense');
    setExpDate(new Date().toISOString().slice(0, 10));
    setExpCategory('harvest_labor');
    setExpDesc('');
    setExpAmount('');
    setExpError('');
    setShowCashForm(true);
  };

  const openEditCashForm = (entry: CashbookEntry) => {
    setEditingCashId(entry.id);
    setCashType(entry.type);
    setExpDate(entry.date);
    setExpCategory(entry.category);
    setExpDesc(entry.description);
    setExpAmount(String(entry.amount_idr));
    setExpError('');
    setShowCashForm(true);
  };

  const handleSaveCash = (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = Number(expAmount);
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

    const finalCategory: CashbookCategory =
      cashType === 'income'
        ? 'harvest'
        : expCategory === 'harvest'
          ? 'maintenance'
          : expCategory;

    if (editingCashId && onUpdateCashEntry) {
      onUpdateCashEntry(editingCashId, {
        date: expDate,
        type: cashType,
        category: finalCategory,
        description: expDesc.trim(),
        amount_idr: Math.round(amountNum),
      });
    } else {
      onAddCashEntry({
        block_id: block.id,
        season_number: selectedSeason,
        date: expDate,
        type: cashType,
        category: finalCategory,
        description: expDesc.trim(),
        amount_idr: Math.round(amountNum),
      });
    }
    setEditingCashId(null);
    setExpDesc('');
    setExpAmount('');
    setExpError('');
    setShowCashForm(false);
  };

  const isProfitPositive = metrics.netMarginIdr >= 0;

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#141815] dark:text-[#F1F5F1]">Panen Jagung &amp; Buku Kas</h1>
          <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A4B2A6] mt-0.5 break-words">
            {block.farmer_name} · {block.block_name} · Musim Tanam {selectedSeason}
            {selectedSeason === activeSeason ? ' (Aktif)' : ' (Arsip)'}
          </p>
        </div>

        <div className="flex flex-wrap items-stretch sm:items-center gap-2 w-full lg:w-auto">
          {availableSeasons.length > 1 && (
            <div className="flex items-center gap-1.5 bg-white dark:bg-[#161D17] border border-[#D6D2C5] dark:border-[#344438] rounded-xl px-3 min-h-[48px] w-full sm:w-auto">
              <Calendar className="w-4 h-4 text-[#1C5D24] dark:text-[#6EE07E] shrink-0" aria-hidden="true" />
              <label htmlFor="panen-season-select" className="sr-only">
                Pilih Musim Tanam
              </label>
              <select
                id="panen-season-select"
                value={selectedSeason}
                onChange={(e) => setSelectedSeason(Number(e.target.value))}
                className="w-full sm:w-auto bg-transparent text-xs sm:text-sm font-bold text-[#141815] dark:text-[#F1F5F1] py-1 focus:outline-none"
              >
                {availableSeasons.map((mt) => (
                  <option key={mt} value={mt} className="bg-white dark:bg-[#1C251E] text-[#141815] dark:text-[#F1F5F1]">
                    MT {mt} {mt === activeSeason ? '(Aktif)' : '(Arsip)'}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="button"
            onClick={() => (showCashForm && !editingCashId ? setShowCashForm(false) : openNewExpenseForm())}
            className="w-full sm:w-auto justify-center min-h-[48px] px-4 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#161D17] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E] text-sm font-bold text-[#141815] dark:text-[#F1F5F1] flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Catat Biaya Usaha Tani</span>
          </button>
          <button
            type="button"
            onClick={onOpenQuickHarvest}
            className="w-full sm:w-auto justify-center min-h-[48px] px-4 py-2 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] dark:bg-[#237A30] dark:hover:bg-[#2C933B] text-white text-sm font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Catat Panen Jagung</span>
          </button>
        </div>
      </div>

      {role === 'farmer_binaan' && onRequestResearcherAccess && (
        <div className="no-print rounded-xl border border-[#E5E2D9] dark:border-[#27332A] bg-white dark:bg-[#161D17] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-start sm:items-center gap-2 text-xs text-[#57534E] dark:text-[#A4B2A6]">
            <Lock className="w-4 h-4 text-[#1C5D24] dark:text-[#6EE07E] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <span>
              <strong className="text-[#141815] dark:text-[#F1F5F1]">Kerahasiaan Terjaga:</strong> Anda hanya melihat catatan panen &amp; kas milik lahan Anda sendiri.
            </span>
          </div>
          <button
            type="button"
            onClick={onRequestResearcherAccess}
            className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#D6D2C5] dark:border-[#344438] bg-[#F4F3EE] dark:bg-[#1C251E] hover:bg-[#EAE7DE] dark:hover:bg-[#243027] text-xs font-bold text-[#1C5D24] dark:text-[#6EE07E] flex items-center gap-1.5 self-start sm:self-auto whitespace-nowrap shrink-0"
          >
            <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Akses Peneliti (Password)</span>
          </button>
        </div>
      )}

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

      {/* Tier 1 Financial Summary */}
      <section aria-label="Ringkasan Keuangan Usaha Tani Jagung" className="no-print space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 [&>div]:min-w-0">
          <div className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] p-4 sm:p-5">
            <div className="text-xs font-bold text-[#57534E] dark:text-[#A4B2A6] uppercase">
              Total Pemasukan (MT {selectedSeason})
            </div>
            <div className="text-xl xl:text-2xl font-extrabold text-[#1C5D24] dark:text-[#6EE07E] mt-1 tabular-nums break-words">
              {formatIdr(metrics.totalIncomeIdr)}
            </div>
            <div className="text-xs text-[#57534E] dark:text-[#A4B2A6] mt-1 tabular-nums">
              {blockHarvests.length} kali penjualan panen jagung
            </div>
          </div>

          <div className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] p-4 sm:p-5">
            <div className="text-xs font-bold text-[#57534E] dark:text-[#A4B2A6] uppercase">
              Total Pengeluaran (MT {selectedSeason})
            </div>
            <div className="text-xl xl:text-2xl font-extrabold text-[#9B2226] dark:text-[#FCA5A5] mt-1 tabular-nums break-words">
              {formatIdr(metrics.totalExpenseIdr)}
            </div>
            <div className="text-xs text-[#57534E] dark:text-[#A4B2A6] mt-1 tabular-nums">
              Benih, pupuk, upah, jemur/pipil &amp; angkut
            </div>
          </div>

          <div
            className={`rounded-2xl border p-4 sm:p-5 ${
              isProfitPositive
                ? 'bg-[#EEF4EA] dark:bg-[#142618] border-[#1C5D24]/40 dark:border-[#2C5B35]'
                : 'bg-[#FDECEC] dark:bg-[#2E1517] border-[#9B2226] dark:border-[#7F292E]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase text-[#141815] dark:text-[#F1F5F1] flex items-center gap-1.5 min-w-0">
                <TrendingUp
                  className={`w-4 h-4 shrink-0 ${
                    isProfitPositive ? 'text-[#1C5D24] dark:text-[#6EE07E]' : 'text-[#9B2226] dark:text-[#FCA5A5]'
                  }`}
                  aria-hidden="true"
                />
                <span>Margin Keuntungan Bersih</span>
              </div>
              <span
                className={`text-[11px] font-extrabold px-2 py-0.5 rounded-md shrink-0 ${
                  isProfitPositive
                    ? 'bg-[#1C5D24] dark:bg-[#237A30] text-white'
                    : 'bg-[#9B2226] dark:bg-[#B91C1C] text-white'
                }`}
              >
                {metrics.netMarginIdr > 0
                  ? 'Untung'
                  : metrics.netMarginIdr < 0
                    ? 'Rugi'
                    : 'Impas'}
              </span>
            </div>

            <div
              className={`text-xl xl:text-2xl font-extrabold mt-1.5 tabular-nums break-words ${
                isProfitPositive ? 'text-[#1C5D24] dark:text-[#6EE07E]' : 'text-[#9B2226] dark:text-[#FCA5A5]'
              }`}
            >
              {formatIdr(metrics.netMarginIdr)}
            </div>

            <div className="text-xs text-[#57534E] dark:text-[#A4B2A6] mt-1 tabular-nums flex flex-wrap items-center justify-between gap-1">
              <span>Otomatis: Pemasukan − Pengeluaran</span>
              {metrics.totalIncomeIdr > 0 && (
                <span className="font-bold text-[#141815] dark:text-[#F1F5F1]">Margin {profitMarginPct.toFixed(1)}%</span>
              )}
            </div>
          </div>
        </div>

        {/* Tier 2 Production & SNI 14% Moisture Unit Cost Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 [&>div]:min-w-0">
          <div className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] p-4 sm:p-5">
            <div className="text-xs font-bold text-[#57534E] dark:text-[#A4B2A6] uppercase">
              Total Hasil Setara Pipilan Kering (KA 14%)
            </div>
            <div className="text-xl xl:text-2xl font-extrabold text-[#141815] dark:text-[#F1F5F1] mt-1 tabular-nums break-words">
              {metrics.seasonalDryGrainKg.toLocaleString('id-ID')} kg
            </div>
            <div className="text-xs text-[#57534E] dark:text-[#A4B2A6] mt-1 tabular-nums">
              Produktivitas petak:{' '}
              <span className="font-bold text-[#141815] dark:text-[#F1F5F1]">{metrics.yieldTonHa.toFixed(2)} ton/ha</span> · Kadar air rata-rata:{' '}
              <span className="font-bold text-[#141815] dark:text-[#F1F5F1]">{metrics.avgMoisturePct.toFixed(1)}%</span>
            </div>
          </div>

          <div className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] p-4 sm:p-5">
            <div className="text-xs font-bold text-[#57534E] dark:text-[#A4B2A6] uppercase">
              HPP per kg Pipilan Kering 14%
            </div>
            <div className="text-xl xl:text-2xl font-extrabold text-[#1C5D24] dark:text-[#6EE07E] mt-1 tabular-nums break-words">
              {formatIdr(metrics.hppPerKgDryIdr)}/kg
            </div>
            <div className="text-xs text-[#57534E] dark:text-[#A4B2A6] mt-1 tabular-nums">
              Nilai jual setara kering:{' '}
              <span className="font-bold text-[#141815] dark:text-[#F1F5F1]">{formatIdr(avgSellingPricePerDryKg)}/kg</span>
              {metrics.seasonalDryGrainKg > 0 && (
                <>
                  {' · '}Margin:{' '}
                  <span
                    className={`font-bold ${
                      netMarginPerKg >= 0 ? 'text-[#1C5D24] dark:text-[#6EE07E]' : 'text-[#9B2226] dark:text-[#FCA5A5]'
                    }`}
                  >
                    {formatIdr(netMarginPerKg)}/kg
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="no-print space-y-6">
        <EconomicsBreakEvenCard
          seasonNumber={selectedSeason}
          areaHa={block.area_ha}
          targetYieldTonHa={metrics.targetYieldTonHa}
          actualYieldTonHa={metrics.yieldTonHa}
          economics={economics}
        />

        <SeasonComparisonCard
          blockName={block.block_name}
          rows={seasonComparisonRows}
          selectedSeason={selectedSeason}
          onSelectSeason={(mt) => setSelectedSeason(mt)}
        />

        <PanenIndicatorCharts monthlyData={monthlyData} />
      </div>

      {farmerMode === 'profesional' && (
        <section className="no-print bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] p-4 sm:p-5">
          <h2 className="text-base font-bold text-[#141815] dark:text-[#F1F5F1]">
            Rincian Struktur HPP per kg Pipilan Kering 14% (Mode Pakar)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3 [&>div]:min-w-0">
            <div className="p-3.5 rounded-xl bg-[#F4F3EE] dark:bg-[#1C251E] border border-[#E5E2D9] dark:border-[#27332A]">
              <div className="text-xs text-[#57534E] dark:text-[#A4B2A6]">Benih, Olah Tanah &amp; Pupuk</div>
              <div className="text-lg font-extrabold text-[#141815] dark:text-[#F1F5F1] tabular-nums mt-0.5 break-words">
                {formatIdr(hppBreakdown.seedAndFertPerKg)} / kg
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F4F3EE] dark:bg-[#1C251E] border border-[#E5E2D9] dark:border-[#27332A]">
              <div className="text-xs text-[#57534E] dark:text-[#A4B2A6]">Panen, Pipil, Jemur &amp; Angkut</div>
              <div className="text-lg font-extrabold text-[#141815] dark:text-[#F1F5F1] tabular-nums mt-0.5 break-words">
                {formatIdr(hppBreakdown.harvestDryPerKg)} / kg
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#F4F3EE] dark:bg-[#1C251E] border border-[#E5E2D9] dark:border-[#27332A]">
              <div className="text-xs text-[#57534E] dark:text-[#A4B2A6]">Penyiangan &amp; Pengendalian OPT</div>
              <div className="text-lg font-extrabold text-[#141815] dark:text-[#F1F5F1] tabular-nums mt-0.5 break-words">
                {formatIdr(hppBreakdown.otherPerKg)} / kg
              </div>
            </div>
          </div>
        </section>
      )}

      {showCashForm && (
        <form
          onSubmit={handleSaveCash}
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
                <select
                  id="exp-category"
                  value={expCategory === 'harvest' ? 'maintenance' : expCategory}
                  onChange={(e) =>
                    setExpCategory(e.target.value as Exclude<CashbookCategory, 'harvest'>)
                  }
                  className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-[#D6D2C5] dark:border-[#344438] text-sm font-medium bg-white dark:bg-[#1C251E] text-[#141815] dark:text-[#F1F5F1]"
                >
                  {Object.entries(EXPENSE_CATEGORY_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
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
                type="number"
                min={1000}
                step={1000}
                placeholder="450000"
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                required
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

      {/* Two-Column Split: Harvest History & Cashbook */}
      <div className="no-print grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
        <section className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-[#E5E2D9] dark:border-[#27332A] flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#141815] dark:text-[#F1F5F1] min-w-0 truncate">
              Riwayat Panen Jagung (MT {selectedSeason})
            </h2>
            <span className="text-xs font-semibold text-[#57534E] dark:text-[#A4B2A6] tabular-nums shrink-0">
              {blockHarvests.length} catatan
            </span>
          </div>
          {blockHarvests.length === 0 ? (
            <div className="p-6 text-center text-sm text-[#57534E] dark:text-[#A4B2A6]">
              Belum ada riwayat panen pada Musim Tanam {selectedSeason}. Tekan &ldquo;Catat Panen Jagung&rdquo; untuk memulai.
            </div>
          ) : (
            <div className="divide-y divide-[#E5E2D9] dark:divide-[#27332A] max-h-[520px] overflow-y-auto">
              {blockHarvests.map((h) => (
                <div
                  key={h.id}
                  className="px-4 sm:px-5 py-3.5 space-y-2.5"
                >
                  {/* Tier 1: Weight & Revenue */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 tabular-nums">
                        <span className="text-base font-extrabold text-[#141815] dark:text-[#F1F5F1]">
                          {h.dry_shelled_14_kg.toLocaleString('id-ID')} kg
                        </span>
                        <span className="text-[11px] font-semibold text-[#57534E] dark:text-[#A4B2A6]">
                          pipilan 14% KA
                        </span>
                      </div>
                      <div className="text-xs text-[#57534E] dark:text-[#A4B2A6] mt-0.5 tabular-nums">
                        Bruto {h.gross_weight_kg.toLocaleString('id-ID')} kg · KA {h.moisture_pct}% ·{' '}
                        {HARVEST_FORM_LABELS[h.harvest_form].split(' (')[0]}
                      </div>
                    </div>

                    <div className="text-right shrink-0 tabular-nums">
                      <div className="text-sm sm:text-base font-extrabold text-[#1C5D24] dark:text-[#6EE07E]">
                        {formatIdr(h.gross_revenue_idr)}
                      </div>
                      <div className="text-[11px] text-[#57534E] dark:text-[#A4B2A6]">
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

        <section className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-[#E5E2D9] dark:border-[#27332A] flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#141815] dark:text-[#F1F5F1] min-w-0 truncate">
              Buku Kas Usaha Tani (MT {selectedSeason})
            </h2>
            <span className="text-xs font-semibold text-[#57534E] dark:text-[#A4B2A6] tabular-nums shrink-0">
              {blockCash.length} transaksi
            </span>
          </div>
          {blockCash.length === 0 ? (
            <div className="p-6 text-center text-sm text-[#57534E] dark:text-[#A4B2A6]">
              Belum ada transaksi kas pada Musim Tanam {selectedSeason}.
            </div>
          ) : (
            <div className="divide-y divide-[#E5E2D9] dark:divide-[#27332A] max-h-[520px] overflow-y-auto">
              {blockCash.map((c) => {
                const isLinked = Boolean(c.linked_ref_id);
                return (
                  <div
                    key={c.id}
                    className="px-4 sm:px-5 py-3.5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        {c.type === 'income' ? (
                          <ArrowUpRight className="w-4 h-4 text-[#1C5D24] dark:text-[#6EE07E] mt-1 shrink-0" aria-hidden="true" />
                        ) : (
                          <ArrowDownRight className="w-4 h-4 text-[#9B2226] dark:text-[#FCA5A5] mt-1 shrink-0" aria-hidden="true" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-[#141815] dark:text-[#F1F5F1] leading-snug break-words">
                            {c.description}
                          </div>
                          <div className="text-xs text-[#57534E] dark:text-[#A4B2A6] mt-0.5 tabular-nums">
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
  );
};
