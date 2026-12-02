"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "./api";

const USER_KEY = "simagang:user";
const ROLE_KEY = "simagang:role";
const SESSION_EVT = "simagang:session-change";
const idKey = (id: string) => `simagang:identitas:${id.toLowerCase()}`;

export type Role = "mahasiswa" | "admin" | "dosen";
export type Identitas = { nama: string; npm: string; kelas?: string | null; email?: string };

export type SessionUserClient = {
  id_user: number;
  username: string;
  email: string;
  nama_lengkap: string;
  role: "mahasiswa" | "admin" | "dosen_pendamping";
  frontendRole: Role;
  auth_provider?: "local" | "google";
  id_mahasiswa: number | null;
  npm: string | null;
  kelas: string | null;
  id_dosen: number | null;
  id_admin: number | null;
  foto_profil?: string | null;
  identitas: Identitas | null;
};

const ME_CACHE_MS = 5000;
let cachedUser: SessionUserClient | null = null;
let hasFetchedMe = false;
let lastFetchedAt = 0;
let inflightMe: Promise<SessionUserClient | null> | null = null;

export function cacheSessionUser(u: SessionUserClient | null) {
  cachedUser = u;
  hasFetchedMe = true;
  lastFetchedAt = Date.now();
  try {
    if (u) {
      localStorage.setItem(USER_KEY, u.username.toLowerCase());
      localStorage.setItem(ROLE_KEY, u.frontendRole);
      if (u.identitas) {
        localStorage.setItem(idKey(u.username), JSON.stringify(u.identitas));
      }
    } else {
      localStorage.removeItem(USER_KEY);
      localStorage.removeItem(ROLE_KEY);
    }
    window.dispatchEvent(new Event(SESSION_EVT));
  } catch {}
}

export const setSession = (id: string, role: Role) => {
  try {
    localStorage.setItem(USER_KEY, id.toLowerCase());
    localStorage.setItem(ROLE_KEY, role);
    window.dispatchEvent(new Event(SESSION_EVT));
  } catch {}
};

export const clearCurrentUser = () => {
  let hadSession = cachedUser !== null;
  try {
    if (localStorage.getItem(USER_KEY)) hadSession = true;
  } catch {}

  cachedUser = null;
  hasFetchedMe = false;
  lastFetchedAt = 0;
  try {
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(ROLE_KEY);
    window.dispatchEvent(new Event(SESSION_EVT));
  } catch {}
  if (hadSession && typeof window !== "undefined") {
    fetch("/api/auth/logout", { method: "POST", credentials: "include" }).catch(
      () => {}
    );
  }
};

export async function logoutSession() {
  await fetch("/api/auth/logout", {
    method: "POST",
    credentials: "include",
  }).catch(() => {});

  cachedUser = null;
  hasFetchedMe = false;
  lastFetchedAt = 0;
  try {
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(ROLE_KEY);
    window.dispatchEvent(new Event(SESSION_EVT));
  } catch {}
}

export const getCurrentUser = (): string | null => {
  if (cachedUser) return cachedUser.username.toLowerCase();
  try {
    return localStorage.getItem(USER_KEY);
  } catch {
    return null;
  }
};

export const getRole = (): Role | null => {
  if (cachedUser) return cachedUser.frontendRole;
  try {
    return localStorage.getItem(ROLE_KEY) as Role | null;
  } catch {
    return null;
  }
};

export const getIdentitas = (id: string | null): Identitas | null => {
  if (cachedUser?.identitas) return cachedUser.identitas;
  if (!id) return null;
  try {
    const raw = localStorage.getItem(idKey(id));
    return raw ? (JSON.parse(raw) as Identitas) : null;
  } catch {
    return null;
  }
};

export const saveIdentitas = async (id: string, data: Identitas) => {
  const res = await apiFetch<{
    ok: boolean;
    identitas: Identitas;
    user?: SessionUserClient;
  }>("/api/mahasiswa/identitas", {
    method: "POST",
    body: JSON.stringify(data),
  });
  if (res.user) {
    cacheSessionUser(res.user);
    return res.identitas;
  }
  if (cachedUser) {
    cachedUser = {
      ...cachedUser,
      nama_lengkap: res.identitas.nama,
      npm: res.identitas.npm,
      kelas: res.identitas.kelas ?? cachedUser.kelas,
      identitas: res.identitas,
    };
  }
  hasFetchedMe = true;
  lastFetchedAt = Date.now();
  try {
    localStorage.setItem(idKey(id), JSON.stringify(res.identitas));
    window.dispatchEvent(new Event(SESSION_EVT));
  } catch {}
  return res.identitas;
};

export async function fetchMe(force = false): Promise<SessionUserClient | null> {
  if (!force && hasFetchedMe && Date.now() - lastFetchedAt < ME_CACHE_MS) {
    return cachedUser;
  }
  if (inflightMe) {
    return inflightMe;
  }

  inflightMe = (async () => {
    try {
      const res = await fetch("/api/auth/me", {
        credentials: "include",
        cache: "no-store",
      });
      if (!res.ok) {
        cacheSessionUser(null);
        return null;
      }
      const data = await res.json();
      if (data?.authenticated && data.user) {
        const user = data.user as SessionUserClient;
        cacheSessionUser(user);
        return user;
      }
      cacheSessionUser(null);
      return null;
    } catch {
      return cachedUser;
    } finally {
      inflightMe = null;
    }
  })();

  return inflightMe;
}

export const refreshSessionUser = () => fetchMe(true);

export function useSessionUser() {
  const [user, setUser] = useState<SessionUserClient | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    const onSessionChange = () => {
      if (!active) return;
      setUser(cachedUser);
      setReady(true);
    };

    window.addEventListener(SESSION_EVT, onSessionChange);

    if (hasFetchedMe && Date.now() - lastFetchedAt < ME_CACHE_MS) {
      setUser(cachedUser);
      setReady(true);
    } else {
      fetchMe().then((u) => {
        if (!active) return;
        setUser(u);
        setReady(true);
      });
    }

    return () => {
      active = false;
      window.removeEventListener(SESSION_EVT, onSessionChange);
    };
  }, []);

  return { user, ready };
}

/** Identitas mahasiswa yang sedang login (null sebelum terbaca / belum registrasi). */
export function useIdentitas() {
  const [identitas, setIdentitas] = useState<Identitas | null>(null);

  useEffect(() => {
    let active = true;
    const onSessionChange = () => {
      if (!active) return;
      setIdentitas(cachedUser?.identitas ?? null);
    };

    window.addEventListener(SESSION_EVT, onSessionChange);

    if (hasFetchedMe && Date.now() - lastFetchedAt < ME_CACHE_MS) {
      setIdentitas(cachedUser?.identitas ?? null);
    } else {
      fetchMe().then((u) => {
        if (!active) return;
        setIdentitas(u?.identitas ?? null);
      });
    }

    return () => {
      active = false;
      window.removeEventListener(SESSION_EVT, onSessionChange);
    };
  }, []);

  return identitas;
}
