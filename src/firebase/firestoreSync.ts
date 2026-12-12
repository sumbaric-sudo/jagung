import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { BOOTSTRAPPED_ADMIN_EMAILS, db } from './firebaseApp';
import { handleFirestoreError, OperationType } from './firestoreErrors';
import {
  buildFirestoreBlockPayload,
  buildFirestoreCashbookPayload,
  buildFirestoreDiagnosticPayload,
  buildFirestoreFertilizationPayload,
  buildFirestoreHarvestPayload,
  sanitizeDocId,
  sanitizeLabCorrection,
  sanitizeSeasonArchives,
  sanitizeWeatherSnapshot,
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
}

export async function fetchUserCloudFarmData(
  uid: string,
  isAdmin: boolean
): Promise<CloudFarmSnapshot> {
  const blocksPath = 'blocks';
  let blocks: BlockProfile[] = [];
  try {
    const blocksQuery = isAdmin
      ? query(collection(db, blocksPath), limit(200))
      : query(collection(db, blocksPath), where('ownerUid', '==', uid), limit(25));
    const snap = await getDocs(blocksQuery);
    blocks = snap.docs
      .map((d) => {
        const data = d.data();
        if (typeof data.planting_date !== 'string' || typeof data.total_plants !== 'number') {
          return null;
        }
        return {
          id: String(data.id ?? d.id),
          farmer_name: String(data.farmer_name ?? ''),
          village_name: String(data.village_name ?? ''),
          farmer_group_code: String(data.farmer_group_code ?? ''),
          treatment_cohort: data.treatment_cohort,
          block_name: String(data.block_name ?? ''),
          area_ha: Number(data.area_ha ?? 1),
          planting_date: String(data.planting_date),
          planting_spacing: data.planting_spacing ?? '75x20',
          variety_type: data.variety_type ?? 'hibrida',
          variety_code: typeof data.variety_code === 'string' ? data.variety_code : undefined,
          variety_name: typeof data.variety_name === 'string' ? data.variety_name : undefined,
          total_plants: Number(data.total_plants ?? 66667),
          soil_type: data.soil_type,
          topography: data.topography,
          seed_status: data.seed_status,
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
          created_at: String(data.created_at ?? ''),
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

  for (const blk of blocks) {
    const bid = sanitizeDocId(blk.id);
    const [hSnap, fSnap, cSnap, dSnap] = await Promise.all([
      getDocs(query(collection(db, `blocks/${bid}/harvests`), limit(50))).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, `blocks/${bid}/harvests`)
      ),
      getDocs(query(collection(db, `blocks/${bid}/fertilizations`), limit(50))).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, `blocks/${bid}/fertilizations`)
      ),
      getDocs(query(collection(db, `blocks/${bid}/cashbook`), limit(100))).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, `blocks/${bid}/cashbook`)
      ),
      getDocs(query(collection(db, `blocks/${bid}/diagnostics`), limit(50))).catch((err) =>
        handleFirestoreError(err, OperationType.LIST, `blocks/${bid}/diagnostics`)
      ),
    ]);

    for (const d of hSnap.docs) {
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

    for (const d of fSnap.docs) {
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

    for (const d of cSnap.docs) {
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

    for (const d of dSnap.docs) {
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

  return { blocks, harvests, fertilizations, cashbook, diagnostics };
}

export async function saveBlockToFirestore(block: BlockProfile, ownerUid: string): Promise<void> {
  const bid = sanitizeDocId(block.id);
  const path = `blocks/${bid}`;
  try {
    await setDoc(doc(db, 'blocks', bid), {
      ...buildFirestoreBlockPayload(block, ownerUid),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateBlockLabInFirestore(
  blockId: string,
  lab: LabCorrection
): Promise<void> {
  const bid = sanitizeDocId(blockId);
  const path = `blocks/${bid}`;
  try {
    await updateDoc(doc(db, 'blocks', bid), {
      lab_correction: sanitizeLabCorrection(lab),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateBlockProfileInFirestore(
  block: BlockProfile,
  ownerUid: string
): Promise<void> {
  const bid = sanitizeDocId(block.id);
  const path = `blocks/${bid}`;
  const payload = buildFirestoreBlockPayload(block, ownerUid);
  try {
    await updateDoc(doc(db, 'blocks', bid), {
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
      active_season: payload.active_season,
      season_archives: sanitizeSeasonArchives(block.season_archives),
      last_weather: sanitizeWeatherSnapshot(block.last_weather),
      archived: payload.archived,
      archived_at: payload.archived_at,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateBlockArchiveInFirestore(
  blockId: string,
  archived: boolean,
  archivedAt: string | null
): Promise<void> {
  const bid = sanitizeDocId(blockId);
  const path = `blocks/${bid}`;
  try {
    await updateDoc(doc(db, 'blocks', bid), {
      archived,
      archived_at: archived && archivedAt ? archivedAt : null,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteBlockInFirestore(blockId: string): Promise<void> {
  const bid = sanitizeDocId(blockId);
  const path = `blocks/${bid}`;
  const subcollections = ['harvests', 'fertilizations', 'cashbook', 'diagnostics'] as const;

  try {
    // Delete all subcollection documents BEFORE deleting parent block so parent owner check passes.
    const subSnaps = await Promise.all(
      subcollections.map((sub) => getDocs(query(collection(db, `blocks/${bid}/${sub}`), limit(500))))
    );
    const refsToDelete = subSnaps.flatMap((snap) => snap.docs.map((d) => d.ref));

    const BATCH_LIMIT = 400;
    for (let i = 0; i < refsToDelete.length; i += BATCH_LIMIT) {
      const chunk = refsToDelete.slice(i, i + BATCH_LIMIT);
      const batch = writeBatch(db);
      for (const ref of chunk) {
        batch.delete(ref);
      }
      await batch.commit();
    }

    await deleteDoc(doc(db, 'blocks', bid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function updateBlockWeatherInFirestore(
  blockId: string,
  weather: BlockWeatherSnapshot
): Promise<void> {
  const bid = sanitizeDocId(blockId);
  const path = `blocks/${bid}`;
  try {
    await updateDoc(doc(db, 'blocks', bid), {
      last_weather: sanitizeWeatherSnapshot(weather),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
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
  const payload = buildFirestoreCashbookPayload(entry, ownerUid);
  try {
    await updateDoc(doc(db, 'blocks', bid, 'cashbook', cid), {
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
  const payload = buildFirestoreDiagnosticPayload(report, ownerUid);
  try {
    await updateDoc(doc(db, 'blocks', bid, 'diagnostics', did), {
      season_number: payload.season_number,
      date: payload.date,
      zone: payload.zone,
      symptom: payload.symptom,
      spread_pattern: payload.spread_pattern,
      has_gps_photo: payload.has_gps_photo,
      photo_coords: payload.photo_coords,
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

export interface AdminDirectoryUser {
  uid: string;
  displayName: string;
  email: string;
  role: 'farmer' | 'researcher';
  isAdmin: boolean;
  isBootstrapped: boolean;
}

export async function fetchAdminDirectoryUsers(): Promise<AdminDirectoryUser[]> {
  try {
    const [usersSnap, adminsSnap] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(100))),
      getDocs(query(collection(db, 'admins'), limit(100))),
    ]);
    const adminMap = new Set(adminsSnap.docs.map((d) => d.id));

    const results = await Promise.all(
      usersSnap.docs.map(async (uDoc) => {
        const uData = uDoc.data();
        const uid = String(uData.uid ?? uDoc.id);
        let email = '';
        try {
          const privSnap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
          if (privSnap.exists()) {
            email = String(privSnap.data().email ?? '');
          }
        } catch {
          // Non-fatal if private info doc hasn't been written yet
        }
        const emailLower = email.toLowerCase();
        const isBootstrapped = Boolean(emailLower && BOOTSTRAPPED_ADMIN_EMAILS.includes(emailLower));
        return {
          uid,
          displayName: String(uData.displayName ?? email ?? uid),
          email,
          role: (uData.role === 'researcher' ? 'researcher' : 'farmer') as 'farmer' | 'researcher',
          isAdmin: isBootstrapped || adminMap.has(uid),
          isBootstrapped,
        };
      })
    );

    return results.sort((a, b) => {
      if (a.isAdmin !== b.isAdmin) return a.isAdmin ? -1 : 1;
      return a.displayName.localeCompare(b.displayName);
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function grantCoAdminInFirestore(
  targetUid: string,
  email: string,
  grantedByUid: string
): Promise<void> {
  const uid = sanitizeDocId(targetUid);
  try {
    await setDoc(doc(db, 'admins', uid), {
      uid,
      email: (email || `${uid}@users.local`).slice(0, 200),
      grantedBy: grantedByUid.slice(0, 128),
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'users', uid), {
      role: 'researcher',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `admins/${uid}`);
  }
}

export async function revokeCoAdminInFirestore(targetUid: string): Promise<void> {
  const uid = sanitizeDocId(targetUid);
  try {
    await deleteDoc(doc(db, 'admins', uid));
    await updateDoc(doc(db, 'users', uid), {
      role: 'farmer',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `admins/${uid}`);
  }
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

  try {
    const existingSnap = await getDoc(blockRef);
    if (!existingSnap.exists()) {
      await setDoc(blockRef, {
        ...buildFirestoreBlockPayload(scopedBlock, ownerUid),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(blockRef, {
        block_name: scopedBlock.block_name.slice(0, 120),
        area_ha: Math.min(10000, Math.max(0.01, Number(scopedBlock.area_ha) || 1)),
        total_plants: Math.min(10000000, Math.max(1, Math.round(Number(scopedBlock.total_plants) || 66667))),
        lab_correction: sanitizeLabCorrection(scopedBlock.lab_correction),
        updatedAt: serverTimestamp(),
      });
      return {
        scopedBlock,
        seededHarvests: [],
        seededFertilizations: [],
        seededCashbook: [],
        seededDiagnostics: [],
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `blocks/${userScopedId}`);
  }

  const bHarvests = harvests
    .filter((h) => h.block_id === block.id)
    .slice(0, 3)
    .map((h) => ({ ...h, block_id: userScopedId }));
  const bFerts = fertilizations
    .filter((f) => f.block_id === block.id)
    .slice(0, 2)
    .map((f) => ({ ...f, block_id: userScopedId }));
  const bCash = cashbook
    .filter((c) => c.block_id === block.id)
    .slice(0, 3)
    .map((c) => ({ ...c, block_id: userScopedId }));
  const bDiags = diagnostics
    .filter((d) => d.block_id === block.id)
    .slice(0, 1)
    .map((d) => ({ ...d, block_id: userScopedId }));

  if (bHarvests.length + bFerts.length + bCash.length + bDiags.length > 0) {
    const batch = writeBatch(db);
    for (const h of bHarvests) {
      const hid = sanitizeDocId(h.id);
      batch.set(doc(db, 'blocks', userScopedId, 'harvests', hid), {
        ...buildFirestoreHarvestPayload(h, ownerUid),
        createdAt: serverTimestamp(),
      });
    }
    for (const f of bFerts) {
      const fid = sanitizeDocId(f.id);
      batch.set(doc(db, 'blocks', userScopedId, 'fertilizations', fid), {
        ...buildFirestoreFertilizationPayload(f, ownerUid),
        createdAt: serverTimestamp(),
      });
    }
    for (const c of bCash) {
      const cid = sanitizeDocId(c.id);
      batch.set(doc(db, 'blocks', userScopedId, 'cashbook', cid), {
        ...buildFirestoreCashbookPayload(c, ownerUid),
        createdAt: serverTimestamp(),
      });
    }
    for (const d of bDiags) {
      const did = sanitizeDocId(d.id);
      batch.set(doc(db, 'blocks', userScopedId, 'diagnostics', did), {
        ...buildFirestoreDiagnosticPayload(d, ownerUid),
        createdAt: serverTimestamp(),
      });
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
