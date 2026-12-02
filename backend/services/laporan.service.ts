import { query } from "../db/pool";
import { fmtDateID, fmtSizeKb, MAX_FILE_BYTES_5MB } from "../config/constants";
import { AppError } from "../middleware/errors";
import { SessionUser } from "../middleware/auth";
import { reviewDecisionSchema } from "../validators/schemas";
import { readStoredFile, saveUploadedFile } from "./storage.service";
import { getStudentContact, sendNotificationEmail } from "./email.service";

const STATUS_LABEL: Record<string, string> = {
  menunggu_review: "Menunggu Review",
  disetujui: "Disetujui",
  revisi: "Revisi",
};

function mapLaporanRow(r: Record<string, unknown>) {
  const statusDb = String(r.status);
  return {
    id: String(r.id_laporan),
    id_laporan: Number(r.id_laporan),
    id_konversi: Number(r.id_konversi),
    jenis: "laporan" as const,
    owner: String(r.mhs_username ?? ""),
    nama: String(r.mhs_nama ?? ""),
    npm: String(r.npm ?? ""),
    judul: String(r.judul_laporan),
    mitra: String(r.nama_mitra ?? "-"),
    posisi: String(r.posisi_magang ?? "-"),
    dosen: String(r.assigned_dosen_nama ?? r.reviewer_nama ?? "-"),
    berkas: String(r.nama_file),
    ukuran: fmtSizeKb(Number(r.ukuran_kb)),
    tanggal: fmtDateID(r.tgl_unggah as string, true),
    status: STATUS_LABEL[statusDb] ?? statusDb,
    status_db: statusDb,
    feedback: String(r.catatan_revisi ?? ""),
    feedbackOleh: String(r.reviewer_nama ?? ""),
    feedbackTanggal: r.tgl_review ? fmtDateID(r.tgl_review as string, false) : "",
    file_signed: r.file_signed ? String(r.file_signed) : null,
    downloadUrl: `/api/laporan-akhir/${r.id_laporan}/download`,
  };
}

export async function listLaporanAkhir(user: SessionUser, statusFilter?: string) {
  const params: unknown[] = [];
  const cond: string[] = [];

  if (user.role === "mahasiswa") {
    if (!user.id_mahasiswa) return [];
    params.push(user.id_mahasiswa);
    cond.push(`pk.id_mahasiswa = $${params.length}`);
  } else if (user.role === "dosen_pendamping") {
    if (!user.id_dosen) return [];
    params.push(user.id_dosen);
    cond.push(`pd.id_dosen = $${params.length}`);
  }

  if (statusFilter && statusFilter.toLowerCase() !== "semua") {
    const dbStatus = statusFilter.toLowerCase().replace(/\s+/g, "_");
    params.push(dbStatus);
    cond.push(`la.status = $${params.length}`);
  }

  const where = cond.length > 0 ? `WHERE ${cond.join(" AND ")}` : "";
  const { rows } = await query(
    `SELECT la.*,
            pk.nama_mitra, pk.posisi_magang,
            m.npm,
            mu.username AS mhs_username,
            mu.nama_lengkap AS mhs_nama,
            du_assigned.nama_lengkap AS assigned_dosen_nama,
            du_rev.nama_lengkap AS reviewer_nama
     FROM laporan_akhir la
     JOIN pengajuan_konversi pk ON pk.id_konversi = la.id_konversi
     JOIN mahasiswa m ON m.id_mahasiswa = pk.id_mahasiswa
     JOIN users mu ON mu.id_user = m.id_user
     LEFT JOIN penugasan_dosen pd ON pd.id_konversi = pk.id_konversi
     LEFT JOIN dosen_pendamping dp_a ON dp_a.id_dosen = pd.id_dosen
     LEFT JOIN users du_assigned ON du_assigned.id_user = dp_a.id_user
     LEFT JOIN dosen_pendamping dp_r ON dp_r.id_dosen = la.id_dosen
     LEFT JOIN users du_rev ON du_rev.id_user = dp_r.id_user
     ${where}
     ORDER BY la.tgl_unggah DESC, la.id_laporan DESC`,
    params
  );

  return rows.map((r) => mapLaporanRow(r));
}

export async function getLaporanAkhirById(user: SessionUser, idLaporan: number) {
  const { rows } = await query(
    `SELECT la.*,
            pk.id_mahasiswa, pk.nama_mitra, pk.posisi_magang,
            m.npm,
            mu.username AS mhs_username,
            mu.nama_lengkap AS mhs_nama,
            pd.id_dosen AS assigned_dosen,
            du_assigned.nama_lengkap AS assigned_dosen_nama,
            du_rev.nama_lengkap AS reviewer_nama
     FROM laporan_akhir la
     JOIN pengajuan_konversi pk ON pk.id_konversi = la.id_konversi
     JOIN mahasiswa m ON m.id_mahasiswa = pk.id_mahasiswa
     JOIN users mu ON mu.id_user = m.id_user
     LEFT JOIN penugasan_dosen pd ON pd.id_konversi = pk.id_konversi
     LEFT JOIN dosen_pendamping dp_a ON dp_a.id_dosen = pd.id_dosen
     LEFT JOIN users du_assigned ON du_assigned.id_user = dp_a.id_user
     LEFT JOIN dosen_pendamping dp_r ON dp_r.id_dosen = la.id_dosen
     LEFT JOIN users du_rev ON du_rev.id_user = dp_r.id_user
     WHERE la.id_laporan = $1`,
    [idLaporan]
  );
  const r = rows[0];
  if (!r) throw new AppError(404, "Laporan akhir tidak ditemukan.");
  if (user.role === "mahasiswa" && r.id_mahasiswa !== user.id_mahasiswa) {
    throw new AppError(403, "Anda tidak berhak melihat laporan ini.");
  }
  if (user.role === "dosen_pendamping" && r.assigned_dosen !== user.id_dosen) {
    throw new AppError(403, "Anda hanya dapat mengakses laporan mahasiswa bimbingan Anda.");
  }
  return mapLaporanRow(r);
}

export async function uploadLaporanAkhir(
  user: SessionUser,
  judulLaporan: string,
  file: File
) {
  if (!user.id_mahasiswa) {
    throw new AppError(400, "Lengkapi identitas mahasiswa terlebih dahulu.");
  }
  if (!judulLaporan.trim()) {
    throw new AppError(400, "Judul laporan akhir wajib diisi.");
  }

  const konvRes = await query<{ id_konversi: number }>(
    `SELECT id_konversi FROM pengajuan_konversi
     WHERE id_mahasiswa = $1 AND status = 'dikonversi'
     ORDER BY tgl_pengajuan DESC LIMIT 1`,
    [user.id_mahasiswa]
  );
  if (!konvRes.rows[0]) {
    throw new AppError(
      400,
      "Anda belum memiliki pengajuan konversi magang yang disetujui."
    );
  }
  const idKonversi = konvRes.rows[0].id_konversi;

  const saved = await saveUploadedFile(
    file,
    `laporan/${idKonversi}`,
    ["pdf"],
    MAX_FILE_BYTES_5MB
  );

  // Satu konversi memiliki satu laporan (SDD Tabel 18); unggah ulang melakukan UPSERT dan reset status ke menunggu_review
  const { rows } = await query<{ id_laporan: number }>(
    `INSERT INTO laporan_akhir (id_konversi, judul_laporan, nama_file, path_file, ukuran_kb, status, catatan_revisi, tgl_unggah)
     VALUES ($1, $2, $3, $4, $5, 'menunggu_review', NULL, NOW())
     ON CONFLICT (id_konversi) DO UPDATE
     SET judul_laporan = EXCLUDED.judul_laporan,
         nama_file = EXCLUDED.nama_file,
         path_file = EXCLUDED.path_file,
         ukuran_kb = EXCLUDED.ukuran_kb,
         status = 'menunggu_review',
         catatan_revisi = NULL,
         tgl_unggah = NOW(),
         tgl_review = NULL
     RETURNING id_laporan`,
    [idKonversi, judulLaporan.trim(), saved.namaFile, saved.pathFile, saved.ukuranKb]
  );

  return getLaporanAkhirById(user, rows[0].id_laporan);
}

export async function reviewLaporanAkhir(
  dosenUser: SessionUser,
  idLaporan: number,
  rawInput: unknown
) {
  if (!dosenUser.id_dosen) {
    throw new AppError(403, "Profil dosen pendamping tidak ditemukan.");
  }
  const input = reviewDecisionSchema.parse(rawInput);
  if (input.status === "revisi" && !input.catatan?.trim()) {
    throw new AppError(400, "Catatan revisi wajib diisi saat meminta revisi.");
  }

  await getLaporanAkhirById(dosenUser, idLaporan);

  await query(
    `UPDATE laporan_akhir
     SET status = $1, catatan_revisi = $2, id_dosen = $3, tgl_review = NOW()
     WHERE id_laporan = $4`,
    [input.status, input.catatan?.trim() || null, dosenUser.id_dosen, idLaporan]
  );

  const mhsRes = await query<{ id_mahasiswa: number; judul_laporan: string }>(
    `SELECT pk.id_mahasiswa, la.judul_laporan
     FROM laporan_akhir la
     JOIN pengajuan_konversi pk ON pk.id_konversi = la.id_konversi
     WHERE la.id_laporan = $1`,
    [idLaporan]
  );
  const mhsRow = mhsRes.rows[0];
  if (mhsRow) {
    const contact = await getStudentContact(mhsRow.id_mahasiswa);
    if (contact) {
      const approved = input.status === "disetujui";
      await sendNotificationEmail({
        idUser: contact.id_user,
        emailTujuan: contact.email,
        namaPenerima: contact.nama_lengkap,
        subjek: approved
          ? `Laporan Akhir Disetujui - ${mhsRow.judul_laporan}`
          : `Revisi Laporan Akhir - ${mhsRow.judul_laporan}`,
        badgeLabel: "LAPORAN AKHIR",
        headline: approved
          ? "Laporan Akhir Disetujui Dosen"
          : "Laporan Akhir Memerlukan Revisi",
        pesan: approved
          ? `Laporan akhir "${mhsRow.judul_laporan}" telah disetujui oleh dosen pendamping.`
          : `Dosen pendamping meminta perbaikan pada laporan akhir "${mhsRow.judul_laporan}". Klik tombol di bawah untuk mengunggah revisi laporan.`,
        catatan: input.catatan?.trim() || null,
        catatanTone: approved ? "success" : "danger",
        ctaLabel: "Buka Laporan Akhir",
        targetPath: "/mahasiswa/laporan-akhir",
      });
    }
  }

  return getLaporanAkhirById(dosenUser, idLaporan);
}

export async function uploadSignedLaporanAkhir(
  dosenUser: SessionUser,
  idLaporan: number,
  file: File
) {
  if (!dosenUser.id_dosen) {
    throw new AppError(403, "Profil dosen pendamping tidak ditemukan.");
  }
  await getLaporanAkhirById(dosenUser, idLaporan);

  const saved = await saveUploadedFile(
    file,
    `laporan/signed/${idLaporan}`,
    ["pdf", "jpg", "png"],
    MAX_FILE_BYTES_5MB
  );

  await query(
    `UPDATE laporan_akhir SET file_signed = $1, id_dosen = $2 WHERE id_laporan = $3`,
    [saved.pathFile, dosenUser.id_dosen, idLaporan]
  );

  const mhsRes = await query<{ id_mahasiswa: number; judul_laporan: string }>(
    `SELECT pk.id_mahasiswa, la.judul_laporan
     FROM laporan_akhir la
     JOIN pengajuan_konversi pk ON pk.id_konversi = la.id_konversi
     WHERE la.id_laporan = $1`,
    [idLaporan]
  );
  const mhsRow = mhsRes.rows[0];
  if (mhsRow) {
    const contact = await getStudentContact(mhsRow.id_mahasiswa);
    if (contact) {
      await sendNotificationEmail({
        idUser: contact.id_user,
        emailTujuan: contact.email,
        namaPenerima: contact.nama_lengkap,
        subjek: `Laporan Akhir Bertanda Tangan Tersedia - ${mhsRow.judul_laporan}`,
        badgeLabel: "LAPORAN AKHIR",
        headline: "Laporan Akhir Bertanda Tangan Tersedia",
        pesan: `Dosen pendamping telah mengunggah dokumen laporan akhir yang sudah ditandatangani untuk "${mhsRow.judul_laporan}". Klik tombol di bawah untuk melihat atau mengunduhnya.`,
        catatanTone: "success",
        ctaLabel: "Lihat Laporan Bertanda Tangan",
        targetPath: "/mahasiswa/laporan-akhir",
      });
    }
  }

  return getLaporanAkhirById(dosenUser, idLaporan);
}

export async function downloadLaporanFile(
  user: SessionUser,
  idLaporan: number,
  signed = false
) {
  const { rows } = await query<{
    nama_file: string;
    path_file: string;
    file_signed: string | null;
    id_mahasiswa: number;
    assigned_dosen: number | null;
  }>(
    `SELECT la.nama_file, la.path_file, la.file_signed, pk.id_mahasiswa, pd.id_dosen AS assigned_dosen
     FROM laporan_akhir la
     JOIN pengajuan_konversi pk ON pk.id_konversi = la.id_konversi
     LEFT JOIN penugasan_dosen pd ON pd.id_konversi = pk.id_konversi
     WHERE la.id_laporan = $1`,
    [idLaporan]
  );
  const row = rows[0];
  if (!row) throw new AppError(404, "Laporan akhir tidak ditemukan.");
  if (user.role === "mahasiswa" && row.id_mahasiswa !== user.id_mahasiswa) {
    throw new AppError(403, "Anda tidak berhak mengunduh laporan ini.");
  }
  if (user.role === "dosen_pendamping" && row.assigned_dosen !== user.id_dosen) {
    throw new AppError(403, "Anda hanya dapat mengunduh laporan mahasiswa bimbingan Anda.");
  }
  const targetPath = signed ? row.file_signed : row.path_file;
  if (!targetPath) {
    throw new AppError(404, "Berkas laporan bertandatangan belum tersedia.");
  }
  const f = readStoredFile(targetPath);
  return { ...f, downloadName: signed ? `Signed_${row.nama_file}` : row.nama_file };
}
