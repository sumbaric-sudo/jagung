import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  documentId,
  getDoc,
  getDocFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
  type CollectionReference,
  type DocumentData,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { auth, BOOTSTRAPPED_ADMIN_EMAILS, db } from './firebaseApp';
import {
  handleFirestoreError,
  isFirestoreOfflineError,
  OperationType,
} from './firestoreErrors';
import {
  BLOCK_ALLOWED_KEYS,
  buildFirestoreBlockPayload,
  buildFirestoreCashbookPayload,
  buildFirestoreDiagnosticPayload,
  buildFirestoreFertilizationPayload,
  buildFirestoreHarvestPayload,
  listBlockRuleFailures,
  sanitizeDocId,
  sanitizeLabCorrection,
  sanitizeSeasonArchives,
  sanitizeWeatherSnapshot,
  summarizeBlockSchemaForDiag,
  summarizeBlockUpdateDiag,
} from './blueprintValidation';
import type {
  BlockProfile,
  BlockWeatherSnapshot,
  CashbookEntry,
  DiagnosticReport,
  FertilizationLog,
  HarvestLog,
  LabCorrection,
} from '../types/agronomy';

export interface CloudFarmSnapshot {
  blocks: BlockProfile[];
  harvests: HarvestLog[];
  fertilizations: FertilizationLog[];
  cashbook: CashbookEntry[];
  diagnostics: DiagnosticReport[];
  isTruncated: boolean;
}

export interface PaginatedDocsResult {
  docs: QueryDocumentSnapshot<DocumentData>[];
  truncated: boolean;
}

const DEFAULT_PAGE_SIZE = 200;
const DEFAULT_MAX_PAGES = 50; // Up to 10,000 docs per collection before explicit truncation flag

async function fetchAllDocsPaginated(
  colRef: CollectionReference<DocumentData>,
  extraConstraints: QueryConstraint[] = [],
  pageSize = DEFAULT_PAGE_SIZE,
  maxPages = DEFAULT_MAX_PAGES
): Promise<PaginatedDocsResult> {
  const docs: QueryDocumentSnapshot<DocumentData>[] = [];
  let cursor: QueryDocumentSnapshot<DocumentData> | null = null;
  let truncated = false;

  for (let page = 0; page < maxPages; page++) {
    const constraints: QueryConstraint[] = [
      ...extraConstraints,
      orderBy(documentId()),
      ...(cursor ? [startAfter(cursor)] : []),
      limit(pageSize),
    ];
    const snap = await getDocs(query(colRef, ...constraints));
    if (snap.empty) {
      break;
    }
    docs.push(...snap.docs);
    if (snap.docs.length < pageSize) {
      break;
    }
    cursor = snap.docs[snap.docs.length - 1];
    if (page === maxPages - 1) {
      truncated = true;
    }
  }

  return { docs, truncated };
}

export async function fetchUserCloudFarmData(
  uid: string,
  isAdmin: boolean
): Promise<CloudFarmSnapshot> {
  const blocksPath = 'blocks';
  let blocks: BlockProfile[] = [];
  let isTruncated = false;

  try {
    const { docs: blockDocs, truncated } = await fetchAllDocsPaginated(
      collection(db, blocksPath),
      isAdmin ? [] : [where('ownerUid', '==', uid)],
      DEFAULT_PAGE_SIZE,
      DEFAULT_MAX_PAGES
    );
    if (truncated) isTruncated = true;

    blocks = blockDocs
      .map((d) => {
        const data = d.data();
        if (typeof data.planting_date !== 'string' || typeof data.total_plants !== 'number') {
          return null;
        }
        const rawCreatedAt = typeof data.created_at === 'string' ? data.created_at.trim() : '';
        const normalizedCreatedAt = /^\d{4}-\d{2}-\d{2}/.test(rawCreatedAt)
          ? rawCreatedAt.slice(0, 10)
          : new Date().toISOString().slice(0, 10);
        return {
          id: String(data.id ?? d.id),
          farmer_name: String(data.farmer_name ?? ''),
          village_name: String(data.village_name ?? ''),
          farmer_group_code: String(data.farmer_group_code ?? ''),
          treatment_cohort:
            data.treatment_cohort === 'PERLAKUAN_BUDIDAYA_TERPADU' ||
            data.treatment_cohort === 'DEMPLOT_PENDAMPINGAN' ||
            data.treatment_cohort === 'BLOK_KONTROL_SWADAYA'
              ? data.treatment_cohort
              : 'PERLAKUAN_BUDIDAYA_TERPADU',
          block_name: String(data.block_name ?? ''),
          area_ha: Number(data.area_ha ?? 1),
          planting_date: String(data.planting_date),
          planting_spacing:
            data.planting_spacing === '70x20' ||
            data.planting_spacing === '75x20' ||
            data.planting_spacing === '75x25' ||
            data.planting_spacing === 'jajar_legowo'
              ? data.planting_spacing
              : '75x20',
          variety_type:
            data.variety_type === 'hibrida' ||
            data.variety_type === 'komposit' ||
            data.variety_type === 'jagung_manis' ||
            data.variety_type === 'jagung_pulut'
              ? data.variety_type
              : 'hibrida',
          variety_code:
            typeof data.variety_code === 'string' && data.variety_code.trim()
              ? data.variety_code
              : undefined,
          variety_name:
            typeof data.variety_name === 'string' && data.variety_name.trim()
              ? data.variety_name
              : undefined,
          total_plants: Number(data.total_plants ?? 66667),
          soil_type:
            data.soil_type === 'mineral_fertile' ||
            data.soil_type === 'pmk' ||
            data.soil_type === 'sandy' ||
            data.soil_type === 'tidal_swamp'
              ? data.soil_type
              : 'mineral_fertile',
          topography:
            data.topography === 'flat' ||
            data.topography === 'undulating' ||
            data.topography === 'hilly'
              ? data.topography
              : 'flat',
          seed_status:
            data.seed_status === 'certified' || data.seed_status === 'non_certified'
              ? data.seed_status
              : 'certified',
          center_lat: typeof data.center_lat === 'number' ? data.center_lat : null,
          center_lng: typeof data.center_lng === 'number' ? data.center_lng : null,
          lab_correction: data.lab_correction ?? undefined,
          active_season:
            typeof data.active_season === 'number' && data.active_season >= 1
              ? Math.floor(data.active_season)
              : 1,
          season_archives: Array.isArray(data.season_archives) ? data.season_archives : undefined,
          last_weather:
            data.last_weather && typeof data.last_weather === 'object'
              ? (data.last_weather as BlockWeatherSnapshot)
              : undefined,
          archived: Boolean(data.archived),
          archived_at: typeof data.archived_at === 'string' ? data.archived_at : undefined,
          ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : undefined,
          created_at: normalizedCreatedAt,
        } as BlockProfile;
      })
      .filter((b): b is BlockProfile => b !== null);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, blocksPath);
  }

  const harvests: HarvestLog[] = [];
  const fertilizations: FertilizationLog[] = [];
  const cashbook: CashbookEntry[] = [];
  const diagnostics: DiagnosticReport[] = [];

  // Process blocks in bounded concurrency chunks so large researcher datasets stay responsive
  const BLOCK_CONCURRENCY = 5;
  for (let start = 0; start < blocks.length; start += BLOCK_CONCURRENCY) {
    const chunk = blocks.slice(start, start + BLOCK_CONCURRENCY);
    const chunkResults = await Promise.all(
      chunk.map(async (blk) => {
        const bid = sanitizeDocId(blk.id);
        const [hRes, fRes, cRes, dRes] = await Promise.all([
          fetchAllDocsPaginated(collection(db, `blocks/${bid}/harvests`)).catch((err) =>
            handleFirestoreError(err, OperationType.LIST, `blocks/${bid}/harvests`)
          ),
          fetchAllDocsPaginated(collection(db, `blocks/${bid}/fertilizations`)).catch((err) =>
            handleFirestoreError(err, OperationType.LIST, `blocks/${bid}/fertilizations`)
          ),
          fetchAllDocsPaginated(collection(db, `blocks/${bid}/cashbook`)).catch((err) =>
            handleFirestoreError(err, OperationType.LIST, `blocks/${bid}/cashbook`)
          ),
          fetchAllDocsPaginated(collection(db, `blocks/${bid}/diagnostics`)).catch((err) =>
            handleFirestoreError(err, OperationType.LIST, `blocks/${bid}/diagnostics`)
          ),
        ]);
        return { bid, hRes, fRes, cRes, dRes };
      })
    );

    for (const { bid, hRes, fRes, cRes, dRes } of chunkResults) {
      if (hRes.truncated || fRes.truncated || cRes.truncated || dRes.truncated) {
        isTruncated = true;
      }

      for (const d of hRes.docs) {
      const data = d.data();
      harvests.push({
        id: String(data.id ?? d.id),
        block_id: String(data.block_id ?? bid),
        season_number:
          typeof data.season_number === 'number' && data.season_number >= 1
            ? Math.floor(data.season_number)
            : 1,
        date: String(data.date ?? ''),
        gross_weight_kg: Number(data.gross_weight_kg ?? 0),
        moisture_pct: Number(data.moisture_pct ?? 14),
        harvest_form: data.harvest_form ?? 'pipilan',
        dry_shelled_14_kg: Number(data.dry_shelled_14_kg ?? 0),
        price_per_kg_idr: Number(data.price_per_kg_idr ?? 0),
        hst_at_harvest: typeof data.hst_at_harvest === 'number' ? data.hst_at_harvest : null,
        gross_revenue_idr: Number(data.gross_revenue_idr ?? 0),
        notes: typeof data.notes === 'string' ? data.notes : undefined,
      });
    }

      for (const d of fRes.docs) {
        const data = d.data();
        fertilizations.push({
          id: String(data.id ?? d.id),
          block_id: String(data.block_id ?? bid),
          season_number:
            typeof data.season_number === 'number' && data.season_number >= 1
              ? Math.floor(data.season_number)
              : 1,
          date: String(data.date ?? ''),
          fertilizer_type: data.fertilizer_type,
          total_kg: Number(data.total_kg ?? 0),
          sacks_used: Number(data.sacks_used ?? 0),
          fertilizer_cost_idr: Number(data.fertilizer_cost_idr ?? 0),
          labor_cost_idr: Number(data.labor_cost_idr ?? 0),
          split_phase: String(data.split_phase ?? ''),
          risk_override_confirmed: Boolean(data.risk_override_confirmed),
          notes: typeof data.notes === 'string' ? data.notes : undefined,
        });
      }

      for (const d of cRes.docs) {
        const data = d.data();
        cashbook.push({
          id: String(data.id ?? d.id),
          block_id: String(data.block_id ?? bid),
          season_number:
            typeof data.season_number === 'number' && data.season_number >= 1
              ? Math.floor(data.season_number)
              : 1,
          date: String(data.date ?? ''),
          type: data.type,
          category: data.category,
          description: String(data.description ?? ''),
          amount_idr: Number(data.amount_idr ?? 0),
          linked_ref_id: typeof data.linked_ref_id === 'string' ? data.linked_ref_id : undefined,
        });
      }

      for (const d of dRes.docs) {
        const data = d.data();
        diagnostics.push({
          id: String(data.id ?? d.id),
          block_id: String(data.block_id ?? bid),
          season_number:
            typeof data.season_number === 'number' && data.season_number >= 1
              ? Math.floor(data.season_number)
              : 1,
          date: String(data.date ?? ''),
          zone: data.zone,
          symptom: data.symptom,
          spread_pattern: data.spread_pattern,
          has_gps_photo: Boolean(data.has_gps_photo),
          photo_coords: typeof data.photo_coords === 'string' ? data.photo_coords : undefined,
          photo_storage_path:
            typeof data.photo_storage_path === 'string' ? data.photo_storage_path : undefined,
          photo_url: typeof data.photo_url === 'string' ? data.photo_url : undefined,
          gps_source:
            data.gps_source === 'device' || data.gps_source === 'block_center'
              ? data.gps_source
              : undefined,
          has_fertilizer_history_12m: Boolean(data.has_fertilizer_history_12m),
          differential_checks_verified: Array.isArray(data.differential_checks_verified)
            ? data.differential_checks_verified.map(String)
            : [],
          evidence_score: Number(data.evidence_score ?? 0),
          gate_tier: data.gate_tier,
          recheck_date: String(data.recheck_date ?? ''),
          resolution_status:
            data.resolution_status === 'resolved' || data.resolution_status === 'active'
              ? data.resolution_status
              : undefined,
          resolved_at: typeof data.resolved_at === 'string' ? data.resolved_at : undefined,
          resolution_note: typeof data.resolution_note === 'string' ? data.resolution_note : undefined,
          notes: typeof data.notes === 'string' ? data.notes : undefined,
          source_module: data.source_module ?? undefined,
          condition_code: typeof data.condition_code === 'string' ? data.condition_code : undefined,
          condition_title: typeof data.condition_title === 'string' ? data.condition_title : undefined,
          severity_level: data.severity_level ?? undefined,
        });
      }
    }
  }

  return { blocks, harvests, fertilizations, cashbook, diagnostics, isTruncated };
}

function isMissingDocOrRuleRejectError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = 'code' in err ? String((err as { code?: unknown }).code) : '';
  const msg = err instanceof Error ? err.message : String(err);
  return (
    code === 'not-found' ||
    code === 'permission-denied' ||
    /not-found|no document to update|missing or insufficient permissions|permission-denied/i.test(msg)
  );
}

function isNotFoundError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = 'code' in err ? String((err as { code?: unknown }).code) : '';
  const msg = err instanceof Error ? err.message : String(err);
  return code === 'not-found' || /no document to update/i.test(msg);
}

const ALLOWED_BLOCK_KEYS = new Set<string>(BLOCK_ALLOWED_KEYS);

function extractFirestoreCode(err: unknown): string {
  return err && typeof err === 'object' && 'code' in err
    ? String((err as { code?: unknown }).code ?? '')
    : '';
}

async function readAuthTokenDiag(): Promise<{
  tokenEmailVerified: boolean;
  tokenHasEmail: boolean;
  emailMatchesAdminList: boolean;
  hasAdminDoc: boolean;
}> {
  const current = auth.currentUser;
  if (!current) {
    return {
      tokenEmailVerified: false,
      tokenHasEmail: false,
      emailMatchesAdminList: false,
      hasAdminDoc: false,
    };
  }
  let hasAdminDoc = false;
  try {
    const adminSnap = await getDoc(doc(db, 'admins', current.uid));
    hasAdminDoc = adminSnap.exists();
  } catch {
    hasAdminDoc = false;
  }
  try {
    const tokenRes = await current.getIdTokenResult(false);
    const emailClaim = typeof tokenRes.claims.email === 'string' ? tokenRes.claims.email.toLowerCase() : '';
    return {
      tokenEmailVerified: tokenRes.claims.email_verified === true,
      tokenHasEmail: emailClaim.length > 0,
      emailMatchesAdminList: BOOTSTRAPPED_ADMIN_EMAILS.includes(emailClaim),
      hasAdminDoc,
    };
  } catch {
    return {
      tokenEmailVerified: false,
      tokenHasEmail: false,
      emailMatchesAdminList: false,
      hasAdminDoc,
    };
  }
}

async function upsertOrRepairBlockDoc(
  blockRef: ReturnType<typeof doc>,
  block: BlockProfile,
  fallbackOwnerUid: string,
  stage: string,
  initialErrCode?: string,
  options?: { preserveExistingOptional?: boolean }
): Promise<void> {
  let snap;
  let fromCache = false;
  try {
    snap = await getDocFromServer(blockRef);
    fromCache = Boolean(snap.metadata?.fromCache);
  } catch {
    snap = await getDoc(blockRef);
    fromCache = true;
  }
  if (!snap.exists()) {
    const createOwner = auth.currentUser?.uid || fallbackOwnerUid;
    try {
      await setDoc(blockRef, {
        ...buildFirestoreBlockPayload(block, createOwner),
        id: sanitizeDocId(blockRef.id),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (writeErr) {
      throw Object.assign(
        writeErr instanceof Error ? writeErr : new Error(String(writeErr)),
        {
          __bpjDiag: {
            stage,
            repairMethod: 'setCreate',
            errCode: extractFirestoreCode(writeErr),
            existingSchema: summarizeBlockSchemaForDiag(blockRef.id, auth.currentUser?.uid, null),
          },
        }
      );
    }
    return;
  }

  const ex = snap.data() as Record<string, unknown>;
  const existingOwner =
    typeof ex.ownerUid === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(ex.ownerUid)
      ? ex.ownerUid
      : null;
  const resolvedOwner = existingOwner || auth.currentUser?.uid || fallbackOwnerUid;
  const basePayload = buildFirestoreBlockPayload(block, resolvedOwner);
  const preservedId = sanitizeDocId(blockRef.id);
  const hasValidExistingCreatedAtStr =
    typeof ex.created_at === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(ex.created_at);
  const preservedCreatedAtStr = hasValidExistingCreatedAtStr
    ? (ex.created_at as string)
    : (basePayload.created_at as string);
  const hasTimestampCreatedAt = Boolean(
    ex.createdAt && typeof (ex.createdAt as { toMillis?: unknown }).toMillis === 'function'
  );

  if (hasTimestampCreatedAt) {
    // Preserve valid existing lab_correction / season_archives / coords if caller's fallback snapshot omitted them
    const effectiveLab =
      basePayload.lab_correction !== null
        ? basePayload.lab_correction
        : ex.lab_correction && typeof ex.lab_correction === 'object'
          ? sanitizeLabCorrection(ex.lab_correction as LabCorrection)
          : null;
    const effectiveArchives =
      basePayload.season_archives !== null
        ? basePayload.season_archives
        : Array.isArray(ex.season_archives) && ex.season_archives.length > 0
          ? sanitizeSeasonArchives(ex.season_archives as BlockProfile['season_archives'])
          : null;
    const effectiveLat =
      basePayload.center_lat !== null
        ? basePayload.center_lat
        : typeof ex.center_lat === 'number' && Number.isFinite(ex.center_lat)
          ? Math.min(90, Math.max(-90, ex.center_lat))
          : null;
    const effectiveLng =
      basePayload.center_lng !== null
        ? basePayload.center_lng
        : typeof ex.center_lng === 'number' && Number.isFinite(ex.center_lng)
          ? Math.min(180, Math.max(-180, ex.center_lng))
          : null;

    const preserveOptional = Boolean(options?.preserveExistingOptional);
    const effectiveActiveSeason =
      preserveOptional && typeof ex.active_season === 'number' && ex.active_season >= 1
        ? ex.active_season
        : preserveOptional && !('active_season' in ex)
          ? undefined
          : basePayload.active_season;
    const effectiveArchived =
      preserveOptional && typeof ex.archived === 'boolean'
        ? ex.archived
        : preserveOptional && !('archived' in ex)
          ? undefined
          : basePayload.archived;
    const effectiveArchivedAt =
      preserveOptional && ('archived_at' in ex)
        ? (ex.archived_at ?? null)
        : preserveOptional && !('archived_at' in ex)
          ? undefined
          : basePayload.archived_at;
    const effectiveVarietyCode =
      preserveOptional && ('variety_code' in ex)
        ? (ex.variety_code ?? null)
        : preserveOptional && !('variety_code' in ex)
          ? undefined
          : basePayload.variety_code;
    const effectiveVarietyName =
      preserveOptional && ('variety_name' in ex)
        ? (ex.variety_name ?? null)
        : preserveOptional && !('variety_name' in ex)
          ? undefined
          : basePayload.variety_name;

    const updatePayload: Record<string, unknown> = {
      farmer_name: basePayload.farmer_name,
      village_name: basePayload.village_name,
      farmer_group_code: basePayload.farmer_group_code,
      treatment_cohort: basePayload.treatment_cohort,
      block_name: basePayload.block_name,
      area_ha: basePayload.area_ha,
      planting_date: basePayload.planting_date,
      planting_spacing: basePayload.planting_spacing,
      variety_type: basePayload.variety_type,
      ...(effectiveVarietyCode !== undefined ? { variety_code: effectiveVarietyCode } : {}),
      ...(effectiveVarietyName !== undefined ? { variety_name: effectiveVarietyName } : {}),
      total_plants: basePayload.total_plants,
      soil_type: basePayload.soil_type,
      topography: basePayload.topography,
      seed_status: basePayload.seed_status,
      center_lat: effectiveLat,
      center_lng: effectiveLng,
      lab_correction: effectiveLab,
      ...(effectiveActiveSeason !== undefined ? { active_season: effectiveActiveSeason } : {}),
      season_archives: effectiveArchives,
      last_weather: basePayload.last_weather,
      ...(effectiveArchived !== undefined ? { archived: effectiveArchived } : {}),
      ...(effectiveArchivedAt !== undefined ? { archived_at: effectiveArchivedAt } : {}),
      updatedAt: serverTimestamp(),
    };
    if (ex.id !== preservedId) {
      updatePayload.id = preservedId;
    }
    if (!existingOwner) {
      updatePayload.ownerUid = basePayload.ownerUid;
    }
    if (!hasValidExistingCreatedAtStr) {
      updatePayload.created_at = preservedCreatedAtStr;
    }
    for (const key of Object.keys(ex)) {
      if (!ALLOWED_BLOCK_KEYS.has(key)) {
        updatePayload[key] = deleteField();
      }
    }
    const updateDiagPreview = summarizeBlockUpdateDiag(
      blockRef.id,
      ex,
      updatePayload,
      { ...ex, ...updatePayload }
    );
    const hasUnknownKeys = Object.keys(ex).some((key) => !ALLOWED_BLOCK_KEYS.has(key));
    const canTryMinimalDiff =
      !hasUnknownKeys &&
      ex.id === preservedId &&
      Boolean(existingOwner) &&
      hasValidExistingCreatedAtStr;

    let minimalAttemptErrCode: string | undefined;
    if (canTryMinimalDiff) {
      const minimalPayload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      for (const key of updateDiagPreview.changedKeys) {
        if (key === 'updatedAt' || !ALLOWED_BLOCK_KEYS.has(key)) continue;
        if (key in updatePayload) {
          minimalPayload[key] = updatePayload[key];
        }
      }
      try {
        await updateDoc(blockRef, minimalPayload);
        return;
      } catch (minErr) {
        minimalAttemptErrCode = extractFirestoreCode(minErr);
      }
    }

    try {
      await updateDoc(blockRef, updatePayload);
    } catch (writeErr) {
      const mergedIncoming: Record<string, unknown> = {
        ...ex,
        ...updatePayload,
      };
      for (const key of Object.keys(ex)) {
        if (!ALLOWED_BLOCK_KEYS.has(key)) {
          delete mergedIncoming[key];
        }
      }
      const authTokenDiag = await readAuthTokenDiag();
      const updateDiag = summarizeBlockUpdateDiag(blockRef.id, ex, updatePayload, mergedIncoming);
      throw Object.assign(
        writeErr instanceof Error ? writeErr : new Error(String(writeErr)),
        {
          __bpjDiag: {
            stage,
            repairMethod: 'updateRepair',
            errCode: extractFirestoreCode(writeErr),
            ...(initialErrCode ? { initialErrCode } : {}),
            ...(minimalAttemptErrCode ? { minimalAttemptErrCode } : {}),
            fromCache,
            authTokenDiag,
            existingSchema: summarizeBlockSchemaForDiag(blockRef.id, auth.currentUser?.uid, ex),
            existingRuleFailures: listBlockRuleFailures(ex, blockRef.id, auth.currentUser?.uid, {
              requireTimestamps: true,
            }),
            incomingRuleFailures: listBlockRuleFailures(mergedIncoming, blockRef.id, auth.currentUser?.uid, {
              requireTimestamps: false,
            }),
            changedKeys: updateDiag.changedKeys,
            immutability: updateDiag.immutability,
            nestedDiag: updateDiag.nestedDiag,
            updateKeys: Object.keys(updatePayload),
          },
        }
      );
    }
    return;
  }

  try {
    await setDoc(blockRef, {
      ...basePayload,
      id: preservedId,
      ownerUid: existingOwner ?? basePayload.ownerUid,
      created_at: preservedCreatedAtStr,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (writeErr) {
    throw Object.assign(
      writeErr instanceof Error ? writeErr : new Error(String(writeErr)),
      {
        __bpjDiag: {
          stage,
          repairMethod: 'setRepair',
          errCode: extractFirestoreCode(writeErr),
          existingSchema: summarizeBlockSchemaForDiag(blockRef.id, auth.currentUser?.uid, ex),
        },
      }
    );
  }
}

function readAttachedDiag(err: unknown, fallbackStage: string): Record<string, unknown> {
  if (err && typeof err === 'object' && '__bpjDiag' in err) {
    const diag = (err as { __bpjDiag?: unknown }).__bpjDiag;
    if (diag && typeof diag === 'object') {
      return diag as Record<string, unknown>;
    }
  }
  return {
    stage: fallbackStage,
    repairMethod: 'none',
    errCode: extractFirestoreCode(err),
  };
}

export async function saveBlockToFirestore(block: BlockProfile, ownerUid: string): Promise<void> {
  const bid = sanitizeDocId(block.id);
  const path = `blocks/${bid}`;
  const blockRef = doc(db, 'blocks', bid);
  try {
    await setDoc(blockRef, {
      ...buildFirestoreBlockPayload(block, ownerUid),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isMissingDocOrRuleRejectError(err)) {
      try {
        const snap = await getDocFromServer(blockRef).catch(() => getDoc(blockRef));
        if (snap.exists()) {
          await upsertOrRepairBlockDoc(
            blockRef,
            block,
            block.ownerUid || ownerUid || auth.currentUser?.uid || '',
            'saveBlock',
            extractFirestoreCode(err)
          );
          return;
        }
      } catch (repairErr) {
        handleFirestoreError(
          repairErr,
          OperationType.CREATE,
          path,
          readAttachedDiag(repairErr, 'saveBlock')
        );
      }
    }
    handleFirestoreError(err, OperationType.CREATE, path, readAttachedDiag(err, 'saveBlock'));
  }
}

export async function updateBlockLabInFirestore(
  blockId: string,
  lab: LabCorrection,
  fallbackBlock?: BlockProfile,
  ownerUid?: string
): Promise<void> {
  const bid = sanitizeDocId(blockId);
  const path = `blocks/${bid}`;
  const blockRef = doc(db, 'blocks', bid);
  try {
    await updateDoc(blockRef, {
      lab_correction: sanitizeLabCorrection(lab),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    const initialErrCode = extractFirestoreCode(err);
    if (initialErrCode === 'permission-denied' && auth.currentUser?.emailVerified) {
      try {
        await auth.currentUser.getIdToken(true);
        await updateDoc(blockRef, {
          lab_correction: sanitizeLabCorrection(lab),
          updatedAt: serverTimestamp(),
        });
        return;
      } catch {
        // Fall through to repair path below
      }
    }
    const resolvedOwner = fallbackBlock?.ownerUid || ownerUid || auth.currentUser?.uid;
    if (fallbackBlock && resolvedOwner && isMissingDocOrRuleRejectError(err)) {
      try {
        await upsertOrRepairBlockDoc(
          blockRef,
          { ...fallbackBlock, lab_correction: lab },
          resolvedOwner,
          'updateBlockLab',
          initialErrCode,
          { preserveExistingOptional: true }
        );
        return;
      } catch (upsertErr) {
        handleFirestoreError(
          upsertErr,
          OperationType.UPDATE,
          path,
          readAttachedDiag(upsertErr, 'updateBlockLab')
        );
      }
    }
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      path,
      readAttachedDiag(err, 'updateBlockLab')
    );
  }
}

export async function updateBlockProfileInFirestore(
  block: BlockProfile,
  ownerUid: string
): Promise<void> {
  const bid = sanitizeDocId(block.id);
  const path = `blocks/${bid}`;
  const blockRef = doc(db, 'blocks', bid);
  const payload = buildFirestoreBlockPayload(block, ownerUid);
  const directUpdatePayload = {
    farmer_name: payload.farmer_name,
    village_name: payload.village_name,
    farmer_group_code: payload.farmer_group_code,
    treatment_cohort: payload.treatment_cohort,
    block_name: payload.block_name,
    area_ha: payload.area_ha,
    planting_date: payload.planting_date,
    planting_spacing: payload.planting_spacing,
    variety_type: payload.variety_type,
    variety_code: payload.variety_code,
    variety_name: payload.variety_name,
    total_plants: payload.total_plants,
    soil_type: payload.soil_type,
    topography: payload.topography,
    seed_status: payload.seed_status,
    center_lat: payload.center_lat,
    center_lng: payload.center_lng,
    lab_correction: payload.lab_correction,
    active_season: payload.active_season,
    season_archives: sanitizeSeasonArchives(block.season_archives),
    last_weather: sanitizeWeatherSnapshot(block.last_weather),
    archived: payload.archived,
    archived_at: payload.archived_at,
    updatedAt: serverTimestamp(),
  };
  try {
    await updateDoc(blockRef, directUpdatePayload);
  } catch (err) {
    const initialErrCode = extractFirestoreCode(err);
    if (initialErrCode === 'permission-denied' && auth.currentUser?.emailVerified) {
      try {
        await auth.currentUser.getIdToken(true);
        await updateDoc(blockRef, directUpdatePayload);
        return;
      } catch {
        // Fall through to repair path below
      }
    }
    if (isMissingDocOrRuleRejectError(err)) {
      const resolvedOwner = block.ownerUid || ownerUid || auth.currentUser?.uid || '';
      try {
        await upsertOrRepairBlockDoc(
          blockRef,
          block,
          resolvedOwner,
          'updateBlockProfile',
          initialErrCode
        );
        return;
      } catch (upsertErr) {
        handleFirestoreError(
          upsertErr,
          OperationType.UPDATE,
          path,
          readAttachedDiag(upsertErr, 'updateBlockProfile')
        );
      }
    }
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      path,
      readAttachedDiag(err, 'updateBlockProfile')
    );
  }
}

export async function updateBlockCoordsInFirestore(
  blockId: string,
  lat: number,
  lng: number,
  fallbackBlock?: BlockProfile,
  ownerUid?: string
): Promise<void> {
  const bid = sanitizeDocId(blockId);
  const path = `blocks/${bid}`;
  const blockRef = doc(db, 'blocks', bid);
  const clampedLat = Number.isFinite(lat) ? Math.min(90, Math.max(-90, lat)) : 0;
  const clampedLng = Number.isFinite(lng) ? Math.min(180, Math.max(-180, lng)) : 0;
  const payload = {
    center_lat: clampedLat,
    center_lng: clampedLng,
    updatedAt: serverTimestamp(),
  };
  try {
    await updateDoc(blockRef, payload);
  } catch (err) {
    const initialErrCode = extractFirestoreCode(err);
    if (initialErrCode === 'permission-denied' && auth.currentUser?.emailVerified) {
      try {
        await auth.currentUser.getIdToken(true);
        await updateDoc(blockRef, payload);
        return;
      } catch {
        // Fall through to repair path below
      }
    }
    const resolvedOwner = fallbackBlock?.ownerUid || ownerUid || auth.currentUser?.uid;
    if (fallbackBlock && resolvedOwner && isMissingDocOrRuleRejectError(err)) {
      try {
        await upsertOrRepairBlockDoc(
          blockRef,
          { ...fallbackBlock, center_lat: clampedLat, center_lng: clampedLng },
          resolvedOwner,
          'updateBlockCoords',
          initialErrCode,
          { preserveExistingOptional: true }
        );
        return;
      } catch (upsertErr) {
        handleFirestoreError(
          upsertErr,
          OperationType.UPDATE,
          path,
          readAttachedDiag(upsertErr, 'updateBlockCoords')
        );
      }
    }
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      path,
      readAttachedDiag(err, 'updateBlockCoords')
    );
  }
}

export async function updateBlockArchiveInFirestore(
  blockId: string,
  archived: boolean,
  archivedAt: string | null,
  fallbackBlock?: BlockProfile,
  ownerUid?: string
): Promise<void> {
  const bid = sanitizeDocId(blockId);
  const path = `blocks/${bid}`;
  const blockRef = doc(db, 'blocks', bid);
  try {
    await updateDoc(blockRef, {
      archived,
      archived_at: archived && archivedAt ? archivedAt : null,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    const initialErrCode = extractFirestoreCode(err);
    if (initialErrCode === 'permission-denied' && auth.currentUser?.emailVerified) {
      try {
        await auth.currentUser.getIdToken(true);
        await updateDoc(blockRef, {
          archived,
          archived_at: archived && archivedAt ? archivedAt : null,
          updatedAt: serverTimestamp(),
        });
        return;
      } catch {
        // Fall through to repair path below
      }
    }
    const resolvedOwner = fallbackBlock?.ownerUid || ownerUid || auth.currentUser?.uid;
    if (fallbackBlock && resolvedOwner && isMissingDocOrRuleRejectError(err)) {
      try {
        await upsertOrRepairBlockDoc(
          blockRef,
          {
            ...fallbackBlock,
            archived,
            archived_at: archived && archivedAt ? archivedAt : undefined,
          },
          resolvedOwner,
          'updateBlockArchive',
          initialErrCode
        );
        return;
      } catch (upsertErr) {
        handleFirestoreError(
          upsertErr,
          OperationType.UPDATE,
          path,
          readAttachedDiag(upsertErr, 'updateBlockArchive')
        );
      }
    }
    handleFirestoreError(
      err,
      OperationType.UPDATE,
      path,
      readAttachedDiag(err, 'updateBlockArchive')
    );
  }
}

export async function deleteBlockInFirestore(blockId: string): Promise<void> {
  const bid = sanitizeDocId(blockId);
  const path = `blocks/${bid}`;
  const subcollections = ['harvests', 'fertilizations', 'cashbook', 'diagnostics'] as const;
  const BATCH_LIMIT = 400;
  const MAX_DELETE_ROUNDS = 250; // Up to 100,000 docs per subcollection

  try {
    // Paginated cascade delete: exhaust every subcollection completely BEFORE deleting parent block
    // so Firestore Rules parent-ownership checks pass and zero orphan child documents remain.
    for (const sub of subcollections) {
      const subColRef = collection(db, `blocks/${bid}/${sub}`);
      let emptied = false;

      for (let round = 0; round < MAX_DELETE_ROUNDS; round++) {
        const snap = await getDocs(query(subColRef, orderBy(documentId()), limit(BATCH_LIMIT)));
        if (snap.empty) {
          emptied = true;
          break;
        }
        const batch = writeBatch(db);
        for (const d of snap.docs) {
          batch.delete(d.ref);
        }
        await batch.commit();
        if (snap.docs.length < BATCH_LIMIT) {
          emptied = true;
          break;
        }
      }

      if (!emptied) {
        throw new Error(
          `Penghapusan subkoleksi ${sub} belum selesai setelah ${MAX_DELETE_ROUNDS} batch. Dokumen induk petak dipertahankan agar tidak meninggalkan data yatim.`
        );
      }
    }

    await deleteDoc(doc(db, 'blocks', bid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export interface WeatherCloudSyncResult {
  synced: boolean;
  errorCode?: string;
}

export async function updateBlockWeatherInFirestore(
  blockId: string,
  weather: BlockWeatherSnapshot,
  fallbackBlock?: BlockProfile,
  ownerUid?: string
): Promise<WeatherCloudSyncResult> {
  const bid = sanitizeDocId(blockId);
  const path = `blocks/${bid}`;
  const blockRef = doc(db, 'blocks', bid);
  const sanitizedWeather = sanitizeWeatherSnapshot(weather);
  const coreWeather = sanitizedWeather
    ? {
        status: sanitizedWeather.status,
        rainfall_7d_mm: sanitizedWeather.rainfall_7d_mm,
        dry_days_consecutive: sanitizedWeather.dry_days_consecutive,
        updated_at: sanitizedWeather.updated_at,
      }
    : null;
  try {
    await updateDoc(blockRef, {
      last_weather: sanitizedWeather,
      updatedAt: serverTimestamp(),
    });
    return { synced: true };
  } catch (err) {
    if (isFirestoreOfflineError(err)) {
      return { synced: false, errorCode: 'offline' };
    }
    const initialErrCode = extractFirestoreCode(err);
    let coreWeatherErrCode: string | undefined;
    // If the ID token is stale or claims changed, refresh once and retry
    if (initialErrCode === 'permission-denied' && auth.currentUser?.emailVerified) {
      try {
        await auth.currentUser.getIdToken(true);
        await updateDoc(blockRef, {
          last_weather: sanitizedWeather,
          updatedAt: serverTimestamp(),
        });
        return { synced: true };
      } catch {
        // Try compact 4-field weather payload to isolate nested forecast/label rejection
        if (coreWeather) {
          try {
            await updateDoc(blockRef, {
              last_weather: coreWeather,
              updatedAt: serverTimestamp(),
            });
            return { synced: true };
          } catch (coreErr) {
            coreWeatherErrCode = extractFirestoreCode(coreErr);
          }
        }
      }
    }
    const resolvedOwner = fallbackBlock?.ownerUid || ownerUid || auth.currentUser?.uid;
    const isOwnedByCurrentUser = Boolean(
      auth.currentUser?.uid && resolvedOwner === auth.currentUser.uid
    );
    if (
      fallbackBlock &&
      resolvedOwner &&
      isOwnedByCurrentUser &&
      isMissingDocOrRuleRejectError(err)
    ) {
      try {
        await upsertOrRepairBlockDoc(
          blockRef,
          { ...fallbackBlock, last_weather: weather },
          resolvedOwner,
          'updateBlockWeather',
          initialErrCode,
          { preserveExistingOptional: true }
        );
        return { synced: true };
      } catch (upsertErr) {
        if (isFirestoreOfflineError(upsertErr)) {
          return { synced: false, errorCode: 'offline' };
        }
        const diag = {
          ...readAttachedDiag(upsertErr, 'updateBlockWeather'),
          ...(coreWeatherErrCode ? { coreWeatherErrCode } : {}),
        };
        console.warn('Weather cache cloud sync skipped (kept locally):', path, diag);
        return {
          synced: false,
          errorCode: extractFirestoreCode(upsertErr) || initialErrCode || 'unknown',
        };
      }
    }
    const diag = {
      ...readAttachedDiag(err, 'updateBlockWeather'),
      ...(initialErrCode ? { initialErrCode } : {}),
      ...(coreWeatherErrCode ? { coreWeatherErrCode } : {}),
      isOwnedByCurrentUser,
      authTokenDiag: await readAuthTokenDiag(),
    };
    console.warn('Weather cache cloud sync skipped (kept locally):', path, diag);
    return { synced: false, errorCode: initialErrCode || 'unknown' };
  }
}

export async function saveHarvestToFirestore(
  harvest: HarvestLog,
  cashEntry: CashbookEntry,
  ownerUid: string
): Promise<void> {
  const bid = sanitizeDocId(harvest.block_id);
  const hid = sanitizeDocId(harvest.id);
  const cid = sanitizeDocId(cashEntry.id);
  const batch = writeBatch(db);
  batch.set(doc(db, 'blocks', bid, 'harvests', hid), {
    ...buildFirestoreHarvestPayload(harvest, ownerUid),
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'blocks', bid, 'cashbook', cid), {
    ...buildFirestoreCashbookPayload(cashEntry, ownerUid),
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `blocks/${bid}/harvests/${hid}`);
  }
}

export async function updateHarvestInFirestore(
  harvest: HarvestLog,
  cashEntry: CashbookEntry,
  ownerUid: string
): Promise<void> {
  const bid = sanitizeDocId(harvest.block_id);
  const hid = sanitizeDocId(harvest.id);
  const cid = sanitizeDocId(cashEntry.id);
  const hPayload = buildFirestoreHarvestPayload(harvest, ownerUid);
  const cPayload = buildFirestoreCashbookPayload(cashEntry, ownerUid);
  const cashRef = doc(db, 'blocks', bid, 'cashbook', cid);
  try {
    const cashSnap = await getDoc(cashRef);
    const batch = writeBatch(db);
    batch.update(doc(db, 'blocks', bid, 'harvests', hid), {
      season_number: hPayload.season_number,
      date: hPayload.date,
      gross_weight_kg: hPayload.gross_weight_kg,
      moisture_pct: hPayload.moisture_pct,
      harvest_form: hPayload.harvest_form,
      dry_shelled_14_kg: hPayload.dry_shelled_14_kg,
      price_per_kg_idr: hPayload.price_per_kg_idr,
      hst_at_harvest: hPayload.hst_at_harvest,
      gross_revenue_idr: hPayload.gross_revenue_idr,
      notes: hPayload.notes,
      updatedAt: serverTimestamp(),
    });
    if (cashSnap.exists()) {
      batch.update(cashRef, {
        season_number: cPayload.season_number,
        date: cPayload.date,
        type: cPayload.type,
        category: cPayload.category,
        description: cPayload.description,
        amount_idr: cPayload.amount_idr,
        linked_ref_id: cPayload.linked_ref_id,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(cashRef, {
        ...cPayload,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    if (isNotFoundError(err)) {
      try {
        await saveHarvestToFirestore(harvest, cashEntry, ownerUid);
        return;
      } catch (upsertErr) {
        handleFirestoreError(upsertErr, OperationType.UPDATE, `blocks/${bid}/harvests/${hid}`);
      }
    }
    handleFirestoreError(err, OperationType.UPDATE, `blocks/${bid}/harvests/${hid}`);
  }
}

export async function deleteHarvestInFirestore(
  blockId: string,
  harvestId: string
): Promise<void> {
  const bid = sanitizeDocId(blockId);
  const hid = sanitizeDocId(harvestId);
  const cid = sanitizeDocId(`csh-${harvestId}`);
  const batch = writeBatch(db);
  batch.delete(doc(db, 'blocks', bid, 'harvests', hid));
  batch.delete(doc(db, 'blocks', bid, 'cashbook', cid));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `blocks/${bid}/harvests/${hid}`);
  }
}

export async function saveFertilizationToFirestore(
  fert: FertilizationLog,
  cashEntries: CashbookEntry[],
  ownerUid: string
): Promise<void> {
  const bid = sanitizeDocId(fert.block_id);
  const fid = sanitizeDocId(fert.id);
  const batch = writeBatch(db);
  batch.set(doc(db, 'blocks', bid, 'fertilizations', fid), {
    ...buildFirestoreFertilizationPayload(fert, ownerUid),
    createdAt: serverTimestamp(),
  });
  for (const ce of cashEntries) {
    const cid = sanitizeDocId(ce.id);
    batch.set(doc(db, 'blocks', bid, 'cashbook', cid), {
      ...buildFirestoreCashbookPayload(ce, ownerUid),
      createdAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `blocks/${bid}/fertilizations/${fid}`);
  }
}

export async function updateFertilizationInFirestore(
  fert: FertilizationLog,
  cashEntries: CashbookEntry[],
  ownerUid: string
): Promise<void> {
  const bid = sanitizeDocId(fert.block_id);
  const fid = sanitizeDocId(fert.id);
  const fPayload = buildFirestoreFertilizationPayload(fert, ownerUid);
  const matId = sanitizeDocId(`csh-f-${fert.id}`);
  const labId = sanitizeDocId(`csh-fl-${fert.id}`);
  const matRef = doc(db, 'blocks', bid, 'cashbook', matId);
  const labRef = doc(db, 'blocks', bid, 'cashbook', labId);

  try {
    const [matSnap, labSnap] = await Promise.all([getDoc(matRef), getDoc(labRef)]);
    const batch = writeBatch(db);
    batch.update(doc(db, 'blocks', bid, 'fertilizations', fid), {
      season_number: fPayload.season_number,
      date: fPayload.date,
      fertilizer_type: fPayload.fertilizer_type,
      total_kg: fPayload.total_kg,
      sacks_used: fPayload.sacks_used,
      fertilizer_cost_idr: fPayload.fertilizer_cost_idr,
      labor_cost_idr: fPayload.labor_cost_idr,
      split_phase: fPayload.split_phase,
      risk_override_confirmed: fPayload.risk_override_confirmed,
      notes: fPayload.notes,
      updatedAt: serverTimestamp(),
    });

    const matEntry = cashEntries.find((c) => c.id === `csh-f-${fert.id}`);
    if (matEntry && matEntry.amount_idr > 0) {
      const p = buildFirestoreCashbookPayload(matEntry, ownerUid);
      if (matSnap.exists()) {
        batch.update(matRef, {
          season_number: p.season_number,
          date: p.date,
          type: p.type,
          category: p.category,
          description: p.description,
          amount_idr: p.amount_idr,
          linked_ref_id: p.linked_ref_id,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(matRef, { ...p, createdAt: serverTimestamp() });
      }
    } else if (matSnap.exists()) {
      batch.delete(matRef);
    }

    const labEntry = cashEntries.find((c) => c.id === `csh-fl-${fert.id}`);
    if (labEntry && labEntry.amount_idr > 0) {
      const p = buildFirestoreCashbookPayload(labEntry, ownerUid);
      if (labSnap.exists()) {
        batch.update(labRef, {
          season_number: p.season_number,
          date: p.date,
          type: p.type,
          category: p.category,
          description: p.description,
          amount_idr: p.amount_idr,
          linked_ref_id: p.linked_ref_id,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(labRef, { ...p, createdAt: serverTimestamp() });
      }
    } else if (labSnap.exists()) {
      batch.delete(labRef);
    }

    await batch.commit();
  } catch (err) {
    if (isNotFoundError(err)) {
      try {
        await saveFertilizationToFirestore(fert, cashEntries, ownerUid);
        return;
      } catch (upsertErr) {
        handleFirestoreError(upsertErr, OperationType.UPDATE, `blocks/${bid}/fertilizations/${fid}`);
      }
    }
    handleFirestoreError(err, OperationType.UPDATE, `blocks/${bid}/fertilizations/${fid}`);
  }
}

export async function deleteFertilizationInFirestore(
  blockId: string,
  fertId: string
): Promise<void> {
  const bid = sanitizeDocId(blockId);
  const fid = sanitizeDocId(fertId);
  const batch = writeBatch(db);
  batch.delete(doc(db, 'blocks', bid, 'fertilizations', fid));
  batch.delete(doc(db, 'blocks', bid, 'cashbook', sanitizeDocId(`csh-f-${fertId}`)));
  batch.delete(doc(db, 'blocks', bid, 'cashbook', sanitizeDocId(`csh-fl-${fertId}`)));
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `blocks/${bid}/fertilizations/${fid}`);
  }
}

export async function saveCashbookToFirestore(
  entry: CashbookEntry,
  ownerUid: string
): Promise<void> {
  const bid = sanitizeDocId(entry.block_id);
  const cid = sanitizeDocId(entry.id);
  const path = `blocks/${bid}/cashbook/${cid}`;
  try {
    await setDoc(doc(db, 'blocks', bid, 'cashbook', cid), {
      ...buildFirestoreCashbookPayload(entry, ownerUid),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateCashbookInFirestore(
  entry: CashbookEntry,
  ownerUid: string
): Promise<void> {
  const bid = sanitizeDocId(entry.block_id);
  const cid = sanitizeDocId(entry.id);
  const path = `blocks/${bid}/cashbook/${cid}`;
  const cashRef = doc(db, 'blocks', bid, 'cashbook', cid);
  const payload = buildFirestoreCashbookPayload(entry, ownerUid);
  try {
    await updateDoc(cashRef, {
      season_number: payload.season_number,
      date: payload.date,
      type: payload.type,
      category: payload.category,
      description: payload.description,
      amount_idr: payload.amount_idr,
      linked_ref_id: payload.linked_ref_id,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isNotFoundError(err)) {
      try {
        await setDoc(cashRef, { ...payload, createdAt: serverTimestamp() });
        return;
      } catch (upsertErr) {
        handleFirestoreError(upsertErr, OperationType.UPDATE, path);
      }
    }
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCashbookInFirestore(
  blockId: string,
  entryId: string
): Promise<void> {
  const bid = sanitizeDocId(blockId);
  const cid = sanitizeDocId(entryId);
  const path = `blocks/${bid}/cashbook/${cid}`;
  try {
    await deleteDoc(doc(db, 'blocks', bid, 'cashbook', cid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveDiagnosticToFirestore(
  report: DiagnosticReport,
  ownerUid: string
): Promise<void> {
  const bid = sanitizeDocId(report.block_id);
  const did = sanitizeDocId(report.id);
  const path = `blocks/${bid}/diagnostics/${did}`;
  try {
    await setDoc(doc(db, 'blocks', bid, 'diagnostics', did), {
      ...buildFirestoreDiagnosticPayload(report, ownerUid),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateDiagnosticInFirestore(
  report: DiagnosticReport,
  ownerUid: string
): Promise<void> {
  const bid = sanitizeDocId(report.block_id);
  const did = sanitizeDocId(report.id);
  const path = `blocks/${bid}/diagnostics/${did}`;
  const diagRef = doc(db, 'blocks', bid, 'diagnostics', did);
  const payload = buildFirestoreDiagnosticPayload(report, ownerUid);
  try {
    await updateDoc(diagRef, {
      season_number: payload.season_number,
      date: payload.date,
      zone: payload.zone,
      symptom: payload.symptom,
      spread_pattern: payload.spread_pattern,
      has_gps_photo: payload.has_gps_photo,
      photo_coords: payload.photo_coords,
      photo_storage_path: payload.photo_storage_path,
      photo_url: payload.photo_url,
      gps_source: payload.gps_source,
      has_fertilizer_history_12m: payload.has_fertilizer_history_12m,
      differential_checks_verified: payload.differential_checks_verified,
      evidence_score: payload.evidence_score,
      gate_tier: payload.gate_tier,
      recheck_date: payload.recheck_date,
      resolution_status: payload.resolution_status,
      resolved_at: payload.resolved_at,
      resolution_note: payload.resolution_note,
      notes: payload.notes,
      source_module: payload.source_module,
      condition_code: payload.condition_code,
      condition_title: payload.condition_title,
      severity_level: payload.severity_level,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (isNotFoundError(err)) {
      try {
        await setDoc(diagRef, { ...payload, createdAt: serverTimestamp() });
        return;
      } catch (upsertErr) {
        handleFirestoreError(upsertErr, OperationType.UPDATE, path);
      }
    }
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteDiagnosticInFirestore(
  blockId: string,
  diagId: string
): Promise<void> {
  const bid = sanitizeDocId(blockId);
  const did = sanitizeDocId(diagId);
  const path = `blocks/${bid}/diagnostics/${did}`;
  try {
    await deleteDoc(doc(db, 'blocks', bid, 'diagnostics', did));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export type UserAccessStatus = 'pending' | 'approved' | 'rejected';

export interface AdminDirectoryUser {
  uid: string;
  displayName: string;
  email: string;
  role: 'farmer' | 'researcher';
  accessStatus: UserAccessStatus;
  isAdmin: boolean;
  isBootstrapped: boolean;
}

export interface AdminDirectoryResult {
  users: AdminDirectoryUser[];
  truncated: boolean;
}

const privateEmailCache = new Map<string, string>();

export async function fetchUserPrivateEmailsBatch(
  uids: string[]
): Promise<Record<string, string>> {
  const uniqueMissing: string[] = [];
  const resolved: Record<string, string> = {};
  for (const rawUid of uids) {
    const uid = sanitizeDocId(rawUid);
    if (!uid) continue;
    if (privateEmailCache.has(uid)) {
      resolved[uid] = privateEmailCache.get(uid) ?? '';
    } else if (!uniqueMissing.includes(uid)) {
      uniqueMissing.push(uid);
    }
  }

  const CONCURRENCY = 10;
  for (let start = 0; start < uniqueMissing.length; start += CONCURRENCY) {
    const chunk = uniqueMissing.slice(start, start + CONCURRENCY);
    await Promise.all(
      chunk.map(async (uid) => {
        let email = '';
        try {
          const privSnap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
          if (privSnap.exists()) {
            email = String(privSnap.data().email ?? '');
          }
        } catch {
          // Non-fatal if private info doc hasn't been written yet
        }
        privateEmailCache.set(uid, email);
        resolved[uid] = email;
      })
    );
  }

  return resolved;
}

export async function fetchAdminDirectoryUsers(options?: {
  resolveEmails?: boolean;
}): Promise<AdminDirectoryResult> {
  const resolveEmails = options?.resolveEmails ?? false;
  try {
    const [usersRes, adminsRes] = await Promise.all([
      fetchAllDocsPaginated(collection(db, 'users'), [], DEFAULT_PAGE_SIZE, DEFAULT_MAX_PAGES),
      fetchAllDocsPaginated(collection(db, 'admins'), [], DEFAULT_PAGE_SIZE, DEFAULT_MAX_PAGES),
    ]);
    const adminEmailMap = new Map<string, string>();
    for (const d of adminsRes.docs) {
      const em = String(d.data()?.email ?? '');
      adminEmailMap.set(d.id, em);
      if (em) privateEmailCache.set(d.id, em);
    }
    const truncated = usersRes.truncated || adminsRes.truncated;

    const uidsToResolve = resolveEmails
      ? usersRes.docs.map((uDoc) => String(uDoc.data().uid ?? uDoc.id))
      : [];
    const prefetchedEmails =
      resolveEmails && uidsToResolve.length > 0
        ? await fetchUserPrivateEmailsBatch(uidsToResolve)
        : {};

    const results: AdminDirectoryUser[] = usersRes.docs.map((uDoc) => {
      const uData = uDoc.data();
      const uid = String(uData.uid ?? uDoc.id);
      const email =
        prefetchedEmails[uid] || adminEmailMap.get(uid) || privateEmailCache.get(uid) || '';
      const emailLower = email.toLowerCase();
      const isBootstrapped = Boolean(
        emailLower && BOOTSTRAPPED_ADMIN_EMAILS.includes(emailLower)
      );
      const isAdminUser = isBootstrapped || adminEmailMap.has(uid);
      const rawStatus = uData.accessStatus;
      const accessStatus: UserAccessStatus = isAdminUser
        ? 'approved'
        : rawStatus === 'approved' || rawStatus === 'rejected'
          ? rawStatus
          : 'pending';
      return {
        uid,
        displayName: String(uData.displayName ?? email ?? uid),
        email,
        role: (uData.role === 'researcher' ? 'researcher' : 'farmer') as
          | 'farmer'
          | 'researcher',
        accessStatus,
        isAdmin: isAdminUser,
        isBootstrapped,
      };
    });

    results.sort((a, b) => {
      const aPending = a.accessStatus === 'pending' && !a.isAdmin;
      const bPending = b.accessStatus === 'pending' && !b.isAdmin;
      if (aPending !== bPending) return aPending ? -1 : 1;
      if (a.isAdmin !== b.isAdmin) return a.isAdmin ? -1 : 1;
      if (a.accessStatus !== b.accessStatus) {
        const rank: Record<UserAccessStatus, number> = {
          pending: 0,
          approved: 1,
          rejected: 2,
        };
        return rank[a.accessStatus] - rank[b.accessStatus];
      }
      return a.displayName.localeCompare(b.displayName);
    });

    return { users: results, truncated };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function updateUserAccessStatusInFirestore(
  targetUid: string,
  accessStatus: UserAccessStatus
): Promise<void> {
  const uid = sanitizeDocId(targetUid);
  try {
    await updateDoc(doc(db, 'users', uid), {
      accessStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function grantCoAdminInFirestore(
  targetUid: string,
  email: string,
  grantedByUid: string
): Promise<void> {
  const uid = sanitizeDocId(targetUid);
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'admins', uid), {
      uid,
      email: (email || `${uid}@users.local`).slice(0, 200),
      grantedBy: grantedByUid.slice(0, 128),
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', uid), {
      role: 'researcher',
      accessStatus: 'approved',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `admins/${uid}`);
  }
}

export async function revokeCoAdminInFirestore(targetUid: string): Promise<void> {
  const uid = sanitizeDocId(targetUid);
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'admins', uid));
    batch.update(doc(db, 'users', uid), {
      role: 'farmer',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `admins/${uid}`);
  }
}

function deduplicateBySanitizedId<T extends { id: string }>(items: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of items) {
    map.set(sanitizeDocId(item.id), item);
  }
  return Array.from(map.values());
}

export async function seedBlockSnapshotToFirestore(
  ownerUid: string,
  block: BlockProfile,
  harvests: HarvestLog[],
  fertilizations: FertilizationLog[],
  cashbook: CashbookEntry[],
  diagnostics: DiagnosticReport[]
): Promise<{
  scopedBlock: BlockProfile;
  seededHarvests: HarvestLog[];
  seededFertilizations: FertilizationLog[];
  seededCashbook: CashbookEntry[];
  seededDiagnostics: DiagnosticReport[];
}> {
  const userScopedId = sanitizeDocId(`${block.id}-${ownerUid.slice(0, 8)}`);
  const scopedBlock: BlockProfile = { ...block, id: userScopedId, ownerUid };
  const blockRef = doc(db, 'blocks', userScopedId);
  const blockPayload = buildFirestoreBlockPayload(scopedBlock, ownerUid);
  let targetExisted = false;

  try {
    const existingSnap = await getDoc(blockRef);
    targetExisted = existingSnap.exists();
    if (!targetExisted) {
      await setDoc(blockRef, {
        ...blockPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(blockRef, {
        farmer_name: blockPayload.farmer_name,
        village_name: blockPayload.village_name,
        farmer_group_code: blockPayload.farmer_group_code,
        treatment_cohort: blockPayload.treatment_cohort,
        block_name: blockPayload.block_name,
        area_ha: blockPayload.area_ha,
        planting_date: blockPayload.planting_date,
        planting_spacing: blockPayload.planting_spacing,
        variety_type: blockPayload.variety_type,
        variety_code: blockPayload.variety_code,
        variety_name: blockPayload.variety_name,
        total_plants: blockPayload.total_plants,
        soil_type: blockPayload.soil_type,
        topography: blockPayload.topography,
        seed_status: blockPayload.seed_status,
        center_lat: blockPayload.center_lat,
        center_lng: blockPayload.center_lng,
        lab_correction: sanitizeLabCorrection(scopedBlock.lab_correction),
        active_season: blockPayload.active_season,
        season_archives: sanitizeSeasonArchives(scopedBlock.season_archives),
        last_weather: sanitizeWeatherSnapshot(scopedBlock.last_weather),
        archived: blockPayload.archived,
        archived_at: blockPayload.archived_at,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `blocks/${userScopedId}`);
  }

  // Copy ALL subcollection records belonging to this block (no truncation), deduplicated by doc ID.
  const bHarvests = deduplicateBySanitizedId(
    harvests.filter((h) => h.block_id === block.id).map((h) => ({ ...h, block_id: userScopedId }))
  );
  const bFerts = deduplicateBySanitizedId(
    fertilizations
      .filter((f) => f.block_id === block.id)
      .map((f) => ({ ...f, block_id: userScopedId }))
  );
  const bCash = deduplicateBySanitizedId(
    cashbook.filter((c) => c.block_id === block.id).map((c) => ({ ...c, block_id: userScopedId }))
  );
  const bDiags = deduplicateBySanitizedId(
    diagnostics
      .filter((d) => d.block_id === block.id)
      .map((d) => ({ ...d, block_id: userScopedId }))
  );

  // If the target cloud block already existed, check existing child IDs so we use update()
  // (preserving createdAt as required by Firestore Security Rules) instead of failing set().
  let existingHarvestIds = new Set<string>();
  let existingFertIds = new Set<string>();
  let existingCashIds = new Set<string>();
  let existingDiagIds = new Set<string>();

  if (targetExisted) {
    try {
      const [hEx, fEx, cEx, dEx] = await Promise.all([
        fetchAllDocsPaginated(collection(db, `blocks/${userScopedId}/harvests`)),
        fetchAllDocsPaginated(collection(db, `blocks/${userScopedId}/fertilizations`)),
        fetchAllDocsPaginated(collection(db, `blocks/${userScopedId}/cashbook`)),
        fetchAllDocsPaginated(collection(db, `blocks/${userScopedId}/diagnostics`)),
      ]);
      existingHarvestIds = new Set(hEx.docs.map((d) => d.id));
      existingFertIds = new Set(fEx.docs.map((d) => d.id));
      existingCashIds = new Set(cEx.docs.map((d) => d.id));
      existingDiagIds = new Set(dEx.docs.map((d) => d.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `blocks/${userScopedId}/subcollections`);
    }
  }

  type BatchWriteOp = (batch: ReturnType<typeof writeBatch>) => void;
  const ops: BatchWriteOp[] = [];

  for (const h of bHarvests) {
    const hid = sanitizeDocId(h.id);
    const ref = doc(db, 'blocks', userScopedId, 'harvests', hid);
    const payload = buildFirestoreHarvestPayload(h, ownerUid);
    if (existingHarvestIds.has(hid)) {
      ops.push((batch) =>
        batch.update(ref, {
          season_number: payload.season_number,
          date: payload.date,
          gross_weight_kg: payload.gross_weight_kg,
          moisture_pct: payload.moisture_pct,
          harvest_form: payload.harvest_form,
          dry_shelled_14_kg: payload.dry_shelled_14_kg,
          price_per_kg_idr: payload.price_per_kg_idr,
          hst_at_harvest: payload.hst_at_harvest,
          gross_revenue_idr: payload.gross_revenue_idr,
          notes: payload.notes,
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      ops.push((batch) => batch.set(ref, { ...payload, createdAt: serverTimestamp() }));
    }
  }

  for (const f of bFerts) {
    const fid = sanitizeDocId(f.id);
    const ref = doc(db, 'blocks', userScopedId, 'fertilizations', fid);
    const payload = buildFirestoreFertilizationPayload(f, ownerUid);
    if (existingFertIds.has(fid)) {
      ops.push((batch) =>
        batch.update(ref, {
          season_number: payload.season_number,
          date: payload.date,
          fertilizer_type: payload.fertilizer_type,
          total_kg: payload.total_kg,
          sacks_used: payload.sacks_used,
          fertilizer_cost_idr: payload.fertilizer_cost_idr,
          labor_cost_idr: payload.labor_cost_idr,
          split_phase: payload.split_phase,
          risk_override_confirmed: payload.risk_override_confirmed,
          notes: payload.notes,
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      ops.push((batch) => batch.set(ref, { ...payload, createdAt: serverTimestamp() }));
    }
  }

  for (const c of bCash) {
    const cid = sanitizeDocId(c.id);
    const ref = doc(db, 'blocks', userScopedId, 'cashbook', cid);
    const payload = buildFirestoreCashbookPayload(c, ownerUid);
    if (existingCashIds.has(cid)) {
      ops.push((batch) =>
        batch.update(ref, {
          season_number: payload.season_number,
          date: payload.date,
          type: payload.type,
          category: payload.category,
          description: payload.description,
          amount_idr: payload.amount_idr,
          linked_ref_id: payload.linked_ref_id,
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      ops.push((batch) => batch.set(ref, { ...payload, createdAt: serverTimestamp() }));
    }
  }

  for (const d of bDiags) {
    const did = sanitizeDocId(d.id);
    const ref = doc(db, 'blocks', userScopedId, 'diagnostics', did);
    const payload = buildFirestoreDiagnosticPayload(d, ownerUid);
    if (existingDiagIds.has(did)) {
      ops.push((batch) =>
        batch.update(ref, {
          season_number: payload.season_number,
          date: payload.date,
          zone: payload.zone,
          symptom: payload.symptom,
          spread_pattern: payload.spread_pattern,
          has_gps_photo: payload.has_gps_photo,
          photo_coords: payload.photo_coords,
          photo_storage_path: payload.photo_storage_path,
          photo_url: payload.photo_url,
          gps_source: payload.gps_source,
          has_fertilizer_history_12m: payload.has_fertilizer_history_12m,
          differential_checks_verified: payload.differential_checks_verified,
          evidence_score: payload.evidence_score,
          gate_tier: payload.gate_tier,
          recheck_date: payload.recheck_date,
          resolution_status: payload.resolution_status,
          resolved_at: payload.resolved_at,
          resolution_note: payload.resolution_note,
          notes: payload.notes,
          source_module: payload.source_module,
          condition_code: payload.condition_code,
          condition_title: payload.condition_title,
          severity_level: payload.severity_level,
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      ops.push((batch) => batch.set(ref, { ...payload, createdAt: serverTimestamp() }));
    }
  }

  // Commit in chunked batches (max 400 writes per batch; Firestore hard limit is 500)
  const WRITE_BATCH_SIZE = 400;
  for (let i = 0; i < ops.length; i += WRITE_BATCH_SIZE) {
    const batch = writeBatch(db);
    for (const op of ops.slice(i, i + WRITE_BATCH_SIZE)) {
      op(batch);
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `blocks/${userScopedId}/subcollections`);
    }
  }

  return {
    scopedBlock,
    seededHarvests: bHarvests,
    seededFertilizations: bFerts,
    seededCashbook: bCash,
    seededDiagnostics: bDiags,
  };
}
