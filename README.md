# Jagung Pintar — Budidaya Jagung Presisi

Sistem Pendukung Keputusan (*Decision Support System*) & Manajemen Lahan Jagung berbasis bukti agronomi Balitsereal, rekomendasi pemupukan terukur (BWD & PUTK), skrining diagnostik **Dokter Jagung**, pencatatan panen & buku kas tertutup, serta dasbor monitoring penelitian lintas petani.

> **Catatan Identitas**: Nama resmi aplikasi yang tampil pada antarmuka, tab browser, dan instalasi PWA adalah **Jagung Pintar — Budidaya Jagung Presisi** (package: `jagung-pintar-dss-fms`). File internal `metadata.json` tetap mempertahankan nama proyek awal (`Buku Pintar Jagung`) sesuai ketentuan konfigurasi platform.

---

## Modul Utama

1. **Beranda**: Ringkasan kondisi petak aktif, prakiraan cuaca Open-Meteo, jendela penjemuran, agenda mingguan, dan pintasan cepat.
2. **Kebun & Pupuk**: Profil lahan, varietas (hibrida/komposit/manis/pulut), jarak tanam, koreksi PUTK/BWD & laboratorium, serta mesin pemupukan dual-mode (Dasar, Susulan I, Susulan II) & estimasi RAB.
3. **Dokter Jagung**: Skrining berbasis checklist & *evidence gate* untuk defisiensi hara (N, P, K, Mg, S, Zn, B) dan OPT utama jagung, validasi lapangan 5 langkah, kalibrasi penyemprotan, serta Field Log.
4. **Panen & Buku Kas**: Konversi bobot bruto & kadar air ke pipilan kering standar 14% KA, tautan otomatis transaksi pendapatan/biaya, serta analisis ekonomi (HPP, BEP, R/C, B/C, ROI, margin/ha).
5. **Monitoring Penelitian**: Agregasi lintas petak/varietas/desa, perbandingan musim tanam, ekspor CSV/WhatsApp, dan manajemen akses Co-Admin.
6. **Profil & Pengaturan**: Pengelolaan petak, arsip musim tanam, salinan cloud lengkap, dan pengaturan lokasi GPS/peta.

---

## Peran Pengguna & Jalur Autentikasi Peneliti

Semua pengguna masuk menggunakan **Google Sign-In** dengan pemeriksaan email terverifikasi dan isolasi data per `ownerUid` yang ditegakkan oleh `firestore.rules`.

- **Petani Binaan**: Mengelola petak milik sendiri, bekerja secara *local-first* saat offline dengan antrean *outbox*, dan sinkronisasi otomatis saat kembali online.
- **Owner Utama & Co-Admin**: Mengakses dasbor monitoring lintas petak dan mengelola daftar Co-Admin pada koleksi `/admins`.

Aplikasi mendukung dua mode deployment secara otomatis:

1. **Hosting Statis Gratis (Vercel / Netlify / Firebase Hosting — direkomendasikan untuk paket Spark gratis)**  
   Seluruh path diarahkan ke `index.html`. Modal Mode Peneliti otomatis berjalan dalam mode `firebase_admin_only`, di mana akses Peneliti diverifikasi langsung oleh akun Google Owner/Co-Admin dan `firestore.rules`.
2. **Node.js Server (`server.ts`)**  
   Menyediakan endpoint `/api/researcher-auth/*` untuk login password peneliti tambahan:
   - Setup awal (`POST /api/researcher-auth/setup`) wajib menyertakan Firebase ID Token terverifikasi milik **Owner Utama**, diproses secara atomik satu kali, dengan panjang password minimal **8 karakter**.
   - Rate limiter login menggunakan IP tepercaya (`TRUST_PROXY` opt-in, tidak mempercayai header `X-Forwarded-For` mentah dari klien).

---

## Variabel Lingkungan

Salin `.env.example` menjadi `.env` jika diperlukan:

| Variabel | Wajib | Keterangan |
| --- | --- | --- |
| `VITE_GOOGLE_MAPS_API_KEY` | Tidak | Kunci Google Maps JS API untuk pemilih peta visual (tanpa kunci, mode GPS & koordinat manual tetap aktif). |
| `RESEARCHER_PASSWORD` | Tidak | Khusus mode Node `server.ts`: mengunci password peneliti dari environment (min. 8 karakter). |
| `RESEARCHER_OWNER_EMAILS` | Tidak | Khusus mode Node `server.ts`: daftar email Owner tambahan (pisahkan koma) untuk otorisasi setup awal. |
| `SESSION_SECRET` | Tidak | Khusus mode Node `server.ts`: kunci HMAC sesi peneliti. |
| `TRUST_PROXY` | Tidak | Khusus mode Node `server.ts`: konfigurasi `app.set('trust proxy', ...)` hanya di balik reverse proxy tepercaya. |

---

## Kebutuhan Runtime & Perintah Standar

- **Node.js**: `>=22.14.0` (mendukung eksekusi langsung `node server.ts`; untuk Node 20 gunakan `npm run start:tsx`).

```bash
# Jalankan mode pengembangan (Express + Vite middleware pada port 3000)
npm run dev

# Pemeriksaan tipe TypeScript
npm run typecheck

# Linting aturan keamanan Firestore (ESLint)
npm run lint:rules

# Quality gate gabungan (TypeScript + ESLint)
npm run lint

# Jalankan seluruh unit test utilitas & keamanan
npm test

# Build produksi frontend (output: dist/)
npm run build

# Jalankan server produksi (Node >=22.14)
npm start
# Alternatif untuk Node 20:
npm run start:tsx
```

### Pengujian Firestore Security Rules (Emulator)

File uji aturan keamanan tersedia pada `firestore.rules.test.ts`. Untuk menjalankannya pada lingkungan dengan Firebase CLI & Java terpasang:

```bash
firebase emulators:exec --only firestore "npx tsx --test firestore.rules.test.ts"
```

---

## Catatan Arsitektur Data & Foto Lapangan

- **Pagination & Rekonsiliasi Cloud**: Seluruh pembacaan koleksi `blocks`, subkoleksi (`harvests`, `fertilizations`, `cashbook`, `diagnostics`), dan direktori Co-Admin menggunakan cursor pagination (`orderBy(documentId())` + `startAfter`). Rekonsiliasi snapshot cloud memperlakukan cloud sebagai sumber kebenaran untuk data tersinkron (termasuk snapshot kosong saat petak terakhir dihapus), sambil mempertahankan perubahan offline yang masih berstatus `pending` di *outbox*.
- **Penghapusan & Cadangan Petak**: Penghapusan petak membersihkan seluruh subkoleksi secara bertahap sebelum menghapus dokumen induk. Fitur salin/backup cloud menyalin seluruh riwayat petak secara bertahap (deduplikasi per ID) tanpa pemotongan.
- **Penyimpanan Foto Lapangan**: Agar aplikasi dapat tetap berjalan **100% gratis pada paket Firebase Spark** (tanpa mewajibkan upgrade billing Blaze untuk Firebase Cloud Storage), foto bukti lapangan dikompresi dan disimpan pada penyimpanan lokal perangkat dengan kapasitas maksimal 25 foto dan pelaporan status eksplisit (tidak ada penghapusan foto lama diam-diam dan tidak ada status sukses palsu). Jika di masa mendatang Anda mengaktifkan Firebase Storage (paket Blaze) atau penyimpanan objek eksternal, modul `src/utils/fieldPhotoStorage.ts` dapat diperluas untuk sinkronisasi foto lintas perangkat.
