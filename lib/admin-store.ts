"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "./api";

const STORE_EVT = "simagang:api-refresh";
const notifyRefresh = (topic: string) => {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(STORE_EVT, { detail: topic }));
  }
};

/* ---------- Dosen pendamping (akun login dikelola admin) ---------- */
export type Dosen = {
  id: string;
  id_dosen?: number;
  nama: string;
  nip: string;
  email: string;
  username: string;
  password: string;
  status: "Aktif" | "Nonaktif";
  dibuat: string;
};

export const DOSEN_KEY = "simagang:dosen";
export const seedDosen: Dosen[] = [];

export function useDosen() {
  const [dosen, setDosen] = useState<Dosen[]>([]);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const res = await apiFetch<{ items: Dosen[] }>("/api/dosen");
      setDosen(res.items);
    } catch {
      // ignore unauthorized on non-admin routes
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    refresh();
    const h = (e: Event) => {
      if ((e as CustomEvent).detail === "dosen") refresh();
    };
    window.addEventListener(STORE_EVT, h);
    return () => window.removeEventListener(STORE_EVT, h);
  }, [refresh]);

  const add = async (d: Omit<Dosen, "id" | "dibuat">) => {
    const res = await apiFetch<{ ok: boolean; item: Dosen }>("/api/dosen", {
      method: "POST",
      body: JSON.stringify(d),
    });
    notifyRefresh("dosen");
    await refresh();
    return res.item;
  };

  const update = async (id: string, patch: Partial<Dosen>) => {
    const res = await apiFetch<{ ok: boolean; item: Dosen }>(`/api/dosen/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
    notifyRefresh("dosen");
    await refresh();
    return res.item;
  };

  const remove = async (id: string) => {
    await apiFetch(`/api/dosen/${id}`, { method: "DELETE" });
    notifyRefresh("dosen");
    await refresh();
  };

  return { dosen, add, update, remove, ready, refresh };
}

/* ---------- Status pengajuan (surat, konversi, nilai akhir) ---------- */
export type SuratItem = {
  id: string;
  id_pengajuan_surat: number;
  nama: string;
  npm: string;
  fakultas: string;
  program_studi: string;
  semester: number;
  tahun_akademik: string;
  alamat_rumah: string;
  no_handphone: string;
  subjek_penerima: string;
  perusahaan: string;
  jenis_perusahaan?: string;
  alamat_perusahaan: string;
  durasi: string;
  durasi_magang: number;
  posisi_magang: string;
  email_mahasiswa: string;
  detail: string;
  tanggal: string;
  tgl_terbit_fmt: string;
  status: string;
  status_db: string;
  alasanPenolakan: string;
  doneSteps: number;
  file_surat: string | null;
  nomor_surat?: string | null;
};

export type KonversiItem = {
  id: string;
  id_konversi: number;
  nama: string;
  npm: string;
  kelas: string;
  nama_mitra: string;
  jenis_perusahaan?: string;
  posisi: string;
  deskripsi: string;
  berkas: string;
  status: string;
  status_db: string;
  dosen: string;
  id_dosen: number | null;
  alasanPenolakan: string;
  matkulKonversi: string[];
  detailMatkul?: Array<{ kode_mk: string | null; nama_mk: string; sks: number }>;
  krsMatkul?: Array<{ kode: string; nama: string; sks: number; jenis?: string | null; kelas?: string | null }>;
  semesterKrs?: number | null;
  totalSks: number;
  file_surat_konversi: string | null;
  file_surat_konversi_ttd?: string | null;
  durasi_program?: string;
  nomor_surat?: string | null;
  akademik?: {
    ipk: number;
    semester: number;
    sedang_cuti: boolean;
    memiliki_nilai_e: boolean;
    jumlah_magang_terpakai: number;
    is_filled: boolean;
    status_verifikasi: "belum_diisi" | "menunggu_verifikasi" | "terverifikasi" | "revisi" | "ditolak";
    catatan_admin: string | null;
    tgl_verifikasi: string | null;
    memenuhi: boolean;
    items: Array<{ label: string; ok: boolean }>;
  };
  tgl_pengajuan_fmt: string;
};

export type NilaiAdminItem = {
  id: string;
  id_nilai_akhir: number | null;
  id_konversi: number;
  nama: string;
  npm: string;
  dosen: string;
  nama_perusahaan?: string;
  jenis_perusahaan?: string;
  nilai: string;
  tanggal: string;
  sent: boolean;
  validasi: "Menunggu" | "Disetujui" | "Revisi";
  status_db: string;
  catatan: string;
};

export function useAdminStatus() {
  const [surat, setSuratList] = useState<SuratItem[]>([]);
  const [konversi, setKonversiList] = useState<KonversiItem[]>([]);
  const [nilai, setNilaiList] = useState<NilaiAdminItem[]>([]);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    const results = await Promise.allSettled([
      apiFetch<{ items: SuratItem[] }>("/api/surat"),
      apiFetch<{ items: KonversiItem[] }>("/api/konversi"),
      apiFetch<{ items: NilaiAdminItem[] }>("/api/nilai-akhir"),
    ]);

    if (results[0].status === "fulfilled") setSuratList(results[0].value.items);
    if (results[1].status === "fulfilled") setKonversiList(results[1].value.items);
    if (results[2].status === "fulfilled" && Array.isArray(results[2].value?.items)) {
      setNilaiList(results[2].value.items);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    refresh();
    const h = (e: Event) => {
      const d = (e as CustomEvent).detail;
      if (["surat", "konversi", "nilai"].includes(d)) refresh();
    };
    window.addEventListener(STORE_EVT, h);
    return () => window.removeEventListener(STORE_EVT, h);
  }, [refresh]);

  const setSurat = async (
    id: string,
    status: string,
    alasan?: string,
    nomorSurat?: string
  ) => {
    const keputusan =
      status === "Disetujui"
        ? "disetujui"
        : status === "Perlu perbaikan"
        ? "perlu_perbaikan"
        : "ditolak";
    await apiFetch(`/api/surat/${id}/validasi`, {
      method: "PATCH",
      body: JSON.stringify({
        keputusan,
        alasan_penolakan: alasan,
        nomor_surat: nomorSurat,
      }),
    });
    notifyRefresh("surat");
    await refresh();
  };

  const setKonversi = async (
    id: string,
    status: string,
    idDosenOrNama?: string | number,
    alasan?: string,
    matkul?: string[],
    fileSurat?: File | null,
    nomorSurat?: string
  ) => {
    const keputusan = status === "Dikonversi" ? "dikonversi" : "ditolak";
    if (keputusan === "ditolak") {
      await apiFetch(`/api/konversi/${id}/tinjau`, {
        method: "PATCH",
        body: JSON.stringify({ keputusan: "ditolak", alasan_penolakan: alasan }),
      });
    } else {
      const fd = new FormData();
      fd.append("keputusan", "dikonversi");
      if (idDosenOrNama !== undefined) fd.append("id_dosen", String(idDosenOrNama));
      if (matkul) fd.append("matkul", JSON.stringify(matkul));
      if (fileSurat) fd.append("file_surat", fileSurat);
      if (nomorSurat !== undefined) fd.append("nomor_surat", nomorSurat);
      await apiFetch(`/api/konversi/${id}/tinjau`, {
        method: "PATCH",
        body: fd,
      });
    }
    notifyRefresh("konversi");
    await refresh();
  };

  const verifikasiAkademik = async (
    id: string,
    keputusan: "terverifikasi" | "revisi" | "ditolak",
    catatan_admin?: string
  ) => {
    await apiFetch(`/api/konversi/${id}/verifikasi-akademik`, {
      method: "PATCH",
      body: JSON.stringify({ keputusan, catatan_admin }),
    });
    notifyRefresh("konversi");
    await refresh();
  };

  const setNilaiStatus = async (
    id: string,
    status: "Disetujui" | "Revisi",
    catatan: string,
    koreksi?: string
  ) => {
    const keputusan = status === "Disetujui" ? "disetujui" : "revisi";
    await apiFetch(`/api/nilai-akhir/${id}/validasi`, {
      method: "PATCH",
      body: JSON.stringify({
        keputusan,
        catatan,
        nilai_koreksi: koreksi ? Number(koreksi) : undefined,
      }),
    });
    notifyRefresh("nilai");
    await refresh();
  };

  const st = {
    surat: {} as Record<string, string>,
    suratAlasan: Object.fromEntries(surat.map((s) => [s.id, s.alasanPenolakan])),
    konversi: {} as Record<string, string>,
    konversiDosen: Object.fromEntries(konversi.map((k) => [k.id, k.dosen])),
    konversiAlasan: Object.fromEntries(konversi.map((k) => [k.id, k.alasanPenolakan])),
    nilaiStatus: Object.fromEntries(nilai.map((n) => [n.id, n.validasi])) as Record<
      string,
      "Menunggu" | "Disetujui" | "Revisi"
    >,
    nilaiCatatan: Object.fromEntries(nilai.map((n) => [n.id, n.catatan])),
    nilaiKoreksi: {} as Record<string, string>,
  };

  return {
    surat,
    konversi,
    nilai,
    setSurat,
    setKonversi,
    verifikasiAkademik,
    setNilaiStatus,
    st,
    ready,
    refresh,
  };
}

/* ---------- Pengumuman ---------- */
export type Pengumuman = {
  id?: number;
  id_pengumuman?: number;
  judul: string;
  tanggal: string;
  tgl_terbit?: string;
  batas: string;
  batas_waktu?: string | null;
  pin: boolean;
  kategori?: string;
  category?: string;
  prioritas?: string;
  layanan_terkait?: string | null;
  ringkasan?: string;
  isi?: string;
  excerpt?: string;
  content?: string[];
  date?: string;
  important?: boolean;
};

export function usePengumuman() {
  const [items, setItemsState] = useState<Pengumuman[]>([]);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const res = await apiFetch<{ items: Pengumuman[] }>("/api/pengumuman");
      setItemsState(res.items);
    } catch {
      // ignore
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    refresh();
    const h = (e: Event) => {
      if ((e as CustomEvent).detail === "pengumuman") refresh();
    };
    window.addEventListener(STORE_EVT, h);
    return () => window.removeEventListener(STORE_EVT, h);
  }, [refresh]);

  const create = async (payload: {
    judul: string;
    kategori?: string;
    prioritas?: string;
    tgl_terbit?: string;
    batas_waktu?: string | null;
    layanan_terkait?: string | null;
    ringkasan?: string;
    isi?: string;
  }) => {
    await apiFetch("/api/pengumuman", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    notifyRefresh("pengumuman");
    await refresh();
  };

  const update = async (
    id: number,
    payload: {
      judul?: string;
      kategori?: string;
      prioritas?: string;
      tgl_terbit?: string;
      batas_waktu?: string | null;
      layanan_terkait?: string | null;
      ringkasan?: string;
      isi?: string;
    }
  ) => {
    await apiFetch(`/api/pengumuman/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    notifyRefresh("pengumuman");
    await refresh();
  };

  const remove = async (id: number) => {
    await apiFetch(`/api/pengumuman/${id}`, { method: "DELETE" });
    notifyRefresh("pengumuman");
    await refresh();
  };

  const setItems = (v: Pengumuman[] | ((p: Pengumuman[]) => Pengumuman[])) => {
    setItemsState(v);
  };

  return [items, setItems, ready, { create, update, remove, refresh }] as const;
}
