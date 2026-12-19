import assert from 'node:assert/strict';
import test from 'node:test';
import type { AppPersistedState } from '../store/useFarmStore';
import type { BlockProfile, OutboxItem } from '../types/agronomy';
import {
  filterStateForLocalStorage,
  isQuotaExceededError,
  pruneOutboxItems,
} from './storagePersistence';

function makeBlock(id: string, ownerUid?: string): BlockProfile {
  return {
    id,
    ownerUid,
    farmer_name: `Petani ${id}`,
    village_name: 'Desa Uji',
    farmer_group_code: 'KT-01',
    treatment_cohort: 'PERLAKUAN_BUDIDAYA_TERPADU',
    block_name: `Petak ${id}`,
    area_ha: 1,
    planting_date: '2026-01-01',
    planting_spacing: '70x20',
    variety_type: 'hibrida',
    variety_code: 'NK212',
    variety_name: 'NK 212',
    total_plants: 50000,
    soil_type: 'mineral_fertile',
    topography: 'flat',
    seed_status: 'certified',
    center_lat: -7.5,
    center_lng: 111.6,
    created_at: '2026-01-01T00:00:00.000Z',
    active_season: 1,
    lab_correction: {
      soilPh: 6.2,
    },
  };
}

function makeOutbox(
  id: string,
  status: 'pending' | 'synced',
  entityType: OutboxItem['entity_type'] = 'harvest',
  targetBlockId?: string,
  payloadId = id
): OutboxItem {
  return {
    id,
    entity_type: entityType,
    action: 'create',
    payload_id: payloadId,
    target_block_id: targetBlockId,
    summary: `Item ${id}`,
    created_at: '2026-01-01T00:00:00.000Z',
    status,
  };
}

function makeState(overrides: Partial<AppPersistedState> = {}): AppPersistedState {
  return {
    role: 'researcher_admin',
    farmerMode: 'sederhana',
    activeTab: 'peneliti',
    selectedBlockId: 'other-block',
    ownedBlockIds: ['own-1'],
    isOffline: false,
    lastSyncedAt: '2026-01-01T00:00:00.000Z',
    weather: { status: 'OPTIMAL', rainfall_7d_mm: 40, dry_days_consecutive: 2 },
    userCoords: null,
    blocks: [makeBlock('own-1', 'uid-owner'), makeBlock('other-1', 'uid-farmer-2')],
    harvests: [
      {
        id: 'h-own',
        block_id: 'own-1',
        date: '2026-04-01',
        gross_weight_kg: 1000,
        moisture_pct: 18,
        harvest_form: 'pipilan',
        dry_shelled_14_kg: 950,
        price_per_kg_idr: 5000,
        hst_at_harvest: 105,
        gross_revenue_idr: 5000000,
      },
      {
        id: 'h-other',
        block_id: 'other-1',
        date: '2026-04-01',
        gross_weight_kg: 2000,
        moisture_pct: 19,
        harvest_form: 'pipilan',
        dry_shelled_14_kg: 1850,
        price_per_kg_idr: 5000,
        hst_at_harvest: 105,
        gross_revenue_idr: 10000000,
      },
    ],
    fertilizations: [
      {
        id: 'f-own',
        block_id: 'own-1',
        date: '2026-01-15',
        fertilizer_type: 'UREA',
        total_kg: 100,
        sacks_used: 2,
        fertilizer_cost_idr: 250000,
        labor_cost_idr: 100000,
        split_phase: 'Susulan 1',
        risk_override_confirmed: false,
      },
      {
        id: 'f-other',
        block_id: 'other-1',
        date: '2026-01-15',
        fertilizer_type: 'UREA',
        total_kg: 250,
        sacks_used: 5,
        fertilizer_cost_idr: 600000,
        labor_cost_idr: 200000,
        split_phase: 'Susulan 1',
        risk_override_confirmed: false,
      },
    ],
    cashbook: [
      {
        id: 'c-own',
        block_id: 'own-1',
        date: '2026-04-01',
        type: 'income',
        category: 'harvest',
        description: 'Panen sendiri',
        amount_idr: 5000000,
      },
      {
        id: 'c-other',
        block_id: 'other-1',
        date: '2026-04-01',
        type: 'income',
        category: 'harvest',
        description: 'Panen petani lain',
        amount_idr: 10000000,
      },
    ],
    diagnostics: [
      {
        id: 'd-own',
        block_id: 'own-1',
        date: '2026-02-01',
        zone: 'lower_old_leaves',
        symptom: 'n_deficiency_v_yellow',
        spread_pattern: 'uniform',
        has_gps_photo: true,
        has_fertilizer_history_12m: true,
        differential_checks_verified: ['a'],
        evidence_score: 70,
        gate_tier: 'PROVISIONAL_HYPOTHESIS',
        recheck_date: '2026-02-08',
      },
      {
        id: 'd-other',
        block_id: 'other-1',
        date: '2026-02-01',
        zone: 'whorl_young_leaves',
        symptom: 'faw_whorl_damage',
        spread_pattern: 'clustered',
        has_gps_photo: true,
        has_fertilizer_history_12m: true,
        differential_checks_verified: ['b'],
        evidence_score: 90,
        gate_tier: 'VERIFIED_FIELD_SCREENING',
        recheck_date: '2026-02-08',
      },
    ],
    outbox: [],
    ...overrides,
  };
}

test('pruneOutboxItems preserves all pending items and caps synced items', () => {
  const outbox: OutboxItem[] = [
    makeOutbox('s1', 'synced'),
    makeOutbox('p1', 'pending'),
    makeOutbox('s2', 'synced'),
    makeOutbox('s3', 'synced'),
    makeOutbox('p2', 'pending'),
  ];

  const pruned = pruneOutboxItems(outbox, 2);
  assert.deepEqual(
    pruned.map((o) => o.id),
    ['s1', 'p1', 's2', 'p2']
  );

  const zeroSynced = pruneOutboxItems(outbox, 0);
  assert.deepEqual(
    zeroSynced.map((o) => o.id),
    ['p1', 'p2']
  );
});

test('filterStateForLocalStorage excludes other farmers data for admin privacy and quota safety', () => {
  const state = makeState({
    outbox: [makeOutbox('s1', 'synced'), makeOutbox('s2', 'synced'), makeOutbox('s3', 'synced')],
  });

  const filtered = filterStateForLocalStorage(state, 'uid-owner', 2);

  assert.equal(filtered.role, 'farmer_binaan');
  assert.equal(filtered.activeTab, 'beranda');
  assert.equal(filtered.selectedBlockId, 'own-1');
  assert.deepEqual(
    filtered.blocks.map((b) => b.id),
    ['own-1']
  );
  assert.deepEqual(
    filtered.harvests.map((h) => h.id),
    ['h-own']
  );
  assert.deepEqual(
    filtered.fertilizations.map((f) => f.id),
    ['f-own']
  );
  assert.deepEqual(
    filtered.cashbook.map((c) => c.id),
    ['c-own']
  );
  assert.deepEqual(
    filtered.diagnostics.map((d) => d.id),
    ['d-own']
  );
  assert.equal(filtered.outbox.length, 2);
});

test('filterStateForLocalStorage keeps another block if targeted by a pending offline outbox item', () => {
  const state = makeState({
    ownedBlockIds: ['own-1'],
    outbox: [makeOutbox('p-edit', 'pending', 'harvest', 'other-1', 'h-other')],
  });

  const filtered = filterStateForLocalStorage(state, 'uid-owner', 5);
  assert.deepEqual(
    filtered.blocks.map((b) => b.id),
    ['own-1', 'other-1']
  );
  assert.equal(filtered.harvests.length, 2);
});

test('isQuotaExceededError recognizes standard DOM quota errors', () => {
  assert.equal(isQuotaExceededError({ name: 'QuotaExceededError' }), true);
  assert.equal(isQuotaExceededError({ name: 'NS_ERROR_DOM_QUOTA_REACHED' }), true);
  assert.equal(isQuotaExceededError({ code: 22 }), true);
  assert.equal(isQuotaExceededError({ code: 1014 }), true);
  assert.equal(isQuotaExceededError(new Error('network failed')), false);
  assert.equal(isQuotaExceededError(null), false);
});
