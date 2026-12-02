"use client";

import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import { Btn, Grid, Pill, Person, StatusChip, Td, chipOf } from "@/components/adm-ui";
import { apiFetch } from "@/lib/api";

type BimbinganItem = {
  id_konversi: number;
  nama: string;
  npm: string;
  email: string;
  perusahaan: string;
  posisi: string;
  logbook: number;
  laporan: number;
  pending_count: number;
  revisi_count: number;
  status: string;
};

export default function MahasiswaBimbingan() {
  const [q, setQ] = useState("");
  const [mhsBimbingan, setMhsBimbingan] = useState<BimbinganItem[]>([]);

  useEffect(() => {
    apiFetch<{ items: BimbinganItem[] }>("/api/dosen/bimbingan")
      .then((res) => setMhsBimbingan(res.items))
      .catch(() => {});
  }, []);

  const stats = [
    ["Total Mahasiswa", String(mhsBimbingan.length), "Mahasiswa bimbingan"],
    ["Mahasiswa Aktif", String(mhsBimbingan.filter((m) => m.status === "Aktif").length), "Proses magang berjalan"],
    ["Menunggu Review", String(mhsBimbingan.filter((m) => m.pending_count > 0).length), "Dokumen perlu diperiksa"],
    ["Perlu Revisi", String(mhsBimbingan.filter((m) => m.revisi_count > 0).length), "Menunggu perbaikan"],
  ];
  const term = q.trim().toLowerCase();
  const rows = term
    ? mhsBimbingan.filter((m) =>
        [m.nama, m.npm, m.email, m.perusahaan, m.posisi].some((v) =>
          v.toLowerCase().includes(term)
        )
      )
    : mhsBimbingan;
  return (
    <>
      <Pill>Mahasiswa Bimbingan</Pill>
      <h1 className="mt-3 text-2xl font-extrabold text-black sm:text-[28px]">Daftar Mahasiswa Bimbingan</h1>
      <p className="mb-6 mt-1.5 text-xs text-[#718096]">Kelola dan pantau informasi mahasiswa yang menjadi tanggung jawab bimbingan Anda.</p>

      <div className="mb-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(([t, v, d]) => (
          <div key={t} className="rounded-xl border border-[#E4EAF1] bg-white p-5 shadow-[3px_3px_0_rgba(38,59,91,0.18)]">
            <p className="text-[12px] font-semibold text-[#4A5568]">{t}</p><p className="mt-3 text-3xl font-extrabold text-black">{v}</p><p className="mt-3 text-[11px] text-[#4A5568]">{d}</p>
          </div>
        ))}
      </div>

      <div className="rounded-3xl border border-[#E4EAF1] bg-white p-6">
        <h2 className="text-base font-extrabold text-black">Mahasiswa Bimbingan</h2>
        <p className="mt-1 text-[11px] text-[#718096]">Daftar mahasiswa yang telah ditetapkan sebagai mahasiswa bimbingan Anda.</p>
        <div className="relative mt-4">
          <Search size={14} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#8A9AAF]" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nama mahasiswa, NPM, perusahaan, atau posisi..."
            className="w-full rounded-full border border-[#DCE5EF] bg-white py-2.5 pl-10 pr-9 text-xs text-[#263B5B] outline-none placeholder:text-[#91A0B2] focus:border-[#6F91B8]"
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ("")}
              aria-label="Hapus pencarian"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A9AAF] hover:text-[#263B5B]"
            >
              <X size={14} />
            </button>
          )}
        </div>
        <div className="mt-4">
          <Grid head={["Mahasiswa", "Perusahaan", "Dokumen", "Status", "Tindakan"]}>
            {rows.map((m) => (
              <tr key={m.npm}>
                <Td><Person nama={m.nama} npm={m.npm} extra={<p className="text-[10px] text-[#91A0B2]">{m.email}</p>} /></Td>
                <Td><p className="text-[13px] font-extrabold text-black">{m.perusahaan}</p><p className="text-[10px] text-[#91A0B2]">{m.posisi}</p></Td>
                <Td className="text-[10px] leading-5 text-[#4A5568]">Logbook : <b>{m.logbook}</b> dokumen<br />Laporan : <b>{m.laporan}</b> dokumen</Td>
                <Td><StatusChip tone={chipOf(m.status)}>{m.status}</StatusChip></Td>
                <Td><div className="flex gap-2"><Btn variant="outline" href="/dosen/logbook">Logbook</Btn><Btn href="/dosen/laporan-akhir">Laporan</Btn></div></Td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-xs text-[#718096]">
                  {term ? "Mahasiswa tidak ditemukan." : "Belum ada mahasiswa bimbingan."}
                </td>
              </tr>
            )}
          </Grid>
        </div>
      </div>
    </>
  );
}
