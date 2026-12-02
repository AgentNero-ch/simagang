"use client";

import { useState } from "react";
import { Download, Eye, Paperclip, Search } from "lucide-react";
import { Btn, Grid, Head, Modal, Person, StatusChip, Tabs, Td, chipOf } from "@/components/adm-ui";
import { openDocumentViewer } from "@/lib/viewer";

export type MonitorRow = { id: string; nama: string; npm: string; dosen: string; judul: string; sub: string; berkas: string; ukuran: string; tanggal: string; status: string; feedback?: string; feedbackOleh?: string; downloadUrl?: string; signedDownloadUrl?: string };
type K = "Semua" | "Menunggu Review" | "Disetujui" | "Revisi";

/** Halaman monitoring read-only untuk admin (logbook & laporan akhir seluruh mahasiswa). */
export function AdminMonitor({ pill, title, desc, judulHead, judulLabel, rows }: { pill: string; title: string; desc: string; judulHead: string; judulLabel: string; rows: MonitorRow[] }) {
  const [tab, setTab] = useState<K>("Semua");
  const [q, setQ] = useState("");
  const [dosen, setDosen] = useState("Semua Dosen");
  const [detail, setDetail] = useState<MonitorRow | null>(null);

  const dosenOpts = ["Semua Dosen", ...Array.from(new Set(rows.map((r) => r.dosen)))];
  const base = rows.filter((r) => (dosen === "Semua Dosen" || r.dosen === dosen) && (r.nama.toLowerCase().includes(q.toLowerCase()) || r.npm.includes(q)));
  const list = base.filter((r) => tab === "Semua" || r.status === tab);
  const c = (k: K) => (k === "Semua" ? base.length : base.filter((r) => r.status === k).length);
  const stats: [string, number, string][] = [["Total", rows.length, "text-black"], ["Menunggu Review", rows.filter((r) => r.status === "Menunggu Review").length, "text-[#C98A1B]"], ["Disetujui", rows.filter((r) => r.status === "Disetujui").length, "text-[#2F855A]"], ["Revisi", rows.filter((r) => r.status === "Revisi").length, "text-[#D14343]"]];

  return (
    <>
      <Head pill={pill} title={title} desc={desc} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(([t, v, col]) => (
          <div key={t} className="rounded-xl border border-[#E4EAF1] bg-white p-5 shadow-[3px_3px_0_rgba(38,59,91,0.18)]"><p className="text-[11px] font-semibold text-[#4A5568]">{t}</p><p className={`mt-2 text-3xl font-extrabold ${col}`}>{v}</p></div>
        ))}
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1"><Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8A9AAF]" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama atau NPM mahasiswa..." className="w-full rounded-full border border-[#DCE5EF] bg-white py-2.5 pl-10 pr-4 text-xs outline-none focus:border-[#6F91B8]" /></div>
        <select value={dosen} onChange={(e) => setDosen(e.target.value)} className="rounded-full border border-[#DCE5EF] bg-white px-4 py-2.5 text-xs text-[#263B5B] outline-none focus:border-[#6F91B8]">{dosenOpts.map((d) => <option key={d}>{d}</option>)}</select>
      </div>
      <div className="mb-5"><Tabs<K> value={tab} onChange={setTab} items={(["Semua", "Menunggu Review", "Disetujui", "Revisi"] as K[]).map((k) => ({ key: k, label: `${k} (${c(k)})` }))} /></div>

      <Grid head={["MAHASISWA", judulHead, "DOSEN PENDAMPING", "TANGGAL UNGGAH", "STATUS", "TINDAKAN"]} min={860}>
        {list.map((r) => (
          <tr key={r.id}>
            <Td><Person nama={r.nama} npm={r.npm} /></Td>
            <Td><p className="text-[13px] font-extrabold text-black">{r.judul}</p><p className="mt-1 flex items-center gap-1.5 text-[10px] text-[#718096]"><Paperclip size={11} />{r.berkas} · {r.ukuran}</p></Td>
            <Td className="text-[#4A5568]">{r.dosen}</Td>
            <Td className="text-[#4A5568]">{r.tanggal}</Td>
            <Td><StatusChip tone={chipOf(r.status)}>{r.status}</StatusChip></Td>
            <Td><Btn variant="outline" onClick={() => setDetail(r)}><Eye size={12} />Lihat</Btn></Td>
          </tr>
        ))}
        {list.length === 0 && <tr><td colSpan={6} className="px-5 py-10 text-center text-xs text-[#718096]">Tidak ada data yang sesuai.</td></tr>}
      </Grid>

      <Modal open={!!detail} onClose={() => setDetail(null)} title={`Detail ${title}`}>
        {detail && (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3"><Person nama={detail.nama} npm={detail.npm} /><StatusChip tone={chipOf(detail.status)}>{detail.status}</StatusChip></div>
            <dl className="divide-y divide-[#E4EAF1] rounded-xl border border-[#E4EAF1] text-xs">
              {[[judulLabel, detail.judul], ["Perusahaan / Mitra", detail.sub], ["Dosen Pendamping", detail.dosen], ["Tanggal Unggah", detail.tanggal]].map(([k, v]) => (
                <div key={k} className="grid grid-cols-[140px_1fr] gap-3 px-4 py-3"><dt className="text-[#718096]">{k}</dt><dd className="font-semibold text-black">{v}</dd></div>
              ))}
            </dl>
            {detail.feedback && (
            <div className="rounded-xl border border-[#E4EAF1] bg-[#F5F8FC] p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#718096]">Feedback dosen{detail.feedbackOleh ? ` · ${detail.feedbackOleh}` : ""}</p>
              <p className="mt-1.5 text-xs leading-6 text-[#2D3748]">{detail.feedback}</p>
            </div>
          )}
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E4EAF1] bg-[#F9FAFC] px-4 py-3">
              <div><p className="text-xs font-bold text-black">{detail.berkas}</p><p className="text-[10px] text-[#91A0B2]">{detail.ukuran}</p></div>
              <div className="flex gap-2"><Btn variant="outline" className="!px-2.5 !py-1" onClick={() => detail.downloadUrl && openDocumentViewer(detail.downloadUrl, detail.berkas)}><Eye size={11} />Lihat PDF</Btn><Btn variant="outline" className="!px-2.5 !py-1" onClick={() => { if (detail.downloadUrl) window.location.href = detail.downloadUrl; }}><Download size={11} />Unduh</Btn></div>
            </div>
            {detail.signedDownloadUrl && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[#BFE3CC] bg-[#E8F5EE] px-4 py-3">
                <div><p className="text-xs font-bold text-[#2F855A]">Laporan Akhir Bertanda Tangan</p><p className="text-[10px] text-[#276749]">Sudah disahkan oleh dosen pendamping</p></div>
                <div className="flex gap-2"><Btn variant="outline" className="!px-2.5 !py-1" onClick={() => openDocumentViewer(detail.signedDownloadUrl!, `Laporan_TTD_${detail.npm}.pdf`)}><Eye size={11} />Lihat PDF</Btn><Btn variant="outline" className="!px-2.5 !py-1" onClick={() => { window.location.href = detail.signedDownloadUrl!; }}><Download size={11} />Unduh</Btn></div>
              </div>
            )}
            <p className="text-[10px] text-[#91A0B2]">Admin hanya dapat melihat. Peninjauan dan persetujuan dilakukan oleh dosen pendamping.</p>
          </div>
        )}
      </Modal>
    </>
  );
}