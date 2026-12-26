import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import {
  CORN_SCREENING_JSON_SCHEMA,
  CORN_SCREENING_SYSTEM_INSTRUCTION,
  normalizeAiScreeningResponse,
} from './src/utils/aiPhotoScreening.ts';
import {
  checkFirestoreAccessApproved,
  isAuthorizedOwnerEmail,
  parseMaxAgeSeconds,
  resolveTrustedClientIp,
  resolveTrustProxySetting,
  verifyFirebaseIdTokenWithCerts,
} from './src/utils/serverAuthUtils.ts';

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

// Persisted owner/researcher password hash when RESEARCHER_PASSWORD env var is unset
interface PasswordHashRecord {
  salt: string;
  hash: string;
  updatedAt: string;
}

const DATA_DIR = path.resolve(__dirname, '.data');
const AUTH_STORE_FILE = path.join(DATA_DIR, 'researcher-auth.json');

function isValidHex(str: unknown, expectedLen: number): str is string {
  return typeof str === 'string' && str.length === expectedLen && /^[0-9a-f]+$/i.test(str);
}

function loadPersistedPasswordHash(): PasswordHashRecord | null {
  try {
    if (!fs.existsSync(AUTH_STORE_FILE)) return null;
    const raw = fs.readFileSync(AUTH_STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PasswordHashRecord>;
    if (!isValidHex(parsed.salt, 32) || !isValidHex(parsed.hash, 128)) {
      return null;
    }
    return {
      salt: parsed.salt,
      hash: parsed.hash,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch (err) {
    console.warn('Warning: failed to read persisted researcher auth store:', err);
    return null;
  }
}

const MIN_PASSWORD_LENGTH = 8;
const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const DEFAULT_OWNER_EMAILS = ['febriadrianto7@gmail.com', 'febri.whae29@gmail.com'];

function loadFirebaseProjectId(): string {
  const envId = process.env.FIREBASE_PROJECT_ID?.trim();
  if (envId) return envId;
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { projectId?: string };
      if (typeof parsed.projectId === 'string' && parsed.projectId.trim()) {
        return parsed.projectId.trim();
      }
    }
  } catch (err) {
    console.warn('Warning: failed to read firebase-applet-config.json:', err);
  }
  return '';
}

function getAuthorizedOwnerEmails(): string[] {
  const fromEnv = (process.env.RESEARCHER_OWNER_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return Array.from(new Set([...DEFAULT_OWNER_EMAILS, ...fromEnv]));
}

function loadFirebaseDatabaseId(): string {
  const envDb =
    process.env.FIREBASE_DATABASE_ID?.trim() ||
    process.env.VITE_FIREBASE_DATABASE_ID?.trim() ||
    '';
  if (envDb) return envDb;
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
        firestoreDatabaseId?: string;
      };
      if (
        typeof parsed.firestoreDatabaseId === 'string' &&
        parsed.firestoreDatabaseId.trim()
      ) {
        return parsed.firestoreDatabaseId.trim();
      }
    }
  } catch (err) {
    console.warn('Warning: failed to read firestoreDatabaseId:', err);
  }
  return '(default)';
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();
const FIREBASE_DATABASE_ID = loadFirebaseDatabaseId();
let cachedCerts: Record<string, string> | null = null;
let cachedCertsExpiresAt = 0;

async function fetchGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && now < cachedCertsExpiresAt) {
    return cachedCerts;
  }
  const resp = await fetch(FIREBASE_CERTS_URL);
  if (!resp.ok) {
    throw new Error(`Gagal memuat sertifikat Firebase Auth (${resp.status}).`);
  }
  const certs = (await resp.json()) as Record<string, string>;
  const maxAgeSec = parseMaxAgeSeconds(resp.headers.get('cache-control'));
  cachedCerts = certs;
  cachedCertsExpiresAt = now + maxAgeSec * 1000;
  return certs;
}

function savePersistedPasswordHash(record: PasswordHashRecord, exclusiveCreate = false): void {
  fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  if (exclusiveCreate) {
    // Atomic first-time claim: fails with EEXIST if another process/request already wrote it
    fs.writeFileSync(AUTH_STORE_FILE, JSON.stringify(record, null, 2), {
      mode: 0o600,
      encoding: 'utf8',
      flag: 'wx',
    });
    return;
  }
  const tmpFile = `${AUTH_STORE_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(record, null, 2), { mode: 0o600, encoding: 'utf8' });
  fs.renameSync(tmpFile, AUTH_STORE_FILE);
}

let claimedPasswordHash: PasswordHashRecord | null = loadPersistedPasswordHash();
let setupClaimInFlight = false;

// Active Bearer sessions stored in server memory
const activeSessions = new Map<string, number>();
const MAX_ACTIVE_SESSIONS = 1000;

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

function pruneAuthMaps(now: number): void {
  for (const [sid, exp] of activeSessions.entries()) {
    if (exp <= now) {
      activeSessions.delete(sid);
    }
  }
  if (activeSessions.size > MAX_ACTIVE_SESSIONS) {
    const excess = activeSessions.size - MAX_ACTIVE_SESSIONS;
    let deleted = 0;
    for (const sid of activeSessions.keys()) {
      activeSessions.delete(sid);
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

function getAuthMode(): 'env' | 'claimed' | 'unconfigured' {
  if (getEnvPassword()) return 'env';
  if (claimedPasswordHash) return 'claimed';
  return 'unconfigured';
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

function issueSessionToken(): string {
  pruneAuthMaps(Date.now());
  const sessionId = crypto.randomBytes(24).toString('hex');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(sessionId).digest('hex');
  const token = `${sessionId}.${sig}`;
  activeSessions.set(sessionId, Date.now() + SESSION_TTL_MS);
  return token;
}

function extractSessionIdFromHeader(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [sessionId, sig] = parts;
  if (!sessionId || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(sessionId)
    .digest('hex');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  const expiresAt = activeSessions.get(sessionId);
  if (!expiresAt || expiresAt < Date.now()) {
    activeSessions.delete(sessionId);
    return null;
  }
  return sessionId;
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
  // Mount photo screening route BEFORE the global 32kb JSON parser so base64 images are accepted safely
  const aiScreenRateBuckets = new Map<string, number[]>();
  const AI_RATE_WINDOW_MS = 10 * 60 * 1000;
  const AI_RATE_MAX_PER_IP = 20;
  const ALLOWED_AI_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
  const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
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
      try {
        const certsByKid = await fetchGooglePublicCerts();
        const verified = verifyFirebaseIdTokenWithCerts(idToken, {
          projectId: FIREBASE_PROJECT_ID,
          certsByKid,
        });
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

      const now = Date.now();
      if (aiScreenRateBuckets.size > 500) {
        for (const [ip, timestamps] of aiScreenRateBuckets.entries()) {
          const active = timestamps.filter((ts) => now - ts < AI_RATE_WINDOW_MS);
          if (active.length === 0) aiScreenRateBuckets.delete(ip);
          else aiScreenRateBuckets.set(ip, active);
        }
      }
      const clientIp = getClientIp(req);
      const history = (aiScreenRateBuckets.get(clientIp) ?? []).filter(
        (ts) => now - ts < AI_RATE_WINDOW_MS
      );
      if (history.length >= AI_RATE_MAX_PER_IP) {
        res.status(429).json({
          error: 'Batas skrining foto AI sementara tercapai (20 foto per 10 menit). Coba beberapa saat lagi.',
        });
        return;
      }
      history.push(now);
      aiScreenRateBuckets.set(clientIp, history);

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Layanan skrining foto AI belum aktif karena kunci server GEMINI_API_KEY belum tersedia.',
        });
        return;
      }

      const mimeType =
        typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim().toLowerCase() : '';
      const rawBase64 =
        typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';
      const note =
        typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 300) : '';
      const plantPhase =
        typeof req.body?.plantPhase === 'string' ? req.body.plantPhase.trim().slice(0, 80) : '';

      if (!ALLOWED_AI_MIME_TYPES.has(mimeType)) {
        res.status(400).json({
          error: 'Format foto tidak didukung. Gunakan foto JPG, PNG, atau WebP.',
        });
        return;
      }
      if (!rawBase64 || !/^[A-Za-z0-9+/=\s]+$/.test(rawBase64)) {
        res.status(400).json({
          error: 'Data gambar tidak valid atau kosong.',
        });
        return;
      }
      const cleanBase64 = rawBase64.replace(/\s+/g, '');
      const decodedBytes = Math.floor((cleanBase64.length * 3) / 4);
      if (decodedBytes <= 0 || decodedBytes > MAX_IMAGE_BYTES) {
        res.status(400).json({
          error: 'Ukuran foto terlalu besar (maksimal 4 MB setelah kompresi).',
        });
        return;
      }

      const promptLines = [
        'Lakukan skrining awal gejala tanaman jagung pada foto ini dan kembalikan JSON sesuai skema.',
      ];
      if (plantPhase) promptLines.push(`Fase pertumbuhan tanaman: ${plantPhase}.`);
      if (note) promptLines.push(`Catatan tambahan petani: ${note}.`);

      try {
        const interaction = await ai.interactions.create({
          model: 'gemini-3.5-flash-lite',
          system_instruction: CORN_SCREENING_SYSTEM_INSTRUCTION,
          input: [
            {
              type: 'image',
              mime_type: mimeType as 'image/jpeg' | 'image/png' | 'image/webp',
              data: cleanBase64,
            },
            {
              type: 'text',
              text: promptLines.join('\n'),
            },
          ],
          generation_config: {
            thinking_level: 'low',
          },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: CORN_SCREENING_JSON_SCHEMA as unknown as Record<string, unknown>,
          },
          store: false,
        });

        const rawOutputText = interaction.output_text?.trim() || '';
        if (!rawOutputText) {
          res.status(502).json({
            error: 'Model AI tidak mengembalikan hasil analisis. Silakan coba foto yang lebih jelas.',
          });
          return;
        }

        const cleanedJsonText = rawOutputText
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/\s*```$/, '')
          .trim();

        let parsed: unknown;
        try {
          parsed = JSON.parse(cleanedJsonText);
        } catch {
          res.status(502).json({
            error: 'Format jawaban AI tidak dapat dibaca. Silakan ulangi analisis foto.',
          });
          return;
        }

        const result = normalizeAiScreeningResponse(parsed);
        if (!result) {
          res.status(502).json({
            error: 'Hasil skrining AI tidak lengkap. Silakan ulangi analisis foto.',
          });
          return;
        }

        res.setHeader('Cache-Control', 'no-store');
        res.json({ ok: true, result });
      } catch (err) {
        const status =
          typeof (err as { status?: unknown })?.status === 'number'
            ? (err as { status: number }).status
            : 502;
        const message =
          err instanceof Error && err.message
            ? err.message
            : 'Terjadi gangguan saat menghubungi layanan AI.';
        console.error('AI photo screening error:', message);
        res.status(status >= 400 && status < 600 ? status : 502).json({
          error:
            status === 429
              ? 'Kuota permintaan AI sedang sibuk. Tunggu sebentar lalu coba lagi.'
              : `Gagal menganalisis foto: ${message}`,
        });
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

  app.get('/api/researcher-auth/status', (req: Request, res: Response) => {
    const mode = getAuthMode();
    const sessionId = extractSessionIdFromHeader(req);
    res.json({
      mode,
      configured: mode !== 'unconfigured',
      authenticated: sessionId !== null,
      persisted: mode === 'claimed',
      minPasswordLength: MIN_PASSWORD_LENGTH,
    });
  });

  app.post('/api/researcher-auth/setup', async (req: Request, res: Response) => {
    // Require verified Firebase ID token belonging to an authorized Owner account BEFORE any state check
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        error: 'Autentikasi Google Owner diperlukan untuk mengatur password peneliti pertama kali.',
      });
      return;
    }

    if (getAuthMode() !== 'unconfigured' || setupClaimInFlight) {
      res.status(409).json({
        error: 'Password peneliti sudah dikonfigurasi atau sedang diproses. Gunakan formulir masuk.',
      });
      return;
    }

    if (!FIREBASE_PROJECT_ID) {
      res.status(503).json({
        error: 'Konfigurasi proyek Firebase di server belum tersedia untuk verifikasi Owner.',
      });
      return;
    }

    const idToken = authHeader.slice(7).trim();
    try {
      const certsByKid = await fetchGooglePublicCerts();
      const verified = verifyFirebaseIdTokenWithCerts(idToken, {
        projectId: FIREBASE_PROJECT_ID,
        certsByKid,
      });
      const allowedOwners = getAuthorizedOwnerEmails();
      if (!isAuthorizedOwnerEmail(verified.email, allowedOwners)) {
        res.status(403).json({
          error: 'Akses ditolak. Hanya akun Owner terdaftar yang berwenang mengatur password peneliti awal.',
        });
        return;
      }
    } catch (err) {
      res.status(401).json({
        error:
          err instanceof Error
            ? err.message
            : 'Token autentikasi Google tidak valid atau telah kedaluwarsa.',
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

    // Re-check atomically after async token verification before acquiring claim lock
    if (getAuthMode() !== 'unconfigured' || setupClaimInFlight) {
      res.status(409).json({
        error: 'Password peneliti sudah diklaim. Gunakan formulir masuk.',
      });
      return;
    }
    setupClaimInFlight = true;

    try {
      const record = hashPassword(password);
      savePersistedPasswordHash(record, true);
      claimedPasswordHash = record;
      const token = issueSessionToken();
      res.status(201).json({
        token,
        expiresInMs: SESSION_TTL_MS,
        mode: 'claimed',
        persisted: true,
      });
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code === 'EEXIST') {
        claimedPasswordHash = loadPersistedPasswordHash();
        res.status(409).json({
          error: 'Password peneliti sudah diklaim oleh permintaan lain. Gunakan formulir masuk.',
        });
        return;
      }
      console.error('Failed to persist researcher auth hash:', err);
      res.status(500).json({ error: 'Gagal menyimpan password peneliti secara permanen.' });
    } finally {
      setupClaimInFlight = false;
    }
  });

  app.post('/api/researcher-auth/change-password', (req: Request, res: Response) => {
    const sessionId = extractSessionIdFromHeader(req);
    if (!sessionId) {
      res.status(401).json({ error: 'Sesi peneliti tidak valid atau kedaluwarsa.' });
      return;
    }
    const mode = getAuthMode();
    if (mode === 'env') {
      res.status(409).json({
        error: 'Password peneliti dikunci oleh variabel server RESEARCHER_PASSWORD.',
      });
      return;
    }
    if (!claimedPasswordHash) {
      res.status(400).json({ error: 'Password peneliti belum diatur.' });
      return;
    }

    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (!verifyPasswordAgainstRecord(currentPassword, claimedPasswordHash)) {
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
    try {
      savePersistedPasswordHash(updatedRecord, false);
    } catch (err) {
      console.error('Failed to update persisted researcher auth hash:', err);
      res.status(500).json({ error: 'Gagal memperbarui password peneliti di server.' });
      return;
    }
    claimedPasswordHash = updatedRecord;
    res.json({ ok: true, mode: 'claimed', persisted: true });
  });

  app.post('/api/researcher-auth/login', (req: Request, res: Response) => {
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

    const mode = getAuthMode();
    if (mode === 'unconfigured') {
      res.status(400).json({
        error: 'Password peneliti belum diatur. Silakan buat password owner terlebih dahulu.',
      });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password) {
      res.status(400).json({ error: 'Masukkan password peneliti terlebih dahulu.' });
      return;
    }

    const valid =
      mode === 'env'
        ? verifyPasswordAgainstEnv(password, getEnvPassword())
        : claimedPasswordHash !== null && verifyPasswordAgainstRecord(password, claimedPasswordHash);

    if (!valid) {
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
    const token = issueSessionToken();
    res.json({
      token,
      expiresInMs: SESSION_TTL_MS,
      mode,
    });
  });

  app.post('/api/researcher-auth/logout', (req: Request, res: Response) => {
    const sessionId = extractSessionIdFromHeader(req);
    if (sessionId) {
      activeSessions.delete(sessionId);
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
