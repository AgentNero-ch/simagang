"use client";

import { useState } from "react";
import { ArrowRight, Paperclip } from "lucide-react";
import { Btn, Grid, Head, Notice, Person, StatusChip, Tabs, Td, chipOf } from "@/components/adm-ui";
import { useAdminStatus } from "@/lib/admin-store";
import { openDocumentViewer } from "@/lib/viewer";

type K = "Semua" | "Diproses" | "Dikonversi" | "Ditolak";
const label: Record<string, string> = { Diproses: "Sedang Diproses", Dikonversi: "Dikonversi", Ditolak: "Ditolak" };

export default function KonversiAdmin() {
  const { konversi, ready } = useAdminStatus();
  const [tab, setTab] = useState<K>("Semua");
  const rows = konversi.filter((k) => tab === "Semua" || k.status === tab);
  const c = (k: K) => (k === "Semua" ? konversi.length : konversi.filter((x) => x.status === k).length);
  if (!ready) return null;
  return (
    <>
      <Head pill="KONVERSI MAGANG" title="Peninjauan Konversi & Penetapan Dosen Pendamping" desc="Peninjauan konversi magang mahasiswa dan penetapan dosen pendamping" />
      {c("Diproses") > 0 && (
        <Notice label="MENUNGGU KEPUTUSAN PRODI">Terdapat {c("Diproses")} pengajuan konversi magang yang perlu ditinjau dan ditetapkan dosen pendampingnya.</Notice>
      )}
      <div className="mb-5"><Tabs<K> value={tab} onChange={setTab} items={(["Semua", "Diproses", "Dikonversi", "Ditolak"] as K[]).map((k) => ({ key: k, label: `${k} (${c(k)})` }))} /></div>
      <Grid head={["MAHASISWA", "PROGRAM & PERAN MAGANG", "BERKAS", "STATUS", "TINDAKAN"]}>
        {rows.map((k) => (
          <tr key={k.id}>
            <Td><Person nama={k.nama} npm={k.npm} extra={<p className="text-[10px] text-[#91A0B2]">{k.kelas}</p>} /></Td>
            <Td><p className="text-[13px] font-extrabold text-black">{k.posisi}</p><p className="mt-0.5 max-w-[230px] text-[10px] text-[#91A0B2]">{k.deskripsi}</p></Td>
            <Td>
              <button
                type="button"
                onClick={() => openDocumentViewer(`/api/konversi/${k.id}/download?type=lampiran`, k.berkas)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#C9D9EA] bg-[#EAF1F8] px-3 py-1 text-[10px] font-semibold text-[#315780] transition hover:bg-[#DCE8F4]"
              >
                <Paperclip size={11} />{k.berkas}
              </button>
            </Td>
            <Td><StatusChip tone={chipOf(k.status)}>{label[k.status] ?? k.status}</StatusChip>{k.dosen && <p className="mt-1 text-[10px] text-[#91A0B2]">Dosen: {k.dosen}</p>}</Td>
            <Td>{k.status === "Diproses" ? <Btn href={`/admin/konversi/${k.id}`}>Tinjau <ArrowRight size={12} /></Btn> : <Btn variant="outline" href={`/admin/konversi/${k.id}`}>Lihat detail</Btn>}</Td>
          </tr>
        ))}
      </Grid>
    </>
  );
}