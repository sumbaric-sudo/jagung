import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildFirestoreBlockPayload,
  sanitizeDocId,
  sanitizeLabCorrection,
  sanitizeSeasonArchives,
  sanitizeWeatherSnapshot,
} from '../firebase/blueprintValidation';
import type { BlockProfile } from '../types/agronomy';

test('buildFirestoreBlockPayload produces valid rules-compliant block payload with optional fields', () => {
  const block: BlockProfile = {
    id: 'blk-1796888588495-1-gr21',
    ownerUid: 'FG43L3THjETdC7giuZffTI8ICwD3',
    farmer_name: 'Pebri Adrianto',
    village_name: 'Suka Maju',
    farmer_group_code: 'POKTAN-01',
    treatment_cohort: 'PERLAKUAN_BUDIDAYA_TERPADU',
    block_name: 'Petak Percobaan A',
    area_ha: 1.25,
    planting_date: '2026-11-10',
    planting_spacing: '75x20',
    variety_type: 'hibrida',
    variety_code: 'BISI_18',
    variety_name: 'BISI-18 (Hibrida)',
    total_plants: 83333,
    soil_type: 'mineral_fertile',
    topography: 'flat',
    seed_status: 'certified',
    center_lat: -5.3971,
    center_lng: 105.2668,
    lab_correction: { bwdScore: 4, soilPh: 6.2 },
    active_season: 2,
    season_archives: [
      {
        season_number: 1,
        planting_date: '2026-07-01',
        closed_at: '2026-10-20',
        variety_type: 'hibrida',
        variety_code: 'BISI_18',
        variety_name: 'BISI-18 (Hibrida)',
        final_yield_ton_ha: 9.4,
        final_compliance_pct: 92,
        final_net_margin_idr: 18500000,
        notes: 'Panen MT 1 optimal',
      },
    ],
    last_weather: {
      status: 'OPTIMAL',
      rainfall_7d_mm: 24.5,
      dry_days_consecutive: 2,
      forecast_48h_mm: 4.7,
      drying_window_label: 'Jendela Jemur Ideal',
      forecast_days: [
        {
          date: '2026-12-18',
          precip_mm: 3.5,
          precip_prob_pct: 35,
          temp_max_c: 31,
          temp_min_c: 23,
        },
      ],
      updated_at: '2026-12-18T06:00:00.000Z',
    },
    archived: false,
    created_at: '2026-12-10',
  };

  const payload = buildFirestoreBlockPayload(block, 'FG43L3THjETdC7giuZffTI8ICwD3');
  assert.equal(payload.id, 'blk-1796888588495-1-gr21');
  assert.equal(payload.ownerUid, 'FG43L3THjETdC7giuZffTI8ICwD3');
  assert.match(String(payload.variety_code), /^[a-zA-Z0-9_-]{1,64}$/);
  assert.match(String(payload.created_at), /^\d{4}-\d{2}-\d{2}$/);
  assert.match(String(payload.planting_date), /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(payload.archived, false);
  assert.equal(payload.archived_at, null);
  assert.ok(Array.isArray(payload.season_archives));
});

test('sanitizers clamp oversized or malformed legacy fields safely', () => {
  assert.equal(sanitizeDocId('blk/legacy@1'), 'blk-legacy-1');
  assert.equal(sanitizeLabCorrection({ bwdScore: 99, soilPh: -2 })?.bwdScore, 6);
  assert.equal(sanitizeLabCorrection({ bwdScore: 99, soilPh: -2 })?.soilPh, 0);

  const weather = sanitizeWeatherSnapshot({
    status: 'HEAVY_RAIN',
    rainfall_7d_mm: 99999,
    dry_days_consecutive: -5,
    drying_window_label: 'X'.repeat(300),
    forecast_days: new Array(8).fill(0).map((_, idx) => ({
      date: `2026-12-1${idx}`,
      precip_mm: 12.34,
      precip_prob_pct: 150,
      temp_max_c: 80,
      temp_min_c: -50,
    })),
    updated_at: '2026-12-18T06:00:00.000Z',
  });
  assert.ok(weather);
  assert.equal(weather.rainfall_7d_mm, 5000);
  assert.equal(weather.dry_days_consecutive, 0);
  assert.equal(weather.drying_window_label?.length, 160);
  assert.equal(weather.forecast_days?.length, 5);
  assert.equal(weather.forecast_days?.[0].precip_prob_pct, 100);
  assert.equal(weather.forecast_days?.[0].temp_max_c, 60);
  assert.equal(weather.forecast_days?.[0].temp_min_c, -20);

  const archives = sanitizeSeasonArchives([
    {
      season_number: 1,
      planting_date: '2026-01-01T10:00:00Z',
      closed_at: '2026-04-01',
      variety_type: 'hibrida',
      variety_code: '  ',
      variety_name: 'N'.repeat(200),
      final_yield_ton_ha: 150,
      final_compliance_pct: 120,
      final_net_margin_idr: -500000,
      notes: 'Note '.repeat(100),
    },
  ]);
  assert.ok(archives);
  assert.equal(archives[0].planting_date, '2026-01-01');
  assert.equal('variety_code' in archives[0], false);
  assert.equal(archives[0].variety_name?.length, 120);
  assert.equal(archives[0].final_yield_ton_ha, 100);
  assert.equal(archives[0].final_compliance_pct, 100);
  assert.equal(archives[0].notes?.length, 240);
});
