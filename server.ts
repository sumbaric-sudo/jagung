import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import {
  checkFirestoreAccessApproved,
  computePasswordVersion,
  createStatelessResearcherToken,
  fetchResearcherAuthFromFirestore,
  isAuthorizedOwnerEmail,
  resolveTrustedClientIp,
  resolveTrustProxySetting,
  verifyFirebaseIdTokenWithCerts,
  verifyStatelessResearcherToken,
  writeResearcherAuthToFirestore,
} from './src/utils/serverAuthUtils.ts';
import {
  createGooglePublicCertsFetcher,
  createSlidingWindowRateLimiter,
  getAuthorizedOwnerEmails,
  loadFirebaseServerConfig,
  mapAiScreeningError,
  runGeminiPhotoScreening,
  validatePhotoScreeningPayload,
} from './src/utils/serverPhotoScreening.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_PORT = Number(process.env.DEFAULT_APP_PORT) || 3000;
const ENV_PORT = Number(process.env.PORT);
const NGINX_PORT = Number(process.env.NGINX_PORT);
// In AI Studio preview containers, Cloud Run sets PORT=8080 for the Nginx proxy (NGINX_PORT=8080),
// while the application server must listen on DEFAULT_APP_PORT (3000).
const PORT =
  process.env.NODE_ENV === 'production' && ENV_PORT && ENV_PORT !== NGINX_PORT
    ? ENV_PORT
    : DEFAULT_PORT;
const HOST = '0.0.0.0';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours

// Signing key kept exclusively in server memory (process.env override if configured)
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

interface PasswordHashRecord {
  salt: string;
  hash: string;
  updatedAt: string;
}

const MIN_PASSWORD_LENGTH = 8;

const { projectId: FIREBASE_PROJECT_ID, databaseId: FIREBASE_DATABASE_ID } =
  loadFirebaseServerConfig(__dirname);
const fetchGooglePublicCerts = createGooglePublicCertsFetcher();

let setupClaimInFlight = false;

// Bounded logout revocation set (password rotation globally invalidates all tokens via pwdVersion)
const revokedTokenHashes = new Map<string, number>();
const MAX_REVOKED_TOKENS = 1000;

// Layered rate limiting: per trusted IP + global fallback bucket to deter brute-force attacks
interface AttemptTracker {
  failures: number;
  blockedUntil: number;
  lastAttemptAt: number;
}
const loginAttempts = new Map<string, AttemptTracker>();
const MAX_TRACKED_IPS = 2000;
const MAX_FAILED_ATTEMPTS = 5;
const BLOCK_DURATION_MS = 60 * 1000;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const GLOBAL_MAX_FAILURES_PER_MINUTE = 25;
let globalFailedTimestamps: number[] = [];

function hashTokenForRevocation(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex').slice(0, 32);
}

function pruneAuthMaps(now: number): void {
  for (const [tokenHash, exp] of revokedTokenHashes.entries()) {
    if (exp <= now) {
      revokedTokenHashes.delete(tokenHash);
    }
  }
  if (revokedTokenHashes.size > MAX_REVOKED_TOKENS) {
    const excess = revokedTokenHashes.size - MAX_REVOKED_TOKENS;
    let deleted = 0;
    for (const tokenHash of revokedTokenHashes.keys()) {
      revokedTokenHashes.delete(tokenHash);
      deleted++;
      if (deleted >= excess) break;
    }
  }

  for (const [ip, tracker] of loginAttempts.entries()) {
    if (
      (tracker.blockedUntil > 0 && tracker.blockedUntil <= now) ||
      now - tracker.lastAttemptAt > ATTEMPT_WINDOW_MS
    ) {
      loginAttempts.delete(ip);
    }
  }
  if (loginAttempts.size > MAX_TRACKED_IPS) {
    const excess = loginAttempts.size - MAX_TRACKED_IPS;
    let deleted = 0;
    for (const ip of loginAttempts.keys()) {
      loginAttempts.delete(ip);
      deleted++;
      if (deleted >= excess) break;
    }
  }
}

function getEnvPassword(): string {
  return process.env.RESEARCHER_PASSWORD?.trim() || '';
}

function hashPassword(password: string): PasswordHashRecord {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash, updatedAt: new Date().toISOString() };
}

function verifyPasswordAgainstRecord(password: string, record: PasswordHashRecord): boolean {
  const candidate = crypto.scryptSync(password, record.salt, 64);
  const stored = Buffer.from(record.hash, 'hex');
  if (candidate.length !== stored.length) return false;
  return crypto.timingSafeEqual(candidate, stored);
}

function verifyPasswordAgainstEnv(password: string, envPass: string): boolean {
  const a = crypto.createHash('sha256').update(password, 'utf8').digest();
  const b = crypto.createHash('sha256').update(envPass, 'utf8').digest();
  return crypto.timingSafeEqual(a, b);
}

function getEnvPasswordVersion(envPass: string): string {
  return computePasswordVersion(crypto.createHash('sha256').update(envPass, 'utf8').digest('hex'));
}

function issueResearcherSessionToken(uid: string, pwdVersion: string): string {
  pruneAuthMaps(Date.now());
  return createStatelessResearcherToken({
    uid,
    pwdVersion,
    secret: SESSION_SECRET,
    ttlMs: SESSION_TTL_MS,
  });
}

function extractBearerToken(headerValue: string | string[] | undefined): string | null {
  const raw = Array.isArray(headerValue) ? headerValue[0] : headerValue;
  if (!raw || !raw.startsWith('Bearer ')) return null;
  const trimmed = raw.slice(7).trim();
  return trimmed || null;
}

function verifyResearcherBearerToken(
  req: Request,
  expectedPwdVersion?: string
): { token: string; uid: string; exp: number } | null {
  const token = extractBearerToken(req.headers.authorization);
  if (!token) return null;
  if (revokedTokenHashes.has(hashTokenForRevocation(token))) return null;
  const payload = verifyStatelessResearcherToken(token, {
    secret: SESSION_SECRET,
    expectedPwdVersion,
  });
  if (!payload) return null;
  return { token, uid: payload.u, exp: payload.exp };
}

async function verifyAdminFirebaseTokenFromHeader(
  rawToken: string | null
): Promise<{ uid: string; email: string; idToken: string } | { error: string; status: number }> {
  if (!rawToken) {
    return {
      status: 401,
      error: 'Autentikasi Google Admin diperlukan untuk mengakses konfigurasi peneliti.',
    };
  }
  if (!FIREBASE_PROJECT_ID) {
    return {
      status: 503,
      error: 'Konfigurasi proyek Firebase server belum tersedia.',
    };
  }
  try {
    const certsByKid = await fetchGooglePublicCerts();
    const verified = verifyFirebaseIdTokenWithCerts(rawToken, {
      projectId: FIREBASE_PROJECT_ID,
      certsByKid,
    });
    const allowedOwners = getAuthorizedOwnerEmails();
    const isBootstrapped = isAuthorizedOwnerEmail(verified.email, allowedOwners);
    if (!isBootstrapped) {
      const dbId = encodeURIComponent(FIREBASE_DATABASE_ID.trim() || '(default)');
      const projId = encodeURIComponent(FIREBASE_PROJECT_ID.trim());
      const adminResp = await fetch(
        `https://firestore.googleapis.com/v1/projects/${projId}/databases/${dbId}/documents/admins/${encodeURIComponent(verified.uid)}`,
        {
          headers: { Authorization: `Bearer ${rawToken}` },
          signal:
            typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal
              ? AbortSignal.timeout(5000)
              : undefined,
        }
      );
      if (!adminResp.ok) {
        return {
          status: 403,
          error: 'Akses ditolak. Hanya akun Owner / Co-Admin terdaftar yang diizinkan.',
        };
      }
    }
    return { uid: verified.uid, email: verified.email, idToken: rawToken };
  } catch (err) {
    return {
      status: 401,
      error:
        err instanceof Error
          ? err.message
          : 'Token autentikasi Google tidak valid atau telah kedaluwarsa.',
    };
  }
}

function getClientIp(req: Request): string {
  // Rely exclusively on Express's trust-proxy-aware req.ip (never parse raw spoofable X-Forwarded-For)
  return resolveTrustedClientIp(req.ip, req.socket?.remoteAddress);
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  const trustProxy = resolveTrustProxySetting(process.env.TRUST_PROXY);
  if (trustProxy.invalid) {
    console.warn('Warning: invalid TRUST_PROXY value ignored; falling back to trust proxy = false.');
  }
  try {
    app.set('trust proxy', trustProxy.value);
  } catch {
    console.warn('Warning: failed to apply trust proxy setting; falling back to false.');
    app.set('trust proxy', false);
  }
  // Baseline HTTP security headers (iframe-safe for embedded previews and popup-safe for Google Sign-In)
  app.use((_req: Request, res: Response, next: express.NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('Permissions-Policy', 'microphone=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });

  // Mount photo screening route BEFORE the global 32kb JSON parser so base64 images are accepted safely
  const aiScreenRateLimiter = createSlidingWindowRateLimiter();
  let geminiClient: GoogleGenAI | null = null;
  let geminiClientKey = '';

  function getGeminiClient(): GoogleGenAI | null {
    const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
    if (!apiKey) return null;
    if (!geminiClient || geminiClientKey !== apiKey) {
      geminiClient = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: { 'User-Agent': 'aistudio-build' },
        },
      });
      geminiClientKey = apiKey;
    }
    return geminiClient;
  }

  app.post(
    '/api/dokter/screen-photo',
    express.json({ limit: '6mb' }),
    async (req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({
          error: 'Silakan masuk dengan akun Google terlebih dahulu untuk memakai skrining AI.',
        });
        return;
      }

      if (!FIREBASE_PROJECT_ID) {
        res.status(503).json({
          error: 'Konfigurasi proyek Firebase server belum tersedia untuk verifikasi pengguna.',
        });
        return;
      }

      const idToken = authHeader.slice(7).trim();
      let verifiedUid = '';
      try {
        const certsByKid = await fetchGooglePublicCerts();
        const verified = verifyFirebaseIdTokenWithCerts(idToken, {
          projectId: FIREBASE_PROJECT_ID,
          certsByKid,
        });
        verifiedUid = verified.uid;
        const approval = await checkFirestoreAccessApproved({
          projectId: FIREBASE_PROJECT_ID,
          databaseId: FIREBASE_DATABASE_ID,
          uid: verified.uid,
          email: verified.email,
          idToken,
          bootstrappedAdminEmails: getAuthorizedOwnerEmails(),
        });
        if (!approval.approved) {
          res.status(approval.reason === 'unreachable' ? 503 : 403).json({
            error:
              approval.reason === 'unreachable'
                ? 'Tidak dapat memverifikasi izin akun saat ini. Coba lagi sebentar.'
                : approval.reason === 'rejected'
                  ? 'Akses akun Anda belum disetujui atau telah dicabut oleh admin.'
                  : 'Akun Anda masih menunggu persetujuan admin sebelum dapat memakai skrining AI.',
          });
          return;
        }
      } catch (err) {
        res.status(401).json({
          error:
            err instanceof Error
              ? err.message
              : 'Sesi Google tidak valid atau kedaluwarsa. Muat ulang aplikasi.',
        });
        return;
      }

      if (!aiScreenRateLimiter.consume(verifiedUid)) {
        res.status(429).json({
          error:
            'Batas skrining foto AI sementara tercapai (20 foto per 10 menit). Coba beberapa saat lagi.',
        });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Layanan skrining foto AI belum aktif karena kunci server GEMINI_API_KEY belum tersedia.',
        });
        return;
      }

      const validated = validatePhotoScreeningPayload(req.body);
      if (!validated.ok) {
        res.status(400).json({ error: validated.error });
        return;
      }

      try {
        const outcome = await runGeminiPhotoScreening({
          ai,
          mimeType: validated.mimeType,
          cleanBase64: validated.cleanBase64,
          note: validated.note,
          plantPhase: validated.plantPhase,
        });
        if (!outcome.ok) {
          res.status(outcome.status).json({ error: outcome.error });
          return;
        }
        res.json({ ok: true, result: outcome.result });
      } catch (err) {
        const mapped = mapAiScreeningError(err);
        console.error('AI photo screening error:', mapped.logMessage);
        res.status(mapped.status).json({ error: mapped.userError });
      }
    }
  );

  app.use(express.json({ limit: '32kb' }));

  app.get('/api/public-config', (_req: Request, res: Response) => {
    const googleMapsApiKey =
      process.env.VITE_GOOGLE_MAPS_API_KEY?.trim() ||
      process.env.GOOGLE_MAPS_API_KEY?.trim() ||
      '';
    res.setHeader('Cache-Control', 'no-store');
    res.json({ googleMapsApiKey });
  });

  app.get('/api/researcher-auth/status', async (req: Request, res: Response) => {
    const envPass = getEnvPassword();
    if (envPass) {
      const verifiedSession = verifyResearcherBearerToken(req, getEnvPasswordVersion(envPass));
      res.json({
        mode: 'env',
        configured: true,
        authenticated: verifiedSession !== null,
        persisted: true,
        storage: 'env',
        minPasswordLength: MIN_PASSWORD_LENGTH,
      });
      return;
    }

    const fbToken =
      extractBearerToken(req.headers.authorization) ||
      (typeof req.headers['x-firebase-id-token'] === 'string'
        ? req.headers['x-firebase-id-token'].trim()
        : null);
    if (!fbToken) {
      res.json({
        mode: 'unconfigured',
        configured: false,
        authenticated: false,
        persisted: false,
        storage: 'firestore',
        requiresAdminToken: true,
        minPasswordLength: MIN_PASSWORD_LENGTH,
      });
      return;
    }

    const admin = await verifyAdminFirebaseTokenFromHeader(fbToken);
    if ('error' in admin) {
      res.status(admin.status).json({ error: admin.error });
      return;
    }

    const cloud = await fetchResearcherAuthFromFirestore({
      projectId: FIREBASE_PROJECT_ID,
      databaseId: FIREBASE_DATABASE_ID,
      idToken: admin.idToken,
    });
    if (cloud.status === 'ok' && cloud.record) {
      res.json({
        mode: 'firestore',
        configured: true,
        authenticated: false,
        persisted: true,
        storage: 'firestore',
        minPasswordLength: MIN_PASSWORD_LENGTH,
      });
      return;
    }
    if (cloud.status === 'missing') {
      res.json({
        mode: 'unconfigured',
        configured: false,
        authenticated: false,
        persisted: false,
        storage: 'firestore',
        minPasswordLength: MIN_PASSWORD_LENGTH,
      });
      return;
    }
    res.status(cloud.status === 'forbidden' ? 403 : 503).json({
      error:
        cloud.status === 'forbidden'
          ? 'Hanya Admin terdaftar yang dapat membaca status password peneliti.'
          : 'Tidak dapat terhubung ke Cloud Firestore untuk memeriksa status autentikasi.',
    });
  });

  app.post('/api/researcher-auth/setup', async (req: Request, res: Response) => {
    if (getEnvPassword()) {
      res.status(409).json({
        error: 'Password peneliti sudah dikunci oleh variabel server RESEARCHER_PASSWORD.',
      });
      return;
    }

    const admin = await verifyAdminFirebaseTokenFromHeader(
      extractBearerToken(req.headers.authorization)
    );
    if ('error' in admin) {
      res.status(admin.status).json({ error: admin.error });
      return;
    }

    if (setupClaimInFlight) {
      res.status(409).json({
        error: 'Password peneliti sedang diproses. Tunggu sebentar.',
      });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.trim().length < MIN_PASSWORD_LENGTH || password.length > 128) {
      res.status(400).json({
        error: `Password peneliti minimal ${MIN_PASSWORD_LENGTH} karakter dan maksimal 128 karakter.`,
      });
      return;
    }

    setupClaimInFlight = true;
    try {
      const record = hashPassword(password);
      const saved = await writeResearcherAuthToFirestore({
        projectId: FIREBASE_PROJECT_ID,
        databaseId: FIREBASE_DATABASE_ID,
        idToken: admin.idToken,
        uid: admin.uid,
        salt: record.salt,
        hash: record.hash,
        createOnly: true,
      });
      if (!saved.ok) {
        res.status(saved.conflict ? 409 : saved.forbidden ? 403 : 503).json({
          error: saved.error || 'Gagal menyimpan password peneliti ke Cloud Firestore.',
        });
        return;
      }
      const token = issueResearcherSessionToken(admin.uid, computePasswordVersion(record.hash));
      res.status(201).json({
        token,
        expiresInMs: SESSION_TTL_MS,
        mode: 'firestore',
        persisted: true,
        storage: 'firestore',
      });
    } finally {
      setupClaimInFlight = false;
    }
  });

  app.post('/api/researcher-auth/change-password', async (req: Request, res: Response) => {
    const envPass = getEnvPassword();
    if (envPass) {
      res.status(409).json({
        error: 'Password peneliti dikunci oleh variabel server RESEARCHER_PASSWORD.',
      });
      return;
    }

    const fbToken =
      typeof req.headers['x-firebase-id-token'] === 'string'
        ? req.headers['x-firebase-id-token'].trim()
        : null;
    const admin = await verifyAdminFirebaseTokenFromHeader(fbToken);
    if ('error' in admin) {
      res.status(admin.status).json({ error: admin.error });
      return;
    }

    const cloud = await fetchResearcherAuthFromFirestore({
      projectId: FIREBASE_PROJECT_ID,
      databaseId: FIREBASE_DATABASE_ID,
      idToken: admin.idToken,
    });
    if (cloud.status !== 'ok' || !cloud.record) {
      res.status(cloud.status === 'missing' ? 400 : 503).json({
        error:
          cloud.status === 'missing'
            ? 'Password peneliti belum diatur di Cloud Firestore.'
            : 'Gagal memuat konfigurasi autentikasi peneliti dari Cloud Firestore.',
      });
      return;
    }

    const currentPwdVersion = computePasswordVersion(cloud.record.hash);
    const verifiedSession = verifyResearcherBearerToken(req, currentPwdVersion);
    if (!verifiedSession) {
      res.status(401).json({ error: 'Sesi peneliti tidak valid atau kedaluwarsa.' });
      return;
    }

    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (!verifyPasswordAgainstRecord(currentPassword, cloud.record)) {
      res.status(401).json({ error: 'Password saat ini tidak cocok.' });
      return;
    }
    if (newPassword.trim().length < MIN_PASSWORD_LENGTH || newPassword.length > 128) {
      res.status(400).json({
        error: `Password baru minimal ${MIN_PASSWORD_LENGTH} karakter dan maksimal 128 karakter.`,
      });
      return;
    }

    const updatedRecord = hashPassword(newPassword);
    const saved = await writeResearcherAuthToFirestore({
      projectId: FIREBASE_PROJECT_ID,
      databaseId: FIREBASE_DATABASE_ID,
      idToken: admin.idToken,
      uid: admin.uid,
      salt: updatedRecord.salt,
      hash: updatedRecord.hash,
      createOnly: false,
    });
    if (!saved.ok) {
      res.status(saved.forbidden ? 403 : 503).json({
        error: saved.error || 'Gagal memperbarui password peneliti di Cloud Firestore.',
      });
      return;
    }

    // Issue fresh token tied to new password version; all older tokens across all instances instantly expire
    const newToken = issueResearcherSessionToken(admin.uid, computePasswordVersion(updatedRecord.hash));
    res.json({
      ok: true,
      token: newToken,
      mode: 'firestore',
      persisted: true,
      storage: 'firestore',
    });
  });

  app.post('/api/researcher-auth/login', async (req: Request, res: Response) => {
    const now = Date.now();
    pruneAuthMaps(now);
    globalFailedTimestamps = globalFailedTimestamps.filter((ts) => now - ts < BLOCK_DURATION_MS);
    if (globalFailedTimestamps.length >= GLOBAL_MAX_FAILURES_PER_MINUTE) {
      res.status(429).json({
        error: 'Terlalu banyak percobaan login gagal secara bersamaan. Coba lagi dalam 1 menit.',
      });
      return;
    }

    const clientIp = getClientIp(req);
    const existingTracker = loginAttempts.get(clientIp);
    if (existingTracker && existingTracker.blockedUntil > now) {
      const waitSec = Math.ceil((existingTracker.blockedUntil - now) / 1000);
      res.status(429).json({
        error: `Terlalu banyak percobaan gagal. Coba lagi dalam ${waitSec} detik.`,
      });
      return;
    }

    const tracker =
      existingTracker && existingTracker.blockedUntil > 0 && existingTracker.blockedUntil <= now
        ? undefined
        : existingTracker;

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password) {
      res.status(400).json({ error: 'Masukkan password peneliti terlebih dahulu.' });
      return;
    }

    const envPass = getEnvPassword();
    if (envPass) {
      if (!verifyPasswordAgainstEnv(password, envPass)) {
        globalFailedTimestamps.push(now);
        const nextFailures = (tracker?.failures ?? 0) + 1;
        loginAttempts.set(clientIp, {
          failures: nextFailures,
          blockedUntil: nextFailures >= MAX_FAILED_ATTEMPTS ? now + BLOCK_DURATION_MS : 0,
          lastAttemptAt: now,
        });
        res.status(401).json({
          error: 'Password salah. Hanya Peneliti / Owner yang dapat mengakses data semua petani.',
        });
        return;
      }
      loginAttempts.delete(clientIp);
      const token = issueResearcherSessionToken('env-admin', getEnvPasswordVersion(envPass));
      res.json({
        token,
        expiresInMs: SESSION_TTL_MS,
        mode: 'env',
        storage: 'env',
      });
      return;
    }

    const admin = await verifyAdminFirebaseTokenFromHeader(
      extractBearerToken(req.headers.authorization)
    );
    if ('error' in admin) {
      res.status(admin.status).json({ error: admin.error });
      return;
    }

    const cloud = await fetchResearcherAuthFromFirestore({
      projectId: FIREBASE_PROJECT_ID,
      databaseId: FIREBASE_DATABASE_ID,
      idToken: admin.idToken,
    });
    if (cloud.status === 'missing' || !cloud.record) {
      res.status(cloud.status === 'missing' ? 400 : 503).json({
        error:
          cloud.status === 'missing'
            ? 'Password peneliti belum diatur. Silakan buat password owner terlebih dahulu.'
            : 'Tidak dapat memuat password peneliti dari Cloud Firestore saat ini.',
      });
      return;
    }

    if (!verifyPasswordAgainstRecord(password, cloud.record)) {
      globalFailedTimestamps.push(now);
      const nextFailures = (tracker?.failures ?? 0) + 1;
      loginAttempts.set(clientIp, {
        failures: nextFailures,
        blockedUntil: nextFailures >= MAX_FAILED_ATTEMPTS ? now + BLOCK_DURATION_MS : 0,
        lastAttemptAt: now,
      });
      res.status(401).json({
        error: 'Password salah. Hanya Peneliti / Owner yang dapat mengakses data semua petani.',
      });
      return;
    }

    loginAttempts.delete(clientIp);
    const token = issueResearcherSessionToken(admin.uid, computePasswordVersion(cloud.record.hash));
    res.json({
      token,
      expiresInMs: SESSION_TTL_MS,
      mode: 'firestore',
      storage: 'firestore',
    });
  });

  app.post('/api/researcher-auth/logout', (req: Request, res: Response) => {
    const verifiedSession = verifyResearcherBearerToken(req);
    if (verifiedSession) {
      revokedTokenHashes.set(hashTokenForRevocation(verifiedSession.token), verifiedSession.exp);
    }
    res.json({ ok: true });
  });

  // Ensure any unknown /api/* route returns JSON instead of falling through to SPA index.html
  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  // Ensure Express body-parser (400/413) and unexpected /api/* errors always return JSON
  app.use(
    (
      err: { status?: number; type?: string; message?: string },
      req: Request,
      res: Response,
      next: express.NextFunction
    ) => {
      if (!req.path.startsWith('/api/')) {
        next(err);
        return;
      }
      if (err?.type === 'entity.too.large' || err?.status === 413) {
        res.status(413).json({
          error: 'Ukuran foto terlalu besar untuk diproses server. Coba pilih foto lain.',
        });
        return;
      }
      if (err?.type === 'entity.parse.failed' || err?.status === 400) {
        res.status(400).json({ error: 'Format data permintaan JSON tidak valid.' });
        return;
      }
      console.error('Unhandled /api error:', err?.message || err);
      res.status(typeof err?.status === 'number' && err.status >= 400 ? err.status : 500).json({
        error: 'Terjadi gangguan pada server API. Silakan coba lagi.',
      });
    }
  );

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');
  const http = await import('node:http');
  const httpServer = http.createServer(app);

  if (!isProd || !fs.existsSync(distDir)) {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      configLoader: 'native',
      server: {
        middlewareMode: true,
        hmr: !hmrDisabled,
        ws: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });

    if (hmrDisabled) {
      app.get('/@vite/client', async (req: Request, res: Response, next) => {
        try {
          const result = await vite.transformRequest(req.originalUrl);
          if (!result) {
            next();
            return;
          }
          const patchedCode = result.code.replace(
            /transport\.connect\(createHMRHandler\(handleMessage\)\);?/g,
            '/* HMR WebSocket disabled via DISABLE_HMR=true */'
          );
          res.status(200).type('application/javascript').send(patchedCode);
        } catch (err) {
          next(err);
        }
      });
    }

    app.use(vite.middlewares);
  } else {
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith(`${path.sep}sw.js`)) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (
            filePath.endsWith(`${path.sep}index.html`) ||
            filePath.endsWith(`${path.sep}manifest.webmanifest`)
          ) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.use((_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, HOST, () => {
    console.log(`Server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
