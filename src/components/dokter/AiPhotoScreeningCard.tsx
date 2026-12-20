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
  onUpdateState: (patch: Partial<AiScreeningState>) => void;
  onClear: () => void;
  onJumpToHara: (nutrientId: HaraNutrientId) => void;
  onJumpToOpt: (optId: OptConditionId) => void;
  onProceedValidasi: (result: AiPhotoScreeningResult, note: string) => void;
}

const CONFIDENCE_STYLE: Record<AiPhotoScreeningResult['confidence'], string> = {
  tinggi:
    'bg-[#EEF5E9] dark:bg-[#142618] border-[#1C5D24]/35 dark:border-[#2C5B35] text-[#1C5D24] dark:text-[#6EE07E]',
  sedang:
    'bg-[#FEF3C7] dark:bg-[#2B200B] border-[#D97706]/45 dark:border-[#785315] text-[#92400E] dark:text-[#FCD34D]',
  rendah:
    'bg-[#FDECEC] dark:bg-[#2E1517] border-[#9B2226]/35 dark:border-[#7F292E] text-[#9B2226] dark:text-[#FCA5A5]',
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
      className="bg-white dark:bg-[#161D17] rounded-2xl border border-[#E5E2D9] dark:border-[#27332A] p-4 space-y-3"
    >
      <div className="flex items-start gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-[#EEF5E9] dark:bg-[#142618] border border-[#1C5D24]/25 dark:border-[#2C5B35] flex items-center justify-center shrink-0">
          <Sparkles className="w-4 h-4 text-[#1C5D24] dark:text-[#6EE07E]" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-extrabold text-[#141815] dark:text-[#F1F5F1] leading-snug">
            Foto &amp; Skrining Gejala Lapangan
          </h3>
          <p className="text-xs text-[#57534E] dark:text-[#A4B2A6] mt-0.5 leading-relaxed">
            Unggah foto untuk skrining awal berbantuan AI sebelum verifikasi sensus.
          </p>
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
          className="w-full min-h-[46px] px-3 py-2.5 rounded-xl border-[1.5px] border-dashed border-[#B45309]/50 dark:border-[#D97706]/50 bg-[#FAFAF7] dark:bg-[#131914] hover:bg-[#FEF3C7]/40 dark:hover:bg-[#1C251E] text-xs font-bold text-[#141815] dark:text-[#F1F5F1] flex items-center justify-center gap-2 transition-colors"
        >
          {compressing ? (
            <Loader2 className="w-4 h-4 animate-spin text-[#B45309]" aria-hidden="true" />
          ) : (
            <Camera className="w-4 h-4 text-[#B45309] dark:text-[#FBBF24]" aria-hidden="true" />
          )}
          <span>{compressing ? 'Memproses foto...' : 'Pilih / Ambil Foto Gejala Jagung'}</span>
        </button>
      ) : (
        <div className="space-y-2.5">
          <div className="relative rounded-xl overflow-hidden border border-[#D6D2C5] dark:border-[#344438] bg-[#F4F3EE] dark:bg-[#131914]">
            <img
              src={state.previewDataUrl}
              alt="Pratinjau foto gejala tanaman jagung"
              className="w-full h-40 object-cover"
            />
            <div className="absolute top-2 right-2 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[32px] px-2.5 rounded-lg bg-white/95 dark:bg-[#161D17]/95 border border-[#D6D2C5] dark:border-[#344438] text-[11px] font-bold text-[#141815] dark:text-[#F1F5F1] hover:bg-white"
              >
                Ganti
              </button>
              <button
                type="button"
                onClick={onClear}
                aria-label="Hapus foto skrining AI"
                className="min-h-[32px] min-w-[32px] rounded-lg bg-white/95 dark:bg-[#161D17]/95 border border-[#D6D2C5] dark:border-[#344438] text-[#9B2226] dark:text-[#FCA5A5] flex items-center justify-center hover:bg-[#FDECEC]"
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
            className="w-full min-h-[38px] px-3 rounded-xl border border-[#D6D2C5] dark:border-[#344438] bg-[#FAFAF7] dark:bg-[#1C251E] text-xs text-[#141815] dark:text-[#F1F5F1] placeholder:text-[#78716C] dark:placeholder:text-[#7E8F80]"
          />

          <button
            type="button"
            onClick={() => {
              void handleAnalyze();
            }}
            disabled={state.loading}
            className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#1C5D24] hover:bg-[#2E7D32] dark:bg-[#237A30] dark:hover:bg-[#2C933B] disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors"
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
          className="p-2.5 rounded-xl bg-[#FDECEC] dark:bg-[#2E1517] border border-[#9B2226]/35 dark:border-[#7F292E] text-xs text-[#9B2226] dark:text-[#FCA5A5] flex items-start gap-2 leading-relaxed"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{state.error}</span>
        </div>
      )}

      {result && (
        <div className="p-3 rounded-xl bg-[#FAFAF7] dark:bg-[#131914] border border-[#D6D2C5] dark:border-[#344438] space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="font-extrabold text-[#141815] dark:text-[#F1F5F1]">
              {CATEGORY_LABEL[result.primaryCategory]}
            </span>
            <span
              className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${CONFIDENCE_STYLE[result.confidence]}`}
            >
              Keyakinan: {result.confidence}
            </span>
          </div>

          <p className="text-[#141815]/90 dark:text-[#D5DFD6] leading-relaxed">{result.summary}</p>

          {!result.isCornPlant && (
            <p className="text-[#9B2226] dark:text-[#FCA5A5] font-semibold">
              Foto belum terlihat jelas sebagai tanaman jagung. {result.photoQualityNote}
            </p>
          )}

          {result.observedSigns.length > 0 && (
            <div className="space-y-1">
              <div className="font-bold text-[#141815] dark:text-[#F1F5F1]">Tanda terlihat:</div>
              <ul className="list-disc pl-4 space-y-0.5 text-[#57534E] dark:text-[#A4B2A6]">
                {result.observedSigns.map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ul>
            </div>
          )}

          {result.differentialCaution && (
            <p className="text-[#92400E] dark:text-[#FCD34D] bg-[#FEF3C7]/60 dark:bg-[#2B200B] border border-[#D97706]/30 dark:border-[#785315] rounded-lg px-2.5 py-1.5 leading-relaxed">
              <strong>Pembeda:</strong> {result.differentialCaution}
            </p>
          )}

          {result.nextStepChecklist.length > 0 && (
            <div className="space-y-1">
              <div className="font-bold text-[#141815] dark:text-[#F1F5F1] flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#1C5D24] dark:text-[#6EE07E]" aria-hidden="true" />
                <span>Cek langsung di lapangan:</span>
              </div>
              <ul className="list-disc pl-4 space-y-0.5 text-[#57534E] dark:text-[#A4B2A6]">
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
                className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-[#EEF5E9] dark:bg-[#142618] border border-[#1C5D24]/35 dark:border-[#2C5B35] text-[#1C5D24] dark:text-[#6EE07E] font-bold flex items-center justify-between gap-2 hover:bg-[#E1ECE0] dark:hover:bg-[#1B3321] transition-colors"
              >
                <span className="truncate">Buka Kartu: {matchedOpt.name}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
            )}
            {matchedHara && (
              <button
                type="button"
                onClick={() => onJumpToHara(matchedHara.id)}
                className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-[#EEF5E9] dark:bg-[#142618] border border-[#1C5D24]/35 dark:border-[#2C5B35] text-[#1C5D24] dark:text-[#6EE07E] font-bold flex items-center justify-between gap-2 hover:bg-[#E1ECE0] dark:hover:bg-[#1B3321] transition-colors"
              >
                <span className="truncate">Buka Kartu: {matchedHara.name}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onProceedValidasi(result, state.note)}
              className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-[#D6D2C5] dark:border-[#344438] bg-white dark:bg-[#161D17] hover:bg-[#F4F3EE] dark:hover:bg-[#1C251E] text-[#141815] dark:text-[#F1F5F1] font-bold flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>Lanjut Validasi 5 Langkah</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
