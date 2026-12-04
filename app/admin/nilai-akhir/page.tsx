"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { Btn, Grid, Head, Notice, Person, StatusChip, Tabs, Td } from "@/components/adm-ui";
import { useAdminStatus } from "@/lib/admin-store";

type K = "Semua" | "Sudah kirim" | "Belum kirim" | "Menunggu Validasi" | "Disetujui" | "Revisi";
type JenisFilter = "Semua" | "Kementerian" | "BUMN" | "Magenta" | "Perusahaan Tbk";
const JENIS_LIST: JenisFilter[] = ["Semua", "Kementerian", "BUMN", "Magenta", "Perusahaan Tbk"];

const validasiChip = (v: string) =>
  v === "Disetujui" ? "green" : v === "Revisi" ? "red" : "amber";

export default function NilaiAkhirAdmin() {
  const { st, nilai: rowsRaw } = useAdminStatus();
  const [tab, setTab] = useState<K>("Semua");
  const [jenis, setJenis] = useState<JenisFilter>("Semua");

  const rows = rowsRaw.map((n) => ({
    ...n,
    validasi: (st.nilaiStatus[n.id] ?? n.validasi) as "Menunggu" | "Disetujui" | "Revisi",
    catatan: st.nilaiCatatan[n.id] ?? n.catatan ?? "",
  }));

  const sent = rows.filter((n) => n.sent).length;
  const menungguValidasi = rows.filter((n) => n.sent && n.validasi === "Menunggu").length;
  const disetujui = rows.filter((n) => n.validasi === "Disetujui").length;
  const revisi = rows.filter((n) => n.validasi === "Revisi").length;

  const statusFiltered = rows.filter((n) => {
    if (tab === "Semua") return true;
    if (tab === "Sudah kirim") return n.sent;
    if (tab === "Belum kirim") return !n.sent;
    if (tab === "Menunggu Validasi") return n.sent && n.validasi === "Menunggu";
    if (tab === "Disetujui") return n.validasi === "Disetujui";
    if (tab === "Revisi") return n.validasi === "Revisi";
    return true;
  });

  const filtered = statusFiltered.filter(
    (n) => jenis === "Semua" || (n.jenis_perusahaan ?? "").toLowerCase() === jenis.toLowerCase()
  );

  const cJenis = (j: JenisFilter) =>
    j === "Semua"
      ? statusFiltered.length
      : statusFiltered.filter((x) => (x.jenis_perusahaan ?? "").toLowerCase() === j.toLowerCase()).length;

  const cnt: Record<K, number> = {
    Semua: rows.length,
    "Sudah kirim": sent,
    "Belum kirim": rows.length - sent,
    "Menunggu Validasi": menungguValidasi,
    Disetujui: disetujui,
    Revisi: revisi,
  };

  return (
    <>
      <Head
        pill="NILAI AKHIR MAHASISWA"
        title="Rekapitulasi & Validasi Nilai Akhir Magang"
        desc="Verifikasi dan crosscheck nilai akhir yang dikirimkan mahasiswa. Setujui atau minta revisi dengan catatan."
      />

      {menungguValidasi > 0 && (
        <Notice label="MENUNGGU VALIDASI">
          Terdapat {menungguValidasi} nilai akhir yang perlu diverifikasi dan belum mendapat keputusan admin.
        </Notice>
      )}

      {/* Kartu statistik */}
      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-[#E8DDB8] bg-[#FBF6E6] p-5 text-center">
          <p className="text-[10px] font-bold tracking-wider text-[#718096]">TOTAL MAGANG</p>
          <p className="mt-2 text-3xl font-extrabold text-black">{rows.length}</p>
        </div>
        <div className="rounded-xl border border-[#C9D9EA] bg-[#EAF1F8] p-5 text-center">
          <p className="text-[10px] font-bold tracking-wider text-[#718096]">MENUNGGU VALIDASI</p>
          <p className="mt-2 text-3xl font-extrabold text-[#315780]">{menungguValidasi}</p>
        </div>
        <div className="rounded-xl border border-[#BFE3CC] bg-[#EAF6EF] p-5 text-center">
          <p className="text-[10px] font-bold tracking-wider text-[#718096]">DISETUJUI</p>
          <p className="mt-2 text-3xl font-extrabold text-[#2F855A]">{disetujui}</p>
        </div>
        <div className="rounded-xl border border-[#F6C9C9] bg-[#FDECEC] p-5 text-center">
          <p className="text-[10px] font-bold tracking-wider text-[#718096]">REVISI</p>
          <p className="mt-2 text-3xl font-extrabold text-[#D14343]">{revisi}</p>
        </div>
      </div>

      <div className="mb-3">
        <Tabs<K>
          value={tab}
          onChange={setTab}
          items={(Object.keys(cnt) as K[]).map((k) => ({ key: k, label: `${k} (${cnt[k]})` }))}
        />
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

      <Grid head={["MAHASISWA", "MITRA & JENIS", "DOSEN PENDAMPING", "NILAI", "STATUS KIRIMAN", "VALIDASI ADMIN", "TINDAKAN"]}>
        {filtered.length === 0 ? (
          <tr>
            <Td colSpan={7} className="py-10 text-center text-xs text-[#718096]">
              Tidak ada data nilai akhir yang sesuai dengan filter yang dipilih.
            </Td>
          </tr>
        ) : (
          filtered.map((n) => (
            <tr key={n.id}>
              <Td><Person nama={n.nama} npm={n.npm} /></Td>
              <Td>
                <p className="text-xs font-bold text-black">{n.nama_perusahaan || "-"}</p>
                <p className="mt-0.5 text-[10px] font-semibold text-[#315780]">{n.jenis_perusahaan || "-"}</p>
              </Td>
              <Td className="text-[#4A5568]">{n.dosen}</Td>
              <Td className="text-lg font-extrabold text-black">{n.nilai}</Td>
              <Td>
                {n.sent
                  ? <div><StatusChip tone="green">Sudah Kirim</StatusChip><p className="mt-1 text-[10px] text-[#91A0B2]">{n.tanggal}</p></div>
                  : <StatusChip tone="amber">Belum Kirim</StatusChip>}
              </Td>
              <Td>
                {n.sent
                  ? <div>
                      <StatusChip tone={validasiChip(n.validasi)}>
                        {n.validasi === "Menunggu" ? "Menunggu Validasi" : n.validasi}
                      </StatusChip>
                      {n.catatan && <p className="mt-1 max-w-[160px] text-[10px] text-[#91A0B2] leading-4">{n.catatan}</p>}
                    </div>
                  : <span className="text-[10px] text-[#91A0B2]">-</span>}
              </Td>
              <Td>
                {n.sent
                  ? <Btn href={`/admin/nilai-akhir/${n.id}`} variant={n.validasi === "Menunggu" ? "primary" : "outline"}>
                      {n.validasi === "Menunggu" ? <>Validasi <ArrowRight size={12} /></> : "Lihat detail"}
                    </Btn>
                  : <Btn variant="outline" disabled>Lihat detail</Btn>}
              </Td>
            </tr>
          ))
        )}
      </Grid>
    </>
  );
}
