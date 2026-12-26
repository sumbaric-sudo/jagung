import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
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

const IMAGE_EXTENSION_RE = /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i;

function isLikelyImageFile(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) return true;
  if (!file.type && IMAGE_EXTENSION_RE.test(file.name)) return true;
  return false;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () =>
      reject(
        new Error(
          'Format gambar tidak dapat dibaca browser (contoh: HEIC belum didukung semua perangkat). Gunakan foto JPG, PNG, atau WebP.'
        )
      );
    image.src = src;
  });
}

async function compressForAiAndThumb(file: File): Promise<{
  aiDataUrl: string;
  thumbnailDataUrl: string;
  mimeType: 'image/jpeg';
}> {
  if (!isLikelyImageFile(file)) {
    throw new Error('Berkas harus berupa gambar (JPG, PNG, atau WebP).');
  }
  if (file.size <= 0) {
    throw new Error('Berkas gambar kosong atau rusak. Silakan pilih foto lain.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Ukuran gambar terlalu besar (maksimal 15 MB sebelum kompresi).');
  }

  let objectUrl: string | null = null;
  let img: HTMLImageElement;
  try {
    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      objectUrl = URL.createObjectURL(file);
      img = await loadImageElement(objectUrl);
    } else {
      throw new Error('object-url-unavailable');
    }
  } catch {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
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
    img = await loadImageElement(rawDataUrl);
  }

  try {
    const srcW = img.naturalWidth || img.width || 1;
    const srcH = img.naturalHeight || img.height || 1;
    const renderResized = (maxDim: number, quality: number): string => {
      const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
      const w = Math.max(1, Math.round(srcW * scale));
      const h = Math.max(1, Math.round(srcH * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Perangkat tidak mendukung pemrosesan gambar.');
      ctx.drawImage(img, 0, 0, w, h);
      return canvas.toDataURL('image/jpeg', quality);
    };

    let aiDataUrl = renderResized(1024, 0.78);
    if (aiDataUrl.length > 520000) {
      aiDataUrl = renderResized(800, 0.7);
    }
    if (aiDataUrl.length > 520000) {
      aiDataUrl = renderResized(640, 0.6);
    }
    let thumbnailDataUrl = renderResized(480, 0.72);
    if (thumbnailDataUrl.length > 180000) {
      thumbnailDataUrl = renderResized(380, 0.55);
    }
    return { aiDataUrl, thumbnailDataUrl, mimeType: 'image/jpeg' };
  } finally {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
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
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const processFile = async (file: File) => {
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

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (compressing) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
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
          ? 'genz-surface genz-top-card-bg h-full p-5 flex flex-col justify-between gap-4'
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
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          aria-label="Ambil foto menggunakan kamera"
          onChange={(e) => {
            void handleFileChange(e);
          }}
          className="sr-only"
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          aria-label="Unggah foto dari perangkat"
          onChange={(e) => {
            void handleFileChange(e);
          }}
          className="sr-only"
        />

        {!state.previewDataUrl ? (
          genZStyle ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                if (!compressing) setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`w-full min-h-[144px] lg:min-h-[168px] px-4 py-5 rounded-2xl border-[1.5px] border-dashed flex flex-col items-center justify-center gap-3 text-center transition-colors ${
                dragActive
                  ? 'border-tp-primary-text bg-tp-primary-soft'
                  : 'border-tp-primary-border bg-tp-note'
              }`}
            >
              {compressing ? (
                <div className="flex flex-col items-center gap-2">
                  <Loader2 className="w-6 h-6 animate-spin text-tp-primary-text" aria-hidden="true" />
                  <span className="text-xs font-bold text-tp-ink">Memproses foto...</span>
                </div>
              ) : (
                <>
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-tp-ink">
                      Pilih cara input foto jagung
                    </p>
                    <p className="text-[11px] font-medium text-tp-muted">
                      JPG, PNG, atau WebP · Kompres otomatis
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2 w-full max-w-[320px]">
                    <button
                      type="button"
                      onClick={() => cameraInputRef.current?.click()}
                      className="genz-pressable min-h-[44px] px-3 py-2 rounded-xl bg-tp-primary hover:bg-tp-primary-hover text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Kamera</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => galleryInputRef.current?.click()}
                      className="genz-pressable min-h-[44px] px-3 py-2 rounded-xl border border-tp-border-strong bg-tp-surface hover:bg-tp-note-hover text-tp-ink text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Unggah Foto</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                if (!compressing) setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`space-y-2 rounded-xl transition-colors ${
                dragActive ? 'ring-2 ring-tp-primary-border p-1 -m-1' : ''
              }`}
            >
              {compressing ? (
                <div className="w-full min-h-[46px] px-3 py-2.5 rounded-xl border-[1.5px] border-dashed border-tp-accent-border bg-tp-note text-xs font-bold text-tp-ink flex items-center justify-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-tp-accent-icon" aria-hidden="true" />
                  <span>Memproses foto...</span>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="min-h-[46px] px-3 py-2.5 rounded-xl border-[1.5px] border-dashed border-tp-accent-border bg-tp-note hover:bg-tp-accent-soft text-xs font-bold text-tp-ink flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <Camera className="w-4 h-4 shrink-0 text-tp-accent-icon" aria-hidden="true" />
                    <span>Ambil Foto</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    className="min-h-[46px] px-3 py-2.5 rounded-xl border-[1.5px] border-dashed border-tp-primary-border bg-tp-note hover:bg-tp-primary-soft text-xs font-bold text-tp-ink flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <Upload className="w-4 h-4 shrink-0 text-tp-primary-text" aria-hidden="true" />
                    <span>Unggah Foto</span>
                  </button>
                </div>
              )}
              <p className="text-[11px] text-tp-muted text-center">
                Bisa dari kamera, galeri HP, atau seret berkas gambar ke sini (JPG, PNG, WebP).
              </p>
            </div>
          )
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
                onClick={() => cameraInputRef.current?.click()}
                className="min-h-[34px] px-2.5 rounded-lg bg-tp-surface/95 border border-tp-border-strong text-[11px] font-bold text-tp-ink hover:bg-tp-surface inline-flex items-center gap-1"
              >
                <Camera className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Kamera</span>
              </button>
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="min-h-[34px] px-2.5 rounded-lg bg-tp-surface/95 border border-tp-border-strong text-[11px] font-bold text-tp-ink hover:bg-tp-surface inline-flex items-center gap-1"
              >
                <Upload className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Unggah</span>
              </button>
              <button
                type="button"
                onClick={onClear}
                aria-label="Hapus foto skrining AI"
                className="min-h-[34px] min-w-[34px] rounded-lg bg-tp-surface/95 border border-tp-border-strong text-tp-danger-text flex items-center justify-center hover:bg-tp-danger-soft"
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
