import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  Loader2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  HARA_DIAGNOSIS_DATA,
  OPT_DIAGNOSIS_DATA,
  type HaraNutrientId,
  type OptConditionId,
} from '../../data/dokterJagungKnowledge';
import { useFirebase } from '../../firebase/FirebaseContext';
import type { AiPhotoScreeningResult } from '../../utils/aiPhotoScreening';

export interface AiScreeningState {
  previewDataUrl: string | null;
  thumbnailDataUrl: string | null;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  note: string;
  loading: boolean;
  error: string;
  result: AiPhotoScreeningResult | null;
}

interface AiPhotoScreeningCardProps {
  state: AiScreeningState;
  plantPhaseLabel?: string;
  genZStyle?: boolean;
  onUpdateState: (patch: Partial<AiScreeningState>) => void;
  onClear: () => void;
  onJumpToHara: (nutrientId: HaraNutrientId) => void;
  onJumpToOpt: (optId: OptConditionId) => void;
  onProceedValidasi: (result: AiPhotoScreeningResult, note: string) => void;
}

const CONFIDENCE_STYLE: Record<AiPhotoScreeningResult['confidence'], string> = {
  tinggi:
    'bg-tp-primary-soft border-tp-primary-border text-tp-primary-text',
  sedang:
    'bg-tp-accent-soft border-tp-accent-border text-tp-accent-text',
  rendah:
    'bg-tp-danger-soft border-tp-danger-border text-tp-danger-text',
};

const CATEGORY_LABEL: Record<AiPhotoScreeningResult['primaryCategory'], string> = {
  hara: 'Indikasi Hara',
  hama: 'Indikasi Hama',
  penyakit: 'Indikasi Penyakit',
  vertebrata: 'Indikasi Tikus/Vertebrata',
  tidak_yakin: 'Perlu Verifikasi',
};

async function compressForAiAndThumb(file: File): Promise<{
  aiDataUrl: string;
  thumbnailDataUrl: string;
  mimeType: 'image/jpeg';
}> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Berkas harus berupa gambar (JPG, PNG, atau WebP).');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Ukuran gambar terlalu besar (maksimal 15 MB sebelum kompresi).');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Gagal membaca berkas gambar.'));
    };
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Format gambar tidak didukung browser.'));
    image.src = rawDataUrl;
  });

  const renderResized = (maxDim: number, quality: number): string => {
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const w = Math.max(1, Math.round((img.width || maxDim) * scale));
    const h = Math.max(1, Math.round((img.height || maxDim) * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Perangkat tidak mendukung pemrosesan gambar.');
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/jpeg', quality);
  };

  let aiDataUrl = renderResized(800, 0.74);
  if (aiDataUrl.length > 480000) {
    aiDataUrl = renderResized(680, 0.64);
  }
  if (aiDataUrl.length > 480000) {
    aiDataUrl = renderResized(560, 0.56);
  }
  let thumbnailDataUrl = renderResized(480, 0.72);
  if (thumbnailDataUrl.length > 180000) {
    thumbnailDataUrl = renderResized(380, 0.55);
  }
  return { aiDataUrl, thumbnailDataUrl, mimeType: 'image/jpeg' };
}

export const AiPhotoScreeningCard: React.FC<AiPhotoScreeningCardProps> = ({
  state,
  plantPhaseLabel,
  genZStyle = false,
  onUpdateState,
  onClear,
  onJumpToHara,
  onJumpToOpt,
  onProceedValidasi,
}) => {
  const { user } = useFirebase();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [compressing, setCompressing] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCompressing(true);
    onUpdateState({ error: '', result: null });
    try {
      const processed = await compressForAiAndThumb(file);
      onUpdateState({
        previewDataUrl: processed.aiDataUrl,
        thumbnailDataUrl: processed.thumbnailDataUrl,
        mimeType: processed.mimeType,
        error: '',
        result: null,
      });
    } catch (err) {
      onUpdateState({
        error: err instanceof Error ? err.message : 'Gagal memuat foto gejala.',
      });
    } finally {
      setCompressing(false);
    }
  };

  const handleAnalyze = async () => {
    if (!state.previewDataUrl) {
      onUpdateState({ error: 'Pilih atau ambil foto gejala jagung terlebih dahulu.' });
      return;
    }
    if (!user) {
      onUpdateState({
        error: 'Masuk dengan akun Google terlebih dahulu untuk memakai skrining AI.',
      });
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      onUpdateState({
        error:
          'Mode offline aktif. Skrining foto AI membutuhkan koneksi internet — silakan gunakan skrining manual Dokter Jagung yang bekerja penuh secara offline.',
      });
      return;
    }

    const base64Part = state.previewDataUrl.split(',')[1] || '';
    if (!base64Part) {
      onUpdateState({ error: 'Data foto tidak valid. Silakan pilih ulang foto.' });
      return;
    }

    onUpdateState({ loading: true, error: '', result: null });
    const controller = new AbortController();
    const timer = globalThis.setTimeout(() => controller.abort(), 45000);
    try {
      const idToken = await user.getIdToken();
      const resp = await fetch('/api/dokter/screen-photo', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          mimeType: state.mimeType,
          imageBase64: base64Part,
          note: state.note.trim().slice(0, 300),
          plantPhase: plantPhaseLabel ?? '',
        }),
      });

      const contentType = resp.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        let errorMsg: string;
        if (resp.status === 413) {
          errorMsg =
            'Ukuran foto terlalu besar untuk server. Silakan pilih foto lain atau potret ulang lebih dekat.';
        } else if (
          resp.status === 404 ||
          resp.status === 405 ||
          (resp.ok && contentType.includes('text/html'))
        ) {
          errorMsg =
            'Endpoint AI belum aktif di deployment ini. Pastikan kode terbaru (api/dokter/screen-photo) dan GEMINI_API_KEY sudah aktif di server/Vercel.';
        } else if (resp.status === 502 || resp.status === 503 || resp.status === 504) {
          errorMsg = `Server AI sedang sibuk atau waktu tunggu habis (HTTP ${resp.status}). Silakan coba lagi sebentar.`;
        } else {
          errorMsg = `Layanan AI belum merespons dalam format JSON (HTTP ${resp.status}). Silakan coba lagi.`;
        }
        onUpdateState({
          loading: false,
          error: errorMsg,
        });
        return;
      }

      const data = (await resp.json()) as {
        ok?: boolean;
        result?: AiPhotoScreeningResult;
        error?: string;
      };

      if (!resp.ok || !data.ok || !data.result) {
        onUpdateState({
          loading: false,
          error: data.error || `Gagal menganalisis foto gejala jagung (HTTP ${resp.status}).`,
        });
        return;
      }

      onUpdateState({ loading: false, result: data.result, error: '' });
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === 'AbortError';
      onUpdateState({
        loading: false,
        error: isTimeout
          ? 'Waktu analisis AI habis (melebihi 45 detik). Coba gunakan foto yang lebih kecil atau ulangi beberapa saat lagi.'
          : 'Tidak dapat terhubung ke layanan skrining AI. Periksa koneksi internet Anda.',
      });
    } finally {
      globalThis.clearTimeout(timer);
    }
  };

  const result = state.result;
  const matchedHara = result?.suggestedHaraId
    ? HARA_DIAGNOSIS_DATA[result.suggestedHaraId]
    : null;
  const matchedOpt = result?.suggestedOptId ? OPT_DIAGNOSIS_DATA[result.suggestedOptId] : null;

  return (
    <section
      aria-label="Foto dan Skrining Gejala Lapangan"
      className={
        genZStyle
          ? 'genz-surface h-full p-5 flex flex-col justify-between gap-4'
          : 'bg-tp-surface rounded-2xl border border-tp-border p-4 space-y-3'
      }
    >
      <div className="space-y-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`shrink-0 flex items-center justify-center border ${
                genZStyle
                  ? 'w-11 h-11 rounded-2xl bg-tp-primary text-white border-tp-primary'
                  : 'w-9 h-9 rounded-xl bg-tp-primary-soft border-tp-primary-border'
              }`}
            >
              <Sparkles
                className={`w-4 h-4 ${genZStyle ? 'text-white' : 'text-tp-primary-text'}`}
                aria-hidden="true"
              />
            </div>
            <div className="min-w-0">
              <h3
                className={`font-extrabold text-tp-ink leading-snug ${
                  genZStyle ? 'text-base sm:text-lg font-display tracking-tight' : 'text-sm'
                }`}
              >
                {genZStyle ? 'Snap & Cek Foto' : 'Foto & Skrining Gejala Lapangan'}
              </h3>
              <p className="text-xs text-tp-muted mt-0.5 leading-relaxed">
                {genZStyle
                  ? 'Foto daun, batang, atau hama untuk skrining awal cepat sebelum cek lapangan.'
                  : 'Unggah foto untuk skrining awal berbantuan AI sebelum verifikasi sensus.'}
              </p>
            </div>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(e) => {
            void handleFileChange(e);
          }}
          className="sr-only"
        />

        {!state.previewDataUrl ? (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={compressing}
            className={
              genZStyle
                ? 'genz-pressable w-full min-h-[132px] lg:min-h-[164px] px-4 py-5 rounded-2xl border-[1.5px] border-dashed border-tp-primary-border bg-tp-note hover:bg-tp-primary-soft hover:border-tp-primary-text text-tp-ink flex flex-col items-center justify-center gap-2.5 text-center transition-colors'
                : 'w-full min-h-[46px] px-3 py-2.5 rounded-xl border-[1.5px] border-dashed border-tp-accent-border bg-tp-note hover:bg-tp-accent-soft text-xs font-bold text-tp-ink flex items-center justify-center gap-2 transition-colors'
            }
          >
            {compressing ? (
              <Loader2 className={genZStyle ? 'w-6 h-6 animate-spin text-tp-primary-text' : 'w-4 h-4 animate-spin text-tp-accent-icon'} aria-hidden="true" />
            ) : (
              <span
                className={
                  genZStyle
                    ? 'w-11 h-11 rounded-2xl bg-tp-primary-soft border border-tp-primary-border flex items-center justify-center'
                    : 'inline-flex'
                }
              >
                <Camera className={genZStyle ? 'w-5 h-5 text-tp-primary-text' : 'w-4 h-4 text-tp-accent-icon'} aria-hidden="true" />
              </span>
            )}
            <span className={genZStyle ? 'text-sm font-bold text-tp-ink' : ''}>
              {compressing
                ? 'Memproses foto...'
                : genZStyle
                  ? 'Ambil atau Unggah Foto Jagung'
                  : 'Pilih / Ambil Foto Gejala Jagung'}
            </span>
            {genZStyle && (
              <span className="text-[11px] font-medium text-tp-muted">
                JPG, PNG, atau WebP · Kompres otomatis
              </span>
            )}
          </button>
        ) : (
        <div className="space-y-2.5">
          <div className="relative rounded-xl overflow-hidden border border-tp-border-strong bg-tp-note">
            <img
              src={state.previewDataUrl}
              alt="Pratinjau foto gejala tanaman jagung"
              className="w-full h-40 object-cover"
            />
            <div className="absolute top-2 right-2 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[32px] px-2.5 rounded-lg bg-tp-surface/95 border border-tp-border-strong text-[11px] font-bold text-tp-ink hover:bg-tp-surface"
              >
                Ganti
              </button>
              <button
                type="button"
                onClick={onClear}
                aria-label="Hapus foto skrining AI"
                className="min-h-[32px] min-w-[32px] rounded-lg bg-tp-surface/95 border border-tp-border-strong text-tp-danger-text flex items-center justify-center hover:bg-tp-danger-soft"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <input
            type="text"
            value={state.note}
            onChange={(e) => onUpdateState({ note: e.target.value })}
            placeholder="Catatan singkat (opsional, cth: daun bawah mulai kuning)"
            maxLength={300}
            className="w-full min-h-[38px] px-3 rounded-xl border border-tp-border-strong bg-tp-note text-xs text-tp-ink placeholder:text-tp-muted/80"
          />

          <button
            type="button"
            onClick={() => {
              void handleAnalyze();
            }}
            disabled={state.loading}
            className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-tp-primary hover:bg-tp-primary-hover disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors"
          >
            {state.loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Menganalisis foto...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>{result ? 'Analisis Ulang dengan AI' : 'Analisis Foto dengan AI'}</span>
              </>
            )}
          </button>
        </div>
      )}

      {state.error && (
        <div
          role="alert"
          className="p-2.5 rounded-xl bg-tp-danger-soft border border-tp-danger-border text-xs text-tp-danger-text flex items-start gap-2 leading-relaxed"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{state.error}</span>
        </div>
      )}

      {result && (
        <div className="p-3 rounded-xl bg-tp-note border border-tp-border-strong space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="font-extrabold text-tp-ink">
              {CATEGORY_LABEL[result.primaryCategory]}
            </span>
            <span
              className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${CONFIDENCE_STYLE[result.confidence]}`}
            >
              Keyakinan: {result.confidence}
            </span>
          </div>

          <p className="text-tp-ink/90 leading-relaxed">{result.summary}</p>

          {!result.isCornPlant && (
            <p className="text-tp-danger-text font-semibold">
              Foto belum terlihat jelas sebagai tanaman jagung. {result.photoQualityNote}
            </p>
          )}

          {result.observedSigns.length > 0 && (
            <div className="space-y-1">
              <div className="font-bold text-tp-ink">Tanda terlihat:</div>
              <ul className="list-disc pl-4 space-y-0.5 text-tp-muted">
                {result.observedSigns.map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ul>
            </div>
          )}

          {result.differentialCaution && (
            <p className="text-tp-accent-text bg-tp-accent-soft/60 border border-tp-accent-border rounded-lg px-2.5 py-1.5 leading-relaxed">
              <strong>Pembeda:</strong> {result.differentialCaution}
            </p>
          )}

          {result.nextStepChecklist.length > 0 && (
            <div className="space-y-1">
              <div className="font-bold text-tp-ink flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-tp-primary-text" aria-hidden="true" />
                <span>Cek langsung di lapangan:</span>
              </div>
              <ul className="list-disc pl-4 space-y-0.5 text-tp-muted">
                {result.nextStepChecklist.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="pt-1 flex flex-col gap-1.5">
            {matchedOpt && (
              <button
                type="button"
                onClick={() => onJumpToOpt(matchedOpt.id)}
                className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-tp-primary-soft border border-tp-primary-border text-tp-primary-text font-bold flex items-center justify-between gap-2 hover:bg-tp-primary-soft-hover transition-colors"
              >
                <span className="truncate">Buka Kartu: {matchedOpt.name}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
            )}
            {matchedHara && (
              <button
                type="button"
                onClick={() => onJumpToHara(matchedHara.id)}
                className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-tp-primary-soft border border-tp-primary-border text-tp-primary-text font-bold flex items-center justify-between gap-2 hover:bg-tp-primary-soft-hover transition-colors"
              >
                <span className="truncate">Buka Kartu: {matchedHara.name}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onProceedValidasi(result, state.note)}
              className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-tp-border-strong bg-tp-surface hover:bg-tp-note text-tp-ink font-bold flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>Lanjut Validasi 5 Langkah</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
      </div>
    </section>
  );
};
