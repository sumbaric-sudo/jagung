import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildPhotoScreeningPrompt,
  createSlidingWindowRateLimiter,
  getAuthorizedOwnerEmails,
  mapAiScreeningError,
  MAX_AI_IMAGE_BYTES,
  stripMarkdownJsonFence,
  validatePhotoScreeningPayload,
} from './serverPhotoScreening.ts';

test('getAuthorizedOwnerEmails merges defaults and normalized env values without duplicates', () => {
  const owners = getAuthorizedOwnerEmails('  Admin@Example.com , febriadrianto7@gmail.com , ');
  assert.ok(owners.includes('febriadrianto7@gmail.com'));
  assert.ok(owners.includes('febri.whae29@gmail.com'));
  assert.ok(owners.includes('admin@example.com'));
  assert.equal(owners.filter((e) => e === 'febriadrianto7@gmail.com').length, 1);
});

test('validatePhotoScreeningPayload accepts valid base64 images and truncates text fields', () => {
  const sampleBase64 = Buffer.from('corn-leaf-image').toString('base64');
  const result = validatePhotoScreeningPayload({
    mimeType: 'IMAGE/JPEG',
    imageBase64: ` ${sampleBase64} `,
    note: 'a'.repeat(400),
    plantPhase: 'b'.repeat(120),
  });
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.mimeType, 'image/jpeg');
  assert.equal(result.cleanBase64, sampleBase64);
  assert.equal(result.note.length, 300);
  assert.equal(result.plantPhase.length, 80);
});

test('validatePhotoScreeningPayload parses JSON strings and rejects unsupported/malformed inputs', () => {
  const sampleBase64 = Buffer.from('ok').toString('base64');
  const parsedOk = validatePhotoScreeningPayload(
    JSON.stringify({ mimeType: 'image/webp', imageBase64: sampleBase64 })
  );
  assert.equal(parsedOk.ok, true);

  assert.equal(validatePhotoScreeningPayload('{bad json').ok, false);
  assert.equal(
    validatePhotoScreeningPayload({ mimeType: 'image/svg+xml', imageBase64: sampleBase64 }).ok,
    false
  );
  assert.equal(
    validatePhotoScreeningPayload({ mimeType: 'image/png', imageBase64: '   ' }).ok,
    false
  );
  assert.equal(
    validatePhotoScreeningPayload({ mimeType: 'image/png', imageBase64: 'not*base64!' }).ok,
    false
  );
  // Exceeds 4 MB decoded limit
  const oversizedLength = Math.ceil(((MAX_AI_IMAGE_BYTES + 3) * 4) / 3);
  const oversized = 'A'.repeat(oversizedLength);
  assert.equal(
    validatePhotoScreeningPayload({ mimeType: 'image/jpeg', imageBase64: oversized }).ok,
    false
  );
});

test('createSlidingWindowRateLimiter enforces limit within window and resets after expiry', () => {
  const limiter = createSlidingWindowRateLimiter({
    windowMs: 1000,
    maxRequests: 2,
    maxKeys: 2,
  });
  assert.equal(limiter.consume('ip-1', 100), true);
  assert.equal(limiter.consume('ip-1', 200), true);
  assert.equal(limiter.consume('ip-1', 300), false);
  assert.equal(limiter.consume('ip-2', 300), true);
  // Window elapsed for ip-1
  assert.equal(limiter.consume('ip-1', 1101), true);
});

test('stripMarkdownJsonFence and buildPhotoScreeningPrompt format AI inputs cleanly', () => {
  assert.equal(stripMarkdownJsonFence('```json\n{"a":1}\n```'), '{"a":1}');
  assert.equal(stripMarkdownJsonFence('  {"a":1}  '), '{"a":1}');

  const prompt = buildPhotoScreeningPrompt({
    plantPhase: 'Vegetatif V6',
    note: 'Tepi daun bawah menguning',
  });
  assert.match(prompt, /Vegetatif V6/);
  assert.match(prompt, /Tepi daun bawah menguning/);
});

test('mapAiScreeningError sanitizes upstream messages before returning to clients', () => {
  const rateLimited = mapAiScreeningError({ status: 429, message: 'secret quota token details' });
  assert.equal(rateLimited.status, 429);
  assert.ok(!rateLimited.userError.includes('secret'));
  assert.equal(rateLimited.logMessage, 'secret quota token details');

  const authFail = mapAiScreeningError({ status: 403, message: 'AIza-internal-key-invalid' });
  assert.equal(authFail.status, 503);
  assert.ok(!authFail.userError.includes('AIza'));

  const generic = mapAiScreeningError(new Error('internal upstream stacktrace'));
  assert.equal(generic.status, 502);
  assert.ok(!generic.userError.includes('stacktrace'));
});
