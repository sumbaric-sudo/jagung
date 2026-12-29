import { GoogleGenAI } from '@google/genai';
import {
  checkFirestoreAccessApproved,
  verifyFirebaseIdTokenWithCerts,
} from '../../src/utils/serverAuthUtils.ts';
import {
  createGooglePublicCertsFetcher,
  createSlidingWindowRateLimiter,
  getAuthorizedOwnerEmails,
  loadFirebaseServerConfig,
  mapAiScreeningError,
  runGeminiPhotoScreening,
  validatePhotoScreeningPayload,
} from '../../src/utils/serverPhotoScreening.ts';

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

const fetchGooglePublicCerts = createGooglePublicCertsFetcher();
const aiScreenRateLimiter = createSlidingWindowRateLimiter();

function getHeader(req: ServerlessReq, key: string): string {
  const val = req.headers[key] ?? req.headers[key.toLowerCase()];
  if (Array.isArray(val)) return val[0] ?? '';
  return typeof val === 'string' ? val : '';
}

export default async function handler(req: ServerlessReq, res: ServerlessRes): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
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

  const { projectId, databaseId } = loadFirebaseServerConfig(process.cwd());
  if (!projectId) {
    res.status(503).json({
      error: 'Konfigurasi proyek Firebase server belum tersedia untuk verifikasi pengguna.',
    });
    return;
  }

  const idToken = authHeader.slice(7).trim();
  let verifiedUid = '';
  try {
    const certsByKid = await fetchGooglePublicCerts();
    const verified = verifyFirebaseIdTokenWithCerts(idToken, { projectId, certsByKid });
    verifiedUid = verified.uid;
    const approval = await checkFirestoreAccessApproved({
      projectId,
      databaseId,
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

  const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
  if (!apiKey) {
    res.status(503).json({
      error:
        'Layanan skrining foto AI belum aktif karena kunci server GEMINI_API_KEY belum dikonfigurasi.',
    });
    return;
  }

  const validated = validatePhotoScreeningPayload(req.body);
  if (!validated.ok) {
    res.status(400).json({ error: validated.error });
    return;
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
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
    res.status(200).json({ ok: true, result: outcome.result });
  } catch (err) {
    const mapped = mapAiScreeningError(err);
    console.error('AI photo screening error:', mapped.logMessage);
    res.status(mapped.status).json({ error: mapped.userError });
  }
}
