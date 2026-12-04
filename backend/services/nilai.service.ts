import { query, withTransaction } from "../db/pool";
import {
  fmtDateID,
  fmtSizeKb,
  hitungPredikat,
  JENIS_PERUSAHAAN_OPTIONS,
  MAX_FILE_BYTES_5MB,
} from "../config/constants";
import { AppError } from "../middleware/errors";
import { SessionUser } from "../middleware/auth";
import { nilaiValidasiSchema } from "../validators/schemas";
import { readStoredFile, saveUploadedFile } from "./storage.service";
import { getStudentContact, sendNotificationEmail } from "./email.service";

function mapAdminValidasiLabel(statusDb: string): "Menunggu" | "Disetujui" | "Revisi" {
  if (statusDb === "dipublikasikan" || statusDb === "disetujui") return "Disetujui";
  if (statusDb === "revisi") return "Revisi";
  return "Menunggu";
}

export async function getNilaiForMahasiswa(user: SessionUser) {
  if (!user.id_mahasiswa) {
    return null;
  }

  const konvRes = await query<{
    id_konversi: number;
    nama_mitra: string;
    jenis_perusahaan: string | null;
    posisi_magang: string;
    durasi_program: string;
    dosen_nama: string | null;
  }>(
    `SELECT pk.id_konversi, pk.nama_mitra, pk.jenis_perusahaan, pk.posisi_magang, pk.durasi_program,
            du.nama_lengkap AS dosen_nama
     FROM pengajuan_konversi pk
     LEFT JOIN penugasan_dosen pd ON pd.id_konversi = pk.id_konversi
     LEFT JOIN dosen_pendamping dp ON dp.id_dosen = pd.id_dosen
     LEFT JOIN users du ON du.id_user = dp.id_user
     WHERE pk.id_mahasiswa = $1 AND pk.status = 'dikonversi'
     ORDER BY pk.tgl_pengajuan DESC
     LIMIT 1`,
    [user.id_mahasiswa]
  );

  const konv = konvRes.rows[0] ?? null;
  if (!konv) {
    return {
      hasKonversi: false,
      status: "belum",
      item: null,
    };
  }

  const nilaiRes = await query(
    `SELECT * FROM nilai_akhir WHERE id_konversi = $1`,
    [konv.id_konversi]
  );
  const na = nilaiRes.rows[0];
  if (!na) {
    return {
      hasKonversi: true,
      id_konversi: konv.id_konversi,
      dosen: konv.dosen_nama ?? "-",
      defaultMitra: konv.nama_mitra,
      defaultJenisPerusahaan: konv.jenis_perusahaan ?? "",
      defaultPosisi: konv.posisi_magang,
      defaultPeriode: konv.durasi_program,
      status: "belum",
      item: null,
    };
  }

  const docsRes = await query<{
    id_dokumen: number;
    nama_file: string;
    tipe_file: string;
    ukuran_kb: string;
  }>(
    `SELECT id_dokumen, nama_file, tipe_file, ukuran_kb
     FROM dokumen_nilai_akhir WHERE id_nilai_akhir = $1 ORDER BY id_dokumen ASC`,
    [na.id_nilai_akhir]
  );

  const statusDb = String(na.status);
  const uiStatus =
    statusDb === "dipublikasikan" || statusDb === "disetujui"
      ? "dipublikasi"
      : statusDb === "menunggu_verifikasi"
      ? "menunggu"
      : "belum";

  const finalScore = na.nilai_koreksi !== null ? Number(na.nilai_koreksi) : Number(na.nilai_akhir);

  return {
    hasKonversi: true,
    id_konversi: konv.id_konversi,
    dosen: konv.dosen_nama ?? "-",
    status: uiStatus,
    status_db: statusDb,
    validasiAdmin: mapAdminValidasiLabel(statusDb),
    item: {
      id: String(na.id_nilai_akhir),
      id_nilai_akhir: Number(na.id_nilai_akhir),
      id_konversi: Number(na.id_konversi),
      nama_perusahaan: String(na.nama_perusahaan),
      jenis_perusahaan: String(na.jenis_perusahaan ?? konv.jenis_perusahaan ?? ""),
      nama_pembimbing_mitra: String(na.nama_pembimbing_mitra),
      posisi_divisi: String(na.posisi_divisi),
      periode_pelaksanaan: String(na.periode_pelaksanaan),
      nilai_akhir: Number(na.nilai_akhir),
      nilai_koreksi: na.nilai_koreksi !== null ? Number(na.nilai_koreksi) : null,
      predikat: String(na.predikat ?? hitungPredikat(finalScore)),
      catatan_evaluasi: String(na.catatan_evaluasi ?? ""),
      catatan_admin: String(na.catatan_admin ?? ""),
      dosen: konv.dosen_nama ?? "-",
      tgl_publikasi: na.tgl_publikasi ? fmtDateID(na.tgl_publikasi, true) : "",
      dokumen: docsRes.rows.map((d) => ({
        id_dokumen: d.id_dokumen,
        nama_file: d.nama_file,
        tipe_file: d.tipe_file,
        ukuran: fmtSizeKb(d.ukuran_kb),
        downloadUrl: `/api/nilai-akhir/dokumen/${d.id_dokumen}/download`,
      })),
    },
  };
}

export async function listNilaiForAdmin() {
  const { rows } = await query(
    `SELECT pk.id_konversi, pk.nama_mitra, pk.jenis_perusahaan AS konv_jenis_perusahaan,
            u.nama_lengkap, m.npm,
            COALESCE(du.nama_lengkap, '-') AS dosen_nama,
            na.id_nilai_akhir, na.nilai_akhir, na.nilai_koreksi, na.predikat,
            na.status AS nilai_status, na.tgl_pengajuan, na.catatan_admin,
            na.nama_perusahaan, na.jenis_perusahaan AS nilai_jenis_perusahaan,
            na.nama_pembimbing_mitra, na.posisi_divisi, na.periode_pelaksanaan
     FROM pengajuan_konversi pk
     JOIN mahasiswa m ON m.id_mahasiswa = pk.id_mahasiswa
     JOIN users u ON u.id_user = m.id_user
     LEFT JOIN penugasan_dosen pd ON pd.id_konversi = pk.id_konversi
     LEFT JOIN dosen_pendamping dp ON dp.id_dosen = pd.id_dosen
     LEFT JOIN users du ON du.id_user = dp.id_user
     LEFT JOIN nilai_akhir na ON na.id_konversi = pk.id_konversi
     WHERE pk.status = 'dikonversi'
     ORDER BY (na.id_nilai_akhir IS NOT NULL) DESC, na.tgl_pengajuan DESC NULLS LAST, pk.id_konversi ASC`
  );

  return rows.map((r) => {
    const hasSubmitted = Boolean(r.id_nilai_akhir) && r.nilai_status !== "draft";
    const statusDb = String(r.nilai_status ?? "belum");
    const displayedScore =
      r.nilai_koreksi !== null && r.nilai_koreksi !== undefined
        ? String(Math.round(Number(r.nilai_koreksi)))
        : r.nilai_akhir !== null && r.nilai_akhir !== undefined
        ? String(Math.round(Number(r.nilai_akhir)))
        : "-";

    return {
      id: r.id_nilai_akhir ? String(r.id_nilai_akhir) : `k-${r.id_konversi}`,
      id_nilai_akhir: r.id_nilai_akhir ? Number(r.id_nilai_akhir) : null,
      id_konversi: Number(r.id_konversi),
      nama: String(r.nama_lengkap),
      npm: String(r.npm),
      dosen: String(r.dosen_nama),
      nama_perusahaan: String(r.nama_perusahaan ?? r.nama_mitra ?? ""),
      jenis_perusahaan: String(r.nilai_jenis_perusahaan ?? r.konv_jenis_perusahaan ?? ""),
      nilai: hasSubmitted ? displayedScore : "-",
      nilai_asli: r.nilai_akhir !== null ? Number(r.nilai_akhir) : null,
      nilai_koreksi: r.nilai_koreksi !== null ? Number(r.nilai_koreksi) : null,
      predikat: r.predikat ? String(r.predikat) : null,
      tanggal: r.tgl_pengajuan ? fmtDateID(r.tgl_pengajuan as string, false) : "",
      sent: hasSubmitted,
      validasi: mapAdminValidasiLabel(statusDb),
      status_db: statusDb,
      catatan: String(r.catatan_admin ?? ""),
    };
  });
}

export async function getNilaiDetail(user: SessionUser, idNilai: number) {
  const { rows } = await query(
    `SELECT na.*, pk.id_mahasiswa, pk.jenis_perusahaan AS konv_jenis_perusahaan,
            u.nama_lengkap, m.npm,
            COALESCE(du.nama_lengkap, '-') AS dosen_nama
     FROM nilai_akhir na
     JOIN pengajuan_konversi pk ON pk.id_konversi = na.id_konversi
     JOIN mahasiswa m ON m.id_mahasiswa = pk.id_mahasiswa
     JOIN users u ON u.id_user = m.id_user
     LEFT JOIN penugasan_dosen pd ON pd.id_konversi = pk.id_konversi
     LEFT JOIN dosen_pendamping dp ON dp.id_dosen = pd.id_dosen
     LEFT JOIN users du ON du.id_user = dp.id_user
     WHERE na.id_nilai_akhir = $1`,
    [idNilai]
  );
  const r = rows[0];
  if (!r) throw new AppError(404, "Data nilai akhir tidak ditemukan.");
  if (user.role === "mahasiswa" && r.id_mahasiswa !== user.id_mahasiswa) {
    throw new AppError(403, "Anda tidak berhak melihat nilai akhir ini.");
  }

  const docs = await query<{
    id_dokumen: number;
    nama_file: string;
    tipe_file: string;
    ukuran_kb: string;
  }>(
    `SELECT id_dokumen, nama_file, tipe_file, ukuran_kb
     FROM dokumen_nilai_akhir WHERE id_nilai_akhir = $1 ORDER BY id_dokumen ASC`,
    [idNilai]
  );

  const statusDb = String(r.status);
  return {
    id: String(r.id_nilai_akhir),
    id_nilai_akhir: Number(r.id_nilai_akhir),
    id_konversi: Number(r.id_konversi),
    nama: String(r.nama_lengkap),
    npm: String(r.npm),
    dosen: String(r.dosen_nama),
    nama_perusahaan: String(r.nama_perusahaan),
    jenis_perusahaan: String(r.jenis_perusahaan ?? r.konv_jenis_perusahaan ?? ""),
    nama_pembimbing_mitra: String(r.nama_pembimbing_mitra),
    posisi_divisi: String(r.posisi_divisi),
    periode_pelaksanaan: String(r.periode_pelaksanaan),
    nilai: String(Math.round(Number(r.nilai_akhir))),
    nilai_akhir: Number(r.nilai_akhir),
    nilai_koreksi: r.nilai_koreksi !== null ? String(Math.round(Number(r.nilai_koreksi))) : "",
    predikat: String(r.predikat ?? hitungPredikat(Number(r.nilai_akhir))),
    catatan_evaluasi: String(r.catatan_evaluasi ?? ""),
    catatan_admin: String(r.catatan_admin ?? ""),
    validasi: mapAdminValidasiLabel(statusDb),
    status_db: statusDb,
    tgl_publikasi: r.tgl_publikasi ? fmtDateID(r.tgl_publikasi, true) : "",
    dokumen: docs.rows.map((d) => ({
      id_dokumen: d.id_dokumen,
      nama_file: d.nama_file,
      tipe_file: d.tipe_file,
      ukuran: fmtSizeKb(d.ukuran_kb),
      downloadUrl: `/api/nilai-akhir/dokumen/${d.id_dokumen}/download`,
    })),
  };
}

export async function saveOrSubmitNilai(
  user: SessionUser,
  params: {
    nama_perusahaan: string;
    jenis_perusahaan?: string;
    nama_pembimbing_mitra: string;
    posisi_divisi: string;
    periode_pelaksanaan: string;
    nilai_akhir: number;
    catatan_evaluasi?: string;
    action: "draft" | "submit";
    files: File[];
  }
) {
  if (!user.id_mahasiswa) {
    throw new AppError(400, "Lengkapi identitas mahasiswa terlebih dahulu.");
  }

  const konvRes = await query<{ id_konversi: number; jenis_perusahaan: string | null }>(
    `SELECT id_konversi, jenis_perusahaan FROM pengajuan_konversi
     WHERE id_mahasiswa = $1 AND status = 'dikonversi'
     ORDER BY tgl_pengajuan DESC LIMIT 1`,
    [user.id_mahasiswa]
  );
  if (!konvRes.rows[0]) {
    throw new AppError(400, "Pengajuan konversi belum disetujui.");
  }
  const idKonversi = konvRes.rows[0].id_konversi;
  const resolvedJenis = (
    params.jenis_perusahaan?.trim() ||
    konvRes.rows[0].jenis_perusahaan ||
    ""
  ).trim();
  if (
    !resolvedJenis ||
    !(JENIS_PERUSAHAAN_OPTIONS as readonly string[]).includes(resolvedJenis)
  ) {
    throw new AppError(
      400,
      "Pilih jenis perusahaan yang diterima kampus (Kementerian, BUMN, Magenta, atau Perusahaan Tbk)."
    );
  }

  if (Number.isNaN(params.nilai_akhir) || params.nilai_akhir < 0 || params.nilai_akhir > 100) {
    throw new AppError(400, "Nilai akhir harus berada di antara 0 sampai 100.");
  }

  const predikat = hitungPredikat(params.nilai_akhir);
  const statusDb = params.action === "submit" ? "menunggu_verifikasi" : "draft";

  const savedDocs: Array<{
    namaFile: string;
    pathFile: string;
    tipeFile: string;
    ukuranKb: number;
  }> = [];
  for (const f of params.files) {
    const saved = await saveUploadedFile(
      f,
      `nilai/${idKonversi}`,
      ["pdf", "jpg", "png"],
      MAX_FILE_BYTES_5MB
    );
    savedDocs.push(saved);
  }

  await withTransaction(async (client) => {
    const existing = await client.query<{ id_nilai_akhir: number; status: string }>(
      `SELECT id_nilai_akhir, status FROM nilai_akhir WHERE id_konversi = $1`,
      [idKonversi]
    );
    if (
      existing.rows[0] &&
      (existing.rows[0].status === "dipublikasikan" ||
        existing.rows[0].status === "menunggu_verifikasi")
    ) {
      throw new AppError(400, "Nilai sudah dikirim atau dipublikasikan.");
    }

    const tglPengajuan = params.action === "submit" ? new Date() : null;
    const up = await client.query<{ id_nilai_akhir: number }>(
      `INSERT INTO nilai_akhir
       (id_konversi, nama_perusahaan, jenis_perusahaan, nama_pembimbing_mitra, posisi_divisi, periode_pelaksanaan,
        nilai_akhir, predikat, catatan_evaluasi, status, tgl_pengajuan)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       ON CONFLICT (id_konversi) DO UPDATE
       SET nama_perusahaan = EXCLUDED.nama_perusahaan,
           jenis_perusahaan = EXCLUDED.jenis_perusahaan,
           nama_pembimbing_mitra = EXCLUDED.nama_pembimbing_mitra,
           posisi_divisi = EXCLUDED.posisi_divisi,
           periode_pelaksanaan = EXCLUDED.periode_pelaksanaan,
           nilai_akhir = EXCLUDED.nilai_akhir,
           predikat = EXCLUDED.predikat,
           catatan_evaluasi = EXCLUDED.catatan_evaluasi,
           status = EXCLUDED.status,
           catatan_admin = NULL,
           nilai_koreksi = NULL,
           tgl_pengajuan = COALESCE(EXCLUDED.tgl_pengajuan, nilai_akhir.tgl_pengajuan)
       RETURNING id_nilai_akhir`,
      [
        idKonversi,
        params.nama_perusahaan.trim(),
        resolvedJenis,
        params.nama_pembimbing_mitra.trim(),
        params.posisi_divisi.trim(),
        params.periode_pelaksanaan.trim(),
        params.nilai_akhir,
        predikat,
        params.catatan_evaluasi?.trim() || null,
        statusDb,
        tglPengajuan,
      ]
    );
    const idNilai = up.rows[0].id_nilai_akhir;

    for (const d of savedDocs) {
      await client.query(
        `INSERT INTO dokumen_nilai_akhir (id_nilai_akhir, nama_file, path_file, tipe_file, ukuran_kb)
         VALUES ($1, $2, $3, $4, $5)`,
        [idNilai, d.namaFile, d.pathFile, d.tipeFile, d.ukuranKb]
      );
    }
  });

  return getNilaiForMahasiswa(user);
}

export async function validasiNilaiAdmin(
  adminUser: SessionUser,
  idNilai: number,
  rawInput: unknown
) {
  if (!adminUser.id_admin) {
    throw new AppError(403, "Profil admin tidak ditemukan.");
  }
  const input = nilaiValidasiSchema.parse(rawInput);

  if (input.keputusan === "revisi" && !input.catatan?.trim()) {
    throw new AppError(400, "Catatan revisi wajib diisi.");
  }

  const current = await query<{
    nilai_akhir: string;
    id_mahasiswa: number;
    nama_perusahaan: string;
  }>(
    `SELECT na.nilai_akhir, pk.id_mahasiswa, na.nama_perusahaan
     FROM nilai_akhir na
     JOIN pengajuan_konversi pk ON pk.id_konversi = na.id_konversi
     WHERE na.id_nilai_akhir = $1`,
    [idNilai]
  );
  if (!current.rows[0]) {
    throw new AppError(404, "Data nilai akhir tidak ditemukan.");
  }

  const koreksi =
    input.nilai_koreksi !== undefined && input.nilai_koreksi !== null
      ? Number(input.nilai_koreksi)
      : null;
  const effectiveScore = koreksi !== null ? koreksi : Number(current.rows[0].nilai_akhir);
  const newPredikat = hitungPredikat(effectiveScore);

  if (input.keputusan === "disetujui") {
    await query(
      `UPDATE nilai_akhir
       SET status = 'dipublikasikan',
           catatan_admin = $1,
           nilai_koreksi = $2,
           predikat = $3,
           id_admin = $4,
           tgl_publikasi = CURRENT_DATE
       WHERE id_nilai_akhir = $5`,
      [input.catatan?.trim() || null, koreksi, newPredikat, adminUser.id_admin, idNilai]
    );
  } else {
    await query(
      `UPDATE nilai_akhir
       SET status = 'revisi',
           catatan_admin = $1,
           nilai_koreksi = $2,
           predikat = $3,
           id_admin = $4
       WHERE id_nilai_akhir = $5`,
      [input.catatan?.trim() || null, koreksi, newPredikat, adminUser.id_admin, idNilai]
    );
  }

  const contact = await getStudentContact(current.rows[0].id_mahasiswa);
  if (contact) {
    const published = input.keputusan === "disetujui";
    await sendNotificationEmail({
      idUser: contact.id_user,
      emailTujuan: contact.email,
      namaPenerima: contact.nama_lengkap,
      subjek: published
        ? `Nilai Akhir Magang Dipublikasikan (${Math.round(effectiveScore)} / ${newPredikat})`
        : `Revisi Nilai Akhir Magang - ${current.rows[0].nama_perusahaan}`,
      badgeLabel: "NILAI AKHIR MAGANG",
      headline: published
        ? "Nilai Akhir Magang Anda Telah Dipublikasikan"
        : "Nilai Akhir Magang Memerlukan Revisi",
      pesan: published
        ? `Nilai akhir magang Anda pada ${current.rows[0].nama_perusahaan} telah diverifikasi dan dipublikasikan dengan nilai ${Math.round(effectiveScore)} (Predikat ${newPredikat}). Klik tombol di bawah untuk melihat rincian nilai resmi.`
        : `Admin Prodi meminta perbaikan/klarifikasi pada pengajuan nilai akhir magang Anda (${current.rows[0].nama_perusahaan}). Klik tombol di bawah untuk memeriksa dan mengirim ulang.`,
      catatan: input.catatan?.trim() || null,
      catatanTone: published ? "success" : "danger",
      ctaLabel: "Buka Nilai Akhir",
      targetPath: "/mahasiswa/nilai-akhir",
    });
  }

  return getNilaiDetail(adminUser, idNilai);
}

export async function downloadDokumenNilai(user: SessionUser, docId: number) {
  const { rows } = await query<{
    nama_file: string;
    path_file: string;
    id_mahasiswa: number;
  }>(
    `SELECT d.nama_file, d.path_file, pk.id_mahasiswa
     FROM dokumen_nilai_akhir d
     JOIN nilai_akhir na ON na.id_nilai_akhir = d.id_nilai_akhir
     JOIN pengajuan_konversi pk ON pk.id_konversi = na.id_konversi
     WHERE d.id_dokumen = $1`,
    [docId]
  );
  const row = rows[0];
  if (!row) throw new AppError(404, "Dokumen pendukung nilai tidak ditemukan.");
  if (user.role === "mahasiswa" && row.id_mahasiswa !== user.id_mahasiswa) {
    throw new AppError(403, "Anda tidak berhak mengunduh dokumen ini.");
  }
  const f = readStoredFile(row.path_file);
  return { ...f, downloadName: row.nama_file };
}
