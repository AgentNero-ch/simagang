"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { NavyBtn, Panel, SectionTitle, TextField } from "@/components/mhs-ui";
import { getCurrentUser, saveIdentitas, useSessionUser } from "@/lib/session";

export default function Registrasi() {
  const router = useRouter();
  const { user: sessionUser } = useSessionUser();
  const [nama, setNama] = useState("");
  const [npm, setNpm] = useState("");
  const [email, setEmail] = useState("");
  const [kelas, setKelas] = useState("");
  const [npmSanitizedNote, setNpmSanitizedNote] = useState(false);
  const [user, setUser] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);

  const isGoogleAccount = sessionUser?.auth_provider === "google";

  useEffect(() => {
    setUser(sessionUser?.username ?? getCurrentUser());
    if (sessionUser?.nama_lengkap) {
      setNama((prev) => prev || sessionUser.nama_lengkap);
    }
    if (sessionUser?.email) {
      setEmail((prev) => prev || sessionUser.email);
    }
    if (sessionUser?.identitas) {
      router.replace("/mahasiswa");
    }
  }, [sessionUser, router]);

  const npmValid = /^(101|111)\d{5}$/.test(npm);
  const emailTrim = email.trim().toLowerCase();
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim);
  const kelasNorm = kelas.trim().toUpperCase();
  const kelasValid = /^[34][A-Z]{2}\d{2}$/.test(kelasNorm);
  const kelasTingkatRendah = /^[12]/.test(kelasNorm);
  const valid = nama.trim().length > 0 && npmValid && emailValid && kelasValid;

  const simpan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || saving) return;
    if (!nama.trim()) {
      setErr("Nama lengkap wajib diisi.");
      return;
    }
    if (!npmValid) {
      setErr("NPM wajib 8 digit angka dan diawali 101 atau 111.");
      return;
    }
    if (!emailValid) {
      setErr("Masukkan alamat email aktif yang valid.");
      return;
    }
    if (!kelasValid) {
      setErr(
        kelasTingkatRendah
          ? "Mahasiswa tingkat 1 dan 2 belum dapat masuk ke sistem maupun mengajukan magang. Layanan hanya untuk tingkat 3 dan 4 (contoh: 3KA01, 4KA01)."
          : "Kelas wajib diisi dengan format tingkat 3 atau 4 (contoh: 3KA01, 4KA01)."
      );
      return;
    }
    setErr("");
    setSaving(true);
    try {
      await saveIdentitas(user, {
        nama: nama.trim(),
        npm,
        email: emailTrim,
        kelas: kelasNorm,
      });
      router.replace("/mahasiswa");
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Gagal menyimpan identitas.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl pt-4">
      <h1 className="text-3xl font-extrabold text-black">Lengkapi Identitas</h1>
      <p className="mt-2 text-xs text-[#718096]">Lengkapi identitas diri Anda sebelum menggunakan layanan SiMagang.</p>

      <form onSubmit={simpan} className="mt-6">
        <Panel>
          <SectionTitle hint="Pastikan data yang dimasukkan sudah benar.">Informasi Mahasiswa</SectionTitle>
          <div className="mb-5 flex items-start gap-3 rounded-2xl border border-[#F2D59B] bg-[#FFF8E6] px-4 py-3.5">
            <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[#B7791F]" />
            <div>
              <p className="text-xs font-semibold text-[#B7791F]">Perhatian: Data Bersifat Permanen</p>
              <p className="mt-1 text-xs leading-5 text-[#7B5B0A]">
                Pastikan Nama Lengkap dan NPM yang Anda masukkan sudah benar dan sesuai dengan data resmi kampus (KTM/KRS). Setelah disimpan, Nama Lengkap dan NPM bersifat permanen serta tidak dapat diubah atau diedit kembali karena akan digunakan secara otomatis pada seluruh dokumen resmi magang.
              </p>
            </div>
          </div>
          <div className="space-y-4">
            <TextField
              label="Nama lengkap"
              required
              value={nama}
              onChange={(v) => { setNama(v); setErr(""); }}
              placeholder="Masukkan Nama Lengkap"
            />
            <div>
              <TextField
                label="Nomor pokok mahasiswa (NPM)"
                required
                value={npm}
                onChange={(v) => {
                  const clean = v.replace(/\D/g, "").slice(0, 8);
                  setNpmSanitizedNote(clean !== v && v.length > 0 && clean.length < 8);
                  setNpm(clean);
                  setErr("");
                }}
                placeholder="Masukkan NPM"
                hint="NPM harus terdiri dari tepat 8 digit angka (diawali 101 atau 111)."
              />
              {npm.length > 0 && !npmValid && (
                <p className="mt-1.5 text-[11px] font-semibold text-amber-700">
                  {npmSanitizedNote ? "Karakter selain angka diabaikan. " : ""}
                  NPM harus 8 digit angka diawali 101 atau 111.
                </p>
              )}
            </div>
            <div>
              <TextField
                label="Email aktif"
                required
                type="email"
                value={email}
                readOnly={isGoogleAccount}
                onChange={(v) => { setEmail(v); setErr(""); }}
                placeholder="Contoh: nama@gmail.com"
                hint={
                  isGoogleAccount
                    ? "Email mengikuti Akun Google yang digunakan untuk masuk."
                    : "Gunakan email aktif untuk menerima notifikasi dan tautan cepat SiMagang."
                }
              />
              {!isGoogleAccount && email.trim().length > 0 && !emailValid && (
                <p className="mt-1.5 text-[11px] font-semibold text-amber-700">
                  Format email belum valid (contoh: nama@gmail.com).
                </p>
              )}
            </div>
            <div>
              <TextField
                label="Kelas"
                required
                value={kelas}
                onChange={(v) => {
                  setKelas(v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6));
                  setErr("");
                }}
                placeholder="Contoh: 3KA01 atau 4KA01"
                hint="Hanya mahasiswa tingkat 3 dan 4 (contoh: 3KA01, 4KA01) yang dapat mengakses SiMagang."
              />
              {kelasNorm.length > 0 && !kelasValid && (
                <p className="mt-1.5 text-[11px] font-semibold text-red-600">
                  {kelasTingkatRendah
                    ? "Mahasiswa di bawah tingkat 3 belum dapat masuk ke sistem maupun mengajukan magang."
                    : "Format kelas harus tingkat 3 atau 4 (contoh: 3KA01, 4KA01)."}
                </p>
              )}
            </div>
            {err && <p className="text-xs font-semibold text-red-600">{err}</p>}
          </div>
          <div className="mt-6 border-t border-[#E4EAF1] pt-5">
            <NavyBtn type="submit" disabled={!valid || saving} className="w-full">{saving ? "Menyimpan..." : "Simpan"} <ArrowRight size={14} /></NavyBtn>
          </div>
        </Panel>
      </form>
    </div>
  );
}
