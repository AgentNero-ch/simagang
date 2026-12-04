-- SiMagang PostgreSQL Schema (19 Tabel sesuai SDD Bab 4)
-- Program Studi Sistem Informasi, Universitas Gunadarma

-- 1. users
CREATE TABLE IF NOT EXISTS users (
  id_user SERIAL PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  email VARCHAR(80) UNIQUE NOT NULL,
  password_hash VARCHAR(60) NOT NULL,
  nama_lengkap VARCHAR(80) NOT NULL DEFAULT '',
  role VARCHAR(20) NOT NULL CHECK (role IN ('mahasiswa', 'admin', 'dosen_pendamping')),
  auth_provider VARCHAR(20) NOT NULL DEFAULT 'local',
  is_aktif BOOLEAN NOT NULL DEFAULT TRUE,
  foto_profil VARCHAR(500) NULL,
  terakhir_login TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 2. mahasiswa
CREATE TABLE IF NOT EXISTS mahasiswa (
  id_mahasiswa SERIAL PRIMARY KEY,
  id_user INTEGER UNIQUE NOT NULL REFERENCES users(id_user) ON DELETE CASCADE,
  npm VARCHAR(8) UNIQUE NOT NULL CHECK (npm ~ '^(101|111)[0-9]{5}$'),
  kelas VARCHAR(10) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 3. dosen_pendamping
CREATE TABLE IF NOT EXISTS dosen_pendamping (
  id_dosen SERIAL PRIMARY KEY,
  id_user INTEGER UNIQUE NOT NULL REFERENCES users(id_user) ON DELETE CASCADE,
  nip VARCHAR(30) UNIQUE NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 4. admin
CREATE TABLE IF NOT EXISTS admin (
  id_admin SERIAL PRIMARY KEY,
  id_user INTEGER UNIQUE NOT NULL REFERENCES users(id_user) ON DELETE CASCADE,
  jabatan VARCHAR(40) NOT NULL,
  nip VARCHAR(30) NULL,
  no_telepon VARCHAR(25) NULL,
  is_penandatangan BOOLEAN NOT NULL DEFAULT FALSE,
  file_tanda_tangan VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 5. periode_magang
CREATE TABLE IF NOT EXISTS periode_magang (
  id_periode SERIAL PRIMARY KEY,
  nama_periode VARCHAR(30) NOT NULL,
  tgl_pembukaan DATE NOT NULL,
  tgl_penutupan DATE NOT NULL,
  batas_pengajuan_konversi DATE NOT NULL,
  is_aktif BOOLEAN NOT NULL DEFAULT FALSE,
  status_konversi VARCHAR(15) NOT NULL DEFAULT 'otomatis' CHECK (status_konversi IN ('otomatis', 'buka', 'tutup')),
  id_admin INTEGER NULL REFERENCES admin(id_admin) ON DELETE SET NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 6. data_akademik
CREATE TABLE IF NOT EXISTS data_akademik (
  id_data_akademik SERIAL PRIMARY KEY,
  id_mahasiswa INTEGER UNIQUE NOT NULL REFERENCES mahasiswa(id_mahasiswa) ON DELETE CASCADE,
  ipk DECIMAL(3,2) NOT NULL DEFAULT 3.50,
  semester SMALLINT NOT NULL DEFAULT 5,
  sedang_cuti BOOLEAN NOT NULL DEFAULT FALSE,
  memiliki_nilai_e BOOLEAN NOT NULL DEFAULT FALSE,
  jumlah_magang_terpakai SMALLINT NOT NULL DEFAULT 0,
  is_filled BOOLEAN NOT NULL DEFAULT FALSE,
  status_verifikasi VARCHAR(25) NOT NULL DEFAULT 'belum_diisi' CHECK (status_verifikasi IN ('belum_diisi', 'menunggu_verifikasi', 'terverifikasi', 'revisi', 'ditolak')),
  catatan_admin TEXT NULL,
  verified_by_admin INTEGER NULL REFERENCES admin(id_admin) ON DELETE SET NULL,
  tgl_verifikasi TIMESTAMP NULL,
  id_periode_akademik INTEGER NULL REFERENCES periode_magang(id_periode) ON DELETE SET NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 7. pengajuan_surat
CREATE TABLE IF NOT EXISTS pengajuan_surat (
  id_pengajuan_surat SERIAL PRIMARY KEY,
  id_mahasiswa INTEGER NOT NULL REFERENCES mahasiswa(id_mahasiswa) ON DELETE CASCADE,
  id_periode INTEGER NOT NULL REFERENCES periode_magang(id_periode),
  fakultas VARCHAR(80) NOT NULL,
  program_studi VARCHAR(60) NOT NULL,
  semester SMALLINT NOT NULL,
  tahun_akademik VARCHAR(30) NULL,
  alamat_rumah TEXT NOT NULL,
  no_handphone VARCHAR(20) NOT NULL,
  subjek_penerima VARCHAR(80) NOT NULL,
  nama_perusahaan VARCHAR(100) NOT NULL,
  jenis_perusahaan VARCHAR(40) NULL,
  alamat_perusahaan TEXT NOT NULL,
  durasi_magang SMALLINT NOT NULL CHECK (durasi_magang > 0),
  posisi_magang VARCHAR(80) NOT NULL,
  email_mahasiswa VARCHAR(80) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'menunggu' CHECK (status IN ('menunggu', 'disetujui', 'ditolak', 'perlu_perbaikan')),
  alasan_penolakan TEXT NULL,
  id_admin INTEGER NULL REFERENCES admin(id_admin) ON DELETE SET NULL,
  tgl_pengajuan TIMESTAMP NOT NULL DEFAULT NOW(),
  tgl_diverifikasi TIMESTAMP NULL,
  file_surat VARCHAR(500) NULL,
  nomor_surat VARCHAR(100) NULL,
  kode_barcode VARCHAR(100) NULL,
  tgl_terbit TIMESTAMP NULL,
  tgl_email_terkirim TIMESTAMP NULL
);

-- 8. notifikasi_email
CREATE TABLE IF NOT EXISTS notifikasi_email (
  id_notifikasi SERIAL PRIMARY KEY,
  id_pengajuan_surat INTEGER NULL REFERENCES pengajuan_surat(id_pengajuan_surat) ON DELETE CASCADE,
  id_user INTEGER NOT NULL REFERENCES users(id_user) ON DELETE CASCADE,
  email_tujuan VARCHAR(80) NOT NULL,
  subjek VARCHAR(150) NOT NULL,
  status_kirim VARCHAR(15) NOT NULL DEFAULT 'menunggu' CHECK (status_kirim IN ('menunggu', 'terkirim', 'gagal')),
  pesan_error TEXT NULL,
  tgl_kirim TIMESTAMP NULL
);

-- 9. pengumuman
CREATE TABLE IF NOT EXISTS pengumuman (
  id_pengumuman SERIAL PRIMARY KEY,
  id_admin INTEGER NOT NULL REFERENCES admin(id_admin),
  judul VARCHAR(200) NOT NULL,
  kategori VARCHAR(20) NOT NULL CHECK (kategori IN ('umum', 'akademik', 'magang', 'konversi', 'administrasi')),
  prioritas VARCHAR(15) NOT NULL DEFAULT 'reguler' CHECK (prioritas IN ('reguler', 'penting')),
  tgl_terbit DATE NOT NULL DEFAULT CURRENT_DATE,
  batas_waktu DATE NULL,
  layanan_terkait VARCHAR(40) NULL,
  ringkasan TEXT NOT NULL,
  isi TEXT NOT NULL,
  is_aktif BOOLEAN NOT NULL DEFAULT TRUE
);

-- 10. pengajuan_konversi
CREATE TABLE IF NOT EXISTS pengajuan_konversi (
  id_konversi SERIAL PRIMARY KEY,
  id_mahasiswa INTEGER NOT NULL REFERENCES mahasiswa(id_mahasiswa) ON DELETE CASCADE,
  id_periode INTEGER NOT NULL REFERENCES periode_magang(id_periode),
  nama_mitra VARCHAR(100) NOT NULL,
  jenis_perusahaan VARCHAR(40) NULL,
  website_mitra VARCHAR(150) NULL,
  kategori_sektor_bisnis VARCHAR(50) NOT NULL,
  ukuran_organisasi VARCHAR(30) NULL,
  lokasi_kantor_pusat VARCHAR(150) NULL,
  lokasi_pelaksanaan_magang VARCHAR(150) NOT NULL,
  nama_pic VARCHAR(60) NOT NULL,
  email_pic VARCHAR(80) NOT NULL,
  telepon_pic VARCHAR(20) NOT NULL,
  jumlah_mahasiswa_diterima SMALLINT NOT NULL DEFAULT 1,
  nama_mentor VARCHAR(60) NOT NULL,
  jabatan_mentor VARCHAR(60) NOT NULL,
  bidang_keahlian_mentor VARCHAR(80) NOT NULL,
  pengalaman_mentor VARCHAR(40) NULL,
  durasi_program VARCHAR(80) NOT NULL,
  kewajiban_peserta TEXT NOT NULL,
  fasilitas TEXT NULL,
  mitra_menggunakan_lms BOOLEAN NULL,
  gambaran_umum_program TEXT NOT NULL,
  posisi_magang VARCHAR(80) NOT NULL,
  tgl_diterima DATE NULL,
  tgl_selesai DATE NULL,
  status VARCHAR(15) NOT NULL DEFAULT 'diproses' CHECK (status IN ('diproses', 'dikonversi', 'ditolak')),
  alasan_penolakan TEXT NULL,
  tgl_pengajuan TIMESTAMP NOT NULL DEFAULT NOW(),
  id_admin INTEGER NULL REFERENCES admin(id_admin) ON DELETE SET NULL,
  tgl_keputusan TIMESTAMP NULL,
  file_surat_konversi VARCHAR(500) NULL,
  file_surat_konversi_ttd VARCHAR(500) NULL,
  tgl_terbit_surat TIMESTAMP NULL,
  krs_matkul JSONB NULL,
  semester_krs SMALLINT NULL,
  nomor_surat VARCHAR(100) NULL
);

-- 11. aktivitas_magang
CREATE TABLE IF NOT EXISTS aktivitas_magang (
  id_aktivitas SERIAL PRIMARY KEY,
  id_konversi INTEGER NOT NULL REFERENCES pengajuan_konversi(id_konversi) ON DELETE CASCADE,
  urutan SMALLINT NOT NULL,
  nama_aktivitas VARCHAR(150) NOT NULL,
  deskripsi_aktivitas TEXT NOT NULL,
  capaian_pembelajaran TEXT NOT NULL,
  hard_skills VARCHAR(255) NOT NULL,
  soft_skills VARCHAR(255) NOT NULL,
  durasi_aktivitas VARCHAR(40) NULL,
  metode_bimbingan VARCHAR(60) NULL,
  metode_penilaian VARCHAR(255) NULL
);

-- 12. lampiran_konversi
CREATE TABLE IF NOT EXISTS lampiran_konversi (
  id_lampiran SERIAL PRIMARY KEY,
  id_konversi INTEGER NOT NULL REFERENCES pengajuan_konversi(id_konversi) ON DELETE CASCADE,
  nama_file VARCHAR(255) NOT NULL,
  path_file VARCHAR(500) NOT NULL,
  tipe_file VARCHAR(5) NOT NULL CHECK (tipe_file IN ('pdf', 'doc', 'docx', 'jpg', 'png')),
  ukuran_kb DECIMAL(8,1) NOT NULL,
  tgl_unggah TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 13. detail_konversi
CREATE TABLE IF NOT EXISTS detail_konversi (
  id_detail SERIAL PRIMARY KEY,
  id_konversi INTEGER NOT NULL REFERENCES pengajuan_konversi(id_konversi) ON DELETE CASCADE,
  kode_mk VARCHAR(20) NULL,
  nama_mk VARCHAR(100) NOT NULL,
  sks SMALLINT NOT NULL CHECK (sks > 0)
);

-- 14. penugasan_dosen
CREATE TABLE IF NOT EXISTS penugasan_dosen (
  id_penugasan SERIAL PRIMARY KEY,
  id_konversi INTEGER UNIQUE NOT NULL REFERENCES pengajuan_konversi(id_konversi) ON DELETE CASCADE,
  id_dosen INTEGER NOT NULL REFERENCES dosen_pendamping(id_dosen),
  id_admin INTEGER NOT NULL REFERENCES admin(id_admin),
  tgl_penetapan TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 15. logbook
CREATE TABLE IF NOT EXISTS logbook (
  id_logbook SERIAL PRIMARY KEY,
  id_konversi INTEGER NOT NULL REFERENCES pengajuan_konversi(id_konversi) ON DELETE CASCADE,
  periode_logbook VARCHAR(60) NOT NULL,
  nama_file VARCHAR(255) NOT NULL,
  path_file VARCHAR(500) NOT NULL,
  ukuran_kb DECIMAL(8,1) NOT NULL,
  tgl_unggah TIMESTAMP NOT NULL DEFAULT NOW(),
  status VARCHAR(20) NOT NULL DEFAULT 'menunggu_review' CHECK (status IN ('menunggu_review', 'disetujui', 'revisi')),
  catatan_dosen TEXT NULL,
  id_dosen INTEGER NULL REFERENCES dosen_pendamping(id_dosen) ON DELETE SET NULL,
  tgl_review TIMESTAMP NULL
);

-- 16. laporan_akhir
CREATE TABLE IF NOT EXISTS laporan_akhir (
  id_laporan SERIAL PRIMARY KEY,
  id_konversi INTEGER UNIQUE NOT NULL REFERENCES pengajuan_konversi(id_konversi) ON DELETE CASCADE,
  judul_laporan VARCHAR(255) NOT NULL,
  nama_file VARCHAR(255) NOT NULL,
  path_file VARCHAR(500) NOT NULL,
  ukuran_kb DECIMAL(8,1) NOT NULL,
  tgl_unggah TIMESTAMP NOT NULL DEFAULT NOW(),
  status VARCHAR(20) NOT NULL DEFAULT 'menunggu_review' CHECK (status IN ('menunggu_review', 'disetujui', 'revisi')),
  catatan_revisi TEXT NULL,
  file_signed VARCHAR(500) NULL,
  id_dosen INTEGER NULL REFERENCES dosen_pendamping(id_dosen) ON DELETE SET NULL,
  tgl_review TIMESTAMP NULL
);

-- 17. template_dokumen
CREATE TABLE IF NOT EXISTS template_dokumen (
  id_template SERIAL PRIMARY KEY,
  id_dosen INTEGER NOT NULL REFERENCES dosen_pendamping(id_dosen) ON DELETE CASCADE,
  jenis_template VARCHAR(15) NOT NULL CHECK (jenis_template IN ('logbook', 'laporan_akhir')),
  nama_file VARCHAR(255) NOT NULL,
  path_file VARCHAR(500) NOT NULL,
  ukuran_kb DECIMAL(8,1) NOT NULL,
  tgl_unggah TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 18. nilai_akhir
CREATE TABLE IF NOT EXISTS nilai_akhir (
  id_nilai_akhir SERIAL PRIMARY KEY,
  id_konversi INTEGER UNIQUE NOT NULL REFERENCES pengajuan_konversi(id_konversi) ON DELETE CASCADE,
  nama_perusahaan VARCHAR(100) NOT NULL,
  jenis_perusahaan VARCHAR(40) NULL,
  nama_pembimbing_mitra VARCHAR(60) NOT NULL,
  posisi_divisi VARCHAR(60) NOT NULL,
  periode_pelaksanaan VARCHAR(60) NOT NULL,
  nilai_akhir DECIMAL(5,2) NOT NULL CHECK (nilai_akhir >= 0 AND nilai_akhir <= 100),
  nilai_koreksi DECIMAL(5,2) NULL CHECK (nilai_koreksi >= 0 AND nilai_koreksi <= 100),
  predikat VARCHAR(2) NULL,
  catatan_evaluasi TEXT NULL,
  catatan_admin TEXT NULL,
  status VARCHAR(25) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'menunggu_verifikasi', 'disetujui', 'revisi', 'dipublikasikan')),
  tgl_pengajuan TIMESTAMP NULL,
  id_admin INTEGER NULL REFERENCES admin(id_admin) ON DELETE SET NULL,
  tgl_publikasi DATE NULL
);

-- 19. dokumen_nilai_akhir
CREATE TABLE IF NOT EXISTS dokumen_nilai_akhir (
  id_dokumen SERIAL PRIMARY KEY,
  id_nilai_akhir INTEGER NOT NULL REFERENCES nilai_akhir(id_nilai_akhir) ON DELETE CASCADE,
  nama_file VARCHAR(255) NOT NULL,
  path_file VARCHAR(500) NOT NULL,
  tipe_file VARCHAR(5) NOT NULL CHECK (tipe_file IN ('pdf', 'jpg', 'png')),
  ukuran_kb DECIMAL(8,1) NOT NULL,
  tgl_unggah TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Indeks untuk kinerja kueri dashboard & status (NFR-01)
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_pengajuan_surat_mhs ON pengajuan_surat(id_mahasiswa);
CREATE INDEX IF NOT EXISTS idx_pengajuan_surat_status ON pengajuan_surat(status);
CREATE INDEX IF NOT EXISTS idx_pengajuan_surat_periode ON pengajuan_surat(id_periode);
CREATE INDEX IF NOT EXISTS idx_notifikasi_email_surat ON notifikasi_email(id_pengajuan_surat);
CREATE INDEX IF NOT EXISTS idx_pengumuman_kategori_aktif ON pengumuman(kategori, is_aktif);
CREATE INDEX IF NOT EXISTS idx_pengajuan_konversi_mhs ON pengajuan_konversi(id_mahasiswa);
CREATE INDEX IF NOT EXISTS idx_pengajuan_konversi_status ON pengajuan_konversi(status);
CREATE INDEX IF NOT EXISTS idx_pengajuan_konversi_periode ON pengajuan_konversi(id_periode);
CREATE INDEX IF NOT EXISTS idx_aktivitas_magang_konv ON aktivitas_magang(id_konversi);
CREATE INDEX IF NOT EXISTS idx_lampiran_konversi_konv ON lampiran_konversi(id_konversi);
CREATE INDEX IF NOT EXISTS idx_detail_konversi_konv ON detail_konversi(id_konversi);
CREATE INDEX IF NOT EXISTS idx_penugasan_dosen_dosen ON penugasan_dosen(id_dosen);
CREATE INDEX IF NOT EXISTS idx_logbook_konversi ON logbook(id_konversi);
CREATE INDEX IF NOT EXISTS idx_logbook_status ON logbook(status);
CREATE INDEX IF NOT EXISTS idx_laporan_akhir_status ON laporan_akhir(status);
CREATE INDEX IF NOT EXISTS idx_template_dokumen_jenis ON template_dokumen(jenis_template);
CREATE INDEX IF NOT EXISTS idx_nilai_akhir_status ON nilai_akhir(status);
CREATE INDEX IF NOT EXISTS idx_dokumen_nilai_akhir_nilai ON dokumen_nilai_akhir(id_nilai_akhir);

-- Migrasi idempoten untuk database yang sudah terpasang
ALTER TABLE admin ADD COLUMN IF NOT EXISTS nip VARCHAR(30) NULL;
ALTER TABLE admin ADD COLUMN IF NOT EXISTS no_telepon VARCHAR(25) NULL;
ALTER TABLE pengajuan_surat ADD COLUMN IF NOT EXISTS tahun_akademik VARCHAR(30) NULL;
ALTER TABLE pengajuan_surat ADD COLUMN IF NOT EXISTS jenis_perusahaan VARCHAR(40) NULL;
ALTER TABLE pengajuan_surat ADD COLUMN IF NOT EXISTS nomor_surat VARCHAR(100) NULL;
ALTER TABLE pengajuan_konversi ADD COLUMN IF NOT EXISTS krs_matkul JSONB NULL;
ALTER TABLE pengajuan_konversi ADD COLUMN IF NOT EXISTS jenis_perusahaan VARCHAR(40) NULL;
ALTER TABLE pengajuan_konversi ADD COLUMN IF NOT EXISTS semester_krs SMALLINT NULL;
ALTER TABLE pengajuan_konversi ADD COLUMN IF NOT EXISTS nomor_surat VARCHAR(100) NULL;
ALTER TABLE nilai_akhir ADD COLUMN IF NOT EXISTS jenis_perusahaan VARCHAR(40) NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS foto_profil VARCHAR(500) NULL;
ALTER TABLE data_akademik ADD COLUMN IF NOT EXISTS is_filled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE data_akademik ADD COLUMN IF NOT EXISTS status_verifikasi VARCHAR(25) NOT NULL DEFAULT 'belum_diisi';
ALTER TABLE data_akademik ADD COLUMN IF NOT EXISTS catatan_admin TEXT NULL;
ALTER TABLE data_akademik ADD COLUMN IF NOT EXISTS verified_by_admin INTEGER NULL REFERENCES admin(id_admin) ON DELETE SET NULL;
ALTER TABLE data_akademik ADD COLUMN IF NOT EXISTS tgl_verifikasi TIMESTAMP NULL;
ALTER TABLE data_akademik ADD COLUMN IF NOT EXISTS id_periode_akademik INTEGER NULL REFERENCES periode_magang(id_periode) ON DELETE SET NULL;
ALTER TABLE periode_magang ADD COLUMN IF NOT EXISTS is_aktif BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE periode_magang ADD COLUMN IF NOT EXISTS status_konversi VARCHAR(15) NOT NULL DEFAULT 'buka';
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'periode_magang_status_konversi_check') THEN
    ALTER TABLE periode_magang ADD CONSTRAINT periode_magang_status_konversi_check CHECK (status_konversi IN ('otomatis', 'buka', 'tutup'));
  END IF;
END $$;
UPDATE periode_magang
SET is_aktif = TRUE
WHERE id_periode = (SELECT id_periode FROM periode_magang ORDER BY id_periode DESC LIMIT 1)
  AND NOT EXISTS (SELECT 1 FROM periode_magang WHERE is_aktif = TRUE);
UPDATE data_akademik
SET id_periode_akademik = (SELECT id_periode FROM periode_magang ORDER BY is_aktif DESC, id_periode DESC LIMIT 1)
WHERE is_filled = TRUE AND id_periode_akademik IS NULL;
ALTER TABLE notifikasi_email ALTER COLUMN id_pengajuan_surat DROP NOT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS auth_provider VARCHAR(20) NOT NULL DEFAULT 'local';
