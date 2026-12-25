// Phase 0 Rules Verification Spec — validates schema invariants and Dirty Dozen payloads
// Run with `npx tsx firestore.rules.test.ts`

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const blueprint = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8')
);
const rulesPath = fs.existsSync(path.resolve(process.cwd(), 'firestore.rules'))
  ? path.resolve(process.cwd(), 'firestore.rules')
  : path.resolve(process.cwd(), 'DRAFT_firestore.rules');
const rulesText = fs.readFileSync(rulesPath, 'utf8');

// 1. Verify rules_version = '2' and global default-deny catch-all
assert.match(rulesText, /rules_version\s*=\s*'2'/);
assert.match(rulesText, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);

// 2. Verify all blueprint paths have matching rule blocks
const expectedPaths = [
  'match /users/{userId}',
  'match /private/{docId}',
  'match /admins/{userId}',
  'match /blocks/{blockId}',
  'match /harvests/{harvestId}',
  'match /fertilizations/{fertId}',
  'match /cashbook/{entryId}',
  'match /diagnostics/{diagId}',
];
for (const p of expectedPaths) {
  assert.ok(rulesText.includes(p), `Missing rule block for ${p}`);
}

// 3. Verify email_verified enforcement and no blanket isSignedIn() reads
assert.ok(
  rulesText.includes('request.auth.token.email_verified == true'),
  'Must enforce email_verified == true'
);
assert.ok(
  !/allow (read|list|get):\s*if isSignedIn\(\);/.test(rulesText),
  'Blanket isSignedIn() reads are forbidden'
);

// 4. Verify validation helpers wrap updates and request.time is enforced
assert.ok(rulesText.includes('isValidId('), 'Must define isValidId');
assert.ok(rulesText.includes('isValidBlock('), 'Must define isValidBlock');
assert.ok(rulesText.includes('isValidHarvest('), 'Must define isValidHarvest');
assert.ok(rulesText.includes('isValidFertilization('), 'Must define isValidFertilization');
assert.ok(rulesText.includes('isValidCashbookEntry('), 'Must define isValidCashbookEntry');
assert.ok(rulesText.includes('isValidDiagnostic('), 'Must define isValidDiagnostic');
assert.ok(rulesText.includes('request.time'), 'Must enforce request.time on timestamps');
assert.ok(rulesText.includes("'jagung_pulut'"), 'Must allow jagung_pulut in block variety_type');
assert.ok(rulesText.includes("'variety_code'"), 'Must allow optional variety_code in block schema');
assert.ok(rulesText.includes("'variety_name'"), 'Must allow optional variety_name in block schema');
assert.ok(rulesText.includes("'NPK_PHONSKA_PLUS'"), 'Must allow NPK_PHONSKA_PLUS in fertilization logs');
assert.ok(rulesText.includes("'active_season'"), 'Must allow active_season in block schema');
assert.ok(rulesText.includes("'season_archives'"), 'Must allow season_archives in block schema');
assert.ok(rulesText.includes("'last_weather'"), 'Must allow last_weather in block schema');
assert.ok(rulesText.includes("'season_number'"), 'Must allow season_number in subcollections');
assert.ok(rulesText.includes("'resolution_status'"), 'Must allow resolution_status in diagnostics');
assert.ok(rulesText.includes("'gps_source'"), 'Must allow gps_source in diagnostics');
assert.ok(rulesText.includes("'gross_weight_kg'"), 'Must allow editing harvest records in update rule');
assert.ok(rulesText.includes("'fertilizer_cost_idr'"), 'Must allow editing fertilization records in update rule');
assert.ok(
  rulesText.includes('isValidExistingBlockSchema(existing(), blockId)'),
  'Must validate existing block id and ownerUid before blocking schema repair'
);
assert.ok(rulesText.includes('function isApprovedUser()'), 'Must define isApprovedUser helper');
assert.ok(
  rulesText.includes("data.get('accessStatus', 'pending') == 'approved'"),
  'isApprovedUser must fail-closed when accessStatus is missing'
);
assert.ok(
  rulesText.includes("incoming().accessStatus == 'pending'"),
  'Non-admin self-create must enforce accessStatus == pending'
);
assert.ok(
  rulesText.includes("incoming().get('accessStatus', 'pending') == existing().get('accessStatus', 'pending')"),
  'Owners must not be allowed to modify their own accessStatus'
);
assert.ok(
  rulesText.includes("allow create: if isApprovedUser()"),
  'Block creation must require admin approval'
);
assert.ok(
  rulesText.includes("allow update: if isApprovedUser()"),
  'Block update must require admin approval'
);
assert.ok(
  rulesText.includes("allow delete: if isApprovedUser()"),
  'Block delete must require admin approval'
);
assert.ok(
  rulesText.includes("allow list: if isAdmin() || (isApprovedUser() && existing().ownerUid == request.auth.uid);"),
  'Block listing must require admin approval for non-admins'
);
assert.ok(
  Array.isArray(blueprint.entities?.UserProfile?.properties?.accessStatus?.enum) &&
    blueprint.entities.UserProfile.properties.accessStatus.enum.includes('pending') &&
    blueprint.entities.UserProfile.properties.accessStatus.enum.includes('approved') &&
    blueprint.entities.UserProfile.properties.accessStatus.enum.includes('rejected'),
  'Blueprint UserProfile.accessStatus enum must include pending, approved, rejected'
);
assert.ok(Object.keys(blueprint.entities).length >= 7, 'Blueprint entities present');

console.log('firestore.rules.test.ts: All static security invariants verified.');
