import { query, withTransaction } from "../db/pool";
import {
  fmtDateID,
  isKelasTingkatEligible,
  KELAS_ERROR_MSG,
  MATKUL_LIST,
  MAX_FILE_BYTES_10MB,
  MAX_FILE_BYTES_5MB,
} from "../config/constants";
import { AppError } from "../middleware/errors";
import { SessionUser } from "../middleware/auth";
import { konversiCreateSchema, akademikVerifikasiSchema } from "../validators/schemas";
import { evaluateAcademicEligibility, getDataAkademik, SyaratDetail, verifyDataAkademik } from "./mahasiswa.service";
import { getActivePeriode, PeriodeInfo } from "./periode.service";
import { readStoredFile, saveUploadedFile } from "./storage.service";
import { generateFormulirKonversiPdf, generateSuratKonversiPdf } from "./pdf.service";
import {
  KrsMatkulItem,
  parseKrsPdfBuffer,
  validateKrsMatchesAcademic,
  validateKrsOwnership,
} from "./krs.service";
import { getStudentContact, sendNotificationEmail } from "./email.service";

const STATUS_LABEL: Record<string, string> = {
  diproses: "Diproses",
  dikonversi: "Dikonversi",
  ditolak: "Ditolak",
};

export type KonversiGateReason =
  | "ok"
  | "no_periode"
  | "sudah_ada_di_periode_aktif"
  | "kuota_habis"
  | "magang_sebelumnya_belum_tuntas"
  | "periode_tutup"
  | "akademik_belum_diisi"
  | "perlu_konfirmasi_akademik"
  | "akademik_tidak_memenuhi";

export type KonversiGate = {
  can_submit: boolean;
  reason_code: KonversiGateReason;
  reason_message: string | null;
  unfinished_konversi: {
    id_konversi: number;
    nama_periode: string;
    nama_mitra: string;
    posisi_magang: string;
    nilai_status: string | null;
  } | null;
};

export async function evaluateKonversiGate(idMahasiswa: number): Promise<{
  activePeriode: PeriodeInfo | null;
  syarat: SyaratDetail;
  gate: KonversiGate;
}> {
  const activePeriode = await getActivePeriode();
  const [konvRes, syarat] = await Promise.all([
    query<{
      id_konversi: number;
      id_periode: number;
      nama_periode: string;
      nama_mitra: string;
      posisi_magang: string;
      status: string;
      nilai_status: string | null;
    }>(
      `SELECT pk.id_konversi, pk.id_periode, pm.nama_periode, pk.nama_mitra,
              pk.posisi_magang, pk.status, na.status AS nilai_status
       FROM pengajuan_konversi pk
       JOIN periode_magang pm ON pm.id_periode = pk.id_periode
       LEFT JOIN nilai_akhir na ON na.id_konversi = pk.id_konversi
       WHERE pk.id_mahasiswa = $1
       ORDER BY pk.tgl_pengajuan DESC, pk.id_konversi DESC`,
      [idMahasiswa]
    ),
    getDataAkademik(idMahasiswa, activePeriode?.id_periode ?? null),
  ]);

  const rows = konvRes.rows;
  const activePeriodeOngoing = activePeriode
    ? rows.find(
        (r) =>
          Number(r.id_periode) === activePeriode.id_periode &&
          (r.status === "diproses" || r.status === "dikonversi")
      ) ?? null
    : null;

  const unfinishedRow =
    rows.find(
      (r) =>
        r.status === "dikonversi" &&
        (!r.nilai_status ||
          (r.nilai_status !== "dipublikasikan" && r.nilai_status !== "disetujui"))
    ) ?? null;

  const unfinished_konversi = unfinishedRow
    ? {
        id_konversi: Number(unfinishedRow.id_konversi),
        nama_periode: String(unfinishedRow.nama_periode),
        nama_mitra: String(unfinishedRow.nama_mitra),
        posisi_magang: String(unfinishedRow.posisi_magang),
        nilai_status: unfinishedRow.nilai_status
          ? String(unfinishedRow.nilai_status)
          : null,
      }
    : null;

  let gate: KonversiGate;

  if (!activePeriode) {
    gate = {
      can_submit: false,
      reason_code: "no_periode",
      reason_message: "Periode magang aktif belum ditetapkan oleh Admin Prodi.",
      unfinished_konversi: null,
    };
  } else if (activePeriodeOngoing) {
    gate = {
      can_submit: false,
      reason_code: "sudah_ada_di_periode_aktif",
      reason_message:
        activePeriodeOngoing.status === "dikonversi"
          ? `Pengajuan konversi Anda pada periode ${activePeriode.nama_periode} telah disetujui.`
          : `Anda sudah memiliki pengajuan konversi yang sedang diproses pada periode ${activePeriode.nama_periode}.`,
      unfinished_konversi: null,
    };
  } else if (syarat.data.jumlah_magang_terpakai >= 2) {
    gate = {
      can_submit: false,
      reason_code: "kuota_habis",
      reason_message:
        "Kuota maksimal 2 kali konversi magang telah seluruhnya digunakan.",
      unfinished_konversi: null,
    };
  } else if (unfinished_konversi) {
    gate = {
      can_submit: false,
      reason_code: "magang_sebelumnya_belum_tuntas",
      reason_message: `Magang periode ${unfinished_konversi.nama_periode} (${unfinished_konversi.nama_mitra}) belum menyelesaikan tahap publikasi Nilai Akhir. Selesaikan pengumpulan Nilai Akhir terlebih dahulu sebelum mengajukan konversi periode baru.`,
      unfinished_konversi,
    };
  } else if (!activePeriode.konversi_terbuka) {
    gate = {
      can_submit: false,
      reason_code: "periode_tutup",
      reason_message:
        activePeriode.alasan_konversi_tutup ??
        `Pengajuan konversi periode ${activePeriode.nama_periode} sedang ditutup.`,
      unfinished_konversi: null,
    };
  } else if (!syarat.is_filled) {
    gate = {
      can_submit: false,
      reason_code: "akademik_belum_diisi",
      reason_message:
        "Silakan isi data kelayakan akademik terlebih dahulu sebelum mengajukan konversi.",
      unfinished_konversi: null,
    };
  } else if (syarat.perlu_konfirmasi_periode) {
    gate = {
      can_submit: false,
      reason_code: "perlu_konfirmasi_akademik",
      reason_message: `Periode baru ${activePeriode.nama_periode} telah dibuka. Konfirmasi atau perbarui data kelayakan akademik (IPK, semester, cuti, nilai E) Anda untuk periode ini terlebih dahulu.`,
      unfinished_konversi: null,
    };
  } else if (!syarat.memenuhi) {
    gate = {
      can_submit: false,
      reason_code: "akademik_tidak_memenuhi",
      reason_message:
        "Persyaratan akademik konversi magang belum terpenuhi.",
      unfinished_konversi: null,
    };
  } else {
    gate = {
      can_submit: true,
      reason_code: "ok",
      reason_message: null,
      unfinished_konversi: null,
    };
  }

  return { activePeriode, syarat, gate };
}

function buildKonversiAkademik(r: Record<string, unknown>) {
  const syarat = evaluateAcademicEligibility({
    ipk: (r.ak_ipk as string | number | null) ?? 3.5,
    semester: Number((r.ak_semester as number | null) ?? 5),
    sedang_cuti: Boolean(r.ak_sedang_cuti),
    memiliki_nilai_e: Boolean(r.ak_memiliki_nilai_e),
    jumlah_magang_terpakai: Number((r.ak_jumlah_magang_terpakai as number | null) ?? 0),
    is_filled: Boolean(r.ak_is_filled),
    status_verifikasi: (r.ak_status_verifikasi as string | null) ?? "belum_diisi",
    catatan_admin: (r.ak_catatan_admin as string | null) ?? null,
    tgl_verifikasi: r.ak_tgl_verifikasi ? String(r.ak_tgl_verifikasi) : null,
    id_periode_akademik:
      r.ak_id_periode_akademik != null ? Number(r.ak_id_periode_akademik) : null,
    activePeriodeId: r.id_periode != null ? Number(r.id_periode) : null,
  });
  return {
    ...syarat.data,
    is_filled: syarat.is_filled,
    status_verifikasi: syarat.status_verifikasi,
    catatan_admin: syarat.catatan_admin,
    tgl_verifikasi: syarat.tgl_verifikasi,
    id_periode_akademik: syarat.id_periode_akademik,
    perlu_konfirmasi_periode: syarat.perlu_konfirmasi_periode,
    memenuhi: syarat.memenuhi,
    items: syarat.items,
  };
}

export async function listKonversi(
  user: SessionUser,
  statusFilter?: string,
  jenisPerusahaanFilter?: string
) {
  const params: unknown[] = [];
  const cond: string[] = [];

  if (user.role === "mahasiswa") {
    if (!user.id_mahasiswa) {
      const activePeriode = await getActivePeriode();
      return { items: [], syarat: null, periode: activePeriode, gate: null, approvedSurat: [] };
    }
    params.push(user.id_mahasiswa);
    cond.push(`pk.id_mahasiswa = $${params.length}`);
  }
  if (statusFilter && statusFilter.toLowerCase() !== "semua") {
    params.push(statusFilter.toLowerCase());
    cond.push(`pk.status = $${params.length}`);
  }
  if (jenisPerusahaanFilter && jenisPerusahaanFilter.toLowerCase() !== "semua") {
    params.push(jenisPerusahaanFilter.trim());
    cond.push(`LOWER(COALESCE(pk.jenis_perusahaan, '')) = LOWER($${params.length})`);
  }

  const where = cond.length > 0 ? `WHERE ${cond.join(" AND ")}` : "";

  const { rows } = await query(
    `SELECT pk.*,
            u.nama_lengkap, m.npm, m.kelas,
            pm.nama_periode,
            du.nama_lengkap AS dosen_nama,
            pd.id_dosen AS assigned_id_dosen,
            na.status AS nilai_status,
            da.ipk AS ak_ipk, da.semester AS ak_semester, da.sedang_cuti AS ak_sedang_cuti,
            da.memiliki_nilai_e AS ak_memiliki_nilai_e, da.jumlah_magang_terpakai AS ak_jumlah_magang_terpakai,
            da.is_filled AS ak_is_filled, da.status_verifikasi AS ak_status_verifikasi,
            da.catatan_admin AS ak_catatan_admin, da.tgl_verifikasi AS ak_tgl_verifikasi,
            da.id_periode_akademik AS ak_id_periode_akademik,
            (SELECT l.nama_file FROM lampiran_konversi l WHERE l.id_konversi = pk.id_konversi ORDER BY l.id_lampiran ASC LIMIT 1) AS first_berkas,
            (SELECT a.nama_aktivitas FROM aktivitas_magang a WHERE a.id_konversi = pk.id_konversi ORDER BY a.urutan ASC LIMIT 1) AS first_aktivitas,
            COALESCE(
              (SELECT json_agg(json_build_object('nama_aktivitas', a.nama_aktivitas, 'durasi_aktivitas', a.durasi_aktivitas) ORDER BY a.urutan ASC)
               FROM aktivitas_magang a WHERE a.id_konversi = pk.id_konversi),
              '[]'::json
            ) AS aktivitas_list,
            COALESCE(
              (SELECT json_agg(json_build_object('kode_mk', dk.kode_mk, 'nama_mk', dk.nama_mk, 'sks', dk.sks) ORDER BY dk.id_detail)
               FROM detail_konversi dk WHERE dk.id_konversi = pk.id_konversi),
              '[]'::json
            ) AS detail_matkul
     FROM pengajuan_konversi pk
     JOIN mahasiswa m ON m.id_mahasiswa = pk.id_mahasiswa
     JOIN users u ON u.id_user = m.id_user
     LEFT JOIN data_akademik da ON da.id_mahasiswa = m.id_mahasiswa
     JOIN periode_magang pm ON pm.id_periode = pk.id_periode
     LEFT JOIN penugasan_dosen pd ON pd.id_konversi = pk.id_konversi
     LEFT JOIN dosen_pendamping dp ON dp.id_dosen = pd.id_dosen
     LEFT JOIN users du ON du.id_user = dp.id_user
     LEFT JOIN nilai_akhir na ON na.id_konversi = pk.id_konversi
     ${where}
     ORDER BY pk.tgl_pengajuan DESC, pk.id_konversi DESC`,
    params
  );

  const items = rows.map((r) => {
    const detailMatkul = (r.detail_matkul as Array<{ kode_mk: string | null; nama_mk: string; sks: number }>) ?? [];
    const matkulKonversi = detailMatkul
      .map((m) => m.kode_mk)
      .filter((x): x is string => Boolean(x));
    const nilaiStatus = r.nilai_status ? String(r.nilai_status) : null;

    return {
      id: String(r.id_konversi),
      id_konversi: Number(r.id_konversi),
      id_periode: Number(r.id_periode),
      nama_periode: String(r.nama_periode),
      nama: String(r.nama_lengkap),
      npm: String(r.npm),
      kelas: String(r.kelas ?? "-"),
      nama_mitra: String(r.nama_mitra),
      jenis_perusahaan: r.jenis_perusahaan ? String(r.jenis_perusahaan) : "",
      posisi: String(r.posisi_magang),
      posisi_magang: String(r.posisi_magang),
      durasi_program: String(r.durasi_program ?? ""),
      tgl_diterima: r.tgl_diterima ? String(r.tgl_diterima) : null,
      tgl_selesai: r.tgl_selesai ? String(r.tgl_selesai) : null,
      deskripsi: String(r.gambaran_umum_program),
      aktivitas_utama: String(r.first_aktivitas ?? r.posisi_magang),
      aktivitas: Array.isArray(r.aktivitas_list) ? r.aktivitas_list : [],
      berkas: String(r.first_berkas ?? "dokumen_konversi.pdf"),
      status: STATUS_LABEL[String(r.status)] ?? String(r.status),
      status_db: String(r.status),
      nilai_status: nilaiStatus,
      nilai_tuntas: nilaiStatus === "dipublikasikan" || nilaiStatus === "disetujui",
      dosen: String(r.dosen_nama ?? ""),
      id_dosen: r.assigned_id_dosen ? Number(r.assigned_id_dosen) : null,
      alasanPenolakan: String(r.alasan_penolakan ?? ""),
      matkulKonversi,
      detailMatkul,
      krsMatkul: Array.isArray(r.krs_matkul) ? (r.krs_matkul as KrsMatkulItem[]) : [],
      semesterKrs: r.semester_krs ? Number(r.semester_krs) : null,
      totalSks: detailMatkul.reduce((s, m) => s + Number(m.sks), 0),
      file_surat_konversi: r.file_surat_konversi ? String(r.file_surat_konversi) : null,
      file_surat_konversi_ttd: r.file_surat_konversi_ttd ? String(r.file_surat_konversi_ttd) : null,
      nomor_surat: r.nomor_surat ? String(r.nomor_surat) : null,
      akademik: buildKonversiAkademik(r as Record<string, unknown>),
      tgl_pengajuan: r.tgl_pengajuan,
      tgl_pengajuan_fmt: fmtDateID(r.tgl_pengajuan, true),
    };
  });

  if (user.role === "mahasiswa" && user.id_mahasiswa) {
    const [{ activePeriode, syarat, gate }, suratRes] = await Promise.all([
      evaluateKonversiGate(user.id_mahasiswa),
      query<{
        id_pengajuan_surat: number;
        nama_perusahaan: string;
        jenis_perusahaan: string | null;
        alamat_perusahaan: string;
        posisi_magang: string;
        durasi_magang: number;
      }>(
        `SELECT id_pengajuan_surat, nama_perusahaan, jenis_perusahaan, alamat_perusahaan, posisi_magang, durasi_magang
         FROM pengajuan_surat
         WHERE id_mahasiswa = $1 AND status = 'disetujui'
         ORDER BY tgl_terbit DESC NULLS LAST, id_pengajuan_surat DESC`,
        [user.id_mahasiswa]
      ),
    ]);
    return {
      items,
      syarat,
      periode: activePeriode,
      gate,
      approvedSurat: suratRes.rows.map((s) => ({
        id_pengajuan_surat: Number(s.id_pengajuan_surat),
        nama_perusahaan: String(s.nama_perusahaan),
        jenis_perusahaan: s.jenis_perusahaan ? String(s.jenis_perusahaan) : "",
        alamat_perusahaan: String(s.alamat_perusahaan),
        posisi_magang: String(s.posisi_magang),
        durasi_magang: Number(s.durasi_magang),
      })),
    };
  }
  return { items, syarat: null, periode: null, gate: null, approvedSurat: [] };
}

export type KonversiRow = {
  id_konversi: number;
  id_mahasiswa: number;
  id_periode: number;
  nama_mitra: string;
  jenis_perusahaan: string | null;
  website_mitra: string | null;
  kategori_sektor_bisnis: string;
  ukuran_organisasi: string | null;
  lokasi_kantor_pusat: string | null;
  lokasi_pelaksanaan_magang: string;
  nama_pic: string;
  email_pic: string;
  telepon_pic: string;
  jumlah_mahasiswa_diterima: number;
  nama_mentor: string;
  jabatan_mentor: string;
  bidang_keahlian_mentor: string;
  pengalaman_mentor: string | null;
  durasi_program: string;
  kewajiban_peserta: string;
  fasilitas: string | null;
  mitra_menggunakan_lms: boolean | null;
  gambaran_umum_program: string;
  posisi_magang: string;
  status: string;
  alasan_penolakan: string | null;
  tgl_pengajuan: string;
  file_surat_konversi: string | null;
  file_surat_konversi_ttd: string | null;
  krs_matkul: KrsMatkulItem[] | null;
  semester_krs: number | null;
  nomor_surat: string | null;
  nama_lengkap: string;
  npm: string;
  kelas: string | null;
  mhs_semester: number | null;
  nama_periode: string;
  dosen_nama: string | null;
  assigned_id_dosen: number | null;
};

export type AktivitasRow = {
  id_aktivitas: number;
  id_konversi: number;
  urutan: number;
  nama_aktivitas: string;
  deskripsi_aktivitas: string;
  capaian_pembelajaran: string;
  hard_skills: string;
  soft_skills: string;
  durasi_aktivitas: string | null;
  metode_bimbingan: string | null;
  metode_penilaian: string | null;
};

export type LampiranRow = {
  id_lampiran: number;
  id_konversi: number;
  nama_file: string;
  path_file: string;
  tipe_file: string;
  ukuran_kb: number;
  tgl_unggah: string;
};

export type DetailMkRow = {
  id_detail: number;
  id_konversi: number;
  kode_mk: string | null;
  nama_mk: string;
  sks: number;
};

export async function getKonversiDetail(user: SessionUser, id: number) {
  const { rows } = await query<KonversiRow>(
    `SELECT pk.*, u.nama_lengkap, m.npm, m.kelas, da.semester AS mhs_semester, pm.nama_periode,
            du.nama_lengkap AS dosen_nama, pd.id_dosen AS assigned_id_dosen,
            da.ipk AS ak_ipk, da.semester AS ak_semester, da.sedang_cuti AS ak_sedang_cuti,
            da.memiliki_nilai_e AS ak_memiliki_nilai_e, da.jumlah_magang_terpakai AS ak_jumlah_magang_terpakai,
            da.is_filled AS ak_is_filled, da.status_verifikasi AS ak_status_verifikasi,
            da.catatan_admin AS ak_catatan_admin, da.tgl_verifikasi AS ak_tgl_verifikasi,
            da.id_periode_akademik AS ak_id_periode_akademik
     FROM pengajuan_konversi pk
     JOIN mahasiswa m ON m.id_mahasiswa = pk.id_mahasiswa
     JOIN users u ON u.id_user = m.id_user
     LEFT JOIN data_akademik da ON da.id_mahasiswa = m.id_mahasiswa
     JOIN periode_magang pm ON pm.id_periode = pk.id_periode
     LEFT JOIN penugasan_dosen pd ON pd.id_konversi = pk.id_konversi
     LEFT JOIN dosen_pendamping dp ON dp.id_dosen = pd.id_dosen
     LEFT JOIN users du ON du.id_user = dp.id_user
     WHERE pk.id_konversi = $1`,
    [id]
  );
  const k = rows[0];
  if (!k) throw new AppError(404, "Pengajuan konversi tidak ditemukan.");
  if (user.role === "mahasiswa" && k.id_mahasiswa !== user.id_mahasiswa) {
    throw new AppError(403, "Anda tidak berhak melihat pengajuan ini.");
  }

  const [aktivitasRes, lampiranRes, detailRes] = await Promise.all([
    query<AktivitasRow>(`SELECT * FROM aktivitas_magang WHERE id_konversi = $1 ORDER BY urutan ASC`, [id]),
    query<LampiranRow>(`SELECT * FROM lampiran_konversi WHERE id_konversi = $1 ORDER BY id_lampiran ASC`, [id]),
    query<DetailMkRow>(`SELECT * FROM detail_konversi WHERE id_konversi = $1 ORDER BY id_detail ASC`, [id]),
  ]);

  const detailMatkul = detailRes.rows;
  return {
    ...k,
    id: String(k.id_konversi),
    nama: String(k.nama_lengkap),
    status: STATUS_LABEL[String(k.status)] ?? String(k.status),
    status_db: String(k.status),
    dosen: String(k.dosen_nama ?? ""),
    id_dosen: k.assigned_id_dosen ? Number(k.assigned_id_dosen) : null,
    alasanPenolakan: String(k.alasan_penolakan ?? ""),
    matkulKonversi: detailMatkul.map((d) => d.kode_mk).filter((x): x is string => Boolean(x)),
    detailMatkul,
    krsMatkul: Array.isArray(k.krs_matkul) ? k.krs_matkul : [],
    semesterKrs: k.semester_krs ? Number(k.semester_krs) : null,
    nomor_surat: k.nomor_surat ? String(k.nomor_surat) : null,
    akademik: buildKonversiAkademik(k as unknown as Record<string, unknown>),
    totalSks: detailMatkul.reduce((s, m) => s + Number(m.sks), 0),
    aktivitas: aktivitasRes.rows,
    lampiran: lampiranRes.rows,
    tgl_pengajuan_fmt: fmtDateID(k.tgl_pengajuan, true),
  };
}

export async function createKonversi(
  user: SessionUser,
  payloadJson: unknown,
  files: File[] = [],
  krsFile?: File | null
) {
  if (!user.id_mahasiswa) {
    throw new AppError(400, "Lengkapi identitas mahasiswa terlebih dahulu.");
  }
  if (!isKelasTingkatEligible(user.kelas)) {
    throw new AppError(403, KELAS_ERROR_MSG);
  }

  const { activePeriode, syarat, gate } = await evaluateKonversiGate(user.id_mahasiswa);
  if (!gate.can_submit || !activePeriode) {
    throw new AppError(
      400,
      gate.reason_message || "Pengajuan konversi tidak dapat dilakukan saat ini."
    );
  }

  if (!krsFile || krsFile.size === 0) {
    throw new AppError(400, "File PDF KRS semester berjalan wajib diunggah.");
  }
  if (!krsFile.name.toLowerCase().endsWith(".pdf")) {
    throw new AppError(400, "File KRS harus berformat PDF.");
  }
  if (krsFile.size > MAX_FILE_BYTES_5MB) {
    throw new AppError(400, "Ukuran file KRS maksimal 5 MB.");
  }

  const input = konversiCreateSchema.parse(payloadJson);

  const krsBuffer = Buffer.from(await krsFile.arrayBuffer());
  const parsedKrs = parseKrsPdfBuffer(krsBuffer);
  validateKrsOwnership(parsedKrs, user.npm);
  validateKrsMatchesAcademic(parsedKrs, {
    kelas: input.kelas,
    semester: syarat.data.semester,
  });

  const savedKrs = await saveUploadedFile(
    krsFile,
    `lampiran/${user.id_mahasiswa}`,
    ["pdf"],
    MAX_FILE_BYTES_5MB
  );

  const savedFiles: Array<{
    namaFile: string;
    pathFile: string;
    tipeFile: string;
    ukuranKb: number;
  }> = [savedKrs];
  for (const file of files) {
    const saved = await saveUploadedFile(
      file,
      `lampiran/${user.id_mahasiswa}`,
      ["pdf", "doc", "docx", "jpg", "png"],
      MAX_FILE_BYTES_5MB
    );
    savedFiles.push(saved);
  }

  const idKonversi = await withTransaction(async (client) => {
    await client.query(`UPDATE mahasiswa SET kelas = $1 WHERE id_mahasiswa = $2`, [
      input.kelas,
      user.id_mahasiswa,
    ]);

    const posisiMagang =
      input.posisi_magang?.trim() || input.aktivitas[0].nama_aktivitas;

    const ins = await client.query<{ id_konversi: number }>(
      `INSERT INTO pengajuan_konversi
       (id_mahasiswa, id_periode, nama_mitra, jenis_perusahaan, website_mitra, kategori_sektor_bisnis, ukuran_organisasi,
        lokasi_kantor_pusat, lokasi_pelaksanaan_magang, nama_pic, email_pic, telepon_pic, jumlah_mahasiswa_diterima,
        nama_mentor, jabatan_mentor, bidang_keahlian_mentor, pengalaman_mentor, durasi_program, kewajiban_peserta,
        fasilitas, mitra_menggunakan_lms, gambaran_umum_program, posisi_magang, tgl_diterima, tgl_selesai,
        krs_matkul, semester_krs, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,'diproses')
       RETURNING id_konversi`,
      [
        user.id_mahasiswa,
        activePeriode.id_periode,
        input.nama_mitra,
        input.jenis_perusahaan,
        input.website_mitra || null,
        input.kategori_sektor_bisnis,
        input.ukuran_organisasi || null,
        input.lokasi_kantor_pusat || null,
        input.lokasi_pelaksanaan_magang,
        input.nama_pic,
        input.email_pic,
        input.telepon_pic,
        input.jumlah_mahasiswa_diterima,
        input.nama_mentor,
        input.jabatan_mentor,
        input.bidang_keahlian_mentor,
        input.pengalaman_mentor || null,
        input.durasi_program,
        input.kewajiban_peserta,
        input.fasilitas || null,
        input.mitra_menggunakan_lms ?? null,
        input.gambaran_umum_program,
        posisiMagang,
        input.tgl_diterima || null,
        input.tgl_selesai || null,
        JSON.stringify(parsedKrs.matkul),
        parsedKrs.semester,
      ]
    );
    const idK = ins.rows[0].id_konversi;

    for (let i = 0; i < input.aktivitas.length; i++) {
      const a = input.aktivitas[i];
      await client.query(
        `INSERT INTO aktivitas_magang
         (id_konversi, urutan, nama_aktivitas, deskripsi_aktivitas, capaian_pembelajaran,
          hard_skills, soft_skills, durasi_aktivitas, metode_bimbingan, metode_penilaian)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [
          idK,
          i + 1,
          a.nama_aktivitas,
          a.deskripsi_aktivitas,
          a.capaian_pembelajaran,
          a.hard_skills,
          a.soft_skills,
          a.durasi_aktivitas || null,
          a.metode_bimbingan || null,
          a.metode_penilaian || null,
        ]
      );
    }

    for (const f of savedFiles) {
      await client.query(
        `INSERT INTO lampiran_konversi (id_konversi, nama_file, path_file, tipe_file, ukuran_kb)
         VALUES ($1, $2, $3, $4, $5)`,
        [idK, f.namaFile, f.pathFile, f.tipeFile, f.ukuranKb]
      );
    }

    return idK;
  });

  return getKonversiDetail(user, idKonversi);
}

export async function verifikasiAkademikKonversi(
  adminUser: SessionUser,
  idKonversi: number,
  rawInput: unknown
) {
  if (!adminUser.id_admin) {
    throw new AppError(403, "Profil admin tidak ditemukan.");
  }
  const detail = await getKonversiDetail(adminUser, idKonversi);
  const parsed = akademikVerifikasiSchema.parse(rawInput);

  const syarat = await verifyDataAkademik(
    adminUser,
    detail.id_mahasiswa,
    parsed,
    detail.id_periode
  );

  if (parsed.keputusan === "ditolak" && detail.status_db === "diproses") {
    const alasan =
      parsed.catatan_admin?.trim() ||
      "Data kelayakan akademik tidak sesuai dengan catatan resmi kampus.";
    await query(
      `UPDATE pengajuan_konversi
       SET status = 'ditolak', alasan_penolakan = $1, id_admin = $2, tgl_keputusan = NOW()
       WHERE id_konversi = $3`,
      [alasan, adminUser.id_admin, idKonversi]
    );
  }

  if (parsed.keputusan === "revisi" || parsed.keputusan === "ditolak") {
    const contact = await getStudentContact(detail.id_mahasiswa);
    if (contact) {
      const isRevisi = parsed.keputusan === "revisi";
      await sendNotificationEmail({
        idUser: contact.id_user,
        emailTujuan: contact.email,
        namaPenerima: contact.nama_lengkap,
        subjek: isRevisi
          ? "Revisi Data Kelayakan Akademik Konversi"
          : "Verifikasi Kelayakan Akademik Ditolak",
        badgeLabel: "KELAYAKAN AKADEMIK",
        headline: isRevisi
          ? "Data Kelayakan Akademik Perlu Revisi"
          : "Data Kelayakan Akademik Tidak Memenuhi / Ditolak",
        pesan: isRevisi
          ? "Admin Prodi meminta Anda memperbarui data kelayakan akademik agar pengajuan konversi dapat diproses."
          : `Verifikasi kelayakan akademik untuk pengajuan konversi ${detail.nama_mitra} ditolak oleh Admin Prodi.`,
        catatan:
          parsed.catatan_admin?.trim() ||
          "Silakan periksa kembali data akademik Anda pada portal SiMagang.",
        catatanTone: "danger",
        ctaLabel: "Buka Halaman Konversi",
        targetPath: "/mahasiswa/konversi",
      });
    }
  }

  const item = await getKonversiDetail(adminUser, idKonversi);
  return { syarat, item };
}

export async function tinjauKonversi(
  adminUser: SessionUser,
  id: number,
  params: {
    keputusan: "dikonversi" | "ditolak";
    alasan_penolakan?: string;
    id_dosen?: number;
    matkulCodes?: string[];
    fileSurat?: File | null;
    nomor_surat?: string;
  }
) {
  if (!adminUser.id_admin) {
    throw new AppError(403, "Profil admin tidak ditemukan.");
  }
  const detail = await getKonversiDetail(adminUser, id);

  if (params.keputusan === "ditolak") {
    if (!params.alasan_penolakan?.trim()) {
      throw new AppError(400, "Alasan penolakan wajib diisi.");
    }
    await query(
      `UPDATE pengajuan_konversi
       SET status = 'ditolak', alasan_penolakan = $1, id_admin = $2, tgl_keputusan = NOW()
       WHERE id_konversi = $3`,
      [params.alasan_penolakan.trim(), adminUser.id_admin, id]
    );
    const contact = await getStudentContact(detail.id_mahasiswa);
    if (contact) {
      await sendNotificationEmail({
        idUser: contact.id_user,
        emailTujuan: contact.email,
        namaPenerima: contact.nama_lengkap,
        subjek: `Pengajuan Konversi SKS Ditolak - ${detail.nama_mitra}`,
        badgeLabel: "KONVERSI SKS",
        headline: "Pengajuan Konversi SKS Memerlukan Perbaikan / Ditolak",
        pesan: `Pengajuan konversi magang Anda di ${detail.nama_mitra} belum dapat disetujui oleh Admin Prodi. Klik tombol di bawah untuk melihat catatan lengkap dan mengajukan ulang.`,
        catatan: params.alasan_penolakan.trim(),
        catatanTone: "danger",
        ctaLabel: "Lihat Detail & Ajukan Ulang",
        targetPath: "/mahasiswa/konversi",
      });
    }
    return getKonversiDetail(adminUser, id);
  }

  const syarat = await getDataAkademik(detail.id_mahasiswa, detail.id_periode);
  if (syarat.status_verifikasi !== "terverifikasi") {
    throw new AppError(
      400,
      "Konfirmasi verifikasi kelayakan akademik oleh Admin wajib dilakukan terlebih dahulu sebelum menyetujui konversi."
    );
  }
  if (!syarat.memenuhi) {
    throw new AppError(400, "Data akademik mahasiswa tidak memenuhi syarat konversi SKS.");
  }

  if (!params.id_dosen) {
    throw new AppError(400, "Pilih dosen pendamping terlebih dahulu.");
  }
  const codes = params.matkulCodes ?? [];
  if (codes.length === 0) {
    throw new AppError(400, "Pilih minimal 1 mata kuliah konversi.");
  }
  const nomorSurat = params.nomor_surat?.trim();
  if (!nomorSurat) {
    throw new AppError(400, "Nomor surat wajib diisi sebelum menerbitkan surat konversi.");
  }

  const dosenRes = await query<{ id_dosen: number; nama_lengkap: string }>(
    `SELECT d.id_dosen, u.nama_lengkap
     FROM dosen_pendamping d JOIN users u ON u.id_user = d.id_user
     WHERE d.id_dosen = $1 AND u.is_aktif = TRUE`,
    [params.id_dosen]
  );
  if (!dosenRes.rows[0]) {
    throw new AppError(400, "Dosen pendamping tidak ditemukan atau nonaktif.");
  }
  const dosenNama = dosenRes.rows[0].nama_lengkap;

  const poolMk =
    Array.isArray(detail.krs_matkul) && detail.krs_matkul.length > 0
      ? detail.krs_matkul
      : [...MATKUL_LIST];
  const selectedMk = poolMk.filter((m) => codes.includes(m.kode));
  if (selectedMk.length === 0) {
    throw new AppError(400, "Kode mata kuliah tidak valid.");
  }

  let fileSuratPath: string;
  if (params.fileSurat && params.fileSurat.size > 0) {
    const saved = await saveUploadedFile(
      params.fileSurat,
      `konversi/${id}`,
      ["pdf"],
      MAX_FILE_BYTES_10MB
    );
    fileSuratPath = saved.pathFile;
  } else {
    const signerRes = await query<{
      nama_lengkap: string;
      jabatan: string;
      file_tanda_tangan: string | null;
    }>(
      `SELECT u.nama_lengkap, a.jabatan, a.file_tanda_tangan
       FROM admin a JOIN users u ON u.id_user = a.id_user
       ORDER BY a.is_penandatangan DESC, a.id_admin ASC LIMIT 1`
    );
    const signer = signerRes.rows[0] ?? {
      nama_lengkap: "Dr. Lilis Kusnitawati, S.Kom., M.M.S.I.",
      jabatan: "Ketua Program Studi Sistem Informasi",
      file_tanda_tangan: "ttd/kaprodi.png",
    };
    fileSuratPath = await generateSuratKonversiPdf({
      id_konversi: id,
      nomor_surat: nomorSurat,
      nama_lengkap: detail.nama_lengkap,
      npm: detail.npm,
      kelas: detail.kelas,
      semester: detail.semester_krs ?? detail.mhs_semester ?? 7,
      nama_periode: detail.nama_periode,
      nama_mitra: detail.nama_mitra,
      posisi_magang: detail.posisi_magang,
      durasi_program: detail.durasi_program,
      dosen_nama: dosenNama,
      matkul: selectedMk.map((m) => ({ kode_mk: m.kode, nama_mk: m.nama, sks: m.sks })),
      kaprodi_nama: signer.nama_lengkap,
      kaprodi_jabatan: signer.jabatan,
      kaprodi_ttd_path: signer.file_tanda_tangan,
    });
  }

  await withTransaction(async (client) => {
    const wasConverted = detail.status_db === "dikonversi";

    await client.query(
      `UPDATE pengajuan_konversi
       SET status = 'dikonversi',
           alasan_penolakan = NULL,
           id_admin = $1,
           tgl_keputusan = NOW(),
           file_surat_konversi = $2,
           nomor_surat = $3,
           tgl_terbit_surat = NOW()
       WHERE id_konversi = $4`,
      [adminUser.id_admin, fileSuratPath, nomorSurat, id]
    );

    await client.query(`DELETE FROM detail_konversi WHERE id_konversi = $1`, [id]);
    for (const mk of selectedMk) {
      await client.query(
        `INSERT INTO detail_konversi (id_konversi, kode_mk, nama_mk, sks) VALUES ($1, $2, $3, $4)`,
        [id, mk.kode, mk.nama, mk.sks]
      );
    }

    await client.query(
      `INSERT INTO penugasan_dosen (id_konversi, id_dosen, id_admin, tgl_penetapan)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (id_konversi) DO UPDATE
       SET id_dosen = EXCLUDED.id_dosen, id_admin = EXCLUDED.id_admin, tgl_penetapan = NOW()`,
      [id, params.id_dosen, adminUser.id_admin]
    );

    if (!wasConverted) {
      await client.query(
        `UPDATE data_akademik
         SET jumlah_magang_terpakai = jumlah_magang_terpakai + 1, updated_at = NOW()
         WHERE id_mahasiswa = $1`,
        [detail.id_mahasiswa]
      );
    }
  });

  const contact = await getStudentContact(detail.id_mahasiswa);
  if (contact) {
    await sendNotificationEmail({
      idUser: contact.id_user,
      emailTujuan: contact.email,
      namaPenerima: contact.nama_lengkap,
      subjek: `Konversi SKS Disetujui - ${detail.nama_mitra}`,
      badgeLabel: "KONVERSI SKS",
      headline: "Pengajuan Konversi SKS Anda Disetujui",
      pesan: `Pengajuan konversi magang Anda pada ${detail.nama_mitra} (${detail.posisi_magang}) telah disetujui dengan Nomor Surat ${nomorSurat} dan dosen pendamping ${dosenNama}. Klik tombol di bawah untuk langsung melihat dan mencetak Surat Hasil Konversi.`,
      catatanTone: "success",
      ctaLabel: "Buka Surat Konversi",
      targetPath: "/mahasiswa/konversi",
    });
  }

  return getKonversiDetail(adminUser, id);
}

export async function uploadSuratKonversiTtd(
  user: SessionUser,
  id: number,
  file: File
) {
  const detail = await getKonversiDetail(user, id);
  if (detail.status_db !== "dikonversi") {
    throw new AppError(400, "Konversi belum disetujui.");
  }
  const saved = await saveUploadedFile(
    file,
    `konversi/${id}`,
    ["pdf"],
    MAX_FILE_BYTES_5MB
  );
  await query(
    `UPDATE pengajuan_konversi SET file_surat_konversi_ttd = $1 WHERE id_konversi = $2`,
    [saved.pathFile, id]
  );
  return getKonversiDetail(user, id);
}

export async function downloadKonversiFile(
  user: SessionUser,
  id: number,
  type: "surat" | "formulir" | "lampiran" | "surat-ttd"
) {
  const detail = await getKonversiDetail(user, id);

  if (type === "formulir") {
    const buffer = await generateFormulirKonversiPdf({
      id_konversi: id,
      nama_lengkap: detail.nama_lengkap,
      npm: detail.npm,
      kelas: detail.kelas,
      nama_mitra: detail.nama_mitra,
      website_mitra: detail.website_mitra,
      kategori_sektor_bisnis: detail.kategori_sektor_bisnis,
      ukuran_organisasi: detail.ukuran_organisasi,
      lokasi_kantor_pusat: detail.lokasi_kantor_pusat,
      lokasi_pelaksanaan_magang: detail.lokasi_pelaksanaan_magang,
      nama_pic: detail.nama_pic,
      email_pic: detail.email_pic,
      telepon_pic: detail.telepon_pic,
      jumlah_mahasiswa_diterima: detail.jumlah_mahasiswa_diterima,
      nama_mentor: detail.nama_mentor,
      jabatan_mentor: detail.jabatan_mentor,
      bidang_keahlian_mentor: detail.bidang_keahlian_mentor,
      pengalaman_mentor: detail.pengalaman_mentor,
      durasi_program: detail.durasi_program,
      kewajiban_peserta: detail.kewajiban_peserta,
      fasilitas: detail.fasilitas,
      mitra_menggunakan_lms: detail.mitra_menggunakan_lms,
      gambaran_umum_program: detail.gambaran_umum_program,
      posisi_magang: detail.posisi_magang,
      aktivitas: detail.aktivitas,
      lampiran: detail.lampiran,
    });
    return {
      buffer,
      contentType: "application/pdf",
      downloadName: `Formulir_Konversi_${detail.npm}.pdf`,
    };
  }

  if (type === "lampiran") {
    const first = detail.lampiran?.[0];
    if (!first) throw new AppError(404, "Lampiran tidak ditemukan.");
    const f = readStoredFile(first.path_file);
    return { ...f, downloadName: first.nama_file };
  }

  if (type === "surat-ttd") {
    if (!detail.file_surat_konversi_ttd) {
      throw new AppError(404, "Surat konversi bertanda tangan belum diunggah.");
    }
    const f = readStoredFile(detail.file_surat_konversi_ttd);
    return { ...f, downloadName: `Surat_Konversi_TTD_${detail.npm}.pdf` };
  }

  if (!detail.file_surat_konversi) {
    throw new AppError(400, "Surat hasil konversi belum diterbitkan.");
  }
  const f = readStoredFile(detail.file_surat_konversi);
  return { ...f, downloadName: `${detail.nama_lengkap}.pdf` };
}
