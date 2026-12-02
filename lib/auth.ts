"use client";

import { apiFetch } from "./api";
import { cacheSessionUser, Role, SessionUserClient } from "./session";

export const ADMIN_AKUN = [
  { email: "admin.simagang@gmail.com", password: "", nama: "Admin Prodi" },
];

export type AuthResult =
  | { ok: true; role: Role; id: string; redirect: string; user: SessionUserClient }
  | { ok: false; error: string };

export const isReserved = (_v?: string) => false;

export async function authenticate(
  identifier: string,
  password: string
): Promise<AuthResult> {
  const id = identifier.trim();
  if (!id) return { ok: false, error: "Username atau email wajib diisi." };
  if (!password) return { ok: false, error: "Kata sandi tidak boleh kosong." };

  try {
    const res = await apiFetch<{
      ok: boolean;
      user: SessionUserClient;
      role: Role;
      id: string;
      redirect: string;
    }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ identifier: id, password }),
    });
    cacheSessionUser(res.user);
    return {
      ok: true,
      role: res.role,
      id: res.id,
      redirect: res.redirect,
      user: res.user,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal masuk ke sistem.";
    return { ok: false, error: message };
  }
}
