import Link from "next/link";
import { ArrowRight, BookOpen, CalendarDays, FileText, Repeat2, ScrollText } from "lucide-react";
import { getActivePeriode } from "@/backend/services/periode.service";

export const dynamic = "force-dynamic";

const panduan = [
  { t: "Kriteria Mahasiswa", d: <>Mahasiswa aktif Prodi Sistem Informasi, minimal <b>semester 5</b>, tidak pernah cuti, <b>IPK minimal 3.00</b>, tanpa nilai E, serta maksimal <b>2 kali</b> kesempatan magang konversi.</> },
  { t: "Mitra yang Diakui", d: <>Konversi SKS hanya berlaku untuk instansi magang resmi berupa <b>Kementerian</b>, <b>BUMN</b>, Perusahaan berbadan hukum <b>Tbk (Terbuka)</b>, atau program <b>Magenta</b>.</> },
  { t: "Ketentuan Berkas & Unggahan", d: <>Seluruh dokumen pendukung (Transkrip Nilai, Surat Penerimaan/LoA, Surat Konversi bermaterai, Logbook, & Laporan Akhir) wajib berformat <b>PDF</b></> },
  { t: "Alur & Validasi Sistem", d: <>Pengajuan surat rekomendasi terbit otomatis & dapat diunduh berulang kali. Konversi & penetapan dosen pendamping divalidasi langsung oleh Admin.</> },
];

const layanan = [
  { n: "01", icon: FileText, t: "Surat Rekomendasi", d: "Ajukan surat pengantar resmi ke berbagai perusahaan secara paralel. Isi data perusahaan & durasi magang, surat terbit otomatis dengan TTD digital Kaprodi dan dapat diunduh berulang kali.", cta: "Ajukan Surat", href: "/mahasiswa/surat-rekomendasi", chip: "bg-[#1E2F4F] text-white" },
  { n: "02", icon: Repeat2, t: "Konversi Magang", d: "Ajukan pengakuan SKS magang dengan mengunggah LoA, deskripsi posisi, dan tanggal pelaksanaan. Sistem memvalidasi syarat hingga penerbitan surat konversi sesuai silabus mata kuliah.", cta: "Ajukan Konversi", href: "/mahasiswa/konversi", chip: "bg-[#315780] text-white" },
  { n: "03", icon: BookOpen, t: "Logbook", d: "Unduh template baku sistem atau unggah logbook kegiatan magang format PDF (maks. 5 MB) untuk dipantau langsung perkembangannya oleh Dosen Pendamping yang ditetapkan.", cta: "Kelola Logbook", href: "/mahasiswa/logbook", chip: "bg-[#DCE8F4] text-[#263B5B]" },
  { n: "04", icon: ScrollText, t: "Laporan Akhir", d: "Unggah dokumen laporan akhir magang berformat PDF sesuai template prodi tanpa perlu menyerahkan hardcover, serta input nilai akhir dari mitra perusahaan untuk keperluan nilai konversi.", cta: "Unggah Laporan", href: "/mahasiswa/laporan-akhir", chip: "bg-[#6F91B8] text-white" },
];

export default async function Beranda() {
  let periode = {
    nama_periode: "PTA 2026/2027",
    tgl_pembukaan_fmt: "30 Januari 2026",
    tgl_penutupan_fmt: "28 Februari 2026",
    batas_pengajuan_konversi_fmt: "05 Maret 2026",
  };
  try {
    const dbPeriode = await getActivePeriode();
    if (dbPeriode) periode = dbPeriode;
  } catch {
    // fallback
  }
  return (
    <>
      {/* HERO */}
      <section className="bg-gradient-to-b from-[#7091B8] via-[#C5D3E5] to-white">
        <div className="mx-auto max-w-5xl px-5 pb-20 pt-10 text-center sm:px-8">
          <div className="flex justify-center">
            <p className="text-xs font-semibold text-[#263B5B]">
              Portal Akademik Mahasiswa · Prodi Sistem Informasi
            </p>
          </div>
          <h1
            className="font-editorial mx-auto mt-6 max-w-3xl font-semibold leading-[1.14] text-black"
            style={{ fontSize: "clamp(1.95rem, 3.8vw, 2.95rem)" }}
          >
            Kelola Magang Lebih Mudah. Akademik Lebih Terarah.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-black/85">SiMagang membantu mahasiswa, dosen, dan administrator mengelola proses magang, pengajuan konversi, hingga evaluasi secara terintegrasi.</p>
          <Link href="/mahasiswa/konversi" className="mt-8 inline-flex items-center rounded-2xl border-2 border-[#1E2F4F] bg-[#315780] px-9 py-4 text-sm font-bold text-white shadow-[4px_4px_0_#1E2F4F] transition hover:-translate-y-0.5">Ajukan Konversi Sekarang!</Link>
          <p className="mt-5"><a href="#panduan" className="text-xs text-black underline underline-offset-4">Cek Syarat &amp; Ketentuan</a></p>
        </div>
      </section>

      {/* PERIODE + PANDUAN */}
      <section id="panduan" className="mx-auto grid max-w-6xl scroll-mt-20 gap-8 px-5 py-14 sm:px-8 lg:grid-cols-[0.8fr_1.6fr]">
        <div className="h-fit rounded-2xl border border-[#E4EAF1] bg-white p-6 shadow-[0_8px_24px_rgba(49,87,128,0.12)]">
          <div className="flex items-center gap-3 pb-4">
            <CalendarDays size={34} strokeWidth={1.4} className="text-[#263B5B]" />
            <div><p className="text-[11px] text-[#4A5568]">Periode Aktif</p><p className="text-base font-extrabold text-black">{periode.nama_periode}</p></div>
          </div>
          <div className="space-y-4 border-t border-[#263B5B]/50 pt-4 text-xs font-semibold text-black">
            <div><p className="mb-2">Pembukaan</p><p className="rounded-xl border border-[#263B5B]/70 bg-[#DCE8F4] py-3 text-center font-extrabold">{periode.tgl_pembukaan_fmt}</p></div>
            <div><p className="mb-2">Penutupan</p><p className="rounded-xl border border-[#263B5B]/70 bg-[#DCE8F4] py-3 text-center font-extrabold">{periode.tgl_penutupan_fmt}</p></div>
            <div><p className="mb-2">Batas Pengajuan Konversi</p><p className="rounded-xl border border-[#263B5B]/70 bg-[#FFFFCC] py-3 text-center font-extrabold">{periode.batas_pengajuan_konversi_fmt}</p></div>
          </div>
        </div>

        <div>
          <h2 className="text-center text-3xl font-extrabold text-black">Panduan & Ketentuan</h2>
          <p className="mt-2 text-center text-xs text-[#4A5568]">Persyaratan resmi pengajuan surat rekomendasi & konversi SKS magang</p>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            {panduan.map((p) => (
              <div key={p.t} className="rounded-2xl border border-[#E4EAF1] bg-white p-5 shadow-[0_6px_18px_rgba(49,87,128,0.1)]">
                <h3 className="text-sm font-extrabold text-black">{p.t}</h3>
                <p className="mt-2 text-[11px] leading-5 text-[#2D3748]">{p.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* LAYANAN */}
      <section id="layanan" className="scroll-mt-16 bg-[#E3EAF4] py-14">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <h2 className="text-center text-3xl font-extrabold text-black">Layanan SiMagang</h2>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {layanan.map(({ n, icon: I, t, d, cta, href, chip }) => (
              <div key={n} className="flex flex-col rounded-2xl bg-[#F5F8FC] p-5 shadow-[0_6px_18px_rgba(49,87,128,0.12)]">
                <div className="flex items-center justify-between"><span className={`rounded-full px-3 py-1 text-[10px] font-bold ${chip}`}>{n}</span><I size={18} className="text-[#263B5B]" /></div>
                <h3 className="mt-5 text-base font-extrabold text-black">{t}</h3>
                <p className="mt-2 flex-1 text-[11px] leading-5 text-[#2D3748]">{d}</p>
                <Link href={href} className="mt-5 flex items-center justify-end gap-1.5 border-t border-[#CBD5E1] pt-3 text-xs font-bold text-[#263B5B] hover:gap-2.5">{cta} <ArrowRight size={13} /></Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-5xl px-5 py-16 sm:px-8">
        <div className="flex flex-col items-center rounded-3xl border border-[#6F91B8] bg-[#DCE8F4] px-6 py-16 text-center">
          <h2 className="text-3xl font-extrabold text-black">Unggah Kegiatan Magang Kamu!</h2>
          <Link href="/mahasiswa/logbook" className="mt-5 inline-flex items-center rounded-2xl border-2 border-[#1E2F4F] bg-[#315780] px-8 py-3.5 text-sm font-bold text-white shadow-[4px_4px_0_#1E2F4F] transition hover:-translate-y-0.5">Unggah & Kelola Logbook</Link>
        </div>
      </section>
    </>
  );
}
