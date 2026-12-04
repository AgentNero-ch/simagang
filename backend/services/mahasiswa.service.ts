import { query, withTransaction } from "../db/pool";
import { AppError } from "../middleware/errors";
import {
  PendingRegistrationPayload,
  SessionUser,
  signToken,
  toFrontendRole,
} from "../middleware/auth";
import { akademikSchema, akademikVerifikasiSchema, identitasSchema } from "../validators/schemas";

export type StatusVerifikasiAkademik =
  | "belum_diisi"
  | "menunggu_verifikasi"
  | "terverifikasi"
  | "revisi"
  | "ditolak";

export type SyaratDetail = {
  memenuhi: boolean;
  terpenuhiCount: number;
  total: number;
  is_filled: boolean;
  status_verifikasi: StatusVerifikasiAkademik;
  catatan_admin: string | null;
  tgl_verifikasi: string | null;
  id_periode_akademik: number | null;
  perlu_konfirmasi_periode: boolean;
  data: {
    ipk: number;
    semester: number;
    sedang_cuti: boolean;
    memiliki_nilai_e: boolean;
    jumlah_magang_terpakai: number;
  };
  items: Array<{ label: string; ok: boolean }>;
};

export function evaluateAcademicEligibility(data: {
  ipk: number | string;
  semester: number;
  sedang_cuti: boolean;
  memiliki_nilai_e: boolean;
  jumlah_magang_terpakai: number;
  is_filled?: boolean;
  status_verifikasi?: StatusVerifikasiAkademik | string | null;
  catatan_admin?: string | null;
  tgl_verifikasi?: string | null;
  id_periode_akademik?: number | null;
  activePeriodeId?: number | null;
}): SyaratDetail {
  const ipkNum = Number(data.ipk);
  const semNum = Number(data.semester);
  const terpakai = Number(data.jumlah_magang_terpakai);
  const isFilled = Boolean(data.is_filled);
  const statusVerifikasi = (data.status_verifikasi as StatusVerifikasiAkademik) || (isFilled ? "menunggu_verifikasi" : "belum_diisi");
  const idPeriodeAkademik =
    data.id_periode_akademik != null ? Number(data.id_periode_akademik) : null;
  const activePid =
    data.activePeriodeId != null ? Number(data.activePeriodeId) : null;
  const perluKonfirmasiPeriode = Boolean(
    isFilled &&
      activePid &&
      (idPeriodeAkademik === null || idPeriodeAkademik !== activePid)
  );

  const items = [
    { label: "Tidak sedang dalam masa cuti akademik", ok: !data.sedang_cuti },
    { label: "Tidak memiliki nilai mata kuliah E", ok: !data.memiliki_nilai_e },
    {
      label: `IPK minimal 3,00 (IPK saat ini: ${ipkNum.toFixed(2)})`,
      ok: ipkNum >= 3.0,
    },
    {
      label: `Maksimal 2 kesempatan magang (terpakai: ${terpakai} kali )`,
      ok: terpakai < 2,
    },
    {
      label: `Semester 5 sampai 7 (saat ini semester ${semNum})`,
      ok: semNum >= 5 && semNum <= 7,
    },
  ];
  const terpenuhiCount = items.filter((i) => i.ok).length;
  return {
    memenuhi:
      isFilled &&
      !perluKonfirmasiPeriode &&
      terpenuhiCount === items.length &&
      statusVerifikasi !== "ditolak",
    terpenuhiCount,
    total: items.length,
    is_filled: isFilled,
    status_verifikasi: statusVerifikasi,
    catatan_admin: data.catatan_admin ?? null,
    tgl_verifikasi: data.tgl_verifikasi ?? null,
    id_periode_akademik: idPeriodeAkademik,
    perlu_konfirmasi_periode: perluKonfirmasiPeriode,
    data: {
      ipk: ipkNum,
      semester: semNum,
      sedang_cuti: data.sedang_cuti,
      memiliki_nilai_e: data.memiliki_nilai_e,
      jumlah_magang_terpakai: terpakai,
    },
    items,
  };
}

export async function getMahasiswaIdentitas(idUser: number) {
  const { rows } = await query<{
    id_mahasiswa: number;
    nama_lengkap: string;
    npm: string;
    kelas: string | null;
  }>(
    `SELECT m.id_mahasiswa, u.nama_lengkap, m.npm, m.kelas
     FROM mahasiswa m
     JOIN users u ON u.id_user = m.id_user
     WHERE u.id_user = $1`,
    [idUser]
  );
  if (!rows[0]) return null;
  return {
    id_mahasiswa: rows[0].id_mahasiswa,
    nama: rows[0].nama_lengkap,
    npm: rows[0].npm,
    kelas: rows[0].kelas,
  };
}

export async function saveMahasiswaIdentitas(user: SessionUser, rawInput: unknown) {
  const input = identitasSchema.parse(rawInput);

  return withTransaction(async (client) => {
    const dup = await client.query<{ id_user: number }>(
      `SELECT id_user FROM mahasiswa WHERE npm = $1 AND id_user <> $2`,
      [input.npm, user.id_user]
    );
    if (dup.rows.length > 0) {
      throw new AppError(409, "NPM sudah terdaftar pada akun lain.");
    }

    const existing = await client.query<{ id_mahasiswa: number }>(
      `SELECT id_mahasiswa FROM mahasiswa WHERE id_user = $1`,
      [user.id_user]
    );

    if (existing.rows[0]) {
      throw new AppError(
        403,
        "Nama lengkap dan NPM yang sudah didaftarkan bersifat permanen dan tidak dapat diubah."
      );
    }

    await client.query(
      `UPDATE users SET nama_lengkap = $1 WHERE id_user = $2`,
      [input.nama, user.id_user]
    );

    const ins = await client.query<{ id_mahasiswa: number }>(
      `INSERT INTO mahasiswa (id_user, npm, kelas) VALUES ($1, $2, $3) RETURNING id_mahasiswa`,
      [user.id_user, input.npm, input.kelas ?? null]
    );
    const idMahasiswa = ins.rows[0].id_mahasiswa;
    await client.query(
      `INSERT INTO data_akademik (id_mahasiswa, ipk, semester, sedang_cuti, memiliki_nilai_e, jumlah_magang_terpakai, is_filled, status_verifikasi)
       VALUES ($1, 3.50, 7, FALSE, FALSE, 0, FALSE, 'belum_diisi')
       ON CONFLICT (id_mahasiswa) DO NOTHING`,
      [idMahasiswa]
    );

    return {
      id_mahasiswa: idMahasiswa,
      nama: input.nama,
      npm: input.npm,
      kelas: input.kelas ?? null,
    };
  });
}

export async function completePendingMahasiswaRegistration(
  pending: PendingRegistrationPayload,
  rawInput: unknown
) {
  const input = identitasSchema.parse(rawInput);

  return withTransaction(async (client) => {
    const dupNpm = await client.query<{ id_user: number }>(
      `SELECT id_user FROM mahasiswa WHERE npm = $1`,
      [input.npm]
    );
    if (dupNpm.rows.length > 0) {
      throw new AppError(409, "NPM sudah terdaftar pada akun lain.");
    }

    const finalEmail =
      pending.auth_provider === "google"
        ? pending.email
        : input.email
        ? input.email.toLowerCase()
        : pending.email;

    const dupUsername = await client.query<{ id_user: number }>(
      `SELECT id_user FROM users WHERE LOWER(username) = LOWER($1)`,
      [pending.username]
    );
    if (dupUsername.rows.length > 0) {
      throw new AppError(
        409,
        "Username sudah terdaftar. Silakan login kembali."
      );
    }

    const dupEmail = await client.query<{ id_user: number }>(
      `SELECT id_user FROM users WHERE LOWER(email) = LOWER($1)`,
      [finalEmail]
    );
    if (dupEmail.rows.length > 0) {
      throw new AppError(409, "Email sudah terdaftar pada akun lain.");
    }

    const userIns = await client.query<{
      id_user: number;
      username: string;
      email: string;
      nama_lengkap: string;
      role: "mahasiswa";
    }>(
      `INSERT INTO users (username, email, password_hash, nama_lengkap, role, auth_provider, terakhir_login)
       VALUES ($1, $2, $3, $4, 'mahasiswa', $5, NOW())
       RETURNING id_user, username, email, nama_lengkap, role`,
      [pending.username, finalEmail, pending.password_hash, input.nama, pending.auth_provider ?? "local"]
    );
    const createdUser = userIns.rows[0];

    const mhsIns = await client.query<{ id_mahasiswa: number }>(
      `INSERT INTO mahasiswa (id_user, npm, kelas) VALUES ($1, $2, $3) RETURNING id_mahasiswa`,
      [createdUser.id_user, input.npm, input.kelas ?? null]
    );
    const idMahasiswa = mhsIns.rows[0].id_mahasiswa;

    await client.query(
      `INSERT INTO data_akademik (id_mahasiswa, ipk, semester, sedang_cuti, memiliki_nilai_e, jumlah_magang_terpakai, is_filled, status_verifikasi)
       VALUES ($1, 3.50, 7, FALSE, FALSE, 0, FALSE, 'belum_diisi')
       ON CONFLICT (id_mahasiswa) DO NOTHING`,
      [idMahasiswa]
    );

    const token = signToken({ id_user: createdUser.id_user, role: "mahasiswa" });
    const identitas = {
      id_mahasiswa: idMahasiswa,
      nama: input.nama,
      npm: input.npm,
      kelas: input.kelas ?? null,
    };

    return {
      token,
      identitas,
      user: {
        id_user: createdUser.id_user,
        username: createdUser.username,
        email: createdUser.email,
        nama_lengkap: createdUser.nama_lengkap,
        role: "mahasiswa" as const,
        frontendRole: toFrontendRole("mahasiswa"),
        foto_profil: null,
        id_mahasiswa: idMahasiswa,
        npm: input.npm,
        kelas: input.kelas ?? null,
        id_dosen: null,
        id_admin: null,
        identitas: {
          nama: input.nama,
          npm: input.npm,
          kelas: input.kelas ?? null,
        },
      },
    };
  });
}

type AkademikDbRow = {
  ipk: string;
  semester: number;
  sedang_cuti: boolean;
  memiliki_nilai_e: boolean;
  jumlah_magang_terpakai: number;
  is_filled: boolean;
  status_verifikasi: StatusVerifikasiAkademik;
  catatan_admin: string | null;
  tgl_verifikasi: string | null;
  id_periode_akademik: number | null;
};

async function getActivePeriodeId(): Promise<number | null> {
  const { rows } = await query<{ id_periode: number }>(
    `SELECT id_periode FROM periode_magang ORDER BY is_aktif DESC, id_periode DESC LIMIT 1`
  );
  return rows[0]?.id_periode ?? null;
}

export async function getDataAkademik(
  idMahasiswa: number,
  activePeriodeId?: number | null
): Promise<SyaratDetail> {
  const targetPeriodeId =
    activePeriodeId === undefined ? await getActivePeriodeId() : activePeriodeId;

  const { rows } = await query<AkademikDbRow>(
    `SELECT ipk, semester, sedang_cuti, memiliki_nilai_e, jumlah_magang_terpakai,
            is_filled, status_verifikasi, catatan_admin, tgl_verifikasi, id_periode_akademik
     FROM data_akademik WHERE id_mahasiswa = $1`,
    [idMahasiswa]
  );

  if (!rows[0]) {
    const ins = await query<AkademikDbRow>(
      `INSERT INTO data_akademik (id_mahasiswa, ipk, semester, sedang_cuti, memiliki_nilai_e, jumlah_magang_terpakai, is_filled, status_verifikasi)
       VALUES ($1, 3.50, 7, FALSE, FALSE, 0, FALSE, 'belum_diisi')
       RETURNING ipk, semester, sedang_cuti, memiliki_nilai_e, jumlah_magang_terpakai,
                 is_filled, status_verifikasi, catatan_admin, tgl_verifikasi, id_periode_akademik`,
      [idMahasiswa]
    );
    return evaluateAcademicEligibility({
      ...ins.rows[0],
      activePeriodeId: targetPeriodeId,
    });
  }

  return evaluateAcademicEligibility({
    ...rows[0],
    activePeriodeId: targetPeriodeId,
  });
}

export async function updateDataAkademik(
  idMahasiswa: number,
  rawInput: unknown,
  actorRole: "mahasiswa" | "admin" = "mahasiswa"
) {
  const input = akademikSchema.parse(rawInput);
  const activePeriodeId = await getActivePeriodeId();

  if (actorRole === "mahasiswa") {
    const { rows } = await query<AkademikDbRow>(
      `INSERT INTO data_akademik (
         id_mahasiswa, ipk, semester, sedang_cuti, memiliki_nilai_e, jumlah_magang_terpakai,
         is_filled, status_verifikasi, catatan_admin, verified_by_admin, tgl_verifikasi, id_periode_akademik, updated_at
       )
       VALUES ($1, $2, $3, $4, $5, 0, TRUE, 'menunggu_verifikasi', NULL, NULL, NULL, $6, NOW())
       ON CONFLICT (id_mahasiswa) DO UPDATE
       SET ipk = EXCLUDED.ipk,
           semester = EXCLUDED.semester,
           sedang_cuti = EXCLUDED.sedang_cuti,
           memiliki_nilai_e = EXCLUDED.memiliki_nilai_e,
           is_filled = TRUE,
           status_verifikasi = 'menunggu_verifikasi',
           catatan_admin = NULL,
           verified_by_admin = NULL,
           tgl_verifikasi = NULL,
           id_periode_akademik = EXCLUDED.id_periode_akademik,
           updated_at = NOW()
       RETURNING ipk, semester, sedang_cuti, memiliki_nilai_e, jumlah_magang_terpakai,
                 is_filled, status_verifikasi, catatan_admin, tgl_verifikasi, id_periode_akademik`,
      [idMahasiswa, input.ipk, input.semester, input.sedang_cuti, input.memiliki_nilai_e, activePeriodeId]
    );
    return evaluateAcademicEligibility({
      ...rows[0],
      activePeriodeId,
    });
  }

  const { rows } = await query<AkademikDbRow>(
    `INSERT INTO data_akademik (
       id_mahasiswa, ipk, semester, sedang_cuti, memiliki_nilai_e, jumlah_magang_terpakai,
       is_filled, status_verifikasi, id_periode_akademik, updated_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, TRUE, 'menunggu_verifikasi', $7, NOW())
     ON CONFLICT (id_mahasiswa) DO UPDATE
     SET ipk = EXCLUDED.ipk,
         semester = EXCLUDED.semester,
         sedang_cuti = EXCLUDED.sedang_cuti,
         memiliki_nilai_e = EXCLUDED.memiliki_nilai_e,
         jumlah_magang_terpakai = COALESCE($6, data_akademik.jumlah_magang_terpakai),
         is_filled = TRUE,
         id_periode_akademik = COALESCE(data_akademik.id_periode_akademik, $7),
         updated_at = NOW()
     RETURNING ipk, semester, sedang_cuti, memiliki_nilai_e, jumlah_magang_terpakai,
               is_filled, status_verifikasi, catatan_admin, tgl_verifikasi, id_periode_akademik`,
    [
      idMahasiswa,
      input.ipk,
      input.semester,
      input.sedang_cuti,
      input.memiliki_nilai_e,
      input.jumlah_magang_terpakai ?? null,
      activePeriodeId,
    ]
  );
  return evaluateAcademicEligibility({
    ...rows[0],
    activePeriodeId,
  });
}

export async function verifyDataAkademik(
  adminUser: SessionUser,
  idMahasiswa: number,
  rawInput: unknown,
  periodeId?: number | null
) {
  if (!adminUser.id_admin) {
    throw new AppError(403, "Profil admin tidak ditemukan.");
  }
  const input = akademikVerifikasiSchema.parse(rawInput);
  const catatan = input.catatan_admin?.trim() || null;

  if ((input.keputusan === "revisi" || input.keputusan === "ditolak") && !catatan) {
    throw new AppError(
      400,
      "Catatan verifikasi wajib diisi saat meminta revisi atau menolak data akademik."
    );
  }

  const targetPeriodeId = periodeId ?? (await getActivePeriodeId());
  const existing = await getDataAkademik(idMahasiswa, targetPeriodeId);
  if (!existing.is_filled) {
    throw new AppError(400, "Mahasiswa belum mengisi data kelayakan akademik.");
  }

  const { rows } = await query<AkademikDbRow>(
    `UPDATE data_akademik
     SET status_verifikasi = $1,
         catatan_admin = $2,
         verified_by_admin = $3,
         tgl_verifikasi = NOW(),
         id_periode_akademik = COALESCE(id_periode_akademik, $4),
         updated_at = NOW()
     WHERE id_mahasiswa = $5
     RETURNING ipk, semester, sedang_cuti, memiliki_nilai_e, jumlah_magang_terpakai,
               is_filled, status_verifikasi, catatan_admin, tgl_verifikasi, id_periode_akademik`,
    [
      input.keputusan,
      input.keputusan === "terverifikasi" ? null : catatan,
      adminUser.id_admin,
      targetPeriodeId,
      idMahasiswa,
    ]
  );

  return evaluateAcademicEligibility({
    ...rows[0],
    activePeriodeId: targetPeriodeId ?? rows[0].id_periode_akademik,
  });
}
