
"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  GraduationCap,
  Search,
  XCircle,
  Users,
} from "lucide-react";

import { Pill } from "@/components/adm-ui";
import { useAdminStatus } from "@/lib/admin-store";

type StatusKategori = "selesai" | "ditolak" | "proses";

const norm = (s: string) => s.trim().toLowerCase();
const predikat = (n: number) => (n >= 85 ? "A" : n >= 70 ? "B" : n >= 55 ? "C" : n >= 40 ? "D" : "E");

function RekapitulasiContent() {
  const searchParams = useSearchParams();
  const status = (searchParams.get("status") || "proses") as StatusKategori;

  const { surat, konversi, nilai: nilaiList } = useAdminStatus();

  // Menggabungkan semua mahasiswa
  const mahasiswaMap = useMemo(() => {
    const data = new Map<string, {
      nama: string;
      surat: string;
      konversi: string;
      nilai: string;
      nilaiSelesai: boolean;
      status: StatusKategori;
    }>();

    const getMahasiswa = (nama: string) => {
      const key = norm(nama);

      if (!data.has(key)) {
        data.set(key, {
          nama,
          surat: "Belum Mengajukan",
          konversi: "Belum Diproses",
          nilai: "Belum Input",
          nilaiSelesai: false,
          status: "proses",
        });
      }

      return data.get(key)!;
    };

    const suratRank: Record<string, number> = {
      Disetujui: 3,
      Menunggu: 2,
      "Perlu Perbaikan": 2,
      Ditolak: 1,
    };
    surat.forEach((s) => {
      const m = getMahasiswa(s.nama);
      if ((suratRank[s.status] ?? 0) >= (suratRank[m.surat] ?? 0)) {
        m.surat = s.status;
      }
    });

    const konvRank: Record<string, number> = {
      Dikonversi: 3,
      Diproses: 2,
      Ditolak: 1,
    };
    konversi.forEach((k) => {
      const m = getMahasiswa(k.nama);
      if ((konvRank[k.status] ?? 0) >= (konvRank[m.konversi] ?? 0)) {
        m.konversi = k.status;
      }
    });

    nilaiList.forEach((n) => {
      const m = getMahasiswa(n.nama);
      m.nilaiSelesai = Boolean(n.sent);
      const num = Number(n.nilai);
      m.nilai = n.sent
        ? !Number.isNaN(num) && n.nilai !== "-"
          ? `${n.nilai} (${predikat(num)})`
          : "Selesai"
        : "Belum Input";
    });

    // Menentukan kategori mahasiswa
    data.forEach((m) => {
      const ditolak =
        m.surat === "Ditolak" ||
        m.konversi === "Ditolak";

      const selesai =
        m.surat === "Disetujui" &&
        m.konversi === "Dikonversi" &&
        m.nilaiSelesai;

      if (ditolak) {
        m.status = "ditolak";
      } else if (selesai) {
        m.status = "selesai";
      } else {
        m.status = "proses";
      }
    });

    return Array.from(data.values());
  }, [surat, konversi, nilaiList]);

  // Filter kategori
  const mahasiswa = mahasiswaMap.filter(
    (m) => m.status === status
  );

  const kategori = {
    selesai: {
      judul: "Mahasiswa Selesai Magang",
      deskripsi:
        "Daftar mahasiswa yang telah menyelesaikan seluruh tahapan kegiatan magang dan konversi.",
      icon: GraduationCap,
      color: "text-[#2F855A]",
      bg: "bg-[#E8F5EE]",
      label: "Selesai Magang",
    },
    ditolak: {
      judul: "Pengajuan Ditolak",
      deskripsi:
        "Daftar mahasiswa yang memiliki pengajuan surat rekomendasi atau konversi yang ditolak.",
      icon: XCircle,
      color: "text-[#DC5555]",
      bg: "bg-[#FCEAEA]",
      label: "Pengajuan Ditolak",
    },
    proses: {
      judul: "Mahasiswa Dalam Proses Magang",
      deskripsi:
        "Daftar mahasiswa yang masih menjalani proses kegiatan magang atau tahapan konversi.",
      icon: Clock,
      color: "text-[#C98A1B]",
      bg: "bg-[#FFF5DF]",
      label: "Dalam Proses",
    },
  };

  const current =
    kategori[status] || kategori.proses;

  const Icon = current.icon;

  const total = mahasiswa.length;

  // Format tanggal ekspor
  const tanggal = new Date().toLocaleDateString("id-ID");

  // Ekspor CSV
  const exportCSV = () => {
    const rows = [
      ["No", "Nama Mahasiswa", "Status Surat", "Status Konversi", "Status Nilai", "Kategori"],
      ...mahasiswa.map((m, i) => [
        String(i + 1),
        m.nama,
        m.surat,
        m.konversi,
        m.nilai,
        current.label,
      ]),
    ];

    const csv = rows
      .map((row) =>
        row.map((cell) =>
          `"${String(cell).replace(/"/g, '""')}"`
        ).join(";")
      )
      .join("\n");

    const blob = new Blob(
      ["\uFEFF" + csv],
      { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");

    a.href = url;
    a.download = `rekapitulasi-${status}-${tanggal}.csv`;
    a.click();

    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-7">

      {/* Header */}
      <div>
        <Link
          href="/admin"
          className="mb-5 inline-flex items-center gap-2 text-xs font-semibold text-[#718096] hover:text-[#263B5B]"
        >
          <ArrowLeft size={15} />
          Kembali ke Dashboard
        </Link>

        <div className="rounded-2xl bg-[#263B5B] px-7 py-7 text-white">
          <p className="text-xs font-medium text-white/80">
            Admin Console · Rekapitulasi Mahasiswa
          </p>

          <div className="mt-5 flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15">
              <Icon size={25} />
            </div>

            <div>
              <h1 className="font-editorial text-2xl font-semibold">
                {current.judul}
              </h1>

              <p className="mt-1 text-xs text-white/75">
                Rekapitulasi data mahasiswa Universitas Gunadarma
              </p>
            </div>
          </div>

          <p className="mt-5 max-w-2xl text-xs leading-relaxed text-white/80">
            {current.deskripsi}
          </p>
        </div>
      </div>

      {/* Statistik */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

        <div className="rounded-xl border border-[#E4EAF1] bg-white p-5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#718096]">
            <Users size={16} />
            Total Mahasiswa
          </div>

          <p className="mt-3 text-3xl font-extrabold text-black">
            {total}
          </p>

          <p className="mt-1 text-[10px] text-[#91A0B2]">
            Mahasiswa dalam kategori ini
          </p>
        </div>

        <div className="rounded-xl border border-[#E4EAF1] bg-white p-5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#718096]">
            <FileText size={16} />
            Total Seluruh Mahasiswa
          </div>

          <p className="mt-3 text-3xl font-extrabold text-black">
            {mahasiswaMap.length}
          </p>

          <p className="mt-1 text-[10px] text-[#91A0B2]">
            Seluruh mahasiswa terdata
          </p>
        </div>

        <div className="rounded-xl border border-[#E4EAF1] bg-white p-5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#718096]">
            <CheckCircle2 size={16} />
            Persentase Kategori
          </div>

          <p className="mt-3 text-3xl font-extrabold text-black">
            {mahasiswaMap.length
              ? Math.round(
                  (total / mahasiswaMap.length) * 100
                )
              : 0}%
          </p>

          <p className="mt-1 text-[10px] text-[#91A0B2]">
            Dari total seluruh mahasiswa
          </p>
        </div>
      </div>

      {/* Navigasi Kategori */}
      <div>
        <Pill>Kategori Rekapitulasi</Pill>

        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href="/admin/rekapitulasi?status=selesai"
            className={`rounded-lg border px-4 py-2 text-xs font-bold transition ${
              status === "selesai"
                ? "border-[#2F855A] bg-[#E8F5EE] text-[#2F855A]"
                : "border-[#E4EAF1] bg-white text-[#718096] hover:bg-gray-50"
            }`}
          >
            Selesai Magang
          </Link>

          <Link
            href="/admin/rekapitulasi?status=ditolak"
            className={`rounded-lg border px-4 py-2 text-xs font-bold transition ${
              status === "ditolak"
                ? "border-[#DC5555] bg-[#FCEAEA] text-[#DC5555]"
                : "border-[#E4EAF1] bg-white text-[#718096] hover:bg-gray-50"
            }`}
          >
            Pengajuan Ditolak
          </Link>

          <Link
            href="/admin/rekapitulasi?status=proses"
            className={`rounded-lg border px-4 py-2 text-xs font-bold transition ${
              status === "proses"
                ? "border-[#C98A1B] bg-[#FFF5DF] text-[#C98A1B]"
                : "border-[#E4EAF1] bg-white text-[#718096] hover:bg-gray-50"
            }`}
          >
            Dalam Proses
          </Link>
        </div>
      </div>

      {/* Tabel Rekapitulasi */}
      <div className="overflow-hidden rounded-xl border border-[#E4EAF1] bg-white">

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4EAF1] p-5">
          <div>
            <h2 className="text-sm font-extrabold text-[#263B5B]">
              Data Rekapitulasi Mahasiswa
            </h2>

            <p className="mt-1 text-[10px] text-[#91A0B2]">
              Menampilkan {total} data mahasiswa · {current.label}
            </p>
          </div>

          <button
            onClick={exportCSV}
            disabled={total === 0}
            className="flex items-center gap-2 rounded-lg bg-[#263B5B] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#315780] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download size={14} />
            Export Excel / CSV
          </button>
        </div>

        {/* Tabel */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[750px] text-left">
            <thead className="bg-[#F7F9FC]">
              <tr className="text-[10px] font-bold uppercase tracking-wider text-[#718096]">
                <th className="px-5 py-4">No</th>
                <th className="px-5 py-4">Nama Mahasiswa</th>
                <th className="px-5 py-4">Surat Rekomendasi</th>
                <th className="px-5 py-4">Status Konversi</th>
                <th className="px-5 py-4">Nilai Akhir</th>
                <th className="px-5 py-4">Kategori</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#EEF2F7]">
              {mahasiswa.length > 0 ? (
                mahasiswa.map((m, i) => (
                  <tr
                    key={norm(m.nama)}
                    className="transition hover:bg-[#F8FAFC]"
                  >
                    <td className="px-5 py-4 text-xs text-[#718096]">
                      {i + 1}
                    </td>

                    <td className="px-5 py-4">
                      <p className="text-xs font-bold text-[#263B5B]">
                        {m.nama}
                      </p>
                    </td>

                    <td className="px-5 py-4">
                      <StatusBadge value={m.surat} />
                    </td>

                    <td className="px-5 py-4">
                      <StatusBadge value={m.konversi} />
                    </td>

                    <td className="px-5 py-4">
                      <StatusBadge value={m.nilai} />
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[9px] font-bold ${
                          status === "selesai"
                            ? "bg-[#E8F5EE] text-[#2F855A]"
                            : status === "ditolak"
                            ? "bg-[#FCEAEA] text-[#DC5555]"
                            : "bg-[#FFF5DF] text-[#C98A1B]"
                        }`}
                      >
                        {current.label}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="px-5 py-16 text-center">
                    <div className="flex flex-col items-center">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F1F4F8] text-[#91A0B2]">
                        <Search size={21} />
                      </div>

                      <p className="mt-3 text-sm font-bold text-[#263B5B]">
                        Belum Ada Data Mahasiswa
                      </p>

                      <p className="mt-1 text-xs text-[#91A0B2]">
                        Belum terdapat mahasiswa dalam kategori ini.
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Footer tabel */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4EAF1] bg-[#FAFBFD] px-5 py-4">
          <p className="text-[10px] text-[#91A0B2]">
            Total data: {total} mahasiswa
          </p>

          <p className="text-[10px] font-semibold text-[#718096]">
            Universitas Gunadarma · {tanggal}
          </p>
        </div>
      </div>

    </div>
  );
}

// Badge status
function StatusBadge({ value }: { value: string }) {
  const approved =
    ["Disetujui", "Dikonversi", "Selesai"].includes(value) ||
    /^\d+(\.\d+)?\s*\([A-E]\)$/.test(value);

  const rejected = value === "Ditolak";

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-[9px] font-bold ${
        approved
          ? "bg-[#E8F5EE] text-[#2F855A]"
          : rejected
          ? "bg-[#FCEAEA] text-[#DC5555]"
          : "bg-[#FFF5DF] text-[#C98A1B]"
      }`}
    >
      {value}
    </span>
  );
}

export default function RekapitulasiPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-gray-500">Memuat rekapitulasi...</div>}>
      <RekapitulasiContent />
    </Suspense>
  );
}
