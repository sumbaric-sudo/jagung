import type { LandClass, PlantingSpacingId, SeedVarietyType } from '../types/agronomy';

export type SimpleVarietyKind = SeedVarietyType;
export type SimpleSoilKind = 'mineral_subur' | 'kering_masam' | 'berpasir_lereng' | 'pasang_surut';
export type SimpleStageCode = 'PRA_TANAM_DASAR' | 'SUSULAN_1_21_25_HST' | 'SUSULAN_2_35_42_HST';
export type FertilizerScheme = 'tunggal' | 'majemuk';
export type CompoundFormulaOption =
  | 'NPK_PHONSKA_15_10_12'
  | 'NPK_PHONSKA_PLUS_15_15_15'
  | 'NPK_15_15_15'
  | 'NPK_16_16_16';

export interface SpacingPresetSpec {
  id: PlantingSpacingId;
  label: string;
  plantsPerHa: number;
  notes: string;
}

export const PLANTING_SPACING_PRESETS: Record<PlantingSpacingId, SpacingPresetSpec> = {
  '70x20': {
    id: '70x20',
    label: '70 × 20 cm (1 biji/lubang)',
    plantsPerHa: 71429,
    notes: 'Standar intensif hibrida dataran subur & tadah hujan (~71.400 tan/ha).',
  },
  '75x20': {
    id: '75x20',
    label: '75 × 20 cm (1 biji/lubang)',
    plantsPerHa: 66667,
    notes: 'Rekomendasi Balitsereal umum untuk aerasi kanopi & pengendalian hawar daun (~66.667 tan/ha).',
  },
  '75x25': {
    id: '75x25',
    label: '75 × 25 cm (1 biji/lubang)',
    plantsPerHa: 53333,
    notes: 'Cocok untuk lahan kering berpasir, lereng, atau jagung komposit bertongkol besar (~53.333 tan/ha).',
  },
  jajar_legowo: {
    id: 'jajar_legowo',
    label: 'Jajar Legowo (90–50 × 20 cm)',
    plantsPerHa: 71429,
    notes: 'Efek tanaman pinggir: lorong lebar memudahkan penyemprotan OPT & pemupukan Susulan II (~71.400 tan/ha).',
  },
};

export interface VarietySpec {
  id: SeedVarietyType;
  label: string;
  harvestDaysRange: string;
  potentialTonHa: number;
  doseMultiplier: number;
  notes: string;
}

export const VARIETY_CATEGORY_LABELS: Record<SeedVarietyType, string> = {
  hibrida: 'Jagung Hibrida Unggul (Pakan / Industri)',
  komposit: 'Jagung Komposit / Bersari Bebas (OPV)',
  jagung_manis: 'Jagung Manis Konsumsi Segar',
  jagung_pulut: 'Jagung Pulut / Ketan Konsumsi & Pangan Khusus',
};

export const VARIETY_SPECS: Record<SeedVarietyType, VarietySpec> = {
  hibrida: {
    id: 'hibrida',
    label: 'Jagung Hibrida Unggul (BISI-18 / P32 / NK212 / DK95 / Nasa-29)',
    harvestDaysRange: '98–115 HST',
    potentialTonHa: 10.8,
    doseMultiplier: 1.0,
    notes: 'Responsif pemupukan N & K tinggi; target pipilan kering 14% KA 8–13 ton/ha (3× split).',
  },
  komposit: {
    id: 'komposit',
    label: 'Jagung Komposit / Bersari Bebas (Lamuru / Sukmaraga / Srikandi)',
    harvestDaysRange: '92–108 HST',
    potentialTonHa: 7.0,
    doseMultiplier: 0.78,
    notes: 'Benih dapat diperbanyak mandiri (OPV), toleran kering & masam; kebutuhan pupuk ~22% lebih hemat.',
  },
  jagung_manis: {
    id: 'jagung_manis',
    label: 'Jagung Manis Konsumsi Segar (Bonanza F1 / Talenta / Paragon)',
    harvestDaysRange: '66–76 HST',
    potentialTonHa: 14.5,
    doseMultiplier: 0.85,
    notes: 'Panen muda fase R3 (tongkol berkelobot segar); fokus P dasar & KCl sebelum pengisian gula.',
  },
  jagung_pulut: {
    id: 'jagung_pulut',
    label: 'Jagung Pulut / Ketan Hibrida & OPV (Pulut Uri / Kumala F1 / Rasuna)',
    harvestDaysRange: '63–90 HST',
    potentialTonHa: 9.0,
    doseMultiplier: 0.82,
    notes: 'Kadar amilopektin tinggi (~90%); dipanen rebus muda (63–72 HST) atau kering panganan (85–90 HST).',
  },
};

export interface CornVarietyCatalogItem {
  code: string;
  name: string;
  producer: string;
  category: SeedVarietyType;
  harvestDaysRange: string;
  potentialTonHa: number;
  potentialLabel: string;
  doseMultiplier: number;
  splitsRecommended: 2 | 3;
  recommendedLand: string;
  strengths: string[];
  weaknesses: string[];
}

export const CORN_VARIETY_CATALOG: CornVarietyCatalogItem[] = [
  // === JAGUNG HIBRIDA KOMERSIAL & VUB NASIONAL ===
  {
    code: 'BISI_18',
    name: 'BISI-18 (Hibrida)',
    producer: 'PT BISI International Tbk',
    category: 'hibrida',
    harvestDaysRange: '100–105 HST',
    potentialTonHa: 12.0,
    potentialLabel: 'Potensi 12,0 ton/ha pipilan 14% KA',
    doseMultiplier: 1.0,
    splitsRecommended: 3,
    recommendedLand: 'Sawah tadah hujan, irigasi teknis, & tegalan subur (dataran rendah–menengah)',
    strengths: [
      'Tongkol silindris besar, ujung terisi penuh (tip filling sempurna), rendemen pipilan >82%.',
      'Batang kokoh, perakaran kuat sehingga tahan rebah di musim angin.',
      'Kelobot menutup tongkol rapat sehingga aman dari burung dan curah hujan jelang panen.',
    ],
    weaknesses: [
      'Memerlukan pemupukan N & K berimbang secara penuh untuk mencapai potensi hasil puncak.',
      'Kepekaan moderat terhadap penyakit bulai bila ditanam tanpa perlakuan benih (seed treatment) di zona endemik.',
    ],
  },
  {
    code: 'BISI_2',
    name: 'BISI-2 (Si Tongkol Dua)',
    producer: 'PT BISI International Tbk',
    category: 'hibrida',
    harvestDaysRange: '103–108 HST',
    potentialTonHa: 13.0,
    potentialLabel: 'Potensi 13,0 ton/ha pipilan 14% KA (bertongkol 2)',
    doseMultiplier: 1.02,
    splitsRecommended: 3,
    recommendedLand: 'Lahan subur datar hingga bergelombang dengan kecukupan air awal',
    strengths: [
      'Sering menghasilkan 2 tongkol produktif per batang pada populasi & jarak tanam optimal (75×20 cm).',
      'Toleran cekaman kekeringan fase vegetatif dan cukup stabil di tanah kering.',
      'Adaptasi luas di dataran rendah sampai 1.000 m dpl.',
    ],
    weaknesses: [
      'Tongkol kedua mudah mengecil/ompong bila jarak tanam terlalu rapat (>75.000 tan/ha) atau terlambat Susulan I.',
      'Lebih rentan hawar daun Turcicum pada dataran tinggi lembap dibanding seri BISI generasi baru.',
    ],
  },
  {
    code: 'BISI_228',
    name: 'BISI-228 (Raja Tongkol)',
    producer: 'PT BISI International Tbk',
    category: 'hibrida',
    harvestDaysRange: '98–103 HST',
    potentialTonHa: 12.2,
    potentialLabel: 'Potensi 12,2 ton/ha pipilan 14% KA',
    doseMultiplier: 1.0,
    splitsRecommended: 3,
    recommendedLand: 'Tegalan subur, sawah sesudah padi, & lahan kering curah hujan sedang',
    strengths: [
      'Toleran penyakit bulai, hawar daun, dan karat daun dengan profil tongkol besar dan padat.',
      'Warna biji oranye kemerahan cerah yang disukai pabrik pakan ternak.',
      'Umur lebih genjah sehingga cocok untuk kejar tanam pola padi–padi–jagung.',
    ],
    weaknesses: [
      'Ukuran tanaman cukup tinggi (~235 cm), perlu pembumbunan baik di lahan miring berangin.',
      'Membutuhkan drainase bagus saat fase V1–V5.',
    ],
  },
  {
    code: 'BISI_816',
    name: 'BISI-816 (Gajah)',
    producer: 'PT BISI International Tbk',
    category: 'hibrida',
    harvestDaysRange: '102–107 HST',
    potentialTonHa: 12.8,
    potentialLabel: 'Potensi 12,8 ton/ha pipilan 14% KA',
    doseMultiplier: 1.02,
    splitsRecommended: 3,
    recommendedLand: 'Lahan dataran rendah–sedang intensif & sawah kering pasca padi',
    strengths: [
      'Ukuran tongkol raksasa (16–18 baris biji) dengan bobot 1.000 biji tinggi.',
      'Daun tetap hijau (stay green) menjelang panen, berpotensi dimanfaatkan untuk silase hijauan.',
      'Ketahanan tinggi terhadap karat daun dan rebah akar.',
    ],
    weaknesses: [
      'Permintaan Fosfat (P) & Kalium (K) tinggi di awal pembentukan tongkol (V6–V10).',
      'Kurang cocok jika ditanam tanpa pemupukan susulan kedua di tanah berpasir.',
    ],
  },
  {
    code: 'PIONEER_P27',
    name: 'Pioneer P27 (Gajah)',
    producer: 'Corteva Agriscience Indonesia',
    category: 'hibrida',
    harvestDaysRange: '100–106 HST',
    potentialTonHa: 12.2,
    potentialLabel: 'Potensi 12,2 ton/ha pipilan 14% KA',
    doseMultiplier: 1.0,
    splitsRecommended: 3,
    recommendedLand: 'Lahan kering tadah hujan, tanah PMK, & sawah dataran rendah',
    strengths: [
      'Perakaran sangat dalam dan kuat, tahan kekeringan serta angin kencang.',
      'Rendemen biji tinggi (~82–84%) dengan warna biji oranye gelap mengkilat.',
      'Penutupan kelobot rapat melindungi tongkol dari busuk fusarium saat hujan panen.',
    ],
    weaknesses: [
      'Memerlukan perlakuan benih fungisida metalaksil/dimetomorf pada area endemik bulai berat.',
      'Bobot biji menurun nyata bila kekurangan air pada fase keluar rambut tongkol (silking R1).',
    ],
  },
  {
    code: 'PIONEER_P32',
    name: 'Pioneer P32 (Singa)',
    producer: 'Corteva Agriscience Indonesia',
    category: 'hibrida',
    harvestDaysRange: '100–105 HST',
    potentialTonHa: 13.4,
    potentialLabel: 'Potensi 13,4 ton/ha pipilan 14% KA',
    doseMultiplier: 1.03,
    splitsRecommended: 3,
    recommendedLand: 'Lahan sawah irigasi & lahan kering subur intensif (Jawa, Lampung, Sulsel)',
    strengths: [
      'Potensi hasil sangat tinggi (hingga >13 ton/ha) dengan ukuran tongkol panjang seragam.',
      'Toleransi tinggi terhadap penyakit karat daun & bercak daun.',
      'Cepat kering di lapangan (rapid dry-down) sehingga menekan risiko jamur tongkol.',
    ],
    weaknesses: [
      'Harga benih komersial relatif premium dibanding varietas nasional.',
      'Responsif tinggi terhadap Urea dan KCl sehingga tidak optimal pada lahan minim input.',
    ],
  },
  {
    code: 'PIONEER_P35',
    name: 'Pioneer P35 (Banteng)',
    producer: 'Corteva Agriscience Indonesia',
    category: 'hibrida',
    harvestDaysRange: '100–104 HST',
    potentialTonHa: 12.1,
    potentialLabel: 'Potensi 12,1 ton/ha pipilan 14% KA',
    doseMultiplier: 1.0,
    splitsRecommended: 3,
    recommendedLand: 'Sentra lahan kering, zona endemik bulai, & lahan berbukit',
    strengths: [
      'Ketahanan sangat baik terhadap penyakit bulai (Peronosclerospora sp.) dan rebah batang.',
      'Vigor awal cepat sehingga mampu bersaing lebih baik dengan gulma muda.',
      'Biji keras (flint/semi-flint), aman saat pemipilan mekanis (minim biji pecah).',
    ],
    weaknesses: [
      'Ukuran tongkol sedikit lebih ramping dibanding P32 sehingga wajib menjaga kerapatan populasi.',
      'Perlu pengawasan penggerek tongkol di dataran tinggi lembap.',
    ],
  },
  {
    code: 'PIONEER_P36',
    name: 'Pioneer P36 (Bekisar)',
    producer: 'Corteva Agriscience Indonesia',
    category: 'hibrida',
    harvestDaysRange: '98–103 HST',
    potentialTonHa: 13.0,
    potentialLabel: 'Potensi 13,0 ton/ha pipilan 14% KA',
    doseMultiplier: 1.0,
    splitsRecommended: 3,
    recommendedLand: 'Lahan intensif dataran rendah sampai sedang & eks-sawah padi',
    strengths: [
      'Kombinasi tahan bulai kuat sekaligus rendemen pipilan tinggi (~83%).',
      'Umur panen relatif genjah dengan pengisian biji penuh sampai ujung tongkol.',
      'Batang kokoh sedang memudahkan aplikasi penyemprotan susulan.',
    ],
    weaknesses: [
      'Sensitif terhadap genangan air >48 jam pada fase kecambah (0–14 HST).',
      'Ketersediaan benih musiman sering terbatas di kios kecamatan tertentu.',
    ],
  },
  {
    code: 'NK_212',
    name: 'NK 212',
    producer: 'PT Syngenta Indonesia',
    category: 'hibrida',
    harvestDaysRange: '102–108 HST',
    potentialTonHa: 12.0,
    potentialLabel: 'Potensi 12,0 ton/ha pipilan 14% KA',
    doseMultiplier: 1.0,
    splitsRecommended: 3,
    recommendedLand: 'Lahan kering berbukit, tanah marginal/berpasir, & tadah hujan',
    strengths: [
      'Ketahanan luar biasa pada lahan kering marginal, berbatu, dan iklim panas.',
      'Kelobot menutup rapat sampai ujung sehingga meminimalkan busuk tongkol & serangan tikus/burung.',
      'Ukuran tongkol konsisten seragam walau ditanam pada kerapatan tinggi.',
    ],
    weaknesses: [
      'Tinggi batang relatif menjulang; kurang disukai pada wilayah berangin ekstrem tanpa bumbun.',
      'Memerlukan perlakuan benih tambahan bila ditanam di lahan endemik bulai basah.',
    ],
  },
  {
    code: 'NK_7328_SUMO',
    name: 'NK 7328 (NK Sumo)',
    producer: 'PT Syngenta Indonesia',
    category: 'hibrida',
    harvestDaysRange: '100–106 HST',
    potentialTonHa: 13.5,
    potentialLabel: 'Potensi 13,5 ton/ha pipilan 14% KA',
    doseMultiplier: 1.04,
    splitsRecommended: 3,
    recommendedLand: 'Sawah tadah hujan, irigasi, & tegalan subur dengan jarak tanam standar',
    strengths: [
      'Tongkol berdiameter besar (16–18 baris) dengan bobot pipilan per hektar sangat tinggi.',
      'Batang besar dan kokoh, tahan rebah batang & rebah akar.',
      'Warna biji kuning oranye cerah dengan tingkat kekeringan cepat.',
    ],
    weaknesses: [
      'Memerlukan pasokan Urea, KCl, dan ZnSO₄ memadai agar bagian pangkal/ujung tongkol tidak ompong.',
      'Jarak tanam tidak disarankan terlalu rapat (optimal 75×20 cm).',
    ],
  },
  {
    code: 'NK_6172_PERKASA',
    name: 'NK 6172 (NK Perkasa)',
    producer: 'PT Syngenta Indonesia',
    category: 'hibrida',
    harvestDaysRange: '100–105 HST',
    potentialTonHa: 12.5,
    potentialLabel: 'Potensi 12,5 ton/ha pipilan 14% KA',
    doseMultiplier: 1.0,
    splitsRecommended: 3,
    recommendedLand: 'Dataran rendah–menengah dengan risiko serangan bulai & karat daun',
    strengths: [
      'Ketahanan kuat terhadap penyakit bulai dan karat daun.',
      'Vigor perkecambahan tinggi (>92%), cepat menutup barisan untuk menekan gulma.',
      'Toleran kepadatan tanam hingga ~71.400 tanaman/ha.',
    ],
    weaknesses: [
      'Bila kekurangan Kalium saat fase V8–R1, ujung kelobot mudah terbuka.',
      'Harga benih berada di kelas atas.',
    ],
  },
  {
    code: 'NK_SUMO_SAKTI_BT',
    name: 'NK Sumo Sakti / NK Perkasa Sakti (Biotek)',
    producer: 'PT Syngenta Indonesia',
    category: 'hibrida',
    harvestDaysRange: '100–106 HST',
    potentialTonHa: 13.2,
    potentialLabel: 'Potensi 13,2 ton/ha pipilan 14% KA (Tahan Penggerek + Herbisida)',
    doseMultiplier: 1.02,
    splitsRecommended: 3,
    recommendedLand: 'Sentra intensif dengan tekanan tinggi ulat penggerek batang/tongkol & gulma',
    strengths: [
      'Memiliki sifat bioteknologi (Bt + toleran herbisida glifosat) sehingga menekan kerusakan penggerek batang/tongkol dan ulat tertentu.',
      'Memudahkan pengendalian gulma tanpa merusak tanaman jagung.',
      'Hasil pipilan tinggi dan bersih dari kerusakan mikotoksin akibat gerekan ulat.',
    ],
    weaknesses: [
      'Harga benih paling tinggi dan wajib menerapkan zona refugia (tanaman non-Bt ~5–10%) untuk cegah resistensi hama.',
      'Ketersediaan terbatas di distributor resmi berizin Kementan.',
    ],
  },
  {
    code: 'DEKALB_DK95',
    name: 'Dekalb DK 95',
    producer: 'Bayer / Monsanto Indonesia',
    category: 'hibrida',
    harvestDaysRange: '98–104 HST',
    potentialTonHa: 12.8,
    potentialLabel: 'Potensi 12,8 ton/ha pipilan 14% KA',
    doseMultiplier: 1.0,
    splitsRecommended: 3,
    recommendedLand: 'Lahan sawah bekas padi & lahan kering subur–sedang',
    strengths: [
      'Jangka batang sedang dan kokoh, posisi tongkol ideal mudah dipanen.',
      'Toleran penyakit bulai dan hawar daun, dengan tongkol berisi rapat hingga ujung.',
      'Kualitas biji mutiara keras disukai pabrik pakan ternak.',
    ],
    weaknesses: [
      'Peka terhadap keasaman tanah ekstrem (pH < 4,8) jika tanpa pengapuran Dolomit.',
      'Memerlukan kontrol kelembapan awal untuk keseragaman tumbuh.',
    ],
  },
  {
    code: 'DEKALB_DK771',
    name: 'Dekalb DK 771',
    producer: 'Bayer / Monsanto Indonesia',
    category: 'hibrida',
    harvestDaysRange: '100–105 HST',
    potentialTonHa: 13.1,
    potentialLabel: 'Potensi 13,1 ton/ha pipilan 14% KA',
    doseMultiplier: 1.02,
    splitsRecommended: 3,
    recommendedLand: 'Lahan intensif irigasi maupun tadah hujan dataran rendah',
    strengths: [
      'Potensi hasil tinggi (>12–13 ton/ha) dan tahan rebah akar.',
      'Kemampuan stay-green baik yang mendukung pengisian biji sampai R6 (black layer).',
      'Tingkat keseragaman tongkol sangat tinggi untuk panen mekanis.',
    ],
    weaknesses: [
      'Responsif terhadap pemupukan susulan Urea tepat waktu di 21 & 38 HST.',
      'Rentan serangan ulat grayak FAW di pucuk bila telat pemantauan fase V2–V6.',
    ],
  },
  {
    code: 'PERTIWI_3',
    name: 'Pertiwi-3',
    producer: 'PT Agri Makmur Pertiwi',
    category: 'hibrida',
    harvestDaysRange: '100–105 HST',
    potentialTonHa: 13.7,
    potentialLabel: 'Potensi 13,7 ton/ha pipilan 14% KA',
    doseMultiplier: 1.0,
    splitsRecommended: 3,
    recommendedLand: 'Berbagai tipe tanah mineral, PMK, hingga sawah tadah hujan',
    strengths: [
      'Sangat tahan penyakit bulai, hawar daun, dan karat daun.',
      'Harga benih nasional lebih terjangkau dibanding merek multinasional dengan potensi hasil bersaing.',
      'Tongkol besar, biji oranye cerah, dan batang sangat kokoh.',
    ],
    weaknesses: [
      'Kelobot perlu segera dipanen saat kering sempurna agar tidak terkena jamur di musim hujan panjang.',
      'Memerlukan pupuk dasar SP-36 + ZnSO₄ optimal pada tanah PMK masam.',
    ],
  },
  {
    code: 'PERTIWI_6',
    name: 'Pertiwi-6',
    producer: 'PT Agri Makmur Pertiwi',
    category: 'hibrida',
    harvestDaysRange: '98–103 HST',
    potentialTonHa: 12.6,
    potentialLabel: 'Potensi 12,6 ton/ha pipilan 14% KA',
    doseMultiplier: 1.0,
    splitsRecommended: 3,
    recommendedLand: 'Lahan kering tadah hujan & dataran menengah',
    strengths: [
      'Toleransi tinggi terhadap kekurangan air serta tahan penyakit bulai.',
      'Perkecambahan seragam dan cocok untuk pola tanam tugal tanpa olah tanah (TOT).',
      'Rendemen pipilan tinggi dengan bobot 1.000 biji >330 gram.',
    ],
    weaknesses: [
      'Kurang toleran terhadap genangan air berkepanjangan pada lahan rawa/pasang surut.',
      'Perlu kontrol gulma intensif hingga umur 30 HST.',
    ],
  },
  {
    code: 'ADV_777',
    name: 'Advanta ADV-777 (Jago)',
    producer: 'PT Advanta Seeds Indonesia',
    category: 'hibrida',
    harvestDaysRange: '100–106 HST',
    potentialTonHa: 12.4,
    potentialLabel: 'Potensi 12,4 ton/ha pipilan 14% KA',
    doseMultiplier: 1.0,
    splitsRecommended: 3,
    recommendedLand: 'Lahan kering tadah hujan, wilayah endemik bulai, & tegalan',
    strengths: [
      'Ketahanan genetik unggul terhadap penyakit bulai dan busuk batang.',
      'Toleran kondisi kemarau pendek saat fase vegetatif tengah.',
      'Kelobot rapat melindungi biji dari hama kumbang bubuk dan cuaca basah.',
    ],
    weaknesses: [
      'Distribusi benih terkonsentrasi di sentra jagung tertentu (Jatim, Jateng, Lampung, Sulsel).',
      'Butuh KCl cukup agar batang tetap kokoh saat tongkol penuh.',
    ],
  },
  {
    code: 'NASA_29',
    name: 'Nasa-29 (VUB Balitsereal)',
    producer: 'Balitsereal / BRMP Kementan (Lisensi Nasional)',
    category: 'hibrida',
    harvestDaysRange: '100 HST',
    potentialTonHa: 13.7,
    potentialLabel: 'Potensi 13,7 ton/ha pipilan 14% KA (Tongkol Ganda)',
    doseMultiplier: 0.98,
    splitsRecommended: 3,
    recommendedLand: 'Lahan subur, kering masam (PMK), & program demplot Kementan',
    strengths: [
      'Memiliki karakter prolifik (potensi 2 tongkol produktif per tanaman) dengan biomas stay-green cocok untuk pakan ternak.',
      'Tahan bulai, hawar daun, dan karat daun dengan harga benih jauh lebih ekonomis.',
      'Adaptif pada berbagai ekosistem nasional termasuk lahan bantuan benih Kementan.',
    ],
    weaknesses: [
      'Untuk membentuk 2 tongkol bernas penuh, tidak boleh kekurangan N & P pada umur 21–35 HST.',
      'Di lahan marginal berpasir cenderung hanya membentuk 1 tongkol utama.',
    ],
  },
  {
    code: 'JH_37',
    name: 'JH-37 (VUB Balitsereal)',
    producer: 'Balitsereal / BRMP Kementan',
    category: 'hibrida',
    harvestDaysRange: '99 HST',
    potentialTonHa: 12.5,
    potentialLabel: 'Potensi 12,5 ton/ha pipilan 14% KA',
    doseMultiplier: 0.96,
    splitsRecommended: 3,
    recommendedLand: 'Lahan kering tadah hujan & lahan sub-optimal Indonesia',
    strengths: [
      'Daya adaptasi sangat baik di lahan kering Indonesia dengan stabilitas hasil tinggi.',
      'Agak tahan bulai, hawar daun, serta toleran cekaman kekeringan fase pembungaan.',
      'Biaya benih terjangkau bagi petani swadaya dan kelompok tani binaan.',
    ],
    weaknesses: [
      'Ketersediaan kemasan eceran komersial kalah luas dibanding BISI/Pioneer/NK di luar program kemitraan.',
      'Memerlukan proteksi fungisida benih di area serangan bulai sangat berat.',
    ],
  },
  {
    code: 'BIMA_19_URI',
    name: 'Bima-19 URI / Bima-20 URI',
    producer: 'Balitsereal / BRMP Kementan',
    category: 'hibrida',
    harvestDaysRange: '100–102 HST',
    potentialTonHa: 12.5,
    potentialLabel: 'Potensi 12,5–12,8 ton/ha pipilan 14% KA',
    doseMultiplier: 0.95,
    splitsRecommended: 3,
    recommendedLand: 'Lahan kering beriklim kering, sawah tadah hujan, & PMK',
    strengths: [
      'Toleran kekeringan, agak tahan bulai, dan tetap berproduksi baik pada input sedang.',
      'Biomas batang tetap hijau saat panen untuk silase sapi potong/perah.',
      'Sangat baik dijadikan varietas penangkar benih F1 lokal.',
    ],
    weaknesses: [
      'Potensi hasil puncak sedikit di bawah hibrida komersial intensif pada lahan subur super-input.',
      'Peka terhadap gulma bila keterlambatan penyiangan terjadi di 15–25 HST.',
    ],
  },

  // === JAGUNG KOMPOSIT / BERSARI BEBAS (OPV) ===
  {
    code: 'LAMURU',
    name: 'Lamuru (Komposit / OPV)',
    producer: 'Balitsereal Kementan RI',
    category: 'komposit',
    harvestDaysRange: '95 HST',
    potentialTonHa: 7.6,
    potentialLabel: 'Potensi 7,6 ton/ha (rata-rata 5,6 ton/ha) pipilan 14% KA',
    doseMultiplier: 0.78,
    splitsRecommended: 2,
    recommendedLand: 'Lahan kering beriklim kering (NTT, NTB, Sulsel, Jatim) & input terbatas',
    strengths: [
      'Legendaris paling tahan kekeringan di Indonesia, cocok di daerah curah hujan pendek (<120 hari basah).',
      'Karena bersari bebas (OPV), biji panen terbaik bisa diseleksi ulang sebagai benih musim tanam berikutnya.',
      'Kebutuhan pupuk ~22% lebih hemat dan bisa diaplikasikan hanya 2× pemupukan.',
    ],
    weaknesses: [
      'Plafon hasil genetis lebih rendah (5–7,6 ton/ha) dibanding jagung hibrida komersial.',
      'Agak rentan penyakit bulai pada lingkungan sangat lembap.',
    ],
  },
  {
    code: 'SUKMARAGA',
    name: 'Sukmaraga (Komposit / OPV)',
    producer: 'Balitsereal Kementan RI',
    category: 'komposit',
    harvestDaysRange: '105 HST',
    potentialTonHa: 8.5,
    potentialLabel: 'Potensi 8,5 ton/ha pipilan 14% KA',
    doseMultiplier: 0.8,
    splitsRecommended: 2,
    recommendedLand: 'Lahan kering masam (PMK/Podsolik pH 4,5–5,5) di Sumatera & Kalimantan',
    strengths: [
      'Sangat toleran keracunan Aluminium (Al³⁺) di tanah kering masam / PMK dan lahan pasang surut.',
      'Tahan penyakit bulai dan karat daun dengan hasil tertinggi di kelas varietas komposit.',
      'Mengurangi ketergantungan petani terpencil terhadap pasokan benih F1 tiap musim.',
    ],
    weaknesses: [
      'Umur panen lebih panjang (105 HST) dibanding Lamuru.',
      'Tanaman relatif tinggi (~220 cm) sehingga rawan rebah di lereng terjal tanpa bumbun.',
    ],
  },
  {
    code: 'SRIKANDI_KUNING_1',
    name: 'Srikandi Kuning-1 (QPM Komposit)',
    producer: 'Balitsereal Kementan RI',
    category: 'komposit',
    harvestDaysRange: '105–110 HST',
    potentialTonHa: 7.9,
    potentialLabel: 'Potensi 7,9 ton/ha pipilan (Tinggi Lisin & Triptofan)',
    doseMultiplier: 0.78,
    splitsRecommended: 2,
    recommendedLand: 'Lahan sentra pangan bergizi & industri pakan lokal terpadu',
    strengths: [
      'Jagung Quality Protein Maize (QPM): kadar protein berkualitas lisin & triptofan hampir 2× jagung biasa.',
      'Sangat baik untuk bahan baku pakan unggas mandiri maupun pangan olahan bergizi (MPASI/tepung jagung).',
      'Benih dapat diperbanyak secara OPV oleh penangkar desa.',
    ],
    weaknesses: [
      'Harus ditanam terisolasi jarak/waktu dari varietas bukan-QPM agar kadar lisin tidak turun akibat silang luar.',
      'Agak peka penyakit bulai bila ditanam rapat saat musim puncak hujan.',
    ],
  },
  {
    code: 'SRIKANDI_PUTIH_1',
    name: 'Srikandi Putih-1 (QPM Putih)',
    producer: 'Balitsereal Kementan RI',
    category: 'komposit',
    harvestDaysRange: '105–110 HST',
    potentialTonHa: 8.1,
    potentialLabel: 'Potensi 8,1 ton/ha pipilan putih (Pangan/Nasi Jagung)',
    doseMultiplier: 0.78,
    splitsRecommended: 2,
    recommendedLand: 'Wilayah pangan pokok jagung (Madura, Gorontalo, NTT, Sulawesi Tenggara)',
    strengths: [
      'Warna biji putih mutiara tinggi protein lisin/triptofan untuk beras jagung, marning, dan tepung bebas gluten.',
      'Batang kokoh, tahan rebah, dan dapat diperbanyak mandiri secara OPV.',
      'Toleran penyakit karat daun serta bercak daun.',
    ],
    weaknesses: [
      'Harga jual di pabrik pakan besar kadang lebih rendah dibanding jagung biji kuning/oranye.',
      'Perlu isolasi jarak ~200 m dari jagung kuning agar warna biji tidak tercampur xenia kuning.',
    ],
  },
  {
    code: 'BISMA',
    name: 'Bisma (Komposit / OPV)',
    producer: 'Balitsereal Kementan RI',
    category: 'komposit',
    harvestDaysRange: '96 HST',
    potentialTonHa: 7.5,
    potentialLabel: 'Potensi 7,5 ton/ha pipilan 14% KA',
    doseMultiplier: 0.76,
    splitsRecommended: 2,
    recommendedLand: 'Tegalan lahan kering & dataran rendah–menengah swadaya',
    strengths: [
      'Adaptasi luas, tahan rebah, dan toleran penyakit bulai pada skala komposit.',
      'Cocok untuk benih sumber petani penangkar swadaya dengan biaya produksi rendah.',
    ],
    weaknesses: [
      'Produktivitas jauh di bawah hibrida jika ditanam di sawah irigasi berpupuk tinggi.',
      'Keseragaman tinggi tongkol bervariasi dibanding galur F1.',
    ],
  },

  // === JAGUNG MANIS (SWEET CORN) ===
  {
    code: 'BONANZA_F1',
    name: 'Bonanza F1 (Jagung Manis)',
    producer: 'PT East West Seed Indonesia (Cap Panah Merah)',
    category: 'jagung_manis',
    harvestDaysRange: '70–75 HST',
    potentialTonHa: 15.0,
    potentialLabel: 'Potensi 14–16 ton/ha tongkol segar berkelobot',
    doseMultiplier: 0.85,
    splitsRecommended: 3,
    recommendedLand: 'Dataran rendah–menengah (50–700 m dpl) berdrainase baik & dekat pasar segar',
    strengths: [
      'Standar pasar jagung manis Indonesia: bobot tongkol besar (320–400 g), rasa manis renyah (~13–14° Brix).',
      'Toleran terhadap bulai, hawar daun, dan tahan penyimpanan tongkol segar selama distribusi pasar.',
      'Kelobot hijau segar menutup penuh ujung tongkol, nilai jual tinggi di pengepul.',
    ],
    weaknesses: [
      'Sangat peka terhadap kekeringan di fase pengisian biji (50–68 HST) yang membuat biji keriput dan kurang manis.',
      'Wajib dipanen tepat waktu (70–75 HST); terlambat 5 hari rasa manis turun cepat jadi berpati.',
    ],
  },
  {
    code: 'TALENTA_F1',
    name: 'Talenta F1 (Jagung Manis)',
    producer: 'PT East West Seed Indonesia (Cap Panah Merah)',
    category: 'jagung_manis',
    harvestDaysRange: '70–74 HST',
    potentialTonHa: 14.5,
    potentialLabel: 'Potensi 13–15 ton/ha tongkol segar berkelobot',
    doseMultiplier: 0.85,
    splitsRecommended: 3,
    recommendedLand: 'Dataran rendah–menengah dengan pemupukan berimbang & air memadai',
    strengths: [
      'Rasa sangat manis (>13° Brix) dengan tekstur biji tipis lembut yang digemari konsumen jagung rebus/bakar.',
      'Ukuran tongkol seragam (grade A tinggi) dan vigor vegetatif awal kuat.',
      'Cukup tahan terhadap karat daun.',
    ],
    weaknesses: [
      'Kurang toleran genangan air dan rentan penyakit bulai pada musim puncak hujan jika tanpa seed treatment.',
      'Memerlukan pupuk Kalium & Boron cukup agar baris biji penuh sampai ujung.',
    ],
  },
  {
    code: 'PARAGON_F1',
    name: 'Paragon F1 (Jagung Manis)',
    producer: 'PT Agri Makmur Pertiwi (Benih Pertiwi)',
    category: 'jagung_manis',
    harvestDaysRange: '68–73 HST',
    potentialTonHa: 15.5,
    potentialLabel: 'Potensi 14–16 ton/ha tongkol segar berkelobot',
    doseMultiplier: 0.86,
    splitsRecommended: 3,
    recommendedLand: 'Dataran rendah–tinggi ringan dengan irigasi teratur',
    strengths: [
      'Tongkol besar berwarna kuning cerah mengkilat dengan persentase tongkol layak pasar tinggi.',
      'Tahan terhadap penyakit karat daun dan hawar daun, batang tegak kokoh.',
      'Umur panen relatif genjah (mulai ~68 HST di dataran rendah).',
    ],
    weaknesses: [
      'Rentan serangan ulat tongkol (Helicoverpa) di fase keluar rambut tongkol jika tanpa monitoring PHT.',
      'Tidak tahan kekeringan ekstrem tanpa irigasi.',
    ],
  },
  {
    code: 'SECADA_F1',
    name: 'Secada F1 (Jagung Manis)',
    producer: 'PT East West Seed Indonesia (Cap Panah Merah)',
    category: 'jagung_manis',
    harvestDaysRange: '68–72 HST',
    potentialTonHa: 14.0,
    potentialLabel: 'Potensi 13–15 ton/ha tongkol segar',
    doseMultiplier: 0.84,
    splitsRecommended: 3,
    recommendedLand: 'Dataran rendah panas & lahan bekas sawah terawat',
    strengths: [
      'Sangat tahan penyakit bulai (DM resistant) dibanding rata-rata jagung manis konvensional.',
      'Pertumbuhan sangat seragam dengan rasa manis renyah disukai pedagang jagung manis harian.',
    ],
    weaknesses: [
      'Ukuran diameter tongkol sedikit lebih kecil dibanding Bonanza saat dosis pupuk minimal.',
      'Masa simpan pascapanen di suhu ruang singkat (<3 hari bila tidak didinginkan).',
    ],
  },

  // === JAGUNG PULUT / KETAN (WAXY CORN) ===
  {
    code: 'PULUT_URI_1',
    name: 'Pulut URI-1 (VUB Ketan)',
    producer: 'Balitsereal Kementan RI',
    category: 'jagung_pulut',
    harvestDaysRange: '70 HST (rebus) / 88 HST (kering)',
    potentialTonHa: 8.9,
    potentialLabel: 'Potensi 8,9 ton/ha (pulen tinggi amilopektin ~90%)',
    doseMultiplier: 0.82,
    splitsRecommended: 2,
    recommendedLand: 'Lahan kering tadah hujan, tegalan dataran rendah–menengah (Sulawesi, Jawa, Nusa Tenggara)',
    strengths: [
      'Tekstur biji sangat pulen, lengket, dan gurih khas jagung ketan (kadar amilopektin >90%).',
      'Agak tahan penyakit bulai dengan perakaran kokoh serta batang tegak tahan rebah.',
      'Dapat dipanen rebus muda (~68–72 HST) ataupun kering (~85–90 HST) untuk keripik/emping jagung.',
    ],
    weaknesses: [
      'Bila ditanam berdampingan dekat jagung kuning/manis tanpa jarak isolasi (~150 m), efek silang xenia mengubah biji jadi keras/tidak pulen.',
      'Ukuran tongkol lebih ramping daripada hibrida pakan ternak.',
    ],
  },
  {
    code: 'PULUT_URI_2',
    name: 'Pulut URI-2 (VUB Ketan)',
    producer: 'Balitsereal Kementan RI',
    category: 'jagung_pulut',
    harvestDaysRange: '70–75 HST (segar) / 90 HST (kering)',
    potentialTonHa: 9.2,
    potentialLabel: 'Potensi 9,2 ton/ha tongkol pulut',
    doseMultiplier: 0.82,
    splitsRecommended: 2,
    recommendedLand: 'Lahan kering dataran rendah hingga sedang',
    strengths: [
      'Potensi hasil lebih tinggi dibanding Pulut URI-1 dengan pengisian baris biji lebih rapat.',
      'Tekstur tetap empuk dan pulen meski setelah dingin pasca-perebusan.',
    ],
    weaknesses: [
      'Wajib isolasi waktu tanam/jarak dari jagung biasa (xenia guard) agar sifat ketan murni terjaga.',
      'Perlu pemupukan dasar P dan K tepat agar biji pangkal terisi penuh.',
    ],
  },
  {
    code: 'KUMALA_F1',
    name: 'Kumala F1 (Jagung Pulut Manis)',
    producer: 'PT East West Seed Indonesia (Cap Panah Merah)',
    category: 'jagung_pulut',
    harvestDaysRange: '63–66 HST',
    potentialTonHa: 11.5,
    potentialLabel: 'Potensi 10–12 ton/ha tongkol segar putih-pulen',
    doseMultiplier: 0.85,
    splitsRecommended: 3,
    recommendedLand: 'Lahan intensif sayur/hortikultura dataran rendah–menengah dekat pasar kuliner',
    strengths: [
      'Genjah ekstrem (panen 63–65 HST) sehingga perputaran modal cepat.',
      'Menggabungkan tekstur pulen lengket jagung ketan dengan rasa manis lembut (±10–11° Brix) dan warna biji putih bersih.',
      'Permintaan pasar kuliner/supermarket tinggi dengan harga jual tongkol premium.',
    ],
    weaknesses: [
      'Jendela panen segar sangat sempit (hanya 3–4 hari pada 63–66 HST); lewat sedikit rasa manis hilang.',
      'Peka terhadap genangan dan cekaman kekeringan saat fase R1–R2.',
    ],
  },
  {
    code: 'RASUNA_F1',
    name: 'Rasuna / Pulut Hibrida Ungu–Putih Lokal',
    producer: 'Produsen Hortikultura Nasional / Kemitraan Daerah',
    category: 'jagung_pulut',
    harvestDaysRange: '64–70 HST',
    potentialTonHa: 10.5,
    potentialLabel: 'Potensi 9,5–11 ton/ha tongkol segar pulen',
    doseMultiplier: 0.84,
    splitsRecommended: 3,
    recommendedLand: 'Lahan tegalan subur & pekarangan komersial dataran rendah–menengah',
    strengths: [
      'Tekstur biji pulen gurih dengan tampilan tongkol menarik dan cocok untuk konsumsi rebus.',
      'Umur panen cepat dan daya adaptasi baik pada pertanaman polikultur.',
    ],
    weaknesses: [
      'Peka penyakit bulai pada kelembapan tinggi bila tidak memakai perlakuan benih.',
      'Daya simpan tongkol segar terbatas, harus segera dipasarkan setelah petik.',
    ],
  },
];

export function getVarietyCatalogItem(
  varietyCode?: string,
  fallbackCategory: SeedVarietyType = 'hibrida'
): CornVarietyCatalogItem {
  if (varietyCode) {
    const exact = CORN_VARIETY_CATALOG.find((item) => item.code === varietyCode);
    if (exact) return exact;
  }
  const byCategory = CORN_VARIETY_CATALOG.find((item) => item.category === fallbackCategory);
  return byCategory ?? CORN_VARIETY_CATALOG[0];
}

export interface CompoundFormulaSpec {
  id: CompoundFormulaOption;
  label: string;
  shortLabel: string;
  subsidyStatus: 'SUBSIDI' | 'NON_SUBSIDI';
  subsidyBadge: string;
  subsidyNote: string;
  description: string;
  granuleColor: string;
  sackWeightKg: number;
  estimatedPricePerKgIdr: number;
  nRatio: number;
  pRatio: number;
  kRatio: number;
  sRatio: number;
  znRatio: number;
}

export const COMPOUND_FORMULA_SPECS: Record<CompoundFormulaOption, CompoundFormulaSpec> = {
  NPK_PHONSKA_15_10_12: {
    id: 'NPK_PHONSKA_15_10_12',
    label: 'NPK Phonska Subsidi (15-10-12 + 10% S)',
    shortLabel: 'NPK Phonska 15-10-12 (Subsidi)',
    subsidyStatus: 'SUBSIDI',
    subsidyBadge: 'Pupuk Bersubsidi Pemerintah (e-RDKK)',
    subsidyNote:
      'YA — NPK Phonska 15-10-12 + 10% S (granul merah muda, 50 kg) merupakan pupuk majemuk bersubsidi pemerintah Kementan/Petrokimia Gresik. Kandungan resmi terverifikasi: 15% N · 10% P₂O₅ · 12% K₂O · 10% S.',
    description:
      'Standar utama program Kementan/Balitsereal untuk jagung; mengandung 10% Sulfur untuk mencegah daun muda menguning.',
    granuleColor: 'Merah muda (pink)',
    sackWeightKg: 50,
    estimatedPricePerKgIdr: 2300,
    nRatio: 0.15,
    pRatio: 0.1,
    kRatio: 0.12,
    sRatio: 0.1,
    znRatio: 0,
  },
  NPK_PHONSKA_PLUS_15_15_15: {
    id: 'NPK_PHONSKA_PLUS_15_15_15',
    label: 'NPK Phonska Plus Non-Subsidi (15-15-15 + 9% S + 0,2% Zn)',
    shortLabel: 'NPK Phonska Plus 15-15-15+Zn',
    subsidyStatus: 'NON_SUBSIDI',
    subsidyBadge: 'Non-Subsidi · Diperkaya Sulfur & Zink',
    subsidyNote:
      'NPK Phonska Plus adalah varian NON-SUBSIDI (granul putih, kemasan 25 kg) dengan formula seimbang 15-15-15 + 9% S + 2.000 ppm (0,2%) Zn.',
    description:
      'Alternatif ideal saat kuota Phonska subsidi habis atau di tanah defisien Seng (Zn): mengandung 9% Sulfur dan 0,2% Zn untuk menekan klorosis pita putih.',
    granuleColor: 'Putih (natural white)',
    sackWeightKg: 25,
    estimatedPricePerKgIdr: 10500,
    nRatio: 0.15,
    pRatio: 0.15,
    kRatio: 0.15,
    sRatio: 0.09,
    znRatio: 0.002,
  },
  NPK_15_15_15: {
    id: 'NPK_15_15_15',
    label: 'NPK 15-15-15 Komersial (Seimbang Non-Subsidi)',
    shortLabel: 'NPK 15-15-15',
    subsidyStatus: 'NON_SUBSIDI',
    subsidyBadge: 'Non-Subsidi · Seimbang Tanpa S/Zn',
    subsidyNote:
      'NPK 15-15-15 komersial umum (seperti Kebomas) berstatus non-subsidi dengan 15% N, 15% P₂O₅, 15% K₂O (umumnya tanpa jaminan S & Zn tinggi).',
    description:
      'Cocok untuk pupuk Dasar jagung di tanah status P rendah–sedang sebelum top-up Urea pada Susulan I & II.',
    granuleColor: 'Merah kecokelatan / abu',
    sackWeightKg: 50,
    estimatedPricePerKgIdr: 8800,
    nRatio: 0.15,
    pRatio: 0.15,
    kRatio: 0.15,
    sRatio: 0,
    znRatio: 0,
  },
  NPK_16_16_16: {
    id: 'NPK_16_16_16',
    label: 'NPK 16-16-16 (Mutiara / Larut Cepat Non-Subsidi)',
    shortLabel: 'NPK 16-16-16',
    subsidyStatus: 'NON_SUBSIDI',
    subsidyBadge: 'Non-Subsidi · Konsentrasi Tinggi',
    subsidyNote:
      'NPK 16-16-16 (seperti Mutiara) adalah pupuk komersial non-subsidi berkepekatan tinggi (16% N, 16% P₂O₅, 16% K₂O, umumnya tanpa Sulfur signifikan).',
    description:
      'Alternatif kios pekat & cepat larut untuk lahan kering; tetap dikunci oleh unsur pembatas agar bebas overdosis P/K.',
    granuleColor: 'Biru muda (granul prill)',
    sackWeightKg: 50,
    estimatedPricePerKgIdr: 14500,
    nRatio: 0.16,
    pRatio: 0.16,
    kRatio: 0.16,
    sRatio: 0,
    znRatio: 0,
  },
};

export type ExpertPhaseCode =
  | 'PRA_TANAM'
  | 'V1_V5'
  | 'V6_VT'
  | 'R1_R3'
  | 'R4_R6';

export type ExpertSlopeKind = 'datar_irigasi' | 'kering_tadah_hujan' | 'berpasir_lereng' | 'pasang_surut';
export type PutkStatus = 'rendah' | 'sedang' | 'tinggi';
export type PhosphateSource = 'SP36' | 'TSP';

export interface CornGrowthStageRow {
  phase: ExpertPhaseCode;
  hstRange: string;
  stageName: string;
  physiologicalFocus: string;
  nutrientPriority: string;
  targetMoisturePct?: number;
}

export const CORN_GROWTH_STAGE_STANDARDS: CornGrowthStageRow[] = [
  {
    phase: 'PRA_TANAM',
    hstRange: '0 HST (Saat Tanam)',
    stageName: 'Pra-Tanam & Perkecambahan',
    physiologicalFocus: 'Pengolahan tanah / TOT, perlakuan benih anti-bulai, pertumbuhan akar primer.',
    nutrientPriority: '100% SP-36 / NPK Dasar + 50% KCl + 25–35% N awal + Dolomit (2–3 minggu pra-tanam jika masam).',
  },
  {
    phase: 'V1_V5',
    hstRange: '1–20 HST (Fase Awal)',
    stageName: 'Vegetatif Awal (1–5 Daun Terbuka)',
    physiologicalFocus: 'Penentuan jumlah baris biji potensial & pembentukan sistem perakaran sekunder.',
    nutrientPriority: 'Pastikan P & Zn tersedia; kendalikan gulma kritis & lalat bibit/FAW dini.',
  },
  {
    phase: 'V6_VT',
    hstRange: '21–50 HST (Vegetatif Cepat–Malai)',
    stageName: 'Vegetatif Cepat hingga Keluar Bunga Jantan',
    physiologicalFocus: 'Pemanjangan batang cepat & penentuan panjang tongkol/jumlah biji per baris (V8–V12).',
    nutrientPriority: 'Susulan I (21–25 HST): 40% Urea + sisa 50% KCl; Susulan II (35–42 HST) berdasar skor BWD.',
  },
  {
    phase: 'R1_R3',
    hstRange: '51–75 HST (Silking–Masak Susu)',
    stageName: 'Pembungaan (Rambut Tongkol) hingga Pengisian Biji',
    physiologicalFocus: 'Penyerbukan optimal, pencegahan kekeringan kritis, pemantauan Daun Tongkol (Ear Leaf).',
    nutrientPriority: 'Tidak dianjurkan aplikasi N tanah tinggi pasca-VT kecuali foliar darurat; fokus air & kontrol penggerek tongkol.',
  },
  {
    phase: 'R4_R6',
    hstRange: '76–115 HST (Masak Tepung–Masak Fisiologis)',
    stageName: 'Pematangan Biji & Persiapan Panen (Black Layer)',
    physiologicalFocus: 'Akumulasi pati penuh hingga muncul lapisan hitam di pangkal biji (R6) & pengeringan klobot.',
    nutrientPriority: 'Panen saat kadar air biji 22–28% lalu keringkan hingga 14% KA standar simpan/SNI.',
    targetMoisturePct: 14,
  },
];

// Matriks Dosis Hara Murni Balitsereal per Hektar (kg/ha/musim) untuk Hibrida Standar
export interface ExpertSeasonNutrientEntry {
  landClass: LandClass;
  landLabel: string;
  N: number;
  P2O5: number;
  K2O: number;
  MgO: number;
  S: number;
  Zn: number;
  targetDryGrainTonHa: number;
}

export const EXPERT_CORN_NUTRIENT_MATRIX: Record<LandClass, ExpertSeasonNutrientEntry> = {
  S1: {
    landClass: 'S1',
    landLabel: 'Lahan Aluvial Subur / Irigasi Teknis',
    N: 160,
    P2O5: 72,
    K2O: 60,
    MgO: 18,
    S: 15,
    Zn: 2,
    targetDryGrainTonHa: 10.5,
  },
  S2: {
    landClass: 'S2',
    landLabel: 'Lahan Kering Masam / PMK / Tadah Hujan',
    N: 184,
    P2O5: 90,
    K2O: 90,
    MgO: 54,
    S: 20,
    Zn: 3.5,
    targetDryGrainTonHa: 8.8,
  },
  S3: {
    landClass: 'S3',
    landLabel: 'Lahan Berpasir / Berbukit (>15°) / Marginal',
    N: 195,
    P2O5: 90,
    K2O: 105,
    MgO: 72,
    S: 25,
    Zn: 4.5,
    targetDryGrainTonHa: 7.2,
  },
  PASANG_SURUT: {
    landClass: 'PASANG_SURUT',
    landLabel: 'Lahan Pasang Surut / Rawa Lebak / Gambut Dangkal',
    N: 150,
    P2O5: 90,
    K2O: 120,
    MgO: 90,
    S: 18,
    Zn: 5.5,
    targetDryGrainTonHa: 7.8,
  },
};

export interface SplitScheduleTemplate {
  splits: 2 | 3;
  label: string;
  stages: Array<{
    stageCode: SimpleStageCode;
    title: string;
    hstWindow: string;
    ureaShare: number;
    pShare: number;
    kShare: number;
    dolomitShare: number;
    znShare: number;
    notes: string;
  }>;
}

export const CORN_SPLIT_TEMPLATES: Record<'2_SPLITS' | '3_SPLITS', SplitScheduleTemplate> = {
  '2_SPLITS': {
    splits: 2,
    label: '2× Pemupukan (Dasar 0–7 HST + Susulan 25–30 HST)',
    stages: [
      {
        stageCode: 'PRA_TANAM_DASAR',
        title: 'Pemupukan Dasar (0–7 HST)',
        hstWindow: '0–7 HST',
        ureaShare: 0.4,
        pShare: 1.0,
        kShare: 0.5,
        dolomitShare: 1.0,
        znShare: 1.0,
        notes: 'Tabur alur/tugal 5 cm di samping benih lalu tutup tanah; Dolomit diberikan 14–21 hari sebelum Urea bila pH < 5,5.',
      },
      {
        stageCode: 'SUSULAN_1_21_25_HST',
        title: 'Susulan Utama (25–30 HST + Bumbun)',
        hstWindow: '25–30 HST',
        ureaShare: 0.6,
        pShare: 0,
        kShare: 0.5,
        dolomitShare: 0,
        znShare: 0,
        notes: 'Aplikasi tugal 7–10 cm dari pangkal batang saat kondisi lembap lalu dibumbun.',
      },
    ],
  },
  '3_SPLITS': {
    splits: 3,
    label: '3× Pemupukan Balitsereal (Dasar + Susulan I + Susulan II + BWD)',
    stages: [
      {
        stageCode: 'PRA_TANAM_DASAR',
        title: 'Pemupukan Dasar (0–7 HST)',
        hstWindow: '0–7 HST',
        ureaShare: 0.25,
        pShare: 1.0,
        kShare: 0.5,
        dolomitShare: 1.0,
        znShare: 1.0,
        notes: 'Seluruh SP-36, ZnSO4, 50% KCl, dan 25% Urea awal; Dolomit dipisah jeda ≥21 hari dari Urea.',
      },
      {
        stageCode: 'SUSULAN_1_21_25_HST',
        title: 'Susulan I (21–25 HST — Pembentukan Tongkol)',
        hstWindow: '21–25 HST',
        ureaShare: 0.4,
        pShare: 0,
        kShare: 0.5,
        dolomitShare: 0,
        znShare: 0,
        notes: 'Aplikasi 40% Urea + sisa 50% KCl tugal 7 cm dari batang, kemudian tutup tanah / penyiangan gulma.',
      },
      {
        stageCode: 'SUSULAN_2_35_42_HST',
        title: 'Susulan II (35–42 HST — Cek BWD Jelang Berbunga)',
        hstWindow: '35–42 HST',
        ureaShare: 0.35,
        pShare: 0,
        kShare: 0,
        dolomitShare: 0,
        znShare: 0,
        notes: 'Pantau warna daun dengan Bagan Warna Daun (BWD): beri penuh jika skor < 4; hemat 25% jika skor ≥ 4,5.',
      },
    ],
  },
};

export interface PilotCornBenchmark {
  code: string;
  variety: 'Bisi-18 (Hibrida)' | 'NK212 (Hibrida)' | 'Nasa-29 (Balitsereal)' | 'Lamuru (Komposit)';
  typology: 'Dataran Irigasi (S1)' | 'Lahan Kering Masam (S2)' | 'Berpasir / Lereng (S3)' | 'Pasang Surut';
  landClass: LandClass;
  targetDryGrainTonHa: number;
  splits: 2 | 3;
  splitLabel: string;
  singleKgHa: { urea: number; sp36: number; kcl: number; dolomit: number; znso4: number };
  compoundKgHa: { phonska: number; ureaAdd: number; sp36Add: number; kclAdd: number };
}

export const PILOT_CORN_BENCHMARKS: PilotCornBenchmark[] = [
  {
    code: 'JG-01',
    variety: 'Bisi-18 (Hibrida)',
    typology: 'Dataran Irigasi (S1)',
    landClass: 'S1',
    targetDryGrainTonHa: 10.5,
    splits: 3,
    splitLabel: '3× (Dasar + 21 HST + 38 HST)',
    singleKgHa: { urea: 350, sp36: 200, kcl: 100, dolomit: 100, znso4: 10 },
    compoundKgHa: { phonska: 400, ureaAdd: 220, sp36Add: 90, kclAdd: 20 },
  },
  {
    code: 'JG-02',
    variety: 'Nasa-29 (Balitsereal)',
    typology: 'Lahan Kering Masam (S2)',
    landClass: 'S2',
    targetDryGrainTonHa: 9.2,
    splits: 3,
    splitLabel: '3× (Dasar + 21 HST + 40 HST)',
    singleKgHa: { urea: 400, sp36: 250, kcl: 150, dolomit: 300, znso4: 15 },
    compoundKgHa: { phonska: 450, ureaAdd: 253, sp36Add: 125, kclAdd: 60 },
  },
  {
    code: 'JG-03',
    variety: 'NK212 (Hibrida)',
    typology: 'Berpasir / Lereng (S3)',
    landClass: 'S3',
    targetDryGrainTonHa: 7.5,
    splits: 3,
    splitLabel: '3× (Anti-Leaching Ketat)',
    singleKgHa: { urea: 425, sp36: 250, kcl: 175, dolomit: 400, znso4: 20 },
    compoundKgHa: { phonska: 450, ureaAdd: 278, sp36Add: 125, kclAdd: 85 },
  },
  {
    code: 'JG-04',
    variety: 'Lamuru (Komposit)',
    typology: 'Lahan Kering Masam (S2)',
    landClass: 'S2',
    targetDryGrainTonHa: 6.5,
    splits: 2,
    splitLabel: '2× (Dasar + 25 HST)',
    singleKgHa: { urea: 300, sp36: 175, kcl: 100, dolomit: 250, znso4: 10 },
    compoundKgHa: { phonska: 300, ureaAdd: 202, sp36Add: 92, kclAdd: 40 },
  },
  {
    code: 'JG-05',
    variety: 'Nasa-29 (Balitsereal)',
    typology: 'Pasang Surut',
    landClass: 'PASANG_SURUT',
    targetDryGrainTonHa: 7.8,
    splits: 3,
    splitLabel: '3× (Tata Air Mikro + Split)',
    singleKgHa: { urea: 325, sp36: 250, kcl: 200, dolomit: 500, znso4: 25 },
    compoundKgHa: { phonska: 400, ureaAdd: 195, sp36Add: 139, kclAdd: 120 },
  },
];

export interface EvidenceChecklistItem {
  id: string;
  label: string;
  weight: number;
}

export const EXPERT_EVIDENCE_ITEMS: EvidenceChecklistItem[] = [
  { id: 'putk_soil_test', label: 'Uji Tanah PUTK (pH, status P & K lahan jagung) terverifikasi', weight: 25 },
  { id: 'bwd_leaf_check', label: 'Pengamatan Bagan Warna Daun (BWD) fase V6–V10 tercatat', weight: 25 },
  { id: 'seed_cert_pop', label: 'Benih bersertifikat + jarak tanam & populasi aktual terukur', weight: 20 },
  { id: 'ear_leaf_r1', label: 'Uji Daun Tongkol (Ear Leaf saat Silking R1) atau riwayat 1 musim', weight: 15 },
  { id: 'organic_mulch_drain', label: 'Kredit bahan organik (pupuk kandang/jerami) & drainase tercatat', weight: 15 },
];

export const CORN_GUARDRAILS = {
  splitNitrogenRule:
    'Jangan menabur seluruh Urea di hari tanam! Pemupukan Nitrogen jagung wajib dibagi (2× atau 3×) untuk menekan pencucian nitrat dan volatilisasi.',
  weatherRule:
    'Tunda pemupukan tugal/tabur saat hujan deras berisiko limpasan atau tanah sangat kering kerontang (>10 hari tanpa hujan tanpa irigasi).',
  dolomitGapRule:
    'Dolomit/kapur pertanian wajib dijeda ≥ 21 hari dari Urea/ZA/NPK (cegah penguapan amonia) dan ≥ 14 hari dari SP-36/TSP (cegah fiksasi fosfat).',
  bwdSusulanRule:
    'Susulan II (35–42 HST) dikalibrasi oleh BWD: skor BWD < 3,5 butuh tambahan +15% Urea; skor ≥ 4,5 hemat 25% Urea agar batang tidak rebah.',
  hypothesisNotice:
    'Rekomendasi Kerja Awal — Sesuaikan dengan uji PUTK, skor BWD (21–35 HST), dan target panen pipilan kering 14% KA.',
} as const;
