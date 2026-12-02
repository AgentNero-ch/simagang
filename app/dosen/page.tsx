"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, FileCheck2, Users } from "lucide-react";
import { Pill } from "@/components/adm-ui";
import { apiFetch } from "@/lib/api";

const quick = [
  { t: "Review Logbook", d: "Periksa aktivitas mingguan dan berikan persetujuan atau catatan revisi.", href: "/dosen/logbook" },
  { t: "Review Laporan Akhir", d: "Tinjau Laporan Akhir Mahasiswa Bimbingan", href: "/dosen/laporan-akhir" },
];

export default function DosenDashboard() {
  const [summary, setSummary] = useState({ total_bimbingan: 0, logbook_menunggu: 0, laporan_menunggu: 0 });
  useEffect(() => {
    apiFetch<{ summary: { total_bimbingan: number; logbook_menunggu: number; laporan_menunggu: number } }>("/api/dashboard/dosen")
      .then((res) => setSummary(res.summary))
      .catch(() => {});
  }, []);

  const stats = [
    { t: "Mahasiswa Bimbingan", v: String(summary.total_bimbingan), icon: Users },
    { t: "Logbook Menunggu Review", v: String(summary.logbook_menunggu), icon: BookOpen },
    { t: "Laporan Menunggu Review", v: String(summary.laporan_menunggu), icon: FileCheck2 },
  ];

  return (
    <>
      <div className="rounded-2xl bg-[#263B5B] px-7 py-6 text-white">
        <p className="text-xs font-medium text-white/80">Dosen Pembimbing · Universitas Gunadarma</p>
        <h1 className="font-editorial mt-2 text-2xl font-semibold sm:text-[30px]">Selamat Datang!</h1>
        <p className="mt-1.5 text-sm text-white/80">Pantau aktivitas mahasiswa bimbingan dan tindak lanjuti dokumen yang membutuhkan review.</p>
      </div>

      <div className="mt-8"><Pill>Ringkasan Bimbingan</Pill></div>
      <h2 className="font-editorial mt-2 text-2xl font-semibold text-black">Ringkasan Antrean &amp; Tugas Dosen Pendamping</h2>
      <p className="mt-1.5 text-xs text-[#718096]">Pantau seluruh pengajuan mahasiswa dan ambil tindakan secara tepat waktu.</p>

      <div className="mt-6 grid gap-5 sm:grid-cols-3">
        {stats.map(({ t, v, icon: I }) => (
          <div key={t} className="rounded-xl border border-[#E4EAF1] bg-white p-5 shadow-[3px_3px_0_rgba(38,59,91,0.18)]">
            <div className="flex items-center gap-2 text-[12px] font-bold text-[#263B5B]"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E4ECF5] text-[#315780]"><I size={14} /></span>{t}</div>
            <p className="mt-3 text-center text-4xl font-extrabold tabular-nums text-black">{v}</p>
          </div>
        ))}
      </div>

      <p className="mb-4 mt-12 text-[11px] font-semibold tracking-wider text-[#718096]">AKSES CEPAT PENGELOLAAN</p>
      <div className="grid gap-5 sm:grid-cols-2">
        {quick.map((q) => (
          <Link key={q.t} href={q.href} className="rounded-xl border border-[#E4EAF1] bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-md">
            <p className="flex items-center gap-1.5 text-[13px] font-extrabold text-black">{q.t}<ArrowRight size={13} /></p>
            <p className="mt-1.5 text-[11px] text-[#91A0B2]">{q.d}</p>
          </Link>
        ))}
      </div>
    </>
  );
}
