import type { OutboxItem } from '../types/agronomy';
import type { AppPersistedState } from '../store/useFarmStore';

export const DEFAULT_MAX_SYNCED_OUTBOX_ITEMS = 20;

/**
 * Retains all pending outbox items and caps historical synced items so localStorage
 * and in-memory state remain bounded across years of field usage.
 */
export function pruneOutboxItems(
  outbox: OutboxItem[],
  maxSyncedToKeep: number = DEFAULT_MAX_SYNCED_OUTBOX_ITEMS
): OutboxItem[] {
  const cap = Math.max(0, Math.floor(maxSyncedToKeep));
  const result: OutboxItem[] = [];
  let syncedCount = 0;

  for (const item of outbox) {
    if (item.status === 'pending') {
      result.push(item);
      continue;
    }
    if (syncedCount < cap) {
      result.push(item);
      syncedCount += 1;
    }
  }

  return result;
}

/**
 * Filters persisted app state before writing to browser localStorage so:
 * 1) Admin/Researcher sessions never leave other farmers' plot or financial data cached on disk.
 * 2) Synced outbox history is pruned to stay comfortably within the ~5 MB localStorage quota.
 * 3) Any block/record tied to a pending offline outbox item is still preserved safely.
 */
export function filterStateForLocalStorage(
  state: AppPersistedState,
  activeUid: string | null | undefined,
  maxSyncedToKeep: number = DEFAULT_MAX_SYNCED_OUTBOX_ITEMS
): AppPersistedState {
  const prunedOutbox = pruneOutboxItems(state.outbox, maxSyncedToKeep);

  const allowedBlockIds = new Set<string>(state.ownedBlockIds);
  if (activeUid) {
    for (const block of state.blocks) {
      if (block.ownerUid === activeUid) {
        allowedBlockIds.add(block.id);
      }
    }
  }
  // Keep blocks targeted by pending offline actions so unsynced changes survive reloads
  for (const item of prunedOutbox) {
    if (item.status === 'pending') {
      if (item.target_block_id) {
        allowedBlockIds.add(item.target_block_id);
      }
      if (item.entity_type === 'block' && item.payload_id) {
        allowedBlockIds.add(item.payload_id);
      }
    }
  }

  const ownedBlocks = state.blocks.filter((b) => allowedBlockIds.has(b.id));
  const ownedBlockIdSet = new Set<string>(ownedBlocks.map((b) => b.id));

  const safeSelectedId =
    state.selectedBlockId && ownedBlockIdSet.has(state.selectedBlockId)
      ? state.selectedBlockId
      : (state.ownedBlockIds.find((id) => ownedBlockIdSet.has(id)) ?? ownedBlocks[0]?.id ?? '');

  return {
    ...state,
    role: 'farmer_binaan',
    activeTab: state.activeTab === 'peneliti' ? 'beranda' : state.activeTab,
    selectedBlockId: safeSelectedId,
    blocks: ownedBlocks,
    harvests: state.harvests.filter((h) => ownedBlockIdSet.has(h.block_id)),
    fertilizations: state.fertilizations.filter((f) => ownedBlockIdSet.has(f.block_id)),
    cashbook: state.cashbook.filter((c) => ownedBlockIdSet.has(c.block_id)),
    diagnostics: state.diagnostics.filter((d) => ownedBlockIdSet.has(d.block_id)),
    outbox: prunedOutbox,
  };
}

/**
 * Checks whether a thrown storage error represents browser storage quota exhaustion.
 */
export function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const maybeErr = err as { name?: unknown; code?: unknown };
  const name = typeof maybeErr.name === 'string' ? maybeErr.name : '';
  const code = typeof maybeErr.code === 'number' ? maybeErr.code : -1;
  return (
    name === 'QuotaExceededError' ||
    name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    code === 22 ||
    code === 1014
  );
}
