"use client";

import { useState } from "react";
import { ArrowRight, Paperclip } from "lucide-react";
import { Btn, Grid, Head, Person, StatusChip, Tabs, Td, chipOf } from "@/components/adm-ui";
import { ReviewStatus, useReviews } from "@/lib/review-store";

type K = "Semua" | ReviewStatus;

export default function LaporanAkhirDosen() {
  const { items } = useReviews("laporan");
  const [tab, setTab] = useState<K>("Semua");

  const rows = items.filter((l) => tab === "Semua" || l.status === tab);
  const c = (k: K) => (k === "Semua" ? items.length : items.filter((l) => l.status === k).length);
  return (
    <>
      <Head pill="PEMBIMBINGAN MAGANG" title="Pemeriksaan Laporan Akhir Magang" desc="Periksa laporan akhir yang diunggah mahasiswa, lalu setujui atau minta revisi dengan catatan." />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#C9D9EA] bg-[#EAF1F8] p-5 text-center"><p className="text-[10px] font-bold tracking-wider text-[#4A5568]">LAPORAN MASUK</p><p className="mt-2 text-3xl font-extrabold text-black">{c("Semua")}</p><p className="mt-1 text-[10px] text-[#718096]">Diunggah oleh mahasiswa</p></div>
        <div className="rounded-xl border border-[#BFE3CC] bg-[#EAF6EF] p-5 text-center"><p className="text-[10px] font-bold tracking-wider text-[#4A5568]">DISETUJUI</p><p className="mt-2 text-3xl font-extrabold text-black">{c("Disetujui")}</p><p className="mt-1 text-[10px] text-[#718096]">Laporan sudah final</p></div>
        <div className="rounded-xl border border-[#F5DDA0] bg-[#FFF6E0] p-5 text-center"><p className="text-[10px] font-bold tracking-wider text-[#4A5568]">MENUNGGU REVIEW</p><p className="mt-2 text-3xl font-extrabold text-black">{c("Menunggu Review")}</p><p className="mt-1 text-[10px] text-[#718096]">Perlu diperiksa dosen</p></div>
      </div>
      <div className="mb-5"><Tabs<K> value={tab} onChange={setTab} items={(["Semua", "Menunggu Review", "Disetujui", "Revisi"] as K[]).map((k) => ({ key: k, label: `${k} (${c(k)})` }))} /></div>
      <Grid head={["MAHASISWA", "BERKAS", "TANGGAL UNGGAH", "STATUS", "TINDAKAN"]}>
        {rows.map((l) => (
          <tr key={l.id}>
            <Td><Person nama={l.nama} npm={l.npm} extra={<p className="text-[10px] text-[#4A5568]">{l.dosen}</p>} /></Td>
            <Td><p className="max-w-[220px] text-[11px] font-semibold text-black">{l.judul}</p><span className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-[#C9D9EA] bg-[#EAF1F8] px-3 py-1 text-[10px] text-[#315780]"><Paperclip size={11} />{l.berkas}</span></Td>
            <Td className="font-bold text-black">{l.tanggal}</Td>
            <Td><StatusChip tone={chipOf(l.status)}>{l.status}</StatusChip></Td>
            <Td>{l.status === "Menunggu Review" ? <Btn href={`/dosen/laporan-akhir/${l.id}`}>Tinjau <ArrowRight size={12} /></Btn> : <Btn variant="outline" href={`/dosen/laporan-akhir/${l.id}`}>Lihat detail</Btn>}</Td>
          </tr>
        ))}
        {rows.length === 0 && <tr><td colSpan={5} className="px-5 py-10 text-center text-xs text-[#718096]">Tidak ada laporan pada kategori ini.</td></tr>}
      </Grid>
    </>
  );
}