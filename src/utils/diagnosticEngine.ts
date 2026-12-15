import {
  HAMA_TREATMENT_DATA,
  HARA_DIAGNOSIS_DATA,
  OPT_DIAGNOSIS_DATA,
  type HamaTreatmentCard,
  type HaraDiagnosisProtocol,
  type HaraNutrientId,
  type OptConditionId,
  type OptDiagnosisProtocol,
} from '../data/dokterJagungKnowledge';
import type {
  CornZone,
  DiagnosticGateTier,
  DiagnosticInput,
  DiagnosticReport,
  SpreadPattern,
  VisualSymptomId,
} from '../types/agronomy';

export interface SymptomProtocol {
  id: VisualSymptomId;
  title: string;
  category: 'Hara' | 'Hama' | 'Penyakit';
  recommendedZone: CornZone;
  visualDescription: string;
  differentialChecks: Array<{ id: string; label: string }>;
  differentialComparison: string;
  safeObservationSteps: string[];
  provisionalSanitationSteps: string[];
  verifiedProtocolSteps: string[];
  severityLevel: 'critical' | 'moderate';
}

export const ZONE_OPTIONS: Array<{ id: CornZone; label: string; hint: string }> = [
  {
    id: 'lower_old_leaves',
    label: 'Daun Bawah / Tua',
    hint: 'Daun paling bawah (indikasi hara mobil N, P, K, Mg atau awal hawar daun)',
  },
  {
    id: 'middle_ear_leaves',
    label: 'Daun Tengah / Daun Tongkol',
    hint: 'Daun sekitar posisi tongkol utama (krusial untuk pengisian biji & penyakit daun)',
  },
  {
    id: 'whorl_young_leaves',
    label: 'Pucuk / Corong Whorl & Daun Muda',
    hint: 'Titik tumbuh muda (indikasi Ulat Grayak FAW, Bulai, Lalat Bibit, Sulfur, atau Zn)',
  },
  {
    id: 'stalk_base_roots',
    label: 'Batang & Pangkal Akar',
    hint: 'Ruas batang & leher akar (indikasi Penggerek Batang atau Busuk Batang Fusarium)',
  },
  {
    id: 'ear_cob_tassel',
    label: 'Tongkol, Rambut & Malai',
    hint: 'Bunga jantan & tongkol (indikasi Penggerek Tongkol, Tikus, Busuk Tongkol, atau Boron)',
  },
];

export const SPREAD_OPTIONS: Array<{ id: SpreadPattern; label: string; hint: string }> = [
  { id: 'single_random', label: 'Tanaman Acak (<5%)', hint: 'Hanya terlihat pada individu terpisah' },
  { id: 'clustered', label: 'Berkelompok / Spot', hint: 'Beberapa tanaman berdekatan di area tertentu (mis. cekungan basah / pinggir lahan)' },
  { id: 'uniform', label: 'Merata di Satu Blok', hint: 'Menyerang luas hampir seluruh hamparan tanaman jagung' },
];

export const SYMPTOM_PROTOCOLS: Record<VisualSymptomId, SymptomProtocol> = {
  n_deficiency_v_yellow: {
    id: 'n_deficiency_v_yellow',
    title: 'Defisiensi Nitrogen (N) — Pola Kuning "V"',
    category: 'Hara',
    recommendedZone: 'lower_old_leaves',
    visualDescription: 'Kuning berbentuk huruf V terbalik dari ujung daun tua sepanjang tulang daun tengah.',
    differentialChecks: [
      { id: 'n_v_shape', label: 'Kuning mengarah membentuk huruf V di tulang tengah daun tua' },
      { id: 'n_bwd_low', label: 'Skor Bagan Warna Daun (BWD) < 3,5 atau belum susulan Urea' },
    ],
    differentialComparison: 'Bedakan dengan Kalium (gosong di tepi daun) dan Sulfur (kuning merata di daun muda pucuk).',
    safeObservationSteps: [
      'Amati 10 tanaman berurutan dan ukur warna daun memakai kartu BWD.',
      'Pastikan lahan tidak tergenang air hujan > 4 hari yang membuat akar gagal menyerap N.',
    ],
    provisionalSanitationSteps: [
      'Perbaiki alur drainase bila ada air menggenang di sela bedengan.',
      'Siapkan jadwal pemupukan tugal Urea atau ZA jika skor bukti sudah terkonfirmasi.',
    ],
    verifiedProtocolSteps: [
      'Jika masih di fase V4–V10 (15–42 HST), aplikasikan Urea tugal 5–7 cm dari batang lalu timbun tanah.',
      'Jika BWD sangat rendah (<3,0), tambah +15% dosis Urea susulan agar tongkol terisi maksimal.',
    ],
    severityLevel: 'moderate',
  },
  p_deficiency_purple_leaf: {
    id: 'p_deficiency_purple_leaf',
    title: 'Defisiensi Fosfor (P) — Daun Ungu Bibit',
    category: 'Hara',
    recommendedZone: 'lower_old_leaves',
    visualDescription: 'Tepi dan helaian daun tua fase bibit (V2–V6) berwarna ungu kemerahan disertai kerdil.',
    differentialChecks: [
      { id: 'p_purple', label: 'Warna ungu kemerahan merata di helaian daun tua fase bibit' },
      { id: 'p_missing_basal', label: 'Belum aplikasi SP-36/NPK Dasar atau tanah masam pH < 5,2' },
    ],
    differentialComparison: 'Bedakan dari sifat genetik batang agak ungu pada varietas tertentu yang pertumbuhannya tetap subur.',
    safeObservationSteps: [
      'Cek apakah tanaman benar-benar kerdil dibanding tanaman lain di blok yang sama.',
      'Catat apakah pupuk SP-36 atau NPK sudah diberikan saat tanam (0–7 HST).',
    ],
    provisionalSanitationSteps: [
      'Gemburkan tanah sekitar perakaran saat pendangiran agar akar lebih cepat berkembang.',
    ],
    verifiedProtocolSteps: [
      'Berikan susulan pupuk sumber P cepat larut (SP-36/TSP atau NPK) tugal di samping bibit lalu siram/tutup tanah.',
      'Catat hasil PUTK/pH tanah untuk persiapan Dolomit sebelum tanam musim berikutnya.',
    ],
    severityLevel: 'moderate',
  },
  k_deficiency_edge_scorch: {
    id: 'k_deficiency_edge_scorch',
    title: 'Defisiensi Kalium (K) — Gosong Tepi Daun',
    category: 'Hara',
    recommendedZone: 'lower_old_leaves',
    visualDescription: 'Kuning lalu mengering kecokelatan di tepi luar daun tua sementara tengah tetap hijau.',
    differentialChecks: [
      { id: 'k_margin_scorch', label: 'Nekrosis kering hanya di pinggir daun tua luar' },
      { id: 'k_low_kcl', label: 'Dosis KCl rendah atau jerami musim sebelumnya diangkut/dibakar habis' },
    ],
    differentialComparison: 'Bedakan dengan Hawar Daun (bercak memanjang abu-abu di tengah daun, bukan tepi).',
    safeObservationSteps: [
      'Periksa apakah gejala muncul mulai dari daun paling bawah dekat tanah.',
    ],
    provisionalSanitationSteps: [
      'Gunakan sisa jerami/gulma bersih sebagai mulsa penahan kalium & kelembapan.',
    ],
    verifiedProtocolSteps: [
      'Lengkapi dosis KCl (MOP) pada Susulan I (21–25 HST) dan evaluasi kadar K dengan PUTK.',
    ],
    severityLevel: 'moderate',
  },
  mg_deficiency_striped_leaf: {
    id: 'mg_deficiency_striped_leaf',
    title: 'Defisiensi Magnesium / Sulfur (Garis / Kuning Pucat)',
    category: 'Hara',
    recommendedZone: 'lower_old_leaves',
    visualDescription: 'Garis kuning interveinal di daun tua (Mg) atau kuning merata di daun muda (S).',
    differentialChecks: [
      { id: 'mg_stripe', label: 'Garis kuning sejajar antar tulang daun pada daun tua (Mg) / pucuk pucat merata (S)' },
      { id: 'mg_acid_soil', label: 'Lahan kering masam / pasang surut belum diberi Dolomit atau belum memakai ZA/Phonska' },
    ],
    differentialComparison: 'Bedakan dari Bulai (ada tepung spora putih jamur di bawah daun pagi hari).',
    safeObservationSteps: ['Periksa balik daun pagi hari untuk memastikan bukan penyakit Bulai.'],
    provisionalSanitationSteps: ['Catat riwayat pemberian kapur Dolomit & sumber Sulfur (ZA/Phonska).'],
    verifiedProtocolSteps: [
      'Aplikasikan Dolomit untuk Mg (jaga jeda ≥21 hari dari Urea) atau gunakan ZA/NPK Phonska untuk koreksi Sulfur.',
    ],
    severityLevel: 'moderate',
  },
  zn_deficiency_white_bud: {
    id: 'zn_deficiency_white_bud',
    title: 'Defisiensi Seng (Zn) / Boron (B) — Pita Putih Pangkal Daun',
    category: 'Hara',
    recommendedZone: 'whorl_young_leaves',
    visualDescription: 'Pita klorotik lebar berwarna kuning-keputihan di pangkal daun muda (white bud) atau daun pucuk kaku.',
    differentialChecks: [
      { id: 'zn_basal_band', label: 'Pita putih lebar hanya di pangkal daun muda, tanpa serbuk spora di bawah daun' },
      { id: 'zn_high_ph_swamp', label: 'Terjadi di lahan pasang surut, bekas sawah, atau habis pengapuran berat' },
    ],
    differentialComparison: 'Paling penting dibedakan dari Bulai (tepung putih di balik daun & garis penuh sampai ujung).',
    safeObservationSteps: ['Periksa permukaan bawah daun pada pukul 05.30–07.00 pagi sebelum menyimpulkan defisiensi Zn.'],
    provisionalSanitationSteps: ['Hindari penambahan kapur/Dolomit berlebih di fase vegetatif.'],
    verifiedProtocolSteps: [
      'Semprot foliar ZnSO₄ 0,3–0,5% pada umur 15–25 HST dan jadwalkan ZnSO₄ pada pemupukan Dasar musim depan.',
    ],
    severityLevel: 'moderate',
  },
  faw_whorl_damage: {
    id: 'faw_whorl_damage',
    title: 'Serangan Ulat Grayak Jagung (Spodoptera frugiperda / FAW)',
    category: 'Hama',
    recommendedZone: 'whorl_young_leaves',
    visualDescription: 'Lubang daun simetris dan kotoran basah mirip serbuk gergaji di corong pucuk.',
    differentialChecks: [
      { id: 'faw_frass', label: 'Kotoran basah di corong pucuk & tanda Y terbalik / 4 titik ekor pada larva' },
      { id: 'faw_threshold', label: 'Sensus ≥ 20% tanaman menunjukkan kerusakan pucuk aktif pada V2–V8' },
    ],
    differentialComparison: 'Bedakan dengan Penggerek Batang (lubang di ruas batang dengan serbuk kering).',
    safeObservationSteps: [
      'Hitung persentase tanaman terserang pada 20 sampel acak pola huruf W sebelum menyemprot.',
    ],
    provisionalSanitationSteps: [
      'Siapkan aplikasi agens hayati Bt atau Metarhizium rileyi ke corong pucuk pada sore hari.',
    ],
    verifiedProtocolSteps: [
      'Bila melewati ambang ≥ 20%, aplikasikan insektisida selektif (Spinetoram / Emamectin / Klorantraniliprol) tepat ke corong pucuk dan rotasi kode IRAC.',
    ],
    severityLevel: 'critical',
  },
  bulai_downy_mildew: {
    id: 'bulai_downy_mildew',
    title: 'Penyakit Bulai Jagung (Peronosclerospora spp.)',
    category: 'Penyakit',
    recommendedZone: 'whorl_young_leaves',
    visualDescription: 'Garis klorosis kuning-putih penuh memanjang & spora tepung putih di bawah daun pagi hari.',
    differentialChecks: [
      { id: 'bulai_spores', label: 'Lapisan tepung spora putih di permukaan bawah daun pada pagi hari' },
      { id: 'bulai_streak', label: 'Garis putih-kuning penuh dari pangkal sampai ujung daun muda + kerdil' },
    ],
    differentialComparison: 'Defisiensi Zn tidak menimbulkan spora putih beludru di bawah daun.',
    safeObservationSteps: [
      'Inspeksi tanaman pada pukul 05.30–07.00 pagi saat embun masih menempel untuk melihat konidia jamur.',
    ],
    provisionalSanitationSteps: [
      'Tandai tanaman suspek segera dan hindari menyentuh tanaman sehat setelah memegang daun bertepung.',
    ],
    verifiedProtocolSteps: [
      'ROGUING SEGERA: Cabut seluruh tanaman positif ke dalam karung tertutup dan benamkan/musnahkan jauh dari lahan.',
      'Wajib gunakan varietas tahan & seed treatment anti-bulai (Dimetomorf/Mefenoksam) pada tanam berikutnya.',
    ],
    severityLevel: 'critical',
  },
  stem_ear_borer: {
    id: 'stem_ear_borer',
    title: 'Penggerek Batang / Tongkol & Hama Tikus',
    category: 'Hama',
    recommendedZone: 'stalk_base_roots',
    visualDescription: 'Lubang gerekan di ruas batang/klobot atau kerusakan fisik pada tongkol.',
    differentialChecks: [
      { id: 'borer_hole', label: 'Lubang gerekan di batang/rambut tongkol atau klobot tersobek kasar (tikus)' },
      { id: 'borer_count', label: 'Kerusakan melebihi ambang ekonomi (>10% batang/tongkol atau >5% tikus)' },
    ],
    differentialComparison: 'Bedakan lubang ulat rapi di batang/rambut tongkol dengan sobekan kasar gigi tikus di tepi lahan.',
    safeObservationSteps: ['Belah 2–3 batang patah atau periksa rambut tongkol fase R1–R2.'],
    provisionalSanitationSteps: ['Bersihkan pematang dari semak belukar dan kutip manual ulat di ujung tongkol.'],
    verifiedProtocolSteps: [
      'Untuk penggerek: lepaskan Trichogramma / aplikasi Bt atau granul tepat waktu sebelum larva masuk batang. Untuk tikus: gropyokan + perangkap bubu (Trap Barrier System) / kotak umpan.',
    ],
    severityLevel: 'critical',
  },
  leaf_blight_rust: {
    id: 'leaf_blight_rust',
    title: 'Penyakit Daun (Hawar / Karat / Bercak) & Busuk Batang/Tongkol',
    category: 'Penyakit',
    recommendedZone: 'middle_ear_leaves',
    visualDescription: 'Bercak cerutu abu-abu, pustul serbuk karat, atau batang/tongkol membusuk jamur.',
    differentialChecks: [
      { id: 'foliar_lesion', label: 'Tampak lesi penyakit khas (cerutu abu-abu, pustul karat, atau miselium Fusarium)' },
      { id: 'foliar_ear_level', label: 'Infeksi naik mendekati Daun Tongkol sebelum pengisian biji selesai' },
    ],
    differentialComparison: 'Karat daun meninggalkan serbuk oranye saat diusap; defisiensi Kalium hanya gosong di pinggir daun.',
    safeObservationSteps: ['Amati apakah bercak masih terbatas di daun paling bawah atau sudah naik ke Daun Tongkol.'],
    provisionalSanitationSteps: ['Perbaiki drainase alur, jaga kecukupan KCl, dan pangkas daun paling bawah yang sudah tua mengering.'],
    verifiedProtocolSteps: [
      'Untuk Hawar/Karat aktif pra-R3: aplikasikan fungisida rotasi FRAC terarah. Untuk Busuk Batang/Tongkol: sortir ketat saat panen & keringkan pipilan hingga ≤ 14% KA.',
    ],
    severityLevel: 'moderate',
  },
};

export function calculateEvidenceScore(input: DiagnosticInput): {
  totalScore: number;
  breakdown: {
    zone: number;
    symptom: number;
    spread: number;
    photo: number;
    history: number;
    differential: number;
  };
} {
  const zone = input.zone ? 20 : 0;
  const symptom = input.symptom ? 25 : 0;
  const spread = input.spread_pattern ? 15 : 0;
  const photo = input.has_gps_photo ? 15 : 0;
  const history = input.has_fertilizer_history_12m ? 5 : 0;

  let differential = 0;
  if (input.symptom) {
    const totalChecks = SYMPTOM_PROTOCOLS[input.symptom].differentialChecks.length;
    if (totalChecks > 0) {
      const checkedCount = Math.min(input.differential_checks_verified.length, totalChecks);
      differential = Math.round((checkedCount / totalChecks) * 20);
    }
  }

  const totalScore = Math.min(100, zone + symptom + spread + photo + history + differential);
  return { totalScore, breakdown: { zone, symptom, spread, photo, history, differential } };
}

export function getSafetyGateTier(score: number): DiagnosticGateTier {
  if (score >= 75) return 'VERIFIED_FIELD_SCREENING';
  if (score >= 50) return 'PROVISIONAL_HYPOTHESIS';
  return 'LOCKED_SAFE_MODE';
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export type ScreeningMode = 'simple' | 'expert';
export type ScreeningConfidenceTier = 'low' | 'mid' | 'high';

export interface HaraScreeningResult {
  nutrientId: HaraNutrientId;
  item: HaraDiagnosisProtocol;
  mode: ScreeningMode;
  score: number;
  redScore: number;
  maxVisiblePositiveScore: number;
  threshold: number;
  confirmationChecked: boolean;
  tier: ScreeningConfidenceTier;
  status: string;
  message: string;
  treatmentUnlocked: boolean;
  gateTier: DiagnosticGateTier;
  evidencePercent: number;
}

export function evaluateHaraScreening(
  nutrientId: HaraNutrientId,
  checkedOriginalIndices: number[],
  mode: ScreeningMode
): HaraScreeningResult {
  const item = HARA_DIAGNOSIS_DATA[nutrientId] ?? HARA_DIAGNOSIS_DATA.N;
  const threshold = mode === 'expert' ? 6 : 4;
  const selectedSet = new Set(checkedOriginalIndices);

  let score = 0;
  let redScore = 0;
  let confirmationChecked = false;
  let maxVisiblePositiveScore = 0;

  item.checks.forEach((chk, idx) => {
    if (mode !== 'expert' && chk.expert) return;
    if (!chk.red) {
      maxVisiblePositiveScore += chk.w;
    }
    if (!selectedSet.has(idx)) return;
    if (chk.red) {
      redScore += chk.w;
    } else {
      score += chk.w;
    }
    if (chk.confirm) {
      confirmationChecked = true;
    }
  });

  const isExpert = mode === 'expert';
  let status = isExpert ? 'Bukti belum cukup' : 'Tanda belum cukup';
  let tier: ScreeningConfidenceTier = 'low';
  let message = isExpert
    ? 'Observasi belum lengkap. Tambahkan posisi daun, pola di hamparan, skor BWD/PUTK, serta cek faktor pembeda (red flag).'
    : 'Pilih dan centang dulu tanda-tanda yang terlihat di daun atau kebun Bapak/Ibu agar saran pupuknya tepat.';

  if (redScore > 0) {
    if (score >= threshold) {
      status = isExpert
        ? 'Pola kompatibel + faktor pembeda terdeteksi'
        : 'Mirip kurang pupuk, tapi ada sebab lain';
      tier = 'mid';
      message = isExpert
        ? 'Sebagian gejala hara cocok, tetapi ada faktor pembeda (genangan/OPT/hara lain) yang perlu dievaluasi sebelum menambah pupuk.'
        : 'Sebagian tanda cocok, tapi ada tanda bahaya lain (seperti tanah becek tergenang atau penyakit). Bereskan dulu sebab itu sebelum menambah pupuk.';
    } else {
      status = isExpert
        ? 'Faktor pembeda / penyebab non-hara lebih kuat'
        : 'Kemungkinan bukan kurang pupuk ini';
      tier = 'low';
      message = isExpert
        ? 'Tanda pembeda terdeteksi (mis. genangan, gejala Bulai, atau hara lain). Periksa faktor tersebut dahulu sebelum memberi pupuk koreksi.'
        : 'Ada tanda lain yang lebih kuat (seperti air menggenang, penyakit Bulai, atau kurang pupuk jenis lain). Cek dulu itu sebelum beli pupuk tambahan.';
    }
  } else if (score >= threshold && confirmationChecked) {
    status = isExpert
      ? 'Didukung bukti lapang + konfirmasi'
      : 'Tanda sudah jelas · Boleh dipupuk';
    tier = 'high';
    message = isExpert
      ? 'Pola gejala di daun dan butir konfirmasi konsisten. Lanjutkan pemupukan terukur sesuai fase pertumbuhan (HST) jagung.'
      : 'Tanda di daun dan riwayat pupuk sudah cocok. Bapak/Ibu bisa beri pupuk tambahan sesuai takaran di bawah dan umur jagung.';
  } else if (score >= threshold) {
    status = isExpert
      ? 'Indikasi kuat untuk skrining'
      : 'Sudah mengarah ke kurang pupuk ini';
    tier = 'mid';
    message = isExpert
      ? 'Bukti visual cukup kuat, lengkapi minimal satu butir konfirmasi (mis. riwayat pupuk/BWD/PUTK) untuk membuka rekomendasi koreksi penuh.'
      : 'Tanda di daun sudah kuat. Centang juga bagian riwayat pupuk (yang bertanda "Kepastian riwayat") supaya saran takarannya terbuka penuh.';
  } else if (score >= Math.max(2, threshold - 2)) {
    status = isExpert ? 'Indikasi awal' : 'Baru ada sedikit tanda';
    tier = 'mid';
    message = isExpert
      ? 'Ada sebagian kecocokan gejala. Lanjutkan pemeriksaan daun atas/bawah serta cek red flag.'
      : 'Baru sebagian kecil yang cocok. Coba periksa lagi daun bawah dan daun pucuk di beberapa tanaman lain.';
  }

  const treatmentUnlocked = tier === 'high' && redScore === 0;
  const gateTier: DiagnosticGateTier = treatmentUnlocked
    ? 'VERIFIED_FIELD_SCREENING'
    : tier === 'mid'
      ? 'PROVISIONAL_HYPOTHESIS'
      : 'LOCKED_SAFE_MODE';

  const rawPct =
    maxVisiblePositiveScore > 0
      ? Math.round((score / maxVisiblePositiveScore) * 100)
      : 0;
  const evidencePercent = treatmentUnlocked
    ? Math.max(75, Math.min(100, rawPct))
    : tier === 'mid'
      ? Math.min(74, Math.max(50, rawPct))
      : Math.min(49, rawPct);

  return {
    nutrientId,
    item,
    mode,
    score,
    redScore,
    maxVisiblePositiveScore,
    threshold,
    confirmationChecked,
    tier,
    status,
    message,
    treatmentUnlocked,
    gateTier,
    evidencePercent,
  };
}

export interface OptScreeningResult {
  optId: OptConditionId;
  item: OptDiagnosisProtocol;
  mode: ScreeningMode;
  score: number;
  maxVisibleScore: number;
  threshold: number;
  hasRequired: boolean;
  tier: ScreeningConfidenceTier;
  status: string;
  message: string;
  chemicalUnlocked: boolean;
  gateTier: DiagnosticGateTier;
  evidencePercent: number;
}

export function evaluateOptScreening(
  optId: OptConditionId,
  checkedOriginalIndices: number[],
  mode: ScreeningMode
): OptScreeningResult {
  const item = OPT_DIAGNOSIS_DATA[optId] ?? OPT_DIAGNOSIS_DATA.faw_ulat_grayak;
  const threshold = mode === 'expert' ? item.minExpert : item.minSimple;
  const selectedSet = new Set(checkedOriginalIndices);

  let score = 0;
  let maxVisibleScore = 0;
  const selectedVisibleIndices: number[] = [];

  item.checks.forEach((chk, idx) => {
    if (mode !== 'expert' && chk.expert) return;
    maxVisibleScore += chk.w;
    if (selectedSet.has(idx)) {
      score += chk.w;
      selectedVisibleIndices.push(idx);
    }
  });

  const hasRequired = item.requiredAny.some((idx) =>
    selectedVisibleIndices.includes(idx)
  );

  const isExpert = mode === 'expert';
  let status = isExpert ? 'Belum cukup bukti' : 'Tanda belum cukup';
  let tier: ScreeningConfidenceTier = 'low';
  let message = isExpert
    ? 'Bukti minimum belum terpenuhi. Sensus 20 tanaman acak dan verifikasi tanda khas OPT sebelum menyemprot pestisida.'
    : 'Periksa dulu 20 batang jagung secara acak dan centang tanda yang benar-benar terlihat sebelum membeli atau menyemprot obat.';

  if (hasRequired && score >= threshold) {
    status = isExpert ? 'Terbukti kuat' : 'Tanda sudah jelas · Segera tangani';
    tier = 'high';
    message = isExpert
      ? 'Bukti lapangan & tanda kunci terpenuhi. Jalankan pengendalian PHT bertahap (hayati/sanitasi dahulu, lalu kimiawi jika di atas ambang).'
      : 'Tanda utama sudah cocok dan serangan cukup banyak. Lakukan cara aman dulu (cabut/bersihkan/obat hayati), lalu semprot obat sesuai takaran di bawah bila perlu.';
  } else if (score >= Math.max(3, threshold - 2)) {
    status = isExpert ? 'Terduga' : 'Baru ada dugaan awal';
    tier = 'mid';
    message = isExpert
      ? 'Ada indikasi awal, tetapi tanda kunci atau ambang belum lengkap. Lanjutkan inspeksi 5 langkah di blok.'
      : 'Sudah ada sebagian tanda, tapi ciri utamanya belum lengkap. Coba periksa lebih dekat lagi di beberapa barisan kebun.';
  }

  const chemicalUnlocked = tier === 'high';
  const gateTier: DiagnosticGateTier = chemicalUnlocked
    ? 'VERIFIED_FIELD_SCREENING'
    : tier === 'mid'
      ? 'PROVISIONAL_HYPOTHESIS'
      : 'LOCKED_SAFE_MODE';

  const rawPct =
    maxVisibleScore > 0 ? Math.round((score / maxVisibleScore) * 100) : 0;
  const evidencePercent = chemicalUnlocked
    ? Math.max(75, Math.min(100, rawPct))
    : tier === 'mid'
      ? Math.min(74, Math.max(50, rawPct))
      : Math.min(49, rawPct);

  return {
    optId,
    item,
    mode,
    score,
    maxVisibleScore,
    threshold,
    hasRequired,
    tier,
    status,
    message,
    chemicalUnlocked,
    gateTier,
    evidencePercent,
  };
}

export function mapHaraToReportBase(nutrientId: HaraNutrientId): {
  symptom: VisualSymptomId;
  zone: CornZone;
  severity: 'critical' | 'moderate';
  title: string;
} {
  const item = HARA_DIAGNOSIS_DATA[nutrientId];
  const zone: CornZone =
    nutrientId === 'S' || nutrientId === 'Zn' || nutrientId === 'B'
      ? 'whorl_young_leaves'
      : 'lower_old_leaves';

  const symptom: VisualSymptomId =
    nutrientId === 'N'
      ? 'n_deficiency_v_yellow'
      : nutrientId === 'P'
        ? 'p_deficiency_purple_leaf'
        : nutrientId === 'K'
          ? 'k_deficiency_edge_scorch'
          : nutrientId === 'Mg' || nutrientId === 'S'
            ? 'mg_deficiency_striped_leaf'
            : 'zn_deficiency_white_bud';

  return {
    symptom,
    zone,
    severity: 'moderate',
    title: `Defisiensi ${item.name}`,
  };
}

export function mapOptToReportBase(optId: OptConditionId): {
  symptom: VisualSymptomId;
  zone: CornZone;
  severity: 'critical' | 'moderate';
  title: string;
} {
  const item = OPT_DIAGNOSIS_DATA[optId];
  const criticalOpts: OptConditionId[] = [
    'faw_ulat_grayak',
    'bulai',
    'penggerek_batang',
    'penggerek_tongkol',
    'busuk_batang_tongkol',
    'tikus',
  ];

  const zone: CornZone =
    optId === 'faw_ulat_grayak' || optId === 'bulai' || optId === 'lalat_bibit' || optId === 'kutu_wereng'
      ? 'whorl_young_leaves'
      : optId === 'penggerek_batang' || optId === 'busuk_batang_tongkol'
        ? 'stalk_base_roots'
        : optId === 'penggerek_tongkol' || optId === 'tikus'
          ? 'ear_cob_tassel'
          : 'middle_ear_leaves';

  const symptom: VisualSymptomId =
    optId === 'faw_ulat_grayak' || optId === 'lalat_bibit' || optId === 'kutu_wereng'
      ? 'faw_whorl_damage'
      : optId === 'bulai'
        ? 'bulai_downy_mildew'
        : optId === 'penggerek_batang' || optId === 'penggerek_tongkol' || optId === 'tikus'
          ? 'stem_ear_borer'
          : 'leaf_blight_rust';

  return {
    symptom,
    zone,
    severity: criticalOpts.includes(optId) ? 'critical' : 'moderate',
    title: item.name,
  };
}

export function resolveDiagnosticDisplay(report: DiagnosticReport): {
  title: string;
  severityLevel: 'critical' | 'moderate';
} {
  const proto = SYMPTOM_PROTOCOLS[report.symptom];
  return {
    title: report.condition_title || proto?.title || 'Skrining Lapangan Jagung',
    severityLevel: report.severity_level || proto?.severityLevel || 'moderate',
  };
}

export function getOptTreatmentCard(optId: OptConditionId): HamaTreatmentCard {
  return (
    HAMA_TREATMENT_DATA.find((card) => card.optId === optId) ??
    HAMA_TREATMENT_DATA[0]
  );
}
