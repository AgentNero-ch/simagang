"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Download, Edit3, Eye, X } from "lucide-react";
import { Badge } from "@/components/ui";
import { GhostBtn, NavyBtn, PageHead, Panel, SectionTitle, SelectField, TextField, Tracker } from "@/components/mhs-ui";
import { useIdentitas } from "@/lib/session";
import { SuratItem, useAdminStatus } from "@/lib/admin-store";
import { apiFetch } from "@/lib/api";
import { openDocumentViewer } from "@/lib/viewer";

const steps = ["Diajukan", "Diverifikasi Admin", "Surat Terbit", "Email Terkirim"];
const semesterOptions = ["Semester 5", "Semester 6", "Semester 7"];
const jenisPerusahaanOptions = ["Kementerian", "BUMN", "Magenta", "Perusahaan Tbk"];
const empty = {
  nama: "",
  fakultas: "Fakultas Ilmu Komputer dan Teknologi Informasi",
  prodi: "Sistem Informasi",
  semester: "",
  tahun: "PTA 2026/2027",
  alamat: "",
  hp: "",
  subjek: "",
  perusahaan: "",
  jenisPerusahaan: "",
  alamatPerusahaan: "",
  durasi: "",
  posisi: "",
  email: "",
};

export default function SuratRekomendasi() {
  const identitas = useIdentitas();
  const { surat, refresh } = useAdminStatus();
  const [f, setF] = useState(empty);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const set = (k: keyof typeof empty) => (v: string) => {
    setF((p) => ({ ...p, [k]: v }));
    setErr("");
  };
  useEffect(() => {
    if (!identitas) return;

    setF((p) => ({
      ...p,
      nama: identitas.nama,
      fakultas: "Fakultas Ilmu Komputer dan Teknologi Informasi",
      prodi: "Sistem Informasi",
    }));
  }, [identitas]);

  const hasPending = surat.some(
    (s) => s.status_db === "menunggu" || s.status_db === "perlu_perbaikan"
  );

  useEffect(() => {
    const sync = () => {
      if (document.visibilityState === "visible") {
        refresh();
      }
    };
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [refresh]);

  useEffect(() => {
    if (!hasPending) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        refresh();
      }
    }, 5000);
    return () => window.clearInterval(id);
  }, [hasPending, refresh]);

  const resetForm = () => {
    setEditingId(null);
    setErr("");
    setF({
      ...empty,
      nama: identitas?.nama ?? "",
      fakultas: "Fakultas Ilmu Komputer dan Teknologi Informasi",
      prodi: "Sistem Informasi",
    });
  };

  const startEditRejected = (s: SuratItem) => {
    setEditingId(s.id);
    setErr("");
    setF({
      nama: identitas?.nama ?? s.nama,
      fakultas: s.fakultas || "Fakultas Ilmu Komputer dan Teknologi Informasi",
      prodi: s.program_studi || "Sistem Informasi",
      semester: s.semester >= 5 && s.semester <= 7 ? `Semester ${s.semester}` : "",
      tahun: s.tahun_akademik || "PTA 2026/2027",
      alamat: s.alamat_rumah || "",
      hp: s.no_handphone || "",
      subjek: s.subjek_penerima || "",
      perusahaan: s.perusahaan || "",
      jenisPerusahaan: s.jenis_perusahaan || "",
      alamatPerusahaan: s.alamat_perusahaan || "",
      durasi: String(s.durasi_magang || ""),
      posisi: s.posisi_magang || "",
      email: s.email_mahasiswa || "",
    });
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const semesterNum = parseInt(f.semester.replace(/\D/g, ""), 10);
  const semesterValid = semesterNum >= 5 && semesterNum <= 7;
  const jenisValid = jenisPerusahaanOptions.includes(f.jenisPerusahaan);
  const durasiValid = /^\d+(\s*bulan)?$/i.test(f.durasi.trim()) && parseInt(f.durasi, 10) > 0;
  const emailTrim = f.email.trim();
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim);

  const valid =
    Object.values(f).every((v) => v.trim() !== "") &&
    semesterValid &&
    jenisValid &&
    durasiValid &&
    emailValid &&
    !!identitas?.npm;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || submitting) return;
    setErr("");
    setSubmitting(true);
    try {
      const payload = {
        fakultas: f.fakultas,
        program_studi: f.prodi,
        semester: semesterNum,
        tahun_akademik: f.tahun,
        alamat_rumah: f.alamat,
        no_handphone: f.hp,
        subjek_penerima: f.subjek,
        nama_perusahaan: f.perusahaan,
        jenis_perusahaan: f.jenisPerusahaan,
        alamat_perusahaan: f.alamatPerusahaan,
        durasi_magang: parseInt(f.durasi, 10),
        posisi_magang: f.posisi,
        email_mahasiswa: f.email.trim(),
      };
      if (editingId) {
        await apiFetch(`/api/surat/${editingId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch("/api/surat", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      await refresh();
      resetForm();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Gagal mengajukan surat.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <PageHead pill="LAYANAN AKADEMIK" title="Pengajuan Surat Rekomendasi Magang" desc="Diterbitkan secara digital dengan tanda tangan digital verifikasi resmi sebagai pengganti tanda tangan basah." />
      <form onSubmit={submit}>
        <Panel>
          <p className="text-[10px] font-bold tracking-wider text-[#315780]">FORMULIR PENDAFTARAN</p>
          {editingId && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C9D9EA] bg-[#EAF1F8] px-4 py-3 text-xs text-[#263B5B]">
              <span>
                Mode perbaikan pengajuan <b>{f.perusahaan || `#${editingId}`}</b> — perbaiki data lalu klik <b>Simpan &amp; Ajukan Ulang</b>.
              </span>
              <button type="button" onClick={resetForm} className="inline-flex items-center gap-1 font-bold text-[#315780] hover:underline">
                <X size={13} /> Batal Edit
              </button>
            </div>
          )}
          
          <SectionTitle>Data Mahasiswa</SectionTitle>
          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <TextField label="Nama lengkap mahasiswa" value={f.nama} readOnly/>
            <TextField label="NPM / Nomor pokok mahasiswa" value={identitas?.npm ?? ""} readOnly />
            <TextField label="Fakultas"  value="Fakultas Ilmu Komputer dan Teknologi Informasi" readOnly/>
            <TextField label="Program studi" value="Sistem Informasi"readOnly />
            <SelectField
              label="Semester"
              required
              placeholder="Pilih semester (5 - 7)"
              options={semesterOptions}
              value={f.semester}
              onChange={set("semester")}
              hint="Pengajuan surat rekomendasi hanya tersedia untuk mahasiswa semester 5 sampai 7."
            />
            <TextField label="Tahun akademik" value={f.tahun} onChange={set("tahun")} placeholder="Contoh: PTA 2026/2027" />
            <TextField label="Alamat rumah" value={f.alamat} onChange={set("alamat")} placeholder="Contoh: Jl. Kelapa Dua" />
            <TextField label="No handphone" value={f.hp} onChange={set("hp")} placeholder="Contoh: 081234567890" />
          </div>

          <SectionTitle>Data Perusahaan / Mitra</SectionTitle>
          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <TextField label="Subjek penerima / ditujukan kepada" value={f.subjek} onChange={set("subjek")} placeholder="Contoh : HRD Manager" />
            <TextField label="Nama perusahaan" value={f.perusahaan} onChange={set("perusahaan")} placeholder="Contoh : PT. Telkom Indonesia" />
            <SelectField
              label="Jenis perusahaan"
              required
              placeholder="Pilih jenis perusahaan"
              options={jenisPerusahaanOptions}
              value={f.jenisPerusahaan}
              onChange={set("jenisPerusahaan")}
              hint="Kampus hanya menerima instansi Kementerian, BUMN, Magenta, atau Perusahaan Tbk."
            />
            <TextField label="Durasi magang" value={f.durasi} onChange={set("durasi")} placeholder="Contoh: 3 bulan" hint="Masukkan durasi dalam bulan, misalnya 3 bulan atau 6 bulan." />
            <TextField className="sm:col-span-2" label="Alamat perusahaan" value={f.alamatPerusahaan} onChange={set("alamatPerusahaan")} placeholder="Contoh : Jl. Kelapa Dua" />
            <TextField className="sm:col-span-2" label="Posisi magang" value={f.posisi} onChange={set("posisi")} placeholder="Contoh : Web Developer" />
            <div className="sm:col-span-2">
              <TextField type="email" label="Email mahasiswa" value={f.email} onChange={set("email")} placeholder="Contoh : nadia@gmail.com" hint="Salinan surat digital akan dikirimkan ke email ini." />
              {emailTrim.length > 0 && !emailValid && (
                <p className="mt-1.5 text-[11px] font-semibold text-red-600">Format email mahasiswa tidak valid (contoh: nama@domain.com).</p>
              )}
            </div>
          </div>

          <div className="mt-6 flex flex-col items-start gap-3 border-t border-[#E4EAF1] pt-5 sm:flex-row sm:items-center">
            <NavyBtn type="submit" disabled={!valid || submitting} className="sm:min-w-[260px]">
              {submitting ? "Mengajukan..." : editingId ? "Simpan & Ajukan Ulang" : "Ajukan Surat Rekomendasi"}
            </NavyBtn>
            {err ? (
              <p className="text-[11px] font-semibold text-red-600">{err}</p>
            ) : !valid ? (
              <p className="text-[11px] text-amber-700">Mohon lengkapi seluruh field di atas untuk mengajukan permohonan.</p>
            ) : null}
          </div>
        </Panel>
      </form>

      <h2 className="mb-4 mt-12 text-lg font-extrabold text-black">Riwayat Permohonan Surat Rekomendasi</h2>

      {/* Riwayat dari admin store (pengajuan tercatat di suratList) */}
      {surat.filter((s) => s.status === "Ditolak" && s.alasanPenolakan).length > 0 && (
        <div className="mb-4 space-y-3">
          {surat.filter((s) => s.status === "Ditolak" && s.alasanPenolakan).map((s) => (
            <Panel key={s.id} className="border-[#F6C9C9] !bg-[#FDECEC] !p-5">
              <div className="flex items-start gap-3">
                <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[#D14343]" />
                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    <p className="text-sm font-extrabold text-[#7B2020]">{s.perusahaan}</p>
                    <Badge tone="red">Ditolak</Badge>
                  </div>
                  <p className="mt-1 text-[11px] text-[#91A0B2]">Tanggal: {s.tanggal}</p>
                  <div className="mt-3 rounded-xl bg-white px-4 py-3">
                    <p className="text-[10px] font-bold tracking-wider text-[#D14343]">ALASAN PENOLAKAN ADMIN</p>
                    <p className="mt-1 text-xs text-[#4A5568] leading-5">{s.alasanPenolakan}</p>
                  </div>
                  <p className="mt-2 text-[10px] text-[#91A0B2]">Perbaiki data sesuai catatan di atas, lalu ajukan ulang langsung pada pengajuan ini.</p>
                  <button
                    type="button"
                    onClick={() => startEditRejected(s)}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#315780] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#263B5B]"
                  >
                    <Edit3 size={13} /> Perbaiki &amp; Ajukan Ulang
                  </button>
                </div>
              </div>
            </Panel>
          ))}
        </div>
      )}

      {surat.filter((s) => s.status_db !== "ditolak").length === 0 ? (
        <Panel className="py-10 text-center">
          <p className="text-sm font-extrabold text-black">Belum ada riwayat permohonan</p>
          <p className="mt-2 text-xs text-[#718096]">Isi formulir diatas untuk mengajukan surat rekomendasi magang.</p>
        </Panel>
      ) : (
        <div className="space-y-4">
          {surat.filter((s) => s.status_db !== "ditolak").map((r) =>
            r.status === "Disetujui" ? (
              <Panel key={r.id} className="space-y-4 !p-5">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-extrabold text-black">{r.perusahaan}</p>
                      <Badge tone="green">Disetujui</Badge>
                    </div>
                    <p className="mt-1 text-[11px] text-[#718096]">
                      {identitas?.nama ?? r.nama} · {identitas?.npm ?? r.npm} · Tanggal Terbit: <b className="text-black">{r.tgl_terbit_fmt || r.tanggal}</b>
                      {r.nomor_surat ? ` · No. ${r.nomor_surat}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <GhostBtn
                      className="!px-4 !py-2.5"
                      onClick={() => openDocumentViewer(`/api/surat/${r.id}/download`, `Surat Rekomendasi - ${r.perusahaan}.pdf`)}
                    >
                      <Eye size={13} /> Lihat Surat
                    </GhostBtn>
                    <NavyBtn
                      className="!px-4 !py-2.5"
                      onClick={() => {
                        window.location.href = `/api/surat/${r.id}/download?t=${Date.now()}`;
                      }}
                    >
                      <Download size={13} /> Unduh
                    </NavyBtn>
                  </div>
                </div>
                <Tracker steps={steps} done={r.doneSteps ?? 3} />
              </Panel>
            ) : (
              <Panel key={r.id} className="space-y-4 !p-5">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-extrabold text-black">{r.perusahaan}</p><Badge tone="amber">{r.status}</Badge>
                </div>
                <p className="text-[11px] text-[#718096]">Tanggal: {r.tanggal} · Durasi: {r.durasi} · Penerima: {r.subjek_penerima}</p>
                <Tracker steps={steps} done={r.doneSteps ?? 1} />
              </Panel>
            )
          )}
        </div>
      )}
    </>
  );
}
