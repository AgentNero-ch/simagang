"use client";

import { useState } from "react";
import { ArrowRight, Paperclip } from "lucide-react";
import { Btn, Grid, Head, Notice, Person, StatusChip, Tabs, Td, chipOf } from "@/components/adm-ui";
import { useAdminStatus } from "@/lib/admin-store";
import { openDocumentViewer } from "@/lib/viewer";

type K = "Semua" | "Diproses" | "Dikonversi" | "Ditolak";
type JenisFilter = "Semua" | "Kementerian" | "BUMN" | "Magenta" | "Perusahaan Tbk";
const JENIS_LIST: JenisFilter[] = ["Semua", "Kementerian", "BUMN", "Magenta", "Perusahaan Tbk"];
const label: Record<string, string> = { Diproses: "Sedang Diproses", Dikonversi: "Dikonversi", Ditolak: "Ditolak" };

export default function KonversiAdmin() {
  const { konversi, ready } = useAdminStatus();
  const [tab, setTab] = useState<K>("Semua");
  const [jenis, setJenis] = useState<JenisFilter>("Semua");
  const statusFiltered = konversi.filter((k) => tab === "Semua" || k.status === tab);
  const rows = statusFiltered.filter(
    (k) => jenis === "Semua" || (k.jenis_perusahaan ?? "").toLowerCase() === jenis.toLowerCase()
  );
  const c = (k: K) => (k === "Semua" ? konversi.length : konversi.filter((x) => x.status === k).length);
  const cJenis = (j: JenisFilter) =>
    j === "Semua"
      ? statusFiltered.length
      : statusFiltered.filter((x) => (x.jenis_perusahaan ?? "").toLowerCase() === j.toLowerCase()).length;

  if (!ready) return null;
  return (
    <>
      <Head pill="KONVERSI MAGANG" title="Peninjauan Konversi & Penetapan Dosen Pendamping" desc="Peninjauan konversi magang mahasiswa, filter jenis perusahaan mitra, dan penetapan dosen pendamping." />
      {c("Diproses") > 0 && (
        <Notice label="MENUNGGU KEPUTUSAN PRODI">Terdapat {c("Diproses")} pengajuan konversi magang yang perlu ditinjau dan ditetapkan dosen pendampingnya.</Notice>
      )}
      <div className="mb-3"><Tabs<K> value={tab} onChange={setTab} items={(["Semua", "Diproses", "Dikonversi", "Ditolak"] as K[]).map((k) => ({ key: k, label: `${k} (${c(k)})` }))} /></div>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-semibold text-[#718096]">Jenis Perusahaan:</span>
        {JENIS_LIST.map((j) => {
          const active = jenis === j;
          return (
            <button
              key={j}
              type="button"
              onClick={() => setJenis(j)}
              className={`rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition ${
                active
                  ? "border-[#315780] bg-[#315780] text-white"
                  : "border-[#DCE5EF] bg-white text-[#4A5568] hover:border-[#B9CCE0] hover:text-[#263B5B]"
              }`}
            >
              {j === "Semua" ? "Semua Jenis" : j} ({cJenis(j)})
            </button>
          );
        })}
      </div>
      <Grid head={["MAHASISWA", "MITRA & PERAN MAGANG", "JENIS PERUSAHAAN", "BERKAS", "STATUS", "TINDAKAN"]}>
        {rows.length === 0 ? (
          <tr>
            <Td colSpan={6} className="py-10 text-center text-xs text-[#718096]">
              Tidak ada pengajuan konversi yang sesuai dengan filter yang dipilih.
            </Td>
          </tr>
        ) : (
          rows.map((k) => (
            <tr key={k.id}>
              <Td><Person nama={k.nama} npm={k.npm} extra={<p className="text-[10px] text-[#91A0B2]">{k.kelas}</p>} /></Td>
              <Td><p className="text-[13px] font-extrabold text-black">{k.nama_mitra}</p><p className="mt-0.5 text-[11px] font-semibold text-[#315780]">{k.posisi}</p><p className="mt-0.5 max-w-[230px] text-[10px] text-[#91A0B2]">{k.deskripsi}</p></Td>
              <Td className="text-xs font-semibold text-[#263B5B]">{k.jenis_perusahaan || "-"}</Td>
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
          ))
        )}
      </Grid>
    </>
  );
}