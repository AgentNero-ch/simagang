"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { Btn, Grid, Head, Notice, Person, StatusChip, Tabs, Td, chipOf } from "@/components/adm-ui";
import { useAdminStatus } from "@/lib/admin-store";

type K = "Semua" | "Menunggu" | "Disetujui" | "Ditolak";
type JenisFilter = "Semua" | "Kementerian" | "BUMN" | "Magenta" | "Perusahaan Tbk";
const JENIS_LIST: JenisFilter[] = ["Semua", "Kementerian", "BUMN", "Magenta", "Perusahaan Tbk"];

export default function SuratPage() {
  const { surat, ready } = useAdminStatus();
  const [tab, setTab] = useState<K>("Semua");
  const [jenis, setJenis] = useState<JenisFilter>("Semua");

  const statusFiltered = surat.filter((s) => tab === "Semua" || s.status === tab);
  const rows = statusFiltered.filter(
    (s) => jenis === "Semua" || (s.jenis_perusahaan ?? "").toLowerCase() === jenis.toLowerCase()
  );
  const c = (k: K) => (k === "Semua" ? surat.length : surat.filter((s) => s.status === k).length);
  const cJenis = (j: JenisFilter) =>
    j === "Semua"
      ? statusFiltered.length
      : statusFiltered.filter((s) => (s.jenis_perusahaan ?? "").toLowerCase() === j.toLowerCase()).length;

  if (!ready) return null;
  return (
    <>
      <Head pill="ADMINISTRASI MAHASISWA" title="Surat Rekomendasi Magang" desc="Periksa pengajuan surat rekomendasi, filter berdasarkan jenis perusahaan, terbitkan surat resmi PDF, atau tolak dengan catatan." />
      {c("Menunggu") > 0 && (
        <Notice label="ANTREAN VERIFIKASI">Terdapat {c("Menunggu")} pengajuan surat baru yang siap untuk ditindaklanjuti.</Notice>
      )}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <Tabs<K> value={tab} onChange={setTab} items={(["Semua", "Menunggu", "Disetujui", "Ditolak"] as K[]).map((k) => ({ key: k, label: `${k} (${c(k)})` }))} />
      </div>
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
      <Grid head={["MAHASISWA", "PERUSAHAAN TUJUAN", "JENIS PERUSAHAAN", "TANGGAL", "STATUS", "TINDAKAN"]}>
        {rows.length === 0 ? (
          <tr>
            <Td colSpan={6} className="py-10 text-center text-xs text-[#718096]">
              Tidak ada pengajuan surat yang sesuai dengan filter yang dipilih.
            </Td>
          </tr>
        ) : (
          rows.map((s) => (
            <tr key={s.id}>
              <Td><Person nama={s.nama} npm={s.npm} /></Td>
              <Td><p className="text-[13px] font-extrabold text-black">{s.perusahaan}</p><p className="mt-0.5 text-[10px] text-[#91A0B2]">{s.detail}</p></Td>
              <Td className="text-xs font-semibold text-[#263B5B]">{s.jenis_perusahaan || "-"}</Td>
              <Td className="text-[#718096]">{s.tanggal}</Td>
              <Td><StatusChip tone={chipOf(s.status)}>{s.status}</StatusChip></Td>
              <Td>{s.status === "Menunggu" ? <Btn href={`/admin/surat/${s.id}`}>Tinjau <ArrowRight size={12} /></Btn> : <Btn variant="outline" href={`/admin/surat/${s.id}`}>Lihat detail</Btn>}</Td>
            </tr>
          ))
        )}
      </Grid>
    </>
  );
}