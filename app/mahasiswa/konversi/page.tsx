"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, ArrowRight, Building2, CalendarDays, CheckCircle2, ClipboardList, Edit3, Eye, FileText, GraduationCap, History, Lock, Paperclip, Plus, Printer, ShieldCheck, Trash2, UploadCloud } from "lucide-react";
import { Badge } from "@/components/ui";
import { AreaField, GhostBtn, NavyBtn, PageHead, Panel, SectionTitle, SelectField, TextField, Tracker } from "@/components/mhs-ui";
import { useIdentitas } from "@/lib/session";
import { apiFetch } from "@/lib/api";
import { openDocumentViewer } from "@/lib/viewer";

const tahap = [{ t: "Informasi Mitra", icon: Building2 }, { t: "Program Magang", icon: ClipboardList }, { t: "Aktivitas Magang", icon: GraduationCap }, { t: "Lampiran", icon: Paperclip }];
const trackSteps = ["Diajukan", "Diverifikasi Admin", "Surat Terbit", "Email Terkirim"];
type View = "form" | "ditinjau" | "berhasil" | "ditolak";
type StatusVerifikasiAkademik = "belum_diisi" | "menunggu_verifikasi" | "terverifikasi" | "revisi" | "ditolak";

type AktivitasForm = {
  id: number;
  nama_aktivitas: string;
  deskripsi_aktivitas: string;
  capaian_pembelajaran: string;
  hard_skills: string;
  soft_skills: string;
  durasi_aktivitas: string;
  metode_bimbingan: string;
  metode_penilaian: string;
};

type KonversiData = {
  id: string;
  id_periode: number;
  nama_periode: string;
  nama: string;
  npm: string;
  nama_mitra: string;
  jenis_perusahaan?: string;
  posisi: string;
  durasi_program?: string;
  tgl_diterima?: string | null;
  tgl_selesai?: string | null;
  aktivitas_utama?: string;
  aktivitas?: Array<{ nama_aktivitas: string; durasi_aktivitas?: string | null }>;
  krsMatkul?: Array<{ kode: string; nama: string; sks: number }>;
  detailMatkul?: Array<{ kode_mk: string | null; nama_mk: string; sks: number }>;
  totalSks?: number;
  status: string;
  status_db: string;
  nilai_status: string | null;
  nilai_tuntas: boolean;
  dosen: string;
  alasanPenolakan: string;
  file_surat_konversi: string | null;
  file_surat_konversi_ttd?: string | null;
  nomor_surat: string | null;
  tgl_pengajuan_fmt: string;
};

type PeriodeRes = {
  id_periode: number;
  nama_periode: string;
  tgl_pembukaan_fmt: string;
  tgl_penutupan_fmt: string;
  batas_pengajuan_konversi_fmt: string;
  is_aktif: boolean;
  status_konversi: "otomatis" | "buka" | "tutup";
  konversi_terbuka: boolean;
  alasan_konversi_tutup: string | null;
};

type GateRes = {
  can_submit: boolean;
  reason_code:
    | "ok"
    | "no_periode"
    | "sudah_ada_di_periode_aktif"
    | "kuota_habis"
    | "magang_sebelumnya_belum_tuntas"
    | "periode_tutup"
    | "akademik_belum_diisi"
    | "perlu_konfirmasi_akademik"
    | "akademik_tidak_memenuhi";
  reason_message: string | null;
  unfinished_konversi: {
    id_konversi: number;
    nama_periode: string;
    nama_mitra: string;
    posisi_magang: string;
    nilai_status: string | null;
  } | null;
};

type SyaratRes = {
  memenuhi: boolean;
  terpenuhiCount: number;
  total: number;
  is_filled: boolean;
  status_verifikasi: StatusVerifikasiAkademik;
  catatan_admin: string | null;
  tgl_verifikasi: string | null;
  id_periode_akademik: number | null;
  perlu_konfirmasi_periode: boolean;
  data: {
    ipk: number;
    semester: number;
    sedang_cuti: boolean;
    memiliki_nilai_e: boolean;
    jumlah_magang_terpakai: number;
  };
  items: Array<{ label: string; ok: boolean }>;
};

const semesterOptions = ["Semester 5", "Semester 6", "Semester 7"];
const jenisPerusahaanOptions = ["Kementerian", "BUMN", "Magenta", "Perusahaan Tbk"];
const KELAS_TINGKAT_REGEX = /^[34][A-Z]{2}\d{2}$/;

type ApprovedSuratOption = {
  id_pengajuan_surat: number;
  nama_perusahaan: string;
  jenis_perusahaan: string;
  alamat_perusahaan: string;
  posisi_magang: string;
  durasi_magang: number;
};
const BULAN_ID = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

function computeDurasiFromDates(mulaiIso: string, selesaiIso: string): {
  valid: boolean;
  error: string;
  text: string;
} {
  if (!mulaiIso || !selesaiIso) return { valid: false, error: "", text: "" };
  const [y1, m1, d1] = mulaiIso.split("-").map(Number);
  const [y2, m2, d2] = selesaiIso.split("-").map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return { valid: false, error: "", text: "" };
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  const diffDays = Math.round((t2 - t1) / 86_400_000);
  if (diffDays <= 0) {
    return {
      valid: false,
      error: "Tanggal selesai magang harus lebih akhir dari tanggal mulai.",
      text: "",
    };
  }
  const fmt = (y: number, m: number, d: number) => `${d} ${BULAN_ID[m - 1] ?? ""} ${y}`;
  const rangeStr = `${fmt(y1, m1, d1)} – ${fmt(y2, m2, d2)}`;
  if (diffDays >= 20) {
    const months = Math.max(1, Math.round(diffDays / 30.4375));
    return { valid: true, error: "", text: `${months} bulan (${rangeStr})` };
  }
  return { valid: true, error: "", text: `${diffDays} hari (${rangeStr})` };
}

type KrsScanResult = {
  nama: string;
  npm: string;
  semester: number | null;
  kelas: string;
  tahun_akademik: string;
  total_sks: number;
  matkul: Array<{
    kode: string;
    nama: string;
    sks: number;
    jenis?: string | null;
    kelas?: string | null;
  }>;
};

const emptyAktivitas = (id: number): AktivitasForm => ({
  id,
  nama_aktivitas: "",
  deskripsi_aktivitas: "",
  capaian_pembelajaran: "",
  hard_skills: "",
  soft_skills: "",
  durasi_aktivitas: "",
  metode_bimbingan: "",
  metode_penilaian: "",
});

export default function Konversi() {
  const identitas = useIdentitas();
  const [view, setView] = useState<View>("form");
  const [step, setStep] = useState(0);
  const [nama, setNama] = useState("");
  const [kelas, setKelas] = useState("");
  const [namaMitra, setNamaMitra] = useState("");
  const [jenisPerusahaan, setJenisPerusahaan] = useState("");
  const [approvedSurat, setApprovedSurat] = useState<ApprovedSuratOption[]>([]);
  const [selectedSuratId, setSelectedSuratId] = useState("");
  const [websiteMitra, setWebsiteMitra] = useState("");
  const [kategori, setKategori] = useState("");
  const [ukuran, setUkuran] = useState("");
  const [lokasiPusat, setLokasiPusat] = useState("");
  const [lokasiMagang, setLokasiMagang] = useState("");
  const [namaPic, setNamaPic] = useState("");
  const [emailPic, setEmailPic] = useState("");
  const [teleponPic, setTeleponPic] = useState("");
  const [jumlahMhs, setJumlahMhs] = useState("1");
  const [namaMentor, setNamaMentor] = useState("");
  const [jabatanMentor, setJabatanMentor] = useState("");
  const [keahlianMentor, setKeahlianMentor] = useState("");
  const [pengalamanMentor, setPengalamanMentor] = useState("");
  const [posisiMagang, setPosisiMagang] = useState("");
  const [tglMulai, setTglMulai] = useState("");
  const [tglSelesai, setTglSelesai] = useState("");
  const durasiInfo = computeDurasiFromDates(tglMulai, tglSelesai);
  const durasiProgram = durasiInfo.text;
  const [fasilitas, setFasilitas] = useState("");
  const [kewajibanPeserta, setKewajibanPeserta] = useState("");
  const [lms, setLms] = useState("");
  const [gambaranUmum, setGambaranUmum] = useState("");
  const [aktivitas, setAktivitas] = useState<AktivitasForm[]>([emptyAktivitas(1)]);
  const [krsFile, setKrsFile] = useState<File | null>(null);
  const [krsScan, setKrsScan] = useState<KrsScanResult | null>(null);
  const [krsScanning, setKrsScanning] = useState(false);
  const [krsErr, setKrsErr] = useState("");
  const [err, setErr] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [konversiList, setKonversiList] = useState<KonversiData[]>([]);
  const [periodeData, setPeriodeData] = useState<PeriodeRes | null>(null);
  const [gateData, setGateData] = useState<GateRes | null>(null);
  const [syaratData, setSyaratData] = useState<SyaratRes | null>(null);
  const [syaratLoaded, setSyaratLoaded] = useState(false);

  // State gerbang data kelayakan akademik
  const [ipkInput, setIpkInput] = useState("");
  const [semesterInput, setSemesterInput] = useState("");
  const [cutiInput, setCutiInput] = useState<boolean>(false);
  const [nilaiEInput, setNilaiEInput] = useState<boolean>(false);
  const [paktaChecked, setPaktaChecked] = useState(false);
  const [editingAkademik, setEditingAkademik] = useState(false);
  const [savingAkademik, setSavingAkademik] = useState(false);
  const [akademikErr, setAkademikErr] = useState("");
  const [akademikSuccess, setAkademikSuccess] = useState("");

  const krsRef = useRef<HTMLInputElement>(null);

  const loadKonversi = useCallback(async () => {
    try {
      const res = await apiFetch<{
        items: KonversiData[];
        syarat: SyaratRes | null;
        periode: PeriodeRes | null;
        gate: GateRes | null;
        approvedSurat?: ApprovedSuratOption[];
      }>("/api/konversi");
      setKonversiList(res.items);
      setPeriodeData(res.periode ?? null);
      setGateData(res.gate ?? null);
      const suratApproved = res.approvedSurat ?? [];
      setApprovedSurat(suratApproved);
      if (suratApproved.length > 0) {
        const first = suratApproved[0];
        setSelectedSuratId((prev) => prev || String(first.id_pengajuan_surat));
        setNamaMitra((prev) => prev || first.nama_perusahaan || "");
        setJenisPerusahaan((prev) => prev || first.jenis_perusahaan || "");
        setLokasiMagang((prev) => prev || first.alamat_perusahaan || "");
        setPosisiMagang((prev) => prev || first.posisi_magang || "");
      }
      if (res.syarat) {
        setSyaratData(res.syarat);
        if (res.syarat.is_filled && res.syarat.data) {
          setIpkInput(res.syarat.data.ipk.toFixed(2));
          setSemesterInput(`Semester ${res.syarat.data.semester}`);
          setCutiInput(Boolean(res.syarat.data.sedang_cuti));
          setNilaiEInput(Boolean(res.syarat.data.memiliki_nilai_e));
        }
      }
      const activeItems = res.periode
        ? res.items.filter((k) => k.id_periode === res.periode!.id_periode)
        : res.items;
      const activeLatest = activeItems[0];
      if (activeLatest?.status_db === "dikonversi") setView("berhasil");
      else if (activeLatest?.status_db === "diproses") setView("ditinjau");
      else setView("form");
    } catch {
      // ignore
    } finally {
      setSyaratLoaded(true);
    }
  }, []);

  const submitAkademik = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingAkademik) return;
    setAkademikErr("");
    setAkademikSuccess("");

    const normalizedIpk = Number(ipkInput.replace(",", ".").trim());
    if (!ipkInput.trim() || Number.isNaN(normalizedIpk) || normalizedIpk < 0 || normalizedIpk > 4) {
      setAkademikErr("Masukkan nilai IPK terakhir yang valid antara 0.00 sampai 4.00.");
      return;
    }
    const semNum = Number(semesterInput.replace(/\D/g, ""));
    if (!semNum || semNum < 5 || semNum > 7) {
      setAkademikErr("Pengajuan konversi hanya tersedia untuk mahasiswa semester 5 sampai 7.");
      return;
    }
    if (!paktaChecked) {
      setAkademikErr("Centang pernyataan kejujuran data akademik terlebih dahulu.");
      return;
    }

    setSavingAkademik(true);
    try {
      const res = await apiFetch<{ ok: boolean; syarat: SyaratRes }>("/api/mahasiswa/akademik", {
        method: "PUT",
        body: JSON.stringify({
          ipk: normalizedIpk,
          semester: semNum,
          sedang_cuti: cutiInput,
          memiliki_nilai_e: nilaiEInput,
        }),
      });
      setSyaratData(res.syarat);
      setEditingAkademik(false);
      setPaktaChecked(false);
      setAkademikSuccess(
        view === "ditinjau"
          ? "Revisi data akademik berhasil dikirim dan sedang menunggu verifikasi ulang oleh Admin."
          : res.syarat.memenuhi
          ? "Data kelayakan akademik terkonfirmasi dan tersimpan. Anda dapat melanjutkan pengisian pengajuan konversi (status verifikasi Admin: Menunggu Verifikasi)."
          : "Data kelayakan akademik tersimpan, namun syarat konversi SKS belum terpenuhi."
      );
      await loadKonversi();
    } catch (error) {
      setAkademikErr(error instanceof Error ? error.message : "Gagal menyimpan data kelayakan akademik.");
    } finally {
      setSavingAkademik(false);
    }
  };

  useEffect(() => {
    loadKonversi();
  }, [loadKonversi]);

  useEffect(() => {
    if (identitas) {
      setNama((n) => n || identitas.nama);
      if (identitas.kelas) setKelas((k) => k || identitas.kelas || "");
    }
  }, [identitas]);

  const activeKonversiList = periodeData
    ? konversiList.filter((k) => k.id_periode === periodeData.id_periode)
    : konversiList;
  const latest = activeKonversiList[0];
  const previousKonversi = periodeData
    ? konversiList.filter((k) => k.id_periode !== periodeData.id_periode)
    : [];
  const latestKonversiDitolak =
    latest && latest.status_db === "ditolak" && latest.alasanPenolakan ? latest : null;

  const updateAkt = (id: number, patch: Partial<AktivitasForm>) => {
    setAktivitas((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  };

  const handlePickKrs = async (picked: FileList | null) => {
    const file = picked?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setKrsErr("File KRS harus berformat PDF asli dari Studentsite.");
      setKrsFile(null);
      setKrsScan(null);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setKrsErr("Ukuran file KRS maksimal 5 MB.");
      setKrsFile(null);
      setKrsScan(null);
      return;
    }

    setKrsErr("");
    setKrsScanning(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const kelasClean = kelas.trim().toUpperCase();
      if (kelasClean) {
        fd.append("kelas", kelasClean);
      }
      const activeSemester = syaratData?.data.semester;
      if (activeSemester) {
        fd.append("semester", String(activeSemester));
      }
      const res = await apiFetch<{ ok: boolean; krs: KrsScanResult }>(
        "/api/konversi/scan-krs",
        { method: "POST", body: fd }
      );
      setKrsFile(file);
      setKrsScan(res.krs);
      if (res.krs.kelas && !kelasClean) {
        setKelas(res.krs.kelas.toUpperCase());
      }
    } catch (error) {
      setKrsFile(null);
      setKrsScan(null);
      setKrsErr(error instanceof Error ? error.message : "Gagal memindai file KRS.");
    } finally {
      setKrsScanning(false);
    }
  };

  const krsMismatchError = (() => {
    if (!krsScan) return "";
    const kelasClean = kelas.trim().toUpperCase();
    const krsKelas = (krsScan.kelas || "").trim().toUpperCase();
    if (kelasClean && krsKelas && krsKelas !== kelasClean) {
      return `Kelas pada KRS (${krsKelas}) tidak sesuai dengan kelas yang Anda input (${kelasClean}). Harap sesuaikan kelas atau unggah KRS yang sesuai.`;
    }
    const activeSem = syaratData?.data.semester;
    if (activeSem && krsScan.semester && krsScan.semester !== activeSem) {
      return `Semester pada KRS (Semester ${krsScan.semester}) tidak sesuai dengan semester yang Anda input (Semester ${activeSem}). Harap sesuaikan semester atau unggah KRS yang sesuai.`;
    }
    return "";
  })();

  const validateStep = (s: number): string => {
    if (s === 0) {
      const kelasClean = kelas.trim().toUpperCase();
      if (!kelasClean) return "Kelas wajib diisi.";
      if (!KELAS_TINGKAT_REGEX.test(kelasClean)) {
        return "Kelas wajib tingkat 3 atau 4 (contoh: 3KA01, 4KA01). Mahasiswa di bawah tingkat 3 belum dapat mengajukan konversi.";
      }
      if (!namaMitra.trim()) return "Nama mitra wajib diisi.";
      if (!jenisPerusahaan) return "Jenis perusahaan wajib dipilih.";
      if (!kategori) return "Kategori / sektor bisnis wajib dipilih.";
      if (!lokasiMagang.trim()) return "Lokasi pelaksanaan magang wajib diisi.";
      if (!namaPic.trim()) return "Nama PIC wajib diisi.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailPic.trim())) return "Format email PIC tidak valid.";
      if (!teleponPic.trim()) return "Nomor telepon PIC wajib diisi.";
      if (!Number.isFinite(Number(jumlahMhs)) || Number(jumlahMhs) < 1) {
        return "Jumlah mahasiswa yang diterima minimal 1.";
      }
    } else if (s === 1) {
      if (!namaMentor.trim()) return "Nama mentor wajib diisi.";
      if (!jabatanMentor.trim()) return "Jabatan mentor wajib diisi.";
      if (!keahlianMentor.trim()) return "Bidang keahlian mentor wajib diisi.";
      if (!posisiMagang.trim()) return "Posisi magang wajib diisi.";
      if (!tglMulai || !tglSelesai) return "Tanggal mulai dan tanggal selesai magang wajib diisi.";
      if (!durasiInfo.valid) return durasiInfo.error || "Rentang tanggal magang tidak valid.";
      if (!kewajibanPeserta.trim()) return "Kewajiban peserta wajib diisi.";
      if (!gambaranUmum.trim()) return "Gambaran umum program magang wajib diisi.";
    } else if (s === 2) {
      for (let i = 0; i < aktivitas.length; i++) {
        const a = aktivitas[i];
        if (
          !a.nama_aktivitas.trim() ||
          !a.deskripsi_aktivitas.trim() ||
          !a.capaian_pembelajaran.trim() ||
          !a.hard_skills.trim() ||
          !a.soft_skills.trim()
        ) {
          return `Lengkapi semua field wajib pada Aktivitas ${i + 1}.`;
        }
      }
    }
    return "";
  };

  const nextStep = () => {
    const stepErr = validateStep(step);
    if (stepErr) {
      setErr(stepErr);
      return;
    }
    setErr("");
    setStep((s) => Math.min(3, s + 1));
  };

  const submitKonversi = async () => {
    if (submitting) return;
    for (let s = 0; s <= 2; s++) {
      const stepErr = validateStep(s);
      if (stepErr) {
        setErr(stepErr);
        return;
      }
    }
    if (!krsFile || !krsScan) {
      setKrsErr("File PDF KRS semester berjalan wajib diunggah.");
      return;
    }
    if (krsMismatchError) {
      setKrsErr(krsMismatchError);
      return;
    }
    setErr("");
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append(
        "payload",
        JSON.stringify({
          nama_mahasiswa: nama.trim(),
          kelas: kelas.trim(),
          nama_mitra: namaMitra.trim(),
          jenis_perusahaan: jenisPerusahaan,
          website_mitra: websiteMitra.trim() || null,
          kategori_sektor_bisnis: kategori,
          ukuran_organisasi: ukuran || null,
          lokasi_kantor_pusat: lokasiPusat.trim() || null,
          lokasi_pelaksanaan_magang: lokasiMagang.trim(),
          nama_pic: namaPic.trim(),
          email_pic: emailPic.trim(),
          telepon_pic: teleponPic.trim(),
          jumlah_mahasiswa_diterima: Number(jumlahMhs) || 1,
          nama_mentor: namaMentor.trim(),
          jabatan_mentor: jabatanMentor.trim(),
          bidang_keahlian_mentor: keahlianMentor.trim(),
          pengalaman_mentor: pengalamanMentor.trim() || null,
          durasi_program: durasiProgram,
          tgl_diterima: tglMulai,
          tgl_selesai: tglSelesai,
          kewajiban_peserta: kewajibanPeserta.trim(),
          fasilitas: fasilitas.trim() || null,
          mitra_menggunakan_lms: lms === "Ya" ? true : lms === "Tidak" ? false : null,
          gambaran_umum_program: gambaranUmum.trim(),
          posisi_magang: posisiMagang.trim(),
          aktivitas: aktivitas.map(({ id: _id, ...rest }) => rest),
        })
      );
      fd.append("krs_file", krsFile);
      await apiFetch("/api/konversi", { method: "POST", body: fd });
      await loadKonversi();
      setView("ditinjau");
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Gagal mengirim pengajuan konversi.");
    } finally {
      setSubmitting(false);
    }
  };

  const syaratList = syaratData ? syaratData.items : [];
  const isFilled = Boolean(syaratData?.is_filled);
  const perluKonfirmasiPeriode = Boolean(syaratData?.perlu_konfirmasi_periode);
  const statusVerifikasi: StatusVerifikasiAkademik = syaratData?.status_verifikasi ?? "belum_diisi";
  const syaratOk = Boolean(syaratData?.is_filled && syaratData?.memenuhi);
  const periodeClosed =
    gateData?.reason_code === "periode_tutup" || gateData?.reason_code === "no_periode";
  const showAkademikForm =
    syaratLoaded &&
    !periodeClosed &&
    (!isFilled || perluKonfirmasiPeriode || statusVerifikasi === "revisi" || (statusVerifikasi === "ditolak" && view === "form") || editingAkademik);

  const verifikasiBadge = (() => {
    if (!isFilled) return { label: "Belum Diisi", tone: "gray" as const };
    if (perluKonfirmasiPeriode) return { label: "Perlu Konfirmasi", tone: "amber" as const };
    if (statusVerifikasi === "terverifikasi") return { label: "Terverifikasi Admin", tone: "green" as const };
    if (statusVerifikasi === "revisi") return { label: "Perlu Revisi Admin", tone: "amber" as const };
    if (statusVerifikasi === "ditolak") return { label: "Ditolak Admin", tone: "red" as const };
    return { label: "Menunggu Verifikasi Admin", tone: "blue" as const };
  })();

  return (
    <>
      <PageHead pill="KONVERSI SKS" title="Pengajuan Konversi Magang" desc="Lengkapi data kelayakan akademik terlebih dahulu, lalu isi informasi mitra, program, aktivitas, dan dokumen KRS untuk mengajukan konversi SKS magang." icon={<FileText size={22} />} />

      {/* STRIP STATUS PERIODE AKTIF */}
      {periodeData && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCE5EF] bg-white px-5 py-3.5 shadow-[0_2px_8px_rgba(38,59,91,0.03)]">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EAF1F8] text-[#315780]">
              <CalendarDays size={17} />
            </span>
            <div>
              <p className="text-xs font-extrabold text-[#263B5B]">
                Periode {periodeData.nama_periode}
              </p>
              <p className="mt-0.5 text-[11px] text-[#718096]">
                Jadwal {periodeData.tgl_pembukaan_fmt} · Batas konversi{" "}
                <b className="text-[#263B5B]">{periodeData.batas_pengajuan_konversi_fmt}</b>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {syaratData && (
              <span className="rounded-full border border-[#DCE5EF] bg-[#F5F8FC] px-3 py-1 text-[10px] font-bold text-[#263B5B]">
                Kuota {syaratData.data.jumlah_magang_terpakai}/2
              </span>
            )}
            <Badge tone={periodeData.konversi_terbuka ? "green" : "red"}>
              {periodeData.konversi_terbuka ? "Dibuka" : "Ditutup"}
            </Badge>
          </div>
        </div>
      )}

      {/* Tampilkan alasan penolakan terbaru hanya jika pengajuan terakhir masih ditolak */}
      {latestKonversiDitolak && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-[#F6C9C9] bg-[#FDECEC] px-5 py-4">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[#D14343]" />
          <div>
            <p className="text-[10px] font-bold tracking-wider text-[#D14343]">PENGAJUAN KONVERSI DITOLAK</p>
            <p className="mt-0.5 text-[11px] font-semibold text-[#7B2020]">{latestKonversiDitolak.nama} · {latestKonversiDitolak.npm}</p>
            <div className="mt-2 rounded-xl bg-white px-4 py-3">
              <p className="text-[10px] font-bold tracking-wider text-[#D14343]">ALASAN PENOLAKAN ADMIN</p>
              <p className="mt-1 text-xs text-[#4A5568] leading-5">{latestKonversiDitolak.alasanPenolakan}</p>
            </div>
            <p className="mt-2 text-[10px] text-[#91A0B2]">Perbaiki data atau dokumen sesuai catatan di atas, lalu ajukan ulang melalui formulir.</p>
          </div>
        </div>
      )}

      {/* PANEL GERBANG KELAYAKAN AKADEMIK */}
      <Panel className="mb-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EAF1F8] text-[#315780]">
              <ShieldCheck size={18} />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-black">Kelayakan Akademik Konversi SKS</h2>
              <p className="mt-1 text-[11px] text-[#718096]">
                {isFilled
                  ? "Data akademik ini akan diverifikasi oleh Admin Prodi saat meninjau pengajuan Anda."
                  : "Wajib mengisi IPK, semester, status cuti, dan nilai E sesuai data resmi sebelum formulir konversi dibuka."}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={verifikasiBadge.tone}>{verifikasiBadge.label}</Badge>
            {isFilled && syaratData && (
              <span className={`rounded-full px-3 py-1 text-[10px] font-bold ${syaratOk ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}>
                {syaratData.terpenuhiCount}/{syaratData.total} Syarat Terpenuhi
              </span>
            )}
          </div>
        </div>

        {perluKonfirmasiPeriode && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#F5D9A6] bg-[#FFF5DF] p-3.5 text-xs text-[#975A16]">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            <div>
              <p className="font-bold">
                Konfirmasi Data Akademik untuk Periode Baru ({periodeData?.nama_periode})
              </p>
              <p className="mt-0.5">
                Silakan periksa kembali IPK terbaru, semester berjalan, status cuti, dan nilai E Anda untuk periode baru ini agar dapat diverifikasi ulang oleh Admin Prodi.
              </p>
            </div>
          </div>
        )}

        {(statusVerifikasi === "revisi" || statusVerifikasi === "ditolak") && syaratData?.catatan_admin && (
          <div className={`mt-4 flex items-start gap-2.5 rounded-xl border p-3.5 text-xs ${statusVerifikasi === "ditolak" ? "border-[#F7C5C5] bg-[#FCEAEA] text-[#9B2C2C]" : "border-[#F5D9A6] bg-[#FFF5DF] text-[#975A16]"}`}>
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            <div>
              <p className="font-bold">
                {statusVerifikasi === "revisi" ? "Admin Meminta Revisi Data Akademik" : "Data Akademik Ditolak Admin"}
              </p>
              <p className="mt-0.5">{syaratData.catatan_admin}</p>
            </div>
          </div>
        )}

        {akademikSuccess && view !== "berhasil" && (
          <div className="mt-4 rounded-xl border border-[#BFE3CC] bg-[#E8F5EE] px-4 py-3 text-xs font-semibold text-[#2F855A]">
            {akademikSuccess}
          </div>
        )}

        {!syaratLoaded ? (
          <div className="mt-4 h-24 animate-pulse rounded-xl bg-[#F5F7FA]" />
        ) : showAkademikForm ? (
          <form onSubmit={submitAkademik} className="mt-5 space-y-4 border-t border-[#E4EAF1] pt-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                plain
                required
                label="IPK Terakhir (0.00 – 4.00)"
                value={ipkInput}
                onChange={(v) => { setIpkInput(v); setAkademikErr(""); }}
                placeholder="Contoh: 3.65"
                hint="Minimal IPK 3.00 sesuai transkrip/rangkuman nilai terbaru."
              />
              <SelectField
                required
                label="Semester Saat Ini"
                placeholder="Pilih semester saat ini"
                options={semesterOptions}
                value={semesterInput}
                onChange={(v) => { setSemesterInput(v); setAkademikErr(""); }}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="mb-2 text-xs font-semibold text-[#263B5B]">Apakah sedang dalam masa cuti akademik? <span className="text-red-500">*</span></p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setCutiInput(false)}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition ${!cutiInput ? "border-[#315780] bg-[#EAF1F8] text-[#263B5B]" : "border-[#DCE5EF] bg-white text-[#718096] hover:bg-[#F5F8FC]"}`}
                  >
                    Tidak (Aktif Kuliah)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCutiInput(true)}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition ${cutiInput ? "border-[#D14343] bg-[#FDECEC] text-[#D14343]" : "border-[#DCE5EF] bg-white text-[#718096] hover:bg-[#F5F8FC]"}`}
                  >
                    Ya, Sedang Cuti
                  </button>
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold text-[#263B5B]">Apakah memiliki nilai mata kuliah E? <span className="text-red-500">*</span></p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setNilaiEInput(false)}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition ${!nilaiEInput ? "border-[#315780] bg-[#EAF1F8] text-[#263B5B]" : "border-[#DCE5EF] bg-white text-[#718096] hover:bg-[#F5F8FC]"}`}
                  >
                    Tidak Ada Nilai E
                  </button>
                  <button
                    type="button"
                    onClick={() => setNilaiEInput(true)}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition ${nilaiEInput ? "border-[#D14343] bg-[#FDECEC] text-[#D14343]" : "border-[#DCE5EF] bg-white text-[#718096] hover:bg-[#F5F8FC]"}`}
                  >
                    Ya, Ada Nilai E
                  </button>
                </div>
              </div>
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#DCE5EF] bg-[#F8FAFC] p-3.5 text-xs text-[#2D3748]">
              <input
                type="checkbox"
                checked={paktaChecked}
                onChange={(e) => { setPaktaChecked(e.target.checked); setAkademikErr(""); }}
                className="mt-0.5 accent-[#315780]"
              />
              <span>
                Saya menyatakan data akademik yang diisikan benar dan sesuai dengan data resmi Universitas Gunadarma, serta bersedia pengajuan dibatalkan atau direvisi apabila ditemukan ketidaksesuaian saat pemeriksaan Admin.
              </span>
            </label>

            {akademikErr && <p className="text-xs font-semibold text-red-600">{akademikErr}</p>}

            <div className="flex flex-wrap items-center justify-end gap-2.5">
              {editingAkademik && isFilled && statusVerifikasi !== "revisi" && !perluKonfirmasiPeriode && (
                <GhostBtn onClick={() => { setEditingAkademik(false); setAkademikErr(""); }}>
                  Batal
                </GhostBtn>
              )}
              <NavyBtn type="submit" disabled={savingAkademik}>
                {savingAkademik
                  ? "Menyimpan..."
                  : statusVerifikasi === "revisi"
                  ? "Kirim Ulang Revisi Akademik"
                  : perluKonfirmasiPeriode
                  ? "Konfirmasi & Simpan Data Akademik"
                  : "Simpan & Cek Kelayakan Akademik"}
              </NavyBtn>
            </div>
          </form>
        ) : (
          <>
            <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {syaratList.map((item) => (
                <li key={item.label} className="flex items-center gap-2.5 rounded-lg bg-[#F5F7FA] px-3 py-2.5 text-[11px] text-[#2D3748]">
                  <CheckCircle2 size={15} className={`shrink-0 ${item.ok ? "text-emerald-500" : "text-red-500"}`} />
                  {item.label}
                </li>
              ))}
            </ul>
                {view !== "berhasil" && !periodeClosed && (
              <div className="mt-4 flex justify-end border-t border-[#EEF2F7] pt-3">
                <GhostBtn className="!px-4 !py-2 !text-[11px]" onClick={() => { setEditingAkademik(true); setPaktaChecked(false); setAkademikSuccess(""); }}>
                  <Edit3 size={13} /> Ubah Data Akademik
                </GhostBtn>
              </div>
            )}
          </>
        )}
      </Panel>

      {view === "form" && syaratLoaded && gateData?.reason_code === "kuota_habis" && (
        <Panel className="border-[#E4EAF1] bg-white py-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F5F7FA] text-[#718096]">
            <Lock size={22} />
          </div>
          <h3 className="mt-3 text-base font-extrabold text-[#263B5B]">Kuota Maksimal Magang Tercapai (2/2)</h3>
          <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-[#718096]">
            {gateData.reason_message || "Anda telah menggunakan seluruh batas maksimal 2 kali konversi magang."}
          </p>
        </Panel>
      )}

      {view === "form" && syaratLoaded && gateData?.reason_code === "magang_sebelumnya_belum_tuntas" && (
        <Panel className="border-[#F5D9A6] bg-[#FFFDF7] py-9 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF3D6] text-[#C98A1B]">
            <AlertTriangle size={22} />
          </div>
          <h3 className="mt-3 text-base font-extrabold text-[#975A16]">Magang Periode Sebelumnya Belum Tuntas</h3>
          <p className="mx-auto mt-1.5 max-w-xl text-xs leading-relaxed text-[#744210]">
            {gateData.reason_message}
          </p>
          <div className="mt-5 flex justify-center">
            <Link
              href="/mahasiswa/nilai-akhir"
              className="inline-flex items-center gap-2 rounded-xl bg-[#315780] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#263B5B]"
            >
              Buka Halaman Nilai Akhir <ArrowRight size={13} />
            </Link>
          </div>
        </Panel>
      )}

      {view === "form" && syaratLoaded && (gateData?.reason_code === "periode_tutup" || gateData?.reason_code === "no_periode") && (
        <Panel className="border-[#F7C5C5] bg-[#FFF8F8] py-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FDECEC] text-[#D14343]">
            <Lock size={22} />
          </div>
          <h3 className="mt-3 text-base font-extrabold text-[#9B2C2C]">Pengajuan Konversi Sedang Ditutup</h3>
          <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-[#7B2020]">
            {gateData.reason_message}
          </p>
        </Panel>
      )}

      {view === "form" && syaratLoaded && (!gateData || gateData.reason_code === "akademik_belum_diisi" || gateData.reason_code === "perlu_konfirmasi_akademik" || gateData.reason_code === "akademik_tidak_memenuhi") && !isFilled && (
        <Panel className="py-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAF1F8] text-[#315780]">
            <Lock size={22} />
          </div>
          <h3 className="mt-3 text-base font-extrabold text-[#263B5B]">Formulir Konversi Belum Terbuka</h3>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#718096]">
            Silakan lengkapi dan simpan data kelayakan akademik (IPK, semester, status cuti, dan nilai E) pada panel di atas untuk membuka formulir pengajuan konversi SKS magang.
          </p>
        </Panel>
      )}

      {view === "form" && syaratLoaded && isFilled && perluKonfirmasiPeriode && gateData?.reason_code === "perlu_konfirmasi_akademik" && (
        <Panel className="py-9 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF3D6] text-[#C98A1B]">
            <Lock size={22} />
          </div>
          <h3 className="mt-3 text-base font-extrabold text-[#263B5B]">Menunggu Konfirmasi Data Akademik Periode Baru</h3>
          <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-[#718096]">
            {gateData.reason_message}
          </p>
        </Panel>
      )}

      {view === "form" && syaratLoaded && isFilled && !perluKonfirmasiPeriode && !syaratOk && gateData?.reason_code === "akademik_tidak_memenuhi" && (
        <Panel className="border-[#F7C5C5] bg-[#FFF8F8] py-8 text-center">
          <AlertTriangle size={28} className="mx-auto text-[#C53030]" />
          <h3 className="mt-3 text-base font-extrabold text-[#9B2C2C]">Syarat Kelayakan Konversi Belum Terpenuhi</h3>
          <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-[#7B2020]">
            Pengajuan konversi hanya tersedia bagi mahasiswa aktif minimal semester 5 dengan IPK minimal 3,00, tanpa nilai E, dan belum melebihi batas maksimal 2 kali kesempatan magang. Jika terjadi kesalahan pengisian, Anda dapat memperbarui data akademik di atas.
          </p>
          {!showAkademikForm && (
            <GhostBtn className="mt-4" onClick={() => { setEditingAkademik(true); setPaktaChecked(false); }}>
              <Edit3 size={13} /> Perbarui Data Akademik
            </GhostBtn>
          )}
        </Panel>
      )}

      {view === "form" && syaratOk && (gateData === null || gateData.can_submit) && (
        <Panel>
          <div className="grid grid-cols-4 text-center">
            {tahap.map(({ t, icon: I }, i) => (
              <div key={t} className="flex flex-col items-center gap-2">
                <span className={`flex h-9 w-9 items-center justify-center rounded-full ${i === step ? "bg-[#315780] text-white" : i < step ? "bg-[#DCE8F4] text-[#315780]" : "bg-[#EEF2F7] text-[#91A0B2]"}`}><I size={16} /></span>
                <span className={`text-[10px] font-semibold ${i === step ? "text-[#263B5B]" : "text-[#91A0B2]"}`}>{t}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 h-1 rounded-full bg-[#E4EAF1]"><div className="h-1 rounded-full bg-[#315780] transition-all" style={{ width: `${((step + 1) / 4) * 100}%` }} /></div>
          <p className="mt-2 text-right text-[10px] text-[#718096]">Tahap {step + 1} dari 4</p>

          <div className="mt-6 space-y-6">
            {step === 0 && (<>
              <div className="grid gap-4 sm:grid-cols-3">
                <TextField plain required label="Nama Mahasiswa" value={identitas?.nama ?? nama} readOnly />
                <TextField plain required label="NPM" value={identitas?.npm ?? ""} readOnly />
                <TextField
                  plain
                  required
                  label="Kelas"
                  value={kelas}
                  onChange={(v) => {
                    setKelas(v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6));
                    setErr("");
                  }}
                  placeholder="Contoh : 3KA01 atau 4KA01"
                  hint="Tingkat 3 atau 4, harus sama dengan kelas pada KRS."
                />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-black">Informasi Mitra</h3>
                <p className="mb-4 mt-1 text-[11px] text-[#718096]">Masukkan informasi perusahaan atau organisasi tempat mahasiswa melaksanakan program magang.</p>
                {approvedSurat.length > 0 && (
                  <div className="mb-4 rounded-xl border border-[#C9D9EA] bg-[#F5F8FC] p-3.5">
                    <p className="text-[11px] font-bold text-[#263B5B]">
                      Data dari Surat Rekomendasi Disetujui
                    </p>
                    <p className="mt-0.5 text-[10px] text-[#718096]">
                      {approvedSurat.length === 1
                        ? `Otomatis diisi dari surat rekomendasi ${approvedSurat[0].nama_perusahaan}${approvedSurat[0].jenis_perusahaan ? ` (${approvedSurat[0].jenis_perusahaan})` : ""}. Anda tetap dapat menyesuaikannya bila perlu.`
                        : "Pilih surat rekomendasi dari perusahaan tempat Anda diterima magang untuk mengisi data mitra secara otomatis."}
                    </p>
                    {approvedSurat.length > 1 && (
                      <select
                        value={selectedSuratId}
                        onChange={(e) => {
                          const sid = e.target.value;
                          setSelectedSuratId(sid);
                          const picked = approvedSurat.find((x) => String(x.id_pengajuan_surat) === sid);
                          if (picked) {
                            setNamaMitra(picked.nama_perusahaan);
                            setJenisPerusahaan(picked.jenis_perusahaan || "");
                            setLokasiMagang(picked.alamat_perusahaan || "");
                            setPosisiMagang(picked.posisi_magang || "");
                            setErr("");
                          }
                        }}
                        className="mt-2.5 w-full rounded-xl border border-[#DCE5EF] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#263B5B] outline-none focus:border-[#6F91B8]"
                      >
                        {approvedSurat.map((s) => (
                          <option key={s.id_pengajuan_surat} value={String(s.id_pengajuan_surat)}>
                            {s.nama_perusahaan}{s.jenis_perusahaan ? ` (${s.jenis_perusahaan})` : ""} · {s.posisi_magang}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField plain required label="Nama Mitra" value={namaMitra} onChange={setNamaMitra} placeholder="Contoh: PT Telkom Indonesia" />
                  <SelectField
                    required
                    label="Jenis Perusahaan"
                    placeholder="Pilih jenis perusahaan"
                    options={jenisPerusahaanOptions}
                    value={jenisPerusahaan}
                    onChange={setJenisPerusahaan}
                    hint="Kampus hanya menerima instansi Kementerian, BUMN, Magenta, atau Perusahaan Tbk."
                  />
                  <TextField plain label="Website Mitra" value={websiteMitra} onChange={setWebsiteMitra} placeholder="https://www.perusahaan.com" />
                  <SelectField required label="Kategori / Sektor Bisnis" placeholder="Pilih kategori / sektor bisnis" options={["Teknologi Informasi", "Perbankan & Keuangan", "Telekomunikasi", "Pemerintahan", "Lainnya"]} value={kategori} onChange={setKategori} />
                  <SelectField label="Ukuran Organisasi" placeholder="Pilih ukuran organisasi" options={["Kecil (< 50)", "Menengah (50–500)", "Besar (> 500)"]} value={ukuran} onChange={setUkuran} />
                  <TextField plain label="Lokasi Kantor Pusat" value={lokasiPusat} onChange={setLokasiPusat} placeholder="Kota dan alamat kantor pusat" />
                  <TextField plain required label="Lokasi Pelaksanaan Magang" value={lokasiMagang} onChange={setLokasiMagang} placeholder="Alamat lokasi magang" />
                </div>
              </div>
              <div>
                <h3 className="mb-4 text-sm font-extrabold text-black">Informasi Penanggung Jawab (PIC)</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField plain required label="Nama PIC" value={namaPic} onChange={setNamaPic} placeholder="Nama penanggung jawab" />
                  <TextField plain required type="email" label="Email PIC" value={emailPic} onChange={setEmailPic} placeholder="nama@perusahaan.com" />
                  <TextField plain required label="Nomor Telepon PIC" value={teleponPic} onChange={setTeleponPic} placeholder="08xxxxxxxxxx" />
                  <TextField plain required label="Jumlah Mahasiswa yang Diterima" value={jumlahMhs} onChange={setJumlahMhs} placeholder="Contoh: 5" />
                </div>
              </div>
            </>)}

            {step === 1 && (<>
              <div>
                <h3 className="text-sm font-extrabold text-black">Informasi Program Magang</h3>
                <p className="mt-1 text-[11px] text-[#718096]">Jelaskan rancangan program magang, pendampingan mentor, durasi, dan fasilitas yang disediakan mitra.</p>
              </div>
              <div>
                <h3 className="mb-4 text-sm font-extrabold text-black">Informasi Mentor</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField plain required label="Nama Mentor" value={namaMentor} onChange={setNamaMentor} placeholder="Nama lengkap mentor" />
                  <TextField plain required label="Jabatan Mentor" value={jabatanMentor} onChange={setJabatanMentor} placeholder="Contoh: Senior Software Engineer" />
                  <TextField plain required label="Bidang Keahlian Mentor" value={keahlianMentor} onChange={setKeahlianMentor} placeholder="Contoh: Web Development" />
                  <TextField plain label="Pengalaman Mentor" value={pengalamanMentor} onChange={setPengalamanMentor} placeholder="Contoh: 5 tahun" />
                </div>
              </div>
              <div>
                <h3 className="mb-4 text-sm font-extrabold text-black">Detail Pelaksanaan Program</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField plain required className="sm:col-span-2" label="Posisi Magang" value={posisiMagang} onChange={setPosisiMagang} placeholder="Contoh: Fullstack Developer Intern" />
                  <TextField plain required type="date" label="Tanggal Mulai Magang" value={tglMulai} onChange={(v) => { setTglMulai(v); setErr(""); }} />
                  <TextField plain required type="date" label="Tanggal Selesai Magang" value={tglSelesai} onChange={(v) => { setTglSelesai(v); setErr(""); }} />
                  <TextField plain readOnly className="sm:col-span-2" label="Durasi Program Magang" value={durasiProgram} placeholder="Otomatis terhitung setelah memilih tanggal mulai dan selesai" hint="Dihitung otomatis dari rentang tanggal pelaksanaan magang." />
                  {durasiInfo.error && <p className="sm:col-span-2 -mt-2 text-xs font-semibold text-red-600">{durasiInfo.error}</p>}
                  <TextField plain label="Fasilitas yang Disediakan" value={fasilitas} onChange={setFasilitas} placeholder="Laptop, akses sistem, uang transportasi, sertifikat." />
                  <SelectField label="Apakah Mitra Menggunakan LMS?" placeholder="Pilih apakah mitra menggunakan LMS" options={["Ya", "Tidak"]} value={lms} onChange={setLms} />
                  <AreaField plain required className="sm:col-span-2" label="Kewajiban Peserta" value={kewajibanPeserta} onChange={setKewajibanPeserta} placeholder="Jelaskan kewajiban, jam kerja, aturan, dan tanggung jawab peserta magang." />
                  <AreaField plain required className="sm:col-span-2" label="Gambaran Umum Program Magang" value={gambaranUmum} onChange={setGambaranUmum} placeholder="Jelaskan tujuan, ruang lingkup, dan gambaran kegiatan program magang." />
                </div>
              </div>
            </>)}

            {step === 2 && (<>
              <div>
                <h3 className="text-sm font-extrabold text-black">Program dan Aktivitas Magang</h3>
                <p className="mt-1 text-[11px] text-[#718096]">Rincikan aktivitas yang akan dilakukan mahasiswa beserta capaian pembelajaran dan metode evaluasinya. Kamu dapat menambahkan lebih dari satu aktivitas.</p>
              </div>
              {aktivitas.map((n, i) => (
                <div key={n.id} className="rounded-2xl border border-[#E4EAF1] bg-[#FAFBFD] p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <p className="text-[10px] font-bold tracking-wider text-[#315780]">AKTIVITAS {i + 1}</p>
                    {aktivitas.length > 1 && <button type="button" onClick={() => setAktivitas(aktivitas.filter((x) => x.id !== n.id))} aria-label="Hapus aktivitas" className="text-red-500"><Trash2 size={15} /></button>}
                  </div>
                  <h4 className="mb-4 text-sm font-extrabold text-black">Detail Aktivitas</h4>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <TextField plain required className="sm:col-span-2" label="Nama Aktivitas" value={n.nama_aktivitas} onChange={(v) => updateAkt(n.id, { nama_aktivitas: v })} placeholder="Contoh: Pengembangan Dashboard" />
                    <AreaField plain required className="sm:col-span-2" label="Deskripsi Aktivitas" value={n.deskripsi_aktivitas} onChange={(v) => updateAkt(n.id, { deskripsi_aktivitas: v })} placeholder="Jelaskan pekerjaan dan tanggung jawab mahasiswa dalam aktivitas ini." />
                    <AreaField plain required className="sm:col-span-2" label="Capaian Pembelajaran / Learning Outcomes" value={n.capaian_pembelajaran} onChange={(v) => updateAkt(n.id, { capaian_pembelajaran: v })} placeholder="Jelaskan hasil atau kompetensi yang diharapkan setelah aktivitas selesai." />
                    <TextField plain required label="Hard Skills" value={n.hard_skills} onChange={(v) => updateAkt(n.id, { hard_skills: v })} placeholder="Contoh: React, SQL, Python" />
                    <TextField plain required label="Soft Skills" value={n.soft_skills} onChange={(v) => updateAkt(n.id, { soft_skills: v })} placeholder="Contoh: Komunikasi, kolaborasi" />
                    <TextField plain label="Durasi Aktivitas" value={n.durasi_aktivitas} onChange={(v) => updateAkt(n.id, { durasi_aktivitas: v })} placeholder="Contoh: 4 minggu" />
                    <TextField plain label="Metode Bimbingan" value={n.metode_bimbingan} onChange={(v) => updateAkt(n.id, { metode_bimbingan: v })} placeholder="Contoh: Mentoring mingguan" />
                    <TextField plain className="sm:col-span-2" label="Metode Penilaian" value={n.metode_penilaian} onChange={(v) => updateAkt(n.id, { metode_penilaian: v })} placeholder="Contoh: Penilaian proyek, evaluasi mentor, presentasi." />
                  </div>
                </div>
              ))}
              <button type="button" onClick={() => setAktivitas([...aktivitas, emptyAktivitas(Math.max(...aktivitas.map((x) => x.id)) + 1)])} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[#B9CCE0] py-4 text-xs font-bold text-[#315780] transition hover:bg-[#EAF1F8]"><Plus size={14} />Tambah Aktivitas Magang</button>
            </>)}

            {step === 3 && (<>
              <div>
                <h3 className="text-sm font-extrabold text-black">Lampiran Dokumen</h3>
                <p className="mt-1 text-[11px] text-[#718096]">Unggah KRS semester berjalan (PDF asli Studentsite) untuk memindai daftar mata kuliah dan SKS yang kamu ambil.</p>
              </div>
              <div className="flex flex-col items-center rounded-2xl border border-dashed border-[#B9CCE0] bg-[#F5F8FC] px-6 py-7 text-center">
                <UploadCloud size={26} className="text-[#315780]" />
                <p className="mt-2.5 text-sm font-bold text-black">Unggah KRS Semester Berjalan (PDF) *</p>
                <p className="mt-1 text-[11px] text-[#718096]">Sistem akan otomatis memindai daftar mata kuliah, kode MK, dan SKS sesuai NPM kamu.</p>
                <input
                  ref={krsRef}
                  type="file"
                  accept=".pdf,application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    handlePickKrs(e.target.files);
                    e.target.value = "";
                  }}
                />
                <GhostBtn className="mt-4" onClick={() => krsRef.current?.click()}>
                  {krsScanning ? "Memindai KRS..." : krsFile ? "Ganti File KRS" : "Pilih File KRS (PDF)"}
                </GhostBtn>
              </div>
              {(krsErr || krsMismatchError) && (
                <p className="-mt-2 text-xs font-semibold text-red-600">{krsMismatchError || krsErr}</p>
              )}
              {krsFile && krsScan && (
                <div className="rounded-2xl border border-[#C9D9EA] bg-[#F5F8FC] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4EAF1] pb-3">
                    <div>
                      <p className="text-xs font-extrabold text-[#263B5B]">Hasil Scan KRS: {krsFile.name}</p>
                      <p className="mt-0.5 text-[10px] text-[#718096]">
                        NPM {krsScan.npm} · Kelas {krsScan.kelas || "-"} · Semester {krsScan.semester ?? "-"} · {krsScan.matkul.length} Mata Kuliah ({krsScan.total_sks} SKS)
                      </p>
                    </div>
                    <Badge tone={krsMismatchError ? "red" : "green"}>
                      {krsMismatchError ? "Tidak Sesuai" : "Terverifikasi"}
                    </Badge>
                  </div>
                  <div className="mt-3 max-h-48 space-y-1.5 overflow-y-auto pr-1">
                    {krsScan.matkul.map((m) => (
                      <div key={m.kode} className="flex items-center justify-between gap-3 rounded-lg bg-white px-3 py-2 text-xs">
                        <div className="min-w-0">
                          <span className="font-bold text-[#263B5B]">{m.kode}</span>
                          <span className="mx-1.5 text-[#A8B4C2]">·</span>
                          <span className="text-black">{m.nama}</span>
                        </div>
                        <span className="shrink-0 font-bold text-[#315780]">{m.sks} SKS</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="rounded-2xl bg-[#F5F8FC] p-5">
                <h4 className="mb-3 text-sm font-extrabold text-black">Ringkasan Pengajuan</h4>
                <dl className="space-y-2 text-xs">
                  {[["Nama Mitra", namaMitra || "-"], ["Jenis Perusahaan", jenisPerusahaan || "-"], ["Posisi Magang", posisiMagang || "-"], ["Durasi Magang", durasiProgram || "-"], ["Jumlah Aktivitas", `${aktivitas.length} aktivitas`], ["KRS Semester Berjalan", krsScan ? `${krsScan.matkul.length} mata kuliah (${krsScan.total_sks} SKS)` : "Belum diunggah"]].map(([k, v]) => <div key={k} className="flex justify-between gap-3 border-b border-[#E4EAF1] py-2"><dt className="text-[#718096]">{k}</dt><dd className="font-bold">{v}</dd></div>)}
                </dl>
              </div>
            </>)}
          </div>

          {err && <p className="mt-4 text-xs font-semibold text-red-600">{err}</p>}

          <div className={`mt-8 flex items-center border-t border-[#E4EAF1] pt-5 ${step === 0 ? "justify-end" : "justify-between"}`}>
            {step > 0 && <GhostBtn onClick={() => { setErr(""); setStep(step - 1); }}><ArrowLeft size={13} />Sebelumnya</GhostBtn>}
            {step < 3 ? <NavyBtn onClick={nextStep}>Selanjutnya <ArrowRight size={13} /></NavyBtn> : <NavyBtn disabled={!syaratOk || submitting || krsScanning || !krsFile || !krsScan || !!krsMismatchError || (gateData !== null && !gateData.can_submit)} onClick={submitKonversi}>{submitting ? "Mengirim..." : "Kirim Pengajuan"}</NavyBtn>}
          </div>
        </Panel>
      )}

      {view !== "form" && (
        <Panel className="space-y-5">
          <p className="text-[10px] font-bold tracking-wider text-[#315780]">STATUS PENGAJUAN</p>
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
            <div><h2 className="text-lg font-extrabold text-black">{view === "berhasil" ? "Berhasil Dikonversi" : "Sedang Ditinjau"}</h2><p className="mt-1 text-sm font-bold">{latest?.nama || nama || identitas?.nama}</p><p className="text-[11px] text-[#718096]">Diajukan pada {latest?.tgl_pengajuan_fmt || new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}</p></div>
            <Badge tone={view === "berhasil" ? "green" : "amber"}>{view === "berhasil" ? "Disetujui" : "Menunggu"}</Badge>
          </div>
          <p className={`rounded-xl px-4 py-3 text-xs font-semibold ${view === "berhasil" ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>{view === "berhasil" ? "Pengajuan konversi magang kamu telah disetujui." : "Pengajuan dan dokumen program magang kamu sedang diperiksa oleh pihak program studi."}</p>
          <dl className="grid gap-4 sm:grid-cols-2">
            {[
              ["Nama Mitra", latest?.nama_mitra || namaMitra || "-"],
              ["Jenis Perusahaan", latest?.jenis_perusahaan || jenisPerusahaan || "-"],
              ["Posisi Magang", latest?.posisi || posisiMagang || "-"],
              ["Durasi Magang", latest?.durasi_program || durasiProgram || "-"],
              ...(view === "berhasil" ? [["Dosen Pendamping", latest?.dosen || "-"]] : []),
            ].map(([k, v]) => <div key={k}><dt className="text-[10px] font-bold uppercase tracking-wider text-[#718096]">{k}</dt><dd className="mt-1 text-sm font-bold">{v}</dd></div>)}
          </dl>
          {latest && (
            <div className="flex flex-wrap gap-3">
              <GhostBtn onClick={() => openDocumentViewer(`/api/konversi/${latest.id}/download?type=formulir`, `Formulir Konversi - ${latest.nama}.pdf`)}>
                <Eye size={13} /> Lihat Formulir Pengajuan
              </GhostBtn>
            </div>
          )}
          {latest?.aktivitas && latest.aktivitas.length > 0 && (
            <div className="rounded-xl border border-[#E4EAF1] bg-[#FAFBFD] p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#718096]">Aktivitas Magang ({latest.aktivitas.length})</p>
              <ul className="mt-2 space-y-1.5 text-xs text-[#263B5B]">
                {latest.aktivitas.map((a, i) => (
                  <li key={`${a.nama_aktivitas}-${i}`} className="font-semibold">
                    {i + 1}. {a.nama_aktivitas}{a.durasi_aktivitas ? ` · ${a.durasi_aktivitas}` : ""}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {view === "berhasil" && latest?.detailMatkul && latest.detailMatkul.length > 0 ? (
            <div className="rounded-xl border border-[#E4EAF1] bg-[#FAFBFD] p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#718096]">Mata Kuliah Dikonversi ({latest.totalSks ?? 0} SKS)</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {latest.detailMatkul.map((m, idx) => (
                  <span key={`${m.kode_mk ?? m.nama_mk}-${idx}`} className="rounded-lg border border-[#DCE5EF] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#263B5B]">
                    {m.kode_mk ? `${m.kode_mk} · ` : ""}{m.nama_mk} ({m.sks} SKS)
                  </span>
                ))}
              </div>
            </div>
          ) : latest?.krsMatkul && latest.krsMatkul.length > 0 ? (
            <div className="rounded-xl border border-[#E4EAF1] bg-[#FAFBFD] p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#718096]">Mata Kuliah KRS Terdaftar ({latest.krsMatkul.length} MK)</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {latest.krsMatkul.map((m) => (
                  <span key={m.kode} className="rounded-lg border border-[#DCE5EF] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#263B5B]">
                    {m.kode} · {m.nama} ({m.sks} SKS)
                  </span>
                ))}
              </div>
            </div>
          ) : null}
          {view === "ditinjau" ? (
            <Tracker steps={trackSteps} done={1} />
          ) : (
            <div className="space-y-4 border-t border-[#E4EAF1] pt-5">
              <h3 className="text-sm font-extrabold text-black">Konversi Berhasil</h3>
              <p className="text-[11px] text-[#718096]">Pengajuan kamu telah dikonversi.</p>
              <div className="flex items-center gap-3 rounded-xl border border-[#E4EAF1] bg-[#F5F8FC] px-4 py-3"><FileText size={17} className="text-[#315780]" /><div><p className="text-xs font-bold">{latest?.nama || identitas?.nama}.pdf</p><p className="text-[10px] text-[#91A0B2]">{latest?.npm || identitas?.npm}</p></div></div>
              <NavyBtn onClick={() => { if (latest) openDocumentViewer(`/api/konversi/${latest.id}/download?type=surat`, `Surat Konversi - ${latest.nama_mitra}.pdf`); }}><Printer size={14} />Lihat &amp; Cetak Surat Konversi</NavyBtn>
              {(syaratData?.data.jumlah_magang_terpakai ?? 0) < 2 && (
                <p className="text-[11px] leading-relaxed text-[#718096]">
                  Kuota magang terpakai: <b>{syaratData?.data.jumlah_magang_terpakai ?? 1}/2</b>. Anda dapat mengajukan konversi magang ke-2 setelah menyelesaikan tahapan hingga <b>Nilai Akhir dipublikasikan</b> dan Admin membuka periode semester berikutnya.
                </p>
              )}
            </div>
          )}
        </Panel>
      )}

      {previousKonversi.length > 0 && (
        <Panel className="mt-6">
          <div className="mb-4 flex items-center gap-2.5 border-b border-[#E4EAF1] pb-3.5">
            <History size={17} className="text-[#315780]" />
            <div>
              <h3 className="text-sm font-extrabold text-black">Riwayat Konversi Periode Sebelumnya</h3>
              <p className="text-[11px] text-[#718096]">Arsip pengajuan konversi magang dari semester sebelumnya beserta surat resminya.</p>
            </div>
          </div>
          <div className="space-y-3">
            {previousKonversi.map((k) => (
              <div key={k.id} className="flex flex-col justify-between gap-3 rounded-xl border border-[#E4EAF1] bg-[#F8FAFC] p-4 sm:flex-row sm:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-[#C9D9EA] bg-[#EAF1F8] px-2.5 py-0.5 text-[10px] font-bold text-[#315780]">
                      {k.nama_periode}
                    </span>
                    <Badge tone={k.status_db === "dikonversi" ? "green" : k.status_db === "ditolak" ? "red" : "amber"}>
                      {k.status}
                    </Badge>
                    {k.status_db === "dikonversi" && (
                      <Badge tone={k.nilai_tuntas ? "green" : "amber"}>
                        {k.nilai_tuntas ? "Nilai Akhir Tuntas" : "Nilai Akhir Belum Tuntas"}
                      </Badge>
                    )}
                  </div>
                  <p className="mt-2 text-sm font-extrabold text-black">{k.nama_mitra}</p>
                  <p className="mt-0.5 text-[11px] text-[#4A5568]">
                    Posisi: <b>{k.posisi}</b>{k.dosen ? ` · Dosen: ${k.dosen}` : ""} · Diajukan {k.tgl_pengajuan_fmt}
                  </p>
                </div>
                {k.file_surat_konversi && (
                  <GhostBtn
                    onClick={() =>
                      openDocumentViewer(
                        `/api/konversi/${k.id}/download?type=surat`,
                        `Surat Konversi - ${k.nama_mitra}.pdf`
                      )
                    }
                  >
                    <Eye size={13} /> Lihat Surat
                  </GhostBtn>
                )}
              </div>
            ))}
          </div>
        </Panel>
      )}
    </>
  );
}
