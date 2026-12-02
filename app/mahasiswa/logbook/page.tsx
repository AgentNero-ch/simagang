"use client";

import { useRef, useState } from "react";
import { Download, FileText, MessageSquareText, UploadCloud } from "lucide-react";
import { Badge, Modal } from "@/components/ui";
import { GhostBtn, NavyBtn, PageHead, Panel, TextField } from "@/components/mhs-ui";
import { Review, fmtSize, useReviews } from "@/lib/review-store";
import { getCurrentUser, useIdentitas } from "@/lib/session";
import { openDocumentViewer } from "@/lib/viewer";

const tone = (s: string) => (s === "Disetujui" ? "green" : s === "Revisi" ? "red" : "amber");
const label = (s: string) => (s === "Menunggu Review" ? "Menunggu" : s);

export default function Logbook() {
  const identitas = useIdentitas();
  const owner = getCurrentUser() ?? "";
  const { items, add } = useReviews("logbook");
  const rows = items;

  const [periode, setPeriode] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [err, setErr] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [fb, setFb] = useState<Review | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const pick = (f?: File) => {
    if (!f) return;
    if (!f.name.toLowerCase().endsWith(".pdf")) return setErr("Berkas harus berformat PDF.");
    if (f.size > 5 * 1024 * 1024) return setErr("Ukuran berkas maksimal 5 MB.");
    setErr(""); setFile(f);
  };

  const kirim = async () => {
    if (!periode.trim() || !file || submitting) return;
    setErr("");
    setSubmitting(true);
    try {
      await add({ owner, nama: identitas?.nama ?? "Mahasiswa", npm: identitas?.npm ?? "-", judul: periode.trim(), mitra: "-", berkas: file.name, ukuran: fmtSize(file.size), file });
      setPeriode(""); setFile(null); if (fileRef.current) fileRef.current.value = "";
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal mengunggah logbook.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <PageHead pill="LAYANAN AKADEMIK" title="Logbook Kegiatan Magang" desc="Catat aktivitas, pencapaian mingguan, dan unggah dokumen logbook terformat PDF untuk direview oleh dosen pembimbing." />

      <Panel className="mb-5 flex flex-col justify-between gap-4 !p-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3"><FileText size={22} className="text-[#315780]" /><div><p className="text-sm font-extrabold">Template_Logbook_Magang.pdf</p><p className="text-[11px] text-[#718096]">Format resmi panduan pengisian aktivitas dan target mingguan</p></div></div>
        <GhostBtn onClick={() => { window.location.href = `/api/templates/logbook/download?t=${Date.now()}`; }}><Download size={13} />Unduh Template</GhostBtn>
      </Panel>

      <Panel>
        <p className="text-[10px] font-bold tracking-wider text-[#315780]">FORMULIR PENGUMPULAN</p>
        <h2 className="mb-5 mt-1 text-lg font-extrabold text-black">Unggah Berkas Logbook Mingguan</h2>
        <TextField label="Periode waktu logbook" value={periode} onChange={setPeriode} placeholder="Contoh : Minggu 1-2 (Oktober 2027)" />
        <div className="mt-4 flex flex-col items-center rounded-2xl border border-dashed border-[#B9CCE0] bg-[#F5F8FC] px-6 py-9 text-center">
          <UploadCloud size={28} className="text-[#315780]" />
          <p className="mt-3 text-sm font-bold text-black">{file ? file.name : "Pilih Berkas PDF (Maksimal 5 MB)"}</p>
          {file && <p className="mt-1 text-[11px] text-[#718096]">{fmtSize(file.size)}</p>}
          <input ref={fileRef} type="file" accept="application/pdf,.pdf" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
          <GhostBtn className="mt-4" onClick={() => fileRef.current?.click()}>{file ? "Ganti File" : "Pilih File"}</GhostBtn>
          {err && <p className="mt-3 text-[11px] text-red-500">{err}</p>}
        </div>
        <NavyBtn className="mt-5" disabled={!periode.trim() || !file || submitting} onClick={kirim}>{submitting ? "Mengunggah..." : "Unggah Logbook"}</NavyBtn>
      </Panel>

      <h2 className="mb-4 mt-10 text-lg font-extrabold text-black">Riwayat Dokumen Logbook</h2>
      <div className="overflow-x-auto rounded-2xl border border-[#E4EAF1] bg-white">
        <table className="w-full min-w-[860px] text-left text-xs">
          <thead className="bg-[#F5F8FC]"><tr>{["MAHASISWA", "TANGGAL UNGGAH", "PERIODE", "STATUS", "FEEDBACK DOSEN"].map((h) => <th key={h} className="px-5 py-4 text-[10px] font-bold tracking-wider text-[#718096]">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-[#EDF1F5]">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-5 py-4"><p className="font-bold">{identitas?.nama ?? r.nama}</p><p className="text-[11px] text-[#91A0B2]">{identitas?.npm ?? r.npm}</p></td>
                <td className="px-5 py-4 text-[#718096]">{r.tanggal}</td>
                <td className="px-5 py-4">
                  <p className="font-semibold text-black">{r.judul}</p>
                  <button
                    type="button"
                    onClick={() => openDocumentViewer(`/api/logbook/${r.id}/download`, r.berkas)}
                    className="mt-0.5 block text-[11px] font-bold text-[#315780] hover:underline"
                  >
                    {r.berkas} · lihat
                  </button>
                </td>
                <td className="px-5 py-4"><Badge tone={tone(r.status)}>{label(r.status)}</Badge></td>
                <td className="px-5 py-4">
                  {r.feedback ? (
                    <button onClick={() => setFb(r)} className="group flex max-w-[260px] items-start gap-2 text-left">
                      <MessageSquareText size={14} className="mt-0.5 shrink-0 text-[#315780]" />
                      <span><span className="line-clamp-2 text-[11px] text-[#2D3748]">{r.feedback}</span><span className="text-[10px] font-semibold text-[#315780] group-hover:underline">Baca selengkapnya</span></span>
                    </button>
                  ) : <span className="text-[11px] text-[#91A0B2]">{r.status === "Menunggu Review" ? "Menunggu feedback dosen" : "Tidak ada catatan"}</span>}
                </td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={5} className="px-5 py-10 text-center text-xs text-[#718096]">Belum ada logbook yang diunggah.</td></tr>}
          </tbody>
        </table>
      </div>

      <Modal open={!!fb} onClose={() => setFb(null)} title="Feedback Dosen Pendamping">
        {fb && (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3"><div><p className="text-sm font-extrabold text-black">{fb.judul}</p><p className="text-[11px] text-[#718096]">Diunggah {fb.tanggal} · {fb.berkas}</p></div><Badge tone={tone(fb.status)}>{label(fb.status)}</Badge></div>
            <div className="rounded-2xl border border-[#E4EAF1] bg-[#F5F8FC] p-4"><p className="text-sm leading-7 text-[#2D3748]">{fb.feedback}</p></div>
            <p className="text-[11px] text-[#718096]">Oleh <b>{fb.feedbackOleh}</b> · {fb.feedbackTanggal}</p>
            {fb.status === "Revisi" && <p className="rounded-xl bg-red-50 px-4 py-3 text-xs leading-6 text-red-700">Perbaiki logbook sesuai catatan di atas, lalu unggah ulang berkas pada formulir di halaman ini.</p>}
          </div>
        )}
      </Modal>
    </>
  );
}