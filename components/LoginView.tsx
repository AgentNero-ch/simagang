"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Check, CheckCircle2, Eye, EyeOff, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { GunadarmaEmblem } from "@/components/Logo";
import { apiFetch } from "@/lib/api";
import { setSession } from "@/lib/session";
import { authenticate } from "@/lib/auth";

const OAUTH_ERROR_MSG: Record<string, string> = {
  google_not_configured:
    "Login Google belum dikonfigurasi. Isi GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET di file .env lalu restart server.",
  google_cancelled: "Proses masuk dengan akun Google dibatalkan.",
  google_state_invalid: "Sesi verifikasi Google tidak valid atau kedaluwarsa. Silakan coba lagi.",
  google_failed: "Gagal memverifikasi akun Google. Silakan coba kembali.",
  account_disabled: "Akun Anda dinonaktifkan oleh admin.",
  magic_invalid: "Tautan email tidak valid atau sudah kedaluwarsa. Silakan masuk secara manual.",
};

const features = [
  "Penerbitan surat rekomendasi resmi digital dengan verifikasi barcode",
  "Validasi syarat akademik otomatis untuk konversi beban 20 SKS",
  "Pelaporan logbook berkala & bimbingan bersama dosen prodi",
];

// Kredensial contoh untuk uji coba (lihat lib/auth.ts). Hapus kotak "Akun Demo" di bawah saat produksi.
const demo = [
  { peran: "Mahasiswa", user: "rahma.daniati", pass: "demo123", ket: "username & kata sandi bebas · login pertama: isi identitas" },
  { peran: "Admin", user: "admin.simagang@gmail.com", pass: "admin123", ket: "email Gmail + kata sandi admin" },
  { peran: "Dosen Pendamping", user: "hendra", pass: "dosen123", ket: "akun dibuat oleh admin" },
];

export function LoginView() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [resetNotice, setResetNotice] = useState("");
  const [googleLoading, setGoogleLoading] = useState(false);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotId, setForgotId] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState("");
  const [forgotResult, setForgotResult] = useState<{
    message: string;
    isGoogleAccount: boolean;
  } | null>(null);
  const forgotTriggerRef = useRef<HTMLButtonElement>(null);
  const forgotInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const errCode = params.get("error");
    const resetFlag = params.get("reset");
    if (errCode) {
      setError(OAUTH_ERROR_MSG[errCode] ?? "Gagal masuk dengan akun Google.");
      window.history.replaceState(null, "", "/login");
    } else if (resetFlag === "success") {
      setResetNotice(
        "Kata sandi berhasil diperbarui. Silakan masuk menggunakan kata sandi baru Anda."
      );
      window.history.replaceState(null, "", "/login");
    }
  }, []);

  useEffect(() => {
    if (!forgotOpen) return;
    const raf = window.requestAnimationFrame(() => {
      forgotInputRef.current?.focus();
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setForgotOpen(false);
        forgotTriggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey);
    };
  }, [forgotOpen]);

  const openForgotModal = () => {
    setForgotId(email.trim());
    setForgotError("");
    setForgotResult(null);
    setForgotOpen(true);
  };

  const closeForgotModal = () => {
    setForgotOpen(false);
    forgotTriggerRef.current?.focus();
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (forgotLoading) return;
    const trimmed = forgotId.trim();
    if (!trimmed) {
      setForgotError("Masukkan username atau email terdaftar.");
      return;
    }
    setForgotError("");
    setForgotResult(null);
    setForgotLoading(true);
    try {
      const res = await apiFetch<{
        ok: boolean;
        isGoogleAccount?: boolean;
        message: string;
      }>("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ identifier: trimmed }),
      });
      setForgotResult({
        message: res.message,
        isGoogleAccount: Boolean(res.isGoogleAccount),
      });
    } catch (err) {
      setForgotError(
        err instanceof Error
          ? err.message
          : "Gagal memproses permintaan atur ulang kata sandi."
      );
    } finally {
      setForgotLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authenticate(email, password);
    if (!res.ok) return setError(res.error);
    setError("");
    setSession(res.id, res.role);
    router.push(res.redirect); // mahasiswa baru -> /mahasiswa/identitas
  };

  const inputCls = "w-full rounded-xl border border-[#DCE5EF] bg-white px-4 py-3 text-sm text-[#263B5B] outline-none placeholder:text-[#A8B4C2] focus:border-[#6F91B8] focus:ring-2 focus:ring-[#6F91B8]/10";

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      {/* Panel kiri */}
      <section className="shell-dark hidden items-center justify-center bg-[#263B5B] p-10 text-white lg:flex">
        <div className="w-full max-w-lg space-y-4">
          <div className="rounded-3xl border border-white/25 bg-white/[0.07] p-9">
            <div className="flex items-center gap-4">
              <GunadarmaEmblem onDark size={56} className="h-14 w-14 rounded-2xl p-1.5 shadow-md" />
              <div>
                <p className="text-xs font-medium text-white/75">Portal Magang Universitas Gunadarma</p>
                <h1 className="font-editorial mt-1 text-4xl font-semibold leading-tight">SiMagang.</h1>
              </div>
            </div>
            <p className="mt-4 text-sm leading-7 text-white/75">Pengajuan surat rekomendasi digital, peninjauan konversi 20 SKS, dan evaluasi logbook kegiatan dalam satu platform terpadu.</p>
            <div className="my-7 h-px bg-white/25" />
            <p className="text-xs font-semibold text-white/65">Fitur Utama Portal:</p>
            <ul className="mt-4 space-y-3">
              {features.map((f) => (
                <li key={f} className="flex items-start gap-3 text-sm leading-6 text-white/80"><Check size={15} className="mt-1 shrink-0" /><span>{f}</span></li>
              ))}
            </ul>
          </div>
          <p className="pt-2 text-center text-xs text-white/65">© 2026 Universitas Gunadarma · Program Studi Sistem Informasi</p>
        </div>
      </section>

      {/* Panel kanan */}
      <section className="flex items-center justify-center bg-[#F5F7FA] px-5 py-10">
        <div className="w-full max-w-md">
          <div className="mb-5 flex items-center justify-center gap-3 lg:hidden">
            <GunadarmaEmblem size={44} className="h-11 w-11" />
            <div>
              <p className="font-editorial text-xl font-semibold leading-tight text-[#263B5B]">SiMagang.</p>
              <p className="text-[11px] font-medium text-[#718096]">Universitas Gunadarma</p>
            </div>
          </div>
          <form onSubmit={handleSubmit} className="rounded-3xl border border-[#E4EAF1] bg-white p-8 shadow-sm">
            <p className="text-xs font-semibold text-[#315780]">Portal Akademik SiMagang</p>
            <h2 className="font-editorial mt-2 text-3xl font-semibold text-[#263B5B]">Masuk Ke Akunmu</h2>
            <p className="mt-2 text-sm leading-6 text-[#718096]">Gunakan NPM atau akun pengelola untuk mengakses sistem SiMagang.</p>

            {resetNotice && <div role="status" className="mt-5 flex items-start gap-2 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-700"><CheckCircle2 size={15} className="mt-0.5 shrink-0" />{resetNotice}</div>}
            {error && <div role="alert" className="mt-5 flex items-start gap-2 rounded-xl bg-red-50 p-3 text-xs text-red-600"><AlertCircle size={15} className="mt-0.5 shrink-0" />{error}</div>}

            <label className="mt-6 block">
              <span className="mb-1.5 block text-xs font-semibold text-[#263B5B]">Username / Email</span>
              <input type="text" required value={email} onChange={(e) => { setEmail(e.target.value); setError(""); setResetNotice(""); }} placeholder="Masukkan Username / Email" autoComplete="username" className={inputCls} />
            </label>

            <div className="mt-5">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label htmlFor="login-password" className="text-xs font-semibold text-[#263B5B]">Kata Sandi</label>
                <button
                  ref={forgotTriggerRef}
                  type="button"
                  onClick={openForgotModal}
                  className="text-xs font-semibold text-[#315780] hover:underline"
                >
                  Lupa kata sandi?
                </button>
              </div>
              <div className="relative">
                <input id="login-password" type={show ? "text" : "password"} required value={password} onChange={(e) => { setPassword(e.target.value); setError(""); }} placeholder="Masukkan Kata Sandi" autoComplete="current-password" className={`${inputCls} pr-11`} />
                <button type="button" onClick={() => setShow(!show)} aria-label="Tampilkan kata sandi" className="absolute right-3 top-1/2 -translate-y-1/2 text-[#718096]">{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
              </div>
            </div>

            <button type="submit" className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#314563] py-3.5 text-xs font-bold tracking-wide text-white transition hover:bg-[#263B5B]">Masuk ke SiMagang <ArrowRight size={14} /></button>

            <div className="my-4 flex items-center gap-3 text-xs text-[#91A0B2]"><span className="h-px flex-1 bg-[#E4EAF1]" />atau<span className="h-px flex-1 bg-[#E4EAF1]" /></div>

            <button
              type="button"
              disabled={googleLoading}
              onClick={() => {
                setError("");
                setGoogleLoading(true);
                window.location.href = "/api/auth/google";
              }}
              className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#DCE5EF] bg-white py-3 text-xs font-bold tracking-wide text-[#263B5B] transition hover:bg-[#F5F8FC] disabled:opacity-60"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.24 1.25-.96 2.3-2.04 3.01l3.3 2.56c1.92-1.77 3.04-4.38 3.04-7.47 0-.72-.06-1.41-.19-2.08H12z" />
                <path fill="#4285F4" d="M23.8 12.2c0-.72-.06-1.41-.19-2.08H12v3.9h6.6c-.28 1.5-1.15 2.77-2.44 3.63l3.3 2.56c1.93-1.78 3.04-4.4 3.04-8.01z" opacity="0" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.3-2.56c-.92.62-2.1.99-3.63.99-2.79 0-5.15-1.88-6-4.42l-3.41 2.64C5.56 21.39 8.54 24 12 24z" />
                <path fill="#FBBC05" d="M6 15.11A7.2 7.2 0 0 1 5.62 12c0-1.08.19-2.12.53-3.11L2.74 6.25A11.96 11.96 0 0 0 0 12c0 1.94.46 3.77 1.27 5.39L6 15.11z" />
                <path fill="#4285F4" d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.94 1.19 15.23 0 12 0 7.31 0 3.26 2.69 1.27 6.61l3.41 2.64C5.53 6.63 8.59 4.75 12 4.75z" />
              </svg>
              {googleLoading ? "Mengarahkan ke Google..." : "Masuk dengan akun Google"}
            </button>

            <div className="my-5 flex items-center gap-3 text-[11px] text-[#A8B4C2]"><span className="h-px flex-1 bg-[#E4EAF1]" />Universitas Gunadarma<span className="h-px flex-1 bg-[#E4EAF1]" /></div>
            <p className="text-center text-xs text-[#4A5568]">Kembali ke <Link href="/" className="font-semibold text-[#263B5B] hover:underline">Halaman Utama</Link></p>
          </form>

          <div className="mt-5 rounded-2xl border border-dashed border-[#DCE5EF] bg-white/70 p-4">
            <p className="mb-2 text-[10px] font-bold tracking-wider text-[#91A0B2]">AKUN DEMO (klik untuk mengisi otomatis)</p>
            <ul className="space-y-1">
              {demo.map((d) => (
                <li key={d.peran}>
                  <button type="button" onClick={() => { setEmail(d.user); setPassword(d.pass); setError(""); }} className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left text-xs transition hover:bg-[#EAF1F8]">
                    <span className="min-w-0"><span className="block truncate font-semibold text-[#263B5B]">{d.user}</span><span className="block text-[10px] text-[#91A0B2]">{d.ket}</span></span>
                    <span className="shrink-0 text-[10px] text-[#315780]">{d.peran}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {forgotOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#172B45]/60 p-4 backdrop-blur-sm"
          onClick={closeForgotModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="forgot-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-[#E4EAF1] bg-white p-6 shadow-2xl sm:p-7"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E8EDF3] pb-4">
              <div>
                <p className="text-xs font-semibold text-[#315780]">Pemulihan Akun</p>
                <h2 id="forgot-modal-title" className="font-editorial mt-1 text-2xl font-semibold text-[#263B5B]">
                  Lupa Kata Sandi
                </h2>
              </div>
              <button
                type="button"
                onClick={closeForgotModal}
                aria-label="Tutup dialog lupa kata sandi"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F5F7FA] text-[#718096] transition hover:bg-[#EAF1F8]"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleForgotSubmit} className="mt-5 space-y-4">
              <p className="text-xs leading-5 text-[#4A5568]">
                Masukkan username atau email aktif yang terdaftar. Sistem akan mengirimkan tautan atur ulang kata sandi (berlaku 15 menit).
              </p>

              {forgotError && (
                <div role="alert" className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-xs text-red-600">
                  <AlertCircle size={15} className="mt-0.5 shrink-0" />
                  <span>{forgotError}</span>
                </div>
              )}

              {forgotResult && (
                <div
                  role="status"
                  className={`rounded-xl border p-3.5 text-xs leading-5 ${
                    forgotResult.isGoogleAccount
                      ? "border-[#C9D9EA] bg-[#EAF1F8] text-[#263B5B]"
                      : "border-emerald-200 bg-emerald-50 text-emerald-700"
                  }`}
                >
                  <p>{forgotResult.message}</p>
                  {forgotResult.isGoogleAccount && (
                    <button
                      type="button"
                      onClick={() => {
                        setGoogleLoading(true);
                        window.location.href = "/api/auth/google";
                      }}
                      className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#263B5B] py-2.5 text-xs font-bold text-white transition hover:bg-[#315780]"
                    >
                      Lanjut Masuk dengan akun Google
                    </button>
                  )}
                </div>
              )}

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-[#263B5B]">Username / Email Terdaftar</span>
                <input
                  ref={forgotInputRef}
                  type="text"
                  required
                  value={forgotId}
                  onChange={(e) => {
                    setForgotId(e.target.value);
                    setForgotError("");
                  }}
                  placeholder="Contoh: rahma.daniati atau email@gmail.com"
                  className={inputCls}
                />
              </label>

              <p className="text-[11px] leading-5 text-[#718096]">
                Tidak memiliki akses ke email terdaftar? Hubungi Admin Prodi Sistem Informasi.
              </p>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeForgotModal}
                  className="rounded-xl border border-[#DCE5EF] bg-white px-4 py-2.5 text-xs font-semibold text-[#4A5568] hover:bg-[#F5F8FC]"
                >
                  Tutup
                </button>
                <button
                  type="submit"
                  disabled={forgotLoading}
                  className="rounded-xl bg-[#314563] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#263B5B] disabled:opacity-60"
                >
                  {forgotLoading ? "Mengirim..." : "Kirim Tautan Reset"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}