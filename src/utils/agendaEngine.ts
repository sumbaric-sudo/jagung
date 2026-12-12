import { getVarietyCatalogItem } from '../data/fertilizerKnowledge';
import type {
  BlockProfile,
  CornFertilizationPlan,
  DiagnosticReport,
  FertilizationLog,
  SeedVarietyType,
  WeatherState,
} from '../types/agronomy';
import { getActiveSeasonNumber, getRecordSeason } from './farmMetrics';
import { evaluateForecastAdvisory } from './weatherService';

export type AgendaPriority = 'urgent' | 'upcoming' | 'info';
export type AgendaCategory = 'fertilization' | 'recheck' | 'harvest' | 'weather';

export interface AgendaItem {
  id: string;
  priority: AgendaPriority;
  category: AgendaCategory;
  title: string;
  detail: string;
  dueLabel: string;
  actionTab?: 'kebun' | 'dokter' | 'harvest';
  actionLabel?: string;
}

export interface HarvestCountdownInfo {
  targetHst: number;
  currentHst: number;
  daysRemaining: number;
  estimatedDateStr: string;
  isReady: boolean;
}

export interface WeeklyAgendaResult {
  items: AgendaItem[];
  urgentCount: number;
  upcomingCount: number;
  harvestCountdown: HarvestCountdownInfo;
}

export function parseVarietyHarvestTargetDays(
  harvestDaysRange?: string,
  varietyType: SeedVarietyType = 'hibrida'
): number {
  if (harvestDaysRange) {
    const matches = harvestDaysRange.match(/\d{2,3}/g);
    if (matches && matches.length > 0) {
      const nums = matches.map(Number).filter((n) => Number.isFinite(n) && n >= 50 && n <= 160);
      if (nums.length >= 2) {
        return Math.round((nums[0] + nums[1]) / 2);
      }
      if (nums.length === 1) {
        return nums[0];
      }
    }
  }
  switch (varietyType) {
    case 'jagung_manis':
      return 72;
    case 'jagung_pulut':
      return 78;
    case 'komposit':
      return 95;
    case 'hibrida':
    default:
      return 105;
  }
}

function diffCalendarDays(fromDate: Date, targetIsoDate: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(targetIsoDate)) return null;
  const fromUtc = Date.UTC(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  const [y, m, d] = targetIsoDate.split('-').map(Number);
  const toUtc = Date.UTC(y, m - 1, d);
  return Math.round((toUtc - fromUtc) / 86400000);
}

function addDaysToIso(baseIso: string, days: number): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(baseIso)) {
    const dt = new Date(Date.now() + days * 86400000);
    return dt.toISOString().slice(0, 10);
  }
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

interface PhaseWindow {
  key: string;
  label: string;
  minHst: number;
  maxHst: number;
  matchTokens: string[];
}

function getSplitPhaseWindows(plan: CornFertilizationPlan): PhaseWindow[] {
  if (plan.splitsPerSeason === 2) {
    return [
      {
        key: 'dasar',
        label: plan.scheduleLabels[0] ?? 'Pemupukan Dasar (0–7 HST)',
        minHst: 0,
        maxHst: 7,
        matchTokens: ['dasar', '0–7', '0-7'],
      },
      {
        key: 'susulan_utama',
        label: plan.scheduleLabels[1] ?? 'Susulan Utama (25–30 HST)',
        minHst: 25,
        maxHst: 30,
        matchTokens: ['susulan', '25–30', '25-30'],
      },
    ];
  }
  return [
    {
      key: 'dasar',
      label: plan.scheduleLabels[0] ?? 'Pemupukan Dasar (0–7 HST)',
      minHst: 0,
      maxHst: 7,
      matchTokens: ['dasar', '0–7', '0-7'],
    },
    {
      key: 'susulan_1',
      label: plan.scheduleLabels[1] ?? 'Susulan I (21–25 HST)',
      minHst: 21,
      maxHst: 25,
      matchTokens: ['susulan i', 'susulan 1', '21–25', '21-25'],
    },
    {
      key: 'susulan_2',
      label: plan.scheduleLabels[2] ?? 'Susulan II (35–42 HST)',
      minHst: 35,
      maxHst: 42,
      matchTokens: ['susulan ii', 'susulan 2', '35–42', '35-42'],
    },
  ];
}

function isPhaseRecorded(phase: PhaseWindow, logs: FertilizationLog[]): boolean {
  return logs.some((log) => {
    const text = (log.split_phase || '').toLowerCase();
    if (phase.key === 'susulan_1') {
      // Avoid matching 'susulan ii' when checking 'susulan i'
      const normalized = text.replace(/susulan\s*ii/g, '').replace(/susulan\s*2/g, '');
      return phase.matchTokens.some((tok) => normalized.includes(tok));
    }
    return phase.matchTokens.some((tok) => text.includes(tok));
  });
}

export function buildWeeklyAgenda(params: {
  block: BlockProfile;
  plan: CornFertilizationPlan;
  fertilizations: FertilizationLog[];
  diagnostics: DiagnosticReport[];
  weather: WeatherState;
  referenceDate?: Date;
}): WeeklyAgendaResult {
  const { block, plan, fertilizations, diagnostics, weather } = params;
  const now = params.referenceDate ?? new Date();
  const activeSeason = getActiveSeasonNumber(block);
  const seasonFerts = fertilizations.filter(
    (f) => f.block_id === block.id && getRecordSeason(f) === activeSeason
  );
  const activeDiags = diagnostics.filter(
    (d) =>
      d.block_id === block.id &&
      getRecordSeason(d) === activeSeason &&
      d.resolution_status !== 'resolved'
  );

  const items: AgendaItem[] = [];
  const variety = getVarietyCatalogItem(block.variety_code, block.variety_type);
  const harvestTargetDays = parseVarietyHarvestTargetDays(
    variety.harvestDaysRange,
    block.variety_type
  );
  const daysToHarvest = harvestTargetDays - plan.hstDays;
  const harvestCountdown: HarvestCountdownInfo = {
    targetHst: harvestTargetDays,
    currentHst: plan.hstDays,
    daysRemaining: daysToHarvest,
    estimatedDateStr: addDaysToIso(block.planting_date, harvestTargetDays),
    isReady: daysToHarvest <= 0,
  };

  // 1. Weather 48-hour operational alert
  const advisory = evaluateForecastAdvisory(weather.forecast_days ?? []);
  if (weather.status === 'HEAVY_RAIN' || advisory.hasHeavyRain48h) {
    items.push({
      id: 'agenda-weather-rain',
      priority: 'urgent',
      category: 'weather',
      title: 'Tunda Penaburan Pupuk — Waspada Hujan 48 Jam',
      detail:
        advisory.fertilizer48hWarning ??
        `Curah hujan 7 hari ${weather.rainfall_7d_mm} mm. Pastikan saluran drainase petak lancar sebelum aplikasi susulan.`,
      dueLabel: '48 Jam ke Depan',
      actionTab: 'kebun',
      actionLabel: 'Cek Jadwal Pupuk',
    });
  } else if (weather.status === 'DROUGHT') {
    items.push({
      id: 'agenda-weather-drought',
      priority: 'upcoming',
      category: 'weather',
      title: 'Lahan Kering — Utamakan Pengairan / Tugal Tertutup',
      detail: `Sudah ${weather.dry_days_consecutive} hari tanpa hujan memadai. Hindari tabur Urea di permukaan tanah kering.`,
      dueLabel: 'Peringatan Cuaca',
      actionTab: 'kebun',
      actionLabel: 'Lihat Dosis',
    });
  }

  // 2. Fertilization HST schedule check
  const phaseWindows = getSplitPhaseWindows(plan);
  for (const phase of phaseWindows) {
    if (isPhaseRecorded(phase, seasonFerts)) continue;
    const hst = plan.hstDays;
    if (hst >= phase.minHst && hst <= phase.maxHst) {
      items.push({
        id: `agenda-fert-due-${phase.key}`,
        priority: 'urgent',
        category: 'fertilization',
        title: `Waktunya ${phase.label}`,
        detail: `Umur tanaman ${hst} HST berada tepat pada jendela aplikasi. Segera catat realisasi pemupukan untuk menjaga skor kepatuhan hara.`,
        dueLabel: 'Jadwal Aktif',
        actionTab: 'kebun',
        actionLabel: 'Catat Pemupukan',
      });
    } else if (hst > phase.maxHst && hst <= phase.maxHst + 14) {
      const overdue = hst - phase.maxHst;
      items.push({
        id: `agenda-fert-overdue-${phase.key}`,
        priority: 'urgent',
        category: 'fertilization',
        title: `${phase.label} Belum Tercatat`,
        detail: `Terlewat ${overdue} hari dari rentang ideal (${phase.minHst}–${phase.maxHst} HST). Segera aplikasikan atau catat bila sudah ditabur.`,
        dueLabel: `Terlewat ${overdue} hr`,
        actionTab: 'kebun',
        actionLabel: 'Catat Sekarang',
      });
    } else if (hst < phase.minHst && phase.minHst - hst <= 7) {
      const inDays = phase.minHst - hst;
      items.push({
        id: `agenda-fert-upcoming-${phase.key}`,
        priority: 'upcoming',
        category: 'fertilization',
        title: `Siapkan Stok untuk ${phase.label}`,
        detail: `Jadwal pemupukan masuk dalam ${inDays} hari (${phase.minHst}–${phase.maxHst} HST). Cek ketersediaan karung pupuk & tenaga tugal.`,
        dueLabel: `Dalam ${inDays} hari`,
        actionTab: 'kebun',
        actionLabel: 'Buka Kalkulator',
      });
    }
  }

  // 3. Active Dokter Jagung recheck reminders
  for (const diag of activeDiags) {
    const diff = diffCalendarDays(now, diag.recheck_date);
    if (diff === null || diff > 7) continue;
    const label = diag.condition_title || diag.symptom;
    if (diff <= 0) {
      items.push({
        id: `agenda-diag-${diag.id}`,
        priority: 'urgent',
        category: 'recheck',
        title: `Evaluasi Ulang Kasus: ${label}`,
        detail:
          diff === 0
            ? 'Jadwal pengecekan ulang hari ini. Periksa perkembangan gejala di petak dan tandai sembuh jika teratasi.'
            : `Jadwal pengecekan ulang terlewat ${Math.abs(diff)} hari (${diag.recheck_date}). Perbarui status di Field Log Dokter Jagung.`,
        dueLabel: diff === 0 ? 'Hari Ini' : `Terlewat ${Math.abs(diff)} hr`,
        actionTab: 'dokter',
        actionLabel: 'Buka Field Log',
      });
    } else {
      items.push({
        id: `agenda-diag-${diag.id}`,
        priority: 'upcoming',
        category: 'recheck',
        title: `Cek Ulang OPT/Hara: ${label}`,
        detail: `Dijadwalkan pada ${diag.recheck_date}. Pantau apakah perlakuan lapangan sudah menghentikan penyebaran gejala.`,
        dueLabel: `Dalam ${diff} hari`,
        actionTab: 'dokter',
        actionLabel: 'Lihat Kasus',
      });
    }
  }

  // 4. Harvest countdown & drying window reminder
  if (daysToHarvest <= 0) {
    items.push({
      id: 'agenda-harvest-ready',
      priority: 'urgent',
      category: 'harvest',
      title: `Estimasi Siap Panen (${variety.name})`,
      detail: `Umur tanaman ${plan.hstDays} HST telah mencapai kisaran panen (${variety.harvestDaysRange}). ${
        weather.drying_window_label ?? 'Cek kadar air pipilan & kelobot sebelum panen.'
      }`,
      dueLabel: 'Siap Panen',
      actionTab: 'harvest',
      actionLabel: 'Catat Panen',
    });
  } else if (daysToHarvest <= 14) {
    items.push({
      id: 'agenda-harvest-soon',
      priority: 'upcoming',
      category: 'harvest',
      title: `Persiapan Panen ±${daysToHarvest} Hari Lagi`,
      detail: `Estimasi panen sekitar ${harvestCountdown.estimatedDateStr} (${variety.harvestDaysRange}). ${
        weather.drying_window_label ?? 'Siapkan karung, alat pipil, dan lantai jemur menuju KA 14%.'
      }`,
      dueLabel: `H-${daysToHarvest}`,
      actionTab: 'harvest',
      actionLabel: 'Siapkan Catatan',
    });
  }

  // Sort: urgent -> upcoming -> info
  const order: Record<AgendaPriority, number> = { urgent: 0, upcoming: 1, info: 2 };
  items.sort((a, b) => order[a.priority] - order[b.priority]);

  return {
    items,
    urgentCount: items.filter((i) => i.priority === 'urgent').length,
    upcomingCount: items.filter((i) => i.priority === 'upcoming').length,
    harvestCountdown,
  };
}
