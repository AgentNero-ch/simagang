import bcrypt from "bcryptjs";
import { query } from "../db/pool";
import { AppError } from "../middleware/errors";
import { SessionUser } from "../middleware/auth";
import { changePasswordSchema, updateEmailSchema } from "../validators/schemas";
import { getDataAkademik } from "./mahasiswa.service";
import { readStoredFile, saveUploadedFile } from "./storage.service";

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

export function toProfilePhotoUrl(pathFile: string | null | undefined): string | null {
  return pathFile ? `/api/profile/photo?v=${encodeURIComponent(pathFile)}` : null;
}

export async function getUserProfile(user: SessionUser) {
  const { rows } = await query<{
    id_user: number;
    username: string;
    email: string;
    nama_lengkap: string;
    role: string;
    auth_provider: string;
    foto_profil: string | null;
    npm: string | null;
    kelas: string | null;
  }>(
    `SELECT u.id_user, u.username, u.email, u.nama_lengkap, u.role, u.auth_provider, u.foto_profil,
            m.npm, m.kelas
     FROM users u
     LEFT JOIN mahasiswa m ON m.id_user = u.id_user
     WHERE u.id_user = $1`,
    [user.id_user]
  );

  const row = rows[0];
  if (!row) {
    throw new AppError(404, "Profil pengguna tidak ditemukan.");
  }

  const akademik = user.id_mahasiswa
    ? await getDataAkademik(user.id_mahasiswa)
    : null;

  return {
    id_user: row.id_user,
    username: row.username,
    email: row.email,
    nama_lengkap: row.nama_lengkap,
    role: row.role,
    auth_provider:
      user.auth_provider === "google" || row.auth_provider === "google"
        ? "google"
        : "local",
    npm: row.npm,
    kelas: row.kelas,
    foto_profil: toProfilePhotoUrl(row.foto_profil),
    akademik,
  };
}

export async function changeUserPassword(user: SessionUser, rawInput: unknown) {
  const input = changePasswordSchema.parse(rawInput);

  const { rows } = await query<{ password_hash: string; auth_provider: string }>(
    `SELECT password_hash, auth_provider FROM users WHERE id_user = $1`,
    [user.id_user]
  );
  if (!rows[0]) {
    throw new AppError(404, "Pengguna tidak ditemukan.");
  }
  if (user.auth_provider === "google" || rows[0].auth_provider === "google") {
    throw new AppError(
      400,
      "Akun ini masuk menggunakan Google. Pengelolaan kata sandi dilakukan melalui Akun Google Anda."
    );
  }

  const validOld = await bcrypt.compare(input.password_lama, rows[0].password_hash);
  if (!validOld) {
    throw new AppError(400, "Kata sandi lama tidak sesuai.");
  }

  const nextHash = await bcrypt.hash(input.password_baru, 10);
  await query(`UPDATE users SET password_hash = $1 WHERE id_user = $2`, [
    nextHash,
    user.id_user,
  ]);

  return { ok: true };
}

export async function updateUserEmail(user: SessionUser, rawInput: unknown) {
  const input = updateEmailSchema.parse(rawInput);

  const { rows } = await query<{ auth_provider: string; email: string }>(
    `SELECT auth_provider, email FROM users WHERE id_user = $1`,
    [user.id_user]
  );
  if (!rows[0]) {
    throw new AppError(404, "Pengguna tidak ditemukan.");
  }
  if (user.auth_provider === "google" || rows[0].auth_provider === "google") {
    throw new AppError(
      400,
      "Email akun Google mengikuti Akun Google Anda dan tidak dapat diubah di sini."
    );
  }

  const nextEmail = input.email.toLowerCase();
  const dup = await query<{ id_user: number }>(
    `SELECT id_user FROM users WHERE LOWER(email) = $1 AND id_user <> $2`,
    [nextEmail, user.id_user]
  );
  if (dup.rows.length > 0) {
    throw new AppError(409, "Email sudah digunakan oleh akun lain.");
  }

  await query(`UPDATE users SET email = $1 WHERE id_user = $2`, [
    nextEmail,
    user.id_user,
  ]);

  return { ok: true, email: nextEmail };
}

export async function uploadUserProfilePhoto(user: SessionUser, file: File) {
  const saved = await saveUploadedFile(
    file,
    `avatar/${user.id_user}`,
    ["jpg", "jpeg", "png", "webp"],
    MAX_PHOTO_BYTES
  );

  await query(`UPDATE users SET foto_profil = $1 WHERE id_user = $2`, [
    saved.pathFile,
    user.id_user,
  ]);

  return {
    ok: true,
    foto_profil: toProfilePhotoUrl(saved.pathFile),
  };
}

export async function deleteUserProfilePhoto(user: SessionUser) {
  await query(`UPDATE users SET foto_profil = NULL WHERE id_user = $1`, [
    user.id_user,
  ]);
  return { ok: true, foto_profil: null };
}

export function getUserProfilePhotoFile(user: SessionUser) {
  if (!user.foto_profil) {
    throw new AppError(404, "Foto profil belum diatur.");
  }
  return readStoredFile(user.foto_profil);
}
