import bcrypt from "bcryptjs";
import { query, withTransaction } from "../db/pool";
import { fmtDateID } from "../config/constants";
import { AppError } from "../middleware/errors";
import { dosenCreateSchema, dosenUpdateSchema } from "../validators/schemas";

export async function listDosen() {
  const { rows } = await query<{
    id_dosen: number;
    id_user: number;
    nama_lengkap: string;
    nip: string | null;
    email: string;
    username: string;
    is_aktif: boolean;
    created_at: string;
  }>(
    `SELECT d.id_dosen, u.id_user, u.nama_lengkap, d.nip, u.email, u.username, u.is_aktif, d.created_at
     FROM dosen_pendamping d
     JOIN users u ON u.id_user = d.id_user
     ORDER BY d.id_dosen ASC`
  );

  return rows.map((r) => ({
    id: String(r.id_dosen),
    id_dosen: r.id_dosen,
    id_user: r.id_user,
    nama: r.nama_lengkap,
    nip: r.nip ?? "-",
    email: r.email,
    username: r.username,
    password: "",
    status: r.is_aktif ? ("Aktif" as const) : ("Nonaktif" as const),
    dibuat: fmtDateID(r.created_at, false),
  }));
}

export async function createDosen(rawInput: unknown) {
  const input = dosenCreateSchema.parse(rawInput);
  const username = input.username.toLowerCase();
  const email = input.email.toLowerCase();

  const dup = await query<{ role: string }>(
    `SELECT role FROM users WHERE LOWER(username) = $1 OR LOWER(email) = $2`,
    [username, email]
  );
  if (dup.rows[0]) {
    if (dup.rows[0].role === "dosen_pendamping") {
      throw new AppError(409, "Username atau email sudah dipakai dosen lain.");
    }
    throw new AppError(409, "Username/email ini sudah dipakai akun admin atau mahasiswa.");
  }

  const nipDup = await query(
    `SELECT id_dosen FROM dosen_pendamping WHERE nip = $1`,
    [input.nip]
  );
  if (nipDup.rows[0]) {
    throw new AppError(409, "NIP/NIDN sudah terdaftar.");
  }

  const hash = await bcrypt.hash(input.password, 10);
  const isAktif = input.status === "Aktif";

  const idDosen = await withTransaction(async (client) => {
    const u = await client.query<{ id_user: number }>(
      `INSERT INTO users (username, email, password_hash, nama_lengkap, role, is_aktif)
       VALUES ($1, $2, $3, $4, 'dosen_pendamping', $5)
       RETURNING id_user`,
      [username, email, hash, input.nama, isAktif]
    );
    const d = await client.query<{ id_dosen: number }>(
      `INSERT INTO dosen_pendamping (id_user, nip) VALUES ($1, $2) RETURNING id_dosen`,
      [u.rows[0].id_user, input.nip]
    );
    return d.rows[0].id_dosen;
  });

  const list = await listDosen();
  return list.find((d) => d.id_dosen === idDosen);
}

export async function updateDosen(idDosen: number, rawInput: unknown) {
  const input = dosenUpdateSchema.parse(rawInput);

  const existing = await query<{ id_user: number }>(
    `SELECT id_user FROM dosen_pendamping WHERE id_dosen = $1`,
    [idDosen]
  );
  if (!existing.rows[0]) {
    throw new AppError(404, "Dosen pendamping tidak ditemukan.");
  }
  const idUser = existing.rows[0].id_user;

  if (input.username || input.email) {
    const uCheck = input.username?.toLowerCase() ?? "";
    const eCheck = input.email?.toLowerCase() ?? "";
    const dup = await query<{ role: string }>(
      `SELECT role FROM users
       WHERE id_user <> $1 AND (LOWER(username) = $2 OR LOWER(email) = $3)`,
      [idUser, uCheck, eCheck]
    );
    if (dup.rows[0]) {
      throw new AppError(409, "Username atau email sudah digunakan akun lain.");
    }
  }

  await withTransaction(async (client) => {
    let passwordHash: string | null = null;
    if (input.password && input.password.length >= 6) {
      passwordHash = await bcrypt.hash(input.password, 10);
    }

    await client.query(
      `UPDATE users
       SET nama_lengkap = COALESCE($1, nama_lengkap),
           email = COALESCE($2, email),
           username = COALESCE($3, username),
           is_aktif = COALESCE($4, is_aktif),
           password_hash = COALESCE($5, password_hash)
       WHERE id_user = $6`,
      [
        input.nama ?? null,
        input.email ? input.email.toLowerCase() : null,
        input.username ? input.username.toLowerCase() : null,
        input.status !== undefined ? input.status === "Aktif" : null,
        passwordHash,
        idUser,
      ]
    );

    if (input.nip) {
      await client.query(
        `UPDATE dosen_pendamping SET nip = $1 WHERE id_dosen = $2`,
        [input.nip, idDosen]
      );
    }
  });

  const list = await listDosen();
  return list.find((d) => d.id_dosen === idDosen);
}

export async function deleteDosen(idDosen: number) {
  const existing = await query<{ id_user: number }>(
    `SELECT id_user FROM dosen_pendamping WHERE id_dosen = $1`,
    [idDosen]
  );
  if (!existing.rows[0]) {
    throw new AppError(404, "Dosen pendamping tidak ditemukan.");
  }

  // Cek jika dosen masih memiliki penugasan aktif
  const assigned = await query<{ cnt: number }>(
    `SELECT COUNT(*)::int AS cnt FROM penugasan_dosen WHERE id_dosen = $1`,
    [idDosen]
  );
  if (assigned.rows[0].cnt > 0) {
    throw new AppError(
      400,
      "Dosen masih membimbing mahasiswa. Nonaktifkan akun atau alihkan bimbingan terlebih dahulu."
    );
  }

  await query(`DELETE FROM users WHERE id_user = $1`, [existing.rows[0].id_user]);
  return { deleted: true };
}

export async function getMahasiswaBimbingan(idDosen: number) {
  const { rows } = await query<{
    id_konversi: number;
    nama_lengkap: string;
    npm: string;
    email: string;
    nama_mitra: string;
    posisi_magang: string;
    logbook_count: number;
    laporan_count: number;
    pending_count: number;
    revisi_count: number;
  }>(
    `SELECT pk.id_konversi, u.nama_lengkap, m.npm, u.email, pk.nama_mitra, pk.posisi_magang,
            (SELECT COUNT(*)::int FROM logbook lb WHERE lb.id_konversi = pk.id_konversi) AS logbook_count,
            (SELECT COUNT(*)::int FROM laporan_akhir la WHERE la.id_konversi = pk.id_konversi) AS laporan_count,
            (
              (SELECT COUNT(*)::int FROM logbook lb WHERE lb.id_konversi = pk.id_konversi AND lb.status = 'menunggu_review') +
              (SELECT COUNT(*)::int FROM laporan_akhir la WHERE la.id_konversi = pk.id_konversi AND la.status = 'menunggu_review')
            ) AS pending_count,
            (
              (SELECT COUNT(*)::int FROM logbook lb WHERE lb.id_konversi = pk.id_konversi AND lb.status = 'revisi') +
              (SELECT COUNT(*)::int FROM laporan_akhir la WHERE la.id_konversi = pk.id_konversi AND la.status = 'revisi')
            ) AS revisi_count
     FROM penugasan_dosen pd
     JOIN pengajuan_konversi pk ON pk.id_konversi = pd.id_konversi
     JOIN mahasiswa m ON m.id_mahasiswa = pk.id_mahasiswa
     JOIN users u ON u.id_user = m.id_user
     WHERE pd.id_dosen = $1
     ORDER BY u.nama_lengkap ASC`,
    [idDosen]
  );

  return rows.map((r) => {
    let status = "Aktif";
    if (r.pending_count > 0) status = "Menunggu Review";
    else if (r.revisi_count > 0) status = "Revisi";

    return {
      id_konversi: r.id_konversi,
      nama: r.nama_lengkap,
      npm: r.npm,
      email: r.email,
      perusahaan: r.nama_mitra,
      posisi: r.posisi_magang,
      logbook: r.logbook_count,
      laporan: r.laporan_count,
      pending_count: r.pending_count,
      revisi_count: r.revisi_count,
      status,
    };
  });
}
