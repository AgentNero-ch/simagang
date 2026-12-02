"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "./api";
import { useSessionUser } from "./session";

export type ReviewStatus = "Menunggu Review" | "Disetujui" | "Revisi";
export type Review = {
  id: string;
  jenis: "logbook" | "laporan";
  owner: string;
  nama: string;
  npm: string;
  judul: string;
  mitra: string;
  posisi?: string;
  dosen: string;
  berkas: string;
  ukuran: string;
  tanggal: string;
  status: ReviewStatus;
  feedback: string;
  feedbackOleh: string;
  feedbackTanggal: string;
  downloadUrl?: string;
  file_signed?: string | null;
};

const EVT = "simagang:reviews-refresh";

export const DEMO_MAHASISWA = "rahma.daniati";
export const DEFAULT_DOSEN = "Dr. Ir. Hendra Wijaya, M.T.";

export const today = () =>
  new Date().toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export function useReviews(jenis: Review["jenis"]) {
  const [items, setItems] = useState<Review[]>([]);
  const [ready, setReady] = useState(false);

  const endpoint = jenis === "logbook" ? "/api/logbook" : "/api/laporan-akhir";

  const refresh = useCallback(async () => {
    try {
      const res = await apiFetch<{ items: Review[] }>(endpoint);
      setItems(res.items);
    } catch {
      // ignore when not logged in
    } finally {
      setReady(true);
    }
  }, [endpoint]);

  useEffect(() => {
    refresh();
    const h = (e: Event) => {
      if ((e as CustomEvent).detail === jenis) refresh();
    };
    window.addEventListener(EVT, h);
    return () => window.removeEventListener(EVT, h);
  }, [jenis, refresh]);

  const add = async (r: {
    judul: string;
    file: File;
    owner?: string;
    nama?: string;
    npm?: string;
    mitra?: string;
    berkas?: string;
    ukuran?: string;
  }) => {
    const fd = new FormData();
    if (jenis === "logbook") {
      fd.append("periode_logbook", r.judul);
    } else {
      fd.append("judul_laporan", r.judul);
    }
    fd.append("file", r.file);

    await apiFetch(endpoint, { method: "POST", body: fd });
    window.dispatchEvent(new CustomEvent(EVT, { detail: jenis }));
    await refresh();
  };

  const review = async (
    id: string,
    status: ReviewStatus,
    feedback: string,
    _oleh?: string
  ) => {
    const dbStatus = status === "Disetujui" ? "disetujui" : "revisi";
    await apiFetch(`${endpoint}/${id}/review`, {
      method: "PATCH",
      body: JSON.stringify({ status: dbStatus, catatan: feedback.trim() }),
    });
    window.dispatchEvent(new CustomEvent(EVT, { detail: jenis }));
    await refresh();
  };

  return { items, add, review, ready, refresh };
}

/** Nama dosen yang sedang login (untuk tanda tangan feedback). */
export function useDosenName() {
  const { user } = useSessionUser();
  return user?.nama_lengkap || "Dosen Pendamping";
}

export const fmtSize = (b: number) =>
  b >= 1024 * 1024
    ? `${(b / 1024 / 1024).toFixed(1).replace(".", ",")} MB`
    : `${Math.max(1, Math.round(b / 1024))} KB`;
