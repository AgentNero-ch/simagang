"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Bell, CalendarDays, FileText, Info, Megaphone, Search, ShieldCheck, X } from "lucide-react";
import { announcements as fallbackAnnouncements } from "@/lib/data";
import { apiFetch } from "@/lib/api";

type AnnItem = {
  id: number;
  category: string;
  title: string;
  excerpt: string;
  content: readonly string[];
  date: string;
  important?: boolean;
};

const cats = ["Semua", "Akademik", "Magang", "Konversi", "Administrasi"] as const;
const catStyle: Record<string, string> = { Umum: "bg-slate-100 text-slate-700", Akademik: "bg-purple-50 text-purple-700", Magang: "bg-blue-50 text-blue-700", Konversi: "bg-emerald-50 text-emerald-700", Administrasi: "bg-amber-50 text-amber-700" };

export default function PengumumanMahasiswa() {
  const [cat, setCat] = useState<(typeof cats)[number]>("Semua");
  const [q, setQ] = useState("");
  const [items, setItems] = useState<readonly AnnItem[]>(fallbackAnnouncements);
  const [sel, setSel] = useState<AnnItem | null>(null);

  useEffect(() => {
    apiFetch<{ items: AnnItem[] }>("/api/pengumuman")
      .then((res) => { if (res.items.length > 0) setItems(res.items); })
      .catch(() => {});
  }, []);

  const list = useMemo(() => items.filter((a) => (cat === "Semua" || a.category === cat) && [a.title, a.excerpt, a.category].some((s) => s.toLowerCase().includes(q.toLowerCase()))), [items, cat, q]);
  const f = items[0];

  return (
    <>
    <main className="min-h-screen bg-white">
        <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
            <section className="rounded-3xl bg-gradient-to-br from-brand via-brand-mid to-brand-light p-8 text-white sm:p-12">
                    <p className="mb-3 text-xs font-semibold text-white/85">Pusat Informasi SiMagang</p>
                    <h1
                      className="font-editorial font-semibold leading-tight"
                      style={{ fontSize: "clamp(1.95rem, 3.8vw, 2.85rem)" }}
                    >
                      Portal Pengumuman <span className="block text-brand-soft">Magang &amp; Konversi</span>
                    </h1>
                    <p className="mt-4 max-w-2xl text-sm leading-7 text-white/85">Temukan informasi terbaru seputar pelaksanaan magang, pengajuan konversi SKS, persyaratan akademik, dan pengumuman resmi Program Studi Sistem Informasi.</p>
                    <div className="mt-7 flex flex-wrap gap-3">
                    <a href="#daftar" className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-xs font-bold text-brand hover:bg-brand-soft">Lihat Pengumuman <ArrowRight size={15} /></a>
                    <Link href="/mahasiswa/konversi" className="inline-flex items-center gap-2 rounded-full border border-white/50 px-6 py-3 text-xs font-bold hover:bg-white/10">Layanan Konversi <ArrowUpRight size={15} /></Link>
                    </div>
                </section>

                <div className="mt-10 mb-5 flex items-center gap-2"><span className="h-6 w-1 rounded-full bg-brand" /><h2 className="font-editorial text-xl font-semibold">Pengumuman Utama</h2></div>
                <div className="grid overflow-hidden rounded-3xl border border-[#DCE8F3] bg-brand-tint md:grid-cols-[1.1fr_0.9fr]">
                    <div className="p-7 sm:p-10">
                    <div className="flex gap-2"><span className="rounded-full bg-brand px-3 py-1.5 text-[10px] font-bold text-white">PENTING</span><span className="rounded-full bg-[#E2ECF6] px-3 py-1.5 text-[10px] font-bold text-brand">{f.category}</span></div>
                    <p className="mt-6 flex items-center gap-2 text-xs text-ink-muted"><CalendarDays size={14} />{f.date}</p>
                    <h3 className="mt-3 text-2xl font-extrabold leading-snug">{f.title}</h3>
                    <p className="mt-4 text-sm leading-7 text-ink-muted">{f.excerpt}</p>
                    <button onClick={() => setSel(f)} className="mt-7 inline-flex items-center gap-2 rounded-full bg-brand px-6 py-3 text-xs font-bold text-white hover:bg-brand-dark">Baca Pengumuman <ArrowRight size={15} /></button>
                    </div>
                    <div className="flex min-h-[220px] items-center justify-center bg-gradient-to-br from-brand to-[#8EADCC]"><div className="flex h-28 w-28 items-center justify-center rounded-[2rem] border border-white/30 bg-white/15"><Megaphone size={52} strokeWidth={1.4} className="text-white" /></div></div>
                </div>

                <section id="daftar" className="scroll-mt-8 pt-14">
                    <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
                    <div><p className="mb-1.5 text-xs font-semibold text-[#315780]">Update SiMagang</p><h2 className="font-editorial text-2xl font-semibold sm:text-3xl">Semua Pengumuman</h2><p className="mt-2 text-sm text-ink-muted">Informasi dan pemberitahuan terbaru untuk mahasiswa.</p></div>
                    <div className="relative w-full md:max-w-xs"><Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8A9AAF]" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari pengumuman..." className="w-full rounded-full border border-[#DCE5EF] bg-white py-3 pl-11 pr-4 text-xs outline-none focus:border-[#6F91B8]" /></div>
                    </div>
                    <div className="mt-8 flex gap-2 overflow-x-auto pb-3">
                    {cats.map((c) => <button key={c} onClick={() => setCat(c)} className={`shrink-0 rounded-full px-5 py-2.5 text-xs font-semibold transition ${cat === c ? "bg-brand text-white shadow-sm" : "border border-[#DCE5EF] bg-white text-ink-muted hover:text-brand"}`}>{c}</button>)}
                    </div>
                    <div className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                    {list.length ? list.map((a) => (
                        <article key={a.id} className="group flex flex-col rounded-2xl border border-[#E1E9F1] bg-white p-6 transition hover:-translate-y-1 hover:shadow-card">
                        <div className="flex items-center justify-between"><span className={`rounded-full px-3 py-1.5 text-[10px] font-bold ${catStyle[a.category]}`}>{a.category}</span>{"important" in a && a.important && <span className="flex items-center gap-1 text-[10px] font-bold text-[#C58A35]"><Bell size={12} />Penting</span>}</div>
                        <div className="mt-5 flex items-center gap-2 text-[11px] text-ink-faint"><CalendarDays size={13} />{a.date}</div>
                        <h3 className="mt-3 text-base font-extrabold leading-snug group-hover:text-brand">{a.title}</h3>
                        <p className="mt-3 flex-1 text-xs leading-6 text-ink-muted">{a.excerpt}</p>
                        <div className="mt-6 border-t border-[#EDF1F5] pt-4"><button onClick={() => setSel(a)} className="inline-flex items-center gap-2 text-xs font-bold text-brand hover:gap-3">Baca selengkapnya <ArrowRight size={14} /></button></div>
                        </article>
                    )) : (
                        <div className="col-span-full rounded-2xl border border-dashed border-[#DCE5EF] py-16 text-center">
                        <Search size={30} className="mx-auto text-[#A5B6C8]" /><h3 className="mt-4 text-sm font-bold">Pengumuman tidak ditemukan</h3><p className="mt-2 text-xs text-ink-muted">Coba gunakan kata kunci atau kategori lainnya.</p>
                        <button onClick={() => { setQ(""); setCat("Semua"); }} className="mt-4 text-xs font-bold text-brand underline underline-offset-4">Reset pencarian</button>
                        </div>
                    )}
                    </div>
                    <p className="mt-7 text-center text-xs text-ink-faint">Menampilkan {list.length} dari {items.length} pengumuman</p>
                </section>

                <section className="mt-12 flex flex-col items-center justify-between gap-6 rounded-3xl bg-brand p-8 sm:flex-row sm:p-10">
                    <div className="flex items-start gap-4"><div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15"><Info size={24} className="text-white" /></div><div><h3 className="text-lg font-extrabold text-white">Masih Memiliki Pertanyaan?</h3><p className="mt-2 max-w-xl text-xs leading-6 text-white/75">Periksa panduan mahasiswa untuk mengetahui persyaratan, prosedur, dan tahapan pelaksanaan magang.</p></div></div>
                    <Link href="/mahasiswa/konversi" className="inline-flex shrink-0 items-center gap-2 rounded-full bg-white px-6 py-3 text-xs font-bold text-brand hover:bg-brand-soft">Lihat Layanan <ArrowUpRight size={15} /></Link>
                </section>

                {sel && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#172B45]/60 p-4 backdrop-blur-sm" onClick={() => setSel(null)}>
                    <div role="dialog" aria-modal="true" aria-labelledby="ann-title" className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
                        <div className="sticky top-0 flex items-center justify-between border-b border-[#E8EDF3] bg-white px-6 py-5">
                        <div className="flex items-center gap-2"><div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-soft"><FileText size={18} className="text-brand" /></div><span className="text-sm font-extrabold text-brand">Detail Pengumuman</span></div>
                        <button onClick={() => setSel(null)} aria-label="Tutup pengumuman" className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F5F7FA] text-ink-muted hover:bg-brand-soft"><X size={18} /></button>
                        </div>
                        <div className="p-6 sm:p-8">
                        <div className="flex flex-wrap gap-2"><span className={`rounded-full px-3 py-1.5 text-[10px] font-bold ${catStyle[sel.category]}`}>{sel.category}</span>{"important" in sel && sel.important && <span className="rounded-full bg-amber-50 px-3 py-1.5 text-[10px] font-bold text-amber-700">Pengumuman Penting</span>}</div>
                        <div className="mt-5 flex items-center gap-2 text-xs text-ink-faint"><CalendarDays size={14} />Dipublikasikan pada {sel.date}</div>
                        <h2 id="ann-title" className="mt-4 text-2xl font-extrabold leading-snug">{sel.title}</h2>
                        <div className="my-6 h-px bg-[#E8EDF3]" />
                        <div className="space-y-4">{sel.content.map((p, i) => <p key={i} className="text-sm leading-8 text-[#586B82]">{p}</p>)}</div>
                        <div className="mt-8 flex items-start gap-3 rounded-xl bg-brand-tint p-4"><ShieldCheck size={18} className="mt-0.5 shrink-0 text-brand" /><p className="text-xs leading-6 text-ink-muted">Mahasiswa diharapkan selalu memeriksa informasi dan ketentuan terbaru melalui portal SiMagang.</p></div>
                        <button onClick={() => setSel(null)} className="mt-7 w-full rounded-full bg-brand py-3.5 text-xs font-bold text-white hover:bg-brand-dark">Tutup Pengumuman</button>
                        </div>
                    </div>
                    </div>
                )}
        </div>
    </main>
      
    </>
  );
}
