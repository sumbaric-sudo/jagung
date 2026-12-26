import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import {
  CORN_SCREENING_JSON_SCHEMA,
  CORN_SCREENING_SYSTEM_INSTRUCTION,
  normalizeAiScreeningResponse,
} from '../../src/utils/aiPhotoScreening.ts';
import {
  checkFirestoreAccessApproved,
  parseMaxAgeSeconds,
  verifyFirebaseIdTokenWithCerts,
} from '../../src/utils/serverAuthUtils.ts';

interface ServerlessReq {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ServerlessRes {
  status: (code: number) => ServerlessRes;
  setHeader: (name: string, value: string) => void;
  json: (payload: Record<string, unknown>) => void;
}

const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

let cachedCerts: Record<string, string> | null = null;
let cachedCertsExpiresAt = 0;

function readFirebaseProjectId(): string {
  const fromEnv =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.VITE_FIREBASE_PROJECT_ID?.trim() ||
    '';
  if (fromEnv) return fromEnv;
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { projectId?: string };
      if (typeof parsed.projectId === 'string' && parsed.projectId.trim()) {
        return parsed.projectId.trim();
      }
    }
  } catch {
    // Fallback empty handled below
  }
  return '';
}

function readFirebaseDatabaseId(): string {
  const fromEnv =
    process.env.FIREBASE_DATABASE_ID?.trim() ||
    process.env.VITE_FIREBASE_DATABASE_ID?.trim() ||
    '';
  if (fromEnv) return fromEnv;
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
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
  } catch {
    // Fallback handled below
  }
  return '(default)';
}

function getAuthorizedOwnerEmails(): string[] {
  const defaults = ['febriadrianto7@gmail.com', 'febri.whae29@gmail.com'];
  const fromEnv = (process.env.RESEARCHER_OWNER_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return Array.from(new Set([...defaults, ...fromEnv]));
}

async function fetchGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && now < cachedCertsExpiresAt) return cachedCerts;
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

function getHeader(req: ServerlessReq, key: string): string {
  const val = req.headers[key] ?? req.headers[key.toLowerCase()];
  if (Array.isArray(val)) return val[0] ?? '';
  return typeof val === 'string' ? val : '';
}

export default async function handler(req: ServerlessReq, res: ServerlessRes): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Metode tidak diizinkan. Gunakan POST.' });
    return;
  }

  const authHeader = getHeader(req, 'authorization');
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Silakan masuk dengan akun Google terlebih dahulu untuk memakai skrining AI.',
    });
    return;
  }

  const projectId = readFirebaseProjectId();
  if (!projectId) {
    res.status(503).json({
      error: 'Konfigurasi proyek Firebase server belum tersedia untuk verifikasi pengguna.',
    });
    return;
  }

  const idToken = authHeader.slice(7).trim();
  try {
    const certsByKid = await fetchGooglePublicCerts();
    const verified = verifyFirebaseIdTokenWithCerts(idToken, { projectId, certsByKid });
    const approval = await checkFirestoreAccessApproved({
      projectId,
      databaseId: readFirebaseDatabaseId(),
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

  const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
  if (!apiKey) {
    res.status(503).json({
      error:
        'Layanan skrining foto AI belum aktif karena kunci server GEMINI_API_KEY belum dikonfigurasi.',
    });
    return;
  }

  let bodyObj: Record<string, unknown> = {};
  if (typeof req.body === 'string') {
    try {
      bodyObj = JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      res.status(400).json({ error: 'Payload JSON permintaan tidak valid.' });
      return;
    }
  } else if (req.body && typeof req.body === 'object') {
    bodyObj = req.body as Record<string, unknown>;
  }

  const mimeType = typeof bodyObj.mimeType === 'string' ? bodyObj.mimeType.trim().toLowerCase() : '';
  const rawBase64 = typeof bodyObj.imageBase64 === 'string' ? bodyObj.imageBase64.trim() : '';
  const note = typeof bodyObj.note === 'string' ? bodyObj.note.trim().slice(0, 300) : '';
  const plantPhase =
    typeof bodyObj.plantPhase === 'string' ? bodyObj.plantPhase.trim().slice(0, 80) : '';

  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    res.status(400).json({
      error: 'Format foto tidak didukung. Gunakan foto JPG, PNG, atau WebP.',
    });
    return;
  }
  if (!rawBase64 || !/^[A-Za-z0-9+/=\s]+$/.test(rawBase64)) {
    res.status(400).json({ error: 'Data gambar tidak valid atau kosong.' });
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
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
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

    res.status(200).json({ ok: true, result });
  } catch (err) {
    const status =
      typeof (err as { status?: unknown })?.status === 'number'
        ? (err as { status: number }).status
        : 502;
    const message =
      err instanceof Error && err.message
        ? err.message
        : 'Terjadi gangguan saat menghubungi layanan AI.';
    res.status(status >= 400 && status < 600 ? status : 502).json({
      error:
        status === 429
          ? 'Kuota permintaan AI sedang sibuk. Tunggu sebentar lalu coba lagi.'
          : `Gagal menganalisis foto: ${message}`,
    });
  }
}
