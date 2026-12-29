import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  AlertOctagon,
  RotateCcw,
  Lock,
  RefreshCw,
  ShieldCheck,
  KeyRound,
  UserCheck,
  UserX,
  ChevronDown,
  ChevronUp,
  Search,
  FileDown,
  Copy,
  Check,
  X,
  SlidersHorizontal,
  LogOut,
  CheckCircle2,
  Clock,
  ShieldX,
} from 'lucide-react';
import type {
  BlockProfile,
  CashbookEntry,
  DiagnosticReport,
  FertilizationLog,
  HarvestLog,
  TreatmentCohort,
} from '../types/agronomy';
import { getVarietyCatalogItem } from '../data/fertilizerKnowledge';
import { BrandEmblem } from './BrandLogo';
import {
  fetchAdminDirectoryUsers,
  fetchUserPrivateEmailsBatch,
  grantCoAdminInFirestore,
  revokeCoAdminInFirestore,
  updateUserAccessStatusInFirestore,
  type AdminDirectoryUser,
  type UserAccessStatus,
} from '../firebase/firestoreSync';
import { auth } from '../firebase/firebaseApp';
import { formatUserFacingFirestoreError } from '../firebase/firestoreErrors';
import {
  aggregateResearchMetrics,
  COHORT_LABELS,
  formatIdr,
  type ResearchBlockRow,
  type ResearchFilter,
} from '../utils/farmMetrics';
import {
  aggregateVarietyPerformance,
  aggregateVillagePerformance,
  buildResearchWhatsAppSummary,
  filterAndSortResearchRows,
  listBlockSeasonNumbers,
  listBlockYears,
  paginateItems,
  type ResearchSortKey,
} from '../utils/researchAnalyticsEngine';
import { VarietyPerformanceCard } from './peneliti/VarietyPerformanceCard';
import { PlotRadarMapCard } from './peneliti/PlotRadarMapCard';
import { downloadResearchReportPdf } from '../utils/pdfReportGenerator';

const PLOT_PAGE_SIZE = 20;
const DIRECTORY_PAGE_SIZE = 25;
const PRINT_MAX_ROWS = 150;
type ResearcherSubTab = 'ringkasan' | 'analitik' | 'petani';

interface ResearcherDashboardViewProps {
  blocks: BlockProfile[];
  harvests: HarvestLog[];
  fertilizations: FertilizationLog[];
  cashbook: CashbookEntry[];
  diagnostics: DiagnosticReport[];
  refreshing?: boolean;
  researcherToken?: string | null;
  currentUserUid?: string;
  isFirebaseAdmin?: boolean;
  onRefreshData?: () => void;
  onInspectBlock: (blockId: string) => void;
  onLockResearcher?: () => void;
  onSignOut?: () => void;
  onNotify?: (message: string) => void;
  onResearcherTokenRotated?: (token: string) => void;
}

function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function buildFilteredResearchCsv(rows: ResearchBlockRow[]): string {
  const headers = [
    'block_id',
    'farmer_name',
    'village_name',
    'farmer_group_code',
    'treatment_cohort',
    'block_name',
    'active_season',
    'area_ha',
    'planting_date',
    'hst_days',
    'phase_label',
    'variety_type',
    'variety_code',
    'variety_name',
    'planting_spacing',
    'soil_type',
    'topography',
    'land_class',
    'seed_status',
    'yield_dry_14_ton_ha',
    'target_yield_ton_ha',
    'avg_moisture_pct',
    'compliance_pct',
    'compliance_n_pct',
    'compliance_p_pct',
    'compliance_k_pct',
    'total_income_idr',
    'total_expense_idr',
    'net_margin_idr',
    'hpp_per_kg_dry_idr',
    'health_status',
  ];

  const lines = rows.map(({ block, hstDays, phaseLabel, landClass, metrics }) => {
    const cultivar = getVarietyCatalogItem(block.variety_code, block.variety_type);
    return [
      block.id,
      block.farmer_name,
      block.village_name,
      block.farmer_group_code,
      block.treatment_cohort,
      block.block_name,
      metrics.activeSeasonNumber,
      block.area_ha,
      block.planting_date,
      hstDays,
      phaseLabel,
      block.variety_type,
      block.variety_code ?? cultivar.code,
      block.variety_name ?? cultivar.name,
      block.planting_spacing,
      block.soil_type,
      block.topography,
      landClass,
      block.seed_status,
      metrics.yieldTonHa,
      metrics.targetYieldTonHa,
      metrics.avgMoisturePct,
      metrics.compliancePct,
      metrics.complianceBreakdown.nPct,
      metrics.complianceBreakdown.pPct,
      metrics.complianceBreakdown.kPct,
      metrics.totalIncomeIdr,
      metrics.totalExpenseIdr,
      metrics.netMarginIdr,
      metrics.hppPerKgDryIdr,
      metrics.healthStatus,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.join(','), ...lines].join('\n');
}

export const ResearcherDashboardView: React.FC<ResearcherDashboardViewProps> = ({
  blocks,
  harvests,
  fertilizations,
  cashbook,
  diagnostics,
  refreshing = false,
  researcherToken = null,
  currentUserUid = '',
  isFirebaseAdmin = false,
  onRefreshData,
  onInspectBlock,
  onLockResearcher,
  onSignOut,
  onNotify,
  onResearcherTokenRotated,
}) => {
  const [villageFilter, setVillageFilter] = useState<string>('ALL');
  const [groupCodeFilter, setGroupCodeFilter] = useState<string>('ALL');
  const [cohortFilter, setCohortFilter] = useState<'ALL' | TreatmentCohort>('ALL');
  const [yearFilter, setYearFilter] = useState<string>('ALL');
  const [seasonFilter, setSeasonFilter] = useState<string>('ALL');
  const [includeArchived, setIncludeArchived] = useState<boolean>(false);
  const [researchSubTab, setResearchSubTab] = useState<ResearcherSubTab>('ringkasan');
  const [plotPage, setPlotPage] = useState<number>(1);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [healthFilter, setHealthFilter] = useState<'ALL' | 'HIJAU' | 'KUNING' | 'MERAH'>('ALL');
  const [sortBy, setSortBy] = useState<ResearchSortKey>('yield_desc');
  const [waCopied, setWaCopied] = useState(false);
  const [pdfDownloaded, setPdfDownloaded] = useState(false);
  const [waFallbackText, setWaFallbackText] = useState<string | null>(null);
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);
  const [showCohorts, setShowCohorts] = useState(true);
  const [showAllOptAlerts, setShowAllOptAlerts] = useState(false);

  // Security & Co-Admin Management state
  const [showSecurityPanel, setShowSecurityPanel] = useState(false);
  const [authServerMode, setAuthServerMode] = useState<
    'env' | 'firestore' | 'claimed' | 'unconfigured' | 'static'
  >('firestore');
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmNewPwd, setConfirmNewPwd] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdFeedback, setPwdFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [directoryUsers, setDirectoryUsers] = useState<AdminDirectoryUser[]>([]);
  const [directoryTruncated, setDirectoryTruncated] = useState(false);
  const [directorySearch, setDirectorySearch] = useState('');
  const [directoryStatusFilter, setDirectoryStatusFilter] = useState<'all' | UserAccessStatus>('all');
  const [directoryPage, setDirectoryPage] = useState(1);
  const [directoryEmailMap, setDirectoryEmailMap] = useState<Record<string, string>>({});
  const [directoryLoading, setDirectoryLoading] = useState(false);
  const [directoryLoadedOnce, setDirectoryLoadedOnce] = useState(false);
  const [directoryError, setDirectoryError] = useState('');
  const [adminMutatingUid, setAdminMutatingUid] = useState<string | null>(null);

  useEffect(() => {
    if (!isFirebaseAdmin || directoryLoadedOnce) return;
    let cancelled = false;
    setDirectoryLoading(true);
    fetchAdminDirectoryUsers()
      .then((res) => {
        if (cancelled) return;
        setDirectoryUsers(res.users);
        setDirectoryTruncated(res.truncated);
        setDirectoryLoadedOnce(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setDirectoryError(
          formatUserFacingFirestoreError(err, 'Gagal memuat daftar pengguna cloud.')
        );
      })
      .finally(() => {
        if (!cancelled) setDirectoryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isFirebaseAdmin, directoryLoadedOnce]);

  useEffect(() => {
    if (!showSecurityPanel) return;
    let cancelled = false;
    const loadAuthStatus = async () => {
      try {
        const headers: Record<string, string> = {};
        if (auth.currentUser) {
          const idToken = await auth.currentUser.getIdToken();
          headers.Authorization = `Bearer ${idToken}`;
        }
        const res = await fetch('/api/researcher-auth/status', { headers });
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) {
          throw new Error('static');
        }
        const data = await res.json();
        if (!cancelled && data?.mode) setAuthServerMode(data.mode);
      } catch {
        if (!cancelled) setAuthServerMode('static');
      }
    };
    void loadAuthStatus();

    if (isFirebaseAdmin && !directoryLoadedOnce) {
      setDirectoryLoading(true);
      setDirectoryError('');
      fetchAdminDirectoryUsers()
        .then((res) => {
          setDirectoryUsers(res.users);
          setDirectoryTruncated(res.truncated);
          setDirectoryLoadedOnce(true);
        })
        .catch((err) => {
          setDirectoryError(
            formatUserFacingFirestoreError(err, 'Gagal memuat daftar pengguna cloud.')
          );
        })
        .finally(() => setDirectoryLoading(false));
    }
  }, [showSecurityPanel, isFirebaseAdmin, directoryLoadedOnce]);

  const handleChangeResearcherPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdFeedback(null);
    if (!researcherToken) {
      setPwdFeedback({ type: 'err', text: 'Sesi peneliti tidak memiliki token aktif.' });
      return;
    }
    if (newPwd.trim().length < 8) {
      setPwdFeedback({ type: 'err', text: 'Password baru minimal 8 karakter.' });
      return;
    }
    if (newPwd !== confirmNewPwd) {
      setPwdFeedback({ type: 'err', text: 'Konfirmasi password baru tidak cocok.' });
      return;
    }
    setPwdSaving(true);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${researcherToken}`,
      };
      if (auth.currentUser) {
        const idToken = await auth.currentUser.getIdToken();
        headers['X-Firebase-Id-Token'] = idToken;
      }
      const res = await fetch('/api/researcher-auth/change-password', {
        method: 'POST',
        headers,
        body: JSON.stringify({ currentPassword: currentPwd, newPassword: newPwd }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPwdFeedback({ type: 'err', text: data?.error || 'Gagal mengganti password peneliti.' });
        return;
      }
      if (typeof data?.token === 'string' && data.token) {
        onResearcherTokenRotated?.(data.token);
      }
      setCurrentPwd('');
      setNewPwd('');
      setConfirmNewPwd('');
      setPwdFeedback({
        type: 'ok',
        text: 'Password peneliti diperbarui di Cloud Firestore. Seluruh sesi lama di perangkat lain otomatis kedaluwarsa.',
      });
      onNotify?.('Password peneliti diperbarui di Cloud Firestore.');
    } catch {
      setPwdFeedback({ type: 'err', text: 'Gagal menghubungi server autentikasi.' });
    } finally {
      setPwdSaving(false);
    }
  };

  const handleToggleCoAdmin = async (target: AdminDirectoryUser, grant: boolean) => {
    setAdminMutatingUid(target.uid);
    setDirectoryError('');
    try {
      if (grant) {
        let resolvedEmail = target.email || directoryEmailMap[target.uid] || '';
        if (!resolvedEmail) {
          const fetched = await fetchUserPrivateEmailsBatch([target.uid]);
          resolvedEmail = fetched[target.uid] || '';
          if (resolvedEmail) {
            setDirectoryEmailMap((prev) => ({ ...prev, [target.uid]: resolvedEmail }));
          }
        }
        await grantCoAdminInFirestore(target.uid, resolvedEmail, currentUserUid || 'owner');
        onNotify?.(`Akses Co-Admin diberikan kepada ${target.displayName}.`);
      } else {
        await revokeCoAdminInFirestore(target.uid);
        onNotify?.(`Akses Co-Admin dicabut dari ${target.displayName}.`);
      }
      const updated = await fetchAdminDirectoryUsers();
      setDirectoryUsers(updated.users);
      setDirectoryTruncated(updated.truncated);
    } catch (err) {
      const asError = err instanceof Error ? err : new Error(String(err));
      setDirectoryError(
        formatUserFacingFirestoreError(asError, 'Gagal memperbarui izin Co-Admin di Firestore.')
      );
    } finally {
      setAdminMutatingUid(null);
    }
  };

  const handleUpdateAccessStatus = async (
    target: AdminDirectoryUser,
    nextStatus: UserAccessStatus
  ) => {
    setAdminMutatingUid(target.uid);
    setDirectoryError('');
    try {
      await updateUserAccessStatusInFirestore(target.uid, nextStatus);
      const label =
        nextStatus === 'approved'
          ? `Akun ${target.displayName} disetujui dan kini dapat menggunakan aplikasi.`
          : nextStatus === 'rejected'
            ? `Akses akun ${target.displayName} ditolak/dicabut.`
            : `Status akun ${target.displayName} dikembalikan ke menunggu persetujuan.`;
      onNotify?.(label);
      const updated = await fetchAdminDirectoryUsers();
      setDirectoryUsers(updated.users);
      setDirectoryTruncated(updated.truncated);
      setDirectoryLoadedOnce(true);
    } catch (err) {
      const asError = err instanceof Error ? err : new Error(String(err));
      setDirectoryError(
        formatUserFacingFirestoreError(asError, 'Gagal memperbarui status izin pengguna di Firestore.')
      );
    } finally {
      setAdminMutatingUid(null);
    }
  };

  const directoryStatusCounts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const u of directoryUsers) {
      if (u.isAdmin || u.accessStatus === 'approved') approved += 1;
      else if (u.accessStatus === 'rejected') rejected += 1;
      else pending += 1;
    }
    return { total: directoryUsers.length, pending, approved, rejected };
  }, [directoryUsers]);

  const filteredDirectoryUsers = useMemo(() => {
    const q = directorySearch.trim().toLowerCase();
    return directoryUsers.filter((u) => {
      if (directoryStatusFilter !== 'all') {
        const effectiveStatus: UserAccessStatus = u.isAdmin ? 'approved' : u.accessStatus;
        if (effectiveStatus !== directoryStatusFilter) return false;
      }
      if (!q) return true;
      const resolvedEmail = (directoryEmailMap[u.uid] || u.email || '').toLowerCase();
      return (
        u.displayName.toLowerCase().includes(q) ||
        resolvedEmail.includes(q) ||
        u.uid.toLowerCase().includes(q)
      );
    });
  }, [directoryUsers, directorySearch, directoryStatusFilter, directoryEmailMap]);

  useEffect(() => {
    setDirectoryPage(1);
  }, [directorySearch, directoryStatusFilter, directoryUsers.length]);

  const pagedDirectoryUsers = useMemo(
    () => paginateItems(filteredDirectoryUsers, directoryPage, DIRECTORY_PAGE_SIZE),
    [filteredDirectoryUsers, directoryPage]
  );

  useEffect(() => {
    if (!showSecurityPanel || !isFirebaseAdmin) return;
    const missingUids = pagedDirectoryUsers.items
      .filter((u) => !u.email && !(u.uid in directoryEmailMap))
      .map((u) => u.uid);
    if (missingUids.length === 0) return;

    let cancelled = false;
    void fetchUserPrivateEmailsBatch(missingUids)
      .then((batch) => {
        if (cancelled) return;
        setDirectoryEmailMap((prev) => ({ ...prev, ...batch }));
      })
      .catch(() => {
        // Non-fatal: UID stays visible as fallback
      });
    return () => {
      cancelled = true;
    };
  }, [showSecurityPanel, isFirebaseAdmin, pagedDirectoryUsers.items, directoryEmailMap]);

  const archivedCount = useMemo(
    () => blocks.filter((b) => Boolean(b.archived)).length,
    [blocks]
  );

  const scopedBlocks = useMemo(
    () => (includeArchived ? blocks : blocks.filter((b) => !b.archived)),
    [blocks, includeArchived]
  );

  const villageOptions = useMemo(
    () => Array.from(new Set(scopedBlocks.map((b) => b.village_name))).sort(),
    [scopedBlocks]
  );

  const groupCodeOptions = useMemo(
    () => Array.from(new Set(scopedBlocks.map((b) => b.farmer_group_code))).sort(),
    [scopedBlocks]
  );

  const yearOptions = useMemo(() => listBlockYears(scopedBlocks), [scopedBlocks]);
  const seasonOptions = useMemo(() => listBlockSeasonNumbers(scopedBlocks), [scopedBlocks]);

  const parsedSeasonFilter =
    seasonFilter !== 'ALL' && Number.isFinite(Number(seasonFilter))
      ? Number(seasonFilter)
      : undefined;

  const filter: ResearchFilter = {
    village_name: villageFilter,
    farmer_group_code: groupCodeFilter,
    treatment_cohort: cohortFilter,
    planting_year: yearFilter,
    season_number: parsedSeasonFilter,
  };

  const agg = useMemo(
    () =>
      aggregateResearchMetrics(
        scopedBlocks,
        harvests,
        fertilizations,
        cashbook,
        diagnostics,
        filter
      ),
    [
      scopedBlocks,
      harvests,
      fertilizations,
      cashbook,
      diagnostics,
      villageFilter,
      groupCodeFilter,
      cohortFilter,
      yearFilter,
      seasonFilter,
    ]
  );

  const varietyStats = useMemo(() => aggregateVarietyPerformance(agg.rows), [agg.rows]);
  const villageStats = useMemo(() => aggregateVillagePerformance(agg.rows), [agg.rows]);
  const displayedRows = useMemo(
    () =>
      filterAndSortResearchRows(agg.rows, {
        searchQuery,
        healthStatus: healthFilter,
        sortBy,
      }),
    [agg.rows, searchQuery, healthFilter, sortBy]
  );

  const pagedPlots = useMemo(
    () => paginateItems(displayedRows, plotPage, PLOT_PAGE_SIZE),
    [displayedRows, plotPage]
  );

  useEffect(() => {
    setPlotPage(1);
  }, [
    displayedRows.length,
    villageFilter,
    groupCodeFilter,
    cohortFilter,
    yearFilter,
    seasonFilter,
    healthFilter,
    searchQuery,
    sortBy,
  ]);

  const scopeLabel = useMemo(() => {
    const parts: string[] = [];
    if (yearFilter !== 'ALL') parts.push(`Tahun ${yearFilter}`);
    if (seasonFilter !== 'ALL') parts.push(`MT ${seasonFilter}`);
    if (villageFilter !== 'ALL') parts.push(villageFilter);
    if (groupCodeFilter !== 'ALL') parts.push(groupCodeFilter);
    if (cohortFilter !== 'ALL') parts.push(COHORT_LABELS[cohortFilter]);
    return parts.length > 0 ? parts.join(' · ') : 'Semua Tahun, Wilayah & Perlakuan';
  }, [yearFilter, seasonFilter, villageFilter, groupCodeFilter, cohortFilter]);

  const handleDownloadCsv = () => {
    const csvContent = buildFilteredResearchCsv(displayedRows);
    const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `dataset_penelitian_jagung_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopyResearchWa = async () => {
    const summary = buildResearchWhatsAppSummary(agg, varietyStats, scopeLabel);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(summary);
        setWaCopied(true);
        setWaFallbackText(null);
        setTimeout(() => setWaCopied(false), 3000);
        return;
      }
      setWaFallbackText(summary);
    } catch {
      setWaFallbackText(summary);
    }
  };

  const handleDownloadResearchPdf = () => {
    const res = downloadResearchReportPdf({
      agg,
      displayedRows,
      varietyStats,
      scopeLabel,
    });
    if (res.ok) {
      setPdfDownloaded(true);
      onNotify?.(`PDF laporan penelitian terunduh: ${res.filename}`);
      setTimeout(() => setPdfDownloaded(false), 3500);
    } else {
      onNotify?.(res.error);
    }
  };

  const handleResetFilters = () => {
    setYearFilter('ALL');
    setSeasonFilter('ALL');
    setVillageFilter('ALL');
    setGroupCodeFilter('ALL');
    setCohortFilter('ALL');
    setSearchQuery('');
    setHealthFilter('ALL');
    setSortBy('yield_desc');
  };

  const activeFilterCount =
    (yearFilter !== 'ALL' ? 1 : 0) +
    (seasonFilter !== 'ALL' ? 1 : 0) +
    (villageFilter !== 'ALL' ? 1 : 0) +
    (groupCodeFilter !== 'ALL' ? 1 : 0) +
    (cohortFilter !== 'ALL' ? 1 : 0) +
    (includeArchived ? 1 : 0);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Dedicated Print-Only Research Report */}
      <article className="hidden print:block bg-tp-surface text-tp-ink p-2 space-y-4">
        <div className="border-b-2 border-tp-primary pb-2.5 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandEmblem size="lg" framed={false} />
            <div>
              <h1 className="text-lg font-extrabold text-tp-primary-text">
                LAPORAN MONITORING PENELITIAN &amp; PENGABDIAN JAGUNG
              </h1>
              <p className="text-xs text-tp-muted">
                Jagung Pintar (Budidaya Jagung Presisi) · Cakupan: {scopeLabel} · Dicetak {new Date().toISOString().slice(0, 10)}
              </p>
            </div>
          </div>
          <div className="text-right text-xs font-mono">
            <div>{agg.totalFarmers} petak ({agg.totalAreaHa} ha)</div>
            <div>OPT Kritis: {agg.criticalOptCasesCount} kasus</div>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2 text-xs">
          <div className="border border-tp-border-strong rounded-lg p-2">
            <div className="text-tp-muted">Rata-rata Pipilan 14%</div>
            <div className="font-bold font-mono">{agg.avgYieldTonHa.toFixed(2)} t/ha</div>
          </div>
          <div className="border border-tp-border-strong rounded-lg p-2">
            <div className="text-tp-muted">Rata-rata Kadar Air</div>
            <div className="font-bold font-mono">
              {agg.avgMoisturePct > 0 ? `${agg.avgMoisturePct.toFixed(1)}%` : '—'}
            </div>
          </div>
          <div className="border border-tp-border-strong rounded-lg p-2">
            <div className="text-tp-muted">Kepatuhan Hara N-P-K</div>
            <div className="font-bold font-mono">{agg.avgCompliancePct}%</div>
          </div>
          <div className="border border-tp-border-strong rounded-lg p-2">
            <div className="text-tp-muted">Kasus OPT Kritis</div>
            <div className="font-bold font-mono">{agg.criticalOptCasesCount} kasus</div>
          </div>
        </div>

        {varietyStats.length > 0 && (
          <div className="space-y-1">
            <h2 className="text-xs font-bold uppercase">Ringkasan Kinerja Varietas</h2>
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-y border-[#141815] text-left">
                  <th className="py-1 pr-2">Varietas</th>
                  <th className="py-1 px-2 text-right">Petak / Ha</th>
                  <th className="py-1 px-2 text-right">Hasil 14%</th>
                  <th className="py-1 px-2 text-right">Kepatuhan</th>
                  <th className="py-1 pl-2 text-right">Margin / Ha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-tp-border">
                {varietyStats.map((v) => (
                  <tr key={v.varietyKey}>
                    <td className="py-1 pr-2 font-semibold">{v.varietyName}</td>
                    <td className="py-1 px-2 text-right font-mono">
                      {v.plotCount} · {v.totalAreaHa} ha
                    </td>
                    <td className="py-1 px-2 text-right font-mono">{v.avgYieldTonHa.toFixed(2)} t/ha</td>
                    <td className="py-1 px-2 text-right font-mono">{v.avgCompliancePct}%</td>
                    <td className="py-1 pl-2 text-right font-mono">{formatIdr(v.avgNetMarginPerHaIdr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="space-y-1">
          <h2 className="text-xs font-bold uppercase">
            Daftar Evaluasi Petak ({displayedRows.length} petak
            {displayedRows.length > PRINT_MAX_ROWS ? `, dicetak ${PRINT_MAX_ROWS} teratas` : ''})
          </h2>
          <table className="w-full border-collapse text-[11px]">
            <thead>
              <tr className="border-y border-[#141815] text-left">
                <th className="py-1 pr-2">Petani / Petak</th>
                <th className="py-1 px-1.5">Desa</th>
                <th className="py-1 px-1.5">Varietas</th>
                <th className="py-1 px-1.5 text-right">Hasil 14%</th>
                <th className="py-1 px-1.5 text-right">Kepatuhan</th>
                <th className="py-1 pl-1.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-tp-border">
              {displayedRows.slice(0, PRINT_MAX_ROWS).map(({ block, metrics, healthLabel }) => (
                <tr key={block.id}>
                  <td className="py-1 pr-2 font-semibold">
                    {block.farmer_name} ({block.block_name} · MT {metrics.activeSeasonNumber})
                  </td>
                  <td className="py-1 px-1.5">{block.village_name}</td>
                  <td className="py-1 px-1.5">{block.variety_name || block.variety_type}</td>
                  <td className="py-1 px-1.5 text-right font-mono">{metrics.yieldTonHa.toFixed(1)} t/ha</td>
                  <td className="py-1 px-1.5 text-right font-mono">{metrics.compliancePct}%</td>
                  <td className="py-1 pl-1.5">{metrics.healthStatus} · {healthLabel}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {displayedRows.length > PRINT_MAX_ROWS && (
            <p className="text-[10px] text-tp-muted pt-1">
              Menampilkan {PRINT_MAX_ROWS} dari {displayedRows.length} petak teratas untuk menjaga kecepatan cetak. Unduh file .CSV untuk seluruh dataset.
            </p>
          )}
        </div>
      </article>

      {/* Header & Compact Action Toolbar */}
      <div className="no-print flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl font-extrabold text-tp-ink tracking-tight break-words leading-tight">
            Dasbor Monitoring Penelitian &amp; Pengabdian Jagung
          </h1>
          <p className="text-xs sm:text-sm text-tp-muted mt-0.5 leading-snug">
            Kepatuhan pupuk Balitsereal, produktivitas Pipilan 14% KA, kadar air panen, dan radar OPT lintas kelompok binaan
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full lg:w-auto shrink-0">
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 sm:gap-2">
            {onRefreshData && (
              <button
                type="button"
                onClick={onRefreshData}
                disabled={refreshing}
                className="min-h-[40px] sm:min-h-[42px] px-3 py-1.5 rounded-xl border border-tp-border-strong bg-tp-surface hover:bg-tp-note-hover text-tp-ink text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-60 transition-colors"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 shrink-0 ${refreshing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{refreshing ? 'Memuat...' : 'Muat Ulang'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleDownloadResearchPdf}
              disabled={agg.rows.length === 0}
              className="min-h-[40px] sm:min-h-[42px] px-3 py-1.5 rounded-xl border border-tp-primary-border bg-tp-primary-soft hover:bg-tp-primary-soft-hover disabled:opacity-50 text-tp-primary-text text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
            >
              {pdfDownloaded ? (
                <>
                  <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>PDF Terunduh</span>
                </>
              ) : (
                <>
                  <FileDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Unduh PDF</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleCopyResearchWa}
              disabled={agg.rows.length === 0}
              className="min-h-[40px] sm:min-h-[42px] px-3 py-1.5 rounded-xl border border-tp-border-strong bg-tp-surface hover:bg-tp-note-hover disabled:opacity-50 text-tp-ink text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
            >
              {waCopied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-tp-primary-text shrink-0" aria-hidden="true" />
                  <span className="text-tp-primary-text">Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-tp-primary-text shrink-0" aria-hidden="true" />
                  <span>Rekap WA</span>
                </>
              )}
            </button>
            {(onLockResearcher || onSignOut) && (
              <div className="col-span-2 sm:col-span-1 grid grid-cols-2 sm:flex items-center gap-1.5 sm:gap-2">
                {onLockResearcher && (
                  <button
                    type="button"
                    onClick={onLockResearcher}
                    className="min-h-[40px] sm:min-h-[42px] px-3 py-1.5 rounded-xl border border-tp-danger-border bg-tp-danger-soft hover:bg-tp-danger-soft/80 text-tp-danger-text text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Kunci</span>
                  </button>
                )}
                {onSignOut && (
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="min-h-[40px] sm:min-h-[42px] px-3 py-1.5 rounded-xl border border-tp-border-strong bg-tp-surface hover:bg-tp-note-hover text-tp-ink text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Keluar</span>
                  </button>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={displayedRows.length === 0}
            className="w-full sm:w-auto min-h-[40px] sm:min-h-[42px] px-3.5 py-1.5 rounded-xl bg-tp-primary hover:bg-tp-primary-hover disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Unduh Dataset (.CSV)</span>
          </button>
        </div>
      </div>

      {waFallbackText && (
        <div className="no-print rounded-2xl border border-tp-border-strong bg-tp-surface p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-tp-ink">
              Salin rekap riset berikut untuk WhatsApp:
            </span>
            <button
              type="button"
              onClick={() => setWaFallbackText(null)}
              aria-label="Tutup pratinjau rekap WA"
              className="p-1 text-tp-muted hover:text-tp-ink"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <textarea
            readOnly
            rows={7}
            value={waFallbackText}
            onFocus={(e) => e.currentTarget.select()}
            className="w-full rounded-xl border border-tp-border-strong bg-tp-note p-2.5 text-xs font-mono text-tp-ink"
          />
        </div>
      )}

      {/* Filter Bar — Collapsible on Mobile/Tablet, Always Visible on Desktop */}
      <section
        aria-label="Filter Variabel Penelitian"
        className="no-print bg-tp-surface rounded-2xl border border-tp-border overflow-hidden"
      >
        <div className="lg:hidden px-3.5 py-2.5 flex items-center justify-between gap-2 bg-tp-note">
          <button
            type="button"
            onClick={() => setShowFiltersMobile((v) => !v)}
            aria-expanded={showFiltersMobile}
            className="flex-1 min-w-0 flex items-center gap-2 text-left min-h-[36px]"
          >
            <SlidersHorizontal className="w-4 h-4 text-tp-primary-text shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-tp-ink truncate">
                Filter Riset{activeFilterCount > 0 ? ` (${activeFilterCount} aktif)` : ''}
              </div>
              <div className="text-[11px] text-tp-muted truncate">
                {scopeLabel}
              </div>
            </div>
            {showFiltersMobile ? (
              <ChevronUp className="w-4 h-4 text-tp-muted shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4 text-tp-muted shrink-0" aria-hidden="true" />
            )}
          </button>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="min-h-[34px] px-2.5 py-1 rounded-lg border border-tp-border-strong bg-tp-surface text-[11px] font-bold text-tp-primary-text shrink-0"
            >
              Reset
            </button>
          )}
        </div>

        <div
          className={`${
            showFiltersMobile ? 'grid' : 'hidden'
          } lg:grid p-3.5 sm:p-4 border-t lg:border-t-0 border-tp-border grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end [&>div]:min-w-0`}
        >
          <div>
            <label htmlFor="res-year" className="block text-[11px] font-bold text-tp-ink mb-1">
              Tahun Tanam
            </label>
            <select
              id="res-year"
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-xs sm:text-sm font-semibold text-tp-ink"
            >
              <option value="ALL">Semua Tahun ({yearOptions.length})</option>
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  Tahun {y}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="res-season" className="block text-[11px] font-bold text-tp-ink mb-1">
              Musim Tanam
            </label>
            <select
              id="res-season"
              value={seasonFilter}
              onChange={(e) => setSeasonFilter(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-xs sm:text-sm font-semibold text-tp-ink"
            >
              <option value="ALL">Semua MT ({seasonOptions.length})</option>
              {seasonOptions.map((s) => (
                <option key={s} value={String(s)}>
                  Musim Tanam {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="res-village" className="block text-[11px] font-bold text-tp-ink mb-1">
              Filter Desa
            </label>
            <select
              id="res-village"
              value={villageFilter}
              onChange={(e) => setVillageFilter(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-xs sm:text-sm font-semibold text-tp-ink"
            >
              <option value="ALL">Semua Desa ({villageOptions.length})</option>
              {villageOptions.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="res-group" className="block text-[11px] font-bold text-tp-ink mb-1">
              Kelompok Tani
            </label>
            <select
              id="res-group"
              value={groupCodeFilter}
              onChange={(e) => setGroupCodeFilter(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-xs sm:text-sm font-semibold text-tp-ink"
            >
              <option value="ALL">Semua Kelompok ({groupCodeOptions.length})</option>
              {groupCodeOptions.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="res-cohort" className="block text-[11px] font-bold text-tp-ink mb-1">
              Perlakuan
            </label>
            <select
              id="res-cohort"
              value={cohortFilter}
              onChange={(e) => setCohortFilter(e.target.value as 'ALL' | TreatmentCohort)}
              className="w-full min-h-[42px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-xs sm:text-sm font-semibold text-tp-ink"
            >
              <option value="ALL">Semua Perlakuan</option>
              <option value="PERLAKUAN_BUDIDAYA_TERPADU">
                {COHORT_LABELS.PERLAKUAN_BUDIDAYA_TERPADU}
              </option>
              <option value="DEMPLOT_PENDAMPINGAN">
                {COHORT_LABELS.DEMPLOT_PENDAMPINGAN}
              </option>
              <option value="BLOK_KONTROL_SWADAYA">
                {COHORT_LABELS.BLOK_KONTROL_SWADAYA}
              </option>
            </select>
          </div>

          <button
            type="button"
            onClick={handleResetFilters}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-tp-border-strong bg-tp-note hover:bg-tp-border/60 text-xs sm:text-sm font-bold text-tp-ink flex items-center justify-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Reset</span>
          </button>

          {archivedCount > 0 && (
            <div className="sm:col-span-2 lg:col-span-6 pt-2 border-t border-tp-border flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-tp-muted cursor-pointer select-none min-h-[32px]">
                <input
                  type="checkbox"
                  checked={includeArchived}
                  onChange={(e) => setIncludeArchived(e.target.checked)}
                  className="w-4 h-4 accent-tp-primary-text rounded shrink-0"
                />
                <span>
                  Sertakan Petak Diarsipkan ({archivedCount} petak) dalam agregasi &amp; ekspor CSV
                </span>
              </label>
            </div>
          )}
        </div>
      </section>

      {/* Researcher Workspace Sub-Tabs — Compact Multi-Year & 1,000+ Plot Navigation */}
      <nav
        aria-label="Navigasi Bagian Dasbor Peneliti"
        className="no-print grid grid-cols-3 bg-tp-surface border border-tp-border rounded-2xl p-1 gap-1"
      >
        <button
          type="button"
          onClick={() => setResearchSubTab('ringkasan')}
          className={`min-h-[40px] px-1.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-colors flex items-center justify-center gap-1 ${
            researchSubTab === 'ringkasan'
              ? 'bg-tp-primary text-white'
              : 'text-tp-muted hover:bg-tp-note'
          }`}
        >
          <span className="sm:hidden">Ringkasan</span>
          <span className="hidden sm:inline truncate">Ringkasan &amp; Perlakuan</span>
          {agg.criticalOptCasesCount > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-extrabold tabular-nums shrink-0 ${
                researchSubTab === 'ringkasan'
                  ? 'bg-white/20 text-white'
                  : 'bg-tp-danger-soft text-tp-danger-text'
              }`}
            >
              {agg.criticalOptCasesCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setResearchSubTab('analitik')}
          className={`min-h-[40px] px-1.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-colors flex items-center justify-center gap-1 ${
            researchSubTab === 'analitik'
              ? 'bg-tp-primary text-white'
              : 'text-tp-muted hover:bg-tp-note'
          }`}
        >
          <span className="sm:hidden">Peta &amp; Varietas</span>
          <span className="hidden sm:inline truncate">Varietas &amp; Peta Radar</span>
        </button>

        <button
          type="button"
          onClick={() => setResearchSubTab('petani')}
          className={`min-h-[40px] px-1.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-colors flex items-center justify-center gap-1 ${
            researchSubTab === 'petani'
              ? 'bg-tp-primary text-white'
              : 'text-tp-muted hover:bg-tp-note'
          }`}
        >
          <span className="sm:hidden">Petani</span>
          <span className="hidden sm:inline truncate">Petani &amp; Petak</span>
          <span
            className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-extrabold tabular-nums shrink-0 ${
              researchSubTab === 'petani'
                ? 'bg-white/20 text-white'
                : 'bg-tp-primary-soft text-tp-primary-text'
            }`}
          >
            {agg.totalFarmers}
          </span>
        </button>
      </nav>

      {researchSubTab === 'ringkasan' && (
        <>
          {/* Program Aggregation KPI Cards — Compact 2-Column Mobile Grid */}
          <section
            aria-label="Kartu Agregasi Program Pengabdian"
            className="no-print grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 [&>div]:min-w-0"
          >
        <div className="bg-tp-surface rounded-2xl border border-tp-border p-3 sm:p-4">
          <div className="text-[10px] sm:text-[11px] font-bold text-tp-muted uppercase tracking-wide">
            Petani &amp; Luas
          </div>
          <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
            <span className="font-mono text-xl sm:text-2xl font-extrabold text-tp-primary-text tabular-nums">
              {agg.totalFarmers}
            </span>
            <span className="text-[11px] sm:text-xs font-semibold text-tp-muted">petak</span>
          </div>
          <div className="mt-1 text-[11px] text-tp-muted tabular-nums">
            Luas: <strong className="text-tp-ink">{agg.totalAreaHa} ha</strong>
          </div>
        </div>

        <div className="bg-tp-surface rounded-2xl border border-tp-border p-3 sm:p-4">
          <div className="text-[10px] sm:text-[11px] font-bold text-tp-muted uppercase tracking-wide">
            Pipilan 14% KA
          </div>
          <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
            <span className="font-mono text-xl sm:text-2xl font-extrabold text-tp-ink tabular-nums">
              {agg.avgYieldTonHa.toFixed(1)}
            </span>
            <span className="text-[11px] sm:text-xs font-semibold text-tp-muted">t/ha</span>
          </div>
          <div className="mt-1 text-[11px] text-tp-muted tabular-nums">
            KA rata-rata:{' '}
            <strong className="text-tp-ink">
              {agg.avgMoisturePct > 0 ? `${agg.avgMoisturePct.toFixed(1)}%` : '—'}
            </strong>
          </div>
        </div>

        <div className="bg-tp-surface rounded-2xl border border-tp-border p-3 sm:p-4">
          <div className="text-[10px] sm:text-[11px] font-bold text-tp-muted uppercase tracking-wide">
            Kepatuhan Pupuk
          </div>
          <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
            <span className="font-mono text-xl sm:text-2xl font-extrabold text-tp-primary-text tabular-nums">
              {agg.avgCompliancePct}%
            </span>
            <span className="text-[11px] sm:text-xs font-semibold text-tp-muted">dosis</span>
          </div>
          <div className="mt-2 w-full h-2 bg-tp-border rounded-full overflow-hidden">
            <div
              className="h-full bg-tp-primary rounded-full"
              style={{ width: `${agg.avgCompliancePct}%` }}
            />
          </div>
        </div>

        <div
          className={`rounded-2xl border p-3 sm:p-4 ${
            agg.criticalOptCasesCount > 0
              ? 'bg-tp-danger-soft border-tp-danger-border text-tp-danger-text'
              : 'bg-tp-surface border-tp-border text-tp-primary-text'
          }`}
        >
          <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wide">OPT Kritis</div>
          <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
            <span className="font-mono text-xl sm:text-2xl font-extrabold tabular-nums">
              {agg.criticalOptCasesCount}
            </span>
            <span className="text-[11px] sm:text-xs font-semibold">kasus</span>
          </div>
          <div className="mt-1 text-[11px] font-medium leading-tight">
            {agg.criticalOptCasesCount > 0
              ? 'Perlu tindakan PHT lintas desa'
              : 'Nihil kasus kritis pada filter'}
          </div>
        </div>
      </section>

      {/* Cohort Comparison Strip — Collapsible on Mobile */}
      <section className="no-print bg-tp-surface rounded-2xl border border-tp-border overflow-hidden">
        <button
          type="button"
          onClick={() => setShowCohorts((v) => !v)}
          aria-expanded={showCohorts}
          className="w-full px-3.5 sm:px-5 py-3 sm:py-3.5 flex items-center justify-between gap-2.5 bg-tp-note hover:bg-tp-note text-left transition-colors"
        >
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-bold text-tp-ink leading-snug">
              Perbandingan Kelompok Perlakuan Riset
            </h2>
            <p className="text-[11px] sm:text-xs text-tp-muted mt-0.5 tabular-nums truncate">
              {agg.cohortSummaries
                .map((cs) => `${cs.label.split(' ')[0]}: ${cs.blockCount} pt (${cs.avgYieldTonHa.toFixed(1)} t/ha)`)
                .join(' · ')}
            </p>
          </div>
          {showCohorts ? (
            <ChevronUp className="w-5 h-5 text-tp-muted shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-5 h-5 text-tp-muted shrink-0" aria-hidden="true" />
          )}
        </button>

        {showCohorts && (
          <div className="p-3.5 sm:p-4 border-t border-tp-border grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-3 [&>div]:min-w-0">
            {agg.cohortSummaries.map((cs) => (
              <div
                key={cs.cohort}
                className="p-3 sm:p-3.5 rounded-xl bg-tp-note border border-tp-border space-y-2"
              >
                <div className="text-xs sm:text-sm font-extrabold text-tp-primary-text break-words">
                  {cs.label}
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px] tabular-nums [&>div]:min-w-0">
                  <div>
                    <span className="text-tp-muted block">Petak / Luas</span>
                    <strong className="text-xs sm:text-sm text-tp-ink break-words">
                      {cs.blockCount} pt ({cs.totalAreaHa} ha)
                    </strong>
                  </div>
                  <div>
                    <span className="text-tp-muted block">Pipilan 14%</span>
                    <strong className="text-xs sm:text-sm text-tp-ink break-words">
                      {cs.avgYieldTonHa.toFixed(1)} t/ha
                    </strong>
                  </div>
                  <div>
                    <span className="text-tp-muted block">KA / Margin</span>
                    <strong className="text-xs text-tp-ink break-words">
                      {cs.avgMoisturePct > 0 ? `${cs.avgMoisturePct.toFixed(1)}%` : '—'} ·{' '}
                      {formatIdr(cs.avgNetMarginPerHaIdr)}/ha
                    </strong>
                  </div>
                  <div>
                    <span className="text-tp-muted block">Kepatuhan</span>
                    <strong className="text-xs sm:text-sm text-tp-primary-text">
                      {cs.avgCompliancePct}%
                    </strong>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {researchSubTab === 'ringkasan' && agg.criticalOptReports.length > 0 && (
        <section className="no-print rounded-2xl border border-tp-danger-border bg-tp-danger-soft p-3.5 sm:p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-tp-danger-text">
            <div className="flex items-center gap-2 min-w-0">
              <AlertOctagon className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" aria-hidden="true" />
              <h2 className="font-display text-sm sm:text-base font-extrabold truncate">
                Kasus OPT Kritis ({agg.criticalOptReports.length})
              </h2>
            </div>
            {agg.criticalOptReports.length > 2 && (
              <button
                type="button"
                onClick={() => setShowAllOptAlerts((v) => !v)}
                className="text-xs font-bold underline shrink-0"
              >
                {showAllOptAlerts ? 'Ringkas' : `Lihat Semua (${agg.criticalOptReports.length})`}
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 [&>div]:min-w-0">
            {(showAllOptAlerts
              ? agg.criticalOptReports
              : agg.criticalOptReports.slice(0, 2)
            ).map(({ report, block, symptomTitle }) => (
              <div
                key={report.id}
                className="p-3 rounded-xl bg-tp-surface border border-tp-danger-border flex items-center justify-between gap-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs sm:text-sm font-extrabold text-tp-danger-text break-words">
                    {symptomTitle}
                  </div>
                  <div className="text-xs font-semibold text-tp-ink mt-0.5 truncate">
                    {block.farmer_name} · {block.village_name} ({block.farmer_group_code})
                  </div>
                  <div className="text-[11px] text-tp-muted mt-0.5 tabular-nums">
                    Bukti {report.evidence_score}% · Cek ulang: {report.recheck_date}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onInspectBlock(block.id)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-tp-danger hover:opacity-90 text-white text-xs font-bold whitespace-nowrap shrink-0 transition-colors"
                >
                  Tinjau
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
        </>
      )}

      {researchSubTab === 'analitik' && (
        <div className="no-print space-y-4 sm:space-y-5">
          <VarietyPerformanceCard varieties={varietyStats} villages={villageStats} />
          <PlotRadarMapCard rows={agg.rows} onInspectBlock={onInspectBlock} />
        </div>
      )}

      {researchSubTab === 'petani' && (
        <>
          {/* Farmer Comparison Table (Desktop Table + Mobile/Tablet Card List, Paginated 20/page) */}
          <section className="no-print bg-tp-surface rounded-2xl border border-tp-border overflow-hidden">
        <div className="px-3.5 sm:px-5 py-3.5 border-b border-tp-border space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <h2 className="font-display text-sm sm:text-base font-bold text-tp-ink">
              Evaluasi &amp; Perbandingan Antar-Petani Binaan
            </h2>
            <span className="text-[11px] sm:text-xs font-semibold text-tp-muted tabular-nums">
              {displayedRows.length}/{scopedBlocks.length} petak
              {!includeArchived && archivedCount > 0 ? ` (${archivedCount} arsip)` : ''}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <div className="relative col-span-2 sm:col-span-1">
              <Search
                className="w-4 h-4 text-tp-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="res-table-search" className="sr-only">
                Cari petani, petak, desa, atau varietas
              </label>
              <input
                id="res-table-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari petani, petak, varietas..."
                className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-xl border border-tp-border-strong bg-tp-note text-xs sm:text-sm text-tp-ink"
              />
            </div>

            <div>
              <label htmlFor="res-table-health" className="sr-only">
                Filter status kesehatan petak
              </label>
              <select
                id="res-table-health"
                value={healthFilter}
                onChange={(e) =>
                  setHealthFilter(e.target.value as 'ALL' | 'HIJAU' | 'KUNING' | 'MERAH')
                }
                className="w-full min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-xl border border-tp-border-strong bg-tp-surface text-xs sm:text-sm font-semibold text-tp-ink"
              >
                <option value="ALL">Semua Status</option>
                <option value="HIJAU">HIJAU · Optimal</option>
                <option value="KUNING">KUNING · Perhatian</option>
                <option value="MERAH">MERAH · Kritis</option>
              </select>
            </div>

            <div>
              <label htmlFor="res-table-sort" className="sr-only">
                Urutkan daftar petak
              </label>
              <select
                id="res-table-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as ResearchSortKey)}
                className="w-full min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-xl border border-tp-border-strong bg-tp-surface text-xs sm:text-sm font-semibold text-tp-ink"
              >
                <option value="yield_desc">Urut: Hasil Tertinggi</option>
                <option value="compliance_asc">Urut: Kepatuhan Terendah</option>
                <option value="hst_desc">Urut: HST Tertua</option>
                <option value="hpp_asc">Urut: HPP Paling Efisien</option>
                <option value="name_asc">Urut: Nama (A–Z)</option>
              </select>
            </div>
          </div>
        </div>

        {displayedRows.length === 0 ? (
          <div className="p-6 text-center space-y-2.5">
            <div className="text-xs sm:text-sm font-semibold text-tp-muted">
              {scopedBlocks.length === 0
                ? 'Belum ada data petak jagung petani aktif yang terdaftar di cloud saat ini.'
                : 'Tidak ada petani binaan yang sesuai dengan kombinasi filter & pencarian saat ini.'}
            </div>
            {scopedBlocks.length > 0 && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-tp-primary hover:bg-tp-primary-hover text-white text-xs sm:text-sm font-bold transition-colors"
              >
                Tampilkan Semua Data
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile & Tablet Compact Card View — Zero Horizontal Scroll, Paginated */}
            <div className="lg:hidden divide-y divide-tp-border">
              {pagedPlots.items.map(({ block, hstDays, landClass, metrics, healthLabel }) => {
                const cultivar = getVarietyCatalogItem(block.variety_code, block.variety_type);
                const cultivarDisplay = block.variety_name || cultivar.name;
                const statusColor =
                  metrics.healthStatus === 'HIJAU'
                    ? 'text-tp-primary-text'
                    : metrics.healthStatus === 'KUNING'
                      ? 'text-tp-accent-text'
                      : 'text-tp-danger-text';

                return (
                  <div key={block.id} className="p-3.5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                          <span className="text-sm font-extrabold text-tp-ink break-words">
                            {block.farmer_name}
                          </span>
                          {block.archived && (
                            <span className="text-[10px] font-bold uppercase text-tp-accent-text">
                              (Arsip)
                            </span>
                          )}
                          <span className={`text-[11px] font-extrabold ${statusColor}`}>
                            · {metrics.healthStatus} ({healthLabel})
                          </span>
                        </div>
                        <div className="text-xs text-tp-muted mt-0.5 break-words">
                          {block.block_name} ·{' '}
                          <span className="font-bold text-tp-primary-text">
                            MT {metrics.activeSeasonNumber}
                          </span>{' '}
                          · {block.area_ha} ha · Lahan {landClass}
                        </div>
                        <div className="text-[11px] text-tp-muted mt-0.5 break-words">
                          {block.village_name} · <span className="font-mono font-semibold">{block.farmer_group_code}</span> ·{' '}
                          {COHORT_LABELS[block.treatment_cohort]} · {cultivarDisplay} ({hstDays} HST)
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onInspectBlock(block.id)}
                        className="min-h-[36px] px-3 py-1.5 rounded-lg border border-tp-border-strong bg-tp-note hover:bg-tp-primary-soft text-xs font-bold text-tp-primary-text shrink-0 transition-colors"
                      >
                        Buka
                      </button>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5 p-2 rounded-xl bg-tp-note border border-tp-border text-center tabular-nums">
                      <div>
                        <div className="text-[10px] text-tp-muted">Target</div>
                        <div className="font-mono text-xs font-bold text-tp-ink">
                          {metrics.targetYieldTonHa.toFixed(1)}t
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-tp-muted">Hasil 14%</div>
                        <div className="font-mono text-xs font-extrabold text-tp-ink">
                          {metrics.yieldTonHa.toFixed(1)}t
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-tp-muted">Kadar Air</div>
                        <div className="font-mono text-xs font-bold text-tp-ink">
                          {metrics.avgMoisturePct > 0 ? `${metrics.avgMoisturePct.toFixed(1)}%` : '—'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-tp-muted">Kepatuhan</div>
                        <div className="font-mono text-xs font-extrabold text-tp-primary-text">
                          {metrics.compliancePct}%
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[11px] font-mono tabular-nums text-tp-muted">
                      <span>
                        N {metrics.complianceBreakdown.nPct}% · P {metrics.complianceBreakdown.pPct}% · K{' '}
                        {metrics.complianceBreakdown.kPct}%
                      </span>
                      <span>
                        HPP {metrics.hppPerKgDryIdr > 0 ? `${formatIdr(metrics.hppPerKgDryIdr)}/kg` : '—'} · Margin{' '}
                        <strong
                          className={
                            metrics.netMarginIdr >= 0
                              ? 'text-tp-primary-text'
                              : 'text-tp-danger-text'
                          }
                        >
                          {formatIdr(metrics.netMarginIdr)}
                        </strong>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Full 12-Column Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full min-w-[1040px] text-left border-collapse">
                <thead>
                  <tr className="bg-tp-note border-b border-tp-border text-[11px] font-bold text-tp-muted uppercase">
                    <th className="px-3.5 py-2.5">Nama Petani / Petak</th>
                    <th className="px-3 py-2.5">Desa</th>
                    <th className="px-3 py-2.5">Kelompok</th>
                    <th className="px-3 py-2.5">Perlakuan</th>
                    <th className="px-2.5 py-2.5 text-center">Lahan</th>
                    <th className="px-3 py-2.5">Varietas &amp; HST</th>
                    <th className="px-3 py-2.5 text-right">Target</th>
                    <th className="px-3 py-2.5 text-right">Realisasi</th>
                    <th className="px-3 py-2.5 text-right">Kadar Air</th>
                    <th className="px-3 py-2.5 text-right">Kepatuhan</th>
                    <th className="px-3 py-2.5">Status Kesehatan</th>
                    <th className="px-3.5 py-2.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-tp-border text-xs sm:text-sm">
                  {pagedPlots.items.map(({ block, hstDays, landClass, metrics, healthLabel }) => {
                    const cultivar = getVarietyCatalogItem(block.variety_code, block.variety_type);
                    const cultivarDisplay = block.variety_name || cultivar.name;
                    return (
                      <tr key={block.id} className="hover:bg-tp-note">
                        <td className="px-3.5 py-2.5 font-bold text-tp-ink whitespace-nowrap">
                          {block.farmer_name}
                          {block.archived && (
                            <span className="ml-1.5 text-[10px] font-bold uppercase text-tp-accent-text">
                              (Arsip)
                            </span>
                          )}
                          <div className="text-xs font-normal text-tp-muted">
                            {block.block_name} ·{' '}
                            <span className="font-semibold text-tp-primary-text">
                              MT {metrics.activeSeasonNumber}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-tp-muted whitespace-nowrap">
                          {block.village_name}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs font-bold text-tp-ink whitespace-nowrap">
                          {block.farmer_group_code}
                        </td>
                        <td className="px-3 py-2.5 text-xs font-semibold text-tp-muted whitespace-nowrap">
                          {COHORT_LABELS[block.treatment_cohort]}
                        </td>
                        <td className="px-2.5 py-2.5 text-center font-bold text-tp-primary-text whitespace-nowrap">
                          {landClass}
                        </td>
                        <td className="px-3 py-2.5 text-xs font-semibold text-tp-ink whitespace-nowrap tabular-nums">
                          {cultivarDisplay}
                          <div className="text-[11px] font-bold text-tp-primary-text">
                            {hstDays} HST
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap text-tp-ink">
                          {metrics.targetYieldTonHa.toFixed(1)} t/ha
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums whitespace-nowrap text-tp-ink">
                          {metrics.yieldTonHa.toFixed(1)} t/ha
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums whitespace-nowrap text-tp-ink">
                          {metrics.avgMoisturePct > 0 ? `${metrics.avgMoisturePct.toFixed(1)}%` : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-extrabold text-tp-primary-text tabular-nums whitespace-nowrap">
                          <div>{metrics.compliancePct}%</div>
                          <div className="text-[10px] font-semibold text-tp-muted">
                            N {metrics.complianceBreakdown.nPct}% · P {metrics.complianceBreakdown.pPct}% · K{' '}
                            {metrics.complianceBreakdown.kPct}%
                          </div>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <span
                            className={`text-xs font-extrabold ${
                              metrics.healthStatus === 'HIJAU'
                                ? 'text-tp-primary-text'
                                : metrics.healthStatus === 'KUNING'
                                  ? 'text-tp-accent-text'
                                  : 'text-tp-danger-text'
                            }`}
                          >
                            {metrics.healthStatus} · {healthLabel}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onInspectBlock(block.id)}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg border border-tp-border-strong bg-tp-surface hover:bg-tp-note-hover text-xs font-bold text-tp-ink transition-colors"
                          >
                            Buka Petak
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls for 1,000+ Plots */}
            {pagedPlots.totalPages > 1 && (
              <div className="px-3.5 sm:px-5 py-3 border-t border-tp-border bg-tp-note flex flex-wrap items-center justify-between gap-2 text-xs text-tp-muted">
                <span className="tabular-nums font-semibold">
                  Menampilkan {pagedPlots.startIndex + 1}–{pagedPlots.endIndex} dari {pagedPlots.totalItems} petak · Hal{' '}
                  {pagedPlots.page} / {pagedPlots.totalPages}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={pagedPlots.page <= 1}
                    onClick={() => setPlotPage((p) => Math.max(1, p - 1))}
                    className="min-h-[36px] px-3 py-1 rounded-lg border border-tp-border-strong bg-tp-surface hover:bg-tp-note-hover disabled:opacity-40 font-bold text-tp-ink transition-colors"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={pagedPlots.page >= pagedPlots.totalPages}
                    onClick={() => setPlotPage((p) => Math.min(pagedPlots.totalPages, p + 1))}
                    className="min-h-[36px] px-3 py-1 rounded-lg border border-tp-border-strong bg-tp-surface hover:bg-tp-note-hover disabled:opacity-40 font-bold text-tp-ink transition-colors"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* Keamanan Password & Manajemen Akses Co-Peneliti */}
      <section className="no-print bg-tp-surface rounded-2xl border border-tp-border overflow-hidden">
        <button
          type="button"
          onClick={() => setShowSecurityPanel((v) => !v)}
          aria-expanded={showSecurityPanel}
          className="w-full px-3.5 sm:px-5 py-3 sm:py-3.5 flex items-center justify-between gap-2.5 bg-tp-note hover:bg-tp-note text-left transition-colors min-w-0"
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5 text-tp-primary-text shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <div className="text-sm sm:text-base font-extrabold text-tp-ink leading-snug flex flex-wrap items-center gap-2">
                <span>Keamanan &amp; Manajemen Akses Pengguna</span>
                {directoryStatusCounts.pending > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-tp-accent-soft border border-tp-accent-border text-tp-accent-text tabular-nums">
                    <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{directoryStatusCounts.pending} Menunggu Izin</span>
                  </span>
                )}
              </div>
              <div className="text-[11px] sm:text-xs text-tp-muted truncate">
                Persetujuan akun baru, password peneliti &amp; izin Co-Admin cloud
              </div>
            </div>
          </div>
          {showSecurityPanel ? (
            <ChevronUp className="w-5 h-5 text-tp-muted shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-5 h-5 text-tp-muted shrink-0" aria-hidden="true" />
          )}
        </button>

        {showSecurityPanel && (
          <div className="p-3.5 sm:p-5 border-t border-tp-border grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 [&>div]:min-w-0">
            {/* Password Change Card */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-extrabold text-tp-ink">
                <KeyRound className="w-4 h-4 text-tp-primary-text" aria-hidden="true" />
                <span>Ubah Password Peneliti / Owner</span>
              </div>

              {authServerMode === 'static' ? (
                <div className="p-4 rounded-xl bg-tp-primary-soft border border-tp-primary-border text-xs text-tp-primary-text leading-relaxed">
                  <strong>Mode Hosting Statis Cloud Aktif:</strong> Keamanan Mode Peneliti dilindungi langsung oleh akun Google Admin &amp; aturan Firestore (<span className="font-mono">/admins</span>) di sebelah kanan tanpa memerlukan server berbayar.
                </div>
              ) : authServerMode === 'env' ? (
                <div className="p-4 rounded-xl bg-tp-accent-soft border border-tp-accent-border text-xs text-tp-accent-text leading-relaxed">
                  Password peneliti saat ini dikunci oleh variabel lingkungan server (<span className="font-mono">RESEARCHER_PASSWORD</span>). Ubah langsung melalui pengaturan environment server.
                </div>
              ) : (
                <form onSubmit={handleChangeResearcherPassword} className="space-y-3">
                  <div>
                    <label htmlFor="res-pwd-cur" className="block text-xs font-bold text-tp-ink mb-1">
                      Password Saat Ini
                    </label>
                    <input
                      id="res-pwd-cur"
                      type="password"
                      value={currentPwd}
                      onChange={(e) => setCurrentPwd(e.target.value)}
                      required
                      className="w-full min-h-[44px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm text-tp-ink"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="res-pwd-new" className="block text-xs font-bold text-tp-ink mb-1">
                        Password Baru (min. 8)
                      </label>
                      <input
                        id="res-pwd-new"
                        type="password"
                        minLength={8}
                        value={newPwd}
                        onChange={(e) => setNewPwd(e.target.value)}
                        required
                        className="w-full min-h-[44px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm text-tp-ink"
                      />
                    </div>
                    <div>
                      <label htmlFor="res-pwd-conf" className="block text-xs font-bold text-tp-ink mb-1">
                        Konfirmasi Password Baru
                      </label>
                      <input
                        id="res-pwd-conf"
                        type="password"
                        value={confirmNewPwd}
                        onChange={(e) => setConfirmNewPwd(e.target.value)}
                        required
                        className="w-full min-h-[44px] px-3 rounded-xl border border-tp-border-strong bg-tp-surface text-sm text-tp-ink"
                      />
                    </div>
                  </div>
                  {pwdFeedback && (
                    <div
                      role="alert"
                      className={`p-3 rounded-xl text-xs font-semibold border ${
                        pwdFeedback.type === 'ok'
                          ? 'bg-tp-primary-soft border-tp-primary-border text-tp-primary-text'
                          : 'bg-tp-danger-soft border-tp-danger-border text-tp-danger-text'
                      }`}
                    >
                      {pwdFeedback.text}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={pwdSaving || !researcherToken}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-tp-primary hover:bg-tp-primary-hover disabled:opacity-50 text-white text-xs sm:text-sm font-bold transition-colors"
                  >
                    {pwdSaving ? 'Menyimpan...' : 'Simpan Password Baru'}
                  </button>
                </form>
              )}
            </div>

            {/* User Approval & Co-Admin Access Manager */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-sm font-extrabold text-tp-ink">
                  <UserCheck className="w-4 h-4 text-tp-primary-text" aria-hidden="true" />
                  <span>Persetujuan Akun &amp; Co-Admin Cloud</span>
                </div>
                {isFirebaseAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setDirectoryLoading(true);
                      setDirectoryError('');
                      fetchAdminDirectoryUsers()
                        .then((res) => {
                          setDirectoryUsers(res.users);
                          setDirectoryTruncated(res.truncated);
                          setDirectoryLoadedOnce(true);
                        })
                        .catch((err) =>
                          setDirectoryError(
                            formatUserFacingFirestoreError(err, 'Gagal memuat daftar pengguna.')
                          )
                        )
                        .finally(() => setDirectoryLoading(false));
                    }}
                    className="text-xs font-bold text-tp-primary-text underline"
                  >
                    Segarkan Daftar
                  </button>
                )}
              </div>

              {!isFirebaseAdmin ? (
                <div className="p-4 rounded-xl bg-tp-note border border-tp-border text-xs text-tp-muted leading-relaxed">
                  Hanya Owner Utama atau Co-Admin yang terdaftar di Firestore (<span className="font-mono">/admins</span>) yang dapat menyetujui akun baru atau mengelola hak akses Co-Admin cloud.
                </div>
              ) : directoryLoading ? (
                <div className="p-4 rounded-xl bg-tp-note text-xs text-tp-muted">
                  Memuat seluruh daftar pengguna terdaftar dari cloud...
                </div>
              ) : directoryError ? (
                <div className="p-3 rounded-xl bg-tp-danger-soft border border-tp-danger-border text-xs font-semibold text-tp-danger-text">
                  {directoryError}
                </div>
              ) : directoryUsers.length === 0 ? (
                <div className="p-4 rounded-xl bg-tp-note text-xs text-tp-muted">
                  Belum ada akun Google lain yang tercatat pada koleksi pengguna cloud.
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: `Semua (${directoryStatusCounts.total})` },
                        { id: 'pending', label: `Menunggu (${directoryStatusCounts.pending})` },
                        { id: 'approved', label: `Disetujui (${directoryStatusCounts.approved})` },
                        { id: 'rejected', label: `Ditolak (${directoryStatusCounts.rejected})` },
                      ] as Array<{ id: 'all' | UserAccessStatus; label: string }>
                    ).map((tab) => {
                      const active = directoryStatusFilter === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setDirectoryStatusFilter(tab.id)}
                          className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] font-bold tabular-nums transition-colors ${
                            active
                              ? 'bg-tp-primary text-white border-tp-primary'
                              : tab.id === 'pending' && directoryStatusCounts.pending > 0
                                ? 'bg-tp-accent-soft border-tp-accent-border text-tp-accent-text hover:bg-tp-accent-soft/80'
                                : 'bg-tp-surface border-tp-border text-tp-muted hover:text-tp-ink'
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <input
                      type="search"
                      value={directorySearch}
                      onChange={(e) => setDirectorySearch(e.target.value)}
                      placeholder="Cari nama, email, atau UID..."
                      aria-label="Cari akun Co-Admin atau petani"
                      className="flex-1 min-h-[40px] px-3 rounded-xl border border-tp-border-strong text-xs bg-tp-surface text-tp-ink"
                    />
                    <span className="text-[11px] font-semibold text-tp-muted shrink-0 tabular-nums">
                      {pagedDirectoryUsers.items.length} / {filteredDirectoryUsers.length} akun
                    </span>
                  </div>
                  {directoryTruncated && (
                    <div className="p-2.5 rounded-xl bg-tp-accent-soft border border-tp-accent-border text-[11px] font-semibold text-tp-accent-text">
                      Daftar mencapai batas pemuatan halaman maksimum. Sebagian akun di luar batas belum ditampilkan.
                    </div>
                  )}
                  <div className="divide-y divide-tp-border border border-tp-border rounded-xl max-h-80 overflow-y-auto">
                    {pagedDirectoryUsers.items.length === 0 ? (
                      <div className="p-4 text-xs text-tp-muted text-center">
                        Tidak ada akun yang cocok dengan filter saat ini.
                      </div>
                    ) : (
                      pagedDirectoryUsers.items.map((u) => {
                        const isSelf = Boolean(currentUserUid && u.uid === currentUserUid);
                        const lockedAdmin = u.isBootstrapped || isSelf;
                        const resolvedEmail = directoryEmailMap[u.uid] || u.email || '';
                        const effectiveStatus: UserAccessStatus = u.isAdmin
                          ? 'approved'
                          : u.accessStatus;
                        const isBusy = adminMutatingUid === u.uid;
                        return (
                          <div
                            key={u.uid}
                            className="px-3.5 py-3 flex flex-col gap-2 text-xs"
                          >
                            <div className="flex items-start justify-between gap-2 min-w-0">
                              <div className="min-w-0 flex-1">
                                <div className="font-bold text-tp-ink break-words">
                                  {u.displayName}{' '}
                                  {u.isBootstrapped && (
                                    <span className="text-[10px] font-extrabold text-tp-primary-text">
                                      (Owner Utama)
                                    </span>
                                  )}
                                  {isSelf && !u.isBootstrapped && (
                                    <span className="text-[10px] font-bold text-tp-muted">(Anda)</span>
                                  )}
                                </div>
                                <div className="text-tp-muted font-mono text-[11px] truncate">
                                  {resolvedEmail || u.uid}
                                </div>
                              </div>

                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold shrink-0 ${
                                  u.isAdmin
                                    ? 'bg-tp-primary-soft border-tp-primary-border text-tp-primary-text'
                                    : effectiveStatus === 'approved'
                                      ? 'bg-tp-primary-soft border-tp-primary-border text-tp-primary-text'
                                      : effectiveStatus === 'rejected'
                                        ? 'bg-tp-danger-soft border-tp-danger-border text-tp-danger-text'
                                        : 'bg-tp-accent-soft border-tp-accent-border text-tp-accent-text'
                                }`}
                              >
                                {u.isAdmin ? (
                                  <>
                                    <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                                    <span>{u.isBootstrapped ? 'Owner' : 'Co-Admin'}</span>
                                  </>
                                ) : effectiveStatus === 'approved' ? (
                                  <>
                                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                    <span>Disetujui</span>
                                  </>
                                ) : effectiveStatus === 'rejected' ? (
                                  <>
                                    <ShieldX className="w-3 h-3" aria-hidden="true" />
                                    <span>Ditolak</span>
                                  </>
                                ) : (
                                  <>
                                    <Clock className="w-3 h-3" aria-hidden="true" />
                                    <span>Menunggu</span>
                                  </>
                                )}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              {u.isAdmin ? (
                                <button
                                  type="button"
                                  disabled={lockedAdmin || isBusy}
                                  onClick={() => void handleToggleCoAdmin(u, false)}
                                  className="min-h-[34px] px-2.5 py-1 rounded-lg border border-tp-danger-border bg-tp-danger-soft hover:bg-tp-danger-soft/80 disabled:opacity-45 text-tp-danger-text font-bold flex items-center justify-center gap-1 shrink-0"
                                >
                                  <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>
                                    {lockedAdmin
                                      ? 'Admin Permanen'
                                      : isBusy
                                        ? 'Memproses...'
                                        : 'Cabut Co-Admin'}
                                  </span>
                                </button>
                              ) : (
                                <>
                                  {effectiveStatus !== 'approved' && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleUpdateAccessStatus(u, 'approved')}
                                      className="min-h-[34px] px-2.5 py-1 rounded-lg bg-tp-primary hover:bg-tp-primary-hover disabled:opacity-45 text-white font-bold flex items-center justify-center gap-1 shrink-0 transition-colors"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                      <span>{isBusy ? 'Memproses...' : 'Setujui'}</span>
                                    </button>
                                  )}
                                  {effectiveStatus === 'pending' && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleUpdateAccessStatus(u, 'rejected')}
                                      className="min-h-[34px] px-2.5 py-1 rounded-lg border border-tp-danger-border bg-tp-danger-soft hover:bg-tp-danger-soft/80 disabled:opacity-45 text-tp-danger-text font-bold flex items-center justify-center gap-1 shrink-0"
                                    >
                                      <ShieldX className="w-3.5 h-3.5" aria-hidden="true" />
                                      <span>Tolak</span>
                                    </button>
                                  )}
                                  {effectiveStatus === 'approved' && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleUpdateAccessStatus(u, 'rejected')}
                                      className="min-h-[34px] px-2.5 py-1 rounded-lg border border-tp-danger-border bg-tp-danger-soft hover:bg-tp-danger-soft/80 disabled:opacity-45 text-tp-danger-text font-bold flex items-center justify-center gap-1 shrink-0"
                                    >
                                      <ShieldX className="w-3.5 h-3.5" aria-hidden="true" />
                                      <span>{isBusy ? 'Memproses...' : 'Cabut Izin'}</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleToggleCoAdmin(u, true)}
                                    className="min-h-[34px] px-2.5 py-1 rounded-lg border border-tp-primary-border bg-tp-primary-soft hover:bg-tp-primary hover:text-white disabled:opacity-45 text-tp-primary-text font-bold flex items-center justify-center gap-1 shrink-0 transition-colors"
                                  >
                                    <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>
                                      {isBusy ? 'Memproses...' : 'Jadikan Co-Admin'}
                                    </span>
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                  {pagedDirectoryUsers.totalPages > 1 && (
                    <div className="flex items-center justify-between text-[11px] text-tp-muted">
                      <span className="tabular-nums">
                        Halaman {pagedDirectoryUsers.page}/{pagedDirectoryUsers.totalPages}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={pagedDirectoryUsers.page <= 1}
                          onClick={() => setDirectoryPage((p) => Math.max(1, p - 1))}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg border border-tp-border-strong bg-tp-surface disabled:opacity-40 font-bold text-tp-ink"
                        >
                          Prev
                        </button>
                        <button
                          type="button"
                          disabled={pagedDirectoryUsers.page >= pagedDirectoryUsers.totalPages}
                          onClick={() =>
                            setDirectoryPage((p) =>
                              Math.min(pagedDirectoryUsers.totalPages, p + 1)
                            )
                          }
                          className="min-h-[34px] px-2.5 py-1 rounded-lg border border-tp-border-strong bg-tp-surface disabled:opacity-40 font-bold text-tp-ink"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </section>
        </>
      )}
    </div>
  );
};
