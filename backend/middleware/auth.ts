import jwt from "jsonwebtoken";
import { NextRequest } from "next/server";
import { env } from "../config/env";
import { query } from "../db/pool";
import { AppError } from "./errors";

export type DbRole = "mahasiswa" | "admin" | "dosen_pendamping";
export type FrontendRole = "mahasiswa" | "admin" | "dosen";

export type TokenPayload = {
  id_user: number;
  role: DbRole;
  provider?: "local" | "google";
};

export type PendingRegistrationPayload = {
  pending: true;
  role: "mahasiswa";
  username: string;
  email: string;
  password_hash: string;
  nama_lengkap?: string;
  auth_provider?: "local" | "google";
  email_from_login?: boolean;
};

export type MagicLinkPayload = {
  purpose: "magic_link";
  id_user: number;
  target: string;
};

export type SessionUser = {
  id_user: number;
  username: string;
  email: string;
  nama_lengkap: string;
  role: DbRole;
  frontendRole: FrontendRole;
  auth_provider: "local" | "google";
  is_aktif: boolean;
  foto_profil: string | null;
  id_mahasiswa: number | null;
  npm: string | null;
  kelas: string | null;
  id_dosen: number | null;
  nip: string | null;
  id_admin: number | null;
  jabatan: string | null;
};

export const COOKIE_NAME = "simagang_token";

export function toFrontendRole(role: DbRole): FrontendRole {
  return role === "dosen_pendamping" ? "dosen" : role;
}

export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, env.jwtSecret, { expiresIn: "7d" });
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    const decoded = jwt.verify(token, env.jwtSecret) as TokenPayload & { pending?: boolean };
    if (!decoded || decoded.pending || typeof decoded.id_user !== "number") return null;
    return decoded;
  } catch {
    return null;
  }
}

export function signPendingToken(payload: PendingRegistrationPayload): string {
  return jwt.sign(payload, env.jwtSecret, { expiresIn: "30m" });
}

export function verifyPendingToken(token: string): PendingRegistrationPayload | null {
  try {
    const decoded = jwt.verify(token, env.jwtSecret) as Partial<PendingRegistrationPayload>;
    if (
      !decoded ||
      decoded.pending !== true ||
      decoded.role !== "mahasiswa" ||
      typeof decoded.username !== "string" ||
      typeof decoded.email !== "string" ||
      typeof decoded.password_hash !== "string"
    ) {
      return null;
    }
    return {
      pending: true,
      role: "mahasiswa",
      username: decoded.username,
      email: decoded.email,
      password_hash: decoded.password_hash,
      ...(typeof decoded.nama_lengkap === "string"
        ? { nama_lengkap: decoded.nama_lengkap }
        : {}),
      ...(decoded.auth_provider === "google" || decoded.auth_provider === "local"
        ? { auth_provider: decoded.auth_provider }
        : {}),
      ...(typeof decoded.email_from_login === "boolean"
        ? { email_from_login: decoded.email_from_login }
        : {}),
    };
  } catch {
    return null;
  }
}

export function getPendingRegistration(req: NextRequest): PendingRegistrationPayload | null {
  const token = req.cookies.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyPendingToken(token);
}

export function isSafeInternalPath(path: string): boolean {
  const trimmed = path.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return false;
  if (trimmed.includes("..") || trimmed.includes("\\")) return false;
  if (/^\/?(https?:|javascript:|data:)/i.test(trimmed)) return false;
  return true;
}

export function signMagicLinkToken(idUser: number, targetPath: string): string {
  const safeTarget = isSafeInternalPath(targetPath)
    ? targetPath.trim()
    : "/mahasiswa/dashboard";
  const payload: MagicLinkPayload = {
    purpose: "magic_link",
    id_user: idUser,
    target: safeTarget,
  };
  return jwt.sign(payload, env.jwtSecret, { expiresIn: "7d" });
}

export function verifyMagicLinkToken(token: string): MagicLinkPayload | null {
  try {
    const decoded = jwt.verify(token, env.jwtSecret) as Partial<MagicLinkPayload>;
    if (
      !decoded ||
      decoded.purpose !== "magic_link" ||
      typeof decoded.id_user !== "number" ||
      typeof decoded.target !== "string" ||
      !isSafeInternalPath(decoded.target)
    ) {
      return null;
    }
    return {
      purpose: "magic_link",
      id_user: decoded.id_user,
      target: decoded.target,
    };
  } catch {
    return null;
  }
}

export function cookieOptions(maxAge = 60 * 60 * 24 * 7) {
  return {
    name: COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: env.isProd,
    maxAge,
  };
}

export async function getSessionUser(
  req: NextRequest
): Promise<SessionUser | null> {
  const token = req.cookies.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const payload = verifyToken(token);
  if (!payload) return null;

  const { rows } = await query<{
    id_user: number;
    username: string;
    email: string;
    nama_lengkap: string;
    role: DbRole;
    auth_provider: string;
    is_aktif: boolean;
    foto_profil: string | null;
    id_mahasiswa: number | null;
    npm: string | null;
    kelas: string | null;
    id_dosen: number | null;
    nip: string | null;
    id_admin: number | null;
    jabatan: string | null;
  }>(
    `SELECT u.id_user, u.username, u.email, u.nama_lengkap, u.role, u.auth_provider, u.is_aktif, u.foto_profil,
            m.id_mahasiswa, m.npm, m.kelas,
            d.id_dosen, d.nip,
            a.id_admin, a.jabatan
     FROM users u
     LEFT JOIN mahasiswa m ON m.id_user = u.id_user
     LEFT JOIN dosen_pendamping d ON d.id_user = u.id_user
     LEFT JOIN admin a ON a.id_user = u.id_user
     WHERE u.id_user = $1`,
    [payload.id_user]
  );

  const u = rows[0];
  if (!u || !u.is_aktif) return null;

  return {
    ...u,
    frontendRole: toFrontendRole(u.role),
    auth_provider:
      payload.provider === "google" || u.auth_provider === "google"
        ? "google"
        : "local",
  };
}

export async function requireAuth(req: NextRequest): Promise<SessionUser> {
  const user = await getSessionUser(req);
  if (!user) {
    throw new AppError(401, "Sesi tidak valid atau belum login.");
  }
  return user;
}

export async function requireRole(
  req: NextRequest,
  roles: DbRole[]
): Promise<SessionUser> {
  const user = await requireAuth(req);
  if (!roles.includes(user.role)) {
    throw new AppError(403, "Anda tidak memiliki hak akses untuk fitur ini.");
  }
  return user;
}
