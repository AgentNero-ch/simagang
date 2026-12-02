import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { env } from "../config/env";
import { query } from "../db/pool";
import { AppError } from "../middleware/errors";
import { deliverBrandedEmail } from "./mailer";

type PasswordResetPayload = {
  purpose: "password_reset";
  id_user: number;
  fp: string;
};

const forgotPasswordSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, "Masukkan username atau email terdaftar.")
    .max(100),
});

const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(10, "Token atur ulang tidak valid."),
    new_password: z
      .string()
      .min(6, "Kata sandi baru minimal 6 karakter.")
      .max(100),
    confirm_password: z
      .string()
      .min(1, "Konfirmasi kata sandi wajib diisi."),
  })
  .refine((d) => d.new_password === d.confirm_password, {
    message: "Konfirmasi kata sandi tidak cocok.",
    path: ["confirm_password"],
  });

function passwordHashFingerprint(passwordHash: string): string {
  return crypto.createHash("sha256").update(passwordHash).digest("hex").slice(0, 24);
}

export function signPasswordResetToken(idUser: number, currentPasswordHash: string): string {
  const payload: PasswordResetPayload = {
    purpose: "password_reset",
    id_user: idUser,
    fp: passwordHashFingerprint(currentPasswordHash),
  };
  return jwt.sign(payload, env.jwtSecret, { expiresIn: "15m" });
}

function verifyPasswordResetToken(token: string): PasswordResetPayload | null {
  try {
    const decoded = jwt.verify(token, env.jwtSecret) as Partial<PasswordResetPayload>;
    if (
      !decoded ||
      decoded.purpose !== "password_reset" ||
      typeof decoded.id_user !== "number" ||
      typeof decoded.fp !== "string" ||
      !decoded.fp
    ) {
      return null;
    }
    return {
      purpose: "password_reset",
      id_user: decoded.id_user,
      fp: decoded.fp,
    };
  } catch {
    return null;
  }
}

function maskEmail(email: string): string {
  const [local = "", domain = ""] = email.split("@");
  if (!domain) return "***";
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}***@${domain}`;
}

export async function requestPasswordReset(rawInput: unknown) {
  const { identifier } = forgotPasswordSchema.parse(rawInput);
  const idLower = identifier.toLowerCase();

  const { rows } = await query<{
    id_user: number;
    username: string;
    email: string;
    password_hash: string;
    nama_lengkap: string;
    auth_provider: string;
    is_aktif: boolean;
  }>(
    `SELECT id_user, username, email, password_hash, nama_lengkap, auth_provider, is_aktif
     FROM users
     WHERE LOWER(username) = $1 OR LOWER(email) = $1
     LIMIT 1`,
    [idLower]
  );

  const user = rows[0];
  if (!user) {
    throw new AppError(404, "Username atau email tersebut tidak terdaftar di SiMagang.");
  }

  if (!user.is_aktif) {
    throw new AppError(403, "Akun tersebut sedang dinonaktifkan. Hubungi Admin Prodi Sistem Informasi.");
  }

  if (user.auth_provider === "google") {
    return {
      ok: true,
      isGoogleAccount: true,
      message:
        "Akun ini terdaftar menggunakan Google. Silakan langsung masuk melalui tombol Masuk dengan akun Google tanpa perlu mengatur ulang kata sandi.",
    };
  }

  const token = signPasswordResetToken(user.id_user, user.password_hash);
  const resetUrl = `${env.appUrl.replace(/\/+$/, "")}/reset-password?token=${encodeURIComponent(token)}`;
  const sendRes = await deliverBrandedEmail({
    idUser: user.id_user,
    emailTujuan: user.email,
    namaPenerima: user.nama_lengkap || user.username,
    subjek: "Atur Ulang Kata Sandi Akun SiMagang",
    badgeLabel: "ATUR ULANG SANDI",
    headline: "Permintaan Atur Ulang Kata Sandi",
    pesan:
      "Kami menerima permintaan untuk mengatur ulang kata sandi akun SiMagang Anda. Klik tombol di bawah untuk membuat kata sandi baru. Tautan ini hanya berlaku selama 15 menit dan otomatis hangus setelah digunakan.",
    catatan:
      "Jika Anda tidak pernah meminta atur ulang kata sandi, abaikan email ini. Kata sandi Anda saat ini tidak akan berubah.",
    catatanTone: "info",
    ctaLabel: "Atur Ulang Kata Sandi",
    actionUrl: resetUrl,
    linkHintText:
      "Jika tombol tidak berfungsi, salin dan buka tautan berikut di browser (berlaku 15 menit):",
    plainLinkLead:
      "Buka tautan berikut untuk mengatur ulang kata sandi Anda (berlaku 15 menit):",
  });

  const isLocalSmtp =
    env.smtpHost === "127.0.0.1" || env.smtpHost.toLowerCase() === "localhost";
  if (!isLocalSmtp && sendRes.statusKirim === "gagal") {
    throw new AppError(
      502,
      "Gagal mengirim email atur ulang kata sandi. Coba beberapa saat lagi atau hubungi admin prodi."
    );
  }

  return {
    ok: true,
    isGoogleAccount: false,
    message: `Tautan atur ulang kata sandi telah dikirim ke email ${maskEmail(user.email)} (berlaku 15 menit). Silakan periksa kotak masuk atau folder spam Anda.`,
  };
}

async function resolveValidResetUser(token: string) {
  const payload = verifyPasswordResetToken(token);
  if (!payload) {
    throw new AppError(
      400,
      "Tautan atur ulang kata sandi tidak valid, sudah kedaluwarsa, atau sudah pernah digunakan."
    );
  }

  const { rows } = await query<{
    id_user: number;
    username: string;
    email: string;
    password_hash: string;
    auth_provider: string;
    is_aktif: boolean;
  }>(
    `SELECT id_user, username, email, password_hash, auth_provider, is_aktif
     FROM users
     WHERE id_user = $1
     LIMIT 1`,
    [payload.id_user]
  );

  const user = rows[0];
  if (
    !user ||
    !user.is_aktif ||
    user.auth_provider !== "local" ||
    passwordHashFingerprint(user.password_hash) !== payload.fp
  ) {
    throw new AppError(
      400,
      "Tautan atur ulang kata sandi tidak valid, sudah kedaluwarsa, atau sudah pernah digunakan."
    );
  }

  return user;
}

export async function verifyResetTokenState(token: string) {
  const user = await resolveValidResetUser(token);
  return {
    ok: true,
    username: user.username,
    maskedEmail: maskEmail(user.email),
  };
}

export async function resetPasswordWithToken(rawInput: unknown) {
  const { token, new_password } = resetPasswordSchema.parse(rawInput);
  const user = await resolveValidResetUser(token);

  const newHash = await bcrypt.hash(new_password, 10);
  await query(`UPDATE users SET password_hash = $1 WHERE id_user = $2`, [
    newHash,
    user.id_user,
  ]);

  return {
    ok: true,
    message:
      "Kata sandi berhasil diperbarui. Silakan masuk menggunakan kata sandi baru Anda.",
  };
}
