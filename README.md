# SiMagang — Sistem Informasi Magang Universitas Gunadarma

**SiMagang** adalah aplikasi web full-stack untuk mengelola administrasi magang dan konversi 20 SKS pada **Program Studi Sistem Informasi, Universitas Gunadarma**. Aplikasi ini menghubungkan **Mahasiswa**, **Admin Prodi**, dan **Dosen Pendamping** dalam satu alur terintegrasi, mulai dari pengajuan surat rekomendasi digital, peninjauan konversi SKS, pemantauan logbook berkala, hingga validasi laporan akhir dan publikasi nilai.

---

## Fitur Utama

### 1. Mahasiswa
- **Autentikasi Ganda & Pemulihan Akun**:
  - Masuk dengan akun lokal (`username`/`email` + kata sandi) atau **Google OAuth 2.0**.
  - Alur onboarding identitas mahasiswa (Nama Lengkap, NPM 8 digit berawalan `101`/`111`, Kelas, dan Email aktif).
  - **Lupa Kata Sandi** menggunakan tautan reset sekali pakai berumur 15 menit yang dikirim melalui email no-reply.
  - Manajemen profil (foto profil, ubah email untuk akun lokal, dan ganti kata sandi).
- **Dashboard & Pengumuman**:
  - Ringkasan status verifikasi akademik, sisa kuota magang (maksimal 2 kali), surat rekomendasi, konversi aktif, logbook, laporan akhir, nilai akhir, dan pengumuman periode aktif.
- **Surat Rekomendasi Magang**:
  - Pengajuan paralel ke berbagai instansi mitra dengan pelacakan status 4 tahap (`Diajukan` → `Diverifikasi Admin` → `Surat Terbit` → `Email Terkirim`).
  - Pratinjau dan unduh PDF surat resmi bernomor surat & QR/barcode langsung di dalam aplikasi.
- **Konversi Magang 20 SKS**:
  - Validasi persyaratan akademik (minimal semester 5, IPK minimal 3.00, tanpa nilai E, tidak cuti, kuota magang tersedia) dan pemindaian otomatis berkas KRS PDF.
  - Pengajuan data mitra resmi (Kementerian, BUMN, Perusahaan Tbk, atau Magenta), unggah LoA PDF, dan pemilihan mata kuliah konversi.
- **Logbook, Laporan Akhir, & Nilai Akhir**:
  - Unduh template resmi logbook & laporan akhir PDF.
  - Unggah logbook berkala untuk ditinjau dosen pendamping, unggah laporan akhir PDF, serta pengajuan berkas penilaian mitra untuk validasi nilai konversi.

### 2. Admin Prodi
- **Dashboard & Rekapitulasi**: pemantauan antrean validasi dan rekapitulasi status mahasiswa (selesai, dalam proses, ditolak).
- **Validasi Surat Rekomendasi**: persetujuan, permintaan revisi, atau penolakan dengan penerbitan otomatis PDF surat resmi dan pengiriman notifikasi email no-reply.
- **Peninjauan Konversi 20 SKS**: verifikasi data akademik mahasiswa, penetapan mata kuliah konversi, penugasan dosen pendamping, serta penerbitan surat konversi PDF.
- **Monitoring & Master Data**: pemantauan logbook dan laporan akhir, validasi & publikasi nilai akhir, kelola akun dosen pendamping, pengaturan periode & jadwal magang, serta pengelolaan pengumuman.

### 3. Dosen Pendamping
- **Dashboard Bimbingan**: ringkasan jumlah mahasiswa bimbingan serta dokumen logbook dan laporan akhir yang menunggu review.
- **Daftar Mahasiswa Bimbingan**: pencarian dan pemantauan progres tiap mahasiswa.
- **Review Logbook & Laporan Akhir**: persetujuan atau catatan revisi berkas mahasiswa beserta unggahan lembar pengesahan laporan akhir.

### 4. Sistem Dokumen & Notifikasi
- **Generasi PDF Resmi (`PDFKit` + `QRCode`)**: surat rekomendasi dan surat konversi dengan kop Universitas Gunadarma, tanda tangan digital, dan kode verifikasi.
- **Pratinjau Dokumen In-App (`/viewer`)**: rendering PDF menggunakan `pdfjs-dist` melalui transport base64 agar dokumen tetap terbuka di browser tanpa terintersepsi download manager eksternal.
- **Email No-Reply & Magic Link (`Nodemailer`)**: notifikasi otomatis berlogo Universitas Gunadarma (inline CID) untuk perubahan status pengajuan serta tautan login cepat ke halaman terkait.

---

## Teknologi yang Digunakan

| Lapisan | Teknologi |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack), React 18, TypeScript 5 |
| Styling & Tipografi | Tailwind CSS 3, `Newsreader` (heading), `Plus Jakarta Sans` (UI) |
| Database | PostgreSQL 15+ (`pg` connection pool, 19 tabel relasional) |
| Validasi & Keamanan | Zod 4, JWT (`httpOnly` cookie), `bcryptjs`, Role-Based Access Control |
| Dokumen & PDF | `pdfkit`, `qrcode`, `pdfjs-dist` |
| Email | `nodemailer` (SMTP / Gmail App Password) |

---

## Struktur Direktori

```text
app/
├── api/                    # Route Handlers REST API (auth, surat, konversi, logbook, laporan, nilai, dll.)
├── admin/                  # Halaman Admin Prodi
├── dosen/                  # Halaman Dosen Pendamping
├── mahasiswa/              # Halaman Mahasiswa (beranda, dashboard, identitas, layanan magang, profil)
├── login/                  # Halaman masuk terpadu (lokal & Google OAuth)
├── pengumuman/             # Papan pengumuman publik
├── reset-password/         # Halaman atur ulang kata sandi via token 15 menit
├── viewer/                 # Pratinjau dokumen PDF & gambar in-app
└── page.tsx                # Landing page publik

backend/
├── assets/                 # Logo kop surat & font TTF untuk PDFKit
├── config/                 # Konfigurasi environment & konstanta
├── db/                     # Skema SQL (schema.sql), migrasi (migrate.mjs), seed (seed.mjs), pool DB
├── middleware/             # Autentikasi JWT, guard peran, error handler, helper HTTP
├── services/               # Logika bisnis (auth, password-reset, mailer, pdf, surat, konversi, dll.)
├── storage/                # Direktori penyimpanan berkas unggahan (diabaikan git)
├── tests/                  # Suite pengujian API (api.test.mjs)
└── validators/             # Skema validasi Zod

components/                 # Komponen UI reusable (Logo, LoginView, MahasiswaShell, AdminShell, dll.)
lib/                        # Helper client (apiFetch, session, viewer, data fallback)
public/                     # Aset statis publik (logo-gunadarma.png, kampus.jpg, pdf.worker.min.mjs)
```

---

## Prasyarat & Instalasi Lokal

### Prasyarat
- **Node.js** versi 20 atau lebih baru
- **PostgreSQL** versi 15 atau lebih baru (dengan database kosong bernama `simagang`)

### Langkah Instalasi

1. **Clone repository & pasang dependensi**
   ```bash
   git clone https://github.com/AgentNero-ch/simagang.git
   cd simagang
   npm install
   ```

2. **Konfigurasi environment**
   Salin `.env.example` menjadi `.env`:
   ```bash
   cp .env.example .env
   ```
   Sesuaikan nilai variabel di `.env`:

   | Variabel | Keterangan |
   |---|---|
   | `DATABASE_URL` | Connection string PostgreSQL, mis. `postgresql://postgres:postgres@127.0.0.1:5432/simagang` |
   | `JWT_SECRET` | Secret acak kuat (minimal 64 karakter hex di produksi) |
   | `APP_URL` | URL dasar aplikasi, mis. `http://localhost:3000` |
   | `STORAGE_DIR` | Direktori penyimpanan berkas unggahan (default: `backend/storage`) |
   | `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` | Host & port SMTP (untuk Gmail: `smtp.gmail.com`, `465`, `true`) |
   | `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Kredensial SMTP (untuk Gmail gunakan **App Password 16 karakter**) |
   | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | Kredensial Google OAuth 2.0 (opsional, untuk tombol masuk Google) |

3. **Jalankan migrasi & seed database**
   ```bash
   npm run db:migrate
   npm run db:seed
   ```
   *(Atau jalankan keduanya sekaligus dengan `npm run db:reset`.)*

4. **Jalankan server pengembangan**
   ```bash
   npm run dev
   ```
   Buka http://localhost:3000 di browser.

---

## Akun Demo (Hasil Seed)

| Peran | Username / Email | Kata Sandi | Halaman Awal |
|---|---|---|---|
| Mahasiswa | `rahma.daniati` | `demo123` | `/mahasiswa` |
| Admin Prodi | `admin.simagang@gmail.com` | `admin123` | `/admin` |
| Dosen Pendamping | `hendra` | `dosen123` | `/dosen` |

---

## Skrip NPM

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Menjalankan server pengembangan Next.js (`http://localhost:3000`) |
| `npm run build` | Membangun bundle produksi Next.js + pemeriksaan TypeScript |
| `npm run start` | Menjalankan server produksi hasil build |
| `npm run db:migrate` | Menerapkan skema 19 tabel PostgreSQL (`backend/db/schema.sql`) |
| `npm run db:seed` | Mengisi data awal periode, mata kuliah, pengumuman, dan akun demo |
| `npm run db:reset` | Menjalankan migrasi dan seed ulang |
| `npm run test:api` | Menjalankan pengujian endpoint backend (`backend/tests/api.test.mjs`) |

---

## Catatan Keamanan Produksi
- Jangan pernah meng-commit file `.env` atau berkas unggahan di `backend/storage/`.
- Pastikan `JWT_SECRET` diisi secret acak yang unik dan kuat sebelum deployment produksi.
- Gunakan HTTPS (`NODE_ENV=production`) agar cookie sesi `httpOnly` otomatis menggunakan flag `Secure`.
- Nonaktifkan atau hapus kotak **Akun Demo** pada `components/LoginView.tsx` sebelum rilis ke lingkungan produksi.

---

© 2026 Program Studi Sistem Informasi, Universitas Gunadarma.
