"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { AlertTriangle, Check, ClipboardCheck, FileText, RefreshCcw, X } from "lucide-react";
import { Area, Back, Btn, Field, Modal, Panel, Pill, StatusChip } from "@/components/adm-ui";
import { useAdminStatus } from "@/lib/admin-store";
import { apiFetch } from "@/lib/api";
import { openDocumentViewer } from "@/lib/viewer";

const predikat = (n: number) => (n >= 85 ? "A" : n >= 70 ? "B" : n >= 55 ? "C" : n >= 40 ? "D" : "E");
const validasiChip = (v: string) =>
  v === "Disetujui" ? "green" : v === "Revisi" ? "red" : "amber";

type NilaiDetail = {
  id: string;
  nama: string;
  npm: string;
  dosen: string;
  nama_perusahaan: string;
  jenis_perusahaan?: string;
  nama_pembimbing_mitra: string;
  posisi_divisi: string;
  periode_pelaksanaan: string;
  nilai: string;
  nilai_koreksi: string;
  catatan_evaluasi: string;
  catatan_admin: string;
  validasi: "Menunggu" | "Disetujui" | "Revisi";
  dokumen: Array<{ id_dokumen: number; nama_file: string; downloadUrl: string }>;
};

export default function DetailNilaiAkhir() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { setNilaiStatus } = useAdminStatus();

  const [base, setBase] = useState<NilaiDetail | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [catatan, setCatatan] = useState("");
  const [koreksi, setKoreksi] = useState("");
  const [errMsg, setErrMsg] = useState("");
  const [showApprove, setShowApprove] = useState(false);
  const [showRevisi, setShowRevisi] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch<{ item: NilaiDetail }>(`/api/nilai-akhir/${id}`)
      .then((res) => {
        setBase(res.item);
        setCatatan(res.item.catatan_admin || "");
        setKoreksi(res.item.nilai_koreksi || "");
      })
      .catch(() => {
        setNotFound(true);
      });
  }, [id]);

  if (notFound) {
    return (
      <>
        <Back href="/admin/nilai-akhir" />
        <Panel className="text-center">
          <p className="text-sm font-extrabold text-black">Data nilai akhir tidak ditemukan</p>
          <p className="mt-1 text-xs text-[#718096]">Data mungkin belum dibuat atau tautan yang dibuka tidak valid.</p>
        </Panel>
      </>
    );
  }
  if (!base) return null;

  const validasi = base.validasi;
  const catatanAda = base.catatan_admin;
  const koreksiAda = base.nilai_koreksi;
  const sudahDiputuskan = validasi !== "Menunggu";
  const koreksiTrim = koreksi.trim();
  const koreksiNum = Number(koreksiTrim);
  const koreksiInvalid =
    koreksiTrim !== "" &&
    (Number.isNaN(koreksiNum) || koreksiNum < 0 || koreksiNum > 100);

  const approve = async () => {
    if (saving || koreksiInvalid) return;
    setErrMsg("");
    setSaving(true);
    try {
      await setNilaiStatus(base.id, "Disetujui", catatan.trim(), koreksiTrim || undefined);
      setShowApprove(false);
      router.push("/admin/nilai-akhir");
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Gagal menyimpan keputusan nilai.");
    } finally {
      setSaving(false);
    }
  };

  const revisi = async () => {
    if (!catatan.trim() || saving || koreksiInvalid) return;
    setErrMsg("");
    setSaving(true);
    try {
      await setNilaiStatus(base.id, "Revisi", catatan.trim(), koreksiTrim || undefined);
      setShowRevisi(false);
      router.push("/admin/nilai-akhir");
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Gagal menyimpan permintaan revisi.");
    } finally {
      setSaving(false);
    }
  };

  const nilaiAngka = Number(base.nilai);
  const nilaiValid = !isNaN(nilaiAngka) && base.nilai !== "-";

  return (
    <>
      <Back href="/admin/nilai-akhir" />
      <div className="mb-3 flex items-center gap-3">
        <Pill>VALIDASI NILAI AKHIR</Pill>
        <StatusChip tone={validasiChip(validasi)}>
          {validasi === "Menunggu" ? "Menunggu Validasi" : validasi}
        </StatusChip>
      </div>
      <h1 className="text-2xl font-extrabold text-black">{base.nama}</h1>
      <p className="mb-6 mt-1 text-xs text-[#718096]">NPM : {base.npm} · Dosen: {base.dosen}</p>

      {/* Banner sudah diputuskan */}
      {sudahDiputuskan && (
        <div className={`mb-5 flex items-start gap-3 rounded-2xl px-5 py-4 ${validasi === "Disetujui" ? "border border-[#BFE3CC] bg-[#EAF6EF]" : "border border-[#F6C9C9] bg-[#FDECEC]"}`}>
          {validasi === "Disetujui" ? <Check size={16} className="mt-0.5 shrink-0 text-[#2F855A]" /> : <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[#D14343]" />}
          <div>
            <p className={`text-[10px] font-bold tracking-wider ${validasi === "Disetujui" ? "text-[#2F855A]" : "text-[#D14343]"}`}>
              {validasi === "Disetujui" ? "NILAI DISETUJUI" : "REVISI DIMINTA"}
            </p>
            {catatanAda && <p className="mt-1 text-xs text-[#4A5568]">{catatanAda}</p>}
            {koreksiAda && <p className="mt-1 text-xs font-semibold text-[#315780]">Nilai koreksi admin: <strong>{koreksiAda}</strong></p>}
          </div>
        </div>
      )}

      {/* Panel data nilai mahasiswa */}
      <Panel className="mb-5 space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nama Mahasiswa" value={base.nama} readOnly />
          <Field label="NPM" value={base.npm} readOnly />
        </div>
        <div>
          <h2 className="mb-4 flex items-center gap-2 text-sm font-extrabold text-black">
            <span className="flex h-6 w-6 items-center justify-center rounded bg-[#E4ECF5] text-[#315780]"><FileText size={13} /></span>
            Informasi Mitra Magang
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nama Perusahaan / Instansi" value={base.nama_perusahaan} readOnly />
            <Field label="Jenis Perusahaan" value={base.jenis_perusahaan || "-"} readOnly />
            <Field label="Nama Pembimbing Mitra" value={base.nama_pembimbing_mitra} readOnly />
            <Field label="Posisi / Divisi" value={base.posisi_divisi} readOnly />
            <Field className="sm:col-span-2" label="Periode Pelaksanaan Magang" value={base.periode_pelaksanaan} readOnly />
          </div>
        </div>
        <div>
          <h2 className="mb-4 flex items-center gap-2 text-sm font-extrabold text-black">
            <span className="flex h-6 w-6 items-center justify-center rounded bg-[#E4ECF5] text-[#315780]"><ClipboardCheck size={13} /></span>
            Hasil Penilaian Magang (Input Mahasiswa)
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl bg-[#F5F8FC] p-5 text-center">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#718096]">Nilai Akhir</p>
              <p className="mt-2 text-4xl font-extrabold text-[#315780]">{base.nilai}</p>
              {nilaiValid && <p className="mt-1 text-sm font-bold text-[#315780]">Predikat {predikat(nilaiAngka)}</p>}
            </div>
            <Area
              className="sm:col-span-1"
              label="Catatan Evaluasi Pembimbing"
              value={base.catatan_evaluasi || "-"}
              readOnly
            />
          </div>
        </div>
        <div>
          <h2 className="text-sm font-extrabold text-black">Dokumen Pendukung</h2>
          <p className="mb-3 mt-1 text-[11px] text-[#718096]">Bukti penilaian resmi dari mitra — gunakan untuk crosscheck.</p>
          <div className="space-y-2.5">
            {base.dokumen.map((f) => (
              <div key={f.id_dokumen} className="flex items-center justify-between gap-3 rounded-xl border border-[#E4EAF1] bg-[#F9FAFC] px-4 py-3">
                <span className="flex items-center gap-2.5 text-xs font-semibold text-[#315780]"><FileText size={15} />{f.nama_file}</span>
                <Btn variant="outline" className="!py-1.5" onClick={() => openDocumentViewer(f.downloadUrl, f.nama_file)}>Lihat</Btn>
              </div>
            ))}
          </div>
        </div>
      </Panel>

      {/* Panel Keputusan Admin */}
      {!sudahDiputuskan && (
        <Panel className="space-y-4">
          <p className="text-[10px] font-bold tracking-wider text-[#315780]">KEPUTUSAN ADMIN</p>
          <h3 className="text-sm font-extrabold text-black">Validasi & Feedback Nilai Akhir</h3>
          <Area
            label="Catatan / Feedback Admin (opsional untuk Setujui, wajib untuk Revisi)"
            placeholder="Contoh: Nilai sudah sesuai dengan dokumen pendukung yang dilampirkan."
            value={catatan}
            onChange={setCatatan}
            rows={3}
          />
          <Field
            label="Nilai Koreksi Admin (opsional — isi jika perlu koreksi nilai)"
            placeholder="Contoh: 82"
            value={koreksi}
            onChange={(v) => {
              setKoreksi(v);
              setErrMsg("");
            }}
            type="number"
          />
          {koreksiInvalid && (
            <p className="text-xs font-semibold text-red-600">
              Nilai koreksi harus berada pada rentang 0 sampai 100.
            </p>
          )}
          {errMsg && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">
              {errMsg}
            </p>
          )}
          <div className="flex flex-col gap-3 border-t border-[#E4EAF1] pt-4 sm:flex-row">
            <Btn
              className="flex-1 !py-2.5"
              disabled={koreksiInvalid || saving}
              onClick={() => {
                setErrMsg("");
                setShowApprove(true);
              }}
            >
              <Check size={13} />Setujui Nilai
            </Btn>
            <Btn
              variant="danger"
              className="flex-1 !py-2.5"
              disabled={!catatan.trim() || koreksiInvalid || saving}
              onClick={() => {
                setErrMsg("");
                setShowRevisi(true);
              }}
            >
              <RefreshCcw size={13} />Minta Revisi / Tolak
            </Btn>
          </div>
          {!catatan.trim() && (
            <p className="text-[10px] text-amber-700">Isi catatan terlebih dahulu untuk meminta revisi.</p>
          )}
        </Panel>
      )}

      {/* Modal Konfirmasi Setuju */}
      <Modal open={showApprove} onClose={() => setShowApprove(false)} title="Konfirmasi Persetujuan Nilai">
        <div className="space-y-4">
          <p className="text-sm text-[#718096] leading-6">
            Anda akan menyetujui nilai akhir <strong>{base.nama}</strong> sebesar <strong className="text-[#315780]">{koreksi || base.nilai}</strong>{koreksi ? ` (dikoreksi dari ${base.nilai})` : ""}.
            Tindakan ini akan memfinalisasi nilai mahasiswa.
          </p>
          {catatan && (
            <div className="rounded-xl bg-[#F5F8FC] px-4 py-3 text-xs text-[#4A5568]">
              <strong>Catatan:</strong> {catatan}
            </div>
          )}
          {errMsg && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">{errMsg}</p>}
          <div className="flex justify-end gap-3 border-t border-[#E4EAF1] pt-4">
            <Btn variant="outline" disabled={saving} onClick={() => setShowApprove(false)}>Batal</Btn>
            <Btn disabled={saving || koreksiInvalid} onClick={approve}><Check size={12} />{saving ? "Menyimpan..." : "Ya, Setujui"}</Btn>
          </div>
        </div>
      </Modal>

      {/* Modal Konfirmasi Revisi */}
      <Modal open={showRevisi} onClose={() => setShowRevisi(false)} title="Konfirmasi Permintaan Revisi">
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl bg-[#FFF3D6] px-4 py-3">
            <AlertTriangle size={15} className="mt-0.5 shrink-0 text-[#C98A1B]" />
            <p className="text-[11px] text-[#7B5B0A]">Mahasiswa akan diminta memperbaiki atau mengklarifikasi nilai. Pastikan catatan Anda jelas.</p>
          </div>
          <div className="rounded-xl bg-[#F5F8FC] px-4 py-3 text-xs text-[#4A5568]">
            <strong>Catatan revisi:</strong> {catatan}
          </div>
          {errMsg && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">{errMsg}</p>}
          <div className="flex justify-end gap-3 border-t border-[#E4EAF1] pt-4">
            <Btn variant="outline" disabled={saving} onClick={() => setShowRevisi(false)}>Batal</Btn>
            <Btn variant="danger" disabled={saving || koreksiInvalid} onClick={revisi}><X size={12} />{saving ? "Menyimpan..." : "Konfirmasi Revisi"}</Btn>
          </div>
        </div>
      </Modal>
    </>
  );
}
