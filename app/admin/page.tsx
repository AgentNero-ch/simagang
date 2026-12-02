
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileText,
  GraduationCap,
  ListChecks,
  Pin,
  Users,
  XCircle,
  Clock,
} from "lucide-react";
import { Pill } from "@/components/adm-ui";
import { useAdminStatus, useDosen, usePengumuman } from "@/lib/admin-store";

const norm = (s: string) => s.trim().toLowerCase();

export default function AdminDashboard() {
  const { surat, konversi, nilai: nilaiList } = useAdminStatus();
  const { dosen } = useDosen();
  const [pengumuman] = usePengumuman();
  const [time, setTime] = useState("");

  useEffect(() => {
    const tick = () =>
      setTime(new Date().toLocaleTimeString("id-ID"));

    tick();
    const t = setInterval(tick, 5000);

    return () => clearInterval(t);
  }, [surat, konversi, dosen, pengumuman]);

  // Statistik antrean
  const suratMenunggu = surat.filter(
    (s) => s.status === "Menunggu"
  ).length;

  const konversiProses = konversi.filter(
    (k) => k.status === "Diproses"
  ).length;

  const nilaiBelum = nilaiList.filter(
    (n) => !n.sent
  ).length;

  const antrean =
    suratMenunggu + konversiProses + nilaiBelum;

  // Mengambil seluruh nama mahasiswa
  const semuaNama = new Set(
    [...surat, ...konversi, ...nilaiList].map(
      (x) => norm(x.nama)
    )
  );

  // Mahasiswa yang sudah menyelesaikan seluruh tahap
  const suratSelesai = new Set(
    surat
      .filter((s) => s.status === "Disetujui")
      .map((x) => norm(x.nama))
  );

  const konversiSelesai = new Set(
    konversi
      .filter((k) => k.status === "Dikonversi")
      .map((x) => norm(x.nama))
  );

  const nilaiSelesai = new Set(
    nilaiList
      .filter((n) => n.sent)
      .map((x) => norm(x.nama))
  );

  const mahasiswaSelesai = [...semuaNama].filter(
    (nama) =>
      suratSelesai.has(nama) &&
      konversiSelesai.has(nama) &&
      nilaiSelesai.has(nama)
  );

  // Mahasiswa dengan pengajuan ditolak
  // Menggunakan status "Ditolak" pada data surat/konversi
  const mahasiswaDitolak = new Set(
    [
      ...surat
        .filter((s) => s.status === "Ditolak")
        .map((x) => norm(x.nama)),
      ...konversi
        .filter((k) => k.status === "Ditolak")
        .map((x) => norm(x.nama)),
    ]
  );

  // Mahasiswa yang masih dalam proses
  const mahasiswaProses = [...semuaNama].filter(
    (nama) =>
      !mahasiswaSelesai.includes(nama) &&
      !mahasiswaDitolak.has(nama)
  );

  // Statistik utama dashboard
  const selesai = [
    {
      t: "Mahasiswa Selesai Magang",
      v: mahasiswaSelesai.length,
      sub: "Telah menyelesaikan seluruh tahap konversi",
      icon: GraduationCap,
      bar: "bg-[#2F855A]",
      href: "/admin/rekapitulasi?status=selesai",
      color: "text-[#2F855A]",
      bg: "bg-[#E8F5EE]",
    },
    {
      t: "Pengajuan Ditolak",
      v: mahasiswaDitolak.size,
      sub: "Mahasiswa dengan pengajuan yang ditolak",
      icon: XCircle,
      bar: "bg-[#DC5555]",
      href: "/admin/rekapitulasi?status=ditolak",
      color: "text-[#DC5555]",
      bg: "bg-[#FCEAEA]",
    },
    {
      t: "Mahasiswa Dalam Proses Magang",
      v: mahasiswaProses.length,
      sub: "Mahasiswa yang masih menjalani proses magang",
      icon: Clock,
      bar: "bg-[#C98A1B]",
      href: "/admin/rekapitulasi?status=proses",
      color: "text-[#C98A1B]",
      bg: "bg-[#FFF5DF]",
    },
  ];

  // Statistik tugas admin
  const stats = [
    {
      v: suratMenunggu,
      t: "Surat Menunggu Validasi",
      d: "Permohonan surat rekomendasi",
      href: "/admin/surat",
      icon: FileText,
    },
    {
      v: konversiProses,
      t: "Konversi Perlu Ditinjau",
      d: "Penetapan dosen & syarat konversi",
      href: "/admin/konversi",
      icon: CheckCircle2,
    },
    {
      v: nilaiBelum,
      t: "Mahasiswa Belum Input Nilai",
      d: "Evaluasi nilai akhir magang",
      href: "/admin/nilai-akhir",
      icon: ListChecks,
    },
    {
      v: pengumuman.length,
      t: "Pengumuman Aktif",
      d: "Papan informasi & batas waktu",
      href: "/admin/pengumuman",
      icon: Pin,
    },
  ];

  const quick = [
    {
      t: "Validasi Surat",
      href: "/admin/surat",
      icon: FileText,
    },
    {
      t: "Peninjauan Konversi",
      href: "/admin/konversi",
      icon: CheckCircle2,
    },
    {
      t: "Logbook Mahasiswa",
      href: "/admin/logbook",
      icon: BookOpen,
    },
    {
      t: "Kelola Dosen",
      href: "/admin/dosen",
      icon: Users,
    },
  ];

  return (
    <>
      {/* Header */}
      <div className="rounded-2xl bg-[#263B5B] px-7 py-6 text-white">
        <p className="text-xs font-medium text-white/80">
          Admin Console · Universitas Gunadarma
        </p>

        <h1 className="font-editorial mt-2 text-2xl font-semibold sm:text-[30px]">
          Selamat Datang, Admin!
        </h1>

        <p className="mt-1.5 text-sm text-white/80">
          Terdapat {antrean} antrean permohonan mahasiswa
          yang memerlukan verifikasi tim admin prodi.
        </p>
      </div>

      {/* Statistik Mahasiswa */}
      <div className="mt-12 flex flex-wrap items-end justify-between gap-3">
        <div>
          <Pill>Rekapitulasi Mahasiswa</Pill>

          <h2 className="font-editorial mt-2 text-2xl font-semibold text-black">
            Status Kegiatan Magang Mahasiswa
          </h2>

          <p className="mt-1 text-xs text-[#718096]">
            Ringkasan mahasiswa berdasarkan status penyelesaian
            kegiatan magang dan proses konversi.
          </p>
        </div>

        <p className="text-xs font-medium tabular-nums text-[#718096]">
          Diperbarui {time || "--:--:--"}
        </p>
      </div>

      {/* Kartu Statistik yang Bisa Diklik */}
      <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {selesai.map(({ t, v, sub, icon: I, bar, href, color, bg }) => (
          <Link
            key={t}
            href={href}
            className="group rounded-xl border border-[#E4EAF1] bg-white p-5 transition-all duration-200 hover:-translate-y-1 hover:border-[#B8C9DC] hover:shadow-lg"
          >
            <div className="flex items-center justify-between">
              <span
                className={`flex h-10 w-10 items-center justify-center rounded-xl ${bg} ${color}`}
              >
                <I size={19} />
              </span>

              <ArrowRight
                size={17}
                className="text-[#A0AEC0] transition-transform group-hover:translate-x-1 group-hover:text-[#263B5B]"
              />
            </div>

            <p className="mt-5 text-4xl font-extrabold text-black">
              {v}
            </p>

            <p className="mt-2 text-sm font-bold text-[#263B5B]">
              {t}
            </p>

            <p className="mt-1 text-[11px] text-[#91A0B2]">
              {sub}
            </p>

            <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-[#EEF2F7]">
              <div
                className={`h-full rounded-full transition-all duration-500 ${bar}`}
                style={{
                  width: `${
                    semuaNama.size
                      ? Math.min(
                          (v / semuaNama.size) * 100,
                          100
                        )
                      : 0
                  }%`,
                }}
              />
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[#E4EAF1] pt-3">
              <span className="text-[10px] font-semibold text-[#718096]">
                Lihat rekapitulasi mahasiswa
              </span>

              <span className="text-[10px] font-bold text-[#315780] group-hover:underline">
                Lihat Data
              </span>
            </div>
          </Link>
        ))}
      </div>

      {/* Statistik Antrean */}
      <div className="mt-8">
        <Pill>Ringkasan Antrean</Pill>
      </div>

      <h2 className="font-editorial mt-2 text-2xl font-semibold text-black">
        Ringkasan Antrean &amp; Tugas Admin
      </h2>

      <p className="mt-1.5 text-xs text-[#718096]">
        Pantau seluruh pengajuan mahasiswa dan ambil
        tindakan secara tepat waktu.
      </p>

      <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {stats.map(({ v, t, d, href, icon: I }) => (
          <div
            key={t}
            className="rounded-xl border border-[#E4EAF1] bg-white p-5 shadow-[3px_3px_0_rgba(38,59,91,0.18)]"
          >
            <div className="flex items-start justify-between">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E4ECF5] text-[#315780]">
                <I size={15} />
              </span>
            </div>

            <p className="mt-3 text-3xl font-extrabold tabular-nums text-black">
              {v}
            </p>

            <p className="mt-2 text-xs font-bold text-[#263B5B]">
              {t}
            </p>

            <p className="text-[11px] text-[#91A0B2]">
              {d}
            </p>

            <Link
              href={href}
              className="mt-4 flex items-center justify-between border-t border-[#E4EAF1] pt-3 text-[11px] font-semibold text-black hover:text-[#315780]"
            >
              Lihat rincian
              <ArrowRight size={14} />
            </Link>
          </div>
        ))}
      </div>

      {/* Akses Cepat */}
      <p className="mb-4 mt-12 text-[11px] font-semibold tracking-wider text-[#718096]">
        AKSES CEPAT PENGELOLAAN
      </p>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {quick.map(({ t, href, icon: I }) => (
          <Link
            key={t}
            href={href}
            className="flex flex-col items-center gap-3 rounded-xl border border-[#E4EAF1] bg-white px-4 py-5 text-center transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E4ECF5] text-[#315780]">
              <I size={15} />
            </span>

            <span className="text-xs font-extrabold text-black">
              {t}
            </span>
          </Link>
        ))}
      </div>
    </>
  );
}
