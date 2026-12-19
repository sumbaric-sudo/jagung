import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BLOCK_ALLOWED_KEYS,
  BLOCK_REQUIRED_KEYS,
  buildFirestoreBlockPayload,
  listBlockRuleFailures,
  sanitizeDocId,
  sanitizeLabCorrection,
  sanitizeSeasonArchives,
  sanitizeWeatherSnapshot,
  summarizeBlockSchemaForDiag,
  summarizeBlockUpdateDiag,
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

  const payloadKeys = Object.keys(payload);
  assert.equal(payloadKeys.every((k) => BLOCK_ALLOWED_KEYS.includes(k)), true);
  assert.deepEqual(
    BLOCK_REQUIRED_KEYS.filter(
      (k) => k !== 'createdAt' && k !== 'updatedAt' && !(k in payload)
    ),
    []
  );
  assert.deepEqual(
    listBlockRuleFailures(payload, 'blk-1796888588495-1-gr21', 'FG43L3THjETdC7giuZffTI8ICwD3', {
      requireTimestamps: false,
    }),
    []
  );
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

test('summarizeBlockSchemaForDiag reports structural mismatches without leaking PII values', () => {
  const diag = summarizeBlockSchemaForDiag('blk-1796888588495-1-gr21', 'uid-admin', {
    id: 'blk-1796888588495-1-gr21',
    ownerUid: 'uid-farmer',
    farmer_name: 'RAHASIA PETANI',
    created_at: '2026-12-10T01:02:03Z',
    createdAt: { toMillis: () => 12345 },
    legacyExtraField: 'SHOULD_NOT_APPEAR',
  });
  assert.equal(diag.exists, true);
  assert.equal(diag.idMatchesDoc, true);
  assert.equal(diag.hasValidOwnerUid, true);
  assert.equal(diag.ownerMatchesAuth, false);
  assert.equal(diag.hasValidCreatedAtStr, false);
  assert.equal(diag.hasTimestampCreatedAt, true);
  assert.equal(diag.hasTimestampUpdatedAt, false);
  assert.deepEqual(diag.unknownKeys, ['legacyExtraField']);
  assert.ok(diag.missingRequiredKeys.includes('village_name'));
  const serialized = JSON.stringify(diag);
  assert.equal(serialized.includes('RAHASIA PETANI'), false);
  assert.equal(serialized.includes('SHOULD_NOT_APPEAR'), false);
});

test('listBlockRuleFailures pinpoints invalid fields without leaking values', () => {
  const failures = listBlockRuleFailures(
    {
      id: 'blk-1',
      ownerUid: 'uid-1',
      farmer_name: 'RAHASIA',
      village_name: 'DESA',
      farmer_group_code: 'POKTAN',
      treatment_cohort: 'INVALID_COHORT',
      block_name: 'Petak',
      area_ha: 0,
      planting_date: '2026-11-10',
      planting_spacing: '75x20',
      variety_type: 'hibrida',
      variety_code: 'BAD SPACE',
      total_plants: 50000,
      soil_type: 'mineral_fertile',
      topography: 'flat',
      seed_status: 'certified',
      last_weather: {
        status: 'OPTIMAL',
        rainfall_7d_mm: 10,
        dry_days_consecutive: 2,
        updated_at: '2026-12-18T00:00:00.000Z',
        extra_weather_key: 'SECRET_WEATHER',
      },
      created_at: '2026-11-10',
      createdAt: { toMillis: () => 1 },
      updatedAt: { toMillis: () => 2 },
    },
    'blk-1',
    'uid-1'
  );
  assert.ok(failures.includes('treatment_cohort'));
  assert.ok(failures.includes('area_ha'));
  assert.ok(failures.includes('variety_code'));
  assert.ok(failures.includes('last_weather.unknown.extra_weather_key'));
  const serialized = JSON.stringify(failures);
  assert.equal(serialized.includes('RAHASIA'), false);
  assert.equal(serialized.includes('SECRET_WEATHER'), false);
});

test('summarizeBlockUpdateDiag captures changed keys and nested counts without leaking values', () => {
  const existingData = {
    id: 'blk-1',
    ownerUid: 'uid-1',
    farmer_name: 'NAMA RAHASIA LAMA',
    block_name: 'Blok A',
    created_at: '2026-11-10',
    createdAt: { toMillis: () => 100 },
    updatedAt: { toMillis: () => 200 },
    center_lat: -5.4,
    center_lng: 105.2,
    archived: false,
  };
  const updatePayload = {
    farmer_name: 'NAMA RAHASIA BARU',
    block_name: 'Blok A',
    center_lat: -5.4,
    center_lng: 105.2,
    last_weather: {
      status: 'OPTIMAL',
      rainfall_7d_mm: 12,
      dry_days_consecutive: 2,
      drying_window_label: 'Jendela jemur aman ☀️',
      forecast_days: [{ date: '2026-12-19', precip_mm: 0, precip_prob_pct: 10, temp_max_c: 32, temp_min_c: 23 }],
      updated_at: '2026-12-19T00:00:00.000Z',
    },
    archived: false,
    updatedAt: { __sentinel: 'serverTimestamp' },
  };
  const diag = summarizeBlockUpdateDiag('blk-1', existingData, updatePayload, {
    ...existingData,
    ...updatePayload,
  });
  assert.deepEqual(diag.changedKeys, ['farmer_name', 'last_weather', 'updatedAt']);
  assert.equal(diag.immutability.idEqual, true);
  assert.equal(diag.immutability.ownerUidEqual, true);
  assert.equal(diag.immutability.createdAtStrEqual, true);
  assert.equal(diag.immutability.createdAtIsTs, true);
  assert.equal(diag.immutability.updatedAtIsTs, true);
  assert.equal(diag.nestedDiag.hasWeather, true);
  assert.equal(diag.nestedDiag.forecastDaysLen, 1);
  assert.ok(diag.nestedDiag.dryingLabelBytes > diag.nestedDiag.dryingLabelChars);
  const serialized = JSON.stringify(diag);
  assert.equal(serialized.includes('NAMA RAHASIA'), false);
  assert.equal(serialized.includes('Jendela jemur'), false);
});
