import { z } from "zod";
import {
  JENIS_PERUSAHAAN_OPTIONS,
  KELAS_ERROR_MSG,
  KELAS_TINGKAT_REGEX,
  SEMESTER_ELIGIBLE_MAX,
  SEMESTER_ELIGIBLE_MIN,
} from "../config/constants";

const kelasSchema = z
  .string()
  .trim()
  .min(1, "Kelas wajib diisi.")
  .max(10)
  .transform((v) => v.toUpperCase())
  .refine((v) => KELAS_TINGKAT_REGEX.test(v), {
    message: KELAS_ERROR_MSG,
  });

const semesterEligibleSchema = z.coerce
  .number()
  .int()
  .min(
    SEMESTER_ELIGIBLE_MIN,
    `Semester yang diperbolehkan hanya semester ${SEMESTER_ELIGIBLE_MIN} sampai ${SEMESTER_ELIGIBLE_MAX}.`
  )
  .max(
    SEMESTER_ELIGIBLE_MAX,
    `Semester yang diperbolehkan hanya semester ${SEMESTER_ELIGIBLE_MIN} sampai ${SEMESTER_ELIGIBLE_MAX}.`
  );

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Username atau email wajib diisi."),
  password: z.string().min(1, "Kata sandi tidak boleh kosong."),
});

export const identitasSchema = z.object({
  nama: z.string().trim().min(1, "Nama lengkap wajib diisi.").max(80),
  npm: z
    .string()
    .trim()
    .regex(/^(101|111)\d{5}$/, "NPM wajib 8 digit angka dan diawali 101 atau 111."),
  email: z.string().trim().email("Format email tidak valid.").max(80).optional(),
  kelas: kelasSchema,
});

export const updateEmailSchema = z.object({
  email: z.string().trim().email("Format email tidak valid.").max(80),
});

export const akademikSchema = z.object({
  ipk: z.coerce.number().min(0).max(4),
  semester: semesterEligibleSchema,
  sedang_cuti: z.boolean(),
  memiliki_nilai_e: z.boolean(),
  jumlah_magang_terpakai: z.coerce.number().int().min(0).max(10).optional(),
});

export const akademikVerifikasiSchema = z.object({
  keputusan: z.enum(["terverifikasi", "revisi", "ditolak"]),
  catatan_admin: z.string().trim().max(500).optional().nullable(),
});

export const periodeSchema = z.object({
  nama_periode: z.string().trim().min(1, "Nama periode wajib diisi.").max(30),
  tgl_pembukaan: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal pembukaan tidak valid."),
  tgl_penutupan: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal penutupan tidak valid."),
  batas_pengajuan_konversi: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal batas konversi tidak valid."),
  status_konversi: z.enum(["otomatis", "buka", "tutup"]).default("otomatis"),
  is_aktif: z.boolean().default(true),
  buat_pengumuman: z.boolean().optional().default(false),
});

export const periodeUpdateSchema = z.object({
  nama_periode: z.string().trim().min(1, "Nama periode wajib diisi.").max(30).optional(),
  tgl_pembukaan: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal pembukaan tidak valid.").optional(),
  tgl_penutupan: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal penutupan tidak valid.").optional(),
  batas_pengajuan_konversi: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal batas konversi tidak valid.").optional(),
  status_konversi: z.enum(["otomatis", "buka", "tutup"]).optional(),
  is_aktif: z.boolean().optional(),
});

export const pengumumanSchema = z.object({
  judul: z.string().trim().min(1, "Judul pengumuman wajib diisi.").max(200),
  kategori: z.enum(["umum", "akademik", "magang", "konversi", "administrasi"]).default("umum"),
  prioritas: z.enum(["reguler", "penting"]).default("reguler"),
  tgl_terbit: z.string().trim().optional(),
  batas_waktu: z.string().trim().nullable().optional(),
  layanan_terkait: z.string().trim().max(40).nullable().optional(),
  ringkasan: z.string().trim().default(""),
  isi: z.string().trim().default(""),
  is_aktif: z.boolean().optional(),
});

export const suratCreateSchema = z.object({
  fakultas: z.string().trim().min(1).max(80),
  program_studi: z.string().trim().min(1).max(60),
  semester: semesterEligibleSchema,
  tahun_akademik: z.string().trim().optional(),
  alamat_rumah: z.string().trim().min(1, "Alamat rumah wajib diisi."),
  no_handphone: z.string().trim().min(5, "No. handphone tidak valid.").max(20),
  subjek_penerima: z.string().trim().min(1, "Subjek penerima wajib diisi.").max(80),
  nama_perusahaan: z.string().trim().min(1, "Nama perusahaan wajib diisi.").max(100),
  jenis_perusahaan: z.enum(JENIS_PERUSAHAAN_OPTIONS, {
    message:
      "Pilih jenis perusahaan yang diterima kampus (Kementerian, BUMN, Magenta, atau Perusahaan Tbk).",
  }),
  alamat_perusahaan: z.string().trim().min(1, "Alamat perusahaan wajib diisi."),
  durasi_magang: z.coerce.number().int().min(1, "Durasi magang minimal 1 bulan.").max(24),
  posisi_magang: z.string().trim().min(1, "Posisi magang wajib diisi.").max(80),
  email_mahasiswa: z.string().trim().email("Format email mahasiswa tidak valid.").max(80),
});

export const suratValidasiSchema = z.object({
  keputusan: z.enum(["disetujui", "ditolak", "perlu_perbaikan"]),
  alasan_penolakan: z.string().trim().optional(),
  nomor_surat: z
    .string()
    .trim()
    .max(100, "Nomor surat maksimal 100 karakter.")
    .optional(),
});

export const aktivitasItemSchema = z.object({
  nama_aktivitas: z.string().trim().min(1, "Nama aktivitas wajib diisi.").max(150),
  deskripsi_aktivitas: z.string().trim().min(1, "Deskripsi aktivitas wajib diisi."),
  capaian_pembelajaran: z.string().trim().min(1, "Capaian pembelajaran wajib diisi."),
  hard_skills: z.string().trim().min(1, "Hard skills wajib diisi.").max(255),
  soft_skills: z.string().trim().min(1, "Soft skills wajib diisi.").max(255),
  durasi_aktivitas: z.string().trim().max(40).optional().nullable(),
  metode_bimbingan: z.string().trim().max(60).optional().nullable(),
  metode_penilaian: z.string().trim().max(255).optional().nullable(),
});

export const konversiCreateSchema = z.object({
  nama_mahasiswa: z.string().trim().optional(),
  kelas: kelasSchema,
  nama_mitra: z.string().trim().min(1, "Nama mitra wajib diisi.").max(100),
  jenis_perusahaan: z.enum(JENIS_PERUSAHAAN_OPTIONS, {
    message:
      "Pilih jenis perusahaan yang diterima kampus (Kementerian, BUMN, Magenta, atau Perusahaan Tbk).",
  }),
  website_mitra: z.string().trim().max(150).optional().nullable(),
  kategori_sektor_bisnis: z.string().trim().min(1, "Kategori sektor bisnis wajib diisi.").max(50),
  ukuran_organisasi: z.string().trim().max(30).optional().nullable(),
  lokasi_kantor_pusat: z.string().trim().max(150).optional().nullable(),
  lokasi_pelaksanaan_magang: z.string().trim().min(1, "Lokasi pelaksanaan wajib diisi.").max(150),
  nama_pic: z.string().trim().min(1, "Nama PIC wajib diisi.").max(60),
  email_pic: z.string().trim().email("Email PIC tidak valid.").max(80),
  telepon_pic: z.string().trim().min(5, "Nomor telepon PIC tidak valid.").max(20),
  jumlah_mahasiswa_diterima: z.coerce.number().int().min(1).default(1),
  nama_mentor: z.string().trim().min(1, "Nama mentor wajib diisi.").max(60),
  jabatan_mentor: z.string().trim().min(1, "Jabatan mentor wajib diisi.").max(60),
  bidang_keahlian_mentor: z.string().trim().min(1, "Bidang keahlian mentor wajib diisi.").max(80),
  pengalaman_mentor: z.string().trim().max(40).optional().nullable(),
  durasi_program: z.string().trim().min(1, "Durasi program wajib diisi.").max(80),
  kewajiban_peserta: z.string().trim().min(1, "Kewajiban peserta wajib diisi."),
  fasilitas: z.string().trim().optional().nullable(),
  mitra_menggunakan_lms: z.boolean().optional().nullable(),
  gambaran_umum_program: z.string().trim().min(1, "Gambaran umum program wajib diisi."),
  posisi_magang: z.string().trim().min(1).max(80).optional(),
  tgl_diterima: z.string().trim().optional().nullable(),
  tgl_selesai: z.string().trim().optional().nullable(),
  aktivitas: z.array(aktivitasItemSchema).min(1, "Minimal 1 aktivitas magang wajib diisi."),
}).refine(
  (d) => !d.tgl_diterima || !d.tgl_selesai || d.tgl_selesai > d.tgl_diterima,
  {
    message: "Tanggal selesai magang harus lebih akhir dari tanggal mulai.",
    path: ["tgl_selesai"],
  }
);

export const reviewDecisionSchema = z.object({
  status: z.enum(["disetujui", "revisi"]),
  catatan: z.string().trim().optional(),
});

export const nilaiValidasiSchema = z.object({
  keputusan: z.enum(["disetujui", "revisi"]),
  catatan: z.string().trim().optional(),
  nilai_koreksi: z.coerce.number().min(0).max(100).optional().nullable(),
});

export const dosenCreateSchema = z.object({
  nama: z.string().trim().min(1, "Nama wajib diisi.").max(80),
  nip: z.string().trim().min(1, "NIP/NIDN wajib diisi.").max(30),
  email: z.string().trim().email("Format email tidak valid.").max(80),
  username: z
    .string()
    .trim()
    .min(2, "Username minimal 2 karakter.")
    .max(50)
    .regex(/^\S+$/, "Username tidak boleh mengandung spasi."),
  password: z.string().min(6, "Kata sandi minimal 6 karakter."),
  status: z.enum(["Aktif", "Nonaktif"]).default("Aktif"),
});

export const dosenUpdateSchema = z.object({
  nama: z.string().trim().min(1).max(80).optional(),
  nip: z.string().trim().min(1).max(30).optional(),
  email: z.string().trim().email().max(80).optional(),
  username: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .regex(/^\S+$/, "Username tidak boleh mengandung spasi.")
    .optional(),
  password: z.string().min(6, "Kata sandi baru minimal 6 karakter.").optional().or(z.literal("")),
  status: z.enum(["Aktif", "Nonaktif"]).optional(),
});

export const changePasswordSchema = z
  .object({
    password_lama: z.string().min(1, "Kata sandi lama wajib diisi."),
    password_baru: z.string().min(6, "Kata sandi baru minimal 6 karakter."),
    konfirmasi_password: z.string().min(1, "Konfirmasi kata sandi baru wajib diisi."),
  })
  .refine((d) => d.password_baru === d.konfirmasi_password, {
    message: "Konfirmasi kata sandi baru tidak cocok.",
    path: ["konfirmasi_password"],
  })
  .refine((d) => d.password_baru !== d.password_lama, {
    message: "Kata sandi baru tidak boleh sama dengan kata sandi lama.",
    path: ["password_baru"],
  });
