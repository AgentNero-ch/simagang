"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Eye, Lock, RefreshCcw, UploadCloud, X } from "lucide-react";
import { Badge } from "@/components/ui";
import { AreaField, GhostBtn, NavyBtn, PageHead, Panel, SectionTitle, SelectField, TextField } from "@/components/mhs-ui";
import { useIdentitas } from "@/lib/session";
import { apiFetch } from "@/lib/api";
import { openDocumentViewer } from "@/lib/viewer";

type S = "belum" | "menunggu" | "dipublikasi";
const jenisPerusahaanOptions = ["Kementerian", "BUMN", "Magenta", "Perusahaan Tbk"];
const predikat = (n: number) => (n >= 85 ? "A" : n >= 70 ? "B" : n >= 55 ? "C" : n >= 40 ? "D" : "E");

type NilaiApiResponse = {
  hasKonversi?: boolean;
  dosen?: string;
  defaultMitra?: string;
  defaultJenisPerusahaan?: string;
  defaultPosisi?: string;
  defaultPeriode?: string;
  status: S;
  status_db?: string;
  validasiAdmin?: "Menunggu" | "Disetujui" | "Revisi";
  item: {
    nama_perusahaan: string;
    jenis_perusahaan?: string;
    nama_pembimbing_mitra: string;
    posisi_divisi: string;
    periode_pelaksanaan: string;
    nilai_akhir: number;
    nilai_koreksi: number | null;
    predikat: string;
    catatan_evaluasi: string;
    catatan_admin: string;
    dosen: string;
    tgl_publikasi: string;
    dokumen: Array<{ id_dokumen: number; nama_file: string; downloadUrl: string }>;
  } | null;
};

export default function NilaiAkhirMhs() {
  const identitas = useIdentitas();
  const [s, setS] = useState<S>("belum");
  const [confirm, setConfirm] = useState(false);
  const [nama, setNama] = useState("");
  const [perusahaan, setPerusahaan] = useState("");
  const [jenisPerusahaan, setJenisPerusahaan] = useState("");
  const [pembimbing, setPembimbing] = useState("");
  const [posisi, setPosisi] = useState("");
  const [periode, setPeriode] = useState("");
  const [nilai, setNilai] = useState("");
  const [catatanEvaluasi, setCatatanEvaluasi] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [err, setErr] = useState("");
  const [draftMsg, setDraftMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const [data, setData] = useState<NilaiApiResponse | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadNilai = useCallback(async () => {
    try {
      const res = await apiFetch<NilaiApiResponse>("/api/nilai-akhir");
      setData(res);
      setS(res.status);
      if (res.item) {
        setPerusahaan(res.item.nama_perusahaan);
        setJenisPerusahaan(res.item.jenis_perusahaan || "");
        setPembimbing(res.item.nama_pembimbing_mitra);
        setPosisi(res.item.posisi_divisi);
        setPeriode(res.item.periode_pelaksanaan);
        setNilai(String(Math.round(res.item.nilai_akhir)));
        setCatatanEvaluasi(res.item.catatan_evaluasi);
      } else {
        if (res.defaultMitra) setPerusahaan((p) => p || res.defaultMitra || "");
        if (res.defaultJenisPerusahaan) setJenisPerusahaan((j) => j || res.defaultJenisPerusahaan || "");
        if (res.defaultPosisi) setPosisi((p) => p || res.defaultPosisi || "");
        if (res.defaultPeriode) setPeriode((p) => p || res.defaultPeriode || "");
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadNilai();
  }, [loadNilai]);

  useEffect(() => { if (identitas) setNama((n) => n || identitas.nama); }, [identitas]);
  const n = Number(nilai);
  const locked = s !== "belum";
  const nilaiInvalid = nilai !== "" && (Number.isNaN(n) || n < 0 || n > 100);
  const canSubmit =
    nama.trim() !== "" &&
    perusahaan.trim() !== "" &&
    jenisPerusahaan.trim() !== "" &&
    pembimbing.trim() !== "" &&
    posisi.trim() !== "" &&
    periode.trim() !== "" &&
    nilai !== "" &&
    !nilaiInvalid;

  const validasiAdmin = data?.validasiAdmin;
  const catatanAdmin = data?.item?.catatan_admin ?? "";
  const koreksiAdmin =
    data?.item?.nilai_koreksi !== null && data?.item?.nilai_koreksi !== undefined
      ? String(Math.round(data.item.nilai_koreksi))
      : "";

  const handlePickFiles = (picked: FileList | null) => {
    if (!picked) return;
    const validExt = /\.(pdf|jpg|jpeg|png)$/i;
    const next: File[] = [];
    for (const f of Array.from(picked)) {
      if (!validExt.test(f.name)) {
        setErr("Format berkas harus PDF, JPG, atau PNG.");
        if (fileRef.current) fileRef.current.value = "";
        return;
      }
      if (f.size > 5 * 1024 * 1024) {
        setErr("Ukuran berkas maksimal 5 MB.");
        if (fileRef.current) fileRef.current.value = "";
        return;
      }
      next.push(f);
    }
    setErr("");
    setDraftMsg("");
    setFiles((prev) => {
      const seen = new Set(prev.map((x) => `${x.name}:${x.size}`));
      return [...prev, ...next.filter((x) => !seen.has(`${x.name}:${x.size}`))];
    });
    if (fileRef.current) fileRef.current.value = "";
  };

  const submitNilai = async (action: "draft" | "submit") => {
    if (saving || !canSubmit) return;
    setErr("");
    setDraftMsg("");
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("action", action);
      fd.append("nama_perusahaan", perusahaan.trim());
      fd.append("jenis_perusahaan", jenisPerusahaan.trim());
      fd.append("nama_pembimbing_mitra", pembimbing.trim());
      fd.append("posisi_divisi", posisi.trim());
      fd.append("periode_pelaksanaan", periode.trim());
      fd.append("nilai_akhir", String(n));
      fd.append("catatan_evaluasi", catatanEvaluasi.trim());
      for (const f of files) {
        fd.append("files", f);
      }
      await apiFetch("/api/nilai-akhir", { method: "POST", body: fd });
      setFiles([]);
      setConfirm(false);
      await loadNilai();
      if (action === "draft") {
        setDraftMsg("Draft nilai akhir berhasil disimpan.");
      }
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Gagal menyimpan nilai akhir.");
    } finally {
      setSaving(false);
    }
  };

  if (s === "dipublikasi")
    return (
      <>
        <PageHead pill="AKADEMIK" title="Nilai Akhir Magang" desc="Hasil akhir penilaian kegiatan magang Anda." />
        <Panel className="space-y-6">
          <div className="flex items-start gap-3 rounded-2xl bg-emerald-50 p-5 text-emerald-800"><CheckCircle2 size={22} /><div><p className="text-sm font-extrabold">Nilai Resmi Dipublikasikan</p><p className="text-xs">Penilaian telah difinalisasi oleh admin.</p></div></div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl bg-[#F5F8FC] p-6">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#718096]">Nilai akhir magang</p>
              <p className="mt-2 text-5xl font-extrabold text-[#315780]">{koreksiAdmin || nilai || "88"}</p>
              {koreksiAdmin && <p className="text-[10px] text-amber-700">*Dikoreksi admin dari {nilai}</p>}
              <Badge tone="green">Predikat {predikat(Number(koreksiAdmin || nilai || 88))}</Badge>
            </div>
            <div className="rounded-2xl bg-[#F5F8FC] p-6"><p className="text-[10px] font-bold uppercase tracking-wider text-[#718096]">Dosen pendamping</p><p className="mt-2 text-sm font-extrabold">{data?.item?.dosen || data?.dosen || "-"}</p></div>
            <div className="rounded-2xl bg-[#F5F8FC] p-6"><p className="text-[10px] font-bold uppercase tracking-wider text-[#718096]">Tanggal publikasi</p><p className="mt-2 text-sm font-extrabold">{data?.item?.tgl_publikasi || "-"}</p></div>
          </div>
          {catatanAdmin && (
            <div className="rounded-xl border border-[#C9D9EA] bg-[#EAF1F8] px-5 py-4">
              <p className="text-[10px] font-bold tracking-wider text-[#315780]">CATATAN ADMIN</p>
              <p className="mt-1 text-xs text-[#4A5568] leading-5">{catatanAdmin}</p>
            </div>
          )}
        </Panel>
      </>
    );

  return (
    <>
      <PageHead pill="AKADEMIK" title="Input Nilai Akhir Magang" desc="Masukkan hasil penilaian yang diberikan oleh pembimbing dari mitra tempat Anda melaksanakan magang." />

      <Panel className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div><h2 className="text-sm font-extrabold text-black">Status Pengajuan Nilai</h2><p className="mt-1 text-[11px] text-[#718096]">Pantau proses pengajuan nilai akhir Anda.</p></div>
        <Badge tone={s === "menunggu" ? "amber" : data?.status_db === "draft" ? "blue" : "gray"}>
          {s === "menunggu" ? "Menunggu Verifikasi Admin" : data?.status_db === "draft" ? "Draft Tersimpan" : "Belum Diajukan"}
        </Badge>
      </Panel>

      {locked && (
        <>
          <div className="mb-5 flex items-start gap-3 rounded-2xl bg-amber-50 p-4 text-amber-800">
            <Lock size={17} className="mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-semibold leading-6">Pengajuan telah disimpan dengan status menunggu verifikasi. Formulir dikunci sementara sampai ada tindak lanjut admin.</p>
            </div>
          </div>
          {validasiAdmin === "Revisi" && catatanAdmin && (
            <div className="mb-5 flex items-start gap-3 rounded-2xl border border-[#F6C9C9] bg-[#FDECEC] px-5 py-4">
              <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[#D14343]" />
              <div>
                <p className="text-[10px] font-bold tracking-wider text-[#D14343]">ADMIN MEMINTA REVISI</p>
                <p className="mt-1 text-xs text-[#4A5568] leading-5">{catatanAdmin}</p>
                {koreksiAdmin && <p className="mt-1 text-xs font-semibold text-[#315780]">Nilai koreksi admin: <strong>{koreksiAdmin}</strong></p>}
              </div>
            </div>
          )}
          {validasiAdmin === "Disetujui" && (
            <div className="mb-5 flex items-start gap-3 rounded-2xl border border-[#BFE3CC] bg-[#EAF6EF] px-5 py-4">
              <RefreshCcw size={16} className="mt-0.5 shrink-0 text-[#2F855A]" />
              <div>
                <p className="text-[10px] font-bold tracking-wider text-[#2F855A]">NILAI DISETUJUI ADMIN</p>
                {catatanAdmin && <p className="mt-1 text-xs text-[#4A5568]">{catatanAdmin}</p>}
              </div>
            </div>
          )}
        </>
      )}

      {!locked && validasiAdmin === "Revisi" && catatanAdmin && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-[#F6C9C9] bg-[#FDECEC] px-5 py-4">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[#D14343]" />
          <div>
            <p className="text-[10px] font-bold tracking-wider text-[#D14343]">ADMIN MEMINTA REVISI</p>
            <p className="mt-1 text-xs text-[#4A5568] leading-5">{catatanAdmin}</p>
          </div>
        </div>
      )}

      <Panel className="mb-5 !bg-[#F5F8FC]">
        <h2 className="text-sm font-extrabold text-black">Informasi Pengajuan</h2>
        <p className="mt-2 text-[11px] leading-5 text-[#718096]">Isilah formulir berdasarkan hasil penilaian resmi dari mitra. Lampirkan dokumen penilaian sebagai bukti pendukung. Data yang dikirim akan diteruskan untuk proses verifikasi admin.</p>
      </Panel>

      <Panel>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField required label="Nama Mahasiswa" value={nama} onChange={setNama} readOnly={locked} placeholder="Contoh: Nadia Putri" />
          <TextField required label="NPM" value={identitas?.npm ?? ""} readOnly />
        </div>

        <SectionTitle hint="Lengkapi informasi tempat pelaksanaan magang.">Informasi Mitra Magang</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField required label="Nama Perusahaan / Instansi" value={perusahaan} onChange={setPerusahaan} readOnly={locked} placeholder="Contoh: PT Telkom Indonesia" />
          {locked ? (
            <TextField label="Jenis Perusahaan" value={jenisPerusahaan || "-"} readOnly />
          ) : (
            <SelectField
              required
              label="Jenis Perusahaan"
              placeholder="Pilih jenis perusahaan"
              options={jenisPerusahaanOptions}
              value={jenisPerusahaan}
              onChange={setJenisPerusahaan}
              hint="Otomatis mengikuti data konversi magang Anda."
            />
          )}
          <TextField required label="Nama Pembimbing Mitra" value={pembimbing} onChange={setPembimbing} readOnly={locked} placeholder="Nama pembimbing lapangan" />
          <TextField required label="Posisi / Divisi" value={posisi} onChange={setPosisi} readOnly={locked} placeholder="Web Developer" />
          <TextField className="sm:col-span-2" required label="Periode Pelaksanaan Magang" value={periode} onChange={setPeriode} readOnly={locked} placeholder="Juli – September 2026" />
        </div>

        <SectionTitle hint="Masukkan nilai berdasarkan penilaian dari mitra.">Hasil Penilaian Magang</SectionTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <TextField required type="number" label="Nilai Akhir (0–100)" value={nilai} onChange={(v) => { setNilai(v); setErr(""); setDraftMsg(""); }} readOnly={locked} placeholder="Masukkan nilai" hint="Masukkan nilai sesuai dokumen resmi mitra." />
            {nilaiInvalid && (
              <p className="mt-1.5 text-xs font-semibold text-red-600">Nilai harus berada pada rentang 0 sampai 100.</p>
            )}
          </div>
          <div>
            <span className="mb-2 block text-[10px] font-bold uppercase tracking-wider text-[#718096]">Predikat Nilai</span>
            <div className="flex h-[42px] items-center rounded-xl bg-[#F5F8FC] px-4 text-sm font-extrabold text-[#315780]">{nilai === "" || n < 0 || n > 100 ? "-" : predikat(n)}</div>
            <span className="mt-1.5 block text-[10px] text-[#91A0B2]">Predikat dihitung otomatis oleh sistem.</span>
          </div>
          <AreaField className="sm:col-span-2" label="Catatan Evaluasi Pembimbing" value={catatanEvaluasi} onChange={setCatatanEvaluasi} readOnly={locked} placeholder="Masukkan catatan atau evaluasi dari pembimbing mitra..." />
        </div>

        <SectionTitle hint={locked ? "Bukti penilaian resmi dari mitra." : "Unggah Sertifikat Mitra dan Rekap Penilaian"}>Dokumen Pendukung</SectionTitle>
        {locked ? (
          <div className="space-y-2.5">
            {(data?.item?.dokumen ?? []).map((f) => (
              <div key={f.id_dokumen} className="flex items-center justify-between gap-3 rounded-xl border border-[#E4EAF1] bg-[#F5F8FC] px-4 py-3">
                <span className="truncate text-xs font-bold text-black">{f.nama_file}</span>
                <button
                  type="button"
                  onClick={() => openDocumentViewer(f.downloadUrl, f.nama_file)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#DCE5EF] bg-white px-3 py-1.5 text-[11px] font-bold text-[#315780] transition hover:bg-[#EAF1F8]"
                >
                  <Eye size={12} /> Lihat
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div>
            {(data?.item?.dokumen ?? []).length > 0 && (
              <div className="mb-3 space-y-2">
                <p className="text-[11px] font-bold text-[#315780]">Dokumen tersimpan pada draft:</p>
                {(data?.item?.dokumen ?? []).map((f) => (
                  <div key={f.id_dokumen} className="flex items-center justify-between gap-3 rounded-xl border border-[#C9D9EA] bg-[#EAF1F8] px-4 py-2.5">
                    <span className="truncate text-xs font-bold text-[#263B5B]">{f.nama_file}</span>
                    <button
                      type="button"
                      onClick={() => openDocumentViewer(f.downloadUrl, f.nama_file)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#B9CCE0] bg-white px-3 py-1 text-[11px] font-bold text-[#315780] hover:bg-[#F5F8FC]"
                    >
                      <Eye size={12} /> Lihat
                    </button>
                  </div>
                ))}
              </div>
            )}
            <input ref={fileRef} type="file" multiple accept=".pdf,.jpg,.jpeg,.png" className="hidden" onChange={(e) => handlePickFiles(e.target.files)} />
            <div onClick={() => fileRef.current?.click()} className="flex cursor-pointer flex-col items-center rounded-2xl border border-dashed border-[#B9CCE0] bg-[#F5F8FC] px-6 py-9 text-center">
              <UploadCloud size={28} className="text-[#315780]" />
              <p className="mt-3 text-sm font-bold text-black">{files.length > 0 ? `${files.length} file baru dipilih` : "Klik untuk mengunggah dokumen"}</p>
              <p className="mt-1 text-[11px] text-[#718096]">Format PDF, JPG, atau PNG (maksimal 5 MB)</p>
            </div>
            {files.length > 0 && (
              <div className="mt-3 space-y-2">
                {files.map((f, idx) => (
                  <div key={`${f.name}-${f.size}-${idx}`} className="flex items-center justify-between gap-3 rounded-xl border border-[#E4EAF1] bg-[#F5F8FC] px-4 py-2.5">
                    <span className="truncate text-xs font-bold text-black">{f.name}</span>
                    <button
                      type="button"
                      aria-label={`Hapus ${f.name}`}
                      onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                      className="shrink-0 text-red-500 hover:text-red-700"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {draftMsg && <p className="mt-2 text-xs font-semibold text-emerald-700">{draftMsg}</p>}
            {err && <p className="mt-2 text-xs font-semibold text-red-600">{err}</p>}
          </div>
        )}

        {!locked && (
          <div className="mt-6 flex justify-end gap-3 border-t border-[#E4EAF1] pt-5">
            <GhostBtn disabled={!canSubmit || saving} onClick={() => submitNilai("draft")}>Simpan Draft</GhostBtn>
            <NavyBtn disabled={!canSubmit || saving} onClick={() => setConfirm(true)}>Kirim</NavyBtn>
          </div>
        )}
      </Panel>

      {confirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#172B45]/60 p-4 backdrop-blur-sm" onClick={() => setConfirm(false)}>
          <div role="dialog" aria-modal="true" className="w-full max-w-md rounded-3xl bg-white p-7 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-base font-extrabold text-[#315780]">Konfirmasi Pengajuan</h2>
            <p className="mt-3 text-sm leading-7 text-[#718096]">Apakah Anda yakin ingin mengirim nilai akhir magang kepada admin? Pastikan informasi dan dokumen yang diunggah sudah benar.</p>
            <div className="mt-5 rounded-2xl bg-[#F5F8FC] p-4"><p className="text-[11px] text-[#718096]">Nilai yang diajukan</p><p className="mt-1 text-3xl font-extrabold text-[#315780]">{nilai}</p></div>
            <div className="mt-6 flex justify-end gap-3"><GhostBtn onClick={() => setConfirm(false)}>Batal</GhostBtn><NavyBtn disabled={saving} onClick={() => submitNilai("submit")}>{saving ? "Mengirim..." : "Ya, Kirim"}</NavyBtn></div>
          </div>
        </div>
      )}
    </>
  );
}
