import crypto from 'node:crypto';
import net from 'node:net';

export interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  emailVerified: boolean;
}

export interface JwtVerificationOptions {
  projectId: string;
  certsByKid: Record<string, string>;
  nowSec?: number;
}

function base64UrlToBuffer(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

export function parseMaxAgeSeconds(cacheControlHeader: string | null): number {
  if (!cacheControlHeader) return 3600;
  const match = /max-age=(\d+)/i.exec(cacheControlHeader);
  if (!match) return 3600;
  const parsed = Number(match[1]);
  if (!Number.isFinite(parsed) || parsed < 60) return 300;
  return Math.min(parsed, 86400);
}

/**
 * Cryptographically verifies a Firebase Authentication ID token (RS256 JWT)
 * against Google's official public X.509 certificates without requiring IAM credentials.
 */
export function verifyFirebaseIdTokenWithCerts(
  idToken: string,
  options: JwtVerificationOptions
): VerifiedFirebaseToken {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Format token Firebase tidak valid.');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  let header: Record<string, unknown>;
  let payload: Record<string, unknown>;
  try {
    header = JSON.parse(base64UrlToBuffer(headerB64).toString('utf8')) as Record<string, unknown>;
    payload = JSON.parse(base64UrlToBuffer(payloadB64).toString('utf8')) as Record<string, unknown>;
  } catch {
    throw new Error('Payload token Firebase tidak dapat dibaca.');
  }

  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    throw new Error('Algoritma atau key ID token Firebase tidak valid.');
  }

  const certPem = options.certsByKid[header.kid];
  if (!certPem) {
    throw new Error('Sertifikat penanda tangan token Firebase tidak ditemukan.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signatureBuf = base64UrlToBuffer(signatureB64);
  const validSig = verifier.verify(certPem, signatureBuf);
  if (!validSig) {
    throw new Error('Tanda tangan kriptografi token Firebase tidak sah.');
  }

  const nowSec = options.nowSec ?? Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${options.projectId}`;

  if (payload.aud !== options.projectId) {
    throw new Error('Audience token Firebase tidak cocok dengan proyek aplikasi.');
  }
  if (payload.iss !== expectedIssuer) {
    throw new Error('Issuer token Firebase tidak sah.');
  }
  if (typeof payload.sub !== 'string' || payload.sub.length === 0 || payload.sub.length > 128) {
    throw new Error('Subject UID token Firebase tidak valid.');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('Token Firebase telah kedaluwarsa. Muat ulang sesi Google Anda.');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new Error('Timestamp token Firebase tidak valid.');
  }

  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const emailVerified = payload.email_verified === true;
  if (!email || !emailVerified) {
    throw new Error('Email akun Google harus terverifikasi untuk mengatur password peneliti.');
  }

  return {
    uid: payload.sub,
    email,
    emailVerified,
  };
}

export function isAuthorizedOwnerEmail(email: string, allowedEmails: string[]): boolean {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  return allowedEmails.some((allowed) => allowed.trim().toLowerCase() === normalized);
}

export function resolveTrustedClientIp(
  reqIp: string | undefined,
  remoteAddress: string | undefined
): string {
  const candidate = (reqIp || remoteAddress || 'unknown').trim();
  const cleaned = candidate.replace(/[^0-9a-fA-F.:]/g, '').slice(0, 64);
  return cleaned || 'unknown';
}

const EXPRESS_NAMED_TRUST_SUBNETS = new Set(['loopback', 'linklocal', 'uniquelocal']);

function isValidTrustProxyToken(token: string): boolean {
  const trimmed = token.trim();
  if (!trimmed) return false;
  if (EXPRESS_NAMED_TRUST_SUBNETS.has(trimmed.toLowerCase())) return true;
  if (net.isIP(trimmed) !== 0) return true;

  const slashIdx = trimmed.indexOf('/');
  if (slashIdx <= 0 || slashIdx !== trimmed.lastIndexOf('/')) return false;
  const ipPart = trimmed.slice(0, slashIdx);
  const prefixPart = trimmed.slice(slashIdx + 1);
  if (!/^\d+$/.test(prefixPart)) return false;

  const ipVersion = net.isIP(ipPart);
  const prefix = Number(prefixPart);
  if (ipVersion === 4) return prefix >= 0 && prefix <= 32;
  if (ipVersion === 6) return prefix >= 0 && prefix <= 128;
  return false;
}

/**
 * Resolves Express `trust proxy` configuration safely so malformed TRUST_PROXY env values
 * never crash server startup.
 */
export function resolveTrustProxySetting(
  rawValue: string | undefined = process.env.TRUST_PROXY
): { value: boolean | number | string; invalid: boolean } {
  const raw = typeof rawValue === 'string' ? rawValue.trim() : '';
  if (!raw) return { value: false, invalid: false };

  const lower = raw.toLowerCase();
  if (lower === 'false' || lower === '0') return { value: false, invalid: false };
  if (lower === 'true') return { value: 1, invalid: false };
  if (/^\d+$/.test(lower)) {
    const hops = Number(lower);
    if (Number.isSafeInteger(hops) && hops >= 0 && hops <= 16) {
      return { value: hops, invalid: false };
    }
    return { value: false, invalid: true };
  }

  const tokens = raw.split(',').map((part) => part.trim());
  if (tokens.length > 0 && tokens.every(isValidTrustProxyToken)) {
    return { value: tokens.join(','), invalid: false };
  }

  return { value: false, invalid: true };
}

export interface ApprovalCheckResult {
  approved: boolean;
  reason?: 'pending' | 'rejected' | 'unreachable';
}

const VALID_DOC_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

/**
 * Verifies via Firestore REST API using the caller's own verified Firebase ID token
 * (respecting firestore.rules) that the caller is either an admin or has
 * `users/{uid}.accessStatus === 'approved'`. Fails closed if missing or unapproved.
 */
export async function checkFirestoreAccessApproved(params: {
  projectId: string;
  databaseId: string;
  uid: string;
  email: string;
  idToken: string;
  bootstrappedAdminEmails: string[];
}): Promise<ApprovalCheckResult> {
  if (isAuthorizedOwnerEmail(params.email, params.bootstrappedAdminEmails)) {
    return { approved: true };
  }
  if (!VALID_DOC_ID_RE.test(params.uid)) {
    return { approved: false, reason: 'pending' };
  }

  const dbId = encodeURIComponent(params.databaseId.trim() || '(default)');
  const projId = encodeURIComponent(params.projectId.trim());
  const uid = encodeURIComponent(params.uid);
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${projId}/databases/${dbId}/documents`;
  const headers = { Authorization: `Bearer ${params.idToken}` };

  try {
    const adminResp = await fetch(`${baseUrl}/admins/${uid}`, {
      headers,
      signal: typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal ? AbortSignal.timeout(5000) : undefined,
    });
    if (adminResp.ok) {
      return { approved: true };
    }
    if (adminResp.status !== 404 && adminResp.status !== 403) {
      return { approved: false, reason: 'unreachable' };
    }

    const userResp = await fetch(`${baseUrl}/users/${uid}`, {
      headers,
      signal: typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal ? AbortSignal.timeout(5000) : undefined,
    });
    if (userResp.status === 404 || userResp.status === 403) {
      return { approved: false, reason: 'pending' };
    }
    if (!userResp.ok) {
      return { approved: false, reason: 'unreachable' };
    }

    const payload = (await userResp.json()) as {
      fields?: { accessStatus?: { stringValue?: string } };
    };
    const status = payload?.fields?.accessStatus?.stringValue;
    if (status === 'approved') {
      return { approved: true };
    }
    if (status === 'rejected') {
      return { approved: false, reason: 'rejected' };
    }
    return { approved: false, reason: 'pending' };
  } catch {
    return { approved: false, reason: 'unreachable' };
  }
}

export interface StatelessResearcherTokenPayload {
  u: string;
  pv: string;
  iat: number;
  exp: number;
}

export interface CloudResearcherAuthRecord {
  salt: string;
  hash: string;
  updatedByUid: string;
  updatedAt: string;
}

const HEX_32_RE = /^[0-9a-f]{32}$/i;
const HEX_128_RE = /^[0-9a-f]{128}$/i;

export function computePasswordVersion(hashHex: string): string {
  return crypto.createHash('sha256').update(hashHex, 'utf8').digest('hex').slice(0, 16);
}

export function createStatelessResearcherToken(params: {
  uid: string;
  pwdVersion: string;
  secret: string;
  ttlMs: number;
  nowMs?: number;
}): string {
  const now = params.nowMs ?? Date.now();
  const payload: StatelessResearcherTokenPayload = {
    u: params.uid,
    pv: params.pwdVersion,
    iat: now,
    exp: now + params.ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', params.secret)
    .update(encoded, 'utf8')
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyStatelessResearcherToken(
  token: string,
  params: {
    expectedPwdVersion?: string;
    secret: string;
    nowMs?: number;
  }
): StatelessResearcherTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', params.secret)
    .update(encoded, 'utf8')
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  let parsed: Partial<StatelessResearcherTokenPayload>;
  try {
    parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
  } catch {
    return null;
  }

  if (
    typeof parsed.u !== 'string' ||
    !VALID_DOC_ID_RE.test(parsed.u) ||
    typeof parsed.pv !== 'string' ||
    parsed.pv.length < 8 ||
    typeof parsed.iat !== 'number' ||
    typeof parsed.exp !== 'number'
  ) {
    return null;
  }

  const now = params.nowMs ?? Date.now();
  if (parsed.exp <= now || parsed.iat > now + 60_000) {
    return null;
  }
  if (params.expectedPwdVersion && parsed.pv !== params.expectedPwdVersion) {
    return null;
  }
  return parsed as StatelessResearcherTokenPayload;
}

function getFirestoreDocBaseUrl(projectId: string, databaseId: string): string {
  const dbId = encodeURIComponent(databaseId.trim() || '(default)');
  const projId = encodeURIComponent(projectId.trim());
  return `https://firestore.googleapis.com/v1/projects/${projId}/databases/${dbId}/documents`;
}

export async function fetchResearcherAuthFromFirestore(params: {
  projectId: string;
  databaseId: string;
  idToken: string;
}): Promise<{
  status: 'ok' | 'missing' | 'forbidden' | 'error';
  record: CloudResearcherAuthRecord | null;
}> {
  const baseUrl = getFirestoreDocBaseUrl(params.projectId, params.databaseId);
  try {
    const resp = await fetch(`${baseUrl}/system_config/researcher_auth`, {
      headers: { Authorization: `Bearer ${params.idToken}` },
      signal:
        typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal
          ? AbortSignal.timeout(6000)
          : undefined,
    });
    if (resp.status === 404) return { status: 'missing', record: null };
    if (resp.status === 403 || resp.status === 401) return { status: 'forbidden', record: null };
    if (!resp.ok) return { status: 'error', record: null };

    const json = (await resp.json()) as {
      fields?: {
        salt?: { stringValue?: string };
        hash?: { stringValue?: string };
        updatedByUid?: { stringValue?: string };
        updatedAt?: { timestampValue?: string };
      };
    };
    const salt = json?.fields?.salt?.stringValue ?? '';
    const hash = json?.fields?.hash?.stringValue ?? '';
    const updatedByUid = json?.fields?.updatedByUid?.stringValue ?? '';
    const updatedAt = json?.fields?.updatedAt?.timestampValue ?? '';
    if (!HEX_32_RE.test(salt) || !HEX_128_RE.test(hash) || !VALID_DOC_ID_RE.test(updatedByUid)) {
      return { status: 'error', record: null };
    }
    return {
      status: 'ok',
      record: { salt, hash, updatedByUid, updatedAt },
    };
  } catch {
    return { status: 'error', record: null };
  }
}

export async function writeResearcherAuthToFirestore(params: {
  projectId: string;
  databaseId: string;
  idToken: string;
  uid: string;
  salt: string;
  hash: string;
  createOnly: boolean;
}): Promise<{ ok: boolean; conflict?: boolean; forbidden?: boolean; error?: string }> {
  const baseUrl = getFirestoreDocBaseUrl(params.projectId, params.databaseId);
  // Use Firestore commit API with server transform REQUEST_TIME so updatedAt == request.time rule always passes
  const commitUrl = `${baseUrl}:commit`;
  const docName = `projects/${params.projectId.trim()}/databases/${params.databaseId.trim() || '(default)'}/documents/system_config/researcher_auth`;

  const body = {
    writes: [
      {
        update: {
          name: docName,
          fields: {
            salt: { stringValue: params.salt },
            hash: { stringValue: params.hash },
            updatedByUid: { stringValue: params.uid },
          },
        },
        updateTransforms: [
          {
            fieldPath: 'updatedAt',
            setToServerValue: 'REQUEST_TIME',
          },
        ],
        updateMask: {
          fieldPaths: ['salt', 'hash', 'updatedByUid'],
        },
        currentDocument: {
          exists: !params.createOnly,
        },
      },
    ],
  };

  try {
    const resp = await fetch(commitUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.idToken}`,
      },
      body: JSON.stringify(body),
      signal:
        typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal
          ? AbortSignal.timeout(8000)
          : undefined,
    });
    if (resp.ok) return { ok: true };
    if (resp.status === 409 || resp.status === 400 || resp.status === 412) {
      const text = await resp.text().catch(() => '');
      if (params.createOnly && /already exists/i.test(text)) {
        return { ok: false, conflict: true, error: 'Password peneliti sudah dibuat sebelumnya.' };
      }
      return { ok: false, error: 'Gagal menyimpan konfigurasi autentikasi ke Firestore.' };
    }
    if (resp.status === 403 || resp.status === 401) {
      return { ok: false, forbidden: true, error: 'Hanya Admin terdaftar yang diizinkan.' };
    }
    return { ok: false, error: `Gagal menyimpan ke Firestore (${resp.status}).` };
  } catch {
    return { ok: false, error: 'Tidak dapat terhubung ke Cloud Firestore.' };
  }
}

