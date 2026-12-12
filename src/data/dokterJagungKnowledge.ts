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
    position: 'Daun tua / bawah lebih dulu menguning, lalu naik ke tengah jika parah.',
    mobility: 'Hara mobil di tanaman; N dialihkan dari daun bawah ke pucuk dan pengisian tongkol.',
    sign: 'Kuning berbentuk huruf "V" terbalik mulai dari ujung daun tua sepanjang tulang daun tengah.',
    diff: 'Bukan Kalium (K menguning/mengering di pinggir daun luar, bukan tengah membentuk huruf V), bukan Sulfur (S kuning pucat merata di daun muda pucuk), bukan genangan akar sesaat.',
    action: 'Cek skor BWD (Bagan Warna Daun). Pada fase V6–V10 (21–42 HST), beri Urea tugal 5–7 cm dari batang lalu timbun. Jika sudah lewat fase V12/R1, urea tanah kurang efektif—fokus tata air dan evaluasi musim tanam berikutnya.',
    critical: 'Ambang kritis Daun Tongkol (Silking R1): < 2,75–2,80% N; Skor BWD < 3,5 saat V6–V10.',
    sampling: 'Ukur BWD pada daun termuda yang membuka sempurna (sebelum keluar malai) atau uji Daun Tongkol saat 50% rambut tongkol keluar (R1).',
    treatmentConfirmationRequired: true,
    expertExtra: 'Jika skor BWD ≥ 4,5 (hijau pekat), tahan pemupukan N tambahan agar batang tidak sukulen dan mudah rebah atau terserang hawar daun.',
    checks: [
      { t: 'Gejala mulai di daun paling bawah/tua, daun pucuk masih lebih hijau', w: 2 },
      { t: 'Pola kuning membentuk huruf "V" dari ujung mengikuti tulang daun tengah (midrib)', w: 2, confirm: true },
      { t: 'Skor BWD < 3,5 atau tanaman belum mendapat Urea Susulan I/II tepat waktu', w: 2, confirm: true },
      { t: 'Tepi daun masih relatif utuh (bukan gosong dari pinggir luar)', w: 1 },
      { t: 'RED FLAG · Terjadi setelah hujan deras menggenang > 4 hari atau tanah tergenang air', w: 3, red: true },
      { t: 'RED FLAG · Kuning merata dimulai dari daun muda paling atas/pucuk (lebih condong ke Sulfur)', w: 2, red: true },
      { t: 'PAKAR · Daun Tongkol saat R1 menunjukkan N < 2,8% atau riwayat pencucian N berat di tanah pasir', w: 2, expert: true, confirm: true },
    ],
  },
  P: {
    id: 'P',
    name: 'Fosfor (P)',
    img: '/assets/jagung/corn_def_phosphorus_k.jpg',
    diagramId: 'hara_p',
    position: 'Daun tua/bawah & pelepah pada bibit muda (fase V2–V6).',
    mobility: 'Mobil; kekurangan berat terjadi pada fase awal saat suhu tanah dingin atau pH sangat masam.',
    sign: 'Tepi dan helaian daun tua berubah warna menjadi ungu kemerahan (antocyanin) disertai pertumbuhan kerdil.',
    diff: 'Hati-hati dengan sifat genetik varietas tertentu yang batang bawahnya memang agak kemerahan sejak awal; bedakan juga dari kerusakan akar oleh nematoda, tanah terlalu padat, atau dingin berkepanjangan.',
    action: 'Berikan pupuk SP-36 / TSP atau NPK tinggi P pada pemupukan Dasar (0–7 HST) di lubang/alur dekat benih. Jika pH tanah < 5,2 (tanah masam PMK), aplikasikan Dolomit 2–3 minggu sebelum tanam agar Fosfat tidak terikat Al/Fe.',
    critical: 'Ambang kritis Daun Tongkol (R1): < 0,25% P; hasil PUTK status P Rendah.',
    sampling: 'Cek uji PUTK status P tanah pra-tanam dan amati fase V2–V6 sebelum tinggi tanaman > 50 cm.',
    treatmentConfirmationRequired: true,
    expertExtra: 'Pada tanah masam pH < 5,0, penambahan SP-36 tanpa pengapuran Dolomit akan cepat terfiksasi Al³⁺/Fe³⁺.',
    checks: [
      { t: 'Daun bagian bawah/pelepah berwarna ungu kemerahan pada fase V2–V6', w: 2, confirm: true },
      { t: 'Pertumbuhan tanaman lambat, batang kurus dan perakaran dangkal', w: 2 },
      { t: 'Belum diberi SP-36 / TSP / NPK saat pemupukan dasar (0–7 HST)', w: 2, confirm: true },
      { t: 'Kondisi tanah masam (PMK) atau suhu tanah dingin/lembap awal tanam', w: 1 },
      { t: 'RED FLAG · Warna ungu hanya tipis di pangkal batang varietas tertentu sementara tanaman subur normal', w: 3, red: true },
      { t: 'PAKAR · Hasil PUTK menunjukkan status P Rendah atau Daun Tongkol < 0,25% P', w: 2, expert: true, confirm: true },
    ],
  },
  K: {
    id: 'K',
    name: 'Kalium (K)',
    img: '/assets/aistudio/Gemini_Generated_Image_z5rfr0z5rfr0z5rf_847dc4aa.jpeg',
    imgPositionClass: 'object-[50%_82%]',
    diagramId: 'hara_k',
    position: 'Daun tua / bagian bawah tanaman, menyebar naik saat pengisian tongkol.',
    mobility: 'Hara sangat mobil; sangat menentukan kekuatan batang (tahan rebah) dan pengisian ujung tongkol.',
    sign: 'Kuning lalu mengering kecokelatan (gosong/nekrosis) tepat di sepanjang tepi/pinggir daun tua, sementara tulang daun tengah tetap hijau.',
    diff: 'Bukan Nitrogen (N kuning di tengah membentuk V), bukan kekeringan (menggulung merata siang hari), bukan hawar daun (bercak memanjang di tengah helaian seperti cerutu).',
    action: 'Berikan KCl (MOP) atau NPK sesuai dosis dasar + Susulan I (21–25 HST). Manfaatkan pengembalian jerami/brangkasan jagung sebagai mulsa karena kaya Kalium (>60% K tanaman berada di batang & daun).',
    critical: 'Ambang kritis Daun Tongkol (R1): < 1,75–1,80% K; berdampak ujung tongkol ompong/tidak terisi penuh.',
    sampling: 'Cek tepi daun bawah mulai V6–R1 dan periksa ujung tongkol apakah biji gagal terisi hingga ujung.',
    treatmentConfirmationRequired: true,
    expertExtra: 'Uji PUTK K Rendah sering memicu batang rebah (stalk lodging) dan serangan busuk batang Fusarium di fase pengisian biji.',
    checks: [
      { t: 'Kuning lalu gosong kecokelatan dimulai dari pinggir/tepi luar daun tua', w: 2, confirm: true },
      { t: 'Bagian tengah sekitar tulang daun masih hijau kontras dengan tepinya', w: 2 },
      { t: 'Dosis KCl/NPK belum terpenuhi atau jerami panen sebelumnya dibakar/diangkut habis', w: 2, confirm: true },
      { t: 'Ujung tongkol sering ompong atau batang terasa kurang kokoh', w: 1 },
      { t: 'RED FLAG · Bercak memanjang abu-abu/cokelat berada di tengah helaian daun (indikasi Hawar Daun Turcicum)', w: 2, red: true },
      { t: 'PAKAR · PUTK K Rendah atau analisis Daun Tongkol K < 1,80% saat Silking', w: 2, expert: true, confirm: true },
    ],
  },
  Mg: {
    id: 'Mg',
    name: 'Magnesium (Mg)',
    img: '/assets/aistudio/Gemini_Generated_Image_2yxwk02yxwk02yxw_f5f3c678.jpeg',
    diagramId: 'hara_mg',
    position: 'Daun tua / bagian bawah.',
    mobility: 'Mobil; sering muncul pada tanah berpasir, lahan kering masam (PMK), atau lahan pasang surut.',
    sign: 'Garis-garis kuning pucat memanjang sejajar antar tulang daun (klorosis interveinal) pada daun tua, kadang tepi bawah agak keunguan.',
    diff: 'Bandingkan dengan Seng/Zn (pita klorotik lebar di daun muda pucuk, bukan garis tipis di daun tua) dan virus mosaik/bulai (bercak tidak beraturan/garis putih tegas dari pangkal daun muda).',
    action: 'Aplikasikan Dolomit (CaMg(CO₃)₂) sebelum tanam atau tugal terpisah dengan jeda ≥ 21 hari dari Urea/ZA/NPK dan ≥ 14 hari dari SP-36.',
    critical: 'Ambang kritis Daun Tongkol (R1): < 0,20% Mg; sering dipicu oleh pemupukan KCl berlebihan atau pH masam.',
    sampling: 'Periksa daun tua di bawah tongkol pada fase V8–R1; cek pH tanah dengan PUTK.',
    treatmentConfirmationRequired: true,
    expertExtra: 'Jika rasio K/Mg daun tongkol > 11:1 atau pH < 5,2, prioritaskan Dolomit dibanding penambahan KCl.',
    checks: [
      { t: 'Garis kuning sejajar di sela tulang daun muncul terlebih dahulu di daun tua/bawah', w: 2, confirm: true },
      { t: 'Tulang daun tetap hijau membentuk pola garis-garis (belang) panjang', w: 2 },
      { t: 'Lahan termasuk tanah masam/berpasir dan belum diberi Dolomit sebelum tanam', w: 2, confirm: true },
      { t: 'RED FLAG · Garis klorosis putih-kuning justru muncul di daun muda/pucuk dekat pangkal (lebih mengarah ke Zn atau Bulai)', w: 3, red: true },
      { t: 'PAKAR · pH PUTK < 5,2 atau kadar Mg Daun Tongkol < 0,20%', w: 2, expert: true, confirm: true },
    ],
  },
  S: {
    id: 'S',
    name: 'Sulfur / Belerang (S)',
    img: '/assets/aistudio/Gemini_Generated_Image_l694igl694igl694_7be97917.jpeg',
    imgPositionClass: 'object-[50%_28%]',
    diagramId: 'hara_s',
    position: 'Daun muda / pucuk paling atas.',
    mobility: 'Kurang mobil di tanaman; kekurangan S tampak lebih dulu di daun muda, berkebalikan dengan N.',
    sign: 'Seluruh daun muda berwarna kuning pucat merata (termasuk tulang daun tipis), tanaman tampak kurus jika berlanjut.',
    diff: 'Pembeda utama dari Defisiensi N: N menguningkan daun TUA bawah berbentuk V; S menguningkan daun MUDA atas secara merata.',
    action: 'Gunakan sumber pupuk mengandung Sulfur seperti ZA (24% S) atau NPK Phonska 15-10-12 (+10% S) pada Susulan I (21–25 HST) menggantikan sebagian Urea.',
    critical: 'Sering terjadi pada lahan tadah hujan berpasir, tanah rendah bahan organik, atau kebun yang bertahun-tahun hanya memakai Urea + SP-36 murni tanpa ZA/Phonska.',
    sampling: 'Bandingkan warna daun paling atas (pucuk) dengan daun paling bawah.',
    treatmentConfirmationRequired: true,
    expertExtra: 'Daun Tongkol dengan rasio N:S > 18:1 mengonfirmasi defisiensi Sulfur meskipun skor N tampak cukup.',
    checks: [
      { t: 'Kuning pucat merata terjadi di daun muda/pucuk atas, sementara daun tua lebih hijau', w: 3, confirm: true },
      { t: 'Belum memakai ZA atau NPK Phonska dalam 1–2 musim tanam terakhir (hanya Urea)', w: 2, confirm: true },
      { t: 'Tanah berpasir dengan bahan organik rendah atau habis hujan lebat pencuci sulfat', w: 1 },
      { t: 'RED FLAG · Daun tua paling bawah jauh lebih kuning daripada pucuk (lebih cocok defisiensi N)', w: 3, red: true },
      { t: 'PAKAR · Daun Tongkol S < 0,18% atau rasio N:S > 18:1', w: 2, expert: true, confirm: true },
    ],
  },
  Zn: {
    id: 'Zn',
    name: 'Seng / Zinc (Zn)',
    img: '/assets/aistudio/Gemini_Generated_Image_w28ynew28ynew28y_a331e30a.jpeg',
    diagramId: 'hara_zn',
    position: 'Daun muda di bagian pangkal hingga tengah helaian (fase V3–V8).',
    mobility: 'Rendah; sering muncul pada tanah berkapur pH tinggi (>7,0), tanah sawah bekas tergenang, atau lahan pasang surut/gambut.',
    sign: 'Pita klorotik lebar berwarna kuning-keputihan pada kedua sisi tulang daun tengah di pangkal daun muda ("white bud"), tepi daun tetap hijau, ruas batang memendek.',
    diff: 'Bukan penyakit Bulai (bulai memperlihatkan tepung putih jamur di balik daun pagi hari & garis memanjang penuh hingga ujung daun); Zn tidak bertepung jamur dan pita putih menumpuk di pangkal daun muda.',
    action: 'Aplikasikan Zinc Sulfat (ZnSO₄) 10–25 kg/ha pada pemupukan Dasar atau semprot daun larutan ZnSO₄ 0,3–0,5% (3–5 g/L air) pada umur 15–25 HST secara terpisah dari kapur/Dolomit.',
    critical: 'Kerap terjadi setelah pengapuran Dolomit berlebih (pH > 7,0) atau pemupukan Fosfat sangat tinggi tanpa Zn.',
    sampling: 'Periksa pangkal helaian daun muda yang baru membuka di whorl pada 15–30 HST dan balik daun di pagi hari.',
    treatmentConfirmationRequired: true,
    expertExtra: 'Jangan mencampur kering ZnSO₄ dengan Urea atau Dolomit; pada sawah tadah hujan bekas padi, perlakuan benih atau semprot Zn awal efektif.',
    checks: [
      { t: 'Pita putih-kekuningan lebar di pangkal daun muda pada kedua sisi midrib, tepi daun masih hijau', w: 3, confirm: true },
      { t: 'Ruas antar daun tampak memendek sehingga tanaman terlihat agak kerdil di pucuk', w: 2 },
      { t: 'Terjadi pada tanah sawah bekas tergenang, pasang surut, atau tanah berkapur/tinggi Fosfat', w: 2, confirm: true },
      { t: 'RED FLAG · Ditemukan lapisan tepung spora putih di permukaan bawah daun saat pagi berkabut (indikasi Bulai)', w: 4, red: true },
      { t: 'PAKAR · Kadar Zn Daun Tongkol < 18–20 ppm atau pH tanah > 7,0 dengan P tersedia sangat tinggi', w: 2, expert: true, confirm: true },
    ],
  },
  B: {
    id: 'B',
    name: 'Boron (B)',
    img: '/assets/jagung/corn_def_boron_fixed.jpg',
    diagramId: 'hara_b',
    position: 'Daun muda di pucuk (whorl), malai (tassel), dan tongkol muda.',
    mobility: 'Tidak mobil di floem; sangat rentan saat musim kemarau panjang di tanah berpasir.',
    sign: 'Daun muda kaku, berkerut atau timbul bercak bening/nekrotik memanjang di pucuk; pada fase generatif muncul tongkol gagal isi / baris biji terputus-putus.',
    diff: 'Bandingkan tongkol ompong akibat Boron dengan stres kekeringan/panas ekstrem saat Silking atau serangan penggerek/kumbang pemakan rambut tongkol.',
    action: 'Berikan pupuk mikro Boron (Borat/fertigasi foliar dosis rendah terukur) hanya bila terkonfirmasi; hindari kelebihan dosis karena ambang keracunan Boron jagung sangat sempit.',
    critical: 'Margin aman Boron pada jagung sangat sempit; dilarang menabur Borat sembarangan tanpa tanda visual + konfirmasi tanah/air.',
    sampling: 'Cek pucuk fase V5–V10 dan kondisi penyerbukan/baris biji tongkol fase R3–R5.',
    treatmentConfirmationRequired: true,
    expertExtra: 'Jika kekeringan terjadi tepat saat rambut tongkol keluar (Silking R1), kelambatan penyerbukan tetap menyebabkan tongkol ompong walau Boron cukup.',
    checks: [
      { t: 'Daun muda di pucuk kaku/mengkerut dengan bercak putih-bening memanjang', w: 2 },
      { t: 'Tongkol terbentuk namun banyak biji ompong terputus-putus di tengah baris (bukan hanya di ujung)', w: 2, confirm: true },
      { t: 'Tanah berpasir dengan kadar bahan organik sangat rendah dan musim kemarau kering', w: 2, confirm: true },
      { t: 'RED FLAG · Rambut tongkol tampak terpotong ulat/belalang atau terjadi kekeringan hebat tepat saat Silking (R1)', w: 3, red: true },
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
    badge: 'Prioritas PHT Utama',
    threshold: '≥ 20% tanaman terserang di pucuk fase V2–V8 (sensus 20 tanaman acak pola W).',
    firstAction: 'Periksa corong pucuk pagi/sore hari; catat ukuran larva (instar 1–2 paling mudah dikendalikan).',
    bio: 'Semprot terarah ke corong pucuk menggunakan Bacillus thuringiensis (Bt), Metarhizium rileyi, atau parasitoid Trichogramma/Telenomus.',
    chem: 'Insektisida selektif IRAC Grup 5 (Spinetoram), Grup 6 (Emamectin benzoat), atau Grup 28 (Klorantraniliprol) dengan nozel terarah ke corong pucuk.',
    rotation: 'Wajib rotasi kode IRAC setiap 1 generasi (~21 hari); hindari penyemprotan berulang bahan aktif sama.',
    safety: 'Gunakan APD lengkap, masker, dan sarung tangan; hentikan aplikasi minimal 14 hari sebelum panen (PHI).',
  },
  {
    optId: 'bulai',
    name: 'Penyakit Bulai Jagung',
    badge: 'Sanitasi & Preventif',
    threshold: '1 tanaman positif bertepung putih pagi hari sudah wajib dicabut segera (nol toleransi sumber spora).',
    firstAction: 'Cabut hati-hati tanaman sakit ke dalam karung agar spora tidak terbang, lalu timbun/bakar jauh dari kebun.',
    bio: 'Gunakan varietas tahan bulai (Nasa-29, Bisi-18, Sukmaraga) & lakukan tanam serempak satu hamparan.',
    chem: 'Tidak ada obat untuk tanaman sakit; pencegahan wajib memakai seed treatment Dimetomorf / Mefenoksam pada benih sebelum tanam musim berikutnya.',
    rotation: 'Hindari menanam jagung terus-menerus pada lahan endemik; selingi dengan kedelai atau kacang hijau.',
    safety: 'Gunakan sarung tangan saat mencampur fungisida seed treatment pada benih.',
  },
  {
    optId: 'penggerek_batang',
    name: 'Penggerek Batang (Ostrinia)',
    badge: 'PHT Terpadu',
    threshold: '≥ 1 kelompok telur per 30 tanaman atau > 10% pucuk bergejala shot-hole pra-berbunga.',
    firstAction: 'Amati telur di balik daun dan serbuk gerekan di ketiak pelepah menjelang fase V8–VT.',
    bio: 'Pelepasan parasitoid Trichogramma evanescens & konservasi cecopet/semut predator di lahan.',
    chem: 'Aplikasi granul insektisida terukur di pucuk atau semprot golongan Diamida sebelum larva menembus ke dalam batang.',
    rotation: 'Musnahkan tunggul batang tua segera setelah panen agar pupa tidak bertahan ke musim berikutnya.',
    safety: 'Patuhi jarak panen aman (PHI) dan tidak menyemprot saat lebah/penyerbuk aktif di pagi hari saat VT–R1.',
  },
  {
    optId: 'penggerek_tongkol',
    name: 'Penggerek Tongkol (Helicoverpa)',
    badge: 'Pengendalian Fase Silking',
    threshold: '≥ 10–15% tongkol bergejala telur/larva muda saat rambut tongkol masih segar (R1–R2).',
    firstAction: 'Periksa ujung rambut tongkol secara acak saat penyerbukan berlangsung.',
    bio: 'Semprot virus HaNPV atau Bt tepat di ujung rambut tongkol pada sore hari.',
    chem: 'Jika di atas ambang saat rambut segar, aplikasikan insektisida selektif terarah ke rambut tongkol (tidak efektif bila larva sudah masuk jauh di klobot).',
    rotation: 'Pilih varietas berklobot rapat dan panjang menutup ujung tongkol.',
    safety: 'Hindari penyemprotan langsung saat serbuk sari rontok pagi hari.',
  },
  {
    optId: 'hawar_daun',
    name: 'Hawar Daun Turcicum',
    badge: 'Proteksi Daun Tongkol',
    threshold: 'Bercak mulai naik mencapai daun ke-2 di bawah tongkol pada fase pra-silking (V10–R1).',
    firstAction: 'Buang daun paling bawah yang tua/terinfeksi dan pastikan dosis Kalium (KCl) terpenuhi.',
    bio: 'Pupuk hayati Trichoderma pada olah tanah & rotasi tanaman bukan famili Poaceae.',
    chem: 'Fungisida Azoksistrobin + Difenokonazol atau Mankozeb terarah pada daun tengah–atas.',
    rotation: 'Rotasi kode FRAC (FRAC 3 + 11 diselingi FRAC M03) maksimal 2× aplikasi per musim.',
    safety: 'Jaga jarak aman dari sumber air dan hentikan aplikasi ≥ 14 hari sebelum panen.',
  },
  {
    optId: 'karat_daun',
    name: 'Penyakit Karat Daun',
    badge: 'Pemantauan Daun Tengah',
    threshold: 'Keparahan > 25% luas Daun Tongkol sebelum fase R3 (masak susu).',
    firstAction: 'Pastikan pustul serbuk oranye/karat benar merupakan karat daun, bukan defisiensi Kalium.',
    bio: 'Gunakan varietas toleran dan hindari kerapatan tanam berlebih pada dataran tinggi berkabut.',
    chem: 'Fungisida Triazol atau Strobilurin hanya jika serangan terjadi sebelum R3; tidak perlu setelah R5.',
    rotation: 'Jangan mengulang fungisida golongan tunggal lebih dari 2× berturut-turut.',
    safety: 'Gunakan masker respirator saat penyemprotan kabut halus.',
  },
  {
    optId: 'bercak_daun',
    name: 'Bercak Daun Bipolaris',
    badge: 'Sanitasi Residu',
    threshold: 'Bercak menyebar > 20% area daun tengah pada fase V8–R2.',
    firstAction: 'Evaluasi kebersihan residu jerami sakit dari musim sebelumnya dan jarak tanam.',
    bio: 'Dekomposisi jerami terinfeksi dengan Trichoderma / EM4 agar spora cepat terurai.',
    chem: 'Fungisida Mankozeb atau Azoksistrobin + Propikonazol bila cuaca lembap berkelanjutan.',
    rotation: 'Selingi lahan dengan tanaman kacang-kacangan selama 1 musim.',
    safety: 'Gunakan sarung tangan tahan kimia saat pencampuran.',
  },
  {
    optId: 'busuk_batang_tongkol',
    name: 'Busuk Batang & Tongkol',
    badge: 'Tata Air & Panen Tepat Waktu',
    threshold: 'Tindakan kuratif semprot tidak efektif; fokus isolasi & pengeringan cepat saat panen.',
    firstAction: 'Perbaiki saluran drainase agar pangkal batang bebas genangan dan kendalikan hama penggerek.',
    bio: 'Aplikasikan Trichoderma sp. pada olah tanah serta kembalikan keseimbangan KCl sesuai PUTK.',
    chem: 'Tidak ada fungisida kuratif setelah batang/tongkol membusuk. Sortir ketat tongkol sakit saat panen dan segera keringkan pipilan hingga ≤ 14% KA.',
    rotation: 'Lakukan rotasi tanaman dan hindari dosis Urea berlebih tanpa KCl.',
    safety: 'Jangan mencampur tongkol berjamur/busuk dengan jagung konsumsi atau pakan ternak untuk mencegah bahaya mikotoksin/aflatoksin.',
  },
  {
    optId: 'lalat_bibit',
    name: 'Lalat Bibit (Atherigona)',
    badge: 'Proteksi Fase V1–V4',
    threshold: '> 5–10% bibit umur 5–15 HST menunjukkan gejala pucuk layu (dead heart).',
    firstAction: 'Cabut bibit mati pucuk dan segera sulam lubang kosong sebelum 12 HST.',
    bio: 'Tanam serempak di awal musim hujan agar tidak ada inang berumur beda berdekatan.',
    chem: 'Pencegahan utama: seed treatment Tiametoksam/Imidakloprid pada benih sebelum tanam; semprot darurat 5–10 HST bila melebihi ambang.',
    rotation: 'Ganti lokasi persemaian/tanam atau serempakkan jadwal tanam kelompok tani.',
    safety: 'Gunakan sarung tangan saat menangani benih berlapis insektisida.',
  },
  {
    optId: 'kutu_wereng',
    name: 'Kutu Daun & Wereng Jagung',
    badge: 'Konservasi Predator',
    threshold: 'Koloni sangat padat menggulung pucuk muda atau menutupi malai sebelum R1 selesai.',
    firstAction: 'Cek keberadaan kumbang koksi (Menochilus) — jika banyak predator, tunda insektisida.',
    bio: 'Semprot sabun kalium atau minyak mimba (neem oil) terarah pada koloni padat.',
    chem: 'Insektisida sistemik selektif (hanya jika melebihi ambang kritis dan predator minim) sebelum malai mengering.',
    rotation: 'Hindari insektisida piretroid spektrum luas yang membunuh predator alami.',
    safety: 'Jangan menyemprot langsung ke serbuk sari di pagi hari saat penyerbukan aktif.',
  },
  {
    optId: 'tikus',
    name: 'Hama Tikus Kebun',
    badge: 'Gropyokan & Trap Barrier',
    threshold: '> 5% tanaman muda tercabut atau tongkol mulai dirusak di tepi lahan.',
    firstAction: 'Bersihkan semak belukar & gulma di pematang; lakukan gropyokan serempak sebelum tanam.',
    bio: 'Pemasangan Trap Barrier System (pagar plastik + bubu) dan konservasi burung hantu Tyto alba.',
    chem: 'Umpan antikoagulan tertutup dalam tabung bambu di jalur aktif tikus bila populasi tetap tinggi.',
    rotation: 'Koordinasikan pengendalian serentak antar-petani dalam 1 hamparan desa.',
    safety: 'Jauhkan kotak umpan dari jangkauan anak-anak, anjing, dan ternak unggas.',
  },
];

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
    title: 'Periksa Corong Pucuk (Whorl) & Daun Muda',
    detail:
      'Buka perlahan corong daun pucuk di pagi hari. Cek apakah ada kotoran serbuk basah dan ulat FAW (huruf Y terbalik di kepala), belatung lalat bibit, kuning merata (defisiensi S), atau pita putih di pangkal daun muda (defisiensi Zn).',
    photoHint: 'Foto jarak dekat bagian dalam corong pucuk & pangkal daun termuda.',
  },
  {
    stepNumber: 2,
    title: 'Periksa Daun Tua / Bagian Bawah Tanaman',
    detail:
      'Bedakan pola klorosis daun tua: kuning huruf "V" dari ujung mengikuti tulang tengah = Nitrogen (N); kuning/gosong sepanjang tepi luar = Kalium (K); garis kuning antar tulang daun = Magnesium (Mg); ungu kemerahan pada bibit = Fosfor (P).',
    photoHint: 'Foto keseluruhan 1 helai daun tua dari ujung hingga pelepah.',
  },
  {
    stepNumber: 3,
    title: 'Cek Balik Daun Pagi Hari & Pola Bercak Penyakit',
    detail:
      'Balik daun yang bergaris kuning-putih pada pukul 05.30–07.00 WIB: jika ada tepung putih halus = Penyakit Bulai (wajib roguing!). Jika bercak memanjang seperti cerutu = Hawar Daun; bintil serbuk karat = Karat Daun.',
    photoHint: 'Foto sisi bawah daun dengan cahaya cukup (fokus tekstur spora/bercak).',
  },
  {
    stepNumber: 4,
    title: 'Periksa Batang, Ruas, & Pangkal Akar',
    detail:
      'Cek apakah ada lubang gerekan bulat dengan serbuk kotoran di ketiak pelepah (Penggerek Batang), atau pangkal batang lunak busuk kecokelatan (Busuk Batang Fusarium) dan kondisi genangan air tanah.',
    photoHint: 'Foto pangkal batang beserta lubang gerekan atau kondisi drainase alur.',
  },
  {
    stepNumber: 5,
    title: 'Sensus Pola Hamparan (Acak, Berkelompok, atau Merata) + Cek Tongkol',
    detail:
      'Jalan menyusuri blok pola huruf W (minimal 20 tanaman). Catat apakah gejala hanya muncul di pinggir (sering tikus/defisiensi pinggir), mengelompok di cekungan basah (busuk batang/genangan), atau merata 1 blok (defisiensi N/K/S atau bulai meluas).',
    photoHint: 'Foto sudut lebar baris tanaman & ujung tongkol yang dibuka sedikit.',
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
