# SiMagang — Sistem Informasi Magang Universitas Gunadarma

**SiMagang** adalah aplikasi web full-stack untuk mengelola seluruh administrasi magang dan konversi 20 SKS pada **Program Studi Sistem Informasi, Universitas Gunadarma**. Aplikasi ini menghubungkan **Mahasiswa**, **Admin Prodi**, dan **Dosen Pendamping** dalam satu portal terpadu — mulai dari pengajuan surat rekomendasi digital, peninjauan konversi SKS, pemantauan logbook berkala, hingga validasi laporan akhir dan publikasi nilai.

---

## Daftar Isi

- [Fitur Utama & Aturan Bisnis](#fitur-utama--aturan-bisnis)
- [Teknologi yang Digunakan](#teknologi-yang-digunakan)
- [Apa Saja yang Dibutuhkan (Prasyarat)](#apa-saja-yang-dibutuhkan-prasyarat)
- [Tutorial Instalasi Lengkap (Pemula)](#tutorial-instalasi-lengkap-pemula)
  - [Langkah 1: Clone Repository](#langkah-1-clone-repository)
  - [Langkah 2: Install Dependensi](#langkah-2-install-dependensi)
  - [Langkah 3: Buat Database PostgreSQL](#langkah-3-buat-database-postgresql)
  - [Langkah 4: Konfigurasi File `.env`](#langkah-4-konfigurasi-file-env)
  - [Langkah 5: Migrasi Tabel & Isi Data Awal (Seed)](#langkah-5-migrasi-tabel--isi-data-awal-seed)
  - [Langkah 6: Jalankan Aplikasi](#langkah-6-jalankan-aplikasi)
- [Konfigurasi Lanjutan](#konfigurasi-lanjutan)
  - [A. Konfigurasi Email Gmail SMTP (Notifikasi & Lupa Kata Sandi)](#a-konfigurasi-email-gmail-smtp-notifikasi--lupa-kata-sandi)
  - [B. Konfigurasi Login dengan Google (OAuth 2.0)](#b-konfigurasi-login-dengan-google-oauth-20)
  - [C. Menjadikan Akun Google / Staf Prodi sebagai Admin](#c-menjadikan-akun-google--staf-prodi-sebagai-admin)
- [Akun Demo (Hasil Seed)](#akun-demo-hasil-seed)
- [Struktur Direktori](#struktur-direktori)
- [Daftar Skrip NPM](#daftar-skrip-npm)
- [Troubleshooting (Masalah Umum & Solusi)](#troubleshooting-masalah-umum--solusi)
- [Checklist Produksi & Keamanan](#checklist-produksi--keamanan)

---

## Fitur Utama & Aturan Bisnis

### Aturan Kelayakan Kampus yang Diterapkan Otomatis
- **Khusus Mahasiswa Tingkat 3 & 4**: format kelas wajib tingkat 3 atau 4 (contoh: `3KA01`, `4KA01`). Mahasiswa di bawah tingkat 3 (`1KA01`, `2KA01`, dst.) otomatis ditolak saat registrasi identitas, login, maupun pengajuan layanan agar tidak membebani server.
- **Semester Pengajuan 5 sampai 7**: pilihan semester pada form **Surat Rekomendasi** dan **Kelayakan Akademik Konversi** dibatasi melalui dropdown khusus Semester 5, 6, dan 7.
- **Jenis Perusahaan Resmi Kampus**: instansi mitra wajib termasuk salah satu dari 4 kategori resmi kampus — **Kementerian**, **BUMN**, **Magenta**, atau **Perusahaan Tbk** — dan terhubung otomatis dari **Surat Rekomendasi** -> **Konversi Magang** -> **Nilai Akhir**, lengkap dengan **filter Jenis Perusahaan** di sisi Admin.
- **Validasi KRS PDF Ketat**: saat mahasiswa mengunggah KRS asli Studentsite (PDF) pada pengajuan konversi, sistem memindai dan mencocokkan **NPM**, **Kelas**, dan **Semester** secara ketat; pengajuan diblokir jika tidak sesuai dengan data yang diinput.

### 1. Mahasiswa
- **Autentikasi & Pemulihan Akun**: masuk menggunakan akun lokal (`username`/`email` + kata sandi) atau **Google OAuth 2.0**, onboarding identitas (Nama Lengkap, NPM 8 digit awalan `101`/`111`, Kelas tingkat 3–4, Email aktif), serta **Lupa Kata Sandi** via tautan reset sekali pakai berumur 15 menit.
- **Dashboard & Pengumuman**: ringkasan status akademik, sisa kuota magang (maks. 2 kali), progres pengajuan, dan pengumuman periode aktif.
- **Surat Rekomendasi Magang**: pengajuan paralel ke berbagai perusahaan dengan pelacakan status 4 tahap (`Diajukan` -> `Diverifikasi Admin` -> `Surat Terbit` -> `Email Terkirim`), pratinjau in-app, serta unduh PDF resmi.
- **Konversi Magang 20 SKS**: cek kelayakan akademik (semester 5–7, IPK >= 3.00, tanpa nilai E, tidak cuti, kuota tersedia), auto-isi data mitra dari Surat Rekomendasi yang disetujui, scan KRS PDF, dan pengajuan daftar aktivitas magang.
- **Logbook, Laporan Akhir, & Nilai Akhir**: unduh template resmi, unggah logbook berkala, unggah laporan akhir PDF, serta kirim nilai dan bukti penilaian mitra (dengan data mitra & jenis perusahaan otomatis mengikuti konversi).

### 2. Admin Prodi
- **Dashboard & Rekapitulasi**: pantau antrean validasi dan rekap mahasiswa (selesai, dalam proses, ditolak).
- **Validasi Surat Rekomendasi**: filter status dan **Jenis Perusahaan** (`Kementerian`, `BUMN`, `Magenta`, `Perusahaan Tbk`), setujui dengan nomor surat untuk menerbitkan PDF otomatis, atau tolak dengan catatan revisi.
- **Peninjauan Konversi 20 SKS**: filter **Jenis Perusahaan**, verifikasi data akademik mahasiswa, tetapkan mata kuliah konversi dari hasil scan KRS, tugaskan dosen pendamping, dan terbitkan surat konversi PDF.
- **Monitoring Nilai Akhir, Logbook, & Master Data**: filter **Jenis Perusahaan** pada nilai akhir, validasi/koreksi nilai, kelola akun dosen pendamping, periode magang, dan pengumuman.

### 3. Dosen Pendamping
- **Dashboard & Mahasiswa Bimbingan**: ringkasan progres dan daftar mahasiswa yang dibimbing.
- **Review Logbook & Laporan Akhir**: menyetujui atau meminta revisi dokumen mahasiswa serta mengunggah lembar pengesahan laporan akhir.

### 4. Dokumen & Notifikasi Email
- **Generator PDF Resmi (`PDFKit` + `QRCode`)**: kop Universitas Gunadarma, tanda tangan digital, dan kode verifikasi.
- **Pratinjau Dokumen In-App (`/viewer`)**: rendering PDF melalui `pdfjs-dist` agar dokumen langsung terbuka di halaman web tanpa terpotong download manager eksternal.
- **Email No-Reply & Magic Link (`Nodemailer`)**: notifikasi otomatis berlogo Universitas Gunadarma (tampil bersih di header desktop maupun mobile tanpa muncul sebagai attachment) dengan tautan login cepat ke halaman terkait.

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

## Apa Saja yang Dibutuhkan (Prasyarat)

Sebelum memulai, pastikan perangkat lunak berikut sudah terpasang di komputer Anda:

1. **Git** — untuk mengunduh source code dari GitHub.
   - Download: https://git-scm.com/downloads
   - Cek di terminal: `git --version`
2. **Node.js versi 20 atau lebih baru** (sudah termasuk `npm`).
   - Download versi **LTS**: https://nodejs.org
   - Cek di terminal:
     ```bash
     node -v
     npm -v
     ```
3. **PostgreSQL versi 15 atau lebih baru** — database utama aplikasi.
   - **Opsi 1 (Windows — Paling Mudah untuk Pemula)**: pakai **Laragon** (https://laragon.org) lalu aktifkan layanan PostgreSQL, atau install **PostgreSQL Official Installer** (https://www.postgresql.org/download/) yang sudah termasuk **pgAdmin 4**.
   - **Opsi 2 (macOS)**: `brew install postgresql@16 && brew services start postgresql@16`
   - **Opsi 3 (Linux Ubuntu/Debian)**: `sudo apt update && sudo apt install postgresql postgresql-contrib`
4. **Code Editor** (disarankan **Visual Studio Code**: https://code.visualstudio.com) dan browser modern (Chrome / Edge / Firefox).

---

## Tutorial Instalasi Lengkap (Pemula)

Ikuti langkah-langkah berikut secara berurutan dari terminal (PowerShell / Command Prompt di Windows, atau Terminal di macOS/Linux).

### Langkah 1: Clone Repository

```bash
git clone https://github.com/AgentNero-ch/simagang.git
cd simagang
```

### Langkah 2: Install Dependensi

Perintah ini akan mengunduh seluruh library yang dibutuhkan ke folder `node_modules/`:

```bash
npm install
```

Tunggu hingga proses selesai tanpa error.

### Langkah 3: Buat Database PostgreSQL

Pastikan layanan **PostgreSQL** sudah menyala di komputer Anda, lalu buat satu database kosong bernama **`simagang`**.

- **Cara A — Via Terminal (`psql`)**:
  ```bash
  psql -U postgres -c "CREATE DATABASE simagang;"
  ```
  *(Masukkan password user `postgres` jika diminta; default instalasi lokal biasanya `postgres` atau kosong pada Laragon.)*

- **Cara B — Via GUI (pgAdmin 4 / DBeaver / Adminer)**:
  1. Buka pgAdmin 4 (atau DBeaver / Adminer) dan login ke server PostgreSQL lokal (`127.0.0.1`, port `5432`, user `postgres`).
  2. Klik kanan **Databases** -> **Create** -> **Database...**.
  3. Isi nama database dengan **`simagang`**, lalu klik **Save**.

### Langkah 4: Konfigurasi File `.env`

Aplikasi membaca pengaturan database, kunci rahasia, email, dan Google OAuth dari file `.env` (file ini tidak di-upload ke GitHub demi keamanan).

1. **Salin file contoh `.env.example` menjadi `.env`**:
   - **Windows (PowerShell)**:
     ```powershell
     Copy-Item .env.example .env
     ```
   - **macOS / Linux / Git Bash**:
     ```bash
     cp .env.example .env
     ```

2. **Buka file `.env` di VS Code**, lalu sesuaikan isinya. Untuk menjalankan secara lokal tanpa email & Google login dulu, cukup pastikan 4 baris teratas benar:

   ```env
   DATABASE_URL=postgresql://postgres:PASSWORD_POSTGRES_ANDA@127.0.0.1:5432/simagang
   JWT_SECRET=ganti-dengan-string-acak-panjang-minimal-64-karakter-rahasia
   APP_URL=http://localhost:3000
   STORAGE_DIR=backend/storage
   ```

   > **Tip:** Jika user `postgres` Anda tidak memakai password (misalnya beberapa instalasi Laragon), gunakan `postgresql://postgres@127.0.0.1:5432/simagang`. Untuk membuat `JWT_SECRET` acak secara otomatis, jalankan:
   > ```bash
   > node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   > ```

   **Daftar Lengkap Variabel `.env`:**

   | Variabel | Wajib? | Fungsi & Contoh Nilai |
   |---|---|---|
   | `DATABASE_URL` | Wajib | Alamat koneksi PostgreSQL (`postgresql://user:pass@host:5432/simagang`) |
   | `JWT_SECRET` | Wajib | Kunci rahasia penandatanganan sesi login (minimal 64 karakter acak di produksi) |
   | `APP_URL` | Wajib | Alamat web aplikasi (`http://localhost:3000` saat lokal, atau `https://simagang.domain.ac.id` saat deploy) |
   | `STORAGE_DIR` | Opsional | Folder simpan berkas upload & PDF hasil generate (default: `backend/storage`) |
   | `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` | Opsional | Server email keluar (untuk Gmail: `smtp.gmail.com`, `465`, `true`) |
   | `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Opsional | Alamat Gmail, **App Password 16 digit**, dan nama pengirim |
   | `EMAIL_LOGO_URL` | Opsional | URL HTTPS publik logo header email (jika kosong, otomatis pakai `${APP_URL}/logo-gunadarma.png` di produksi atau fallback publik saat lokal) |
   | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | Opsional | Kredensial Google OAuth 2.0 untuk tombol **Masuk dengan akun Google** |

### Langkah 5: Migrasi Tabel & Isi Data Awal (Seed)

1. **Buat 19 tabel di database PostgreSQL**:
   ```bash
   npm run db:migrate
   ```
   Output sukses akan menampilkan: `Migrasi selesai. Jumlah tabel public: 19`.

2. **Isi data awal (akun demo, periode aktif, pengumuman, template PDF)**:
   ```bash
   npm run db:seed
   ```
   *(Atau jalankan keduanya sekaligus dengan `npm run db:reset`. Aman dijalankan berulang — seed otomatis melewati jika tabel `users` sudah terisi.)*

### Langkah 6: Jalankan Aplikasi

- **Mode Pengembangan (Development)**:
  ```bash
  npm run dev
  ```
  Buka browser dan kunjungi **http://localhost:3000**.

- **Mode Produksi (Build + Start)**:
  ```bash
  npm run build
  npm run start
  ```

---

## Konfigurasi Lanjutan

### A. Konfigurasi Email Gmail SMTP (Notifikasi & Lupa Kata Sandi)

Agar notifikasi status pengajuan dan fitur **Lupa Kata Sandi** benar-benar terkirim ke kotak masuk mahasiswa:

1. Login ke akun Gmail yang akan digunakan sebagai pengirim no-reply (misal `simagang.prodi@gmail.com`).
2. Buka **Kelola Akun Google** -> **Keamanan (Security)** -> aktifkan **Verifikasi 2 Langkah (2-Step Verification)**.
3. Masih di halaman Keamanan, cari menu **Sandi Aplikasi (App Passwords)** — atau buka langsung `https://myaccount.google.com/apppasswords`.
4. Buat App Password baru dengan nama `SiMagang`, lalu salin **16 karakter sandi** yang muncul (tanpa spasi).
5. Masukkan ke file `.env`:
   ```env
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=465
   SMTP_SECURE=true
   SMTP_USER=emailpengirim@gmail.com
   SMTP_PASS=abcdefghijklmnop
   SMTP_FROM="SiMagang Prodi SI Gunadarma (No-Reply) <emailpengirim@gmail.com>"
   ```
6. Restart server (`Ctrl + C`, lalu `npm run dev`).

> **Catatan:** Jangan pernah memasukkan password login Gmail biasa ke `SMTP_PASS` karena Google akan menolaknya dengan error `535-5.7.8 BadCredentials`.

### B. Konfigurasi Login dengan Google (OAuth 2.0)

Agar tombol **Masuk dengan akun Google** aktif:

1. Buka [Google Cloud Console](https://console.cloud.google.com/) dan buat Project baru (misal `SiMagang`).
2. Masuk ke **APIs & Services** -> **OAuth consent screen**:
   - Pilih **External**, isi App Name (`SiMagang`), User Support Email, dan Developer Contact Email, lalu simpan.
   - Jika status masih *Testing*, tambahkan email tester pada bagian **Test users** (atau ubah status ke *In Production* saat rilis).
3. Masuk ke **APIs & Services** -> **Credentials** -> klik **+ CREATE CREDENTIALS** -> **OAuth client ID**:
   - Application type: **Web application**
   - Authorized JavaScript origins: `http://localhost:3000`
   - Authorized redirect URIs: `http://localhost:3000/api/auth/google/callback`
   *(Saat deploy ke domain publik, tambahkan juga `https://domain-anda.ac.id` dan `https://domain-anda.ac.id/api/auth/google/callback`.)*
4. Salin **Client ID** dan **Client Secret** ke `.env`:
   ```env
   GOOGLE_CLIENT_ID=xxxx.apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=GOCSPX-xxxx
   GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/google/callback
   ```
5. Restart server (`npm run dev`).

### C. Menjadikan Akun Google / Staf Prodi sebagai Admin

Secara default, pengguna baru yang masuk lewat Google diarahkan sebagai mahasiswa. Untuk menjadikan akun Google staf/dosen prodi sebagai **Admin** agar langsung masuk ke dashboard `/admin` tanpa mengisi form NPM:

Jalankan query SQL berikut di PostgreSQL (`psql`, pgAdmin, atau Adminer), ganti email dan nama sesuai akun Google tujuan:

```sql
-- Cara 1: Jika staf Prodi BELUM pernah login ke SiMagang (paling bersih)
WITH new_user AS (
  INSERT INTO users (username, email, password_hash, nama_lengkap, role, auth_provider, is_aktif)
  VALUES (
    'admin.prodi',
    'email.prodi@gmail.com',
    '$2a$10$placeholderhashnotusedforgooglelogin000000000000000000',
    'Nama Admin Prodi',
    'admin',
    'google',
    TRUE
  )
  RETURNING id_user
)
INSERT INTO admin (id_user, jabatan, is_penandatangan)
SELECT id_user, 'Admin Prodi Sistem Informasi', FALSE FROM new_user;
```

Atau jika akun tersebut **sudah terlanjur terdaftar sebagai mahasiswa**:

```sql
-- Cara 2: Ubah akun existing menjadi Admin
UPDATE users SET role = 'admin' WHERE LOWER(email) = LOWER('email.prodi@gmail.com');

DELETE FROM mahasiswa
WHERE id_user = (SELECT id_user FROM users WHERE LOWER(email) = LOWER('email.prodi@gmail.com'));

INSERT INTO admin (id_user, jabatan, is_penandatangan)
SELECT id_user, 'Admin Prodi Sistem Informasi', FALSE
FROM users WHERE LOWER(email) = LOWER('email.prodi@gmail.com')
ON CONFLICT (id_user) DO NOTHING;
```

Setelah query dijalankan, minta yang bersangkutan logout lalu login ulang menggunakan tombol **Masuk dengan akun Google**.

---

## Akun Demo (Hasil Seed)

Setelah menjalankan `npm run db:seed`, akun berikut langsung dapat digunakan untuk pengujian lokal:

| Peran | Username / Email | Kata Sandi | Halaman Awal |
|---|---|---|---|
| Mahasiswa | `rahma.daniati` | `demo123` | `/mahasiswa` |
| Admin Prodi | `admin.simagang@gmail.com` | `admin123` | `/admin` |
| Kaprodi (Penandatangan) | `kaprodi.si@gunadarma.ac.id` | `kaprodi123` | `/admin` |
| Dosen Pendamping | `hendra` | `dosen123` | `/dosen` |

---

## Struktur Direktori

```text
app/
├── api/                    # Route Handlers REST API (auth, surat, konversi, scan-krs, logbook, laporan, nilai, dll.)
├── admin/                  # Halaman Admin Prodi (dashboard, surat, konversi, logbook, laporan, nilai, dosen, periode, pengumuman)
├── dosen/                  # Halaman Dosen Pendamping (dashboard, mahasiswa, logbook, laporan akhir)
├── mahasiswa/              # Halaman Mahasiswa (beranda, dashboard, identitas, surat, konversi, logbook, laporan, nilai, profil)
├── login/                  # Halaman masuk terpadu (lokal & Google OAuth)
├── pengumuman/             # Papan pengumuman publik
├── reset-password/         # Halaman atur ulang kata sandi via token 15 menit
├── viewer/                 # Pratinjau dokumen PDF & gambar in-app
└── page.tsx                # Landing page publik

backend/
├── assets/                 # Logo kop surat & font TTF untuk PDFKit
├── config/                 # Konfigurasi environment (env.ts) & konstanta aturan bisnis (constants.ts)
├── db/                     # Skema SQL (schema.sql), migrasi (migrate.mjs), seed (seed.mjs), pool DB
├── middleware/             # Autentikasi JWT, guard peran, error handler, helper HTTP
├── services/               # Logika bisnis (auth, password-reset, mailer, pdf, krs, surat, konversi, nilai, dll.)
├── storage/                # Direktori penyimpanan berkas unggahan & PDF (diabaikan git)
├── tests/                  # Suite pengujian API (api.test.mjs)
└── validators/             # Skema validasi Zod (schemas.ts)

components/                 # Komponen UI reusable (Logo, LoginView, MahasiswaShell, AdminShell, mhs-ui, adm-ui)
lib/                        # Helper client (apiFetch, session, admin-store, viewer)
public/                     # Aset statis publik (logo-gunadarma.png terkompresi, kampus.jpg, pdf.worker.min.mjs)
```

---

## Daftar Skrip NPM

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Menjalankan server pengembangan Next.js (`http://localhost:3000`) |
| `npm run build` | Memeriksa TypeScript & membangun bundle produksi Next.js |
| `npm run start` | Menjalankan server produksi hasil `npm run build` |
| `npm run db:migrate` | Menerapkan skema 19 tabel & migrasi kolom PostgreSQL (`backend/db/schema.sql`) |
| `npm run db:seed` | Mengisi data awal periode, pengumuman, template PDF, dan akun demo |
| `npm run db:reset` | Menjalankan `db:migrate` dilanjutkan `db:seed` |
| `npm run test:api` | Menjalankan pengujian otomatis endpoint backend (`backend/tests/api.test.mjs`) |

---

## Troubleshooting (Masalah Umum & Solusi)

| Masalah / Pesan Error | Penyebab | Solusi |
|---|---|---|
| `connect ECONNREFUSED 127.0.0.1:5432` | Layanan PostgreSQL belum menyala. | Jalankan PostgreSQL dari Services Windows / Laragon / `brew services start postgresql`. |
| `password authentication failed for user "postgres"` | Password di `DATABASE_URL` tidak cocok dengan password PostgreSQL Anda. | Periksa kembali user & password di file `.env`. |
| `database "simagang" does not exist` | Database `simagang` belum dibuat. | Buat database kosong bernama `simagang` (lihat Langkah 3), lalu jalankan `npm run db:migrate`. |
| `535-5.7.8 Username and Password not accepted` (SMTP Gmail) | Menggunakan password akun Gmail biasa. | Aktifkan 2-Step Verification lalu gunakan **App Password 16 digit** di `SMTP_PASS`. |
| `Error 400: redirect_uri_mismatch` (Google OAuth) | `GOOGLE_REDIRECT_URI` di `.env` berbeda dengan yang didaftarkan di Google Cloud Console. | Samakan persis URL-nya (mis. `http://localhost:3000/api/auth/google/callback`, tanpa garis miring di akhir). |
| `Port 3000 is in use` | Ada aplikasi lain yang memakai port 3000. | Hentikan aplikasi tersebut atau jalankan `npx next dev -p 3001` dan sesuaikan `APP_URL=http://localhost:3001`. |

---

## Checklist Produksi & Keamanan

- Jangan pernah meng-commit file `.env` atau isi folder `backend/storage/`.
- Pastikan `JWT_SECRET` diisi nilai acak unik minimal 64 karakter di server produksi.
- Gunakan HTTPS (`NODE_ENV=production`) agar cookie sesi `httpOnly` otomatis menggunakan flag `Secure`.
- Nonaktifkan atau hapus kotak **Akun Demo** pada `components/LoginView.tsx` sebelum rilis publik.
- Jadwalkan backup rutin database PostgreSQL (`pg_dump`) dan folder `backend/storage/` (atau migrasi storage berkas ke object storage seperti Cloudflare R2 / S3 saat jumlah pengguna membesar).

---

© 2026 Program Studi Sistem Informasi, Universitas Gunadarma.
