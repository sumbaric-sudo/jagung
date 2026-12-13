import type {
  BlockProfile,
  CashbookEntry,
  DiagnosticReport,
  FertilizationLog,
  HarvestLog,
  OutboxItem,
} from '../types/agronomy';

export interface ReconcilableFarmCollections {
  blocks: BlockProfile[];
  harvests: HarvestLog[];
  fertilizations: FertilizationLog[];
  cashbook: CashbookEntry[];
  diagnostics: DiagnosticReport[];
  ownedBlockIds: string[];
  selectedBlockId: string;
  outbox: OutboxItem[];
}

export interface CloudSnapshotData {
  blocks: BlockProfile[];
  harvests: HarvestLog[];
  fertilizations: FertilizationLog[];
  cashbook: CashbookEntry[];
  diagnostics: DiagnosticReport[];
}

export interface ReconciledFarmCollections {
  blocks: BlockProfile[];
  harvests: HarvestLog[];
  fertilizations: FertilizationLog[];
  cashbook: CashbookEntry[];
  diagnostics: DiagnosticReport[];
  ownedBlockIds: string[];
  selectedBlockId: string;
}

type EntityType = OutboxItem['entity_type'];

interface PendingEntityIndex {
  upserts: Record<EntityType, Set<string>>;
  deletes: Record<EntityType, Set<string>>;
}

function buildPendingIndex(outbox: OutboxItem[]): PendingEntityIndex {
  const upserts: Record<EntityType, Set<string>> = {
    block: new Set(),
    harvest: new Set(),
    fertilization: new Set(),
    cashbook: new Set(),
    diagnostic: new Set(),
  };
  const deletes: Record<EntityType, Set<string>> = {
    block: new Set(),
    harvest: new Set(),
    fertilization: new Set(),
    cashbook: new Set(),
    diagnostic: new Set(),
  };

  // Outbox stores newest entries first; iterate oldest -> newest so latest action wins.
  const chronologicalPending = outbox
    .filter((item) => item.status === 'pending')
    .slice()
    .reverse();

  for (const item of chronologicalPending) {
    const type = item.entity_type;
    if (item.action === 'delete') {
      deletes[type].add(item.payload_id);
      upserts[type].delete(item.payload_id);
    } else {
      upserts[type].add(item.payload_id);
      deletes[type].delete(item.payload_id);
    }
  }

  return { upserts, deletes };
}

function reconcileCollection<T extends { id: string }>(
  cloudItems: T[],
  localItems: T[],
  pendingUpsertIds: Set<string>,
  pendingDeleteIds: Set<string>,
  dropCloudPredicate?: (item: T) => boolean
): T[] {
  const localById = new Map<string, T>();
  for (const item of localItems) {
    localById.set(item.id, item);
  }

  const merged = new Map<string, T>();

  // 1. Pending local creates/updates take precedence (placed first to preserve recency).
  for (const item of localItems) {
    if (pendingUpsertIds.has(item.id) && !pendingDeleteIds.has(item.id)) {
      merged.set(item.id, item);
    }
  }

  // 2. Authoritative cloud items fill everything else unless pending delete or overridden locally.
  for (const item of cloudItems) {
    if (pendingDeleteIds.has(item.id)) continue;
    if (dropCloudPredicate?.(item)) continue;
    if (!merged.has(item.id)) {
      merged.set(item.id, item);
    }
  }

  return Array.from(merged.values());
}

function isLinkedToAnyParent(entry: CashbookEntry, parentIds: Set<string>): boolean {
  if (parentIds.size === 0) return false;
  if (entry.linked_ref_id && parentIds.has(entry.linked_ref_id)) return true;
  for (const pid of parentIds) {
    if (entry.id === `csh-${pid}` || entry.id === `csh-f-${pid}` || entry.id === `csh-fl-${pid}`) {
      return true;
    }
  }
  return false;
}

/**
 * Reconciles a complete cloud snapshot with local state and pending offline outbox operations.
 *
 * Rules:
 * - Cloud snapshot is authoritative for all synced entities — including an empty snapshot
 *   when the last block was deleted remotely.
 * - Any entity with a pending local create/update in the outbox (and its linked auto-cashbook
 *   entries) is preserved from local state so unsynced offline work is never lost on refresh.
 * - Any entity (or child of a block) with a pending local delete is suppressed until synced.
 */
export function reconcileCloudSnapshot(
  prev: ReconcilableFarmCollections,
  snapshot: CloudSnapshotData,
  uid: string
): ReconciledFarmCollections {
  const { upserts, deletes } = buildPendingIndex(prev.outbox);

  const deletedBlockIds = deletes.block;

  // 1. Reconcile blocks
  const nextBlocks = reconcileCollection(
    snapshot.blocks,
    prev.blocks,
    upserts.block,
    deletedBlockIds
  );

  const validBlockIds = new Set(nextBlocks.map((b) => b.id));

  // 2. Reconcile harvests, fertilizations, diagnostics
  const nextHarvests = reconcileCollection(
    snapshot.harvests,
    prev.harvests,
    upserts.harvest,
    deletes.harvest,
    (h) => deletedBlockIds.has(h.block_id) || !validBlockIds.has(h.block_id)
  );

  const nextFertilizations = reconcileCollection(
    snapshot.fertilizations,
    prev.fertilizations,
    upserts.fertilization,
    deletes.fertilization,
    (f) => deletedBlockIds.has(f.block_id) || !validBlockIds.has(f.block_id)
  );

  const nextDiagnostics = reconcileCollection(
    snapshot.diagnostics,
    prev.diagnostics,
    upserts.diagnostic,
    deletes.diagnostic,
    (d) => deletedBlockIds.has(d.block_id) || !validBlockIds.has(d.block_id)
  );

  // 3. Reconcile cashbook (including auto-generated entries linked to pending harvests/fertilizations)
  const pendingLinkedParentsUpsert = new Set<string>([
    ...upserts.harvest,
    ...upserts.fertilization,
  ]);
  const pendingLinkedParentsDelete = new Set<string>([
    ...deletes.harvest,
    ...deletes.fertilization,
  ]);

  const effectiveCashUpserts = new Set<string>(upserts.cashbook);
  for (const entry of prev.cashbook) {
    if (isLinkedToAnyParent(entry, pendingLinkedParentsUpsert)) {
      effectiveCashUpserts.add(entry.id);
    }
  }

  const nextCashbook = reconcileCollection(
    snapshot.cashbook,
    prev.cashbook,
    effectiveCashUpserts,
    deletes.cashbook,
    (c) =>
      deletedBlockIds.has(c.block_id) ||
      !validBlockIds.has(c.block_id) ||
      isLinkedToAnyParent(c, pendingLinkedParentsDelete) ||
      isLinkedToAnyParent(c, pendingLinkedParentsUpsert)
  );

  // 4. Recompute ownedBlockIds and selectedBlockId cleanly from reconciled blocks
  const prevOwnedSet = new Set(prev.ownedBlockIds);
  const nextOwnedBlockIds = nextBlocks
    .filter((b) => b.ownerUid === uid || (!b.ownerUid && prevOwnedSet.has(b.id)))
    .map((b) => b.id);

  const ownedSet = new Set(nextOwnedBlockIds);
  const prevSelected = nextBlocks.find((b) => b.id === prev.selectedBlockId);
  const firstActiveOwned = nextBlocks.find((b) => ownedSet.has(b.id) && !b.archived)?.id;
  const firstActiveAny = nextBlocks.find((b) => !b.archived)?.id;
  const nextSelectedBlockId =
    prevSelected && !prevSelected.archived
      ? prev.selectedBlockId
      : (firstActiveOwned ?? firstActiveAny ?? nextBlocks[0]?.id ?? '');

  return {
    blocks: nextBlocks,
    harvests: nextHarvests,
    fertilizations: nextFertilizations,
    cashbook: nextCashbook,
    diagnostics: nextDiagnostics,
    ownedBlockIds: nextOwnedBlockIds,
    selectedBlockId: nextSelectedBlockId,
  };
}
