"use client";

import { useState } from "react";
import { Check, Paperclip, RotateCcw } from "lucide-react";
import { Btn, Grid, Head, Person, StatusChip, Tabs, Td, chipOf } from "@/components/adm-ui";
import { Review, ReviewStatus, useDosenName, useReviews } from "@/lib/review-store";
import { openDocumentViewer } from "@/lib/viewer";

type K = "Semua" | ReviewStatus;

function LogbookRow({ r, onReview }: { r: Review; onReview: (id: string, s: ReviewStatus, fb: string) => void }) {
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const pending = r.status === "Menunggu Review";
  return (
    <tr>
      <Td><Person nama={r.nama} npm={r.npm} /></Td>
      <Td>
        <p className="text-[13px] font-extrabold text-black">{r.judul}</p>
        <p className="mt-1 flex items-center gap-1.5 text-[10px] text-[#718096]"><Paperclip size={11} />{r.berkas} · {r.ukuran} · {r.tanggal}</p>
        <Btn variant="outline" className="mt-2.5 !py-1.5" onClick={() => openDocumentViewer(`/api/logbook/${r.id}/download`, r.berkas)}>Buka Dokumen PDF</Btn>
      </Td>
      <Td><StatusChip tone={chipOf(r.status)}>{r.status}</StatusChip></Td>
      <Td>
        {pending ? (
          <>
            <input value={note} onChange={(e) => { setNote(e.target.value); setErr(""); }} placeholder="Tuliskan catatan untuk feedback ke mahasiswa (opsional)" className="w-full rounded-xl border border-[#DCE5EF] px-3 py-2 text-[10px] outline-none placeholder:text-[#A8B4C2] focus:border-[#6F91B8]" />
            {err && <p className="mt-1 text-[10px] text-red-500">{err}</p>}
            <div className="mt-2 flex flex-wrap gap-2">
              <Btn className="!py-1.5" onClick={() => onReview(r.id, "Disetujui", note)}><Check size={12} />Tandai sudah dicek</Btn>
              <Btn variant="danger" className="!py-1.5" onClick={() => (note.trim() ? onReview(r.id, "Revisi", note) : setErr("Isi catatan untuk meminta revisi."))}><RotateCcw size={12} />Minta revisi</Btn>
            </div>
          </>
        ) : (
          <div className="max-w-[260px]">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#718096]">Feedback terkirim</p>
            <p className="mt-1 text-[11px] leading-5 text-[#2D3748]">{r.feedback || "Tanpa catatan."}</p>
            <p className="mt-1 text-[10px] text-[#91A0B2]">{r.feedbackTanggal}</p>
          </div>
        )}
      </Td>
    </tr>
  );
}

export default function ReviewLogbook() {
  const { items, review } = useReviews("logbook");
  const me = useDosenName();
  const [tab, setTab] = useState<K>("Semua");

  // Untuk hanya menampilkan mahasiswa bimbingan dosen ini: items.filter((r) => r.dosen === me)
  const rows = items.filter((r) => tab === "Semua" || r.status === tab);
  const c = (k: K) => (k === "Semua" ? items.length : items.filter((r) => r.status === k).length);

  return (
    <>
      <Head pill="REVIEW LOGBOOK" title="Review Logbook Mahasiswa" desc="Periksa laporan aktivitas berkala mahasiswa, beri catatan evaluasi, dan tandai status telah dicek." />
      <div className="mb-5"><Tabs<K> value={tab} onChange={setTab} items={(["Semua", "Menunggu Review", "Disetujui", "Revisi"] as K[]).map((k) => ({ key: k, label: `${k} (${c(k)})` }))} /></div>
      <Grid head={["MAHASISWA", "PERIODE & BERKAS LOGBOOK", "STATUS", "TINDAKAN / FEEDBACK"]} min={860}>
        {rows.map((r) => <LogbookRow key={r.id} r={r} onReview={(id, s, fb) => review(id, s, fb, me)} />)}
        {rows.length === 0 && <tr><td colSpan={4} className="px-5 py-10 text-center text-xs text-[#718096]">Tidak ada logbook pada kategori ini.</td></tr>}
      </Grid>
    </>
  );
}