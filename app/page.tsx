import Link from "next/link";
import Image from "next/image";
import { CalendarDays, Megaphone, ArrowUpRight, ArrowRight, Check, BookOpen, ChevronRight, FileText, FolderOpen, GraduationCap, Lock, LineChart, Search, ShieldCheck, UsersRound, FilePlus2, Mail, MapPin, Info } from "lucide-react";
import { Logo } from "@/components/Logo";
import { announcements as fallbackAnnouncements } from "@/lib/data";
import { LandingNavbar } from "@/components/LandingNavbar";
import { listPengumuman } from "@/backend/services/pengumuman.service";

export const dynamic = "force-dynamic";

const benefits = [
  { icon: FileText, t: "Administrasi Mudah", d: "Pengajuan surat dan kebutuhan magang." },
  { icon: UsersRound, t: "Kolaborasi", d: "Menghubungkan mahasiswa dan dosen." },
  { icon: FolderOpen, t: "Terorganisir", d: "Pengelolaan aktivitas dalam satu sistem." },
  { icon: LineChart, t: "Evaluasi Terpadu", d: "Mendukung pemantauan dan penilaian." },
];
const about = [
  { icon: FolderOpen, t: "Terorganisir", d: "Pengelolaan kebutuhan magang dalam satu platform." },
  { icon: Search, t: "Mudah Dipantau", d: "Mendukung pemantauan proses dan perkembangan magang." },
  { icon: ShieldCheck, t: "Terintegrasi", d: "Mendukung koordinasi mahasiswa, dosen, dan administrator." },
];
const features = [
  { icon: FileText, t: "Surat Rekomendasi Magang", d: "Mahasiswa dapat mengajukan surat rekomendasi magang dan memantau proses verifikasinya." },
  { icon: GraduationCap, t: "Pengajuan Konversi Magang", d: "Fasilitas pengajuan konversi kegiatan magang menjadi bagian dari pemenuhan kegiatan akademik." },
  { icon: BookOpen, t: "Pengisian Logbook", d: "Mahasiswa dapat mencatat aktivitas magang secara berkala dan mendapatkan peninjauan dosen." },
  { icon: LineChart, t: "Pemantauan Status Magang", d: "Memudahkan pemantauan perkembangan pengajuan dan aktivitas magang melalui satu sistem." },
  { icon: Search, t: "Laporan Akhir", d: "Mendukung proses pengumpulan dan peninjauan laporan akhir kegiatan magang." },
  { icon: FolderOpen, t: "Penilaian Magang", d: "Mendukung proses evaluasi dan pengelolaan hasil penilaian kegiatan magang." },
];
const steps = [
  { icon: Lock, t: "Masuk ke Sistem", d: "Pengguna masuk menggunakan akun sesuai dengan peran masing-masing." },
  { icon: FilePlus2, t: "Kelola Kebutuhan Magang", d: "Mahasiswa mengajukan kebutuhan administrasi dan mengisi aktivitas magang." },
  { icon: Search, t: "Proses Peninjauan", d: "Dosen dan administrator melakukan peninjauan sesuai kewenangannya." },
  { icon: LineChart, t: "Pantau Perkembangan", d: "Pengguna dapat melihat perkembangan proses dan hasil kegiatan magang." },
];

const Pill = ({ children }: { children: React.ReactNode }) => (
  <p className="text-xs font-semibold text-brand">{children}</p>
);

export default async function Landing() {
  let announcements: ReadonlyArray<{
    id: number;
    category: string;
    title: string;
    excerpt: string;
    date: string;
    important?: boolean;
  }> = fallbackAnnouncements;
  try {
    const dbItems = await listPengumuman();
    if (dbItems.length > 0) announcements = dbItems;
  } catch {
    // fallback ke data statis jika DB belum tersedia saat build
  }
  return (
    <main className="bg-white">
      <LandingNavbar />

      {/* HERO */}
      <section className="relative overflow-hidden bg-[#F7F9FC]">
        <Image
          src="/kampus.jpg"
          alt="Kampus Universitas Gunadarma"
          fill
          priority
          sizes="100vw"
          className="object-cover object-right"
        />
        {/* lapisan pudar putih di atas foto */}
        <div className="absolute inset-0 bg-white/20" />
        {/* gradien dari kiri: abu kebiruan terang -> transparan */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#F7F9FC] via-[#F7F9FC]/95 via-35% to-transparent to-65%" />

        <div className="relative mx-auto max-w-7xl px-5 pb-40 pt-16 sm:px-8 lg:px-10 lg:pt-24">
          <p className="text-xs font-semibold text-[#B8862B]">
            Mendukung Perjalanan Akademik dan Profesional
          </p>

          <h1
            className="font-editorial mt-4 max-w-xl font-semibold leading-[1.12] text-[#233A5E]"
            style={{ fontSize: "clamp(2.1rem, 4.2vw, 3.35rem)" }}
          >
            Kelola Magang <br />
            <span className="text-[#6B8DB5]">Lebih Mudah.</span> <br />
            Akademik <br />
            <span className="text-[#6B8DB5]">Lebih Terarah.</span>
          </h1>

          <p className="mt-6 max-w-lg text-base leading-7 text-[#5F6670]">
            SIMagang membantu mahasiswa, dosen, dan administrator dalam mengelola administrasi,
            memantau aktivitas, serta mendukung evaluasi kegiatan magang secara terstruktur dan terpadu.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-lg bg-[#2E4468] px-5 py-3 text-xs font-bold text-white transition hover:bg-[#233A5E]"
            >
              MASUK KE SISTEM <ArrowRight size={16} />
            </Link>
            <a
              href="#fitur"
              className="inline-flex items-center gap-2 rounded-lg border border-[#D5DBE3] bg-white px-5 py-3 text-xs font-bold text-[#233A5E] transition hover:bg-[#F1F4F8]"
            >
              JELAJAHI FITUR <ArrowRight size={16} />
            </a>
          </div>

          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[12px] font-medium text-[#233A5E]">
            {["Administrasi Magang", "Logbook Digital", "Evaluasi Magang"].map((x) => (
              <span key={x} className="flex items-center gap-1.5">
                <Check size={13} className="text-[#6B7280]" />
                {x}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* BENEFITS */}
      <section className="relative z-10 mx-auto -mt-20 max-w-5xl px-5">
        <div className="grid overflow-hidden rounded-3xl border border-[#E3E8EF] bg-white shadow-[0_8px_24px_rgba(35,58,94,0.18)] sm:grid-cols-2 lg:grid-cols-4">
          {benefits.map(({ icon: I, t, d }) => (
            <div
              key={t}
              className="flex items-center gap-3 border-[#E3E8EF] px-5 py-7 sm:border-r sm:last:border-r-0 lg:[&:nth-child(4)]:border-r-0"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#4F6F96] text-white">
                <I size={18} />
              </div>
              <div>
                <p className="text-sm font-bold text-[#233A5E]">{t}</p>
                <p className="mt-1 text-[11px] leading-4 text-[#7A828C]">{d}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="tentang" className="mx-auto max-w-5xl scroll-mt-24 px-5 py-24 text-center">
        <Pill>Tentang SiMagang</Pill>
        <h2
          className="font-editorial mx-auto mt-3 max-w-3xl font-semibold leading-tight"
          style={{ fontSize: "clamp(1.65rem, 3vw, 2.35rem)" }}
        >
          Satu Platform untuk Mendukung Proses Kegiatan Magang
        </h2>
        <p className="mx-auto mt-5 max-w-3xl text-sm leading-7 text-ink-muted">SIMagang dirancang untuk membantu mahasiswa, dosen, dan administrator dalam mengelola berbagai proses kegiatan magang. Mulai dari pengajuan administrasi, pemantauan aktivitas, pengelolaan logbook, hingga evaluasi kegiatan magang.</p>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {about.map(({ icon: I, t, d }) => (
            <div key={t} className="rounded-2xl border border-brand-line bg-white p-7 text-center shadow-sm">
              <div className="mx-auto flex h-[50px] w-[50px] items-center justify-center rounded-xl bg-brand-soft text-brand"><I size={22} /></div>
              <h3 className="mt-5 text-sm font-extrabold">{t}</h3>
              <p className="mt-2 text-xs leading-5 text-ink-muted">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* PENGUMUMAN PENTING */}
      <section className="bg-brand-tint py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <Pill>Informasi Terbaru</Pill>
              <h2
                className="font-editorial mt-3 font-semibold"
                style={{ fontSize: "clamp(1.65rem, 3vw, 2.35rem)" }}
              >
                Pengumuman Penting
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-ink-muted">
                Informasi penting seputar pelaksanaan magang, konversi,
                dan administrasi SIMagang.
              </p>
            </div>

            <Link
              href="/pengumuman"
              className="inline-flex items-center gap-2 text-xs font-bold text-brand transition hover:gap-3"
            >
              Lihat Semua Pengumuman
              <ArrowUpRight size={16} />
            </Link>
          </div>

          {(() => {
            const importantAnnouncements = announcements
              .filter((item) => "important" in item && item.important)
              .slice(0, 3);

            return importantAnnouncements.length > 0 ? (
              <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {importantAnnouncements.map((item) => (
                  <article
                    key={item.id}
                    className="flex flex-col rounded-2xl border border-brand-line bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-card"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="rounded-full bg-amber-50 px-3 py-1.5 text-[10px] font-bold text-amber-700">
                        PENTING
                      </span>

                      <span className="rounded-full bg-brand-soft px-3 py-1.5 text-[10px] font-bold text-brand">
                        {item.category}
                      </span>
                    </div>

                    <p className="mt-5 flex items-center gap-2 text-[11px] text-ink-faint">
                      <CalendarDays size={14} />
                      {item.date}
                    </p>

                    <h3 className="mt-3 text-base font-extrabold leading-snug">
                      {item.title}
                    </h3>

                    <p className="mt-3 flex-1 text-xs leading-6 text-ink-muted">
                      {item.excerpt}
                    </p>

                    <Link
                      href="/pengumuman"
                      className="mt-6 inline-flex items-center gap-2 border-t border-[#EDF1F5] pt-4 text-xs font-bold text-brand hover:gap-3"
                    >
                      Baca Pengumuman
                      <ArrowRight size={14} />
                    </Link>
                  </article>
                ))}
              </div>
            ) : (
              <div className="mt-10 rounded-2xl border border-dashed border-brand-line bg-white py-12 text-center">
                <Megaphone size={30} className="mx-auto text-brand" />
                <p className="mt-4 text-sm font-bold">
                  Belum ada pengumuman penting
                </p>
                <p className="mt-2 text-xs text-ink-muted">
                  Informasi terbaru akan ditampilkan di bagian ini.
                </p>
              </div>
            );
          })()}
        </div>
      </section>

      <section id="fitur" className="scroll-mt-24 bg-brand-tint py-24">
        <div className="mx-auto max-w-6xl px-5 text-center">
          <Pill>Fitur Sistem</Pill>
          <h2
            className="font-editorial mt-3 font-semibold"
            style={{ fontSize: "clamp(1.65rem, 3vw, 2.35rem)" }}
          >
            Fitur Utama SIMagang
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-ink-muted">Berbagai fasilitas untuk mendukung pengelolaan administrasi dan kegiatan magang secara lebih terstruktur.</p>
          <div className="mt-12 grid gap-5 text-left md:grid-cols-2 lg:grid-cols-3">
            {features.map(({ icon: I, t, d }) => (
              <div key={t} className="rounded-2xl border border-brand-line bg-white p-8 transition hover:-translate-y-1 hover:shadow-card">
                <div className="flex h-[60px] w-[60px] items-center justify-center rounded-2xl bg-brand-soft text-brand"><I size={26} /></div>
                <h3 className="mt-6 text-sm font-extrabold">{t}</h3>
                <p className="mt-2 text-xs leading-5 text-ink-muted">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="alur" className="mx-auto max-w-6xl scroll-mt-24 px-5 py-24 text-center">
        <Pill>Alur Penggunaan</Pill>
        <h2
          className="font-editorial mt-3 font-semibold"
          style={{ fontSize: "clamp(1.65rem, 3vw, 2.35rem)" }}
        >
          Alur SIMagang
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-ink-muted">Gambaran umum proses penggunaan sistem dalam mendukung kegiatan magang.</p>
        <div className="relative mt-14 grid gap-10 md:grid-cols-4">
          <div className="absolute left-[12%] right-[12%] top-[22px] hidden h-px bg-brand-line md:block" />
          {steps.map(({ icon: I, t, d }, i) => (
            <div key={t} className="relative">
              <div className="relative mx-auto flex h-[46px] w-[46px] items-center justify-center rounded-xl bg-brand text-white"><I size={20} /></div>
              <p className="mt-4 text-[10px] font-bold tracking-[0.16em] text-[#6F91B8]">LANGKAH 0{i + 1}</p>
              <h3 className="mt-2 text-sm font-extrabold">{t}</h3>
              <p className="mx-auto mt-2 max-w-[230px] text-xs leading-5 text-ink-muted">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-24">
        <div className="rounded-3xl bg-gradient-to-br from-brand-dark to-brand p-10 text-center sm:p-14">
          <h2 className="text-3xl font-extrabold text-white sm:text-4xl">Siap Mengelola Kegiatan Magang?</h2>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-white/80">Mulai gunakan SiMagang untuk mendukung proses administrasi dan pemantauan kegiatan magang Anda.</p>
          <Link href="/login" className="mt-8 inline-flex items-center gap-2 rounded-full bg-white px-10 py-4 text-sm font-bold text-brand transition hover:bg-brand-soft">Ajukan Konversi Sekarang! <ArrowRight size={16} /></Link>
          <p className="mt-5 text-xs text-white/70"><Link href="/login" className="underline underline-offset-4">Cek Syarat &amp; Ketentuan</Link></p>
        </div>
      </section>

      <footer className="border-t border-[#E8EDF3] bg-brand-tint">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr_1.2fr]">
          <div><Logo /><p className="mt-5 max-w-[230px] text-xs leading-6 text-ink-muted">Mendukung pengelolaan administrasi dan kegiatan magang secara terstruktur, terpadu, dan mudah dipantau.</p></div>
          {[
            ["QUICK LINKS", ["Tentang SIMagang", "Fitur Sistem", "Pengguna Sistem", "Alur Penggunaan", "Masuk Sistem"]],
            ["LAYANAN", ["Pengajuan Surat Magang", "Pengajuan Konversi", "Pengisian Logbook", "Pengumpulan Laporan", "Penilaian Magang"]],
            ["INFORMASI", ["Informasi Magang", "Panduan Penggunaan", "Informasi Mahasiswa", "Informasi Dosen", "Bantuan Pengguna"]],
          ].map(([h, items]) => (
            <div key={h as string}>
              <p className="text-[10px] font-bold tracking-[0.16em] text-brand">{h as string}</p>
              <ul className="mt-4 space-y-2.5 text-xs text-ink-muted">{(items as string[]).map((i) => <li key={i}>{i}</li>)}</ul>
            </div>
          ))}
          <div>
            <p className="text-[10px] font-bold tracking-[0.16em] text-brand">HUBUNGI KAMI</p>
            <ul className="mt-4 space-y-3 text-xs leading-5 text-ink-muted">
              <li className="flex gap-2"><MapPin size={14} className="mt-0.5 shrink-0" />Universitas Gunadarma</li>
              <li className="flex gap-2"><Info size={14} className="mt-0.5 shrink-0" />Pengelola Sistem Informasi Magang</li>
              <li className="flex gap-2"><Mail size={14} className="mt-0.5 shrink-0" />Kontak pengelola sistem</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-[#E2EAF2]">
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 py-5 text-[11px] text-ink-faint sm:flex-row">
            <p>© 2026 SIMagang. All Rights Reserved.</p>
            <div className="flex gap-5"><span>Kebijakan Privasi</span><span>Ketentuan Penggunaan</span><span>Bantuan</span></div>
          </div>
        </div>
      </footer>
    </main>
  );
}
