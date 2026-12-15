export type HaraNutrientId = 'N' | 'P' | 'K' | 'Mg' | 'S' | 'Zn' | 'B';

export type OptConditionId =
  | 'faw_ulat_grayak'
  | 'bulai'
  | 'penggerek_batang'
  | 'penggerek_tongkol'
  | 'hawar_daun'
  | 'karat_daun'
  | 'bercak_daun'
  | 'busuk_batang_tongkol'
  | 'lalat_bibit'
  | 'kutu_wereng'
  | 'tikus';

export type CornDiagnosticDiagramId =
  | 'hara_n'
  | 'hara_p'
  | 'hara_k'
  | 'hara_mg'
  | 'hara_s'
  | 'hara_zn'
  | 'hara_b'
  | 'opt_faw'
  | 'opt_bulai'
  | 'opt_penggerek_batang'
  | 'opt_penggerek_tongkol'
  | 'opt_hawar'
  | 'opt_karat'
  | 'opt_bercak'
  | 'opt_busuk_batang_tongkol'
  | 'opt_lalat_bibit'
  | 'opt_kutu_wereng'
  | 'opt_tikus'
  | 'validasi_jagung';

export interface DiagnosticCheckItem {
  t: string;
  w: number;
  confirm?: boolean;
  red?: boolean;
  expert?: boolean;
}

export interface HaraDiagnosisProtocol {
  id: HaraNutrientId;
  name: string;
  img?: string;
  imgPositionClass?: string;
  diagramId: CornDiagnosticDiagramId;
  position: string;
  mobility: string;
  sign: string;
  diff: string;
  action: string;
  critical: string;
  sampling: string;
  treatmentConfirmationRequired: boolean;
  expertExtra: string;
  checks: DiagnosticCheckItem[];
}

export interface OptDiagnosisProtocol {
  id: OptConditionId;
  name: string;
  cat: 'Hama' | 'Penyakit' | 'Vertebrata';
  part: string;
  img?: string;
  imgPositionClass?: string;
  diagramId: CornDiagnosticDiagramId;
  minSimple: number;
  minExpert: number;
  requiredAny: number[];
  diff: string;
  action: string;
  chem: string;
  notes: string;
  checks: DiagnosticCheckItem[];
}

export interface ChemicalProductOption {
  tradeNames: string;
  alternativeBrands?: string[];
  activeIngredient: string;
  resistanceGroup: string;
  simpleCategory?: string;
  applicationMethod?:
    | 'Semprot Daun'
    | 'Tabur / Tugal Tanah'
    | 'Balut Benih'
    | 'Tabur Pucuk'
    | 'Kocor Pangkal'
    | 'Umpan Padat';
  dosePerLiter: string;
  dosePerTank16L: string;
  practicalMeasure: string;
  applicationSchedule: string;
  calculatorPreset?: {
    doseMode: 'per_liter' | 'per_ha';
    doseValue: number;
    unit: 'ml' | 'gram';
    label: string;
  };
}

export interface HamaTreatmentCard {
  optId: OptConditionId;
  name: string;
  badge: string;
  threshold: string;
  firstAction: string;
  bio: string;
  chem: string;
  rotation: string;
  safety: string;
  chemicalOptions: ChemicalProductOption[];
}

export interface FoliarNutritionGuideItem {
  category: string;
  examples: string;
  role: string;
  doseAndPractical: string;
  bestTiming: string;
}

export interface FoliarNutritionGuide {
  summaryVerdict: string;
  coreFunction: string;
  whenRecommended: string[];
  whenNotNeeded: string[];
  applicationRules: string[];
  categories: FoliarNutritionGuideItem[];
}

export interface EarLeafProtocolItem {
  title: string;
  detail: string;
  expertOnly?: boolean;
}

export interface FiveStepStepItem {
  stepNumber: number;
  title: string;
  detail: string;
  photoHint: string;
}

export interface ReferenceItem {
  source: string;
  year: string;
  topic: string;
}

export const HARA_DIAGNOSIS_DATA: Record<HaraNutrientId, HaraDiagnosisProtocol> = {
  N: {
    id: 'N',
    name: 'Nitrogen (N)',
    img: '/assets/jagung/corn_def_nitrogen.jpg',
    diagramId: 'hara_n',
    position: 'Daun tua paling bawah dulu yang menguning, lalu merambat naik.',
    mobility: 'Hara mobil di tanaman; N dialihkan dari daun bawah ke pucuk dan pengisian tongkol.',
    sign: 'Daun bawah menguning membentuk huruf "V" mulai dari ujung daun mengikuti tulang daun bagian tengah.',
    diff: 'Bukan kurang Kalium (Kalium menguning di pinggir daun, bukan di tengah berbentuk V) dan bukan kurang Belerang (Belerang menguning di pucuk daun muda atas).',
    action: 'Jika umur jagung masih 21–42 hari, tambahkan Urea dengan cara ditugal 5–7 cm dari batang lalu ditutup tanah. Bila sudah keluar bunga, jangan buru-buru tambah Urea ke tanah—cukup jaga pengairan.',
    critical: 'Tanda penting: warna daun pucat pada umur 21–42 hari (skor BWD di bawah 3,5).',
    sampling: 'Ukur BWD pada daun termuda yang membuka sempurna (sebelum keluar malai) atau uji Daun Tongkol saat 50% rambut tongkol keluar (R1).',
    treatmentConfirmationRequired: true,
    expertExtra: 'Jika skor BWD ≥ 4,5 (hijau pekat), tahan pemupukan N tambahan agar batang tidak sukulen dan mudah rebah atau terserang hawar daun.',
    checks: [
      { t: 'Daun paling bawah (daun tua) menguning duluan, sedangkan pucuk atas masih lebih hijau', w: 2 },
      { t: 'Warna kuning membentuk huruf "V" dari ujung daun mengikuti tulang tengah daun', w: 2, confirm: true },
      { t: 'Tanaman belum mendapat pupuk Urea susulan tepat waktu (atau daun tampak pucat)', w: 2, confirm: true },
      { t: 'Pinggir daun masih utuh (tidak kering gosong di pinggir luarnya)', w: 1 },
      { t: 'HATI-HATI · Terjadi setelah lahan tergenang hujan lebih dari 4 hari', w: 3, red: true },
      { t: 'HATI-HATI · Warna kuning pucat justru dimulai dari daun muda paling atas (kemungkinan kurang Belerang)', w: 2, red: true },
      { t: 'PAKAR · Daun Tongkol saat R1 menunjukkan N < 2,8% atau riwayat pencucian N berat di tanah pasir', w: 2, expert: true, confirm: true },
    ],
  },
  P: {
    id: 'P',
    name: 'Fosfor (P)',
    img: '/assets/jagung/corn_def_phosphorus_k.jpg',
    diagramId: 'hara_p',
    position: 'Daun bawah dan pangkal batang saat jagung masih kecil (umur 1–4 minggu).',
    mobility: 'Mobil; kekurangan berat terjadi pada fase awal saat suhu tanah dingin atau pH sangat masam.',
    sign: 'Pinggir dan daun bawah berubah warna menjadi ungu kemerahan, disertai tanaman tumbuh lambat atau kerdil.',
    diff: 'Bedakan dengan jenis bibit tertentu yang pangkal batangnya memang agak merah sejak awal tapi tanamannya tetap tumbuh subur normal.',
    action: 'Berikan pupuk SP-36, TSP, atau NPK di awal tanam (umur 0–7 hari) dekat lubang tanam. Bila tanah sangat masam, taburkan kapur Dolomit 2–3 minggu sebelum tanam agar pupuk Fosfor bisa diserap akar.',
    critical: 'Paling sering muncul saat bibit masih kecil (umur 7–28 hari) di tanah masam atau dingin.',
    sampling: 'Cek uji PUTK status P tanah pra-tanam dan amati fase V2–V6 sebelum tinggi tanaman > 50 cm.',
    treatmentConfirmationRequired: true,
    expertExtra: 'Pada tanah masam pH < 5,0, penambahan SP-36 tanpa pengapuran Dolomit akan cepat terfiksasi Al³⁺/Fe³⁺.',
    checks: [
      { t: 'Daun bagian bawah atau pangkal batang berwarna ungu kemerahan saat masih kecil', w: 2, confirm: true },
      { t: 'Pertumbuhan jagung lambat, batang kurus, dan akar terlihat sedikit', w: 2 },
      { t: 'Belum diberi pupuk SP-36, TSP, atau NPK saat pupuk dasar (umur 0–7 hari)', w: 2, confirm: true },
      { t: 'Tanah terasa masam, lengket, atau cuaca sangat dingin/lembap di awal tanam', w: 1 },
      { t: 'HATI-HATI · Warna ungu tipis hanya di pangkal batang tapi tanaman tetap tumbuh subur dan tinggi normal', w: 3, red: true },
      { t: 'PAKAR · Hasil PUTK menunjukkan status P Rendah atau Daun Tongkol < 0,25% P', w: 2, expert: true, confirm: true },
    ],
  },
  K: {
    id: 'K',
    name: 'Kalium (K)',
    img: '/assets/aistudio/Gemini_Generated_Image_z5rfr0z5rfr0z5rf_847dc4aa.jpeg',
    imgPositionClass: 'object-[50%_82%]',
    diagramId: 'hara_k',
    position: 'Daun tua bagian bawah, lalu naik ke atas saat mulai isi tongkol.',
    mobility: 'Hara sangat mobil; sangat menentukan kekuatan batang (tahan rebah) dan pengisian ujung tongkol.',
    sign: 'Pinggir daun bawah menguning lalu kering kecokelatan seperti terbakar, sedangkan bagian tengah daun masih hijau.',
    diff: 'Bukan kurang Nitrogen (Nitrogen menguning di tengah daun berbentuk V) dan bukan penyakit Hawar Daun (Hawar bercaknya memanjang di tengah daun seperti cerutu).',
    action: 'Berikan pupuk KCl atau NPK pada pupuk dasar dan susulan pertama (umur 21–25 hari). Sebaiknya jerami jagung bekas panen tidak dibakar, melainkan dijadikan penutup tanah karena kaya Kalium.',
    critical: 'Dampak utama bila dibiarkan: batang mudah roboh tertiup angin dan ujung tongkol banyak ompong.',
    sampling: 'Cek tepi daun bawah mulai V6–R1 dan periksa ujung tongkol apakah biji gagal terisi hingga ujung.',
    treatmentConfirmationRequired: true,
    expertExtra: 'Uji PUTK K Rendah sering memicu batang rebah (stalk lodging) dan serangan busuk batang Fusarium di fase pengisian biji.',
    checks: [
      { t: 'Pinggir daun tua menguning lalu mengering cokelat seperti terbakar', w: 2, confirm: true },
      { t: 'Bagian tengah di sekitar tulang daun masih hijau jelas', w: 2 },
      { t: 'Pupuk KCl/NPK belum cukup atau jerami jagung musim lalu dibakar/diangkut habis', w: 2, confirm: true },
      { t: 'Ujung tongkol sering tidak terisi penuh atau batang terasa gampang rebah', w: 1 },
      { t: 'HATI-HATI · Bercak abu-abu/cokelat memanjang justru muncul di tengah daun (lebih mirip penyakit Hawar Daun)', w: 2, red: true },
      { t: 'PAKAR · PUTK K Rendah atau analisis Daun Tongkol K < 1,80% saat Silking', w: 2, expert: true, confirm: true },
    ],
  },
  Mg: {
    id: 'Mg',
    name: 'Magnesium (Mg)',
    img: '/assets/aistudio/Gemini_Generated_Image_2yxwk02yxwk02yxw_f5f3c678.jpeg',
    diagramId: 'hara_mg',
    position: 'Daun tua bagian bawah.',
    mobility: 'Mobil; sering muncul pada tanah berpasir, lahan kering masam (PMK), atau lahan pasang surut.',
    sign: 'Muncul garis-garis kuning panjang di sela tulang daun tua, sementara tulang daunnya tetap hijau (tampak belang bergaris).',
    diff: 'Berbeda dengan kurang Seng (Seng belang lebar putih di pucuk daun muda) dan penyakit Bulai (Bulai ada tepung putih di balik daun pagi hari).',
    action: 'Taburkan kapur Dolomit sebelum tanam, atau semprot daun dengan Magnesium Sulfat (Garam Inggris Pertanian) bila gejala muncul di tengah musim. Beri jarak minimal 2–3 minggu dari Urea/SP-36.',
    critical: 'Sering muncul di tanah berpasir, tanah masam, atau kebun yang terlalu banyak KCl tanpa Dolomit.',
    sampling: 'Periksa daun tua di bawah tongkol pada fase V8–R1; cek pH tanah dengan PUTK.',
    treatmentConfirmationRequired: true,
    expertExtra: 'Jika rasio K/Mg daun tongkol > 11:1 atau pH < 5,2, prioritaskan Dolomit dibanding penambahan KCl.',
    checks: [
      { t: 'Garis-garis kuning panjang di sela tulang daun muncul duluan di daun bawah/tua', w: 2, confirm: true },
      { t: 'Tulang daun tetap hijau sehingga daun terlihat belang bergaris memanjang', w: 2 },
      { t: 'Lahan berpasir atau masam dan belum diberi kapur Dolomit sebelum tanam', w: 2, confirm: true },
      { t: 'HATI-HATI · Garis kuning-putih justru muncul di pucuk daun muda (lebih mirip kurang Seng atau penyakit Bulai)', w: 3, red: true },
      { t: 'PAKAR · pH PUTK < 5,2 atau kadar Mg Daun Tongkol < 0,20%', w: 2, expert: true, confirm: true },
    ],
  },
  S: {
    id: 'S',
    name: 'Belerang / Sulfur (S)',
    img: '/assets/aistudio/Gemini_Generated_Image_l694igl694igl694_7be97917.jpeg',
    imgPositionClass: 'object-[50%_28%]',
    diagramId: 'hara_s',
    position: 'Daun muda / pucuk paling atas.',
    mobility: 'Kurang mobil di tanaman; kekurangan S tampak lebih dulu di daun muda, berkebalikan dengan N.',
    sign: 'Seluruh daun muda di bagian pucuk atas berwarna kuning pucat merata, sedangkan daun tua bawah masih lebih hijau.',
    diff: 'Kebalikan dari kurang Nitrogen: Nitrogen menguningkan daun TUA bawah berbentuk huruf V; Belerang menguningkan daun MUDA pucuk atas secara merata.',
    action: 'Ganti sebagian Urea dengan pupuk ZA (mengandung 24% Belerang) atau NPK Phonska saat pemupukan susulan pertama (umur 21–25 hari). Bisa dibantu semprot MerokeMAG-S untuk pertolongan cepat.',
    critical: 'Sering terjadi di tanah berpasir atau kebun yang bertahun-tahun hanya memakai Urea murni tanpa ZA/Phonska.',
    sampling: 'Bandingkan warna daun paling atas (pucuk) dengan daun paling bawah.',
    treatmentConfirmationRequired: true,
    expertExtra: 'Daun Tongkol dengan rasio N:S > 18:1 mengonfirmasi defisiensi Sulfur meskipun skor N tampak cukup.',
    checks: [
      { t: 'Daun muda di pucuk atas kuning pucat merata, sedangkan daun bawah masih lebih hijau', w: 3, confirm: true },
      { t: 'Dalam 1–2 musim terakhir hanya memakai Urea murni (belum memakai ZA atau NPK Phonska)', w: 2, confirm: true },
      { t: 'Tanah berpasir, kurang pupuk kandang, atau baru saja turun hujan sangat deras', w: 1 },
      { t: 'HATI-HATI · Daun tua paling bawah jauh lebih kuning dibanding pucuk atas (berarti kurang Nitrogen)', w: 3, red: true },
      { t: 'PAKAR · Daun Tongkol S < 0,18% atau rasio N:S > 18:1', w: 2, expert: true, confirm: true },
    ],
  },
  Zn: {
    id: 'Zn',
    name: 'Seng / Zinc (Zn)',
    img: '/assets/aistudio/Gemini_Generated_Image_w28ynew28ynew28y_a331e30a.jpeg',
    diagramId: 'hara_zn',
    position: 'Pangkal daun muda di pucuk (umur 15–35 hari).',
    mobility: 'Rendah; sering muncul pada tanah berkapur pH tinggi (>7,0), tanah sawah bekas tergenang, atau lahan pasang surut/gambut.',
    sign: 'Ada belang/pita lebar putih-kekuningan di pangkal daun muda kanan-kiri tulang daun, pinggir daun masih hijau, dan ruas batang memendek.',
    diff: 'WAJIB dibedakan dari penyakit Bulai: pada Bulai ada tepung putih di balik daun saat pagi hari dan garis memanjang sampai ujung daun. Kurang Seng tidak ada tepung putih.',
    action: 'Semprot daun muda dengan pupuk Seng (ZnSO₄, Zintrac, atau MerokeVITAFLEX) pada pagi atau sore hari di umur 15–28 hari. Jangan dicampur langsung dengan kapur Dolomit.',
    critical: 'Sering muncul di sawah bekas padi yang habis tergenang, lahan rawa, atau tanah yang terlalu banyak kapur.',
    sampling: 'Periksa pangkal helaian daun muda yang baru membuka di whorl pada 15–30 HST dan balik daun di pagi hari.',
    treatmentConfirmationRequired: true,
    expertExtra: 'Jangan mencampur kering ZnSO₄ dengan Urea atau Dolomit; pada sawah tadah hujan bekas padi, perlakuan benih atau semprot Zn awal efektif.',
    checks: [
      { t: 'Ada belang lebar warna putih-kekuningan di pangkal daun muda, pinggir daun tetap hijau', w: 3, confirm: true },
      { t: 'Jarak antar daun di pucuk memendek sehingga tanaman terlihat agak kerdil', w: 2 },
      { t: 'Lahan bekas sawah tergenang, rawa/pasang surut, atau terlalu banyak kapur/Fosfat', w: 2, confirm: true },
      { t: 'HATI-HATI · Ada serbuk tepung putih di balik daun saat pagi hari (itu penyakit BULAI, harus segera dicabut!)', w: 4, red: true },
      { t: 'PAKAR · Kadar Zn Daun Tongkol < 18–20 ppm atau pH tanah > 7,0 dengan P tersedia sangat tinggi', w: 2, expert: true, confirm: true },
    ],
  },
  B: {
    id: 'B',
    name: 'Boron (B)',
    img: '/assets/jagung/corn_def_boron_fixed.jpg',
    diagramId: 'hara_b',
    position: 'Daun pucuk muda, bunga jantan, dan tongkol jagung.',
    mobility: 'Tidak mobil di floem; sangat rentan saat musim kemarau panjang di tanah berpasir.',
    sign: 'Daun pucuk kaku berkerut dengan bercak putih bening; saat berbuah, biji di tongkol banyak yang ompong/bolong terputus-putus.',
    diff: 'Bedakan tongkol ompong akibat kurang Boron dengan kekeringan hebat saat keluar rambut tongkol atau rambut tongkol dimakan ulat/belalang.',
    action: 'Semprot pupuk Boron dosis sangat tipis menjelang keluar bunga jantan (umur 40–50 hari). HATI-HATI: jangan sampai kebanyakan dosis karena Boron mudah membakar daun jagung.',
    critical: 'Dosis Boron harus sangat tipis! Kelebihan takaran sedikit saja bisa membuat pinggir daun terbakar.',
    sampling: 'Cek pucuk fase V5–V10 dan kondisi penyerbukan/baris biji tongkol fase R3–R5.',
    treatmentConfirmationRequired: true,
    expertExtra: 'Jika kekeringan terjadi tepat saat rambut tongkol keluar (Silking R1), kelambatan penyerbukan tetap menyebabkan tongkol ompong walau Boron cukup.',
    checks: [
      { t: 'Daun muda di pucuk terasa kaku/berkerut dan ada bercak putih bening memanjang', w: 2 },
      { t: 'Tongkol jadi tapi banyak biji kosong/ompong di tengah barisan biji', w: 2, confirm: true },
      { t: 'Tanah berpasir dan sedang musim kemarau kering', w: 2, confirm: true },
      { t: 'HATI-HATI · Rambut tongkol terpotong ulat/belalang atau tanah sangat kering tepat saat keluar rambut tongkol', w: 3, red: true },
      { t: 'PAKAR · Analisis Daun Tongkol B < 5 ppm atau air irigasi/tanah rendah Boron', w: 2, expert: true, confirm: true },
    ],
  },
};

export const OPT_DIAGNOSIS_DATA: Record<OptConditionId, OptDiagnosisProtocol> = {
  faw_ulat_grayak: {
    id: 'faw_ulat_grayak',
    name: 'Ulat Grayak Jagung (Spodoptera frugiperda / FAW)',
    cat: 'Hama',
    part: 'Pucuk / Whorl & Daun Muda',
    img: '/assets/jagung/corn_opt_faw.jpg',
    diagramId: 'opt_faw',
    minSimple: 5,
    minExpert: 7,
    requiredAny: [0, 1],
    diff: 'Pembeda utama FAW dari penggerek batang biasa: pada segmen ekor (abdomen ke-8) terdapat 4 titik hitam membentuk bujur sangkar dan pola huruf "Y" terbalik di kepala larva, serta banyak kotoran basah seperti serbuk gergaji di pucuk.',
    action: 'Sensus cepat 20 tanaman contoh acak berbentuk huruf W. Jika serangan < 20% dan larva masih kecil (instar 1–2), aplikasikan semprot terarah ke corong pucuk menggunakan agens hayati (Bacillus thuringiensis / Metarhizium rileyi / virus SfNPV) atau perangkap feromon.',
    chem: 'Ambang ekonomi Balitsereal: ≥ 20% tanaman menunjukkan kerusakan pucuk aktif pada fase V2–V8 dengan larva hidup di whorl. Gunakan insektisida selektif berbahan aktif Emamectin benzoat, Spinetoram, atau Klorantraniliprol tepat ke dalam corong pucuk pada sore/pagi hari.',
    notes: 'Jangan menyemprot seluruh lahan jika serangan masih ringan; rotasi golongan IRAC (mis. Grup 5 → Grup 6 → Grup 28) untuk mencegah resistensi FAW.',
    checks: [
      { t: 'Lubang tembus simetris ("window pane" / lubang bergerigi kasar) pada daun yang baru membuka di pucuk', w: 2 },
      { t: 'Terdapat kotoran basah mirip serbuk gergaji di corong pucuk & larva dengan huruf Y terbalik di kepala / 4 titik persegi di ekor', w: 3 },
      { t: 'Ditemukan kelompok telur berbulu keabu-abuan di balik daun muda', w: 2 },
      { t: 'Persentase tanaman bergejala pucuk baru ≥ 20% dari 20 tanaman sampel', w: 2 },
      { t: 'PAKAR · Instar larva dominan ukuran 1–2 (panjang < 1,5 cm) di corong pucuk (waktu semprot paling efektif)', w: 2, expert: true },
    ],
  },
  bulai: {
    id: 'bulai',
    name: 'Penyakit Bulai Jagung (Peronosclerospora maydis / philippinensis)',
    cat: 'Penyakit',
    part: 'Pucuk & Seluruh Daun (Sistemik)',
    img: '/assets/jagung/corn_opt_bulai.jpg',
    diagramId: 'opt_bulai',
    minSimple: 5,
    minExpert: 7,
    requiredAny: [0, 1],
    diff: 'Bukan defisiensi Seng (Zn): Bulai memperlihatkan garis klorosis kuning-putih memanjang dari pangkal sampai ujung daun yang tegas dan lapisan tepung spora putih seperti beludru di bagian bawah daun saat pagi hari (pukul 05.00–07.00).',
    action: 'TIDAK ADA OBAT KURATIF untuk tanaman yang sudah terinfeksi sistemik! Segera cabut (roguing) dan musnahkan/benamkan tanaman terinfeksi jauh dari lahan agar spora tidak menulari tanaman sehat. Untuk tanaman sehat di sekitarnya saat musim berikutnya, wajib perlakuan benih (seed treatment).',
    chem: 'Pengendalian kimia bersifat PREVENTIF pada benih (seed treatment) sebelum tanam menggunakan Dimetomorf atau Metalaksil/Mefenoksam (periksa efektivitas resistensi lokal; utamakan varietas tahan bulai seperti Bisi-18 / Nasa-29 / Sukmaraga). Semprot daun setelah gejala muncul tidak menyembuhkan infeksi sistemik.',
    notes: 'Lakukan tanam serempak dalam 1 hamparan kelompok tani dan hindari menanam jagung berturut-turut tanpa jeda tanam di daerah endemik bulai.',
    checks: [
      { t: 'Garis klorosis kuning pucat hingga putih memanjang sejajar tulang daun dari pangkal ke ujung daun', w: 2 },
      { t: 'Terdapat lapisan tepung putih halus (konidia jamur) di permukaan bawah daun terutama pagi hari berkabut', w: 3 },
      { t: 'Tanaman tampak kerdil, daun lebih sempit/kaku, dan sering gagal membentuk tongkol berisi', w: 2 },
      { t: 'Benih ditanam tanpa seed treatment fungisida anti-bulai pada daerah lembap/endemis', w: 1 },
      { t: 'PAKAR · Infeksi sistemik muncul sejak 10–25 HST setelah periode embun malam berat', w: 2, expert: true },
    ],
  },
  penggerek_batang: {
    id: 'penggerek_batang',
    name: 'Penggerek Batang Jagung (Ostrinia furnacalis)',
    cat: 'Hama',
    part: 'Batang, Ruas, & Pangkal Malai',
    img: '/assets/aistudio/Gemini_Generated_Image_ccpoelccpoelccpo_056d7009.jpeg',
    diagramId: 'opt_penggerek_batang',
    minSimple: 5,
    minExpert: 7,
    requiredAny: [0, 1],
    diff: 'Berbeda dari FAW yang fokus di corong pucuk muda: Penggerek Batang menggerek bagian dalam ruas batang hingga muncul lubang gerekan disertai serbuk kotoran kering di ketiak daun, dan menyebabkan malai atau batang patah di fase V8–R1.',
    action: 'Potong dan musnahkan malai/pucuk yang mulai patah saat masih berisi larva. Konservasikan parasitoid telur Trichogramma evanescens atau taburkan butiran mikroba/granul di pucuk sebelum larva masuk ke dalam batang.',
    chem: 'Insektisida hanya efektif SEBELUM larva mengebor ke dalam batang (ambang ≥ 1 kelompok telur per 30 tanaman atau > 10% lubang daun awal menjelang keluar malai). Gunakan granul insektisida terukur ke pucuk atau golongan Diamida/Spinosin saat ulat masih makan daun luar.',
    notes: 'Membakar atau membenamkan tunggul batang tua pasca panen memutus siklus kepompong untuk musim berikutnya.',
    checks: [
      { t: 'Lubang gerekan bulat kecil pada ruas batang dengan serbuk kotoran keluar di ketiak pelepah', w: 3 },
      { t: 'Bunga jantan (malai) atau batang atas patah menggantung saat fase VT–R1', w: 2 },
      { t: 'Saat batang dibelah terlihat terowongan gerekan & ulat putih kotor berbintik halus', w: 3 },
      { t: 'PAKAR · Terlihat barisan lubang kecil sejajar ("shot holes") saat daun terbuka dan > 10% tanaman bergejala', w: 2, expert: true },
    ],
  },
  penggerek_tongkol: {
    id: 'penggerek_tongkol',
    name: 'Penggerek Tongkol (Helicoverpa armigera)',
    cat: 'Hama',
    part: 'Rambut & Ujung Tongkol (Fase R1–R4)',
    img: '/assets/aistudio/Gemini_Generated_Image_7o4cuo7o4cuo7o4c_ef1b6149.jpeg',
    diagramId: 'opt_penggerek_tongkol',
    minSimple: 5,
    minExpert: 7,
    requiredAny: [0, 1],
    diff: 'Ulat Helicoverpa memakan rambut tongkol (silk) saat R1 lalu masuk melalui ujung klobot merusak biji bagian atas tongkol; luka gerekan memicu infeksi sekunder jamur busuk tongkol Fusarium/Aspergillus.',
    action: 'Kutip manual ulat di ujung tongkol pada petak kecil atau aplikasikan agens hayati HaNPV / Bacillus thuringiensis saat rambut tongkol baru muncul (R1) sebelum ulat masuk ke dalam klobot.',
    chem: 'Ambang pengendalian: ≥ 10–15% tongkol terserang saat rambut tongkol masih segar (R1–R2). Penyemprotan setelah ulat masuk jauh di dalam klobot tongkol tidak efektif.',
    notes: 'Varietas dengan penutup klobot rapat hingga melewati ujung tongkol jauh lebih tahan terhadap penggerek tongkol.',
    checks: [
      { t: 'Rambut tongkol (silk) putus terpotong dan ujung klobot terdapat lubang masuk larva', w: 2 },
      { t: 'Biji di ujung tongkol rusak dimakan ulat hijau/kecokelatan bergaris samping dengan kotoran basah', w: 3 },
      { t: 'Ditemukan telur bulat kecil berwarna kuning-putih tunggal pada rambut tongkol segar (R1)', w: 2 },
      { t: 'PAKAR · Klobot ujung terbuka pendek sehingga ujung tongkol terpapar saat fase masak susu (R3)', w: 2, expert: true },
    ],
  },
  hawar_daun: {
    id: 'hawar_daun',
    name: 'Hawar Daun Turcicum / Northern Corn Leaf Blight (Exserohilum turcicum)',
    cat: 'Penyakit',
    part: 'Daun Bawah Naik ke Daun Tongkol',
    img: '/assets/jagung/corn_opt_hawar_karat.jpg',
    diagramId: 'opt_hawar',
    minSimple: 5,
    minExpert: 7,
    requiredAny: [0, 1],
    diff: 'Bercak besar berbentuk memanjang seperti cerutu (panjang 2,5–15 cm) berwarna abu-abu kehijauan lalu cokelat, berbeda dari Bercak Daun Bipolaris yang bercaknya kecil-lonjong (0,5–2 cm) dan Karat Daun berupa bintil serbuk oranye-cokelat.',
    action: 'Pangkas daun paling bawah yang sudah mengering parah agar sirkulasi udara membaik, jaga keseimbangan pupuk Kalium (KCl) dan hindari Urea berlebih, serta rotasi tanaman bukan famili rumputan setelah panen.',
    chem: 'Jika bercak sudah mulai naik ke level daun tepat di bawah tongkol pada fase pra-silking (V10–R1) dan kondisi berkabut lembap, aplikasikan fungisida berbahan aktif Azoksistrobin + Difenokonazol atau Mankozeb sesuai label (rotasi FRAC 3 + 11 / M03).',
    notes: 'Pengendalian paling penting adalah menjaga Daun Tongkol dan daun di atasnya tetap hijau bersih hingga R5 (pengisian biji penuh).',
    checks: [
      { t: 'Bercak memanjang besar mirip cerutu (2,5–15 cm) berwarna abu-abu kehijauan/cokelat pada daun', w: 3 },
      { t: 'Gejala mulai dari daun bagian bawah dan merambat naik ke daun tengah/daun tongkol', w: 2 },
      { t: 'Lingkungan berkabut, lembap, atau jarak tanam terlalu rapat', w: 2 },
      { t: 'PAKAR · Serangan mencapai daun di sekitar tongkol sebelum fase masak susu (R3)', w: 2, expert: true },
    ],
  },
  karat_daun: {
    id: 'karat_daun',
    name: 'Penyakit Karat Daun (Puccinia polysora / sorghi)',
    cat: 'Penyakit',
    part: 'Permukaan Daun Atas & Bawah',
    img: '/assets/aistudio/Gemini_Generated_Image_ud1zrqud1zrqud1z_799a4afc.jpeg',
    diagramId: 'opt_karat',
    minSimple: 5,
    minExpert: 7,
    requiredAny: [0],
    diff: 'Bintil-bintil kecil (pustul) menonjol yang bila disentuh meninggalkan serbuk spora berwarna kuning-oranye hingga cokelat karat di jari—tidak tampak pada defisiensi Kalium maupun hawar daun.',
    action: 'Gunakan varietas toleran karat daun dan perbaiki drainase agar kelembapan kebun tidak tinggi; pastikan kecukupan Kalium untuk memperkuat dinding sel daun.',
    chem: 'Semprot fungisida (golongan Triazol / Strobilurin atau Klorotalonil) hanya bila infeksi sedang–berat menyerang daun tengah ke atas sebelum fase R3 (masak susu).',
    notes: 'Infeksi karat daun yang muncul setelah fase R5 (biji mengeras) tidak ekonomis untuk disemprot fungisida.',
    checks: [
      { t: 'Terdapat bintil pustul menonjol berisi serbuk spora oranye/cokelat karat di permukaan daun', w: 3 },
      { t: 'Serbuk berwarna karat menempel di jari atau baju saat helaian daun diusap', w: 2 },
      { t: 'Daun cepat mengering sebelum waktunya pada fase pengisian tongkol (R1–R4)', w: 2 },
      { t: 'PAKAR · Infeksi menyebar luas (>25% luas Daun Tongkol) sebelum fase R3 pada varietas peka', w: 2, expert: true },
    ],
  },
  bercak_daun: {
    id: 'bercak_daun',
    name: 'Bercak Daun Maydis / Southern Corn Leaf Blight (Bipolaris maydis)',
    cat: 'Penyakit',
    part: 'Daun & Klobot Tongkol',
    img: '/assets/aistudio/Gemini_Generated_Image_gua1j4gua1j4gua1_c8ec30ef.jpeg',
    diagramId: 'opt_bercak',
    minSimple: 5,
    minExpert: 7,
    requiredAny: [0],
    diff: 'Bercak kecil-kecil sejajar tulang daun berbentuk lonjong/persegi panjang (0,5–2 cm) berwarna cokelat dengan tepi cokelat kemerahan lebih gelap; ukuran jauh lebih kecil dari Hawar Daun Turcicum.',
    action: 'Sanitasi sisa tanaman jagung terinfeksi pasca panen, hindari jarak tanam terlalu rapat, dan terapkan rotasi dengan tanaman kedelai/kacang-kacangan.',
    chem: 'Jika keparahan tinggi sebelum R2 dan cuaca hangat-lembap berkepanjangan, pertimbangkan fungisida golongan Azoksistrobin / Propikonazol / Mankozeb dengan rotasi FRAC.',
    notes: 'Sering meningkat pada lahan monokultur jagung tanpa pengolahan residu jerami yang baik.',
    checks: [
      { t: 'Banyak bercak kecil lonjong (0,5–2 cm) berwarna cokelat dengan tepi lebih gelap tersebar di daun', w: 3 },
      { t: 'Bercak dibatasi urat daun sejajar sehingga bentuknya agak persegi panjang memanjang', w: 2 },
      { t: 'Riwayat lahan ditanam jagung terus-menerus dengan sisa jerami menumpuk di permukaan', w: 2 },
      { t: 'PAKAR · Sebagian bercak mulai muncul pada klobot luar tongkol sebelum pengisian biji selesai', w: 2, expert: true },
    ],
  },
  busuk_batang_tongkol: {
    id: 'busuk_batang_tongkol',
    name: 'Busuk Batang & Busuk Tongkol (Fusarium / Diplodia / Gibberella)',
    cat: 'Penyakit',
    part: 'Pangkal Batang Bawah & Biji Tongkol',
    img: '/assets/aistudio/Gemini_Generated_Image_6jfcrc6jfcrc6jfc_9b6c3b0b.jpeg',
    diagramId: 'opt_busuk_batang_tongkol',
    minSimple: 5,
    minExpert: 7,
    requiredAny: [0, 1],
    diff: 'Berbeda dari kerusakan mekanis akibat angin biasa: pangkal batang bagian dalam busuk lunak/kosong berwarna cokelat kemerahan atau hitam dan mudah rebah saat dipencet jari.',
    action: 'Perbaiki saluran drainase agar air tidak menggenang di pangkal batang, jaga kecukupan Kalium (KCl) agar batang kokoh, dan panen lebih awal begitu R6 (black layer) tercapai agar tongkol tidak makin membusuk/tercemar mikotoksin.',
    chem: 'Fungisida semprot tidak mampu memulihkan jaringan dalam batang atau tongkol yang sudah membusuk. Pisahkan tongkol busuk dari hasil panen baik dan segera keringkan pipilan hingga ≤ 14% KA untuk mencegah pertumbuhan jamur gudang/aflatoksin.',
    notes: 'Kendalikan penggerek batang dan penggerek tongkol karena luka gerekan menjadi pintu masuk utama spora Fusarium.',
    checks: [
      { t: 'Ruas batang bawah lunak, mudah rebah, dan saat dibelah bagian empulur dalam busuk kecokelatan/merah muda', w: 3 },
      { t: 'Terdapat miselium jamur putih-merah muda atau abu-abu menyelimuti biji di ujung/tengah tongkol', w: 3 },
      { t: 'Tanah sering tergenang air atau tanaman mengalami stres kekeringan lalu hujan deras saat fase R3–R5', w: 2 },
      { t: 'PAKAR · Kadar KCl rendah atau bekas serangan berat penggerek batang/tongkol', w: 2, expert: true },
    ],
  },
  lalat_bibit: {
    id: 'lalat_bibit',
    name: 'Lalat Bibit Jagung (Atherigona exigua)',
    cat: 'Hama',
    part: 'Bibit Muda Fase V1–V4 (5–15 HST)',
    img: '/assets/aistudio/Gemini_Generated_Image_l81j5ml81j5ml81j_6a43737c.jpeg',
    diagramId: 'opt_lalat_bibit',
    minSimple: 4,
    minExpert: 6,
    requiredAny: [0, 1],
    diff: 'Bukan kekurangan air: daun pucuk bibit mendadak layu dan mengering mati ("mati pucuk / dead heart"), sementara daun bawah masih segar; saat pucuk ditarik terasa busuk berair di pangkal titik tumbuh.',
    action: 'Tanam serempak pada awal musim hujan dan cabut bibit terserang berat untuk mencegah larva menyelesaikan siklusnya. Lakukan penyulaman segera jika lubang tanam kosong < 12 HST.',
    chem: 'Pengendalian terbaik adalah perlakuan benih (seed treatment) Tiametoksam atau Imidakloprid sebelum tanam pada daerah endemis, atau aplikasi butiran/semprot terarah ke pangkal bibit saat fase 5–10 HST jika serangan > 5–10% bibit.',
    notes: 'Lalat bibit jarang menyerang setelah tanaman melewati umur 21 HST karena jaringan batang sudah mengeras.',
    checks: [
      { t: 'Daun pucuk bibit umur 5–15 HST mendadak layu mengering sementara daun luar masih hijau (dead heart)', w: 3 },
      { t: 'Saat pucuk ditarik lepas dengan mudah dan pangkal batang muda tampak busuk/ada belatung kecil', w: 3 },
      { t: 'Tanam terlambat di tengah musim hujan di dekat lahan jagung yang lebih tua', w: 1 },
      { t: 'PAKAR · Benih tidak dilapisi insektisida seed treatment sebelum tanam', w: 2, expert: true },
    ],
  },
  kutu_wereng: {
    id: 'kutu_wereng',
    name: 'Kutu Daun & Wereng Jagung (Rhopalosiphum maidis / Peregrinus)',
    cat: 'Hama',
    part: 'Corong Pucuk, Malai, & Pelepah',
    img: '/assets/aistudio/Gemini_Generated_Image_gakiv9gakiv9gaki_0d026a47.jpeg',
    diagramId: 'opt_kutu_wereng',
    minSimple: 4,
    minExpert: 6,
    requiredAny: [0],
    diff: 'Koloni kutu hijau-kebiruan atau wereng kecil bergerombol di pucuk dan pangkal malai, menghasilkan embun madu lengket yang mengundang semut serta jamur jelaga hitam.',
    action: 'Pertahankan kumbang koksi (Coccinellidae) dan capung sebagai predator alami. Pada fase mendekati panen, koloni kecil di malai sering tidak memengaruhi hasil dan tidak perlu disemprot.',
    chem: 'Semprot hanya bila koloni sangat padat hingga menggulung pucuk muda atau menutupi malai sebelum penyerbukan (R1) sehingga serbuk sari gagal rontok; gunakan insektisida ramah predator atau sabun kalium/minyak mimba terlebih dahulu.',
    notes: 'Hindari penyemprotan piretroid sembarangan karena dapat membunuh kumbang predator dan memicu ledakan kutu daun.',
    checks: [
      { t: 'Koloni kutu hijau tua/hitam atau wereng bergerombol rapat di pucuk daun atau pangkal malai', w: 3 },
      { t: 'Terdapat cairan lengket (embun madu), lapisan jelaga hitam, dan banyak semut berkerumun', w: 2 },
      { t: 'Daun pucuk keriting atau tangkai malai lengket sehingga serbuk sari terhambat rontok', w: 2 },
      { t: 'PAKAR · Teramati vektor wereng pada tanaman dengan gejala kerdil garis-garis virus (MDMV/MRDV)', w: 2, expert: true },
    ],
  },
  tikus: {
    id: 'tikus',
    name: 'Hama Tikus Sawah/Kebun (Rattus argentiventer)',
    cat: 'Vertebrata',
    part: 'Benih Baru Tanam & Tongkol Muda–Masak',
    img: '/assets/aistudio/Gemini_Generated_Image_g4pxevg4pxevg4px_e385e11e.jpeg',
    diagramId: 'opt_tikus',
    minSimple: 4,
    minExpert: 6,
    requiredAny: [0, 1],
    diff: 'Bukan kerusakan ulat atau burung: tongkol rusak dengan bekas gigitan tajam miring (45°) dari pangkal atau tengah klobot yang disobek kasar, sering di tepi lahan dekat semak/tanggul.',
    action: 'Terapkan PHT Terpadu: gropyokan massal serentak sebelum tanam, pembersihan semak pematang/saluran air, serta pemasangan pagar plastik + perangkap bubu (Trap Barrier System) atau sangkar burung hantu (Tyto alba).',
    chem: 'Jika populasi tinggi di fase pengisian tongkol, gunakan umpan beracun antikoagulan generasi kedua (Brodifakum / Kumatetralil) dalam tabung bambu/kotak umpan tertutup jauh dari ternak dan anak-anak.',
    notes: 'Pengendalian tikus jauh lebih efektif bila dilakukan serentak satu hamparan sebelum tanam.',
    checks: [
      { t: 'Tongkol dengan klobot tersobek kasar dan biji habis digigit bergerigi di area pinggir/dekat semak', w: 3 },
      { t: 'Atau benih/kecambah muda hilang tercabut dengan lubang galian kecil di alur tanam', w: 2 },
      { t: 'Ditemukan jejak jalan tikus, lubang aktif di pematang, atau kotoran tikus', w: 2 },
      { t: 'PAKAR · Kerusakan terpusat di sisi berbatasan dengan lahan bera/semak belukar > 5% populasi', w: 2, expert: true },
    ],
  },
};

export const HAMA_TREATMENT_DATA: HamaTreatmentCard[] = [
  {
    optId: 'faw_ulat_grayak',
    name: 'Ulat Grayak Jagung (FAW)',
    badge: 'Prioritas Utama',
    threshold: 'Minimal 4 dari 20 tanaman contoh (≥ 20%) pucuknya rusak baru oleh ulat hidup saat umur 10–35 hari.',
    firstAction: 'Buka pucuk jagung pagi atau sore hari; ulat yang masih kecil (di bawah 1,5 cm) paling mudah dikendalikan.',
    bio: 'Semprot langsung ke dalam corong pucuk memakai obat hayati (Bacillus thuringiensis / Bt atau Metarhizium) saat serangan masih ringan.',
    chem: 'Gunakan obat ulat selektif secara bergantian (Emamektin benzoat → Klorantraniliprol → Spinetoram) dan arahkan ujung semprotan masuk ke corong pucuk.',
    rotation: 'Ganti golongan obat setiap 2–3 minggu (Kelompok 6 → Kelompok 28 → Kelompok 5) agar ulat tidak kebal.',
    safety: 'Pakai masker, sarung tangan, dan baju lengan panjang. Hentikan penyemprotan minimal 14 hari sebelum panen.',
    chemicalOptions: [
      {
        tradeNames: 'Proclaim 5 SG (Butiran Larut)',
        alternativeBrands: ['Siklon 5.7 WG', 'Nararel 5 SG'],
        activeIngredient: 'Emamektin benzoat 5%–5,7%',
        resistanceGroup: 'IRAC Grup 6 (Avermektin)',
        simpleCategory: 'Obat Ulat · Kelompok 6',
        applicationMethod: 'Semprot Daun',
        dosePerLiter: '0,5–1 gram / liter air',
        dosePerTank16L: '8–16 gram / tangki 16 L (200–400 g/ha)',
        practicalMeasure: '± 1–1,5 sendok makan peres (atau 2–4 sendok teh peres) per tangki 16 L',
        applicationSchedule: 'Semprot sore hari (15.30–17.30) langsung ke corong pucuk; ulang 7 hari bila masih ada ulat baru, lalu ganti ke Kelompok 28.',
        calculatorPreset: { doseMode: 'per_liter', doseValue: 0.75, unit: 'gram', label: 'Proclaim/Siklon (0,75 g/L)' },
      },
      {
        tradeNames: 'Emacel 30 EC (Cair)',
        alternativeBrands: ['Crumble 100 EC (dosis 0,5 ml/L)', 'Gordon 320 EC'],
        activeIngredient: 'Emamektin benzoat 30 g/L (cair)',
        resistanceGroup: 'IRAC Grup 6 (Avermektin Cair)',
        simpleCategory: 'Obat Ulat Cair · Kelompok 6',
        applicationMethod: 'Semprot Daun',
        dosePerLiter: '1–1,5 ml / liter air (Crumble 100 EC: 0,5 ml/L)',
        dosePerTank16L: '16–24 ml / tangki 16 L (Crumble: 8 ml / tangki)',
        practicalMeasure: '± 1–1,5 sendok makan (atau 1,5–2,5 tutup botol 10 ml) per tangki 16 L',
        applicationSchedule: 'Pilihan cair pengganti Proclaim jika stok butiran kosong di kios. Semprot sore ke corong pucuk; rotasi ke Kelompok 28 setelah 1–2× pakai.',
        calculatorPreset: { doseMode: 'per_liter', doseValue: 1.25, unit: 'ml', label: 'Emacel 30 EC (1,25 ml/L)' },
      },
      {
        tradeNames: 'Prevathon 50 SC',
        alternativeBrands: ['Virtako 300 SC (10–15 ml/tangki)', 'Belt Expert 480 SC', 'Katana 200 SC'],
        activeIngredient: 'Klorantraniliprol 50 g/L (atau Flubendiamida)',
        resistanceGroup: 'IRAC Grup 28 (Diamida)',
        simpleCategory: 'Obat Ulat · Kelompok 28',
        applicationMethod: 'Semprot Daun',
        dosePerLiter: '1,5–2 ml / liter air',
        dosePerTank16L: '24–32 ml / tangki 16 L (450–600 ml/ha)',
        practicalMeasure: '± 1,5–2 sendok makan (atau 2,5–3 tutup botol 10 ml) per tangki 16 L',
        applicationSchedule: 'Pagi (06.30–09.00) atau sore (15.30–17.30) ke corong pucuk; ampuh untuk ulat kecil–sedang; rotasi ke Kelompok 5 setelah ±21 hari.',
        calculatorPreset: { doseMode: 'per_liter', doseValue: 1.75, unit: 'ml', label: 'Prevathon 50 SC (1,75 ml/L)' },
      },
      {
        tradeNames: 'Endure 120 SC',
        alternativeBrands: ['Radiant 120 SC'],
        activeIngredient: 'Spinetoram 120 g/L',
        resistanceGroup: 'IRAC Grup 5 (Spinosin)',
        simpleCategory: 'Obat Ulat Rotasi · Kelompok 5',
        applicationMethod: 'Semprot Daun',
        dosePerLiter: '0,5–1 ml / liter air',
        dosePerTank16L: '8–16 ml / tangki 16 L (200–300 ml/ha)',
        practicalMeasure: '± 1,5–3 sendok teh (atau ± 1 sdm / 1–1,5 tutup botol 10 ml) per tangki 16 L',
        applicationSchedule: 'Sangat bagus sebagai giliran pengganti setelah Kelompok 6 atau 28 agar ulat tidak kebal; maksimal 2× semprot per musim.',
        calculatorPreset: { doseMode: 'per_liter', doseValue: 0.75, unit: 'ml', label: 'Endure 120 SC (0,75 ml/L)' },
      },
    ],
  },
  {
    optId: 'bulai',
    name: 'Penyakit Bulai Jagung',
    badge: 'Cabut & Cegah di Benih',
    threshold: 'Begitu ada 1 tanaman bertepung putih di balik daun saat pagi hari, wajib langsung dicabut agar tidak menular.',
    firstAction: 'Cabut tanaman sakit pelan-pelan, masukkan karung agar tepung spora tidak beterbangan, lalu timbun atau bakar jauh dari kebun.',
    bio: 'Pilih benih tahan bulai (Nasa-29, Bisi-18, Sukmaraga) dan tanam serempak bersama petani sekitar.',
    chem: 'TIDAK ADA OBAT SEMPROT untuk menyembuhkan jagung yang sudah kena bulai. Pencegahan wajib dilakukan dengan membalut benih (seed treatment) sebelum ditanam.',
    rotation: 'Ganti jenis obat benih antar musim (Kelompok 40 ↔ Kelompok 4) dan selingi tanam kedelai/kacang hijau bila lahan sering kena bulai.',
    safety: 'Wajib pakai sarung tangan dan masker saat mengaduk obat benih. Jangan sampai benih berobat dimakan ayam atau ternak.',
    chemicalOptions: [
      {
        tradeNames: 'Acrobat 50 WP',
        alternativeBrands: ['Demorf 60 WP (5 g/kg benih)', 'Sphinx 50 WP', 'Suhle 60 WP'],
        activeIngredient: 'Dimetomorf 50%–60% WP',
        resistanceGroup: 'FRAC Grup 40 (Balut Benih)',
        simpleCategory: 'Obat Balut Benih Anti-Bulai',
        applicationMethod: 'Balut Benih',
        dosePerLiter: '5–10 gram per 1 kg benih (+ 10–15 ml air)',
        dosePerTank16L: '75–150 gram untuk 15 kg benih/ha (bukan semprot tangki)',
        practicalMeasure: '± ½–1 sendok makan peres dicampur 1 sendok makan air bersih per 1 kg benih',
        applicationSchedule: 'Aduk rata pada benih 1–2 jam sebelum tanam lalu angin-anginkan di tempat teduh. Paling dianjurkan jika bulai sudah kebal Metalaksil.',
      },
      {
        tradeNames: 'Insure Max 510 FS',
        alternativeBrands: ['Ridomil Gold 350 ES (2–3 ml/kg)', 'Target 500 SC (4–6 ml/kg)'],
        activeIngredient: 'Piraklostrobin + Metalaksil-M (cair pekat khusus benih)',
        resistanceGroup: 'FRAC Grup 11 + 4 (Balut Benih Cair)',
        simpleCategory: 'Obat Balut Benih Cair',
        applicationMethod: 'Balut Benih',
        dosePerLiter: '5 ml per 1 kg benih (+ sedikit air bila perlu)',
        dosePerTank16L: '75 ml untuk 15 kg benih/ha (perlakuan benih)',
        practicalMeasure: '± 1 sendok teh (5 ml) per 1 kg benih, aduk hingga benih terlapisi rata',
        applicationSchedule: 'Gunakan sebelum tanam di daerah lembap/rawan bulai. Ganti dengan Acrobat/Demorf pada musim berikutnya.',
      },
      {
        tradeNames: 'Saromyl 35 SD',
        alternativeBrands: ['Starmyl 35 SD'],
        activeIngredient: 'Metalaksil 35% SD (tepung benih)',
        resistanceGroup: 'FRAC Grup 4 (Balut Benih)',
        simpleCategory: 'Obat Balut Benih Tepung',
        applicationMethod: 'Balut Benih',
        dosePerLiter: '5 gram per 1 kg benih (+ 10 ml air)',
        dosePerTank16L: '75 gram untuk 15 kg benih/ha (perlakuan benih)',
        practicalMeasure: '± 1 sendok teh penuh per 1 kg benih + 1 sendok makan air',
        applicationSchedule: 'Lapisi benih sebelum tanam. Jika di desa Anda bulai tetap muncul meski pakai Metalaksil, segera beralih ke Acrobat/Demorf.',
      },
    ],
  },
  {
    optId: 'penggerek_batang',
    name: 'Penggerek Batang (Ostrinia)',
    badge: 'Cegah Sebelum Masuk Batang',
    threshold: 'Lebih dari 2 dari 20 tanaman (> 10%) mulai ada deretan lubang kecil di daun sebelum keluar bunga jantan.',
    firstAction: 'Cek balik daun untuk mencari kelompok telur dan lihat serbuk kotoran di ketiak daun pada umur 30–45 hari.',
    bio: 'Jaga musuh alami (semut, cecopet, parasitoid telur Trichogramma) dan bersihkan tunggul batang setelah panen.',
    chem: 'Obat hanya mempan SEBELUM ulat masuk ke dalam batang (umur 28–45 hari). Bila ulat sudah di dalam batang, semprotan tidak bisa menjangkaunya.',
    rotation: 'Ganti golongan obat antara Kelompok 28 dan Kelompok 5/6; bakar atau benamkan tunggul batang tua setelah panen.',
    safety: 'Jangan menyemprot pagi hari saat bunga jantan sedang rontok serbuk sari; hentikan minimal 14 hari sebelum panen.',
    chemicalOptions: [
      {
        tradeNames: 'Prevathon 50 SC',
        alternativeBrands: ['Belt Expert 480 SC', 'Virtako 300 SC', 'Katana 200 SC'],
        activeIngredient: 'Klorantraniliprol 50 g/L (atau Flubendiamida)',
        resistanceGroup: 'IRAC Grup 28 (Diamida)',
        simpleCategory: 'Obat Semprot Penggerek · Kelompok 28',
        applicationMethod: 'Semprot Daun',
        dosePerLiter: '1,5–2 ml / liter air',
        dosePerTank16L: '24–32 ml / tangki 16 L (450–600 ml/ha)',
        practicalMeasure: '± 1,5–2 sendok makan (atau 2,5–3 tutup botol 10 ml) per tangki 16 L',
        applicationSchedule: 'Semprot pada umur 30–45 hari saat ulat masih makan di daun luar sebelum mengebor batang; ulang 10 hari bila masih ada lubang baru.',
        calculatorPreset: { doseMode: 'per_liter', doseValue: 1.5, unit: 'ml', label: 'Prevathon 50 SC (1,5 ml/L)' },
      },
      {
        tradeNames: 'Ferterra 0.4 GR (Butiran Pucuk)',
        alternativeBrands: ['Regent 0.3 GR', 'Furadan 3G / Karbofuran 3G'],
        activeIngredient: 'Klorantraniliprol 0,4% GR (atau Fipronil 0,3% GR)',
        resistanceGroup: 'IRAC Grup 28 / Grup 2B (Granul Pucuk)',
        simpleCategory: 'Obat Butiran Tabur ke Pucuk',
        applicationMethod: 'Tabur Pucuk',
        dosePerLiter: 'Ditabur kering langsung ke pucuk (tidak dilarutkan air)',
        dosePerTank16L: '10–15 kg per hektare',
        practicalMeasure: '± ¼–½ sendok teh (sejumput jari pakai sarung tangan) ke tiap corong pucuk',
        applicationSchedule: 'Tabur 1× pada umur 28–38 hari saat embun pagi; JANGAN ditabur lagi setelah bunga jantan keluar.',
      },
    ],
  },
  {
    optId: 'penggerek_tongkol',
    name: 'Penggerek Tongkol (Helicoverpa)',
    badge: 'Tindakan Saat Keluar Rambut',
    threshold: 'Minimal 2–3 dari 20 tongkol (10–15%) ada telur atau ulat kecil saat rambut tongkol masih segar.',
    firstAction: 'Periksa ujung rambut tongkol secara acak saat baru keluar; bila sedikit, bisa dikutip manual.',
    bio: 'Semprot obat hayati Bt (Bacillus thuringiensis) atau HaNPV langsung ke ujung rambut tongkol pada sore hari.',
    chem: 'Penyemprotan HANYA mempan saat rambut tongkol masih segar (umur 50–60 hari). Jika ulat sudah masuk jauh di dalam klobot, semprotan tidak efektif.',
    rotation: 'Ganti golongan obat Kelompok 28 ↔ Kelompok 6; pilih benih yang kelobotnya panjang menutup rapat ujung tongkol.',
    safety: 'Semprot SORE hari (16.00–17.30) agar tidak mengganggu penyerbukan pagi hari. Hentikan minimal 14 hari sebelum panen.',
    chemicalOptions: [
      {
        tradeNames: 'Prevathon 50 SC',
        alternativeBrands: ['Coragen 200 SC (dosis 0,4 ml/L)', 'Belt Expert 480 SC'],
        activeIngredient: 'Klorantraniliprol 50 g/L',
        resistanceGroup: 'IRAC Grup 28 (Diamida)',
        simpleCategory: 'Obat Ulat Tongkol · Kelompok 28',
        applicationMethod: 'Semprot Daun',
        dosePerLiter: '1,5–2 ml / liter air',
        dosePerTank16L: '24–32 ml / tangki 16 L',
        practicalMeasure: '± 1,5–2 sendok makan (atau 2,5–3 tutup botol 10 ml) per tangki 16 L',
        applicationSchedule: 'Arahkan semprotan ke rambut tongkol segar sore hari (umur 50–60 hari); ulang 7 hari hanya bila masih ada telur baru.',
        calculatorPreset: { doseMode: 'per_liter', doseValue: 1.5, unit: 'ml', label: 'Prevathon 50 SC (1,5 ml/L)' },
      },
      {
        tradeNames: 'Proclaim 5 SG',
        alternativeBrands: ['Emacel 30 EC (1–1,5 ml/L)', 'Siklon 5.7 WG', 'Curacron 500 EC (1,5–2 ml/L)'],
        activeIngredient: 'Emamektin benzoat 5% SG',
        resistanceGroup: 'IRAC Grup 6 (Avermektin)',
        simpleCategory: 'Obat Ulat Tongkol · Kelompok 6',
        applicationMethod: 'Semprot Daun',
        dosePerLiter: '0,5–1 gram / liter air',
        dosePerTank16L: '8–16 gram / tangki 16 L',
        practicalMeasure: '± 1–1,5 sendok makan peres (atau 2–4 sendok teh peres) per tangki 16 L',
        applicationSchedule: 'Pilihan ganti obat sore hari saat rambut tongkol masih segar; hentikan penyemprotan begitu rambut sudah mengering cokelat.',
        calculatorPreset: { doseMode: 'per_liter', doseValue: 0.75, unit: 'gram', label: 'Proclaim 5 SG (0,75 g/L)' },
      },
    ],
  },
  {
    optId: 'hawar_daun',
    name: 'Hawar Daun (Bercak Cerutu)',
    badge: 'Jaga Daun Sekitar Tongkol',
    threshold: 'Bercak besar mulai naik sampai daun tepat di bawah tongkol pada umur 45–55 hari.',
    firstAction: 'Buang daun paling bawah yang sudah kering parah, cukupkan pupuk Kalium (KCl), dan kurangi kelembapan kebun.',
    bio: 'Berikan jamur baik Trichoderma saat olah tanah dan gilir tanaman dengan kedelai/kacang setelah panen.',
    chem: 'Gunakan obat jamur sistemik (Amistar Top / Nativo / Score) diselingi obat jamur kontak (Dithane / Antracol) diarahkan ke daun tengah–atas.',
    rotation: 'Selalu selingi obat sistemik dengan obat kontak (Mankozeb/Propineb); maksimal 2× sistemik per musim agar jamur tidak kebal.',
    safety: 'Jauhkan dari kolam ikan/sumur dan hentikan penyemprotan minimal 14 hari sebelum panen.',
    chemicalOptions: [
      {
        tradeNames: 'Amistar Top 325 SC',
        alternativeBrands: ['Score 250 EC (0,5–1 ml/L)', 'Tilt 250 EC (1 ml/L)'],
        activeIngredient: 'Azoksistrobin 200 g/L + Difenokonazol 125 g/L',
        resistanceGroup: 'FRAC Grup 11 + 3 (Sistemik Cair)',
        simpleCategory: 'Obat Jamur Sistemik Cair',
        applicationMethod: 'Semprot Daun',
        dosePerLiter: '0,75–1 ml / liter air',
        dosePerTank16L: '12–16 ml / tangki 16 L',
        practicalMeasure: '± 1 sendok makan (atau 1–1,5 tutup botol 10 ml) per tangki 16 L',
        applicationSchedule: 'Semprot umur 45–55 hari saat bercak naik mendekati daun tongkol; ulang 10–14 hari jika cuaca berkabut, lalu ganti ke Dithane/Antracol.',
        calculatorPreset: { doseMode: 'per_liter', doseValue: 1, unit: 'ml', label: 'Amistar Top 325 SC (1 ml/L)' },
      },
      {
        tradeNames: 'Cabrio Top 60 WG',
        alternativeBrands: ['Nativo 75 WG (0,5–0,75 g/L)', 'Bion-M 1/48 WP (2–3 g/L)'],
        activeIngredient: 'Piraklostrobin 5% + Metiram 55% WG',
        resistanceGroup: 'FRAC Grup 11 + M03 (Sistemik + Kontak)',
        simpleCategory: 'Obat Jamur Butiran Larut',
        applicationMethod: 'Semprot Daun',
        dosePerLiter: '1,5–2,5 gram / liter air',
        dosePerTank16L: '24–40 gram / tangki 16 L',
        practicalMeasure: '± 2–3 sendok makan peres per tangki 16 L',
        applicationSchedule: 'Pengganti Amistar Top yang bagus saat musim hujan lembap; semprot pagi/sore pada daun tengah–atas, interval 10 hari.',
        calculatorPreset: { doseMode: 'per_liter', doseValue: 2, unit: 'gram', label: 'Cabrio Top 60 WG (2 g/L)' },
      },
      {
        tradeNames: 'Dithane M-45 80 WP',
        alternativeBrands: ['Antracol 70 WP', 'Victory 80 WP', 'Trivia 73 WP'],
        activeIngredient: 'Mankozeb 80% WP (atau Propineb 70% WP)',
        resistanceGroup: 'FRAC Grup M03 (Kontak Pelindung)',
        simpleCategory: 'Obat Jamur Kontak / Pelindung',
        applicationMethod: 'Semprot Daun',
        dosePerLiter: '2–3 gram / liter air',
        dosePerTank16L: '32–48 gram / tangki 16 L (1–1,5 kg/ha)',
        practicalMeasure: '± 3–4 sendok makan peres per tangki 16 L',
        applicationSchedule: 'Semprot pagi hari (06.30–09.00) sebagai pelindung & selingan bergantian dengan Amistar Top setiap 7–10 hari saat musim hujan.',
        calculatorPreset: { doseMode: 'per_liter', doseValue: 2.5, unit: 'gram', label: 'Dithane M-45 / Antracol (2,5 g/L)' },
      },
    ],
  },
  {
    optId: 'karat_daun',
    name: 'Penyakit Karat Daun',
    badge: 'Cek Serbuk Oranye di Daun',
    threshold: 'Bintil karat menutupi lebih dari seperempat daun di sekitar tongkol sebelum biji masuk fase masak susu.',
    firstAction: 'Usap daun dengan jari—pastikan ada serbuk warna oranye/karat menempel (bukan sekadar pinggir daun kering karena kurang Kalium).',
    bio: 'Gunakan benih yang lebih tahan karat, atur jarak tanam agar tidak terlalu rimbun, dan cukupkan pupuk KCl.',
    chem: 'Semprot obat jamur Triazol/Strobilurin atau Klorotalonil bila serangan muncul sebelum biji mengeras. Bila biji sudah tua/keras, tidak perlu disemprot lagi.',
    rotation: 'Jangan pakai obat jamur sistemik yang sama lebih dari 2× berturut-turut; selingi dengan Daconil (Klorotalonil).',
    safety: 'Pakai masker dan kacamata pelindung saat menyemprot; hentikan minimal 14 hari sebelum panen.',
    chemicalOptions: [
      {
        tradeNames: 'Score 250 EC',
        alternativeBrands: ['Amistar Top 325 SC', 'Tilt 250 EC', 'Nativo 75 WG (0,5–0,75 g/L)'],
        activeIngredient: 'Difenokonazol 250 g/L (atau Azoksistrobin + Difenokonazol)',
        resistanceGroup: 'FRAC Grup 3 / Grup 11 + 3',
        simpleCategory: 'Obat Jamur Karat Sistemik',
        applicationMethod: 'Semprot Daun',
        dosePerLiter: '0,5–1 ml / liter air',
        dosePerTank16L: '8–16 ml / tangki 16 L',
        practicalMeasure: '± 2–3 sendok teh (atau 1 sendok makan / 1–1,5 tutup botol 10 ml) per tangki 16 L',
        applicationSchedule: 'Semprot umur 45–65 hari saat bintil karat mulai naik ke daun tongkol; ulang 10–14 hari jika berkabut; hentikan bila biji sudah keras.',
        calculatorPreset: { doseMode: 'per_liter', doseValue: 0.75, unit: 'ml', label: 'Score 250 EC (0,75 ml/L)' },
      },
      {
        tradeNames: 'Daconil 75 WP',
        alternativeBrands: ['Bravo 500 SC (2 ml/L)', 'Antracol 70 WP (2–3 g/L)'],
        activeIngredient: 'Klorotalonil 75% WP',
        resistanceGroup: 'FRAC Grup M05 (Kontak Pelindung)',
        simpleCategory: 'Obat Jamur Kontak Pelindung',
        applicationMethod: 'Semprot Daun',
        dosePerLiter: '2 gram / liter air',
        dosePerTank16L: '32 gram / tangki 16 L',
        practicalMeasure: '± 3 sendok makan peres per tangki 16 L',
        applicationSchedule: 'Semprot pagi/sore sebagai selingan pelindung di dataran tinggi lembap tiap 7–10 hari sebelum fase masak susu.',
        calculatorPreset: { doseMode: 'per_liter', doseValue: 2, unit: 'gram', label: 'Daconil 75 WP (2 g/L)' },
      },
    ],
  },
  {
    optId: 'bercak_daun',
    name: 'Bercak Daun Kecil (Maydis)',
    badge: 'Bersihkan Sisa Jerami',
    threshold: 'Bercak cokelat kecil menyebar ke lebih dari seperlima daun bagian tengah saat umur 35–60 hari.',
    firstAction: 'Bersihkan sisa jerami jagung sakit dari musim lalu dan pastikan jarak tanam tidak terlalu rapat.',
    bio: 'Siram sisa jerami dengan dekomposer Trichoderma / EM4 saat olah tanah agar bibit penyakit cepat lapuk.',
    chem: 'Gunakan obat jamur kontak (Dithane / Antracol) atau sistemik (Tilt / Amistar Top / Cabrio Top) bila hujan turun terus-menerus.',
    rotation: 'Selingi obat kontak dan sistemik, lalu tanam kacang-kacangan 1 musim bila serangan sangat berat.',
    safety: 'Pakai sarung tangan saat mencampur obat; hentikan penyemprotan minimal 14 hari sebelum panen.',
    chemicalOptions: [
      {
        tradeNames: 'Tilt 250 EC',
        alternativeBrands: ['Amistar Top 325 SC', 'Score 250 EC', 'Cabrio Top 60 WG (2 g/L)'],
        activeIngredient: 'Propikonazol 250 g/L',
        resistanceGroup: 'FRAC Grup 3 (Sistemik)',
        simpleCategory: 'Obat Jamur Sistemik',
        applicationMethod: 'Semprot Daun',
        dosePerLiter: '1 ml / liter air',
        dosePerTank16L: '16 ml / tangki 16 L (350–450 ml/ha)',
        practicalMeasure: '± 1 sendok makan (atau 1,5 tutup botol 10 ml) per tangki 16 L',
        applicationSchedule: 'Semprot saat bercak naik ke daun tengah (umur 35–60 hari); ulang 10–14 hari jika hujan terus, lalu ganti ke Dithane/Antracol.',
        calculatorPreset: { doseMode: 'per_liter', doseValue: 1, unit: 'ml', label: 'Tilt 250 EC (1 ml/L)' },
      },
      {
        tradeNames: 'Dithane M-45 80 WP',
        alternativeBrands: ['Antracol 70 WP', 'Victory 80 WP', 'Manzate 82 WP'],
        activeIngredient: 'Mankozeb 80% WP (atau Propineb 70%)',
        resistanceGroup: 'FRAC Grup M03 (Kontak Pelindung)',
        simpleCategory: 'Obat Jamur Kontak',
        applicationMethod: 'Semprot Daun',
        dosePerLiter: '2–3 gram / liter air',
        dosePerTank16L: '32–48 gram / tangki 16 L',
        practicalMeasure: '± 3–4 sendok makan peres per tangki 16 L',
        applicationSchedule: 'Semprot merata pagi/sore tiap 7–10 hari sebagai pelindung dan pasangan rotasi obat sistemik.',
        calculatorPreset: { doseMode: 'per_liter', doseValue: 2.5, unit: 'gram', label: 'Dithane M-45 (2,5 g/L)' },
      },
    ],
  },
  {
    optId: 'busuk_batang_tongkol',
    name: 'Busuk Batang & Busuk Tongkol',
    badge: 'Perbaiki Parit & Panen Cepat',
    threshold: 'Batang atau tongkol yang sudah busuk tidak bisa disembuhkan dengan semprotan; fokus cegah agar tidak menyebar.',
    firstAction: 'Lancarkan parit pembuangan air agar pangkal batang tidak tergenang, dan segera panen bila biji sudah matang fisiologis.',
    bio: 'Kocorkan jamur baik Trichoderma saat olah tanah & umur 2–3 minggu serta cukupkan pupuk KCl agar batang kuat.',
    chem: 'TIDAK ADA OBAT SEMPROT untuk batang/tongkol yang sudah busuk. Pencegahan dilakukan dengan kocor Trichoderma di pangkal batang sejak awal dan langsung jemur pipilan hingga kering ≤ 14%.',
    rotation: 'Gilir lahan dengan kedelai/kacang tanah dan jangan memberi Urea terlalu banyak tanpa KCl.',
    safety: 'Pisahkan tongkol busuk/berjamur! Jangan dicampur ke jagung pakan ternak atau makanan karena beracun (aflatoksin).',
    chemicalOptions: [
      {
        tradeNames: 'Tricho-G / Trichoderma Padat (Hayati)',
        alternativeBrands: ['Gliocompost', 'ANFUSH', 'Biotricho'],
        activeIngredient: 'Jamur baik Trichoderma harzianum (mencegah jamur busuk tanah)',
        resistanceGroup: 'Agen Hayati Tanah (Preventif)',
        simpleCategory: 'Obat Hayati Kocor Pangkal Batang',
        applicationMethod: 'Kocor Pangkal',
        dosePerLiter: '5–10 gram / liter air',
        dosePerTank16L: '80–160 gram / tangki 16 L (lepas saringan halus)',
        practicalMeasure: '± ½–1 sendok makan peres per liter air (atau 8–12 sdm per tangki 16 L)',
        applicationSchedule: 'Kocorkan ke pangkal batang sore hari saat olah tanah & umur 14–21 hari di lahan rawan becek. Jangan dicampur obat jamur kimia!',
        calculatorPreset: { doseMode: 'per_liter', doseValue: 5, unit: 'gram', label: 'Trichoderma Kocor (5 g/L)' },
      },
    ],
  },
  {
    optId: 'lalat_bibit',
    name: 'Lalat Bibit (Mati Pucuk Bibit)',
    badge: 'Lindungi Bibit 5–15 Hari',
    threshold: 'Lebih dari 1–2 dari 20 bibit muda (5–10%) pucuknya mendadak layu/mati di umur 5–15 hari.',
    firstAction: 'Cabut bibit yang pucuknya sudah mati busuk lalu segera sulam benih baru sebelum umur 12 hari.',
    bio: 'Tanam serempak di awal musim hujan agar tidak ada tanaman tua yang menjadi sarang lalat di dekatnya.',
    chem: 'Pencegahan paling ampuh adalah balut benih sebelum tanam atau tabur butiran obat di lubang tanam. Bila terlanjur kena, semprot darurat di umur 5–10 hari.',
    rotation: 'Ganti antara balut benih (Kelompok 4A) dan semprot darurat (Kelompok 28); hentikan obat setelah umur 21 hari karena batang sudah keras.',
    safety: 'Pakai sarung tangan saat memegang benih berobat atau butiran tabur; jauhkan dari anak-anak dan unggas.',
    chemicalOptions: [
      {
        tradeNames: 'Cruiser 350 FS (Balut Benih)',
        alternativeBrands: ['Gaucho 350 FS', 'Marshal 25 DS (tepung benih)'],
        activeIngredient: 'Tiametoksam 350 g/L (atau Imidakloprid 350 g/L)',
        resistanceGroup: 'IRAC Grup 4A (Balut Benih Utama)',
        simpleCategory: 'Obat Balut Benih Anti Lalat Bibit',
        applicationMethod: 'Balut Benih',
        dosePerLiter: '2,5–3 ml per 1 kg benih (+ 10 ml air)',
        dosePerTank16L: '37,5–45 ml untuk 15 kg benih/ha',
        practicalMeasure: '± ½ sendok teh (2,5 ml) dicampur 1 sendok makan air untuk 1 kg benih',
        applicationSchedule: 'Lapisi benih 1–2 jam sebelum tanam di daerah sering kena lalat bibit; melindungi bibit selama 14–21 hari pertama.',
      },
      {
        tradeNames: 'Regent 0.3 GR (Butiran Tabur)',
        alternativeBrands: ['Furadan 3G / Petrofur 3G', 'Regent 50 SC (semprot 1–2 ml/L)'],
        activeIngredient: 'Fipronil 0,3% GR (atau Karbofuran 3%)',
        resistanceGroup: 'IRAC Grup 2B (Butiran Lubang Tanam)',
        simpleCategory: 'Obat Butiran Tabur Lubang Tanam',
        applicationMethod: 'Tabur / Tugal Tanah',
        dosePerLiter: 'Ditabur kering di lubang tanam / sekitar bibit',
        dosePerTank16L: '10–15 kg per hektare',
        practicalMeasure: '2–3 butir (seujung jari bersarung tangan) per lubang tanam saat tanam',
        applicationSchedule: 'Taburkan saat menanam benih di lahan rawan lalat bibit dan ulat tanah; efektif di 2 minggu pertama.',
      },
      {
        tradeNames: 'Actara 25 WG (Semprot Darurat)',
        alternativeBrands: ['Prevathon 50 SC (1,5 ml/L)', 'Winder 100 SL (1–2 ml/L)'],
        activeIngredient: 'Tiametoksam 25% WG',
        resistanceGroup: 'IRAC Grup 4A (Semprot Bibit)',
        simpleCategory: 'Obat Semprot Darurat Bibit',
        applicationMethod: 'Semprot Daun',
        dosePerLiter: '0,5 gram / liter air',
        dosePerTank16L: '8 gram / tangki 16 L',
        practicalMeasure: '± 2 sendok teh peres (atau 1 sdm peres) per tangki 16 L',
        applicationSchedule: 'Semprot pagi/sore ke pangkal bibit saat umur 5–10 hari bila >5% bibit mati pucuk; stop setelah umur 21 hari.',
        calculatorPreset: { doseMode: 'per_liter', doseValue: 0.5, unit: 'gram', label: 'Actara 25 WG (0,5 g/L)' },
      },
    ],
  },
  {
    optId: 'kutu_wereng',
    name: 'Kutu Daun & Wereng Jagung',
    badge: 'Jaga Kumbang Pemangsa',
    threshold: 'Kutu sangat tebal sampai menggulung pucuk atau menutupi bunga jantan sebelum penyerbukan selesai.',
    firstAction: 'Lihat apakah ada kumbang koksi merah-hitam di kebun—jika banyak, tunda penyemprotan karena kumbang itu pemakan kutu.',
    bio: 'Semprot minyak mimba atau air sabun kalium tepat ke gerombolan kutu agar kumbang koksi tidak ikut mati.',
    chem: 'Semprot obat khusus kutu HANYA bila serangan tebal sebelum penyerbukan selesai dan kumbang pemangsa sedikit.',
    rotation: 'Ganti golongan obat Kelompok 9B ↔ Kelompok 4A; hindari obat semprot keras sembarangan yang membunuh kumbang pemangsa.',
    safety: 'JANGAN semprot bunga jantan di pagi hari saat serbuk sari keluar; semprot sore hari (16.00–17.30).',
    chemicalOptions: [
      {
        tradeNames: 'Confidor 200 SL',
        alternativeBrands: ['Winder 100 SL (1–2 ml/L)', 'Actara 25 WG (0,5 g/L)'],
        activeIngredient: 'Imidakloprid 200 g/L SL',
        resistanceGroup: 'IRAC Grup 4A (Sistemik Kutu)',
        simpleCategory: 'Obat Kutu & Wereng · Kelompok 4A',
        applicationMethod: 'Semprot Daun',
        dosePerLiter: '0,5–1 ml / liter air',
        dosePerTank16L: '8–16 ml / tangki 16 L',
        practicalMeasure: '± 1 sendok makan (atau 1–1,5 tutup botol 10 ml) per tangki 16 L',
        applicationSchedule: 'Semprot sore hari tepat pada gerombolan kutu di pucuk/pangkal bunga; ulang 7–10 hari hanya jika kutu baru muncul lagi.',
        calculatorPreset: { doseMode: 'per_liter', doseValue: 0.75, unit: 'ml', label: 'Confidor 200 SL (0,75 ml/L)' },
      },
      {
        tradeNames: 'Plenum 50 WG',
        alternativeBrands: ['Alika 247 ZC (0,3 ml/L / 5 ml per tangki)', 'Minyak Mimba / Neem Oil (2–3 ml/L)'],
        activeIngredient: 'Pimetrozin 50% WG (ramah kumbang koksi)',
        resistanceGroup: 'IRAC Grup 9B (Selektif Ramah Predator)',
        simpleCategory: 'Obat Kutu Ramah Musuh Alami',
        applicationMethod: 'Semprot Daun',
        dosePerLiter: '0,5–0,75 gram / liter air',
        dosePerTank16L: '8–12 gram / tangki 16 L',
        practicalMeasure: '± 2–3 sendok teh peres per tangki 16 L',
        applicationSchedule: 'Paling aman untuk kumbang koksi pemakan kutu; semprot sore hari, ulang 7 hari bila masih padat.',
        calculatorPreset: { doseMode: 'per_liter', doseValue: 0.6, unit: 'gram', label: 'Plenum 50 WG (0,6 g/L)' },
      },
    ],
  },
  {
    optId: 'tikus',
    name: 'Hama Tikus Kebun',
    badge: 'Gropyokan & Umpan Tertutup',
    threshold: 'Ada benih hilang digali tikus atau tongkol di pinggir kebun mulai digigit sobek.',
    firstAction: 'Babat bersih semak dan rumput tinggi di pematang kebun; lakukan gropyokan bersama petani sekitar sebelum tanam.',
    bio: 'Pasang pagar plastik + perangkap bubu di pinggir lahan dan pelihara burung hantu (Tyto alba).',
    chem: 'Pasang umpan racun tikus bentuk blok di dalam potongan bambu tertutup sepanjang jalur tikus di pematang.',
    rotation: 'Wajib dilakukan serempak satu hamparan sebelum tanam dan saat jagung mulai mengisi tongkol.',
    safety: 'WAJIB ditaruh di dalam tabung bambu tertutup, jauh dari anak-anak, ayam, bebek, dan hewan peliharaan. Cuci tangan pakai sabun.',
    chemicalOptions: [
      {
        tradeNames: 'Klerat 0.005 BB',
        alternativeBrands: ['Petrokum 0.005 RM', 'Racumin Wax Block', 'Mao Wang (ikuti label resmi)'],
        activeIngredient: 'Brodifakum 0,005% (atau Kumatetralil 0,0375%)',
        resistanceGroup: 'Rodentisida Umpan Blok Siap Pakai',
        simpleCategory: 'Umpan Racun Tikus Blok',
        applicationMethod: 'Umpan Padat',
        dosePerLiter: 'Umpan padat siap pakai (TIDAK untuk dilarutkan air)',
        dosePerTank16L: '± 1–2 kg blok umpan per hektare sepanjang pematang',
        practicalMeasure: '2–3 potong blok umpan per tabung bambu (jarak antar tabung 10–15 meter)',
        applicationSchedule: 'Pasang sore hari seminggu sebelum tanam dan saat tongkol mulai berisi; cek & isi ulang tiap 3–4 hari sampai umpan tidak dimakan lagi.',
      },
    ],
  },
];

export const HARA_CORRECTION_OPTIONS: Record<HaraNutrientId, ChemicalProductOption[]> = {
  N: [
    {
      tradeNames: 'Urea (Pupuk Indonesia)',
      alternativeBrands: ['Nitrea', 'Urea Pusri', 'Urea Petrokimia / PIM'],
      activeIngredient: 'Nitrogen (N) 46% — Pupuk Akar Utama',
      resistanceGroup: 'Pupuk Tanah · Makro Primer N',
      simpleCategory: 'Pupuk Tabur / Tugal Utama',
      applicationMethod: 'Tabur / Tugal Tanah',
      dosePerLiter: 'Ditugal 5–7 cm dari batang lalu ditutup tanah',
      dosePerTank16L: '50–100 kg/ha tambahan (umur 21–42 hari)',
      practicalMeasure: '± ½–1 sendok teh (± 2–3 gram) Urea per lubang tanaman saat tanah lembap',
      applicationSchedule: 'Paling efektif diberikan di umur 21–42 hari. Wajib ditimbun tanah agar pupuk tidak menguap terkena matahari.',
    },
    {
      tradeNames: 'Gandasil D (Pupuk Daun)',
      alternativeBrands: ['Mamigro Hijau Super N', 'Sampurna D', 'Growmore 32-10-10'],
      activeIngredient: 'NPK larut air tinggi Nitrogen + unsur mikro',
      resistanceGroup: 'Suplemen Foliar · Penolong Sementara',
      simpleCategory: 'Pupuk Semprot Daun (Pelengkap)',
      applicationMethod: 'Semprot Daun',
      dosePerLiter: '2–3 gram / liter air (Growmore: 1–2 g/L)',
      dosePerTank16L: '32–48 gram / tangki 16 L',
      practicalMeasure: '± 3–4 sendok makan peres per tangki 16 L',
      applicationSchedule: 'Hanya sebagai penolong cepat saat akar terganggu hujan/genangan (umur 15–40 hari), pagi 06.30–09.00. Tetap wajib beri Urea tanah.',
      calculatorPreset: { doseMode: 'per_liter', doseValue: 2, unit: 'gram', label: 'Gandasil D / Mamigro (2 g/L)' },
    },
    {
      tradeNames: 'Bayfolan (Pupuk Daun Cair)',
      alternativeBrands: ['Ambition Bayer (1–2 ml/L)', 'BiotoGrow Cair (2–3 tutup/tangki)'],
      activeIngredient: 'NPK cair + hara mikro (atau Asam Amino pemulih stres)',
      resistanceGroup: 'Suplemen Foliar Cair',
      simpleCategory: 'Pupuk Semprot Cair (Pengganti)',
      applicationMethod: 'Semprot Daun',
      dosePerLiter: '2 ml / liter air',
      dosePerTank16L: '32 ml / tangki 16 L',
      practicalMeasure: '± 2 sendok makan (atau 2–3 tutup botol 10 ml) per tangki 16 L',
      applicationSchedule: 'Alternatif praktis bentuk cair pada umur 14–35 hari saat tanaman lesu habis tergenang; semprot pagi/sore.',
      calculatorPreset: { doseMode: 'per_liter', doseValue: 2, unit: 'ml', label: 'Bayfolan Cair (2 ml/L)' },
    },
  ],
  P: [
    {
      tradeNames: 'SP-36 Petrokimia',
      alternativeBrands: ['TSP Petrokimia', 'Fertiphos Pak Tani', 'Saprodap', 'NPK Phonska'],
      activeIngredient: 'Fosfat (P₂O₅) 36% (SP-36) atau 20% (Fertiphos)',
      resistanceGroup: 'Pupuk Dasar Tanah · Makro P',
      simpleCategory: 'Pupuk Dasar di Tanah',
      applicationMethod: 'Tabur / Tugal Tanah',
      dosePerLiter: 'Ditugal/sebar di alur dekat benih saat awal tanam',
      dosePerTank16L: '100–150 kg/ha pada pupuk dasar (0–7 hari)',
      practicalMeasure: '± ½–1 sendok teh (± 2–3 gram) SP-36 per lubang tanam di umur 0–7 hari',
      applicationSchedule: 'Wajib diberikan di awal tanam (0–7 hari). Jika tanah masam, beri kapur Dolomit 2–3 minggu sebelum tanam agar Fosfor mudah diserap.',
    },
    {
      tradeNames: 'Ultradap Pak Tani (MAP)',
      alternativeBrands: ['Meroke MAP', 'Growmore 10-55-10'],
      activeIngredient: 'Fosfat (P₂O₅) 60% + Nitrogen 12% larut air penuh',
      resistanceGroup: 'Foliar P Tinggi · Fase Awal',
      simpleCategory: 'Pupuk Semprot Daun (Fase Muda)',
      applicationMethod: 'Semprot Daun',
      dosePerLiter: '2–4 gram / liter air',
      dosePerTank16L: '32–64 gram / tangki 16 L',
      practicalMeasure: '± 2–4 sendok makan penuh per tangki 16 L',
      applicationSchedule: 'Sangat baik disemprot pagi/sore pada umur 10–35 hari bila bibit tampak kerdil keunguan; ulang 1× selang 10 hari.',
      calculatorPreset: { doseMode: 'per_liter', doseValue: 3, unit: 'gram', label: 'Ultradap Pak Tani (3 g/L)' },
    },
    {
      tradeNames: 'MKP Pak Tani',
      alternativeBrands: ['Meroke MKP', 'Gandasil B (2–3 g/L)'],
      activeIngredient: 'Fosfat (P₂O₅) 52% + Kalium (K₂O) 34% larut air',
      resistanceGroup: 'Foliar P + K · Menjelang Berbunga',
      simpleCategory: 'Pupuk Semprot Menjelang Bunga',
      applicationMethod: 'Semprot Daun',
      dosePerLiter: '2–4 gram / liter air',
      dosePerTank16L: '32–64 gram / tangki 16 L',
      practicalMeasure: '± 3–5 sendok makan peres per tangki 16 L',
      applicationSchedule: 'Semprot pagi/sore menjelang keluar bunga hingga awal isi tongkol (umur 40–60 hari) untuk membantu tongkol besar dan padat.',
      calculatorPreset: { doseMode: 'per_liter', doseValue: 3, unit: 'gram', label: 'MKP Pak Tani (3 g/L)' },
    },
  ],
  K: [
    {
      tradeNames: 'KCl / MOP Mahkota',
      alternativeBrands: ['KCl Petrokimia', 'ZK Petrokimia (K₂O 50% + S 17%)', 'NPK Mutiara 16-16-16'],
      activeIngredient: 'Kalium (K₂O) 60% — Pupuk Akar Utama',
      resistanceGroup: 'Pupuk Tanah · Makro Primer K',
      simpleCategory: 'Pupuk Tabur / Tugal Utama',
      applicationMethod: 'Tabur / Tugal Tanah',
      dosePerLiter: 'Ditugal 5–7 cm dari batang (bukan semprot)',
      dosePerTank16L: '50–100 kg/ha (pupuk dasar + susulan umur 21–25 hari)',
      practicalMeasure: '± ½ sendok teh (± 1,5–2 gram) KCl per tanaman + pakai jerami sebagai mulsa',
      applicationSchedule: 'Berikan saat pupuk dasar (0–7 hari) dan susulan pertama (21–25 hari) agar batang kuat tidak mudah roboh.',
    },
    {
      tradeNames: 'KNO₃ Putih Pak Tani (Kristal)',
      alternativeBrands: ['Meroke KNO₃ Kristal', 'KNO₃ Merah CPN', 'MKP Pak Tani'],
      activeIngredient: 'Kalium (K₂O) 45–46% + Nitrogen Nitrat 13%',
      resistanceGroup: 'Foliar Pengisian Tongkol',
      simpleCategory: 'Pupuk Semprot Isi Tongkol',
      applicationMethod: 'Semprot Daun',
      dosePerLiter: '2–4 gram / liter air',
      dosePerTank16L: '32–64 gram / tangki 16 L',
      practicalMeasure: '± 3–5 sendok makan peres per tangki 16 L',
      applicationSchedule: 'Semprot pagi/sore saat umur 45–65 hari (keluar rambut s/d awal isi biji), 1–2× selang 10–14 hari sebagai tambahan di atas KCl tanah.',
      calculatorPreset: { doseMode: 'per_liter', doseValue: 3, unit: 'gram', label: 'KNO₃ Putih Pak Tani (3 g/L)' },
    },
    {
      tradeNames: 'Gandasil B (Bunga & Buah)',
      alternativeBrands: ['Sampurna B', 'Mamigro Ungu', 'Growmore 6-30-30 (1–2 g/L)'],
      activeIngredient: 'NPK larut air tinggi Kalium & Fosfat + mikro',
      resistanceGroup: 'Foliar Generatif Alternatif',
      simpleCategory: 'Pupuk Semprot Alternatif (Pengganti)',
      applicationMethod: 'Semprot Daun',
      dosePerLiter: '2–3 gram / liter air',
      dosePerTank16L: '32–48 gram / tangki 16 L',
      practicalMeasure: '± 3–4 sendok makan peres per tangki 16 L',
      applicationSchedule: 'Pengganti jika KNO₃ Putih tidak ada di kios; semprot pagi/sore pada fase pembentukan & pengisian tongkol (45–65 hari).',
      calculatorPreset: { doseMode: 'per_liter', doseValue: 2.5, unit: 'gram', label: 'Gandasil B / Sampurna B (2,5 g/L)' },
    },
  ],
  Mg: [
    {
      tradeNames: 'Kapur Dolomit Super',
      alternativeBrands: ['Dolomit Petrokimia', 'Kieserite Mahkota (MgO 26%)'],
      activeIngredient: 'Magnesium (MgO) 18–22% + Kalsium (CaO) 30%',
      resistanceGroup: 'Pembenah Tanah · Makro Sekunder Mg',
      simpleCategory: 'Kapur / Pupuk Tanah Utama',
      applicationMethod: 'Tabur / Tugal Tanah',
      dosePerLiter: 'Sebar rata saat olah tanah (Kieserite: tugal terpisah)',
      dosePerTank16L: 'Dolomit: 500–1.500 kg/ha · Kieserite: 50–75 kg/ha',
      practicalMeasure: 'Kieserite tugal: ± ¼–½ sendok teh per tanaman (jarak ≥ 2–3 minggu dari Urea)',
      applicationSchedule: 'Taburkan Dolomit 2–3 minggu sebelum tanam. JANGAN dicampur bersamaan dengan Urea/ZA agar pupuk tidak menguap.',
    },
    {
      tradeNames: 'MerokeMAG-S (Magnesium Sulfat)',
      alternativeBrands: ['Pak Tani Magnesium Sulfat', 'Garam Inggris Pertanian (MgSO₄)'],
      activeIngredient: 'Magnesium (MgO) 16% + Belerang (S) 13% larut air',
      resistanceGroup: 'Foliar Cepat Mg + S',
      simpleCategory: 'Pupuk Semprot Daun (Cepat)',
      applicationMethod: 'Semprot Daun',
      dosePerLiter: '2–4 gram / liter air',
      dosePerTank16L: '32–64 gram / tangki 16 L',
      practicalMeasure: '± 3–5 sendok makan peres per tangki 16 L',
      applicationSchedule: 'Semprot pagi (06.30–09.00) begitu garis kuning Mg terlihat di umur 25–45 hari; ulang 1× selang 10 hari bila perlu.',
      calculatorPreset: { doseMode: 'per_liter', doseValue: 3, unit: 'gram', label: 'MerokeMAG-S (3 g/L)' },
    },
  ],
  S: [
    {
      tradeNames: 'ZA Petrokimia (Amonium Sulfat)',
      alternativeBrands: ['ZA Pusri', 'ZA Plus / ZA Non-Subsidi'],
      activeIngredient: 'Nitrogen (N) 21% + Belerang (S) 24%',
      resistanceGroup: 'Pupuk Tanah · Pengganti Sebagian Urea',
      simpleCategory: 'Pupuk Tabur / Tugal Utama',
      applicationMethod: 'Tabur / Tugal Tanah',
      dosePerLiter: 'Ditugal di tanah menggantikan sebagian Urea',
      dosePerTank16L: '50–100 kg/ha ZA pada susulan pertama (21–25 hari)',
      practicalMeasure: '± ½ sendok teh (± 1,5–2 gram) ZA per tanaman, tugal lalu tutup tanah',
      applicationSchedule: 'Berikan saat pemupukan susulan pertama (umur 21–25 hari) menggantikan 25–50 kg Urea agar pucuk cepat hijau lagi.',
    },
    {
      tradeNames: 'NPK Phonska 15-10-12 (+10% S)',
      alternativeBrands: ['NPK Phonska Plus 15-15-15 (+9% S & Zn)', 'Pupuk ZK Petrokimia (+17% S)'],
      activeIngredient: 'NPK Majemuk + Belerang (S) 9%–10%',
      resistanceGroup: 'Pupuk Majemuk Tanah Berbelerang',
      simpleCategory: 'Pupuk Majemuk Pengganti ZA',
      applicationMethod: 'Tabur / Tugal Tanah',
      dosePerLiter: 'Ditugal di tanah saat pupuk dasar atau susulan I',
      dosePerTank16L: '150–300 kg/ha sesuai rencana pupuk kebun',
      practicalMeasure: '± 1 sendok teh (± 3–4 gram) per lubang tanaman, tugal lalu timbun',
      applicationSchedule: 'Pilihan praktis bila ZA kosong di kios tani; langsung memasok Belerang bersama N, P, dan K sekaligus.',
    },
    {
      tradeNames: 'MerokeMAG-S (Semprot Cepat)',
      alternativeBrands: ['Pak Tani Magnesium Sulfat', 'Garam Inggris Pertanian (MgSO₄)'],
      activeIngredient: 'Belerang (S) 13% + Magnesium (MgO) 16% larut air',
      resistanceGroup: 'Foliar Penolong Cepat S + Mg',
      simpleCategory: 'Pupuk Semprot Penolong Cepat',
      applicationMethod: 'Semprot Daun',
      dosePerLiter: '2–4 gram / liter air',
      dosePerTank16L: '32–64 gram / tangki 16 L',
      practicalMeasure: '± 3–5 sendok makan peres per tangki 16 L',
      applicationSchedule: 'Semprot pagi hari untuk membantu pucuk cepat hijau kembali sambil menunggu pupuk tanah ZA/Phonska terserap akar.',
      calculatorPreset: { doseMode: 'per_liter', doseValue: 3, unit: 'gram', label: 'MerokeMAG-S (3 g/L)' },
    },
  ],
  Zn: [
    {
      tradeNames: 'Zinc Sulfat (ZnSO₄·7H₂O)',
      alternativeBrands: ['Pupuk Seng Mikro Pak Tani', 'NPK Phonska Plus (+2.000 ppm Zn untuk tanah)'],
      activeIngredient: 'Seng / Zinc (Zn) 21%–35% larut air',
      resistanceGroup: 'Koreksi Mikro Zn · Semprot & Tanah',
      simpleCategory: 'Pupuk Seng Bubuk (Utama)',
      applicationMethod: 'Semprot Daun',
      dosePerLiter: '3–5 gram / liter air (atau 10–20 kg/ha di tanah)',
      dosePerTank16L: '48–80 gram / tangki 16 L',
      practicalMeasure: '± 4–6 sendok makan peres per tangki 16 L',
      applicationSchedule: 'Semprot pagi/sore di umur 15–28 hari bila pita putih pangkal daun bukan Bulai; ulang 1× selang 10–14 hari. Jangan dicampur Dolomit.',
      calculatorPreset: { doseMode: 'per_liter', doseValue: 4, unit: 'gram', label: 'Zinc Sulfat ZnSO₄ (4 g/L)' },
    },
    {
      tradeNames: 'YaraVita Zintrac 700 (Cair Pekat)',
      alternativeBrands: ['Mikrosil Zn Cair', 'Zinkro Cair'],
      activeIngredient: 'Seng / Zinc (Zn) pekat 700 g/L (cair)',
      resistanceGroup: 'Koreksi Mikro Zn · Cair Pekat',
      simpleCategory: 'Pupuk Seng Cair (Praktis)',
      applicationMethod: 'Semprot Daun',
      dosePerLiter: '1–2 ml / liter air',
      dosePerTank16L: '16–32 ml / tangki 16 L',
      practicalMeasure: '± 1–2 sendok makan (atau 1,5–3 tutup botol 10 ml) per tangki 16 L',
      applicationSchedule: 'Kocok botol dulu sebelum dituang. Semprot pagi/sore di umur 15–30 hari; sangat cepat menghilangkan belang putih daun muda.',
      calculatorPreset: { doseMode: 'per_liter', doseValue: 1.5, unit: 'ml', label: 'YaraVita Zintrac 700 (1,5 ml/L)' },
    },
    {
      tradeNames: 'MerokeVITAFLEX (Mikro Kelat)',
      alternativeBrands: ['MerokeFITOFLEX', 'Sampurna D (dosis 2 g/L)'],
      activeIngredient: 'Kelat Mikro Lengkap (Fe, Mn, Zn 1,65%, Cu, B 1%, Mo)',
      resistanceGroup: 'Mikro Kelat Dosis Sangat Hemat',
      simpleCategory: 'Pupuk Mikro Lengkap (Dosis Tipis)',
      applicationMethod: 'Semprot Daun',
      dosePerLiter: '0,125–0,15 gram / liter air (SANGAT HEMAT!)',
      dosePerTank16L: '2–2,5 gram per tangki 16–20 L (75–100 g/ha)',
      practicalMeasure: '± ½ sendok teh peres saja per tangki 16 L (JANGAN berlebihan!)',
      applicationSchedule: 'Alternatif mikro lengkap bila Zn tunggal kosong. Semprot pagi/sore umur 15–30 hari dan ulang 14 hari bila perlu.',
      calculatorPreset: { doseMode: 'per_liter', doseValue: 0.15, unit: 'gram', label: 'MerokeVITAFLEX (2,5 g/tangki)' },
    },
  ],
  B: [
    {
      tradeNames: 'Fertibor / Meroke BORON',
      alternativeBrands: ['Borate 48', 'Mahkota Boron'],
      activeIngredient: 'Boron murni ~15% B (setara 47–48% B₂O₃)',
      resistanceGroup: 'Mikro Boron Murni · Dosis Sangat Ketat',
      simpleCategory: 'Pupuk Boron Murni (Hati-hati Takaran)',
      applicationMethod: 'Semprot Daun',
      dosePerLiter: '0,5–1 gram / liter air (JANGAN LEBIH!)',
      dosePerTank16L: '8–16 gram / tangki 16 L (tanah: maks 1–2 kg/ha)',
      practicalMeasure: '± 2–3 sendok teh peres (atau 1 sdm peres) per tangki 16 L',
      applicationSchedule: 'Semprot HANYA 1–2× menjelang keluar bunga jantan (umur 40–50 hari). Takaran berlebih cepat membakar pinggir daun.',
      calculatorPreset: { doseMode: 'per_liter', doseValue: 0.75, unit: 'gram', label: 'Fertibor / Meroke BORON (0,75 g/L)' },
    },
    {
      tradeNames: 'Karate Plus Boroni',
      alternativeBrands: ['YaraLiva Nitrabor', 'Kalsium Boron Pak Tani'],
      activeIngredient: 'Kalsium (CaO) 26% + Nitrogen 15,5% + Boron 0,2–0,3%',
      resistanceGroup: 'Kalsium Nitrat + Boron (Lebih Aman)',
      simpleCategory: 'Pupuk Kalsium + Boron (Aman)',
      applicationMethod: 'Semprot Daun',
      dosePerLiter: '2–4 gram / liter air',
      dosePerTank16L: '32–64 gram / tangki 16 L',
      practicalMeasure: '± 3–5 sendok makan peres per tangki 16 L',
      applicationSchedule: 'Lebih aman dari risiko bakar daun dibanding Boron murni. Semprot pagi/sore umur 40–55 hari untuk mencegah tongkol ompong.',
      calculatorPreset: { doseMode: 'per_liter', doseValue: 2.5, unit: 'gram', label: 'Karate Plus Boroni (2,5 g/L)' },
    },
  ],
};

export const FOLIAR_NUTRITION_GUIDE: FoliarNutritionGuide = {
  summaryVerdict:
    'Boleh dipakai sebagai PELENGKAP / PENOLONG CEPAT, tetapi TIDAK BISA menggantikan pupuk tabur di tanah (Urea, SP-36, KCl, NPK).',
  coreFunction:
    'Pupuk semprot daun (sering disebut "nutrisi") bekerja cepat masuk lewat pori-pori daun. Paling terasa manfaatnya untuk hara mikro (Seng, Boron, Magnesium) yang butuh sedikit, serta memulihkan jagung yang stres habis hujan deras atau kekeringan.',
  whenRecommended: [
    'Daun muda belang putih (kurang Seng) atau menjelang keluar bunga butuh Boron/Kalium agar ujung tongkol terisi penuh.',
    'Jagung terlihat lesu setelah tergenang air, kemarau singkat, atau habis kena ulat—semprot pupuk daun ringan 1–2× membantu daun cepat segar.',
    'Pupuk tabur di tanah (Dasar + Susulan) sudah lengkap, lalu ingin tambahan dorongan pengisian tongkol di umur 45–65 hari.',
  ],
  whenNotNeeded: [
    'Pupuk tabur (Urea/NPK/KCl) dikurangi atau tidak diberikan lalu berharap diganti dengan semprot "nutrisi" botolan—hasil tetap turun.',
    'Jagung sudah hijau subur seragam dan pupuk tanah lengkap—semprot rutin tiap minggu hanya memboroskan biaya.',
    'Disemprot saat siang terik (10.30–14.30) karena cepat menguap dan berisiko membakar tepi daun.',
  ],
  applicationRules: [
    'Semprot pagi hari (06.30–09.00) atau sore hari (15.30–17.30) saat udara sejuk dan angin tenang.',
    'Ikuti takaran kemasan: bubuk pupuk daun umumnya 2–3 g/L (± 3–4 sdm/tangki 16 L); nutrisi cair 1–2 ml/L (± 1–2 sdm/tangki 16 L).',
    'Jangan dicampur sekaligus dengan obat yang bersifat kapur/basa kuat atau mencampur terlalu banyak produk dalam 1 tangki.',
  ],
  categories: [
    {
      category: 'Pupuk Daun Makro (Pertumbuhan & Tongkol)',
      examples: 'Gandasil D/B, Mamigro Hijau/Ungu, Sampurna D/B, Growmore, Ultradap, MKP Pak Tani, KNO₃ Putih, Bayfolan',
      role: 'Membantu daun hijau cepat di masa muda (D/Ultradap/Bayfolan) atau membantu isi tongkol padat di masa berbuah (B/MKP/KNO₃).',
      doseAndPractical: 'Bubuk: 2–3 g/L (± 3–4 sdm per tangki 16 L) · Cair: 2 ml/L (± 2 sdm per tangki)',
      bestTiming: '1–2× pada umur 15–35 hari (masa daun) atau umur 45–65 hari (isi tongkol).',
    },
    {
      category: 'Pupuk Mikro Semprot (Seng, Boron, Magnesium)',
      examples: 'Zinc Sulfat, YaraVita Zintrac, MerokeVITAFLEX, Fertibor, Karate Plus Boroni, MerokeMAG-S',
      role: 'Paling manjur mengatasi belang putih (Seng), garis kuning (Magnesium), dan tongkol ompong (Boron).',
      doseAndPractical: 'ZnSO₄/MgSO₄: 3–4 g/L (± 3–5 sdm) · Zintrac: 1–2 ml/L · VITAFLEX: ½ sdt/tangki · Boron murni: 2–3 sdt/tangki',
      bestTiming: 'Seng di umur 15–28 hari; Boron menjelang keluar bunga (40–50 hari).',
    },
    {
      category: 'Vitamin / Pemulih Stres (Asam Amino & ZPT)',
      examples: 'Ambition Bayer, Atonik, Megafol, BiotoGrow',
      role: 'Membantu jagung cepat pulih setelah tergenang hujan, kekeringan, atau stres obat rumput.',
      doseAndPractical: 'Ambition: 1–2 ml/L (1–2 tutup botol/tangki) · Atonik: 0,5–1 ml/L (½–1 tutup/tangki)',
      bestTiming: 'Dipakai seperlunya saat tanaman mengalami stres cuaca atau menjelang keluar bunga.',
    },
  ],
};

export const EAR_LEAF_SAMPLING_PROTOCOL: EarLeafProtocolItem[] = [
  {
    title: 'Waktu Pengambilan Sampel Tepat (Fase Silking R1)',
    detail:
      'Ambil sampel Daun Tongkol (Ear Leaf) tepat saat 50% tanaman di blok telah mengeluarkan rambut tongkol segar (Silking / R1, sekitar 50–58 HST).',
  },
  {
    title: 'Bagian Daun yang Diambil',
    detail:
      'Petik daun yang menempel tepat di ruas tongkol utama (atau daun tepat di bawah tongkol teratas), ambil 15–20 lembar acak mewakili 1 blok seragam (pola huruf W).',
  },
  {
    title: 'Alternatif Lapang Praktis (BWD + PUTK)',
    detail:
      'Jika tidak mengirim daun ke laboratorium, kombinasikan Bagan Warna Daun (BWD) pada umur 21–35 HST (V6–V10) dan Perangkat Uji Tanah Kering (PUTK) sebelum tanam.',
  },
  {
    title: 'PAKAR · Interpretasi Ambang Kritis Daun Tongkol (Balitsereal/IFA)',
    detail:
      'Standar kecukupan Daun Tongkol R1: N = 2,80–3,50% · P = 0,25–0,45% · K = 1,80–2,50% · Mg = 0,20–0,50% · S = 0,18–0,40% · Zn = 20–60 ppm · B = 5–25 ppm.',
    expertOnly: true,
  },
];

export const FIVE_STEP_VALIDATION_DATA: FiveStepStepItem[] = [
  {
    stepNumber: 1,
    title: 'Cek Pucuk & Daun Muda',
    detail:
      'Buka pelan corong pucuk jagung di pagi hari. Lihat apakah ada kotoran serbuk basah dan ulat (Ulat Grayak), pucuk layu mati (Lalat Bibit), daun pucuk kuning merata (kurang Belerang), atau belang putih di pangkal daun muda (kurang Seng).',
    photoHint: 'Foto jarak dekat bagian dalam pucuk dan pangkal daun paling muda.',
  },
  {
    stepNumber: 2,
    title: 'Cek Daun Tua Bagian Bawah',
    detail:
      'Lihat warna daun paling bawah: kuning berbentuk huruf "V" di tengah = kurang Nitrogen; pinggir daun kering gosong = kurang Kalium; garis kuning panjang di sela tulang daun = kurang Magnesium; warna ungu di bibit kecil = kurang Fosfor.',
    photoHint: 'Foto satu helai daun tua dari pangkal sampai ujung.',
  },
  {
    stepNumber: 3,
    title: 'Balik Daun Pagi Hari (Cek Jamur)',
    detail:
      'Balik daun yang bergaris kuning-putih pada pagi hari (05.30–07.00): bila ada tepung putih halus berarti Penyakit Bulai (segera cabut!). Bila bercak besar seperti cerutu = Hawar Daun; bintil serbuk oranye = Karat Daun.',
    photoHint: 'Foto sisi bawah daun di tempat terang agar tepung/bercak terlihat jelas.',
  },
  {
    stepNumber: 4,
    title: 'Cek Batang, Ruas & Genangan Air',
    detail:
      'Periksa ketiak daun dan pangkal batang: ada lubang bulat dengan serbuk kotoran berarti Penggerek Batang. Bila pangkal batang lembek busuk cokelat atau tanah tergenang air, berarti Busuk Batang / kurang parit air.',
    photoHint: 'Foto pangkal batang atau lubang gerekan serta kondisi tanah sekitarnya.',
  },
  {
    stepNumber: 5,
    title: 'Jalan Keliling 20 Tanaman & Cek Tongkol',
    detail:
      'Jalan zig-zag (pola huruf W) memeriksa 20 tanaman acak. Perhatikan apakah kerusakan hanya di pinggir dekat semak (sering Tikus), mengumpul di tempat becek (genangan), atau merata di seluruh kebun (kurang pupuk/penyakit meluas).',
    photoHint: 'Foto barisan kebun dari jauh dan ujung tongkol bila sudah berbuah.',
  },
];

export const DOKTER_JAGUNG_REFERENCES: ReferenceItem[] = [
  {
    source: 'Balitsereal / ICERI (Kementan RI)',
    year: '2023',
    topic: 'Teknologi Budidaya Jagung Hibrida & Komposit, Pemupukan Berimbang BWD & PUTK, serta Pengendalian Bulai dan FAW.',
  },
  {
    source: 'Balai Penelitian Tanah (Balittanah)',
    year: '2022',
    topic: 'Panduan Perangkat Uji Tanah Kering (PUTK) untuk Penetapan Dosis P, K, dan Kebutuhan Kapur Dolomit Lahan Jagung.',
  },
  {
    source: 'CIMMYT / FAO Maize Field Guide',
    year: '2023',
    topic: 'Identifikasi Lapangan Defisiensi Hara, Pengelolaan Ulat Grayak (Spodoptera frugiperda), dan Standar Kadar Air Simpan 14%.',
  },
  {
    source: 'Badan Pangan Nasional / SNI 8926',
    year: '2022',
    topic: 'Standar Mutu Jagung Pipilan Kering (Kadar Air Acuan 14%) dan Konversi Bobot Panen Basah/Tongkol.',
  },
];
