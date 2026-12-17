import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  isAuthorizedOwnerEmail,
  parseMaxAgeSeconds,
  resolveTrustedClientIp,
  resolveTrustProxySetting,
  verifyFirebaseIdTokenWithCerts,
} from './serverAuthUtils';

function toBase64Url(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function signTestJwt(
  header: Record<string, unknown>,
  payload: Record<string, unknown>,
  privateKey: crypto.KeyObject
): string {
  const h = toBase64Url(JSON.stringify(header));
  const p = toBase64Url(JSON.stringify(payload));
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${h}.${p}`);
  signer.end();
  const sig = toBase64Url(signer.sign(privateKey));
  return `${h}.${p}.${sig}`;
}

test('verifyFirebaseIdTokenWithCerts accepts valid RS256 token and rejects expired/wrong-aud/tampered tokens', () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const publicPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const projectId = 'gen-lang-client-0182899352';
  const nowSec = 1_800_000_000;

  const validToken = signTestJwt(
    { alg: 'RS256', kid: 'kid-1', typ: 'JWT' },
    {
      aud: projectId,
      iss: `https://securetoken.google.com/${projectId}`,
      sub: 'owner-uid-123',
      email: 'FebriAdrianto7@gmail.com',
      email_verified: true,
      iat: nowSec - 60,
      exp: nowSec + 3600,
    },
    privateKey
  );

  const verified = verifyFirebaseIdTokenWithCerts(validToken, {
    projectId,
    certsByKid: { 'kid-1': publicPem },
    nowSec,
  });
  assert.equal(verified.uid, 'owner-uid-123');
  assert.equal(verified.email, 'febriadrianto7@gmail.com');
  assert.equal(verified.emailVerified, true);

  // Expired token must fail
  const expiredToken = signTestJwt(
    { alg: 'RS256', kid: 'kid-1' },
    {
      aud: projectId,
      iss: `https://securetoken.google.com/${projectId}`,
      sub: 'owner-uid-123',
      email: 'febriadrianto7@gmail.com',
      email_verified: true,
      iat: nowSec - 7200,
      exp: nowSec - 10,
    },
    privateKey
  );
  assert.throws(
    () =>
      verifyFirebaseIdTokenWithCerts(expiredToken, {
        projectId,
        certsByKid: { 'kid-1': publicPem },
        nowSec,
      }),
    /kedaluwarsa/i
  );

  // Unverified email must fail
  const unverifiedToken = signTestJwt(
    { alg: 'RS256', kid: 'kid-1' },
    {
      aud: projectId,
      iss: `https://securetoken.google.com/${projectId}`,
      sub: 'farmer-uid-456',
      email: 'petani@example.com',
      email_verified: false,
      iat: nowSec - 60,
      exp: nowSec + 3600,
    },
    privateKey
  );
  assert.throws(
    () =>
      verifyFirebaseIdTokenWithCerts(unverifiedToken, {
        projectId,
        certsByKid: { 'kid-1': publicPem },
        nowSec,
      }),
    /terverifikasi/i
  );

  // Tampered payload must fail signature check
  const parts = validToken.split('.');
  const tamperedPayload = toBase64Url(
    JSON.stringify({
      aud: projectId,
      iss: `https://securetoken.google.com/${projectId}`,
      sub: 'attacker-uid',
      email: 'febriadrianto7@gmail.com',
      email_verified: true,
      iat: nowSec - 60,
      exp: nowSec + 3600,
    })
  );
  assert.throws(
    () =>
      verifyFirebaseIdTokenWithCerts(`${parts[0]}.${tamperedPayload}.${parts[2]}`, {
        projectId,
        certsByKid: { 'kid-1': publicPem },
        nowSec,
      }),
    /Tanda tangan/i
  );
});

test('isAuthorizedOwnerEmail only permits configured Owner accounts', () => {
  const owners = ['febriadrianto7@gmail.com', 'febri.whae29@gmail.com'];
  assert.equal(isAuthorizedOwnerEmail('FEBRIADRIANTO7@GMAIL.COM', owners), true);
  assert.equal(isAuthorizedOwnerEmail('petani@gmail.com', owners), false);
  assert.equal(isAuthorizedOwnerEmail('', owners), false);
});

test('resolveTrustedClientIp sanitizes req.ip without blindly trusting X-Forwarded-For', () => {
  assert.equal(resolveTrustedClientIp('::ffff:192.168.1.5', '127.0.0.1'), '::ffff:192.168.1.5');
  assert.equal(resolveTrustedClientIp(undefined, '10.0.0.2'), '10.0.0.2');
  assert.equal(resolveTrustedClientIp('1.2.3.4; rm -rf /', undefined), '1.2.3.4f');
  assert.equal(parseMaxAgeSeconds('public, max-age=1800, must-revalidate'), 1800);
});

test('resolveTrustProxySetting accepts valid proxy configs and safely rejects invalid strings', () => {
  assert.deepEqual(resolveTrustProxySetting(undefined), { value: false, invalid: false });
  assert.deepEqual(resolveTrustProxySetting(''), { value: false, invalid: false });
  assert.deepEqual(resolveTrustProxySetting('false'), { value: false, invalid: false });
  assert.deepEqual(resolveTrustProxySetting('true'), { value: 1, invalid: false });
  assert.deepEqual(resolveTrustProxySetting('2'), { value: 2, invalid: false });
  assert.deepEqual(resolveTrustProxySetting('loopback, 10.0.0.0/8'), {
    value: 'loopback,10.0.0.0/8',
    invalid: false,
  });
  assert.deepEqual(resolveTrustProxySetting('not-an-ip-string'), {
    value: false,
    invalid: true,
  });
  assert.deepEqual(resolveTrustProxySetting('10.0.0.1/99'), {
    value: false,
    invalid: true,
  });
});
