import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatUserFacingFirestoreError,
  isFirestoreInternalAssertionError,
  isFirestoreOfflineError,
  isFirestorePermissionError,
} from './firestoreErrorFormat';

test('isFirestoreOfflineError detects direct offline error messages and codes', () => {
  assert.equal(
    isFirestoreOfflineError(new Error('Failed to get document because the client is offline.')),
    true
  );
  assert.equal(
    isFirestoreOfflineError({ code: 'unavailable', message: 'The service is currently unavailable.' }),
    true
  );
  assert.equal(
    isFirestoreOfflineError({ code: 'deadline-exceeded', message: 'Request timed out' }),
    true
  );
  assert.equal(
    isFirestoreOfflineError(new Error('Could not reach Cloud Firestore backend.')),
    true
  );
  assert.equal(
    isFirestoreOfflineError(new Error('Missing or insufficient permissions.')),
    false
  );
});

test('isFirestoreOfflineError unwraps JSON-encoded FirestoreErrorInfo payloads', () => {
  const wrappedOffline = new Error(
    JSON.stringify({
      error: 'Failed to get document because the client is offline.',
      operationType: 'write',
      path: 'users/FG43L3THjETdC7giuZffTI8ICwD3',
    })
  );
  assert.equal(isFirestoreOfflineError(wrappedOffline), true);
  assert.equal(isFirestorePermissionError(wrappedOffline), false);
});

test('isFirestorePermissionError detects permission denials only', () => {
  assert.equal(
    isFirestorePermissionError({ code: 'permission-denied', message: 'Missing or insufficient permissions.' }),
    true
  );
  assert.equal(
    isFirestorePermissionError(
      new Error(
        JSON.stringify({
          error: 'Missing or insufficient permissions.',
          operationType: 'write',
          path: 'users/abc',
        })
      )
    ),
    true
  );
  assert.equal(
    isFirestorePermissionError(new Error('Failed to get document because the client is offline.')),
    false
  );
});

test('formatUserFacingFirestoreError replaces false offline write-denied error with calm offline guidance', () => {
  const wrappedOffline = new Error(
    JSON.stringify({
      error: 'Failed to get document because the client is offline.',
      operationType: 'write',
      path: 'users/FG43L3THjETdC7giuZffTI8ICwD3',
    })
  );

  const formatted = formatUserFacingFirestoreError(wrappedOffline, '');
  assert.equal(formatted.includes('Operasi write ditolak'), false);
  assert.equal(formatted.includes('terganggu sementara'), true);
  assert.equal(formatted.includes('tersinkron otomatis'), true);
});

test('formatUserFacingFirestoreError preserves permission denial details and handles quota errors', () => {
  const wrappedPerm = new Error(
    JSON.stringify({
      error: 'Missing or insufficient permissions.',
      operationType: 'write',
      path: 'blocks/block-1',
    })
  );
  assert.equal(
    formatUserFacingFirestoreError(wrappedPerm, ''),
    'Operasi write ditolak (blocks/block-1): Missing or insufficient permissions.'
  );

  const wrappedPermWithDiag = new Error(
    JSON.stringify({
      error: 'Missing or insufficient permissions.',
      operationType: 'update',
      path: 'blocks/blk-test',
      diagnostic: {
        stage: 'updateBlockProfile',
        repairMethod: 'updateRepair',
        errCode: 'permission-denied',
        fromCache: false,
        authTokenDiag: { tokenEmailVerified: true, emailMatchesAdminList: true, hasAdminDoc: false },
        existingSchema: {
          exists: true,
          idMatchesDoc: true,
          ownerMatchesAuth: true,
          hasValidCreatedAtStr: true,
          hasTimestampCreatedAt: true,
          unknownKeys: [],
          missingRequiredKeys: [],
        },
        existingRuleFailures: [],
        incomingRuleFailures: ['last_weather.drying_window_label'],
        changedKeys: ['block_name', 'updatedAt'],
        immutability: { idEqual: true, ownerUidEqual: true, createdAtStrEqual: true },
      },
    })
  );
  const diagFormatted = formatUserFacingFirestoreError(wrappedPermWithDiag, '');
  assert.equal(diagFormatted.includes('s=updateBlockProfile'), true);
  assert.equal(diagFormatted.includes('auth=va'), true);
  assert.equal(diagFormatted.includes('if=last_weather.drying_window_label'), true);
  assert.equal(diagFormatted.includes('chg=block_name,updatedAt'), true);

  const quotaErr = new Error('Quota exceeded for Firestore.');
  assert.equal(
    formatUserFacingFirestoreError(quotaErr, '').includes('Batas kuota harian'),
    true
  );
});

test('isFirestoreInternalAssertionError detects ID: ca9 / b815 SDK assertions and formats cleanly', () => {
  const ca9Err = new Error(
    'FIRESTORE (13.5.0) INTERNAL ASSERTION FAILED: Unexpected state (ID: ca9) CONTEXT: {"je":-1,"targetId":1006}'
  );
  const b815Wrapped = new Error(
    JSON.stringify({
      error: 'FIRESTORE (13.5.0) INTERNAL ASSERTION FAILED: Unexpected state (ID: b815)',
      operationType: 'get',
      path: 'users/abc',
    })
  );

  assert.equal(isFirestoreInternalAssertionError(ca9Err), true);
  assert.equal(isFirestoreInternalAssertionError(b815Wrapped), true);
  assert.equal(isFirestoreInternalAssertionError(new Error('Missing or insufficient permissions.')), false);

  const formatted = formatUserFacingFirestoreError(b815Wrapped, '');
  assert.equal(formatted.includes('INTERNAL ASSERTION FAILED'), false);
  assert.equal(formatted.includes('muat ulang halaman'), true);
});
