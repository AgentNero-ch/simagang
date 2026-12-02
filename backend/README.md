# SiMagang — Backend & PostgreSQL Architecture

Backend resmi untuk **Sistem Informasi Pengajuan Surat Rekomendasi dan Konversi Magang Berbasis Web (SiMagang)** Program Studi Sistem Informasi, Fakultas Ilmu Komputer dan Teknologi Informasi, Universitas Gunadarma — dibangun mengikuti **Dokumen Definisi & Perencanaan Proyek**, **SRS v2.0**, dan **SDD v3.0**.

## Arsitektur

- **Presentation Layer**: Next.js (App Router) + Tailwind CSS (`app/**`, `components/**`, `lib/**`).
- **Application Layer**:
  - Business logic, database pool, auth/RBAC middleware, Zod validators, PDF generator (`pdfkit` + `qrcode`), email service (`nodemailer`), dan private file storage berada di `backend/`.
  - Exposed via Next.js Route Handlers di `app/api/**` (`runtime = "nodejs"`).
- **Data Layer**: PostgreSQL 17 dengan **19 tabel** sesuai SDD Bab 4 (`backend/db/schema.sql`).
- **File Storage**: Disimpan di luar folder `public/` (`backend/storage/`) dan hanya dapat diakses melalui endpoint download terautentikasi dengan otorisasi per peran (NFR-02).

## Struktur Folder `backend/`

```text
backend/
  config/
    env.ts               # Konfigurasi environment (.env)
    constants.ts         # Daftar mata kuliah konversi, predikat nilai, formatter
  db/
    schema.sql           # DDL 19 tabel PostgreSQL + indeks + constraint
    pool.ts              # Singleton pg.Pool & helper transaksi
    migrate.mjs          # Runner migrasi skema
    seed.mjs             # Seeder idempoten (akun, periode, pengumuman, PDF/TTD sample)
  middleware/
    auth.ts              # JWT HttpOnly cookie & RBAC guards (requireAuth, requireRole)
    errors.ts            # AppError & unified API error handler
    http.ts              # parsePositiveInt & fileResponse helper
  services/
    auth.service.ts
    dashboard.service.ts
    dosen.service.ts
    email.service.ts     # Nodemailer + pencatatan log ke tabel notifikasi_email
    konversi.service.ts
    laporan.service.ts
    logbook.service.ts
    mahasiswa.service.ts
    nilai.service.ts
    pdf.service.ts       # PDFKit + QRCode + TTD digital Kaprodi
    pengumuman.service.ts
    periode.service.ts
    storage.service.ts   # Validasi ekstensi/MIME/ukuran & path-traversal guard
    surat.service.ts
    template.service.ts
  validators/
    schemas.ts           # Validasi input Zod
  tests/
    api.test.mjs         # Automated end-to-end API integration test suite
  storage/               # Penyimpanan privat berkas (surat, konversi, logbook, laporan, nilai, ttd, template)
```

## 19 Tabel PostgreSQL (SDD Bab 4)

1. `users`
2. `mahasiswa`
3. `dosen_pendamping`
4. `admin`
5. `periode_magang`
6. `data_akademik`
7. `pengajuan_surat`
8. `notifikasi_email`
9. `pengumuman`
10. `pengajuan_konversi`
11. `aktivitas_magang`
12. `lampiran_konversi`
13. `detail_konversi`
14. `penugasan_dosen`
15. `logbook`
16. `laporan_akhir`
17. `template_dokumen`
18. `nilai_akhir`
19. `dokumen_nilai_akhir`

## Ringkasan Endpoint & RBAC

| Endpoint | Method | Akses | Fungsi |
|---|---|---|---|
| `/api/health` | `GET` | Publik | Cek koneksi PostgreSQL & jumlah tabel |
| `/api/auth/login` | `POST` | Publik | Login (set cookie JWT `HttpOnly`) / auto-register mahasiswa baru |
| `/api/auth/logout` | `POST` | Publik | Hapus cookie sesi |
| `/api/auth/me` | `GET` | Terautentikasi | Ambil profil & identitas sesi aktif |
| `/api/mahasiswa/identitas` | `GET`, `POST` | `mahasiswa` | Simpan nama lengkap & NPM (8 digit awalan `101`/`111`) |
| `/api/mahasiswa/akademik` | `GET`, `PUT` | `mahasiswa`, `admin` | Cek & perbarui 5 syarat akademik konversi |
| `/api/periode` | `GET`, `POST` | Publik (`GET`), `admin` (`POST`) | Periode aktif magang |
| `/api/matkul` | `GET` | Publik | Master mata kuliah Prodi Sistem Informasi |
| `/api/pengumuman` | `GET`, `POST` | Publik (`GET`), `admin` (`POST`) | Portal & manajemen pengumuman |
| `/api/pengumuman/[id]` | `GET`, `PUT`, `DELETE` | Publik (`GET`), `admin` (`PUT/DELETE`) | Detail, ubah, hapus pengumuman |
| `/api/surat` | `GET`, `POST` | `mahasiswa`, `admin` | Daftar & pengajuan surat rekomendasi paralel |
| `/api/surat/[id]` | `GET`, `PUT` | `mahasiswa`, `admin` | Detail & pengajuan ulang (`perlu_perbaikan`/`ditolak`) |
| `/api/surat/[id]/validasi` | `PATCH` | `admin` | Setujui (terbit PDF+QR+TTD+email) atau tolak dengan alasan |
| `/api/surat/[id]/download` | `GET` | `mahasiswa`, `admin` | Unduh PDF surat rekomendasi berulang kali |
| `/api/konversi` | `GET`, `POST` | `mahasiswa`, `admin` | Daftar, cek syarat 5/5, ajukan 4 tahap konversi (`multipart/form-data`) |
| `/api/konversi/[id]` | `GET` | `mahasiswa`, `admin` | Detail lengkap konversi + aktivitas + lampiran + mata kuliah |
| `/api/konversi/[id]/tinjau` | `PATCH` | `admin` | Tetapkan status (`dikonversi`/`ditolak`), matkul, dosen pendamping, PDF |
| `/api/konversi/[id]/surat-ttd` | `POST` | `mahasiswa` | Unggah ulang surat konversi bertanda tangan & bermaterai |
| `/api/konversi/[id]/download` | `GET` | `mahasiswa`, `admin` | Unduh `?type=surat|formulir|lampiran|surat-ttd` |
| `/api/logbook` | `GET`, `POST` | `mahasiswa`, `admin`, `dosen_pendamping` | Daftar & unggah PDF logbook (maks 5 MB) |
| `/api/logbook/[id]/review` | `PATCH` | `dosen_pendamping` | Tandai sudah dicek (`disetujui`) atau minta `revisi` |
| `/api/logbook/[id]/download` | `GET` | `mahasiswa`, `admin`, `dosen_pendamping` | Pratinjau / unduh PDF logbook |
| `/api/laporan-akhir` | `GET`, `POST` | `mahasiswa`, `admin`, `dosen_pendamping` | Daftar & unggah/unggah ulang PDF laporan akhir (maks 5 MB) |
| `/api/laporan-akhir/[id]` | `GET` | `mahasiswa`, `admin`, `dosen_pendamping` | Detail laporan akhir |
| `/api/laporan-akhir/[id]/review` | `PATCH` | `dosen_pendamping` | Setujui laporan atau minta revisi dengan catatan wajib |
| `/api/laporan-akhir/[id]/signed` | `POST` | `dosen_pendamping` | Unggah laporan akhir yang sudah ditandatangani dosen |
| `/api/laporan-akhir/[id]/download` | `GET` | `mahasiswa`, `admin`, `dosen_pendamping` | Pratinjau / unduh PDF laporan akhir |
| `/api/templates` | `GET`, `POST` | Auth (`GET`), `dosen`/`admin` (`POST`) | Daftar & unggah template logbook / laporan akhir |
| `/api/templates/[jenis]/download` | `GET` | Terautentikasi | Unduh template terbaru (`logbook` / `laporan_akhir`) |
| `/api/nilai-akhir` | `GET`, `POST` | `mahasiswa`, `admin` | Simpan draft / kirim nilai akhir + dokumen pendukung (`multipart/form-data`) |
| `/api/nilai-akhir/[id]` | `GET` | `mahasiswa`, `admin` | Detail nilai akhir & daftar dokumen pendukung |
| `/api/nilai-akhir/[id]/validasi` | `PATCH` | `admin` | Validasi, koreksi opsional, dan publikasi nilai (`dipublikasikan`/`revisi`) |
| `/api/nilai-akhir/dokumen/[docId]/download` | `GET` | `mahasiswa`, `admin` | Unduh dokumen pendukung nilai akhir |
| `/api/dosen` | `GET`, `POST` | `admin`, `dosen_pendamping` (`GET`) | Daftar & tambah akun dosen pendamping |
| `/api/dosen/[id]` | `PATCH`, `DELETE` | `admin` | Ubah, aktif/nonaktifkan, atau hapus akun dosen |
| `/api/dosen/bimbingan` | `GET` | `dosen_pendamping` | Daftar mahasiswa bimbingan |
| `/api/dashboard/admin` | `GET` | `admin` | Statistik agregat dashboard admin |
| `/api/dashboard/dosen` | `GET` | `dosen_pendamping` | Statistik agregat dashboard dosen |
| `/api/admin/rekapitulasi` | `GET` | `admin` | Rekapitulasi status magang mahasiswa |

## Akun Seed Default

- **Admin**: `admin.simagang@gmail.com` / `admin123`
- **Kaprodi (Admin Penandatangan)**: `kaprodi.si@gunadarma.ac.id` / `kaprodi123`
- **Dosen Pendamping**: `hendra` / `dosen123` dan `budi` / `dosen123`
- **Mahasiswa Demo**: `rahma.daniati` / `demo123` (NPM `11123090`), `indri.sekar` / `demo123` (`10123005`), `firyal.aqila` / `demo123`, `nabila.nur` / `demo123`, `muhammad.efan` / `demo123`, `syarah.syafitri` / `demo123`

## Menjalankan & Pengujian

```bash
npm run db:start     # Jalankan PostgreSQL 17 lokal
npm run db:migrate   # Buat 19 tabel & indeks di PostgreSQL
npm run db:seed      # Isi data awal + berkas PDF/TTD
npm run dev          # Jalankan aplikasi fullstack di http://localhost:3000
npm run test:api     # Jalankan automated E2E API test suite (saat server berjalan)
```
