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

function mapLogbookRow(r: Record<string, unknown>) {
  const statusDb = String(r.status);
  return {
    id: String(r.id_logbook),
    id_logbook: Number(r.id_logbook),
    id_konversi: Number(r.id_konversi),
    jenis: "logbook" as const,
    owner: String(r.mhs_username ?? ""),
    nama: String(r.mhs_nama ?? ""),
    npm: String(r.npm ?? ""),
    judul: String(r.periode_logbook),
    mitra: String(r.nama_mitra ?? "-"),
    dosen: String(r.assigned_dosen_nama ?? r.reviewer_nama ?? "-"),
    berkas: String(r.nama_file),
    ukuran: fmtSizeKb(Number(r.ukuran_kb)),
    tanggal: fmtDateID(r.tgl_unggah as string, false),
    status: STATUS_LABEL[statusDb] ?? statusDb,
    status_db: statusDb,
    feedback: String(r.catatan_dosen ?? ""),
    feedbackOleh: String(r.reviewer_nama ?? ""),
    feedbackTanggal: r.tgl_review ? fmtDateID(r.tgl_review as string, false) : "",
    downloadUrl: `/api/logbook/${r.id_logbook}/download`,
  };
}

export async function listLogbooks(user: SessionUser, statusFilter?: string) {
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
    cond.push(`lb.status = $${params.length}`);
  }

  const where = cond.length > 0 ? `WHERE ${cond.join(" AND ")}` : "";
  const { rows } = await query(
    `SELECT lb.*,
            pk.nama_mitra,
            m.npm,
            mu.username AS mhs_username,
            mu.nama_lengkap AS mhs_nama,
            du_assigned.nama_lengkap AS assigned_dosen_nama,
            du_rev.nama_lengkap AS reviewer_nama
     FROM logbook lb
     JOIN pengajuan_konversi pk ON pk.id_konversi = lb.id_konversi
     JOIN mahasiswa m ON m.id_mahasiswa = pk.id_mahasiswa
     JOIN users mu ON mu.id_user = m.id_user
     LEFT JOIN penugasan_dosen pd ON pd.id_konversi = pk.id_konversi
     LEFT JOIN dosen_pendamping dp_a ON dp_a.id_dosen = pd.id_dosen
     LEFT JOIN users du_assigned ON du_assigned.id_user = dp_a.id_user
     LEFT JOIN dosen_pendamping dp_r ON dp_r.id_dosen = lb.id_dosen
     LEFT JOIN users du_rev ON du_rev.id_user = dp_r.id_user
     ${where}
     ORDER BY lb.tgl_unggah DESC, lb.id_logbook DESC`,
    params
  );

  return rows.map((r) => mapLogbookRow(r));
}

export async function createLogbook(
  user: SessionUser,
  periodeLogbook: string,
  file: File
) {
  if (!user.id_mahasiswa) {
    throw new AppError(400, "Lengkapi identitas mahasiswa terlebih dahulu.");
  }
  if (!periodeLogbook.trim()) {
    throw new AppError(400, "Periode waktu logbook wajib diisi.");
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
    `logbook/${idKonversi}`,
    ["pdf"],
    MAX_FILE_BYTES_5MB
  );

  const { rows } = await query<{ id_logbook: number }>(
    `INSERT INTO logbook (id_konversi, periode_logbook, nama_file, path_file, ukuran_kb, status)
     VALUES ($1, $2, $3, $4, $5, 'menunggu_review')
     RETURNING id_logbook`,
    [idKonversi, periodeLogbook.trim(), saved.namaFile, saved.pathFile, saved.ukuranKb]
  );

  const all = await listLogbooks(user);
  return all.find((x) => x.id_logbook === rows[0].id_logbook);
}

export async function reviewLogbook(
  dosenUser: SessionUser,
  idLogbook: number,
  rawInput: unknown
) {
  if (!dosenUser.id_dosen) {
    throw new AppError(403, "Profil dosen pendamping tidak ditemukan.");
  }
  const input = reviewDecisionSchema.parse(rawInput);
  if (input.status === "revisi" && !input.catatan?.trim()) {
    throw new AppError(400, "Catatan wajib diisi saat meminta revisi.");
  }

  const check = await query<{
    id_logbook: number;
    assigned_dosen: number | null;
    id_mahasiswa: number;
    periode_logbook: string;
  }>(
    `SELECT lb.id_logbook, pd.id_dosen AS assigned_dosen, pk.id_mahasiswa, lb.periode_logbook
     FROM logbook lb
     JOIN pengajuan_konversi pk ON pk.id_konversi = lb.id_konversi
     LEFT JOIN penugasan_dosen pd ON pd.id_konversi = pk.id_konversi
     WHERE lb.id_logbook = $1`,
    [idLogbook]
  );
  if (!check.rows[0]) throw new AppError(404, "Logbook tidak ditemukan.");
  if (check.rows[0].assigned_dosen !== dosenUser.id_dosen) {
    throw new AppError(403, "Anda hanya dapat mereview logbook mahasiswa bimbingan Anda.");
  }

  await query(
    `UPDATE logbook
     SET status = $1, catatan_dosen = $2, id_dosen = $3, tgl_review = NOW()
     WHERE id_logbook = $4`,
    [input.status, input.catatan?.trim() || null, dosenUser.id_dosen, idLogbook]
  );

  const contact = await getStudentContact(check.rows[0].id_mahasiswa);
  if (contact) {
    const approved = input.status === "disetujui";
    await sendNotificationEmail({
      idUser: contact.id_user,
      emailTujuan: contact.email,
      namaPenerima: contact.nama_lengkap,
      subjek: approved
        ? `Logbook Disetujui - ${check.rows[0].periode_logbook}`
        : `Revisi Logbook - ${check.rows[0].periode_logbook}`,
      badgeLabel: "LOGBOOK MAGANG",
      headline: approved
        ? "Logbook Magang Disetujui Dosen"
        : "Logbook Magang Memerlukan Revisi",
      pesan: approved
        ? `Logbook Anda untuk periode "${check.rows[0].periode_logbook}" telah diperiksa dan disetujui oleh dosen pendamping.`
        : `Dosen pendamping meminta revisi pada logbook Anda untuk periode "${check.rows[0].periode_logbook}". Klik tombol di bawah untuk mengunggah ulang logbook perbaikan.`,
      catatan: input.catatan?.trim() || null,
      catatanTone: approved ? "success" : "danger",
      ctaLabel: "Buka Halaman Logbook",
      targetPath: "/mahasiswa/logbook",
    });
  }

  const all = await listLogbooks(dosenUser);
  return all.find((x) => x.id_logbook === idLogbook);
}

export async function downloadLogbookFile(user: SessionUser, idLogbook: number) {
  const { rows } = await query<{
    nama_file: string;
    path_file: string;
    id_mahasiswa: number;
    assigned_dosen: number | null;
  }>(
    `SELECT lb.nama_file, lb.path_file, pk.id_mahasiswa, pd.id_dosen AS assigned_dosen
     FROM logbook lb
     JOIN pengajuan_konversi pk ON pk.id_konversi = lb.id_konversi
     LEFT JOIN penugasan_dosen pd ON pd.id_konversi = pk.id_konversi
     WHERE lb.id_logbook = $1`,
    [idLogbook]
  );
  const row = rows[0];
  if (!row) throw new AppError(404, "Logbook tidak ditemukan.");
  if (user.role === "mahasiswa" && row.id_mahasiswa !== user.id_mahasiswa) {
    throw new AppError(403, "Anda tidak berhak mengunduh berkas ini.");
  }
  if (user.role === "dosen_pendamping" && row.assigned_dosen !== user.id_dosen) {
    throw new AppError(403, "Anda hanya dapat mengakses berkas mahasiswa bimbingan Anda.");
  }
  const f = readStoredFile(row.path_file);
  return { ...f, downloadName: row.nama_file };
}
