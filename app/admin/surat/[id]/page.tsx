"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { AlertTriangle, Check, FileText, X } from "lucide-react";
import { Area, Back, Btn, Field, Modal, Panel, Pill, StatusChip, chipOf } from "@/components/adm-ui";
import { useAdminStatus } from "@/lib/admin-store";
import { openDocumentViewer } from "@/lib/viewer";

export default function DetailSurat() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { surat, setSurat, ready } = useAdminStatus();
  const s = surat.find((x) => x.id === id);
  const pending = s?.status === "Menunggu";

  // Nomor surat & Reject modal state
  const [nomorSurat, setNomorSurat] = useState("");
  const [errMsg, setErrMsg] = useState("");
  const [showReject, setShowReject] = useState(false);
  const [alasan, setAlasan] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (s?.nomor_surat) {
      setNomorSurat((prev) => prev || s.nomor_surat || "");
    }
  }, [s?.nomor_surat]);

  const setuju = async () => {
    if (!s || !nomorSurat.trim() || saving) return;
    setErrMsg("");
    setSaving(true);
    try {
      await setSurat(s.id, "Disetujui", undefined, nomorSurat.trim());
      router.push("/admin/surat");
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Gagal menerbitkan surat.");
    } finally {
      setSaving(false);
    }
  };
  const tolak = async () => {
    if (!s || !alasan.trim() || saving) return;
    setErrMsg("");
    setSaving(true);
    try {
      await setSurat(s.id, "Ditolak", alasan.trim());
      setShowReject(false);
      router.push("/admin/surat");
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Gagal menolak surat.");
    } finally {
      setSaving(false);
    }
  };

  if (!ready) return null;
  if (!s) {
    return (
      <>
        <Back href="/admin/surat" />
        <Panel className="text-center">
          <p className="text-sm font-extrabold text-black">Pengajuan surat tidak ditemukan</p>
          <p className="mt-1 text-xs text-[#718096]">Data mungkin sudah dihapus atau tautan yang dibuka salah.</p>
        </Panel>
      </>
    );
  }

  return (
    <>
      <Back href="/admin/surat" />
      <div className="mb-4 flex items-center gap-3"><Pill>DETAIL PENGAJUAN</Pill><StatusChip tone={chipOf(s.status)}>{s.status}</StatusChip></div>

      {/* Alasan penolakan banner (jika sudah ditolak) */}
      {s.status === "Ditolak" && s.alasanPenolakan && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-[#F6C9C9] bg-[#FDECEC] px-5 py-4">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[#D14343]" />
          <div>
            <p className="text-[10px] font-bold tracking-wider text-[#D14343]">ALASAN PENOLAKAN</p>
            <p className="mt-1 text-xs text-[#7B2020]">{s.alasanPenolakan}</p>
          </div>
        </div>
      )}

      <Panel className="space-y-2">
        <p className="text-[10px] font-bold tracking-wider text-[#315780]">FORMULIR PENDAFTARAN</p>
        <h2 className="border-b border-[#E4EAF1] pb-3 text-base font-extrabold text-black">Data Mahasiswa</h2>
        <div className="grid gap-x-6 gap-y-4 pt-3 sm:grid-cols-2">
          <Field label="Nama lengkap mahasiswa" value={s.nama} readOnly />
          <Field label="NPM / Nomor pokok mahasiswa" value={s.npm} readOnly />
          <Field label="Fakultas" value={s.fakultas} readOnly />
          <Field label="Program studi" value={s.program_studi} readOnly />
          <Field label="Semester" value={String(s.semester)} readOnly />
          <Field label="Tahun akademik" value={s.tahun_akademik} readOnly />
          <Field label="Alamat rumah" value={s.alamat_rumah} readOnly />
          <Field label="No handphone" value={s.no_handphone} readOnly />
        </div>
        <h2 className="border-b border-[#E4EAF1] pb-3 pt-6 text-base font-extrabold text-black">Data Perusahaan / Mitra</h2>
        <div className="grid gap-x-6 gap-y-4 pt-3 sm:grid-cols-2">
          <Field label="Subjek penerima / ditujukan kepada" value={s.subjek_penerima} readOnly />
          <Field label="Nama perusahaan" value={s.perusahaan} readOnly />
          <Field label="Jenis perusahaan" value={s.jenis_perusahaan || "-"} readOnly />
          <Field label="Durasi magang" value={s.durasi} readOnly />
          <Field className="sm:col-span-2" label="Alamat perusahaan" value={s.alamat_perusahaan} readOnly />
          <Field className="sm:col-span-2" label="Posisi magang" value={s.posisi_magang} readOnly />
          <Field className="sm:col-span-2" label="Email mahasiswa" value={s.email_mahasiswa} readOnly hint="Salinan surat digital akan dikirimkan ke email ini." />
        </div>
      </Panel>

      <Panel className="mt-6 max-w-md space-y-3">
        <p className="text-[10px] font-bold tracking-wider text-[#315780]">SURAT REKOMENDASI</p>
        <h3 className="text-sm font-extrabold text-black">SURAT REKOMENDASI OTOMATIS</h3>
        <p className="text-[11px] text-[#718096]">
          {pending
            ? "Masukkan nomor surat sesuai format resmi prodi lalu setujui untuk menerbitkan PDF, atau tolak dengan menyertakan alasan penolakan."
            : `Pengajuan ini sudah ${s.status.toLowerCase()}.`}
        </p>
        {pending ? (
          <Field
            label="Nomor surat *"
            value={nomorSurat}
            onChange={(v) => {
              setNomorSurat(v);
              setErrMsg("");
            }}
            placeholder="Contoh: SK. No. 92/DIKTI/Kep/1996"
            hint="Nomor surat yang diinput akan dicetak pada kop surat PDF."
          />
        ) : (
          s.nomor_surat && <Field label="Nomor surat" value={s.nomor_surat} readOnly />
        )}
        {pending && !nomorSurat.trim() && (
          <p className="text-[10px] text-amber-700">Isi nomor surat terlebih dahulu sebelum menyetujui.</p>
        )}
        {errMsg && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-600">{errMsg}</p>}
        {s.status === "Disetujui" && s.file_surat ? (
          <Btn
            className="w-full !py-2.5"
            onClick={() =>
              openDocumentViewer(
                `/api/surat/${s.id}/download`,
                `Surat Rekomendasi - ${s.perusahaan}.pdf`
              )
            }
          >
            <FileText size={13} />Lihat Surat PDF
          </Btn>
        ) : pending ? (
          <>
            <Btn className="w-full !py-2.5" disabled={!nomorSurat.trim() || saving} onClick={setuju}><Check size={13} />{saving ? "Memproses..." : "Terbitkan dan Setujui"}</Btn>
            <Btn variant="danger" className="w-full !py-2.5" disabled={saving} onClick={() => setShowReject(true)}><X size={13} />Tolak Pengajuan</Btn>
          </>
        ) : null}
      </Panel>

      {/* Modal Tolak dengan Alasan */}
      <Modal open={showReject} onClose={() => setShowReject(false)} title="Tolak Pengajuan Surat Rekomendasi">
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl bg-[#FFF3D6] px-4 py-3">
            <AlertTriangle size={15} className="mt-0.5 shrink-0 text-[#C98A1B]" />
            <p className="text-[11px] text-[#7B5B0A]">
              Alasan penolakan <strong>wajib diisi</strong> dan akan ditampilkan kepada mahasiswa agar dapat memperbaiki pengajuannya.
            </p>
          </div>
          <Area
            label="Alasan Penolakan *"
            placeholder="Contoh: Data perusahaan tidak lengkap. Mohon lengkapi alamat perusahaan dan nomor telepon PIC sebelum mengajukan ulang."
            value={alasan}
            onChange={setAlasan}
            rows={4}
          />
          <div className="flex justify-end gap-3 border-t border-[#E4EAF1] pt-4">
            <Btn variant="outline" onClick={() => setShowReject(false)}>Batal</Btn>
            <Btn variant="danger" disabled={!alasan.trim()} onClick={tolak}><X size={12} />Konfirmasi Tolak</Btn>
          </div>
        </div>
      </Modal>
    </>
  );
}
