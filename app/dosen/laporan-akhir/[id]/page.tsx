"use client";

import { useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Clock,
  Download,
  Eye,
  FileText,
  Send,
  UploadCloud,
  X,
} from "lucide-react";
import { useDosenName, useReviews } from "@/lib/review-store";
import { apiFetch } from "@/lib/api";
import { openDocumentViewer } from "@/lib/viewer";

export default function DetailLaporan() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { items, review, ready, refresh } = useReviews("laporan");
  const me = useDosenName();

  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [signedFile, setSignedFile] = useState<File | null>(null);
  const [fileErr, setFileErr] = useState("");
  const [signedSuccess, setSignedSuccess] = useState("");
  const [uploadingSigned, setUploadingSigned] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const l = items.find((x) => x.id === id);
  if (!ready) return null;

  if (!l) {
    return (
      <div className="mx-auto max-w-6xl">
        <button
          onClick={() => router.push("/dosen/laporan-akhir")}
          className="mb-4 inline-flex items-center gap-2 text-xs font-medium text-[#718096] transition-colors hover:text-[#1A202C]"
        >
          <ArrowLeft size={14} /> Kembali
        </button>
        <p className="text-sm text-[#718096]">Laporan tidak ditemukan.</p>
      </div>
    );
  }

  const pending = l.status === "Menunggu Review";
  const rows: [string, string][] = [
    ["Nama Mahasiswa", l.nama],
    ["NPM", l.npm],
    ["Nama Perusahaan", l.mitra],
    ["Posisi Magang", l.posisi || "-"],
    ["Dosen Pendamping", l.dosen],
    ["Judul Laporan", l.judul],
    ["Tanggal Unggah", l.tanggal],
  ];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setFileErr("");
    if (!file) return;

    const validTypes = ["application/pdf", "image/jpeg", "image/png"];
    if (!validTypes.includes(file.type)) {
      setFileErr("Format file harus PDF, JPG, atau PNG.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFileErr("Ukuran file maksimal 5 MB.");
      return;
    }
    setSignedFile(file);
  };

  const handleSendSignedReport = async () => {
    if (!signedFile || !l || uploadingSigned) {
      setFileErr("Silakan pilih dokumen laporan akhir yang sudah ditandatangani.");
      return;
    }
    setFileErr("");
    setSignedSuccess("");
    setUploadingSigned(true);
    try {
      const fd = new FormData();
      fd.append("file", signedFile);
      const uploadedName = signedFile.name;
      await apiFetch(`/api/laporan-akhir/${l.id}/signed`, { method: "POST", body: fd });
      setSignedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      await refresh();
      setSignedSuccess(`Dokumen "${uploadedName}" berhasil dikirim.`);
    } catch (e) {
      setFileErr(e instanceof Error ? e.message : "Gagal mengunggah laporan bertandatangan.");
    } finally {
      setUploadingSigned(false);
    }
  };

  const setuju = async () => {
    await review(l.id, "Disetujui", note, me);
    router.push("/dosen/laporan-akhir");
  };

  const revisi = async () => {
    if (!note.trim()) {
      return setErr("Isi catatan revisi agar mahasiswa tahu bagian yang perlu diperbaiki.");
    }
    await review(l.id, "Revisi", note, me);
    router.push("/dosen/laporan-akhir");
  };

  return (
    <div className="mx-auto max-w-6xl pb-12">
      {/* Tombol Kembali */}
      <button
        onClick={() => router.push("/dosen/laporan-akhir")}
        className="mb-4 inline-flex items-center gap-2 text-xs font-medium text-[#718096] transition-colors hover:text-[#1A202C]"
      >
        <ArrowLeft size={14} /> Kembali
      </button>

      {/* Header & Lencana Status Terpadu */}
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[#E2E8F0] pb-6 sm:flex-row sm:items-end">
        <div>
          <span className="mb-2.5 inline-block rounded-full border border-[#CBD5E0] bg-[#EDF2F7] px-3 py-1 text-[10px] font-bold tracking-wider text-[#2D3748] uppercase">
            DETAIL LAPORAN AKHIR
          </span>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#1A202C]">
            {l.nama}
          </h1>
          <p className="mt-1 text-xs font-medium text-[#718096]">
            NPM : <span className="font-semibold text-[#2D3748]">{l.npm}</span>
          </p>
        </div>

        {/* Badge Status */}
        <div className="self-start sm:self-end">
          {pending ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F6AD55] bg-[#FEFCBF] px-3.5 py-1.5 text-xs font-bold text-[#B7791F]">
              <Clock size={13} />
              Menunggu Review
            </span>
          ) : l.status === "Disetujui" ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#9AE6B4] bg-[#F0FFF4] px-3.5 py-1.5 text-xs font-bold text-[#276749]">
              <Check size={13} />
              Disetujui
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FEB2B2] bg-[#FFF5F5] px-3.5 py-1.5 text-xs font-bold text-[#C53030]">
              <X size={13} />
              Revisi
            </span>
          )}
        </div>
      </div>

      {/* Grid Utama 12 Kolom (Proporsi 7 : 5) */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* ================= KOLOM KIRI (7 Kolom) ================= */}
        <div className="space-y-6 lg:col-span-7">
          {/* Kartu 1: Data Mahasiswa & Magang */}
          <section>
            <p className="mb-3 text-[11px] font-bold tracking-wider text-[#718096] uppercase">
              DATA MAHASISWA &amp; MAGANG
            </p>
            <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xs">
              {rows.map(([label, val]) => (
                <div
                  key={label}
                  className="grid grid-cols-1 border-b border-[#E2E8F0] last:border-b-0 sm:grid-cols-[175px_1fr]"
                >
                  <div className="bg-[#FAFBFC] px-5 py-3.5 text-xs font-medium text-[#718096] sm:border-r sm:border-[#E2E8F0] sm:bg-transparent">
                    {label}
                  </div>
                  <div className="px-5 py-3.5 text-xs font-semibold leading-relaxed text-[#1A202C]">
                    {val}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Kartu 2: Unggah Dokumen Bertandatangan */}
          <section>
            <p className="mb-3 text-[11px] font-bold tracking-wider text-[#718096] uppercase">
              UNGGAH DOKUMEN BERTANDATANGAN
            </p>
            <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xs">
              <div className="p-5">
                <div className="mb-4 flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EDF2F7] text-[#355275]">
                    <FileText size={18} />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-[#1A202C]">
                      Laporan Akhir
                    </h2>
                    <p className="text-xs text-[#718096]">
                      Unggah Laporan Akhir yang sudah ditandatangani oleh dosen pendamping
                    </p>
                  </div>
                </div>

                {/* Dropzone Area */}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="group cursor-pointer rounded-xl border-2 border-dashed border-[#CBD5E0] bg-[#F8FAFC] px-6 py-8 text-center transition-colors hover:border-[#355275] hover:bg-[#F1F5F9]"
                >
                  <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#355275] shadow-xs transition-transform group-hover:scale-105">
                    <UploadCloud size={20} />
                  </div>
                  {signedFile ? (
                    <div>
                      <p className="text-xs font-bold text-[#1A202C]">
                        {signedFile.name}
                      </p>
                      <p className="mt-1 text-[11px] text-[#718096]">
                        {(signedFile.size / (1024 * 1024)).toFixed(2)} MB · Klik untuk mengganti file
                      </p>
                    </div>
                  ) : (
                    <div>
                      <p className="text-xs font-bold text-[#355275]">
                        Klik untuk mengunggah dokumen
                      </p>
                      <p className="mt-1 text-[11px] text-[#91A0B2]">
                        Format PDF, JPG, atau PNG (maksimal 5 MB)
                      </p>
                    </div>
                  )}
                </div>

                {l.file_signed && (
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#BFE3CC] bg-[#E8F5EE] px-4 py-3 text-xs text-[#276749]">
                    <span className="inline-flex items-center gap-1.5 font-bold">
                      <Check size={14} /> Laporan akhir bertanda tangan sudah diunggah
                    </span>
                    <button
                      type="button"
                      onClick={() => openDocumentViewer(`/api/laporan-akhir/${l.id}/download?signed=1`, `Laporan_TTD_${l.npm}.pdf`)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#9AE6B4] bg-white px-3 py-1.5 text-[11px] font-bold text-[#276749] transition hover:bg-[#F0FFF4]"
                    >
                      <Eye size={12} /> Lihat PDF TTD
                    </button>
                  </div>
                )}

                {fileErr && (
                  <p className="mt-2.5 text-[11px] font-medium text-red-600">
                    {fileErr}
                  </p>
                )}
                {signedSuccess && (
                  <p className="mt-2.5 text-[11px] font-semibold text-[#276749]">
                    {signedSuccess}
                  </p>
                )}
              </div>

              {/* Footer Kartu Unggah */}
              <div className="flex items-center justify-between border-t border-[#E2E8F0] bg-[#FAFBFC] px-5 py-3.5">
                <span className="text-[11px] text-[#91A0B2]">
                  {signedFile ? "Siap dikirim" : l.file_signed ? "Sudah ada berkas TTD (unggah lagi untuk ganti)" : "Belum ada file dipilih"}
                </span>
                <button
                  type="button"
                  disabled={uploadingSigned}
                  onClick={handleSendSignedReport}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#355275] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#29415D] disabled:opacity-50"
                >
                  <Send size={13} />
                  {uploadingSigned ? "Mengirim..." : "Kirim Laporan"}
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* ================= KOLOM KANAN (5 Kolom - Sticky) ================= */}
        <div className="space-y-6 lg:sticky lg:top-6 lg:col-span-5">
          {/* Kartu 1: Berkas Laporan Mahasiswa */}
          <section>
            <p className="mb-3 text-[11px] font-bold tracking-wider text-[#718096] uppercase">
              BERKAS LAPORAN MAHASISWA
            </p>
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
                  <FileText size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-[#1A202C]">
                    {l.berkas}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#91A0B2]">
                    {l.ukuran} · Diunggah {l.tanggal}
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-[#E2E8F0] pt-3.5">
                <button
                  type="button"
                  onClick={() => openDocumentViewer(`/api/laporan-akhir/${l.id}/download`, l.berkas)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#2D3748] transition-colors hover:bg-[#F7FAFC]"
                >
                  <Eye size={13} />
                  Lihat PDF
                </button>
                <button
                  type="button"
                  onClick={() => { window.location.href = `/api/laporan-akhir/${l.id}/download`; }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#2D3748] transition-colors hover:bg-[#F7FAFC]"
                >
                  <Download size={13} />
                  Unduh
                </button>
              </div>
            </div>
          </section>

          {/* Kartu 2: Keputusan Review */}
          <section>
            <p className="mb-3 text-[11px] font-bold tracking-wider text-[#718096] uppercase">
              KEPUTUSAN REVIEW
            </p>
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
              {pending ? (
                <div className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#2D3748]">
                      Feedback untuk mahasiswa
                    </label>
                    <textarea
                      rows={4}
                      value={note}
                      onChange={(e) => {
                        setNote(e.target.value);
                        setErr("");
                      }}
                      placeholder="Tuliskan catatan (wajib jika meminta revisi)"
                      className="w-full rounded-xl border border-[#E2E8F0] bg-white p-3 text-xs leading-relaxed text-[#1A202C] placeholder:text-[#A0AEC0] focus:border-[#355275] focus:outline-none"
                    />
                    {err && (
                      <p className="mt-1.5 text-[11px] font-medium text-red-600">
                        {err}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2.5 pt-1">
                    <button
                      type="button"
                      onClick={setuju}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#355275] py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#29415D]"
                    >
                      <Check size={14} />
                      Setujui Laporan
                    </button>
                    <button
                      type="button"
                      onClick={revisi}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#FEB2B2] bg-[#FFF5F5] py-2.5 text-xs font-semibold text-[#C53030] transition-colors hover:bg-[#FED7D7]"
                    >
                      <X size={14} />
                      Minta Revisi
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <p className="text-[10px] font-bold tracking-wider text-[#718096] uppercase">
                    Feedback terkirim
                  </p>
                  <p className="mt-2 rounded-xl bg-[#F8FAFC] p-3 text-xs leading-6 text-[#2D3748]">
                    {l.feedback || "Tanpa catatan."}
                  </p>
                  <p className="mt-2.5 text-[11px] text-[#91A0B2]">
                    {l.feedbackOleh} · {l.feedbackTanggal}
                  </p>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Modal Pratinjau PDF */}
      {previewOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <FileText size={16} className="text-red-600" />
                <span className="text-xs font-bold text-[#1A202C]">
                  {l.berkas}
                </span>
              </div>
              <button
                onClick={() => setPreviewOpen(false)}
                className="rounded-lg p-1 text-[#718096] hover:bg-[#EDF2F7] hover:text-[#1A202C]"
              >
                <X size={16} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto bg-[#F8FAFC] p-8">
              <div className="mx-auto max-w-lg rounded-lg border border-[#E2E8F0] bg-white p-8 shadow-xs">
                <p className="text-center text-[11px] font-bold tracking-widest text-[#718096] uppercase">
                  LAPORAN AKHIR MAGANG
                </p>
                <h3 className="mt-3 text-center text-base font-bold text-[#1A202C]">
                  {l.judul}
                </h3>
                <div className="my-6 border-t border-[#E2E8F0]" />
                <div className="space-y-1.5 text-xs text-[#4A5568]">
                  <p>
                    <span className="font-semibold">Nama:</span> {l.nama}
                  </p>
                  <p>
                    <span className="font-semibold">NPM:</span> {l.npm}
                  </p>
                  <p>
                    <span className="font-semibold">Mitra:</span> {l.mitra}
                  </p>
                  <p>
                    <span className="font-semibold">Dosen Pembimbing:</span>{" "}
                    {l.dosen}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}