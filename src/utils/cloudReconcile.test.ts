import assert from 'node:assert/strict';
import test from 'node:test';
import type {
  BlockProfile,
  CashbookEntry,
  DiagnosticReport,
  FertilizationLog,
  HarvestLog,
  OutboxItem,
} from '../types/agronomy';
import { reconcileCloudSnapshot, type ReconcilableFarmCollections } from './cloudReconcile';

function makeBlock(id: string, ownerUid = 'uid-1', overrides: Partial<BlockProfile> = {}): BlockProfile {
  return {
    id,
    ownerUid,
    farmer_name: 'Pak Budi',
    village_name: 'Desa Makmur',
    farmer_group_code: 'KT-01',
    treatment_cohort: 'PERLAKUAN_BUDIDAYA_TERPADU',
    block_name: `Petak ${id}`,
    area_ha: 1,
    planting_date: '2026-01-10',
    planting_spacing: '75x20',
    variety_type: 'hibrida',
    total_plants: 66667,
    soil_type: 'mineral_fertile',
    topography: 'flat',
    seed_status: 'certified',
    center_lat: null,
    center_lng: null,
    created_at: '2026-01-10',
    ...overrides,
  };
}

function makeHarvest(id: string, blockId: string, weight = 5000): HarvestLog {
  return {
    id,
    block_id: blockId,
    date: '2026-04-20',
    gross_weight_kg: weight,
    moisture_pct: 16,
    harvest_form: 'pipilan',
    dry_shelled_14_kg: Math.round(weight * 0.97),
    price_per_kg_idr: 5500,
    hst_at_harvest: 100,
    gross_revenue_idr: Math.round(weight * 0.97 * 5500),
  };
}

function makeCash(id: string, blockId: string, amount: number, linkedRefId?: string): CashbookEntry {
  return {
    id,
    block_id: blockId,
    date: '2026-04-20',
    type: 'income',
    category: 'harvest',
    description: 'Panen Jagung',
    amount_idr: amount,
    linked_ref_id: linkedRefId,
  };
}

function makeFert(id: string, blockId: string): FertilizationLog {
  return {
    id,
    block_id: blockId,
    date: '2026-01-25',
    fertilizer_type: 'UREA',
    total_kg: 150,
    sacks_used: 3,
    fertilizer_cost_idr: 375000,
    labor_cost_idr: 150000,
    split_phase: 'Susulan 1',
    risk_override_confirmed: false,
  };
}

function makeDiag(id: string, blockId: string): DiagnosticReport {
  return {
    id,
    block_id: blockId,
    date: '2026-02-15',
    zone: 'lower_old_leaves',
    symptom: 'n_deficiency_v_yellow',
    spread_pattern: 'uniform',
    has_gps_photo: false,
    has_fertilizer_history_12m: true,
    differential_checks_verified: ['cek-1'],
    evidence_score: 75,
    gate_tier: 'VERIFIED_FIELD_SCREENING',
    recheck_date: '2026-02-22',
  };
}

function makeOutbox(
  id: string,
  entityType: OutboxItem['entity_type'],
  action: OutboxItem['action'],
  payloadId: string,
  status: OutboxItem['status'] = 'pending'
): OutboxItem {
  return {
    id,
    entity_type: entityType,
    action,
    payload_id: payloadId,
    summary: `${action} ${entityType} ${payloadId}`,
    created_at: '2026-04-21T00:00:00Z',
    status,
  };
}

test('reconcileCloudSnapshot clears all local synced data when cloud returns empty snapshot (BUG-03)', () => {
  const prev: ReconcilableFarmCollections = {
    blocks: [makeBlock('blk-1')],
    harvests: [makeHarvest('hrv-1', 'blk-1')],
    fertilizations: [makeFert('frt-1', 'blk-1')],
    cashbook: [makeCash('csh-hrv-1', 'blk-1', 26000000, 'hrv-1')],
    diagnostics: [makeDiag('dig-1', 'blk-1')],
    ownedBlockIds: ['blk-1'],
    selectedBlockId: 'blk-1',
    outbox: [makeOutbox('ob-1', 'block', 'create', 'blk-1', 'synced')],
  };

  const result = reconcileCloudSnapshot(
    prev,
    { blocks: [], harvests: [], fertilizations: [], cashbook: [], diagnostics: [] },
    'uid-1'
  );

  assert.equal(result.blocks.length, 0);
  assert.equal(result.harvests.length, 0);
  assert.equal(result.fertilizations.length, 0);
  assert.equal(result.cashbook.length, 0);
  assert.equal(result.diagnostics.length, 0);
  assert.deepEqual(result.ownedBlockIds, []);
  assert.equal(result.selectedBlockId, '');
});

test('reconcileCloudSnapshot removes remotely deleted records while keeping remaining cloud records', () => {
  const prev: ReconcilableFarmCollections = {
    blocks: [makeBlock('blk-1'), makeBlock('blk-2')],
    harvests: [makeHarvest('hrv-1', 'blk-1'), makeHarvest('hrv-2', 'blk-2')],
    fertilizations: [],
    cashbook: [
      makeCash('csh-hrv-1', 'blk-1', 1000000, 'hrv-1'),
      makeCash('csh-hrv-2', 'blk-2', 2000000, 'hrv-2'),
    ],
    diagnostics: [],
    ownedBlockIds: ['blk-1', 'blk-2'],
    selectedBlockId: 'blk-2',
    outbox: [],
  };

  // Device A deleted blk-2 remotely
  const result = reconcileCloudSnapshot(
    prev,
    {
      blocks: [makeBlock('blk-1')],
      harvests: [makeHarvest('hrv-1', 'blk-1')],
      fertilizations: [],
      cashbook: [makeCash('csh-hrv-1', 'blk-1', 1000000, 'hrv-1')],
      diagnostics: [],
    },
    'uid-1'
  );

  assert.deepEqual(
    result.blocks.map((b) => b.id),
    ['blk-1']
  );
  assert.deepEqual(
    result.harvests.map((h) => h.id),
    ['hrv-1']
  );
  assert.deepEqual(
    result.cashbook.map((c) => c.id),
    ['csh-hrv-1']
  );
  assert.equal(result.selectedBlockId, 'blk-1');
});

test('reconcileCloudSnapshot preserves unsynced offline creates and linked cashbook entries even on empty cloud snapshot', () => {
  const prev: ReconcilableFarmCollections = {
    blocks: [makeBlock('blk-synced'), makeBlock('blk-offline')],
    harvests: [makeHarvest('hrv-offline', 'blk-offline', 4200)],
    fertilizations: [],
    cashbook: [makeCash('csh-hrv-offline', 'blk-offline', 22000000, 'hrv-offline')],
    diagnostics: [],
    ownedBlockIds: ['blk-synced', 'blk-offline'],
    selectedBlockId: 'blk-offline',
    outbox: [
      makeOutbox('ob-2', 'harvest', 'create', 'hrv-offline', 'pending'),
      makeOutbox('ob-1', 'block', 'create', 'blk-offline', 'pending'),
    ],
  };

  const result = reconcileCloudSnapshot(
    prev,
    { blocks: [], harvests: [], fertilizations: [], cashbook: [], diagnostics: [] },
    'uid-1'
  );

  assert.deepEqual(
    result.blocks.map((b) => b.id),
    ['blk-offline']
  );
  assert.deepEqual(
    result.harvests.map((h) => h.id),
    ['hrv-offline']
  );
  assert.deepEqual(
    result.cashbook.map((c) => c.id),
    ['csh-hrv-offline']
  );
  assert.equal(result.selectedBlockId, 'blk-offline');
});

test('reconcileCloudSnapshot suppresses pending offline deletions and favors pending local updates over stale cloud data', () => {
  const prev: ReconcilableFarmCollections = {
    blocks: [makeBlock('blk-1', 'uid-1', { block_name: 'Petak Diedit Offline' })],
    harvests: [makeHarvest('hrv-1', 'blk-1', 6500)],
    fertilizations: [],
    cashbook: [makeCash('csh-hrv-1', 'blk-1', 35000000, 'hrv-1')],
    diagnostics: [],
    ownedBlockIds: ['blk-1'],
    selectedBlockId: 'blk-1',
    outbox: [
      makeOutbox('ob-3', 'block', 'delete', 'blk-deleted-offline', 'pending'),
      makeOutbox('ob-2', 'harvest', 'update', 'hrv-1', 'pending'),
      makeOutbox('ob-1', 'block', 'update', 'blk-1', 'pending'),
    ],
  };

  const result = reconcileCloudSnapshot(
    prev,
    {
      blocks: [
        makeBlock('blk-1', 'uid-1', { block_name: 'Petak Versi Cloud Lama' }),
        makeBlock('blk-deleted-offline', 'uid-1'),
      ],
      harvests: [
        makeHarvest('hrv-1', 'blk-1', 5000),
        makeHarvest('hrv-orphan', 'blk-deleted-offline', 3000),
      ],
      fertilizations: [],
      cashbook: [
        makeCash('csh-hrv-1', 'blk-1', 26000000, 'hrv-1'),
        makeCash('csh-hrv-orphan', 'blk-deleted-offline', 15000000, 'hrv-orphan'),
      ],
      diagnostics: [],
    },
    'uid-1'
  );

  assert.deepEqual(
    result.blocks.map((b) => b.id),
    ['blk-1']
  );
  assert.equal(result.blocks[0].block_name, 'Petak Diedit Offline');
  assert.equal(result.harvests.length, 1);
  assert.equal(result.harvests[0].gross_weight_kg, 6500);
  assert.equal(result.cashbook.length, 1);
  assert.equal(result.cashbook[0].amount_idr, 35000000);
});
