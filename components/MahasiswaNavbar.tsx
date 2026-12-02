"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ReactNode } from "react";
import { GunadarmaEmblem } from "@/components/Logo";
import { logoutSession, useIdentitas, useSessionUser } from "@/lib/session";

function Brand({ small = false }: { small?: boolean }) {
  return (
    <Link href="/mahasiswa" className="flex items-center gap-2.5">
      <GunadarmaEmblem
        size={small ? 32 : 36}
        className={small ? "h-8 w-8" : "h-9 w-9"}
      />
      <div>
        <p className="font-editorial text-base font-semibold leading-tight tracking-tight text-[#263B5B]">SiMagang.</p>
        <p className="text-[10px] font-medium tracking-[0.06em] text-[#718096]">SISTEM INFORMASI MAGANG</p>
      </div>
    </Link>
  );
}

/** Layout navbar atas (Beranda & Pengumuman) + footer, sesuai desain User. */
export function MahasiswaTopLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const identitas = useIdentitas();
  const { user } = useSessionUser();
  const initials = identitas ? identitas.nama.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase() : "MH";
  const link = (href: string, label: string, active: boolean) => (
    <Link href={href} className={`text-xs sm:text-[13px] font-semibold transition hover:text-[#315780] ${active ? "text-[#263B5B]" : "text-[#4A5568]"}`}>{label}</Link>
  );

  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-40 border-b border-[#E8EDF3] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-[60px] max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-12">
          <Brand />
          <nav className="flex items-center gap-4 sm:gap-7">
            <span className="hidden items-center gap-7 md:flex">
              {link("/mahasiswa", "Beranda", pathname === "/mahasiswa")}
              {link("/mahasiswa/dashboard", "Dashboard", pathname === "/mahasiswa/dashboard")}
              {link("/mahasiswa/pengumuman", "Pengumuman", pathname === "/mahasiswa/pengumuman")}
              {link("/mahasiswa#layanan", "Layanan", false)}
            </span>
            <Link
              href="/mahasiswa/dashboard"
              className="rounded-full bg-[#EAF1F8] px-3 py-1.5 text-[11px] font-bold text-[#263B5B] transition hover:bg-[#DCE8F4] md:hidden"
            >
              Dashboard
            </Link>
            <Link href="/mahasiswa/profil" className="flex items-center gap-2 rounded-full py-1 pr-1 text-xs font-bold text-[#263B5B] transition hover:text-[#315780]" title="Profil Saya">
              {user?.foto_profil ? (
                <img src={user.foto_profil} alt={identitas?.nama ?? "Profil"} className="h-7 w-7 rounded-full border border-[#DCE5EF] object-cover" />
              ) : (
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#315780] text-[10px] font-bold text-white">{initials}</span>
              )}
              <span>{identitas?.npm ?? "Profil"}</span>
            </Link>
            <button onClick={async () => { await logoutSession(); router.replace("/login"); }} className="rounded-full border border-[#DCE5EF] px-4 py-1.5 text-[11px] font-semibold text-[#315780] transition hover:bg-[#EAF1F8]">Keluar</button>
          </nav>
        </div>
      </header>
      <main>{children}</main>
      <footer className="border-t border-[#E8EDF3] bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-5 py-6 sm:flex-row sm:px-8 lg:px-12">
          <Brand small />
          <p className="text-center text-[11px] text-[#91A0B2]">© 2026 Universitas Gunadarma · Program Studi Sistem Informasi</p>
          <Link href="/mahasiswa" className="text-[11px] font-bold text-[#315780] hover:underline">Kembali ke beranda</Link>
        </div>
      </footer>
    </div>
  );
}
