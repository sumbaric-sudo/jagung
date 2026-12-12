import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildWeeklyAgenda, parseVarietyHarvestTargetDays } from './agendaEngine';
import { calculateCornFertilizationPlan } from './agronomyEngine';
import type {
  BlockProfile,
  DiagnosticReport,
  FertilizationLog,
  WeatherState,
} from '../types/agronomy';

function makeBlock(overrides: Partial<BlockProfile> = {}): BlockProfile {
  return {
    id: 'blk-test-1',
    farmer_name: 'Pak Budi',
    village_name: 'Sukamaju',
    farmer_group_code: 'KT-01',
    treatment_cohort: 'PERLAKUAN_BUDIDAYA_TERPADU',
    block_name: 'Petak Utara',
    area_ha: 1,
    planting_date: '2026-05-15',
    planting_spacing: '75x20',
    variety_type: 'hibrida',
    variety_code: 'BISI_18',
    variety_name: 'BISI-18 (Hibrida)',
    total_plants: 66667,
    soil_type: 'mineral_fertile',
    topography: 'flat',
    seed_status: 'certified',
    center_lat: -7.5,
    center_lng: 112.2,
    active_season: 1,
    created_at: '2026-05-15',
    ...overrides,
  };
}

const OPTIMAL_WEATHER: WeatherState = {
  status: 'OPTIMAL',
  rainfall_7d_mm: 40,
  dry_days_consecutive: 2,
  forecast_48h_mm: 4.5,
  forecast_days: [
    { date: '2026-06-07', precip_mm: 2.0, precip_prob_pct: 25, temp_max_c: 31, temp_min_c: 23 },
    { date: '2026-06-08', precip_mm: 2.5, precip_prob_pct: 30, temp_max_c: 31, temp_min_c: 23 },
    { date: '2026-06-09', precip_mm: 0.0, precip_prob_pct: 10, temp_max_c: 32, temp_min_c: 23 },
    { date: '2026-06-10', precip_mm: 0.0, precip_prob_pct: 10, temp_max_c: 32, temp_min_c: 23 },
    { date: '2026-06-11', precip_mm: 0.0, precip_prob_pct: 15, temp_max_c: 32, temp_min_c: 23 },
  ],
};

describe('agendaEngine — weekly operational agenda & harvest countdown', () => {
  it('parses variety harvest range strings and falls back cleanly by variety type', () => {
    assert.equal(parseVarietyHarvestTargetDays('100–105 HST', 'hibrida'), 103);
    assert.equal(parseVarietyHarvestTargetDays('70-75 HST', 'jagung_manis'), 73);
    assert.equal(parseVarietyHarvestTargetDays(undefined, 'jagung_pulut'), 78);
    assert.equal(parseVarietyHarvestTargetDays(undefined, 'komposit'), 95);
  });

  it('surfaces active/overdue HST fertilization tasks while skipping already-recorded phases', () => {
    // Planted 23 days before reference date -> 23 HST (inside Susulan I 21–25 HST window)
    const refDate = new Date('2026-06-07T00:00:00Z');
    const block = makeBlock({ planting_date: '2026-05-15' });
    const plan = { ...calculateCornFertilizationPlan(block), hstDays: 23, splitsPerSeason: 3 as const };

    const logs: FertilizationLog[] = [
      {
        id: 'f-1',
        block_id: block.id,
        season_number: 1,
        date: '2026-05-20',
        fertilizer_type: 'UREA',
        total_kg: 100,
        sacks_used: 2,
        fertilizer_cost_idr: 250000,
        labor_cost_idr: 100000,
        split_phase: 'Pupuk Dasar (0–7 HST)',
        risk_override_confirmed: false,
      },
    ];

    const res = buildWeeklyAgenda({
      block,
      plan,
      fertilizations: logs,
      diagnostics: [],
      weather: OPTIMAL_WEATHER,
      referenceDate: refDate,
    });

    // Dasar was logged -> not surfaced; Susulan I (21–25 HST) is active -> urgent item
    assert.equal(
      res.items.some((i) => i.id.includes('dasar')),
      false
    );
    assert.equal(
      res.items.some((i) => i.id === 'agenda-fert-due-susulan_1' && i.priority === 'urgent'),
      true
    );
  });

  it('includes unresolved Dokter Jagung recheck reminders and ignores resolved cases', () => {
    const refDate = new Date('2026-06-07T00:00:00Z');
    const block = makeBlock({ planting_date: '2026-05-15' });
    const plan = { ...calculateCornFertilizationPlan(block), hstDays: 23 };

    const diags: DiagnosticReport[] = [
      {
        id: 'd-active',
        block_id: block.id,
        season_number: 1,
        date: '2026-06-01',
        zone: 'whorl_young_leaves',
        symptom: 'faw_whorl_damage',
        spread_pattern: 'clustered',
        has_gps_photo: true,
        has_fertilizer_history_12m: true,
        differential_checks_verified: ['check1'],
        evidence_score: 85,
        gate_tier: 'VERIFIED_FIELD_SCREENING',
        recheck_date: '2026-06-07',
        resolution_status: 'active',
        condition_title: 'Ulat Grayak FAW',
      },
      {
        id: 'd-resolved',
        block_id: block.id,
        season_number: 1,
        date: '2026-05-25',
        zone: 'lower_old_leaves',
        symptom: 'n_deficiency_v_yellow',
        spread_pattern: 'uniform',
        has_gps_photo: false,
        has_fertilizer_history_12m: true,
        differential_checks_verified: [],
        evidence_score: 60,
        gate_tier: 'PROVISIONAL_HYPOTHESIS',
        recheck_date: '2026-06-06',
        resolution_status: 'resolved',
        condition_title: 'Defisiensi N',
      },
    ];

    const res = buildWeeklyAgenda({
      block,
      plan,
      fertilizations: [],
      diagnostics: diags,
      weather: OPTIMAL_WEATHER,
      referenceDate: refDate,
    });

    assert.equal(
      res.items.some((i) => i.id === 'agenda-diag-d-active' && i.priority === 'urgent'),
      true
    );
    assert.equal(
      res.items.some((i) => i.id === 'agenda-diag-d-resolved'),
      false
    );
  });

  it('surfaces urgent harvest ready + 48h heavy rain alert when conditions occur together', () => {
    const refDate = new Date('2026-06-07T00:00:00Z');
    const block = makeBlock({ planting_date: '2026-02-20' });
    const plan = { ...calculateCornFertilizationPlan(block), hstDays: 107 };
    const heavyForecastWeather: WeatherState = {
      status: 'OPTIMAL',
      rainfall_7d_mm: 45,
      dry_days_consecutive: 0,
      forecast_48h_mm: 42,
      forecast_days: [
        { date: '2026-06-07', precip_mm: 24, precip_prob_pct: 85, temp_max_c: 29, temp_min_c: 22 },
        { date: '2026-06-08', precip_mm: 18, precip_prob_pct: 80, temp_max_c: 29, temp_min_c: 22 },
      ],
    };

    const res = buildWeeklyAgenda({
      block,
      plan,
      fertilizations: [],
      diagnostics: [],
      weather: heavyForecastWeather,
      referenceDate: refDate,
    });

    assert.equal(res.harvestCountdown.isReady, true);
    assert.equal(res.items.some((i) => i.id === 'agenda-harvest-ready'), true);
    assert.equal(res.items.some((i) => i.id === 'agenda-weather-rain'), true);
    assert.ok(res.urgentCount >= 2);
  });
});
