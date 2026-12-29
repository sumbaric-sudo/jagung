import fs from 'node:fs';
import path from 'node:path';
import type { GoogleGenAI } from '@google/genai';
import {
  CORN_SCREENING_JSON_SCHEMA,
  CORN_SCREENING_SYSTEM_INSTRUCTION,
  normalizeAiScreeningResponse,
  type AiPhotoScreeningResult,
} from './aiPhotoScreening.ts';
import { parseMaxAgeSeconds } from './serverAuthUtils.ts';

export const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

export const DEFAULT_OWNER_EMAILS = [
  'febriadrianto7@gmail.com',
  'febri.whae29@gmail.com',
] as const;

export const ALLOWED_AI_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const MAX_AI_IMAGE_BYTES = 4 * 1024 * 1024;
export const AI_RATE_WINDOW_MS = 10 * 60 * 1000;
export const AI_RATE_MAX_PER_KEY = 20;

export type AllowedAiMimeType = 'image/jpeg' | 'image/png' | 'image/webp';

export interface FirebaseServerConfig {
  projectId: string;
  databaseId: string;
}

export function getAuthorizedOwnerEmails(envValue = process.env.RESEARCHER_OWNER_EMAILS): string[] {
  const fromEnv = (envValue || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return Array.from(new Set([...DEFAULT_OWNER_EMAILS, ...fromEnv]));
}

export function loadFirebaseServerConfig(baseDir = process.cwd()): FirebaseServerConfig {
  let fileProjectId = '';
  let fileDatabaseId = '';
  try {
    const configPath = path.resolve(baseDir, 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
        projectId?: unknown;
        firestoreDatabaseId?: unknown;
      };
      if (typeof parsed.projectId === 'string' && parsed.projectId.trim()) {
        fileProjectId = parsed.projectId.trim();
      }
      if (typeof parsed.firestoreDatabaseId === 'string' && parsed.firestoreDatabaseId.trim()) {
        fileDatabaseId = parsed.firestoreDatabaseId.trim();
      }
    }
  } catch {
    // Fallback to env vars / safe defaults handled below
  }

  const projectId =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.VITE_FIREBASE_PROJECT_ID?.trim() ||
    fileProjectId ||
    '';

  const databaseId =
    process.env.FIREBASE_DATABASE_ID?.trim() ||
    process.env.VITE_FIREBASE_DATABASE_ID?.trim() ||
    fileDatabaseId ||
    '(default)';

  return { projectId, databaseId };
}

export function createGooglePublicCertsFetcher(
  fetchImpl: typeof fetch = fetch
): () => Promise<Record<string, string>> {
  let cachedCerts: Record<string, string> | null = null;
  let cachedCertsExpiresAt = 0;

  return async () => {
    const now = Date.now();
    if (cachedCerts && now < cachedCertsExpiresAt) {
      return cachedCerts;
    }
    const resp = await fetchImpl(FIREBASE_CERTS_URL);
    if (!resp.ok) {
      throw new Error(`Gagal memuat sertifikat Firebase Auth (${resp.status}).`);
    }
    const certs = (await resp.json()) as Record<string, string>;
    const maxAgeSec = parseMaxAgeSeconds(resp.headers.get('cache-control'));
    cachedCerts = certs;
    cachedCertsExpiresAt = now + maxAgeSec * 1000;
    return certs;
  };
}

export interface SlidingWindowRateLimiter {
  consume: (key: string, now?: number) => boolean;
}

export function createSlidingWindowRateLimiter(options?: {
  windowMs?: number;
  maxRequests?: number;
  maxKeys?: number;
}): SlidingWindowRateLimiter {
  const windowMs = options?.windowMs ?? AI_RATE_WINDOW_MS;
  const maxRequests = options?.maxRequests ?? AI_RATE_MAX_PER_KEY;
  const maxKeys = options?.maxKeys ?? 500;
  const buckets = new Map<string, number[]>();

  return {
    consume(rawKey: string, now = Date.now()): boolean {
      const key = rawKey.trim() || 'unknown';
      if (buckets.size > maxKeys) {
        for (const [entryKey, timestamps] of buckets.entries()) {
          const active = timestamps.filter((ts) => now - ts < windowMs);
          if (active.length === 0) buckets.delete(entryKey);
          else buckets.set(entryKey, active);
        }
        // Evict oldest keys if still above cap after expiry sweep
        if (buckets.size > maxKeys) {
          const excess = buckets.size - maxKeys;
          let removed = 0;
          for (const entryKey of buckets.keys()) {
            buckets.delete(entryKey);
            removed++;
            if (removed >= excess) break;
          }
        }
      }

      const history = (buckets.get(key) ?? []).filter((ts) => now - ts < windowMs);
      if (history.length >= maxRequests) {
        buckets.set(key, history);
        return false;
      }
      history.push(now);
      buckets.set(key, history);
      return true;
    },
  };
}

export type PhotoPayloadValidationResult =
  | {
      ok: true;
      mimeType: AllowedAiMimeType;
      cleanBase64: string;
      note: string;
      plantPhase: string;
    }
  | {
      ok: false;
      error: string;
    };

export function validatePhotoScreeningPayload(rawBody: unknown): PhotoPayloadValidationResult {
  let bodyObj: Record<string, unknown> = {};
  if (typeof rawBody === 'string') {
    try {
      const parsed = JSON.parse(rawBody) as unknown;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return { ok: false, error: 'Payload JSON permintaan tidak valid.' };
      }
      bodyObj = parsed as Record<string, unknown>;
    } catch {
      return { ok: false, error: 'Payload JSON permintaan tidak valid.' };
    }
  } else if (rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)) {
    bodyObj = rawBody as Record<string, unknown>;
  }

  const mimeType =
    typeof bodyObj.mimeType === 'string' ? bodyObj.mimeType.trim().toLowerCase() : '';
  const rawBase64 = typeof bodyObj.imageBase64 === 'string' ? bodyObj.imageBase64.trim() : '';
  const note = typeof bodyObj.note === 'string' ? bodyObj.note.trim().slice(0, 300) : '';
  const plantPhase =
    typeof bodyObj.plantPhase === 'string' ? bodyObj.plantPhase.trim().slice(0, 80) : '';

  if (!ALLOWED_AI_MIME_TYPES.has(mimeType)) {
    return {
      ok: false,
      error: 'Format foto tidak didukung. Gunakan foto JPG, PNG, atau WebP.',
    };
  }
  if (!rawBase64 || !/^[A-Za-z0-9+/=\s]+$/.test(rawBase64)) {
    return { ok: false, error: 'Data gambar tidak valid atau kosong.' };
  }

  const cleanBase64 = rawBase64.replace(/\s+/g, '');
  if (!cleanBase64) {
    return { ok: false, error: 'Data gambar tidak valid atau kosong.' };
  }
  const paddingBytes = cleanBase64.endsWith('==') ? 2 : cleanBase64.endsWith('=') ? 1 : 0;
  const decodedBytes = Math.floor((cleanBase64.length * 3) / 4) - paddingBytes;
  if (decodedBytes <= 0 || decodedBytes > MAX_AI_IMAGE_BYTES) {
    return {
      ok: false,
      error: 'Ukuran foto terlalu besar (maksimal 4 MB setelah kompresi).',
    };
  }

  return {
    ok: true,
    mimeType: mimeType as AllowedAiMimeType,
    cleanBase64,
    note,
    plantPhase,
  };
}

export function buildPhotoScreeningPrompt(params: { plantPhase?: string; note?: string }): string {
  const promptLines = [
    'Lakukan skrining awal gejala tanaman jagung pada foto ini dan kembalikan JSON sesuai skema.',
  ];
  if (params.plantPhase) promptLines.push(`Fase pertumbuhan tanaman: ${params.plantPhase}.`);
  if (params.note) promptLines.push(`Catatan tambahan petani: ${params.note}.`);
  return promptLines.join('\n');
}

export function stripMarkdownJsonFence(rawText: string): string {
  return rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
}

export function mapAiScreeningError(err: unknown): {
  status: number;
  userError: string;
  logMessage: string;
} {
  const errObj = typeof err === 'object' && err !== null ? (err as { status?: unknown; message?: unknown }) : null;
  const rawStatus = errObj?.status;
  const status = typeof rawStatus === 'number' && rawStatus >= 400 && rawStatus < 600 ? rawStatus : 502;
  const logMessage =
    typeof errObj?.message === 'string' && errObj.message.trim()
      ? errObj.message.trim()
      : 'Unknown AI photo screening failure';

  if (status === 429) {
    return {
      status: 429,
      userError: 'Kuota permintaan AI sedang sibuk. Tunggu sebentar lalu coba lagi.',
      logMessage,
    };
  }
  if (status === 400) {
    return {
      status: 400,
      userError: 'Foto tidak dapat diproses oleh layanan AI. Gunakan foto JPG/PNG/WebP yang jelas.',
      logMessage,
    };
  }
  if (status === 401 || status === 403) {
    return {
      status: 503,
      userError: 'Layanan skrining foto AI sedang tidak tersedia karena konfigurasi server.',
      logMessage,
    };
  }
  return {
    status,
    userError: 'Terjadi gangguan saat menganalisis foto dengan layanan AI. Silakan coba lagi.',
    logMessage,
  };
}

export type RunPhotoScreeningResult =
  | { ok: true; result: AiPhotoScreeningResult }
  | { ok: false; status: number; error: string };

export async function runGeminiPhotoScreening(params: {
  ai: Pick<GoogleGenAI, 'interactions'>;
  mimeType: AllowedAiMimeType;
  cleanBase64: string;
  note?: string;
  plantPhase?: string;
}): Promise<RunPhotoScreeningResult> {
  const interaction = await params.ai.interactions.create({
    model: 'gemini-3.5-flash-lite',
    system_instruction: CORN_SCREENING_SYSTEM_INSTRUCTION,
    input: [
      {
        type: 'image',
        mime_type: params.mimeType,
        data: params.cleanBase64,
      },
      {
        type: 'text',
        text: buildPhotoScreeningPrompt({
          plantPhase: params.plantPhase,
          note: params.note,
        }),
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
    return {
      ok: false,
      status: 502,
      error: 'Model AI tidak mengembalikan hasil analisis. Silakan coba foto yang lebih jelas.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(stripMarkdownJsonFence(rawOutputText));
  } catch {
    return {
      ok: false,
      status: 502,
      error: 'Format jawaban AI tidak dapat dibaca. Silakan ulangi analisis foto.',
    };
  }

  const normalized = normalizeAiScreeningResponse(parsed);
  if (!normalized) {
    return {
      ok: false,
      status: 502,
      error: 'Hasil skrining AI tidak lengkap. Silakan ulangi analisis foto.',
    };
  }

  return { ok: true, result: normalized };
}
