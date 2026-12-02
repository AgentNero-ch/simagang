"use client";

import { useState } from "react";
import { Pin } from "lucide-react";
import { Area, Btn, Field, Head, Panel, Pick } from "@/components/adm-ui";
import { usePengumuman } from "@/lib/admin-store";

export default function AdminPengumuman() {
  const [items, , , api] = usePengumuman();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [judul, setJudul] = useState("");
  const [kategori, setKategori] = useState("Umum");
  const [prioritas, setPrioritas] = useState("Pengumuman Reguler");
  const [tglTerbit, setTglTerbit] = useState("");
  const [batasWaktu, setBatasWaktu] = useState("");
  const [layanan, setLayanan] = useState("Tidak ada tautan layanan");
  const [ringkasan, setRingkasan] = useState("");
  const [isi, setIsi] = useState("");

  const resetForm = () => {
    setEditingId(null);
    setJudul("");
    setKategori("Umum");
    setPrioritas("Pengumuman Reguler");
    setTglTerbit("");
    setBatasWaktu("");
    setLayanan("Tidak ada tautan layanan");
    setRingkasan("");
    setIsi("");
  };

  const terbit = async () => {
    if (!judul.trim()) return;
    const payload = {
      judul: judul.trim(),
      kategori: kategori.toLowerCase(),
      prioritas: prioritas === "Pengumuman Penting" ? "penting" : "reguler",
      tgl_terbit: tglTerbit || undefined,
      batas_waktu: batasWaktu || null,
      layanan_terkait: layanan,
      ringkasan: ringkasan.trim(),
      isi: isi.trim(),
    };
    if (editingId) {
      await api.update(editingId, payload);
    } else {
      await api.create(payload);
    }
    resetForm();
  };

  const startEdit = (p: (typeof items)[number]) => {
    setEditingId(p.id_pengumuman ?? p.id ?? null);
    setJudul(p.judul);
    setKategori(p.category ?? "Umum");
    setPrioritas(p.pin ? "Pengumuman Penting" : "Pengumuman Reguler");
    setTglTerbit(p.tgl_terbit ? String(p.tgl_terbit).slice(0, 10) : "");
    setBatasWaktu(p.batas_waktu ? String(p.batas_waktu).slice(0, 10) : "");
    setLayanan(p.layanan_terkait ?? "Tidak ada tautan layanan");
    setRingkasan(p.ringkasan ?? p.excerpt ?? "");
    setIsi(p.isi ?? "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <>
      <Head pill="PAPAN INFORMASI" title="Manajemen Pengumuman Resmi Magang" desc="Peninjauan konversi magang mahasiswa dan penetapan dosen pendamping" />
      <Panel className="space-y-4">
        <div className="border-b border-[#E4EAF1] pb-3">
          <p className="text-[10px] text-[#718096]">{editingId ? "UBAH PENGUMUMAN" : "PUBLIKASI BARU"}</p>
          <h2 className="mt-1 text-base font-extrabold text-black">{editingId ? "Perbarui Pengumuman" : "+ Buat Pengumuman Baru"}</h2>
        </div>
        <Field label="Judul pengumuman" value={judul} onChange={setJudul} placeholder="Contoh: Batas akhir pendaftarann konversi magang semester ganjil" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Pick label="Kategori informasi" options={["Umum", "Akademik", "Magang", "Konversi", "Administrasi"]} value={kategori} onChange={setKategori} />
          <Pick label="Prioritas pengumuman" options={["Pengumuman Reguler", "Pengumuman Penting"]} value={prioritas} onChange={setPrioritas} />
          <Field label="Tanggal diterbitkan" type="date" value={tglTerbit} onChange={setTglTerbit} />
          <Field label="Batas waktu / tenggat (opsional)" type="date" value={batasWaktu} onChange={setBatasWaktu} />
        </div>
        <Pick label="Tautkan ke layanan terkait (opsional)" options={["Tidak ada tautan layanan", "Surat Rekomendasi", "Konversi Magang", "Logbook"]} value={layanan} onChange={setLayanan} />
        <Field label="Ringkasan singkat (ditampilkan pada kartu preview)" value={ringkasan} onChange={setRingkasan} placeholder="Tuliskan 1-2 kalimat ringkasan yang menarik dan mudah dipahami" />
        <Area label="Isi pengumuman" rows={6} value={isi} onChange={setIsi} placeholder="Tuliskan seluruh instruksi, prosedur, dan informasi detail pengumuman" />
        <div className="flex gap-3">
          <button onClick={terbit} disabled={!judul.trim()} className="rounded-xl bg-[#4A6B91] px-8 py-3 text-xs font-bold text-white transition hover:bg-[#3E5C80] disabled:cursor-not-allowed disabled:bg-[#9FA8B6]">{editingId ? "Simpan Perubahan" : "Terbitkan Pengumuman"}</button>
          {editingId && <Btn variant="outline" onClick={resetForm}>Batal</Btn>}
        </div>
      </Panel>

      <h2 className="mb-4 mt-10 text-lg font-extrabold text-black">Daftar Pengumuman ({items.length})</h2>
      <div className="overflow-x-auto rounded-2xl border border-[#E4EAF1] bg-white">
        <table className="w-full min-w-[640px] border-collapse text-left text-xs">
          <thead><tr className="bg-[#F5F7FA]">{["JUDUL PENGUMUMAN", "TANGGAL TERBIT", "TINDAKAN"].map((h, i) => <th key={h} className={`border-b border-[#E4EAF1] px-5 py-3.5 text-[10px] font-semibold tracking-wider text-[#718096] ${i > 0 ? "text-center" : ""}`}>{h}</th>)}</tr></thead>
          <tbody>
            {items.map((p, i) => (
              <tr key={p.id_pengumuman ?? i} className="border-b border-[#E4EAF1] last:border-b-0">
                <td className="px-5 py-3.5">
                  <p className="flex items-center gap-2 text-[12px] font-bold text-black">{p.pin && <Pin size={13} className="shrink-0 text-red-500" />}{p.judul}</p>
                  {p.batas && <span className="mt-1.5 inline-block rounded-full border border-[#F6C9C9] bg-[#FDECEC] px-2.5 py-0.5 text-[10px] text-[#D14343]">{p.batas}</span>}
                </td>
                <td className="px-5 py-3.5 text-center text-[#4A5568]">{p.tanggal}</td>
                <td className="px-5 py-3.5"><div className="flex justify-center gap-2"><Btn variant="ok" className="!px-5 !py-1.5" onClick={() => startEdit(p)}>Ubah</Btn><Btn variant="no" className="!px-5 !py-1.5" onClick={() => { const id = p.id_pengumuman ?? p.id; if (id) api.remove(id); }}>Hapus</Btn></div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
