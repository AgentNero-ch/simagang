import { query } from "../db/pool";
import { fmtDateID, isKelasTingkatEligible, KELAS_ERROR_MSG } from "../config/constants";
import { AppError } from "../middleware/errors";
import { SessionUser } from "../middleware/auth";
import { suratCreateSchema, suratValidasiSchema } from "../validators/schemas";
import { generateSuratRekomendasiPdf } from "./pdf.service";
import { sendNotificationEmail, sendSuratRekomendasiEmail } from "./email.service";
import { readStoredFile } from "./storage.service";

const STATUS_LABEL: Record<string, string> = {
  menunggu: "Menunggu",
  disetujui: "Disetujui",
  ditolak: "Ditolak",
  perlu_perbaikan: "Perlu perbaikan",
};

function mapSuratRow(r: Record<string, unknown>) {
  const statusDb = String(r.status);
  const tglPengajuan = r.tgl_pengajuan as string;
  const tglDiverifikasi = r.tgl_diverifikasi as string | null;
  const tglTerbit = r.tgl_terbit as string | null;
  const tglEmail = r.tgl_email_terkirim as string | null;

  let doneSteps = 1;
  if (tglDiverifikasi) doneSteps = 2;
  if (tglTerbit) doneSteps = 3;
  if (tglEmail) doneSteps = 4;

  return {
    id: String(r.id_pengajuan_surat),
    id_pengajuan_surat: Number(r.id_pengajuan_surat),
    id_mahasiswa: Number(r.id_mahasiswa),
    nama: String(r.nama_lengkap ?? ""),
    npm: String(r.npm ?? ""),
    fakultas: String(r.fakultas),
    program_studi: String(r.program_studi),
    semester: Number(r.semester),
    tahun_akademik: String(r.tahun_akademik || r.nama_periode || "PTA 2026/2027"),
    alamat_rumah: String(r.alamat_rumah),
    no_handphone: String(r.no_handphone),
    subjek_penerima: String(r.subjek_penerima),
    perusahaan: String(r.nama_perusahaan),
    nama_perusahaan: String(r.nama_perusahaan),
    jenis_perusahaan: r.jenis_perusahaan ? String(r.jenis_perusahaan) : "",
    alamat_perusahaan: String(r.alamat_perusahaan),
    durasi_magang: Number(r.durasi_magang),
    durasi: `${r.durasi_magang} bulan`,
    posisi_magang: String(r.posisi_magang),
    email_mahasiswa: String(r.email_mahasiswa),
    detail: `${r.durasi_magang} bulan · ${r.alamat_perusahaan} · u.p. ${r.subjek_penerima}`,
    tanggal: fmtDateID(tglPengajuan, false),
    tgl_terbit_fmt: tglTerbit ? fmtDateID(tglTerbit, false) : "",
    status: STATUS_LABEL[statusDb] ?? statusDb,
    status_db: statusDb,
    alasanPenolakan: String(r.alasan_penolakan ?? ""),
    file_surat: r.file_surat ? String(r.file_surat) : null,
    nomor_surat: r.nomor_surat ? String(r.nomor_surat) : null,
    kode_barcode: r.kode_barcode ? String(r.kode_barcode) : null,
    tgl_pengajuan: tglPengajuan,
    tgl_diverifikasi: tglDiverifikasi,
    tgl_terbit: tglTerbit,
    tgl_email_terkirim: tglEmail,
    doneSteps,
  };
}

export async function listSurat(
  user: SessionUser,
  statusFilter?: string,
  jenisPerusahaanFilter?: string
) {
  const params: unknown[] = [];
  const cond: string[] = [];

  if (user.role === "mahasiswa") {
    if (!user.id_mahasiswa) return [];
    params.push(user.id_mahasiswa);
    cond.push(`ps.id_mahasiswa = $${params.length}`);
  }
  if (statusFilter && statusFilter.toLowerCase() !== "semua") {
    const normalized = statusFilter.toLowerCase().replace(/\s+/g, "_");
    params.push(normalized);
    cond.push(`ps.status = $${params.length}`);
  }
  if (jenisPerusahaanFilter && jenisPerusahaanFilter.toLowerCase() !== "semua") {
    params.push(jenisPerusahaanFilter.trim());
    cond.push(`LOWER(COALESCE(ps.jenis_perusahaan, '')) = LOWER($${params.length})`);
  }

  const where = cond.length > 0 ? `WHERE ${cond.join(" AND ")}` : "";
  const { rows } = await query(
    `SELECT ps.*, u.nama_lengkap, m.npm, pm.nama_periode
     FROM pengajuan_surat ps
     JOIN mahasiswa m ON m.id_mahasiswa = ps.id_mahasiswa
     JOIN users u ON u.id_user = m.id_user
     JOIN periode_magang pm ON pm.id_periode = ps.id_periode
     ${where}
     ORDER BY ps.tgl_pengajuan DESC, ps.id_pengajuan_surat DESC`,
    params
  );

  return rows.map((r) => mapSuratRow(r));
}

export async function getSuratById(user: SessionUser, id: number) {
  const { rows } = await query(
    `SELECT ps.*, u.nama_lengkap, m.npm, pm.nama_periode
     FROM pengajuan_surat ps
     JOIN mahasiswa m ON m.id_mahasiswa = ps.id_mahasiswa
     JOIN users u ON u.id_user = m.id_user
     JOIN periode_magang pm ON pm.id_periode = ps.id_periode
     WHERE ps.id_pengajuan_surat = $1`,
    [id]
  );
  const row = rows[0];
  if (!row) throw new AppError(404, "Pengajuan surat tidak ditemukan.");
  if (user.role === "mahasiswa" && row.id_mahasiswa !== user.id_mahasiswa) {
    throw new AppError(403, "Anda tidak berhak melihat pengajuan ini.");
  }
  return mapSuratRow(row);
}

export async function createSurat(user: SessionUser, rawInput: unknown) {
  if (!user.id_mahasiswa) {
    throw new AppError(400, "Lengkapi identitas mahasiswa terlebih dahulu.");
  }
  if (!isKelasTingkatEligible(user.kelas)) {
    throw new AppError(403, KELAS_ERROR_MSG);
  }
  const input = suratCreateSchema.parse(rawInput);

  // Cek kesempatan magang <= 2 (FR-03 / SRS wawancara)
  const akad = await query<{ jumlah_magang_terpakai: number }>(
    `SELECT jumlah_magang_terpakai FROM data_akademik WHERE id_mahasiswa = $1`,
    [user.id_mahasiswa]
  );
  if ((akad.rows[0]?.jumlah_magang_terpakai ?? 0) >= 2) {
    throw new AppError(400, "Batas maksimal 2 kesempatan magang telah tercapai.");
  }

  const per = await query<{ id_periode: number }>(
    `SELECT id_periode FROM periode_magang ORDER BY is_aktif DESC, id_periode DESC LIMIT 1`
  );
  if (!per.rows[0]) {
    throw new AppError(400, "Belum ada periode magang yang aktif.");
  }

  const { rows } = await query<{ id_pengajuan_surat: number }>(
    `INSERT INTO pengajuan_surat
     (id_mahasiswa, id_periode, fakultas, program_studi, semester, tahun_akademik, alamat_rumah, no_handphone,
      subjek_penerima, nama_perusahaan, jenis_perusahaan, alamat_perusahaan, durasi_magang, posisi_magang, email_mahasiswa, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, 'menunggu')
     RETURNING id_pengajuan_surat`,
    [
      user.id_mahasiswa,
      per.rows[0].id_periode,
      input.fakultas,
      input.program_studi,
      input.semester,
      input.tahun_akademik?.trim() || null,
      input.alamat_rumah,
      input.no_handphone,
      input.subjek_penerima,
      input.nama_perusahaan,
      input.jenis_perusahaan,
      input.alamat_perusahaan,
      input.durasi_magang,
      input.posisi_magang,
      input.email_mahasiswa,
    ]
  );

  return getSuratById(user, rows[0].id_pengajuan_surat);
}

export async function updateSuratByMahasiswa(
  user: SessionUser,
  id: number,
  rawInput: unknown
) {
  if (!isKelasTingkatEligible(user.kelas)) {
    throw new AppError(403, KELAS_ERROR_MSG);
  }
  const existing = await getSuratById(user, id);
  if (
    existing.status_db !== "perlu_perbaikan" &&
    existing.status_db !== "ditolak"
  ) {
    throw new AppError(
      400,
      "Hanya pengajuan berstatus perlu perbaikan atau ditolak yang dapat diajukan ulang."
    );
  }
  const input = suratCreateSchema.parse(rawInput);

  await query(
    `UPDATE pengajuan_surat
     SET fakultas = $1, program_studi = $2, semester = $3, tahun_akademik = $4, alamat_rumah = $5, no_handphone = $6,
         subjek_penerima = $7, nama_perusahaan = $8, jenis_perusahaan = $9, alamat_perusahaan = $10, durasi_magang = $11,
         posisi_magang = $12, email_mahasiswa = $13, status = 'menunggu', alasan_penolakan = NULL,
         tgl_pengajuan = NOW(), tgl_diverifikasi = NULL
     WHERE id_pengajuan_surat = $14`,
    [
      input.fakultas,
      input.program_studi,
      input.semester,
      input.tahun_akademik?.trim() || null,
      input.alamat_rumah,
      input.no_handphone,
      input.subjek_penerima,
      input.nama_perusahaan,
      input.jenis_perusahaan,
      input.alamat_perusahaan,
      input.durasi_magang,
      input.posisi_magang,
      input.email_mahasiswa,
      id,
    ]
  );

  return getSuratById(user, id);
}

export async function validasiSurat(
  adminUser: SessionUser,
  id: number,
  rawInput: unknown
) {
  if (!adminUser.id_admin) {
    throw new AppError(403, "Profil admin tidak ditemukan.");
  }
  const input = suratValidasiSchema.parse(rawInput);

  const { rows } = await query<{
    id_pengajuan_surat: number;
    id_user: number;
    nama_lengkap: string;
    npm: string;
    fakultas: string;
    program_studi: string;
    semester: number;
    tahun_akademik: string | null;
    nama_periode: string;
    alamat_rumah: string;
    no_handphone: string;
    subjek_penerima: string;
    nama_perusahaan: string;
    alamat_perusahaan: string;
    durasi_magang: number;
    posisi_magang: string;
    email_mahasiswa: string;
    status: string;
  }>(
    `SELECT ps.*, u.id_user, u.nama_lengkap, m.npm, pm.nama_periode
     FROM pengajuan_surat ps
     JOIN mahasiswa m ON m.id_mahasiswa = ps.id_mahasiswa
     JOIN users u ON u.id_user = m.id_user
     JOIN periode_magang pm ON pm.id_periode = ps.id_periode
     WHERE ps.id_pengajuan_surat = $1`,
    [id]
  );

  const surat = rows[0];
  if (!surat) throw new AppError(404, "Pengajuan surat tidak ditemukan.");

  if (input.keputusan === "ditolak" || input.keputusan === "perlu_perbaikan") {
    if (!input.alasan_penolakan?.trim()) {
      throw new AppError(400, "Alasan penolakan wajib diisi.");
    }
    await query(
      `UPDATE pengajuan_surat
       SET status = $1, alasan_penolakan = $2, id_admin = $3, tgl_diverifikasi = NOW()
       WHERE id_pengajuan_surat = $4`,
      [input.keputusan, input.alasan_penolakan.trim(), adminUser.id_admin, id]
    );

    const isPerbaikan = input.keputusan === "perlu_perbaikan";
    await sendNotificationEmail({
      idUser: surat.id_user,
      emailTujuan: surat.email_mahasiswa,
      namaPenerima: surat.nama_lengkap,
      subjek: isPerbaikan
        ? `Perbaikan Surat Rekomendasi - ${surat.nama_perusahaan}`
        : `Pengajuan Surat Rekomendasi Ditolak - ${surat.nama_perusahaan}`,
      badgeLabel: "SURAT REKOMENDASI",
      headline: isPerbaikan
        ? "Surat Rekomendasi Perlu Perbaikan"
        : "Pengajuan Surat Rekomendasi Ditolak",
      pesan: `Pengajuan Surat Rekomendasi Magang Anda untuk ${surat.nama_perusahaan} memerlukan tindak lanjut sesuai catatan Admin Prodi. Klik tombol di bawah untuk langsung memperbaiki dan mengajukan ulang.`,
      catatan: input.alasan_penolakan.trim(),
      catatanTone: "danger",
      ctaLabel: "Perbaiki Pengajuan Surat",
      targetPath: "/mahasiswa/surat-rekomendasi",
      idPengajuanSurat: id,
    });

    return getSuratById(adminUser, id);
  }

  const nomorSurat = input.nomor_surat?.trim();
  if (!nomorSurat) {
    throw new AppError(400, "Nomor surat wajib diisi sebelum menerbitkan surat.");
  }

  // Ambil penandatangan Kaprodi (atau fallback admin yang memproses)
  const signerRes = await query<{
    nama_lengkap: string;
    email: string;
    jabatan: string;
    nip: string | null;
    no_telepon: string | null;
    file_tanda_tangan: string | null;
  }>(
    `SELECT u.nama_lengkap, u.email, a.jabatan, a.nip, a.no_telepon, a.file_tanda_tangan
     FROM admin a
     JOIN users u ON u.id_user = a.id_user
     ORDER BY a.is_penandatangan DESC, a.id_admin ASC
     LIMIT 1`
  );
  const signer = signerRes.rows[0] ?? {
    nama_lengkap: "Dr. Lilis Kusnitawati, S.Kom., M.M.S.I.",
    email: "kaprodi.si@gunadarma.ac.id",
    jabatan: "Ketua Program Studi Sistem Informasi",
    nip: "0315077401",
    no_telepon: "(021) 78881112",
    file_tanda_tangan: "ttd/kaprodi.png",
  };

  const pdfRelPath = await generateSuratRekomendasiPdf({
    id_pengajuan_surat: id,
    nomor_surat: nomorSurat,
    nama_lengkap: surat.nama_lengkap,
    npm: surat.npm,
    fakultas: surat.fakultas,
    program_studi: surat.program_studi,
    semester: surat.semester,
    tahun_akademik: surat.tahun_akademik || surat.nama_periode || "PTA 2026/2027",
    alamat_rumah: surat.alamat_rumah,
    no_handphone: surat.no_handphone,
    subjek_penerima: surat.subjek_penerima,
    nama_perusahaan: surat.nama_perusahaan,
    alamat_perusahaan: surat.alamat_perusahaan,
    durasi_magang: surat.durasi_magang,
    posisi_magang: surat.posisi_magang,
    kaprodi_nama: signer.nama_lengkap,
    kaprodi_jabatan: signer.jabatan,
    kaprodi_nip: signer.nip || "0315077401",
    kaprodi_email: signer.email || "kaprodi.si@gunadarma.ac.id",
    kaprodi_telepon: signer.no_telepon || "(021) 78881112",
    kaprodi_ttd_path: signer.file_tanda_tangan,
  });

  await query(
    `UPDATE pengajuan_surat
     SET status = 'disetujui',
         alasan_penolakan = NULL,
         id_admin = $1,
         tgl_diverifikasi = NOW(),
         file_surat = $2,
         nomor_surat = $3,
         kode_barcode = NULL,
         tgl_terbit = NOW()
     WHERE id_pengajuan_surat = $4`,
    [adminUser.id_admin, pdfRelPath, nomorSurat, id]
  );

  // Kirim email notifikasi (kegagalan SMTP tidak membatalkan status disetujui)
  const emailResult = await sendSuratRekomendasiEmail({
    idPengajuanSurat: id,
    idUser: surat.id_user,
    emailTujuan: surat.email_mahasiswa,
    namaMahasiswa: surat.nama_lengkap,
    namaPerusahaan: surat.nama_perusahaan,
    pdfPath: pdfRelPath,
  });

  const updated = await getSuratById(adminUser, id);
  return { ...updated, emailNotification: emailResult };
}

export async function downloadSuratFile(user: SessionUser, id: number) {
  const surat = await getSuratById(user, id);
  if (surat.status_db !== "disetujui" || !surat.file_surat) {
    throw new AppError(400, "Surat rekomendasi belum diterbitkan.");
  }
  const file = readStoredFile(surat.file_surat);
  return {
    ...file,
    downloadName: `Surat_Rekomendasi_${surat.npm}_${surat.perusahaan.replace(/\s+/g, "_")}.pdf`,
  };
}
