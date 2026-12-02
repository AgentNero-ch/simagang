"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AlertCircle, ArrowRight, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { GunadarmaEmblem } from "@/components/Logo";
import { apiFetch } from "@/lib/api";

function ResetPasswordInner() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") ?? "";

  const [checking, setChecking] = useState(true);
  const [tokenError, setTokenError] = useState("");
  const [accountInfo, setAccountInfo] = useState<{
    username: string;
    maskedEmail: string;
  } | null>(null);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitErr, setSubmitErr] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!token) {
      setTokenError("Tautan atur ulang kata sandi tidak ditemukan atau tidak valid.");
      setChecking(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const res = await apiFetch<{
          ok: boolean;
          username: string;
          maskedEmail: string;
        }>(`/api/auth/reset-password?token=${encodeURIComponent(token)}`);
        if (!cancelled) {
          setAccountInfo({ username: res.username, maskedEmail: res.maskedEmail });
        }
      } catch (e) {
        if (!cancelled) {
          setTokenError(
            e instanceof Error
              ? e.message
              : "Tautan atur ulang kata sandi tidak valid atau sudah kedaluwarsa."
          );
        }
      } finally {
        if (!cancelled) setChecking(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (newPassword.length < 6) {
      setSubmitErr("Kata sandi baru minimal 6 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setSubmitErr("Konfirmasi kata sandi tidak cocok.");
      return;
    }

    setSubmitErr("");
    setSubmitting(true);
    try {
      await apiFetch("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({
          token,
          new_password: newPassword,
          confirm_password: confirmPassword,
        }),
      });
      setDone(true);
      window.setTimeout(() => {
        router.replace("/login?reset=success");
      }, 1400);
    } catch (e) {
      setSubmitErr(
        e instanceof Error ? e.message : "Gagal memperbarui kata sandi."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    "w-full rounded-xl border border-[#DCE5EF] bg-white px-4 py-3 pr-11 text-sm text-[#263B5B] outline-none placeholder:text-[#A8B4C2] focus:border-[#6F91B8] focus:ring-2 focus:ring-[#6F91B8]/10";

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F5F7FA] px-5 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-3">
          <GunadarmaEmblem size={44} className="h-11 w-11" />
          <div>
            <p className="font-editorial text-xl font-semibold leading-tight text-[#263B5B]">
              SiMagang.
            </p>
            <p className="text-[11px] font-medium text-[#718096]">
              Universitas Gunadarma · Prodi Sistem Informasi
            </p>
          </div>
        </div>

        <div className="rounded-3xl border border-[#E4EAF1] bg-white p-8 shadow-sm">
          <p className="text-xs font-semibold text-[#315780]">Keamanan Akun</p>
          <h1 className="font-editorial mt-1.5 text-2xl font-semibold text-[#263B5B] sm:text-3xl">
            Atur Ulang Kata Sandi
          </h1>

          {checking && (
            <div className="mt-6 flex items-center gap-2.5 rounded-xl bg-[#F5F8FC] p-4 text-xs text-[#315780]">
              <Loader2 size={16} className="animate-spin" />
              <span>Memeriksa keabsahan tautan atur ulang kata sandi...</span>
            </div>
          )}

          {!checking && tokenError && (
            <div className="mt-5 space-y-5">
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl bg-red-50 p-3.5 text-xs leading-5 text-red-700"
              >
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <span>{tokenError}</span>
              </div>
              <Link
                href="/login"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#314563] py-3 text-xs font-bold text-white transition hover:bg-[#263B5B]"
              >
                Kembali ke Halaman Masuk
              </Link>
            </div>
          )}

          {!checking && !tokenError && accountInfo && !done && (
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <p className="text-xs leading-5 text-[#4A5568]">
                Buat kata sandi baru untuk akun{" "}
                <strong className="text-[#263B5B]">{accountInfo.username}</strong>{" "}
                ({accountInfo.maskedEmail}).
              </p>

              {submitErr && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-xs text-red-600"
                >
                  <AlertCircle size={15} className="mt-0.5 shrink-0" />
                  <span>{submitErr}</span>
                </div>
              )}

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-[#263B5B]">
                  Kata Sandi Baru
                </span>
                <div className="relative">
                  <input
                    type={showNew ? "text" : "password"}
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      setSubmitErr("");
                    }}
                    placeholder="Minimal 6 karakter"
                    autoComplete="new-password"
                    className={inputCls}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((v) => !v)}
                    aria-label={
                      showNew ? "Sembunyikan kata sandi baru" : "Tampilkan kata sandi baru"
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#718096]"
                  >
                    {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-[#263B5B]">
                  Konfirmasi Kata Sandi Baru
                </span>
                <div className="relative">
                  <input
                    type={showConfirm ? "text" : "password"}
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setSubmitErr("");
                    }}
                    placeholder="Ulangi kata sandi baru"
                    autoComplete="new-password"
                    className={inputCls}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    aria-label={
                      showConfirm
                        ? "Sembunyikan konfirmasi kata sandi"
                        : "Tampilkan konfirmasi kata sandi"
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#718096]"
                  >
                    {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#314563] py-3.5 text-xs font-bold tracking-wide text-white transition hover:bg-[#263B5B] disabled:opacity-60"
              >
                {submitting ? "Menyimpan..." : "Simpan Kata Sandi Baru"}
                <ArrowRight size={14} />
              </button>
            </form>
          )}

          {done && (
            <div
              role="status"
              className="mt-5 flex items-start gap-2.5 rounded-xl bg-emerald-50 p-4 text-xs leading-5 text-emerald-700"
            >
              <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
              <span>
                Kata sandi berhasil diperbarui. Mengalihkan ke halaman masuk...
              </span>
            </div>
          )}

          <p className="mt-6 border-t border-[#E4EAF1] pt-4 text-center text-xs text-[#4A5568]">
            Kembali ke{" "}
            <Link href="/login" className="font-semibold text-[#263B5B] hover:underline">
              Halaman Masuk
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#F5F7FA] p-6 text-xs text-[#718096]">
          Memuat halaman...
        </main>
      }
    >
      <ResetPasswordInner />
    </Suspense>
  );
}
