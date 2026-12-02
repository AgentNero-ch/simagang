"use client";

import { useState } from "react";
import { Check, Copy, KeyRound, Pencil, Plus, Search, Trash2, UserCheck, UserX, Wand2 } from "lucide-react";
import { Btn, Field, Grid, Head, Modal, Person, StatusChip, Td } from "@/components/adm-ui";
import { Dosen, useDosen } from "@/lib/admin-store";
import { isReserved } from "@/lib/auth";

type Form = { nama: string; nip: string; email: string; username: string; password: string; status: "Aktif" | "Nonaktif" };
const empty: Form = { nama: "", nip: "", email: "", username: "", password: "", status: "Aktif" };
const genPass = () => { const c = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789"; return Array.from({ length: 10 }, () => c[Math.floor(Math.random() * c.length)]).join(""); };

export default function KelolaDosen() {
  const { dosen, add, update, remove } = useDosen();
  const [q, setQ] = useState("");
  const [modal, setModal] = useState<null | "add" | "edit">(null);
  const [editing, setEditing] = useState<Dosen | null>(null);
  const [form, setForm] = useState<Form>(empty);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<{ username: string; password: string; nama: string } | null>(null);
  const [del, setDel] = useState<Dosen | null>(null);
  const [delErr, setDelErr] = useState("");
  const [copied, setCopied] = useState("");
  const set = (k: keyof Form) => (v: string) => { setForm((p) => ({ ...p, [k]: v })); setError(""); };

  const list = dosen.filter((d) => [d.nama, d.nip, d.username, d.email].some((x) => x.toLowerCase().includes(q.toLowerCase())));
  const aktif = dosen.filter((d) => d.status === "Aktif").length;

  const openAdd = () => { setForm({ ...empty, password: genPass() }); setEditing(null); setCreated(null); setError(""); setModal("add"); };
  const openEdit = (d: Dosen) => { setForm({ nama: d.nama, nip: d.nip, email: d.email, username: d.username, password: "", status: d.status }); setEditing(d); setCreated(null); setError(""); setModal("edit"); };
  const close = () => { setModal(null); setEditing(null); setCreated(null); };

  const simpan = async (e: React.FormEvent) => {
    e.preventDefault();
    const username = form.username.trim().toLowerCase();
    const email = form.email.trim().toLowerCase();
    if (!form.nama.trim() || !form.nip.trim() || !email || !username) return setError("Nama, NIP/NIDN, email, dan username wajib diisi.");
    if (/\s/.test(username)) return setError("Username tidak boleh mengandung spasi.");
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Format email tidak valid.");
    if (isReserved(username) || isReserved(email)) return setError("Username/email ini sudah dipakai akun admin atau mahasiswa.");
    const dup = dosen.find((d) => d.id !== editing?.id && (d.username.toLowerCase() === username || d.email.toLowerCase() === email));
    if (dup) return setError("Username atau email sudah dipakai dosen lain.");
    try {
      if (modal === "add") {
        if (form.password.length < 6) return setError("Kata sandi minimal 6 karakter.");
        await add({ nama: form.nama.trim(), nip: form.nip.trim(), email, username, password: form.password, status: form.status });
        setCreated({ username, password: form.password, nama: form.nama.trim() });
      } else if (editing) {
        if (form.password && form.password.length < 6) return setError("Kata sandi baru minimal 6 karakter.");
        await update(editing.id, { nama: form.nama.trim(), nip: form.nip.trim(), email, username, status: form.status, ...(form.password ? { password: form.password } : {}) });
        if (form.password) setCreated({ username, password: form.password, nama: form.nama.trim() });
        else close();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan akun dosen.");
    }
  };

  const salin = async (label: string, text: string) => { try { await navigator.clipboard.writeText(text); setCopied(label); setTimeout(() => setCopied(""), 1500); } catch {} };

  return (
    <>
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <Head pill="MANAJEMEN AKUN" title="Kelola Dosen Pendamping" desc="Tambah dosen pendamping, buat akun login (username & kata sandi), ubah data, atau hapus." />
        <Btn className="mb-6 !px-5 !py-2.5" onClick={openAdd}><Plus size={13} />Tambah Dosen</Btn>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {[["Total Dosen", dosen.length, "text-black"], ["Akun Aktif", aktif, "text-[#2F855A]"], ["Akun Nonaktif", dosen.length - aktif, "text-[#718096]"]].map(([t, v, col]) => (
          <div key={t as string} className="rounded-xl border border-[#E4EAF1] bg-white p-5 shadow-[3px_3px_0_rgba(38,59,91,0.18)]"><p className="text-[11px] font-semibold text-[#4A5568]">{t}</p><p className={`mt-2 text-3xl font-extrabold ${col}`}>{v}</p></div>
        ))}
      </div>

      <div className="relative mb-4"><Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8A9AAF]" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama, NIP, username, atau email..." className="w-full rounded-full border border-[#DCE5EF] bg-white py-2.5 pl-10 pr-4 text-xs outline-none focus:border-[#6F91B8]" /></div>

      <Grid head={["DOSEN PENDAMPING", "USERNAME / EMAIL", "STATUS AKUN", "DIBUAT", "TINDAKAN"]} min={860}>
        {list.map((d) => (
          <tr key={d.id}>
            <Td><Person nama={d.nama} npm={`NIP/NIDN : ${d.nip}`} /></Td>
            <Td><p className="flex items-center gap-1.5 text-[13px] font-extrabold text-black"><KeyRound size={12} className="text-[#718096]" />{d.username}</p><p className="mt-0.5 text-[10px] text-[#91A0B2]">{d.email}</p></Td>
            <Td><StatusChip tone={d.status === "Aktif" ? "green" : "gray"}>{d.status}</StatusChip></Td>
            <Td className="text-[#718096]">{d.dibuat}</Td>
            <Td>
              <div className="flex flex-wrap gap-2">
                <Btn variant="outline" className="!px-3 !py-1.5" onClick={() => openEdit(d)}><Pencil size={11} />Ubah</Btn>
                <Btn variant="outline" className="!px-3 !py-1.5" onClick={() => update(d.id, { status: d.status === "Aktif" ? "Nonaktif" : "Aktif" })}>{d.status === "Aktif" ? <><UserX size={11} />Nonaktifkan</> : <><UserCheck size={11} />Aktifkan</>}</Btn>
                <Btn variant="no" className="!px-3 !py-1.5" onClick={() => { setDelErr(""); setDel(d); }}><Trash2 size={11} />Hapus</Btn>
              </div>
            </Td>
          </tr>
        ))}
        {list.length === 0 && <tr><td colSpan={5} className="px-5 py-10 text-center text-xs text-[#718096]">Belum ada dosen pendamping. Klik "Tambah Dosen" untuk membuat akun.</td></tr>}
      </Grid>

      {/* Tambah / ubah */}
      <Modal open={modal !== null} onClose={close} title={created ? "Akun Siap Digunakan" : modal === "add" ? "Tambah Dosen Pendamping" : "Ubah Dosen Pendamping"}>
        {created ? (
          <div className="space-y-4">
            <p className="text-xs leading-6 text-[#4A5568]">Akun untuk <b>{created.nama}</b> berhasil disimpan. Berikan kredensial berikut kepada dosen. Kata sandi hanya ditampilkan di sini.</p>
            {[["Username", created.username], ["Kata sandi", created.password]].map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-3 rounded-xl border border-[#E4EAF1] bg-[#F9FAFC] px-4 py-3">
                <div><p className="text-[10px] font-bold uppercase tracking-wider text-[#718096]">{k}</p><p className="mt-0.5 font-mono text-sm font-bold text-black">{v}</p></div>
                <Btn variant="outline" className="!px-3 !py-1.5" onClick={() => salin(k, v)}>{copied === k ? <><Check size={11} />Tersalin</> : <><Copy size={11} />Salin</>}</Btn>
              </div>
            ))}
            <Btn className="w-full !py-2.5" onClick={close}>Selesai</Btn>
          </div>
        ) : (
          <form onSubmit={simpan} className="space-y-4">
            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-600">{error}</p>}
            <Field label="Nama lengkap & gelar" value={form.nama} onChange={set("nama")} placeholder="Contoh: Dr. Ir. Hendra Wijaya, M.T." />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="NIP / NIDN" value={form.nip} onChange={set("nip")} placeholder="Contoh: 197805122005011002" />
              <Field label="Email" type="email" value={form.email} onChange={set("email")} placeholder="nama@gunadarma.ac.id" />
            </div>
            <div className="rounded-2xl border border-[#E4EAF1] bg-[#F9FAFC] p-4">
              <p className="mb-3 text-[10px] font-bold tracking-wider text-[#315780]">AKUN LOGIN</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Username" value={form.username} onChange={set("username")} placeholder="Contoh: hendra" />
                <label className="block">
                  <span className="mb-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#718096]">{modal === "add" ? "Kata sandi" : "Kata sandi baru"}<button type="button" onClick={() => set("password")(genPass())} className="flex items-center gap-1 text-[10px] font-semibold normal-case tracking-normal text-[#315780] hover:underline"><Wand2 size={10} />Buat otomatis</button></span>
                  <input value={form.password} onChange={(e) => set("password")(e.target.value)} placeholder={modal === "edit" ? "Kosongkan jika tidak diubah" : "Minimal 6 karakter"} className="w-full rounded-xl border border-[#DCE5EF] bg-white px-4 py-3 font-mono text-xs outline-none focus:border-[#6F91B8] focus:ring-2 focus:ring-[#6F91B8]/10" />
                </label>
              </div>
              <label className="mt-4 block"><span className="mb-2 block text-[10px] font-bold uppercase tracking-wider text-[#718096]">Status akun</span>
                <select value={form.status} onChange={(e) => set("status")(e.target.value)} className="w-full rounded-xl border border-[#DCE5EF] bg-white px-4 py-3 text-xs outline-none focus:border-[#6F91B8]"><option>Aktif</option><option>Nonaktif</option></select>
              </label>
              <p className="mt-2 text-[10px] text-[#91A0B2]">Dosen hanya bisa login jika akun berstatus Aktif.</p>
            </div>
            <div className="flex justify-end gap-3 pt-1"><Btn variant="outline" onClick={close}>Batal</Btn><Btn type="submit">{modal === "add" ? "Buat Akun" : "Simpan Perubahan"}</Btn>
            </div>
          </form>
        )}
      </Modal>

      {/* Konfirmasi hapus */}
      <Modal open={!!del} onClose={() => { setDel(null); setDelErr(""); }} title="Hapus Dosen Pendamping">
        {del && (
          <div className="space-y-4">
            {delErr && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-600">{delErr}</p>}
            <p className="text-sm leading-7 text-[#4A5568]">Hapus <b>{del.nama}</b>? Akun login dosen ini akan dihapus dan tidak bisa digunakan lagi. Tindakan ini tidak dapat dibatalkan.</p>
            <div className="flex justify-end gap-3"><Btn variant="outline" onClick={() => { setDel(null); setDelErr(""); }}>Batal</Btn><Btn variant="danger" onClick={async () => {
              try {
                await remove(del.id);
                setDel(null);
                setDelErr("");
              } catch (err) {
                setDelErr(err instanceof Error ? err.message : "Gagal menghapus dosen.");
              }
            }}><Trash2 size={12} />Ya, Hapus</Btn></div>
          </div>
        )}
      </Modal>
    </>
  );
}