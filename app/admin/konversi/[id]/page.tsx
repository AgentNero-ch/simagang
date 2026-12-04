
"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { AlertTriangle, Check, Eye, ShieldCheck, X } from "lucide-react";
import {
  Area,
  Back,
  Btn,
  Field,
  Modal,
  Panel,
  Pill,
  StatusChip,
  chipOf,
} from "@/components/adm-ui";
import { useAdminStatus, useDosen } from "@/lib/admin-store";
import { matkulList } from "@/lib/admin-data";
import { openDocumentViewer } from "@/lib/viewer";

export default function DetailKonversi() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();

  const { konversi, setKonversi, verifikasiAkademik, ready } = useAdminStatus();
  const { dosen } = useDosen();

  const k = konversi.find((x) => x.id === id);

  // State
  const [pilihDosen, setPilihDosen] = useState("");
  const [pilihMatkul, setPilihMatkul] = useState<string[]>(
    (k as any)?.matkulKonversi ?? []
  );
  useEffect(() => {
    if (k?.matkulKonversi?.length) {
      setPilihMatkul((prev) => (prev.length ? prev : k.matkulKonversi));
    }
    if (k?.nomor_surat) {
      setNomorSurat((prev) => prev || k.nomor_surat || "");
    }
  }, [k]);
  const [nomorSurat, setNomorSurat] = useState("");
  const [errMsg, setErrMsg] = useState("");
  const [showReject, setShowReject] = useState(false);
  const [alasan, setAlasan] = useState("");
  const [fileSurat, setFileSurat] = useState<File | null>(null);
  const [akademikModal, setAkademikModal] = useState<null | "revisi" | "ditolak">(null);
  const [akademikCatatan, setAkademikCatatan] = useState("");
  const [verifyingAkademik, setVerifyingAkademik] = useState(false);
  const [akademikMsg, setAkademikMsg] = useState("");

  // Data
  const pending = k?.status === "Diproses";
  const ak = k?.akademik;
  const akademikVerified = ak?.status_verifikasi === "terverifikasi";
  const krsMismatch = Boolean(k?.semesterKrs && ak?.is_filled && k.semesterKrs !== ak.semester);
  const aktif = dosen.filter((d) => d.status === "Aktif");
  const hasKrs = Boolean(k?.krsMatkul && k.krsMatkul.length > 0);
  const availableMatkul = hasKrs ? k!.krsMatkul! : [...matkulList];

  // Pilih mata kuliah
  const toggleMatkul = (kode: string) => {
    setPilihMatkul((p) =>
      p.includes(kode)
        ? p.filter((x) => x !== kode)
        : [...p, kode]
    );
  };

  // Total SKS
  const totalSks = availableMatkul
    .filter((m) => pilihMatkul.includes(m.kode))
    .reduce((s, m) => s + m.sks, 0);

  // Validasi dan pilih file PDF
  const handleFileChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];

    if (!file) return;

    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      setErrMsg("File surat konversi harus berformat PDF.");
      e.target.value = "";
      setFileSurat(null);
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrMsg("Ukuran file surat konversi maksimal 5 MB.");
      e.target.value = "";
      setFileSurat(null);
      return;
    }

    setErrMsg("");
    setFileSurat(file);
  };

  const [saving, setSaving] = useState(false);

  const konfirmasiAkademik = async () => {
    if (!k || verifyingAkademik) return;
    setAkademikMsg("");
    setErrMsg("");
    setVerifyingAkademik(true);
    try {
      await verifikasiAkademik(k.id, "terverifikasi");
      setAkademikMsg("Kelayakan akademik mahasiswa telah dikonfirmasi sesuai.");
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Gagal memverifikasi data akademik.");
    } finally {
      setVerifyingAkademik(false);
    }
  };

  const kirimKeputusanAkademik = async () => {
    if (!k || !akademikModal || !akademikCatatan.trim() || verifyingAkademik) return;
    setAkademikMsg("");
    setErrMsg("");
    setVerifyingAkademik(true);
    try {
      await verifikasiAkademik(k.id, akademikModal, akademikCatatan.trim());
      const mode = akademikModal;
      setAkademikModal(null);
      setAkademikCatatan("");
      if (mode === "ditolak") {
        router.push("/admin/konversi");
      } else {
        setAkademikMsg("Permintaan revisi data akademik telah dikirim ke mahasiswa.");
      }
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Gagal menyimpan keputusan verifikasi akademik.");
    } finally {
      setVerifyingAkademik(false);
    }
  };

  // Setujui pengajuan
  const setuju = async () => {
    if (!k || !akademikVerified || !pilihDosen || pilihMatkul.length === 0 || !nomorSurat.trim() || saving) {
      return;
    }
    setErrMsg("");
    setSaving(true);
    try {
      await setKonversi(
        k.id,
        "Dikonversi",
        pilihDosen,
        undefined,
        pilihMatkul,
        fileSurat,
        nomorSurat.trim()
      );
      router.push("/admin/konversi");
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Gagal menerbitkan surat konversi.");
    } finally {
      setSaving(false);
    }
  };

  // Tolak pengajuan
  const tolak = async () => {
    if (!k || !alasan.trim() || saving) return;
    setSaving(true);
    try {
      await setKonversi(k.id, "Ditolak", undefined, alasan.trim());
      setShowReject(false);
      router.push("/admin/konversi");
    } finally {
      setSaving(false);
    }
  };

  // Semua Hooks sudah dideklarasikan sebelum conditional return
  if (!ready) return null;
  if (!k) {
    return (
      <>
        <Back href="/admin/konversi" />
        <Panel className="text-center">
          <p className="text-sm font-extrabold text-black">Data pengajuan konversi tidak ditemukan</p>
          <p className="mt-1 text-xs text-[#718096]">Data mungkin sudah dihapus atau tautan yang dibuka tidak valid.</p>
        </Panel>
      </>
    );
  }

  return (
    <>
      <Back href="/admin/konversi" />

      <div className="mb-4 flex items-center gap-3">
        <Pill>DETAIL PENGAJUAN</Pill>
        <StatusChip tone={chipOf(k.status)}>
          {k.status === "Diproses"
            ? "Sedang Diproses"
            : k.status}
        </StatusChip>
      </div>

      {/* Alasan penolakan */}
      {k.status === "Ditolak" && k.alasanPenolakan && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-[#F6C9C9] bg-[#FDECEC] px-5 py-4">
          <AlertTriangle
            size={16}
            className="mt-0.5 shrink-0 text-[#D14343]"
          />
          <div>
            <p className="text-[10px] font-bold tracking-wider text-[#D14343]">
              ALASAN PENOLAKAN
            </p>
            <p className="mt-1 text-xs text-[#7B2020]">
              {k.alasanPenolakan}
            </p>
          </div>
        </div>
      )}

      {/* Identitas Mahasiswa */}
      <Panel className="py-5 text-center">
        <p className="text-lg font-extrabold text-black">
          {k.nama}
        </p>
        <p className="text-xs text-[#718096]">
          {k.npm} · Kelas {k.kelas}
        </p>
        <p className="mt-1.5 text-xs font-semibold text-[#315780]">
          {k.nama_mitra}
          {k.jenis_perusahaan ? ` · ${k.jenis_perusahaan}` : ""}
          {k.posisi ? ` · ${k.posisi}` : ""}
        </p>
      </Panel>

      <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:flex lg:flex-wrap">
        <button
          type="button"
          onClick={() => openDocumentViewer(`/api/konversi/${k.id}/download?type=formulir`, `Formulir Konversi - ${k.nama}.pdf`)}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#315780] px-4 py-3 text-xs font-bold text-white transition hover:bg-[#263B5B]"
        >
          <Eye size={14} />
          Lihat Formulir Konversi
        </button>
        <button
          type="button"
          onClick={() => openDocumentViewer(`/api/konversi/${k.id}/download?type=lampiran`, k.berkas || `Lampiran_KRS_${k.npm}.pdf`)}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#C9D9EA] bg-white px-4 py-3 text-xs font-bold text-[#315780] transition hover:bg-[#F5F8FC]"
        >
          <Eye size={14} />
          Lihat Lampiran KRS
        </button>
        {k.status === "Dikonversi" && k.file_surat_konversi && (
          <button
            type="button"
            onClick={() => openDocumentViewer(`/api/konversi/${k.id}/download?type=surat`, `Surat Konversi - ${k.nama}.pdf`)}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#BFE3CC] bg-[#E8F5EE] px-4 py-3 text-xs font-bold text-[#2F855A] transition hover:bg-[#D7EEDF]"
          >
            <Eye size={14} />
            Lihat Surat Konversi
          </button>
        )}
      </div>

      {/* Panel Verifikasi Kelayakan Akademik (Konfirmasi Manual Admin) */}
      <Panel className="mt-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E4EAF1] pb-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EAF1F8] text-[#315780]">
              <ShieldCheck size={18} />
            </div>
            <div>
              <p className="text-[10px] font-bold tracking-wider text-[#718096]">TAHAP 1 · KONFIRMASI MANUAL ADMIN</p>
              <h2 className="mt-0.5 text-sm font-extrabold text-black">Verifikasi Kelayakan Akademik Mahasiswa</h2>
              <p className="mt-0.5 text-[11px] text-[#718096]">
                Cocokkan IPK, semester, status cuti, dan nilai E yang diisi mahasiswa dengan data resmi kampus (BAAK/Studentsite) sebelum menerbitkan surat konversi.
              </p>
            </div>
          </div>
          <StatusChip
            tone={
              ak?.status_verifikasi === "terverifikasi"
                ? "green"
                : ak?.status_verifikasi === "revisi"
                ? "amber"
                : ak?.status_verifikasi === "ditolak"
                ? "red"
                : "blue"
            }
          >
            {ak?.status_verifikasi === "terverifikasi"
              ? "Terverifikasi Sesuai"
              : ak?.status_verifikasi === "revisi"
              ? "Menunggu Revisi Mahasiswa"
              : ak?.status_verifikasi === "ditolak"
              ? "Ditolak (Tidak Sesuai)"
              : ak?.is_filled
              ? "Menunggu Verifikasi Admin"
              : "Belum Diisi"}
          </StatusChip>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-xl bg-[#F8FAFC] p-3">
            <p className="text-[10px] font-bold text-[#718096]">IPK Diisi</p>
            <p className={`mt-1 text-base font-extrabold ${ak && ak.ipk >= 3 ? "text-[#2F855A]" : "text-[#D14343]"}`}>
              {ak ? ak.ipk.toFixed(2) : "-"}
            </p>
            <p className="text-[10px] text-[#91A0B2]">Syarat ≥ 3.00</p>
          </div>
          <div className="rounded-xl bg-[#F8FAFC] p-3">
            <p className="text-[10px] font-bold text-[#718096]">Semester Diisi</p>
            <p className={`mt-1 text-base font-extrabold ${ak && ak.semester >= 5 ? "text-[#2F855A]" : "text-[#D14343]"}`}>
              {ak ? `Sem ${ak.semester}` : "-"}
            </p>
            <p className="text-[10px] text-[#91A0B2]">
              {k.semesterKrs ? `Scan KRS: Sem ${k.semesterKrs}` : "Syarat ≥ Sem 5"}
            </p>
          </div>
          <div className="rounded-xl bg-[#F8FAFC] p-3">
            <p className="text-[10px] font-bold text-[#718096]">Status Cuti</p>
            <p className={`mt-1 text-xs font-extrabold ${ak && !ak.sedang_cuti ? "text-[#2F855A]" : "text-[#D14343]"}`}>
              {ak ? (ak.sedang_cuti ? "Sedang Cuti" : "Aktif Kuliah") : "-"}
            </p>
          </div>
          <div className="rounded-xl bg-[#F8FAFC] p-3">
            <p className="text-[10px] font-bold text-[#718096]">Nilai E</p>
            <p className={`mt-1 text-xs font-extrabold ${ak && !ak.memiliki_nilai_e ? "text-[#2F855A]" : "text-[#D14343]"}`}>
              {ak ? (ak.memiliki_nilai_e ? "Ada Nilai E" : "Bersih (Tidak Ada)") : "-"}
            </p>
          </div>
          <div className="rounded-xl bg-[#F8FAFC] p-3">
            <p className="text-[10px] font-bold text-[#718096]">Kuota Magang</p>
            <p className={`mt-1 text-xs font-extrabold ${ak && ak.jumlah_magang_terpakai < 2 ? "text-[#263B5B]" : "text-[#D14343]"}`}>
              {ak ? `${ak.jumlah_magang_terpakai} / 2 terpakai` : "-"}
            </p>
          </div>
        </div>

        {krsMismatch && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#F5DDA0] bg-[#FFF3D6] px-4 py-3 text-xs text-[#7B5B0A]">
            <AlertTriangle size={15} className="mt-0.5 shrink-0 text-[#C98A1B]" />
            <p>
              <strong>Ketidaksesuaian Terdeteksi:</strong> Mahasiswa menginput <strong>Semester {ak?.semester}</strong>, tetapi hasil scan file KRS asli menunjukkan <strong>Semester {k.semesterKrs}</strong>. Harap periksa data akademik mahasiswa sebelum menyetujui.
            </p>
          </div>
        )}

        {ak?.catatan_admin && (
          <div className="mt-3 rounded-xl border border-[#F5DDA0] bg-[#FFFBEB] px-4 py-3 text-xs text-[#7B5B0A]">
            <span className="font-bold">Catatan Admin Terakhir:</span> {ak.catatan_admin}
          </div>
        )}

        {akademikMsg && (
          <div className="mt-3 rounded-xl border border-[#BFE3CC] bg-[#E8F5EE] px-4 py-2.5 text-xs font-semibold text-[#2F855A]">
            {akademikMsg}
          </div>
        )}

        {pending && (
          <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-[#E4EAF1] pt-4">
            <Btn
              variant="ok"
              disabled={verifyingAkademik || akademikVerified || !ak?.memenuhi}
              onClick={konfirmasiAkademik}
            >
              <Check size={13} />
              {akademikVerified ? "Akademik Sudah Dikonfirmasi" : "Konfirmasi Akademik Sesuai"}
            </Btn>
            <Btn
              variant="outline"
              disabled={verifyingAkademik}
              onClick={() => {
                setAkademikCatatan(ak?.catatan_admin || "");
                setAkademikModal("revisi");
              }}
            >
              Minta Revisi Akademik
            </Btn>
            <Btn
              variant="danger"
              disabled={verifyingAkademik}
              onClick={() => {
                setAkademikCatatan("");
                setAkademikModal("ditolak");
              }}
            >
              <X size={13} />
              Tolak (Data Tidak Sesuai)
            </Btn>
          </div>
        )}
      </Panel>

      <div className="mt-6 grid gap-6 rounded-2xl border border-[#E4EAF1] bg-[#F9FAFC] p-6 lg:grid-cols-[1fr_0.85fr_0.9fr]">

        {/* Kolom 1: Aksi */}
        <div>
          <p className="mb-3 text-[11px] font-bold tracking-wider text-[#718096]">
            PENINJAUAN KONVERSI
          </p>

          <Panel className="space-y-3 !p-5">
            {pending ? (
              <Field
                label="Nomor surat *"
                value={nomorSurat}
                onChange={(v) => {
                  setNomorSurat(v);
                  setErrMsg("");
                }}
                placeholder="Contoh: SK. No.92/DIKTI/Kep/1996"
                hint="Nomor surat yang diinput akan dicetak pada kop surat konversi PDF."
              />
            ) : (
              k.nomor_surat && <Field label="Nomor surat" value={k.nomor_surat} readOnly />
            )}

            <p className="pt-1 text-[11px] font-bold tracking-wider text-[#718096]">
              UNGGAH SURAT KONVERSI
            </p>

            <label className="block cursor-pointer">
              <input
                type="file"
                accept="application/pdf,.pdf"
                onChange={handleFileChange}
                disabled={!pending}
                className="hidden"
              />

              <div
                className={`flex items-center gap-2 rounded-xl border border-[#DCE5EF] px-4 py-3 text-xs text-[#718096] transition ${
                  pending
                    ? "hover:border-[#294B70] hover:bg-[#F7F9FC]"
                    : "cursor-not-allowed opacity-50"
                }`}
              >
                <span className="shrink-0 font-semibold text-[#294B70]">
                  Pilih File PDF
                </span>

                <span className="truncate">
                  {fileSurat
                    ? fileSurat.name
                    : "Belum ada file dipilih"}
                </span>
              </div>
            </label>

            <p className="text-[10px] text-[#91A0B2]">
              Opsional: unggah PDF manual jika ingin mengganti surat konversi otomatis (maks 5MB).
            </p>

            {fileSurat && (
              <div className="flex items-center justify-between rounded-lg bg-[#EAF1F8] px-3 py-2">
                <p className="truncate text-[10px] font-semibold text-[#315780]">
                  {fileSurat.name}
                </p>

                <button
                  type="button"
                  onClick={() => setFileSurat(null)}
                  className="ml-2 shrink-0 text-red-500 hover:text-red-700"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            <Btn
              className="w-full !py-2.5"
              disabled={
                !pending ||
                !akademikVerified ||
                !pilihDosen ||
                pilihMatkul.length === 0 ||
                !nomorSurat.trim() ||
                saving
              }
              onClick={setuju}
            >
              <Check size={13} />
              Terbitkan dan Setujui
            </Btn>

            {pending && (!akademikVerified || !nomorSurat.trim() || !pilihDosen || pilihMatkul.length === 0) && (
              <p className="text-[10px] text-amber-700">
                {!akademikVerified
                  ? "Konfirmasi verifikasi kelayakan akademik di atas"
                  : !nomorSurat.trim()
                  ? "Isi nomor surat"
                  : !pilihDosen
                  ? "Pilih dosen pendamping"
                  : "Pilih minimal 1 mata kuliah"} terlebih dahulu.
              </p>
            )}

            {errMsg && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-600">{errMsg}</p>}

            <Btn
              variant="danger"
              className="w-full !py-2.5"
              disabled={!pending}
              onClick={() => setShowReject(true)}
            >
              <X size={13} />
              Tolak Pengajuan
            </Btn>
          </Panel>
        </div>

        {/* Kolom 2: Mata Kuliah */}
        <div>
          <p className="mb-3 text-[11px] font-bold tracking-wider text-[#718096]">
            MATA KULIAH YANG DIKONVERSI
          </p>

          <Panel className="space-y-3 !p-5">
            {pending ? (
              <>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#718096]">
                  Pilih Mata Kuliah
                </p>
                {hasKrs && (
                  <p className="text-[10px] text-[#315780]">
                    Daftar mata kuliah otomatis dari KRS mahasiswa{k?.semesterKrs ? ` (Semester ${k.semesterKrs})` : ""}.
                  </p>
                )}

                <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                  {availableMatkul.map((m) => (
                    <label
                      key={m.kode}
                      className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#DCE5EF] bg-white px-3 py-2.5 transition hover:border-[#6F91B8]"
                    >
                      <input
                        type="checkbox"
                        checked={pilihMatkul.includes(m.kode)}
                        onChange={() => toggleMatkul(m.kode)}
                        className="mt-0.5 accent-[#315780]"
                      />

                      <div>
                        <p className="text-xs font-semibold text-black">
                          {m.nama}
                        </p>
                        <p className="text-[10px] text-[#91A0B2]">
                          {m.kode} · {m.sks} SKS
                        </p>
                      </div>
                    </label>
                  ))}
                </div>

                {pilihMatkul.length > 0 && (
                  <div className="rounded-xl bg-[#EAF1F8] px-4 py-2.5">
                    <p className="text-[10px] font-bold text-[#315780]">
                      {pilihMatkul.length} mata kuliah · Total {totalSks} SKS
                    </p>
                  </div>
                )}
              </>
            ) : (
              <>
                <p className="text-xs font-bold text-[#4A5568]">
                  Konversi Mata Kuliah :{" "}
                  {(k as any).totalSks || totalSks || "8"} SKS
                </p>

                {k.detailMatkul && k.detailMatkul.length > 0
                  ? k.detailMatkul.map((dm, idx) => (
                      <div
                        key={dm.kode_mk ?? idx}
                        className="rounded-xl border border-[#DCE5EF] px-4 py-2.5 text-xs font-semibold text-black"
                      >
                        <p>{dm.nama_mk} : {dm.sks} SKS</p>
                        {dm.kode_mk && <p className="mt-0.5 text-[10px] font-normal text-[#91A0B2]">{dm.kode_mk}</p>}
                      </div>
                    ))
                  : (
                      (k as any).matkulKonversi ??
                      ["IT-45001", "IT-45003", "IT-45006"]
                    ).map((kode: string) => {
                      const mk = availableMatkul.find(
                        (m) => m.kode === kode
                      );

                      return (
                        <div
                          key={kode}
                          className="rounded-xl border border-[#DCE5EF] px-4 py-2.5 text-xs font-semibold text-black"
                        >
                          {mk
                            ? `${mk.nama} : ${mk.sks} SKS`
                            : kode}
                        </div>
                      );
                    })}
              </>
            )}
          </Panel>
        </div>

        {/* Kolom 3: Dosen Pendamping */}
        <div>
          <p className="mb-3 text-[11px] font-bold tracking-wider text-[#718096]">
            DOSEN PENDAMPING
          </p>

          <Panel className="!p-5">
            {pending ? (
              <label className="block">
                <span className="mb-2 block text-[10px] font-bold uppercase tracking-wider text-[#718096]">
                  Pilih Dosen Pendamping
                </span>

                <select
                  value={pilihDosen}
                  onChange={(e) => setPilihDosen(e.target.value)}
                  className="w-full rounded-xl border border-[#DCE5EF] bg-white px-4 py-3 text-xs text-[#263B5B] outline-none focus:border-[#6F91B8]"
                >
                  <option value="">
                    — Pilih dosen pendamping —
                  </option>

                  {aktif.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nama}
                    </option>
                  ))}
                </select>

                {aktif.length === 0 && (
                  <span className="mt-2 block text-[10px] text-amber-700">
                    Belum ada dosen aktif. Tambahkan di menu Kelola Dosen.
                  </span>
                )}
              </label>
            ) : (
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#718096]">
                  Dosen Pendamping
                </p>
                <p className="mt-2 text-sm font-bold text-black">
                  {k.dosen || "-"}
                </p>
              </div>
            )}
          </Panel>
        </div>
      </div>

      {/* Modal Tolak */}
      <Modal
        open={showReject}
        onClose={() => setShowReject(false)}
        title="Tolak Pengajuan Konversi Nilai"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl bg-[#FFF3D6] px-4 py-3">
            <AlertTriangle
              size={15}
              className="mt-0.5 shrink-0 text-[#C98A1B]"
            />

            <p className="text-[11px] text-[#7B5B0A]">
              Alasan penolakan <strong>wajib diisi</strong> dan akan
              ditampilkan kepada mahasiswa agar dapat memperbaiki
              pengajuannya.
            </p>
          </div>

          <Area
            label="Alasan Penolakan *"
            placeholder="Contoh: Dokumen surat penerimaan magang belum sesuai ketentuan. Pastikan surat berisi kop resmi perusahaan dan tanda tangan pembimbing lapangan."
            value={alasan}
            onChange={setAlasan}
            rows={4}
          />

          <div className="flex justify-end gap-3 border-t border-[#E4EAF1] pt-4">
            <Btn
              variant="outline"
              onClick={() => setShowReject(false)}
            >
              Batal
            </Btn>

            <Btn
              variant="danger"
              disabled={!alasan.trim()}
              onClick={tolak}
            >
              <X size={12} />
              Konfirmasi Tolak
            </Btn>
          </div>
        </div>
      </Modal>

      {/* Modal Revisi / Tolak Data Akademik */}
      <Modal
        open={Boolean(akademikModal)}
        onClose={() => { if (!verifyingAkademik) setAkademikModal(null); }}
        title={
          akademikModal === "ditolak"
            ? "Tolak Pengajuan — Data Akademik Tidak Sesuai"
            : "Minta Revisi Data Kelayakan Akademik"
        }
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl bg-[#FFF3D6] px-4 py-3">
            <AlertTriangle size={15} className="mt-0.5 shrink-0 text-[#C98A1B]" />
            <p className="text-[11px] text-[#7B5B0A]">
              {akademikModal === "ditolak"
                ? "Menolak verifikasi akademik akan sekaligus menolak pengajuan konversi ini dengan alasan yang tercantum di bawah."
                : "Mahasiswa akan diminta memperbaiki data IPK, semester, cuti, atau nilai E sesuai catatan Anda sebelum pengajuan konversi dapat disetujui."}
            </p>
          </div>

          <Area
            label="Catatan Verifikasi Akademik *"
            placeholder={
              akademikModal === "ditolak"
                ? "Contoh: Berdasarkan pengecekan BAAK, IPK aktual berada di bawah 3.00 atau masih terdapat nilai E."
                : "Contoh: IPK yang diisi (3.70) berbeda dengan data transkrip (3.58) atau semester seharusnya 6. Mohon perbaiki."
            }
            value={akademikCatatan}
            onChange={setAkademikCatatan}
            rows={4}
          />

          <div className="flex justify-end gap-3 border-t border-[#E4EAF1] pt-4">
            <Btn variant="outline" disabled={verifyingAkademik} onClick={() => setAkademikModal(null)}>
              Batal
            </Btn>
            <Btn
              variant={akademikModal === "ditolak" ? "danger" : "primary"}
              disabled={!akademikCatatan.trim() || verifyingAkademik}
              onClick={kirimKeputusanAkademik}
            >
              {verifyingAkademik
                ? "Menyimpan..."
                : akademikModal === "ditolak"
                ? "Konfirmasi Tolak Konversi"
                : "Kirim Permintaan Revisi"}
            </Btn>
          </div>
        </div>
      </Modal>
    </>
  );
}
