"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Eye,
  FileText,
  GraduationCap,
  Megaphone,
  RefreshCw,
  Repeat2,
  ScrollText,
  ShieldCheck,
  UserCheck,
  UserCircle2,
} from "lucide-react";
import { Pill } from "@/components/mhs-ui";
import { apiFetch } from "@/lib/api";
import { buildViewerUrl } from "@/lib/viewer";

interface MahasiswaDashboardSummary {
  profil: {
    nama_lengkap: string;
    npm: string;
    kelas: string | null;
    email: string;
    foto_profil: string | null;
  };
  akademik: {
    ipk: number;
    semester: number;
    sedang_cuti: boolean;
    memiliki_nilai_e: boolean;
    jumlah_magang_terpakai: number;
    maks_kuota: number;
    sisa_kuota: number;
    is_filled: boolean;
    status_verifikasi: "belum_diisi" | "menunggu_verifikasi" | "terverifikasi" | "revisi" | "ditolak";
    catatan_admin: string | null;
    eligible_konversi: boolean;
    alasan_tidak_eligible: string[];
  };
  periode: {
    id_periode: number;
    nama_periode: string;
    tgl_pembukaan_fmt: string;
    tgl_penutupan_fmt: string;
    batas_pengajuan_konversi_fmt: string;
    batas_pengajuan_konversi: string;
    is_aktif: boolean;
    status_konversi: "otomatis" | "buka" | "tutup";
    konversi_terbuka: boolean;
    alasan_konversi_tutup: string | null;
    sisa_hari_konversi: number | null;
  } | null;
  surat: {
    total: number;
    disetujui: number;
    menunggu: number;
    perlu_perbaikan: number;
    ditolak: number;
    terbaru: Array<{
      id_pengajuan_surat: number;
      nama_perusahaan: string;
      posisi_magang: string;
      durasi_magang: number;
      status: string;
      nomor_surat: string | null;
      tgl_pengajuan_fmt: string;
      has_file: boolean;
      alasan_penolakan: string | null;
    }>;
  };
  konversi: {
    total: number;
    dikonversi: number;
    diproses: number;
    ditolak: number;
    total_sks_dikonversi: number;
    terbaru: Array<{
      id_konversi: number;
      nama_mitra: string;
      posisi_magang: string;
      durasi_program: string;
      status: string;
      nomor_surat: string | null;
      tgl_pengajuan_fmt: string;
      total_sks: number;
      has_surat: boolean;
      has_surat_ttd: boolean;
    }>;
    aktif: {
      id_konversi: number;
      nama_mitra: string;
      posisi_magang: string;
      durasi_program: string;
      status: string;
      nomor_surat: string | null;
      tgl_pengajuan_fmt: string;
      alasan_penolakan: string | null;
      has_surat: boolean;
      has_surat_ttd: boolean;
      dosen_nama: string | null;
      dosen_nip: string | null;
      matkul: Array<{ kode_mk: string | null; nama_mk: string; sks: number }>;
    } | null;
  };
  logbook: {
    total: number;
    disetujui: number;
    menunggu_review: number;
    revisi: number;
    last_upload_fmt: string | null;
  };
  laporan: {
    exists: boolean;
    judul_laporan: string | null;
    status: string | null;
    has_signed: boolean;
    catatan_revisi: string | null;
    tgl_unggah_fmt: string | null;
  };
  nilai: {
    exists: boolean;
    status: string | null;
    nilai_akhir: number | null;
    nilai_koreksi: number | null;
    predikat: string | null;
    tgl_publikasi_fmt: string | null;
    catatan_admin: string | null;
  };
  pengumuman: Array<{
    id_pengumuman: number;
    judul: string;
    kategori: string;
    prioritas: string;
    tgl_terbit_fmt: string;
    batas_waktu_fmt: string | null;
    ringkasan: string;
  }>;
  next_action: {
    title: string;
    description: string;
    ctaLabel: string;
    href: string;
    tone: "info" | "warning" | "success";
  };
}

function StatusBadge({ status }: { status: string | null }) {
  const s = (status ?? "").toLowerCase();
  const map: Record<string, { label: string; cls: string }> = {
    disetujui: { label: "Disetujui", cls: "border-[#BFE3CC] bg-[#E8F5EE] text-[#2F855A]" },
    dikonversi: { label: "Dikonversi", cls: "border-[#BFE3CC] bg-[#E8F5EE] text-[#2F855A]" },
    dipublikasikan: { label: "Dipublikasikan", cls: "border-[#BFE3CC] bg-[#E8F5EE] text-[#2F855A]" },
    menunggu: { label: "Menunggu", cls: "border-[#F5D9A6] bg-[#FFF5DF] text-[#B7791F]" },
    menunggu_review: { label: "Menunggu Review", cls: "border-[#F5D9A6] bg-[#FFF5DF] text-[#B7791F]" },
    menunggu_verifikasi: { label: "Verifikasi Admin", cls: "border-[#F5D9A6] bg-[#FFF5DF] text-[#B7791F]" },
    diproses: { label: "Diproses", cls: "border-[#C9D9EA] bg-[#EAF1F8] text-[#315780]" },
    draft: { label: "Draft", cls: "border-[#DCE5EF] bg-[#F5F7FA] text-[#4A5568]" },
    perlu_perbaikan: { label: "Perlu Perbaikan", cls: "border-[#F7C5C5] bg-[#FCEAEA] text-[#C53030]" },
    revisi: { label: "Perlu Revisi", cls: "border-[#F7C5C5] bg-[#FCEAEA] text-[#C53030]" },
    ditolak: { label: "Ditolak", cls: "border-[#F7C5C5] bg-[#FCEAEA] text-[#C53030]" },
  };
  const cfg = map[s] ?? { label: status || "-", cls: "border-[#DCE5EF] bg-[#F5F7FA] text-[#4A5568]" };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

function formatNilaiLabel(nilai: MahasiswaDashboardSummary["nilai"]): string {
  if (!nilai.exists) return "Belum Diinput";
  if (nilai.status === "dipublikasikan") return `Nilai Akhir: ${nilai.nilai_koreksi ?? nilai.nilai_akhir} (${nilai.predikat ?? "-"})`;
  if (nilai.status === "disetujui") return "Disetujui Admin";
  if (nilai.status === "menunggu_verifikasi") return "Menunggu Verifikasi";
  if (nilai.status === "revisi") return "Perlu Revisi";
  return "Draft Tersimpan";
}

function formatLaporanChip(lap: MahasiswaDashboardSummary["laporan"]): string {
  if (!lap.exists) return "Laporan: Belum diunggah";
  if (lap.status === "disetujui" && lap.has_signed) return "Laporan: Disetujui & TTD";
  if (lap.status === "disetujui") return "Laporan: Menunggu berkas TTD";
  if (lap.status === "revisi") return "Laporan: Perlu revisi";
  return "Laporan: Menunggu review";
}

export default function MahasiswaDashboardPage() {
  const [summary, setSummary] = useState<MahasiswaDashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"surat" | "konversi">("surat");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch<{ summary: MahasiswaDashboardSummary }>("/api/dashboard/mahasiswa");
      setSummary(res.summary);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat dashboard mahasiswa.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-44 animate-pulse rounded-2xl bg-[#263B5B]/20" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-40 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
          <div className="h-64 animate-pulse rounded-2xl bg-white" />
          <div className="h-64 animate-pulse rounded-2xl bg-white" />
        </div>
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div className="rounded-2xl border border-[#F7C5C5] bg-white p-8 text-center">
        <AlertCircle size={32} className="mx-auto text-[#C53030]" />
        <h1 className="mt-3 text-lg font-extrabold text-black">Gagal Memuat Dashboard</h1>
        <p className="mt-1 text-xs text-[#718096]">{error || "Terjadi kesalahan saat mengambil ringkasan magang Anda."}</p>
        <button
          type="button"
          onClick={loadDashboard}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#315780] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#263B5B]"
        >
          <RefreshCw size={14} /> Muat Ulang
        </button>
      </div>
    );
  }

  const { profil, akademik, periode, surat, konversi, logbook, laporan, nilai, pengumuman } =
    summary;

  const sisaHariBadge = (() => {
    if (!periode) return null;
    if (!periode.konversi_terbuka) return { text: "Ditutup", cls: "bg-[#FCEAEA] text-[#C53030]" };
    if (periode.status_konversi === "buka" && (periode.sisa_hari_konversi === null || periode.sisa_hari_konversi < 0)) {
      return { text: "Dibuka", cls: "bg-[#E8F5EE] text-[#2F855A]" };
    }
    if (periode.sisa_hari_konversi === null) return null;
    if (periode.sisa_hari_konversi === 0) return { text: "Hari Terakhir", cls: "bg-[#FFF5DF] text-[#B7791F]" };
    return { text: `Sisa ${periode.sisa_hari_konversi} hari`, cls: "bg-[#EAF1F8] text-[#315780]" };
  })();

  return (
    <div className="space-y-7">
      {/* HERO BANNER */}
      <section className="rounded-2xl bg-[#263B5B] px-6 py-6 text-white shadow-[0_8px_24px_rgba(38,59,91,0.16)] sm:px-7">
        <div>
          <p className="text-xs font-medium text-white/80">
            Dashboard Mahasiswa · Universitas Gunadarma{periode ? ` · ${periode.nama_periode}` : ""}
          </p>
          <h1 className="font-editorial mt-2 text-2xl font-semibold leading-snug sm:text-[30px]">
            Selamat Datang, {profil.nama_lengkap}!
          </h1>
          <p className="mt-1.5 text-xs text-white/80 tabular-nums">
            NPM {profil.npm} · Kelas {profil.kelas || "-"} · Program Studi Sistem Informasi
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2.5 text-[11px]">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 font-semibold text-white/90">
              <CheckCircle2 size={13} /> Surat Disetujui: {surat.disetujui}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 font-semibold text-white/90">
              <GraduationCap size={13} /> Sisa Kuota Magang: {akademik.sisa_kuota} dari {akademik.maks_kuota}
            </span>
          </div>
        </div>
      </section>

      {/* 4 KARTU STATISTIK RINGKAS */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* KPI 1: Surat Rekomendasi */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#E4EAF1] bg-white p-5 shadow-[3px_3px_0_rgba(38,59,91,0.12)]">
          <div>
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF1F8] text-[#315780]">
                <FileText size={17} />
              </span>
            </div>
            <p className="mt-4 text-3xl font-extrabold tabular-nums text-black">{surat.total}</p>
            <p className="mt-1 text-xs font-bold text-[#263B5B]">Pengajuan Surat Rekomendasi</p>
            <div className="mt-3 flex flex-wrap gap-1.5 text-[10px] font-semibold">
              <span className="rounded-md bg-[#E8F5EE] px-2 py-0.5 text-[#2F855A]">{surat.disetujui} disetujui</span>
              <span className="rounded-md bg-[#FFF5DF] px-2 py-0.5 text-[#B7791F]">{surat.menunggu} menunggu</span>
              {(surat.perlu_perbaikan > 0 || surat.ditolak > 0) && (
                <span className="rounded-md bg-[#FCEAEA] px-2 py-0.5 text-[#C53030]">
                  {surat.perlu_perbaikan + surat.ditolak} revisi/ditolak
                </span>
              )}
            </div>
          </div>
          <Link
            href="/mahasiswa/surat-rekomendasi"
            className="mt-4 flex items-center justify-between border-t border-[#E4EAF1] pt-3 text-[11px] font-bold text-[#315780] hover:underline"
          >
            Kelola Surat Rekomendasi <ArrowRight size={13} />
          </Link>
        </div>

        {/* KPI 2: Konversi Magang */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#E4EAF1] bg-white p-5 shadow-[3px_3px_0_rgba(38,59,91,0.12)]">
          <div>
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF1F8] text-[#315780]">
                <Repeat2 size={17} />
              </span>
              {konversi.total_sks_dikonversi > 0 && (
                <span className="rounded-full border border-[#BFE3CC] bg-[#E8F5EE] px-2.5 py-0.5 text-[10px] font-bold text-[#2F855A]">
                  {konversi.total_sks_dikonversi} SKS Diakui
                </span>
              )}
            </div>
            <p className="mt-4 text-3xl font-extrabold tabular-nums text-black">{konversi.total}</p>
            <p className="mt-1 text-xs font-bold text-[#263B5B]">Pengajuan Konversi Magang</p>
            <div className="mt-3 flex flex-wrap gap-1.5 text-[10px] font-semibold">
              <span className="rounded-md bg-[#E8F5EE] px-2 py-0.5 text-[#2F855A]">{konversi.dikonversi} dikonversi</span>
              <span className="rounded-md bg-[#EAF1F8] px-2 py-0.5 text-[#315780]">{konversi.diproses} diproses</span>
              {konversi.ditolak > 0 && (
                <span className="rounded-md bg-[#FCEAEA] px-2 py-0.5 text-[#C53030]">{konversi.ditolak} ditolak</span>
              )}
            </div>
          </div>
          <Link
            href="/mahasiswa/konversi"
            className="mt-4 flex items-center justify-between border-t border-[#E4EAF1] pt-3 text-[11px] font-bold text-[#315780] hover:underline"
          >
            Kelola Konversi SKS <ArrowRight size={13} />
          </Link>
        </div>

        {/* KPI 3: Logbook & Laporan Akhir */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#E4EAF1] bg-white p-5 shadow-[3px_3px_0_rgba(38,59,91,0.12)]">
          <div>
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF1F8] text-[#315780]">
                <BookOpen size={17} />
              </span>
            </div>
            <p className="mt-4 text-3xl font-extrabold tabular-nums text-black">{logbook.total}</p>
            <p className="mt-1 text-xs font-bold text-[#263B5B]">Logbook Diunggah</p>
            <div className="mt-3 space-y-1.5">
              <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold">
                <span className="rounded-md bg-[#E8F5EE] px-2 py-0.5 text-[#2F855A]">{logbook.disetujui} disetujui</span>
                <span className="rounded-md bg-[#FFF5DF] px-2 py-0.5 text-[#B7791F]">{logbook.menunggu_review} review</span>
                {logbook.revisi > 0 && (
                  <span className="rounded-md bg-[#FCEAEA] px-2 py-0.5 text-[#C53030]">{logbook.revisi} revisi</span>
                )}
              </div>
              <p className="text-[10px] font-semibold text-[#718096]">{formatLaporanChip(laporan)}</p>
            </div>
          </div>
          <Link
            href="/mahasiswa/logbook"
            className="mt-4 flex items-center justify-between border-t border-[#E4EAF1] pt-3 text-[11px] font-bold text-[#315780] hover:underline"
          >
            Kelola Logbook &amp; Laporan <ArrowRight size={13} />
          </Link>
        </div>

        {/* KPI 4: Kuota Magang & Nilai Akhir */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#E4EAF1] bg-white p-5 shadow-[3px_3px_0_rgba(38,59,91,0.12)]">
          <div>
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF1F8] text-[#315780]">
                <Award size={17} />
              </span>
            </div>
            <p className="mt-4 text-3xl font-extrabold tabular-nums text-black">
              {akademik.sisa_kuota}
              <span className="text-base font-bold text-[#718096]"> / {akademik.maks_kuota}</span>
            </p>
            <p className="mt-1 text-xs font-bold text-[#263B5B]">Sisa Kesempatan Magang</p>
            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[#EEF2F7]">
              <div
                className="h-full rounded-full bg-[#315780]"
                style={{ width: `${Math.min(100, (akademik.jumlah_magang_terpakai / akademik.maks_kuota) * 100)}%` }}
              />
            </div>
            <p className="mt-2.5 text-[10px] font-bold text-[#315780]">{formatNilaiLabel(nilai)}</p>
          </div>
          <Link
            href="/mahasiswa/nilai-akhir"
            className="mt-4 flex items-center justify-between border-t border-[#E4EAF1] pt-3 text-[11px] font-bold text-[#315780] hover:underline"
          >
            Lihat Nilai Akhir <ArrowRight size={13} />
          </Link>
        </div>
      </section>

      {/* BAGIAN TENGAH: MAGANG AKTIF & KELAYAKAN AKADEMIK + PERIODE */}
      <section className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        {/* Kiri: Ringkasan Magang Aktif & Mata Kuliah Konversi */}
        <div className="rounded-2xl border border-[#E4EAF1] bg-white p-6 shadow-[0_2px_10px_rgba(49,87,128,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4EAF1] pb-4">
            <div>
              <Pill>RINGKASAN MAGANG AKTIF</Pill>
              <h2 className="mt-2 text-base font-extrabold text-black">
                {konversi.aktif ? konversi.aktif.nama_mitra : "Belum Ada Pengajuan Konversi"}
              </h2>
            </div>
            {konversi.aktif && <StatusBadge status={konversi.aktif.status} />}
          </div>

          {konversi.aktif ? (
            <div className="mt-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-[#F8FAFC] p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#718096]">Posisi & Durasi</p>
                  <p className="mt-1 text-xs font-extrabold text-[#263B5B]">{konversi.aktif.posisi_magang}</p>
                  <p className="mt-0.5 text-[11px] text-[#4A5568]">{konversi.aktif.durasi_program}</p>
                  {konversi.aktif.nomor_surat && (
                    <p className="mt-1.5 text-[10px] font-semibold text-[#315780]">
                      No. Surat: {konversi.aktif.nomor_surat}
                    </p>
                  )}
                </div>

                <div className="rounded-xl bg-[#F8FAFC] p-3.5">
                  <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#718096]">
                    <UserCheck size={12} /> Dosen Pendamping
                  </p>
                  {konversi.aktif.dosen_nama ? (
                    <>
                      <p className="mt-1 text-xs font-extrabold text-[#263B5B]">{konversi.aktif.dosen_nama}</p>
                      <p className="mt-0.5 text-[11px] text-[#4A5568]">NIP: {konversi.aktif.dosen_nip || "-"}</p>
                    </>
                  ) : (
                    <p className="mt-1 text-[11px] font-semibold text-[#718096]">
                      Menunggu penetapan dosen pendamping oleh Admin Prodi.
                    </p>
                  )}
                </div>
              </div>

              {konversi.aktif.alasan_penolakan && konversi.aktif.status === "ditolak" && (
                <div className="rounded-xl border border-[#F7C5C5] bg-[#FCEAEA] p-3.5 text-xs text-[#C53030]">
                  <p className="font-bold">Alasan Penolakan Admin:</p>
                  <p className="mt-0.5">{konversi.aktif.alasan_penolakan}</p>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between">
                  <p className="text-xs font-extrabold text-[#263B5B]">Mata Kuliah Konversi Ditetapkan</p>
                  <span className="text-[11px] font-bold text-[#315780]">
                    Total: {konversi.total_sks_dikonversi} SKS
                  </span>
                </div>
                {konversi.aktif.matkul.length > 0 ? (
                  <div className="mt-2.5 divide-y divide-[#EEF2F7] rounded-xl border border-[#E4EAF1]">
                    {konversi.aktif.matkul.map((mk, idx) => (
                      <div key={`${mk.kode_mk ?? mk.nama_mk}-${idx}`} className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                        <div className="min-w-0 pr-3">
                          <span className="mr-2 rounded bg-[#EAF1F8] px-1.5 py-0.5 text-[10px] font-bold text-[#315780]">
                            {mk.kode_mk || "-"}
                          </span>
                          <span className="font-semibold text-[#263B5B]">{mk.nama_mk}</span>
                        </div>
                        <span className="shrink-0 font-extrabold text-[#1E2F4F]">{mk.sks} SKS</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 rounded-xl border border-dashed border-[#DCE5EF] px-4 py-4 text-center text-[11px] text-[#718096]">
                    Daftar mata kuliah konversi akan muncul setelah peninjauan Admin selesai.
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <Link
                  href="/mahasiswa/konversi"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#315780] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#263B5B]"
                >
                  Detail Konversi <ArrowRight size={13} />
                </Link>
                {konversi.aktif.has_surat && (
                  <a
                    href={buildViewerUrl(
                      `/api/konversi/${konversi.aktif.id_konversi}/download?type=surat`,
                      `Surat Konversi - ${konversi.aktif.nama_mitra}.pdf`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE5EF] bg-white px-4 py-2.5 text-xs font-bold text-[#315780] transition hover:bg-[#EAF1F8]"
                  >
                    <Eye size={13} /> Lihat Surat Konversi
                  </a>
                )}
              </div>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              <p className="text-xs leading-relaxed text-[#4A5568]">
                Mulai pengajuan magang Anda secara terurut agar proses penerbitan surat dan pengakuan SKS berjalan lancar:
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  { no: "1", t: "Surat Rekomendasi", d: "Ajukan surat pengantar ke mitra perusahaan tujuan." },
                  { no: "2", t: "KRS & Data Mitra", d: "Siapkan PDF KRS aktif serta detail mentor dan aktivitas." },
                  { no: "3", t: "Pengajuan Konversi", d: "Ajukan konversi SKS agar dosen pendamping ditetapkan." },
                ].map((item) => (
                  <div key={item.no} className="rounded-xl border border-[#E4EAF1] bg-[#F8FAFC] p-3.5">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#315780] text-[10px] font-extrabold text-white">
                      {item.no}
                    </span>
                    <p className="mt-2 text-xs font-extrabold text-[#263B5B]">{item.t}</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#718096]">{item.d}</p>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-2.5 pt-1">
                <Link
                  href="/mahasiswa/surat-rekomendasi"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#315780] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#263B5B]"
                >
                  Ajukan Surat Rekomendasi <ArrowRight size={13} />
                </Link>
                <Link
                  href="/mahasiswa/konversi"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE5EF] bg-white px-4 py-2.5 text-xs font-bold text-[#315780] transition hover:bg-[#EAF1F8]"
                >
                  Buka Konversi Magang
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Kanan: Kelayakan Akademik & Periode Aktif */}
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#E4EAF1] bg-white p-6 shadow-[0_2px_10px_rgba(49,87,128,0.04)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck size={18} className="text-[#315780]" />
                <h2 className="text-sm font-extrabold text-black">Kelayakan Konversi SKS</h2>
              </div>
              {!akademik.is_filled ? (
                <span className="rounded-full border border-[#DCE5EF] bg-[#F5F7FA] px-2.5 py-0.5 text-[10px] font-bold text-[#4A5568]">
                  Belum Diisi
                </span>
              ) : (
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                    akademik.status_verifikasi === "terverifikasi" && akademik.eligible_konversi
                      ? "border-[#BFE3CC] bg-[#E8F5EE] text-[#2F855A]"
                      : akademik.status_verifikasi === "revisi"
                      ? "border-[#F5D9A6] bg-[#FFF5DF] text-[#B7791F]"
                      : akademik.status_verifikasi === "ditolak" || !akademik.eligible_konversi
                      ? "border-[#F7C5C5] bg-[#FCEAEA] text-[#C53030]"
                      : "border-[#C9D9EA] bg-[#EAF1F8] text-[#315780]"
                  }`}
                >
                  {akademik.status_verifikasi === "terverifikasi" && akademik.eligible_konversi
                    ? "Terverifikasi Admin"
                    : akademik.status_verifikasi === "revisi"
                    ? "Perlu Revisi"
                    : akademik.status_verifikasi === "ditolak"
                    ? "Ditolak Admin"
                    : !akademik.eligible_konversi
                    ? "Belum Memenuhi"
                    : "Menunggu Verifikasi"}
                </span>
              )}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-[#F8FAFC] p-3">
                <p className="text-[10px] font-bold text-[#718096]">IPK Terakhir</p>
                <p className="mt-0.5 text-base font-extrabold text-[#263B5B]">
                  {akademik.is_filled ? akademik.ipk.toFixed(2) : "-"}
                </p>
                <p className="text-[10px] text-[#91A0B2]">Minimal 3.00</p>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] p-3">
                <p className="text-[10px] font-bold text-[#718096]">Semester</p>
                <p className="mt-0.5 text-base font-extrabold text-[#263B5B]">
                  {akademik.is_filled ? `Semester ${akademik.semester}` : "-"}
                </p>
                <p className="text-[10px] text-[#91A0B2]">Minimal Semester 5</p>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] p-3">
                <p className="text-[10px] font-bold text-[#718096]">Status Cuti</p>
                <p className="mt-0.5 text-xs font-extrabold text-[#263B5B]">
                  {!akademik.is_filled ? "-" : akademik.sedang_cuti ? "Sedang Cuti" : "Aktif Kuliah"}
                </p>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] p-3">
                <p className="text-[10px] font-bold text-[#718096]">Status Nilai E</p>
                <p className="mt-0.5 text-xs font-extrabold text-[#263B5B]">
                  {!akademik.is_filled ? "-" : akademik.memiliki_nilai_e ? "Ada Nilai E" : "Bersih (Tidak Ada)"}
                </p>
              </div>
            </div>

            {!akademik.is_filled ? (
              <div className="mt-3 rounded-xl border border-[#DCE5EF] bg-[#F8FAFC] p-3.5">
                <p className="text-[11px] leading-relaxed text-[#4A5568]">
                  Isi data kelayakan akademik terlebih dahulu sebelum mengajukan konversi SKS magang.
                </p>
                <Link
                  href="/mahasiswa/konversi"
                  className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-[#315780] px-3.5 py-2 text-[11px] font-bold text-white transition hover:bg-[#263B5B]"
                >
                  Lengkapi Data Akademik <ArrowRight size={12} />
                </Link>
              </div>
            ) : (
              <>
                {akademik.catatan_admin && (akademik.status_verifikasi === "revisi" || akademik.status_verifikasi === "ditolak") && (
                  <div className="mt-3 rounded-xl border border-[#F5D9A6] bg-[#FFF5DF] p-3 text-[11px] text-[#975A16]">
                    <p className="font-bold">Catatan Verifikasi Admin:</p>
                    <p className="mt-0.5">{akademik.catatan_admin}</p>
                    <Link
                      href="/mahasiswa/konversi"
                      className="mt-2 inline-flex items-center gap-1 font-bold text-[#315780] hover:underline"
                    >
                      Perbaiki di Halaman Konversi <ArrowRight size={11} />
                    </Link>
                  </div>
                )}

                {akademik.alasan_tidak_eligible.length > 0 && (
                  <ul className="mt-3 space-y-1 rounded-xl border border-[#F7C5C5] bg-[#FCEAEA] p-3 text-[11px] text-[#C53030]">
                    {akademik.alasan_tidak_eligible.map((a) => (
                      <li key={a}>• {a}</li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>

          <div className="rounded-2xl border border-[#E4EAF1] bg-white p-6 shadow-[0_2px_10px_rgba(49,87,128,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarDays size={18} className="text-[#315780]" />
                <h2 className="text-sm font-extrabold text-black">
                  Periode {periode?.nama_periode ?? "PTA 2026/2027"}
                </h2>
              </div>
              {sisaHariBadge && (
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${sisaHariBadge.cls}`}>
                  {sisaHariBadge.text}
                </span>
              )}
            </div>

            {periode ? (
              <div className="mt-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between rounded-xl bg-[#F8FAFC] px-3.5 py-2.5">
                  <span className="text-[#718096]">Pembukaan Periode</span>
                  <span className="font-bold text-[#263B5B]">{periode.tgl_pembukaan_fmt}</span>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-[#F8FAFC] px-3.5 py-2.5">
                  <span className="text-[#718096]">Penutupan Periode</span>
                  <span className="font-bold text-[#263B5B]">{periode.tgl_penutupan_fmt}</span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-[#F5D9A6] bg-[#FFFBEB] px-3.5 py-2.5">
                  <span className="font-semibold text-[#975A16]">Batas Pengajuan Konversi</span>
                  <span className="font-extrabold text-[#975A16]">{periode.batas_pengajuan_konversi_fmt}</span>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-xs text-[#718096]">Belum ada periode magang aktif yang ditetapkan admin.</p>
            )}
          </div>
        </div>
      </section>

      {/* BAGIAN BAWAH: RIWAYAT PENGAJUAN + PENGUMUMAN & AKSES CEPAT */}
      <section className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        {/* Kiri: Riwayat Pengajuan Terbaru */}
        <div className="rounded-2xl border border-[#E4EAF1] bg-white p-6 shadow-[0_2px_10px_rgba(49,87,128,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4EAF1] pb-4">
            <div>
              <h2 className="text-base font-extrabold text-black">Riwayat Pengajuan Terbaru</h2>
              <p className="mt-0.5 text-[11px] text-[#718096]">
                Pantau status pengajuan surat rekomendasi dan konversi terbaru Anda.
              </p>
            </div>
            <div className="inline-flex rounded-xl bg-[#F5F7FA] p-1 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setTab("surat")}
                className={`rounded-lg px-3 py-1.5 transition ${
                  tab === "surat" ? "bg-white text-[#263B5B] shadow-sm" : "text-[#718096] hover:text-[#263B5B]"
                }`}
              >
                Surat Rekomendasi ({surat.total})
              </button>
              <button
                type="button"
                onClick={() => setTab("konversi")}
                className={`rounded-lg px-3 py-1.5 transition ${
                  tab === "konversi" ? "bg-white text-[#263B5B] shadow-sm" : "text-[#718096] hover:text-[#263B5B]"
                }`}
              >
                Konversi ({konversi.total})
              </button>
            </div>
          </div>

          {tab === "surat" ? (
            surat.terbaru.length === 0 ? (
              <div className="py-10 text-center">
                <FileText size={28} className="mx-auto text-[#A8B4C2]" />
                <p className="mt-2.5 text-xs font-bold text-[#263B5B]">Belum Ada Pengajuan Surat Rekomendasi</p>
                <p className="mt-1 text-[11px] text-[#718096]">
                  Anda dapat mengajukan surat rekomendasi untuk melamar magang ke perusahaan mitra.
                </p>
                <Link
                  href="/mahasiswa/surat-rekomendasi"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#315780] px-4 py-2 text-xs font-bold text-white hover:bg-[#263B5B]"
                >
                  Buat Pengajuan Surat <ArrowRight size={13} />
                </Link>
              </div>
            ) : (
              <div className="mt-4 divide-y divide-[#EEF2F7]">
                {surat.terbaru.map((s) => (
                  <div key={s.id_pengajuan_surat} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-[#263B5B]">{s.nama_perusahaan}</p>
                      <p className="mt-0.5 text-[11px] text-[#4A5568]">
                        {s.posisi_magang} · {s.durasi_magang} bulan · {s.tgl_pengajuan_fmt}
                      </p>
                      {s.nomor_surat && (
                        <p className="mt-0.5 text-[10px] font-semibold text-[#315780]">No. {s.nomor_surat}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={s.status} />
                      {s.has_file && (
                        <a
                          href={buildViewerUrl(
                            `/api/surat/${s.id_pengajuan_surat}/download`,
                            `Surat Rekomendasi - ${s.nama_perusahaan}.pdf`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Lihat Surat Rekomendasi PDF"
                          className="inline-flex items-center gap-1 rounded-lg border border-[#DCE5EF] px-2.5 py-1 text-[10px] font-bold text-[#315780] hover:bg-[#EAF1F8]"
                        >
                          <Eye size={12} /> PDF
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : konversi.terbaru.length === 0 ? (
            <div className="py-10 text-center">
              <Repeat2 size={28} className="mx-auto text-[#A8B4C2]" />
              <p className="mt-2.5 text-xs font-bold text-[#263B5B]">Belum Ada Pengajuan Konversi</p>
              <p className="mt-1 text-[11px] text-[#718096]">
                Setelah diterima magang, ajukan konversi SKS beserta KRS semester berjalan.
              </p>
              <Link
                href="/mahasiswa/konversi"
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#315780] px-4 py-2 text-xs font-bold text-white hover:bg-[#263B5B]"
              >
                Ajukan Konversi <ArrowRight size={13} />
              </Link>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-[#EEF2F7]">
              {konversi.terbaru.map((k) => (
                <div key={k.id_konversi} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-extrabold text-[#263B5B]">{k.nama_mitra}</p>
                    <p className="mt-0.5 text-[11px] text-[#4A5568]">
                      {k.posisi_magang} · {k.durasi_program} · {k.tgl_pengajuan_fmt}
                    </p>
                    {k.total_sks > 0 && (
                      <p className="mt-0.5 text-[10px] font-semibold text-[#2F855A]">
                        {k.total_sks} SKS ditetapkan
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={k.status} />
                    {k.has_surat && (
                      <a
                        href={buildViewerUrl(
                          `/api/konversi/${k.id_konversi}/download?type=surat`,
                          `Surat Konversi - ${k.nama_mitra}.pdf`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Lihat Surat Konversi PDF"
                        className="inline-flex items-center gap-1 rounded-lg border border-[#DCE5EF] px-2.5 py-1 text-[10px] font-bold text-[#315780] hover:bg-[#EAF1F8]"
                      >
                        <Eye size={12} /> PDF
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Kanan: Pengumuman Terbaru & Akses Cepat */}
        <div className="space-y-6">
          <div className="rounded-2xl border border-[#E4EAF1] bg-white p-6 shadow-[0_2px_10px_rgba(49,87,128,0.04)]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Megaphone size={17} className="text-[#315780]" />
                <h2 className="text-sm font-extrabold text-black">Pengumuman Prodi</h2>
              </div>
              <Link href="/mahasiswa/pengumuman" className="text-[11px] font-bold text-[#315780] hover:underline">
                Lihat semua
              </Link>
            </div>
            {pengumuman.length === 0 ? (
              <p className="mt-4 text-xs text-[#718096]">Belum ada pengumuman aktif saat ini.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {pengumuman.map((p) => (
                  <Link
                    key={p.id_pengumuman}
                    href="/mahasiswa/pengumuman"
                    className="block rounded-xl border border-[#EEF2F7] bg-[#F8FAFC] p-3 transition hover:border-[#C9D9EA] hover:bg-[#F3F8FD]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded px-2 py-0.5 text-[9px] font-bold uppercase ${
                          p.prioritas === "penting"
                            ? "bg-[#FCEAEA] text-[#C53030]"
                            : "bg-[#EAF1F8] text-[#315780]"
                        }`}
                      >
                        {p.prioritas === "penting" ? "Penting" : p.kategori}
                      </span>
                      <span className="text-[10px] text-[#91A0B2]">{p.tgl_terbit_fmt}</span>
                    </div>
                    <p className="mt-1.5 line-clamp-1 text-xs font-extrabold text-[#263B5B]">{p.judul}</p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-[#718096]">{p.ringkasan}</p>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#E4EAF1] bg-white p-6 shadow-[0_2px_10px_rgba(49,87,128,0.04)]">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#718096]">Akses Cepat Layanan</p>
            <div className="mt-3.5 grid grid-cols-2 gap-3">
              {[
                { t: "Ajukan Surat", href: "/mahasiswa/surat-rekomendasi", icon: FileText },
                { t: "Ajukan Konversi", href: "/mahasiswa/konversi", icon: Repeat2 },
                { t: "Logbook & Laporan", href: "/mahasiswa/laporan-akhir", icon: ScrollText },
                { t: "Profil Saya", href: "/mahasiswa/profil", icon: UserCircle2 },
              ].map(({ t, href, icon: I }) => (
                <Link
                  key={t}
                  href={href}
                  className="flex items-center gap-2.5 rounded-xl border border-[#E4EAF1] bg-[#F8FAFC] p-3 text-xs font-extrabold text-[#263B5B] transition hover:border-[#B8C9DC] hover:bg-[#EAF1F8]"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[#315780] shadow-sm">
                    <I size={14} />
                  </span>
                  <span className="truncate">{t}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
