import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { query } from "../db/pool";
import { AppError } from "../middleware/errors";
import {
  DbRole,
  signPendingToken,
  signToken,
  toFrontendRole,
} from "../middleware/auth";
import { loginSchema } from "../validators/schemas";
import { isKelasTingkatEligible, KELAS_ERROR_MSG } from "../config/constants";

export async function loginUser(rawInput: unknown) {
  const { identifier, password } = loginSchema.parse(rawInput);
  const idLower = identifier.toLowerCase();

  const { rows } = await query<{
    id_user: number;
    username: string;
    email: string;
    password_hash: string;
    nama_lengkap: string;
    role: DbRole;
    auth_provider: string;
    is_aktif: boolean;
    foto_profil: string | null;
    id_mahasiswa: number | null;
    npm: string | null;
    kelas: string | null;
    id_dosen: number | null;
    id_admin: number | null;
  }>(
    `SELECT u.id_user, u.username, u.email, u.password_hash, u.nama_lengkap, u.role, u.auth_provider, u.is_aktif, u.foto_profil,
            m.id_mahasiswa, m.npm, m.kelas,
            d.id_dosen, a.id_admin
     FROM users u
     LEFT JOIN mahasiswa m ON m.id_user = u.id_user
     LEFT JOIN dosen_pendamping d ON d.id_user = u.id_user
     LEFT JOIN admin a ON a.id_user = u.id_user
     WHERE LOWER(u.username) = $1 OR LOWER(u.email) = $1
     LIMIT 1`,
    [idLower]
  );

  const user = rows[0];

  if (!user) {
    // Pengguna baru: JANGAN simpan ke database sebelum mengisi & memvalidasi Nama + NPM (101/111)
    const rawUsername = idLower.includes("@") ? idLower.split("@")[0] : idLower;
    const usernameValue = rawUsername.replace(/[^a-z0-9._-]/g, "").slice(0, 50);
    if (!usernameValue) {
      throw new AppError(400, "Username tidak valid.");
    }
    const hasEmailInput = idLower.includes("@");
    const emailValue = hasEmailInput
      ? idLower.slice(0, 80)
      : `${usernameValue}@student.gunadarma.ac.id`.slice(0, 80);

    const passwordHash = await bcrypt.hash(password, 10);
    const pendingToken = signPendingToken({
      pending: true,
      role: "mahasiswa",
      username: usernameValue,
      email: emailValue,
      password_hash: passwordHash,
      auth_provider: "local",
      email_from_login: hasEmailInput,
    });

    return {
      token: pendingToken,
      isPending: true,
      user: {
        id_user: 0,
        username: usernameValue,
        email: hasEmailInput ? emailValue : "",
        nama_lengkap: "",
        role: "mahasiswa" as DbRole,
        frontendRole: toFrontendRole("mahasiswa"),
        auth_provider: "local" as const,
        foto_profil: null,
        id_mahasiswa: null,
        npm: null,
        kelas: null,
        id_dosen: null,
        id_admin: null,
        identitas: null,
      },
      redirect: "/mahasiswa/identitas",
    };
  }

  if (user.auth_provider === "google") {
    throw new AppError(
      401,
      "Akun ini terdaftar menggunakan Google. Silakan masuk melalui tombol Masuk dengan akun Google."
    );
  }
  const match = await bcrypt.compare(password, user.password_hash);
  if (!match) {
    throw new AppError(401, "Kata sandi salah.");
  }
  if (!user.is_aktif) {
    throw new AppError(403, "Akun dinonaktifkan. Hubungi admin.");
  }
  if (
    user.role === "mahasiswa" &&
    user.id_mahasiswa &&
    user.kelas &&
    !isKelasTingkatEligible(user.kelas)
  ) {
    throw new AppError(403, KELAS_ERROR_MSG);
  }
  await query(`UPDATE users SET terakhir_login = NOW() WHERE id_user = $1`, [
    user.id_user,
  ]);

  const token = signToken({ id_user: user.id_user, role: user.role });
  const frontendRole = toFrontendRole(user.role);

  let redirect = "/mahasiswa";
  if (user.role === "admin") redirect = "/admin";
  else if (user.role === "dosen_pendamping") redirect = "/dosen";
  else if (!user.id_mahasiswa || !user.npm) redirect = "/mahasiswa/identitas";

  return {
    token,
    isPending: false,
    user: {
      id_user: user.id_user,
      username: user.username,
      email: user.email,
      nama_lengkap: user.nama_lengkap,
      role: user.role,
      frontendRole,
      foto_profil: user.foto_profil
        ? `/api/profile/photo?v=${encodeURIComponent(user.foto_profil)}`
        : null,
      id_mahasiswa: user.id_mahasiswa,
      npm: user.npm,
      kelas: user.kelas,
      id_dosen: user.id_dosen,
      id_admin: user.id_admin,
      identitas:
        user.npm && user.nama_lengkap
          ? { nama: user.nama_lengkap, npm: user.npm, kelas: user.kelas }
          : null,
    },
    redirect,
  };
}

export async function loginWithGoogle(profile: { email: string; name?: string }) {
  const emailLower = profile.email.trim().toLowerCase();
  if (!emailLower) {
    throw new AppError(400, "Email akun Google tidak tersedia.");
  }

  const { rows } = await query<{
    id_user: number;
    role: DbRole;
    is_aktif: boolean;
    id_mahasiswa: number | null;
    npm: string | null;
    kelas: string | null;
  }>(
    `SELECT u.id_user, u.role, u.is_aktif, m.id_mahasiswa, m.npm, m.kelas
     FROM users u
     LEFT JOIN mahasiswa m ON m.id_user = u.id_user
     WHERE LOWER(u.email) = $1
     LIMIT 1`,
    [emailLower]
  );

  const user = rows[0];
  if (user) {
    if (!user.is_aktif) {
      throw new AppError(403, "Akun dinonaktifkan. Hubungi admin.");
    }
    if (
      user.role === "mahasiswa" &&
      user.id_mahasiswa &&
      user.kelas &&
      !isKelasTingkatEligible(user.kelas)
    ) {
      throw new AppError(403, KELAS_ERROR_MSG);
    }
    await query(`UPDATE users SET terakhir_login = NOW() WHERE id_user = $1`, [
      user.id_user,
    ]);
    const token = signToken({
      id_user: user.id_user,
      role: user.role,
      provider: "google",
    });
    let redirect = "/mahasiswa";
    if (user.role === "admin") redirect = "/admin";
    else if (user.role === "dosen_pendamping") redirect = "/dosen";
    else if (!user.id_mahasiswa || !user.npm) redirect = "/mahasiswa/identitas";

    return { token, isPending: false, redirect };
  }

  const baseRaw = emailLower.split("@")[0] ?? "mhs";
  let usernameValue = baseRaw.replace(/[^a-z0-9._-]/g, "").slice(0, 40) || "mhs";
  const dup = await query<{ id_user: number }>(
    `SELECT id_user FROM users WHERE LOWER(username) = LOWER($1) LIMIT 1`,
    [usernameValue]
  );
  if (dup.rows.length > 0) {
    usernameValue = `${usernameValue.slice(0, 35)}_${crypto.randomBytes(2).toString("hex")}`;
  }

  const randomSecret = crypto.randomBytes(24).toString("hex");
  const passwordHash = await bcrypt.hash(randomSecret, 10);
  const pendingToken = signPendingToken({
    pending: true,
    role: "mahasiswa",
    username: usernameValue,
    email: emailLower.slice(0, 80),
    password_hash: passwordHash,
    nama_lengkap: (profile.name ?? "").trim().slice(0, 80),
    auth_provider: "google",
    email_from_login: true,
  });

  return {
    token: pendingToken,
    isPending: true,
    redirect: "/mahasiswa/identitas",
  };
}
