"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, Eye, EyeOff, KeyRound, Lock, Mail, Trash2, User } from "lucide-react";
import { Modal } from "@/components/adm-ui";
import { GhostBtn, NavyBtn, PageHead, Panel, SectionTitle, TextField } from "@/components/mhs-ui";
import { apiFetch } from "@/lib/api";
import { refreshSessionUser } from "@/lib/session";

type ProfileData = {
  id_user: number;
  username: string;
  email: string;
  nama_lengkap: string;
  role: string;
  auth_provider?: string;
  npm: string | null;
  kelas: string | null;
  foto_profil: string | null;
  akademik: {
    data: {
      ipk: number;
      semester: number;
      jumlah_magang_terpakai: number;
    };
  } | null;
};

export default function ProfilMahasiswa() {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [photoMsg, setPhotoMsg] = useState("");
  const [photoErr, setPhotoErr] = useState("");
  const [uploading, setUploading] = useState(false);
  const photoRef = useRef<HTMLInputElement>(null);

  const [showPassModal, setShowPassModal] = useState(false);
  const [oldPass, setOldPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [passErr, setPassErr] = useState("");
  const [passMsg, setPassMsg] = useState("");
  const [savingPass, setSavingPass] = useState(false);

  const [showEmailModal, setShowEmailModal] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [emailErr, setEmailErr] = useState("");
  const [emailMsg, setEmailMsg] = useState("");
  const [savingEmail, setSavingEmail] = useState(false);

  const loadProfile = async () => {
    try {
      const res = await apiFetch<{ ok: boolean; profile: ProfileData }>("/api/profile");
      setProfile(res.profile);
    } catch {
      // handled by layout session guard
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const initials = (profile?.nama_lengkap || "MH")
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const handleUploadPhoto = async (picked: FileList | null) => {
    const file = picked?.[0];
    if (!file) return;
    if (!/\.(jpe?g|png|webp)$/i.test(file.name)) {
      setPhotoErr("Format foto harus JPG, PNG, atau WEBP.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setPhotoErr("Ukuran foto maksimal 2 MB.");
      return;
    }

    setPhotoErr("");
    setPhotoMsg("");
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await apiFetch<{ ok: boolean; foto_profil: string | null }>(
        "/api/profile/photo",
        { method: "POST", body: fd }
      );
      setProfile((p) => (p ? { ...p, foto_profil: res.foto_profil } : p));
      await refreshSessionUser();
      setPhotoMsg("Foto profil berhasil diperbarui.");
    } catch (err) {
      setPhotoErr(err instanceof Error ? err.message : "Gagal mengunggah foto profil.");
    } finally {
      setUploading(false);
    }
  };

  const handleDeletePhoto = async () => {
    if (uploading) return;
    setPhotoErr("");
    setPhotoMsg("");
    setUploading(true);
    try {
      await apiFetch("/api/profile/photo", { method: "DELETE" });
      setProfile((p) => (p ? { ...p, foto_profil: null } : p));
      await refreshSessionUser();
      setPhotoMsg("Foto profil berhasil dihapus.");
    } catch (err) {
      setPhotoErr(err instanceof Error ? err.message : "Gagal menghapus foto profil.");
    } finally {
      setUploading(false);
    }
  };

  const openPassModal = () => {
    setOldPass("");
    setNewPass("");
    setConfirmPass("");
    setShowOld(false);
    setShowNew(false);
    setShowConfirm(false);
    setPassErr("");
    setShowPassModal(true);
  };

  const submitPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingPass) return;
    if (!oldPass) return setPassErr("Kata sandi lama wajib diisi.");
    if (newPass.length < 6) return setPassErr("Kata sandi baru minimal 6 karakter.");
    if (newPass !== confirmPass) return setPassErr("Konfirmasi kata sandi baru tidak cocok.");
    if (newPass === oldPass) return setPassErr("Kata sandi baru tidak boleh sama dengan kata sandi lama.");

    setPassErr("");
    setSavingPass(true);
    try {
      await apiFetch("/api/profile/password", {
        method: "PATCH",
        body: JSON.stringify({
          password_lama: oldPass,
          password_baru: newPass,
          konfirmasi_password: confirmPass,
        }),
      });
      setShowPassModal(false);
      setPassMsg("Kata sandi berhasil diperbarui.");
    } catch (err) {
      setPassErr(err instanceof Error ? err.message : "Gagal mengganti kata sandi.");
    } finally {
      setSavingPass(false);
    }
  };

  const openEmailModal = () => {
    setNewEmail(profile?.email ?? "");
    setEmailErr("");
    setShowEmailModal(true);
  };

  const submitEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingEmail) return;
    const trimmed = newEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      return setEmailErr("Masukkan format email yang valid.");
    }

    setEmailErr("");
    setSavingEmail(true);
    try {
      const res = await apiFetch<{ ok: boolean; email: string }>("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({ email: trimmed }),
      });
      setProfile((p) => (p ? { ...p, email: res.email } : p));
      await refreshSessionUser();
      setShowEmailModal(false);
      setEmailMsg("Email berhasil diperbarui.");
    } catch (err) {
      setEmailErr(err instanceof Error ? err.message : "Gagal memperbarui email.");
    } finally {
      setSavingEmail(false);
    }
  };

  const passInputCls =
    "w-full rounded-xl border border-[#DCE5EF] bg-white px-4 py-3 pr-11 text-xs text-[#263B5B] outline-none placeholder:text-[#A8B4C2] focus:border-[#6F91B8] focus:ring-2 focus:ring-[#6F91B8]/10";

  if (loading && !profile) return null;

  return (
    <>
      <PageHead
        pill="AKUN MAHASISWA"
        title="Profil Saya"
        desc="Kelola foto profil, lihat identitas akademik terdaftar, dan perbarui kata sandi akun SiMagang Anda."
        icon={<User size={22} />}
      />

      <div className="space-y-6">
        <Panel>
          <SectionTitle hint="Unggah foto formal atau pas foto berformat JPG, PNG, atau WEBP (maksimal 2 MB).">
            Foto Profil
          </SectionTitle>
          <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
            {profile?.foto_profil ? (
              <img
                src={profile.foto_profil}
                alt={profile.nama_lengkap || "Foto profil"}
                className="h-24 w-24 shrink-0 rounded-full border border-[#DCE5EF] object-cover"
              />
            ) : (
              <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-[#315780] text-2xl font-extrabold text-white">
                {initials}
              </div>
            )}
            <div className="space-y-3">
              <div className="flex flex-wrap gap-3">
                <input
                  ref={photoRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                  className="hidden"
                  onChange={(e) => {
                    handleUploadPhoto(e.target.files);
                    e.target.value = "";
                  }}
                />
                <GhostBtn disabled={uploading} onClick={() => photoRef.current?.click()}>
                  <Camera size={14} />
                  {uploading ? "Mengunggah..." : profile?.foto_profil ? "Ubah Foto Profil" : "Unggah Foto Profil"}
                </GhostBtn>
                {profile?.foto_profil && (
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={handleDeletePhoto}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#F6C9C9] bg-[#FDECEC] px-4 py-3 text-xs font-semibold text-[#D14343] transition hover:bg-[#FBDCDC] disabled:opacity-50"
                  >
                    <Trash2 size={14} />
                    Hapus Foto
                  </button>
                )}
              </div>
              {photoErr && <p className="text-xs font-semibold text-red-600">{photoErr}</p>}
              {photoMsg && (
                <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 size={14} />
                  {photoMsg}
                </p>
              )}
            </div>
          </div>
        </Panel>

        <Panel>
          <SectionTitle>Identitas Mahasiswa</SectionTitle>
          <div className="mb-5 flex items-start gap-3 rounded-2xl border border-[#DCE5EF] bg-[#F5F8FC] px-4 py-3.5">
            <Lock size={15} className="mt-0.5 shrink-0 text-[#315780]" />
            <p className="text-xs leading-5 text-[#4A5568]">
              Nama Lengkap dan NPM bersifat permanen dan tidak dapat diubah setelah pendaftaran awal untuk menjaga keabsahan dokumen surat rekomendasi maupun konversi nilai.
            </p>
          </div>
          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <TextField label="Nama Lengkap" value={profile?.nama_lengkap ?? "-"} readOnly />
            <TextField label="NPM / Nomor Pokok Mahasiswa" value={profile?.npm ?? "-"} readOnly />
            <TextField label="Username" value={profile?.username ?? "-"} readOnly />
            <div>
              <div className="flex items-end gap-2">
                <TextField
                  className="flex-1"
                  label="Email"
                  value={profile?.email ?? "-"}
                  readOnly
                  hint={
                    profile?.auth_provider === "google"
                      ? "Terhubung dengan Akun Google"
                      : "Digunakan untuk menerima notifikasi dan tautan cepat SiMagang."
                  }
                />
                {profile?.auth_provider !== "google" && (
                  <GhostBtn className="mb-[22px] shrink-0 !px-3.5 !py-3 !text-[11px]" onClick={openEmailModal}>
                    <Mail size={13} /> Ubah Email
                  </GhostBtn>
                )}
              </div>
              {emailMsg && (
                <p className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 size={14} />
                  {emailMsg}
                </p>
              )}
            </div>
            <TextField label="Kelas" value={profile?.kelas || "-"} readOnly />
            <TextField label="Program Studi" value="Sistem Informasi" readOnly />
          </div>
        </Panel>

        <Panel>
          <SectionTitle hint={profile?.auth_provider === "google" ? "Autentikasi akun dikelola langsung melalui Google OAuth 2.0." : "Gunakan kata sandi yang kuat dan minimal 6 karakter untuk menjaga keamanan akun Anda."}>
            Keamanan Akun
          </SectionTitle>
          {profile?.auth_provider === "google" ? (
            <div className="flex items-start gap-3 rounded-2xl border border-[#DCE5EF] bg-[#F5F8FC] px-4 py-3.5">
              <KeyRound size={16} className="mt-0.5 shrink-0 text-[#315780]" />
              <div>
                <p className="text-xs font-bold text-black">Terhubung dengan Akun Google</p>
                <p className="mt-1 text-[11px] leading-5 text-[#4A5568]">
                  Akun ini masuk menggunakan Google. Pengelolaan kata sandi dilakukan melalui Akun Google Anda.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-bold text-black">Kata Sandi Akun</p>
                <p className="mt-1 text-[11px] text-[#718096]">
                  Anda perlu memasukkan kata sandi lama sebelum mengganti dengan kata sandi baru.
                </p>
                {passMsg && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 size={14} />
                    {passMsg}
                  </p>
                )}
              </div>
              <NavyBtn onClick={openPassModal}>
                <KeyRound size={14} />
                Ganti Password
              </NavyBtn>
            </div>
          )}
        </Panel>
      </div>

      <Modal open={showPassModal} onClose={() => setShowPassModal(false)} title="Ganti Password">
        <form onSubmit={submitPassword} className="space-y-4">
          {passErr && (
            <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-600">
              {passErr}
            </p>
          )}

          <label className="block">
            <span className="mb-2 block text-[10px] font-bold uppercase tracking-wider text-[#718096]">
              Password Lama
            </span>
            <div className="relative">
              <input
                type={showOld ? "text" : "password"}
                required
                value={oldPass}
                onChange={(e) => {
                  setOldPass(e.target.value);
                  setPassErr("");
                }}
                placeholder="Masukkan password lama"
                className={passInputCls}
              />
              <button
                type="button"
                onClick={() => setShowOld((v) => !v)}
                aria-label="Tampilkan password lama"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#718096]"
              >
                {showOld ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </label>

          <label className="block">
            <span className="mb-2 block text-[10px] font-bold uppercase tracking-wider text-[#718096]">
              Password Baru
            </span>
            <div className="relative">
              <input
                type={showNew ? "text" : "password"}
                required
                value={newPass}
                onChange={(e) => {
                  setNewPass(e.target.value);
                  setPassErr("");
                }}
                placeholder="Minimal 6 karakter"
                className={passInputCls}
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                aria-label="Tampilkan password baru"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#718096]"
              >
                {showNew ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </label>

          <label className="block">
            <span className="mb-2 block text-[10px] font-bold uppercase tracking-wider text-[#718096]">
              Konfirmasi Password Baru
            </span>
            <div className="relative">
              <input
                type={showConfirm ? "text" : "password"}
                required
                value={confirmPass}
                onChange={(e) => {
                  setConfirmPass(e.target.value);
                  setPassErr("");
                }}
                placeholder="Ulangi password baru"
                className={passInputCls}
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                aria-label="Tampilkan konfirmasi password baru"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#718096]"
              >
                {showConfirm ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </label>

          <div className="flex justify-end gap-3 border-t border-[#E4EAF1] pt-4">
            <GhostBtn onClick={() => setShowPassModal(false)}>Batal</GhostBtn>
            <NavyBtn type="submit" disabled={savingPass} className="!py-3">
              {savingPass ? "Menyimpan..." : "Simpan Password"}
            </NavyBtn>
          </div>
        </form>
      </Modal>

      <Modal open={showEmailModal} onClose={() => setShowEmailModal(false)} title="Ubah Email Aktif">
        <form onSubmit={submitEmail} className="space-y-4">
          {emailErr && (
            <p className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-600">
              {emailErr}
            </p>
          )}
          <TextField
            label="Email Baru *"
            type="email"
            required
            value={newEmail}
            onChange={(v) => {
              setNewEmail(v);
              setEmailErr("");
            }}
            placeholder="Contoh: nama@gmail.com"
            hint="Pastikan email aktif agar notifikasi dan Magic Link SiMagang dapat diterima."
          />
          <div className="flex justify-end gap-3 border-t border-[#E4EAF1] pt-4">
            <GhostBtn onClick={() => setShowEmailModal(false)}>Batal</GhostBtn>
            <NavyBtn type="submit" disabled={savingEmail} className="!py-3">
              {savingEmail ? "Menyimpan..." : "Simpan Email"}
            </NavyBtn>
          </div>
        </form>
      </Modal>
    </>
  );
}
