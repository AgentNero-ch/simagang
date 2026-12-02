"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { Btn, Grid, Head, Notice, Person, StatusChip, Tabs, Td, chipOf } from "@/components/adm-ui";
import { useAdminStatus } from "@/lib/admin-store";

type K = "Semua" | "Menunggu" | "Disetujui" | "Ditolak";

export default function SuratPage() {
  const { surat, ready } = useAdminStatus();
  const [tab, setTab] = useState<K>("Semua");
  const rows = surat.filter((s) => tab === "Semua" || s.status === tab);
  const c = (k: K) => (k === "Semua" ? surat.length : surat.filter((s) => s.status === k).length);
  if (!ready) return null;
  return (
    <>
      <Head pill="ADMINISTRASI MAHASISWA" title="Surat Rekomendasi Magang" desc="Periksa pengajuan surat rekomendasi, terbitkan surat resmi PDF, atau tolak dengan catatan." />
      {c("Menunggu") > 0 && (
        <Notice label="ANTREAN VERIFIKASI">Terdapat {c("Menunggu")} pengajuan surat baru yang siap untuk ditindaklanjuti.</Notice>
      )}
      <div className="mb-5"><Tabs<K> value={tab} onChange={setTab} items={(["Semua", "Menunggu", "Disetujui", "Ditolak"] as K[]).map((k) => ({ key: k, label: `${k} (${c(k)})` }))} /></div>
      <Grid head={["MAHASISWA", "PERUSAHAAN TUJUAN", "TANGGAL", "STATUS", "TINDAKAN"]}>
        {rows.map((s) => (
          <tr key={s.id}>
            <Td><Person nama={s.nama} npm={s.npm} /></Td>
            <Td><p className="text-[13px] font-extrabold text-black">{s.perusahaan}</p><p className="mt-0.5 text-[10px] text-[#91A0B2]">{s.detail}</p></Td>
            <Td className="text-[#718096]">{s.tanggal}</Td>
            <Td><StatusChip tone={chipOf(s.status)}>{s.status}</StatusChip></Td>
            <Td>{s.status === "Menunggu" ? <Btn href={`/admin/surat/${s.id}`}>Tinjau <ArrowRight size={12} /></Btn> : <Btn variant="outline" href={`/admin/surat/${s.id}`}>Lihat detail</Btn>}</Td>
          </tr>
        ))}
      </Grid>
    </>
  );
}