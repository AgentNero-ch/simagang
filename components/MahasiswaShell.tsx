"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ReactNode, useEffect, useRef, useState } from "react";
import { GunadarmaEmblem } from "@/components/Logo";
import {
  IconAward,
  IconBell,
  IconBook,
  IconChevronLeft,
  IconChevronRight,
  IconClose,
  IconDocument,
  IconExchange,
  IconGrid,
  IconHome,
  IconLogout,
  IconMenu,
  IconScroll,
  IconUser,
} from "@/components/NavIcons";
import { logoutSession, useIdentitas, useSessionUser } from "@/lib/session";

const groups = [
  {
    label: "Utama",
    items: [
      { href: "/mahasiswa", label: "Beranda", icon: IconHome },
      { href: "/mahasiswa/dashboard", label: "Dashboard", icon: IconGrid },
      { href: "/mahasiswa/pengumuman", label: "Pengumuman", icon: IconBell },
    ],
  },
  {
    label: "Alur Administrasi",
    items: [
      { href: "/mahasiswa/surat-rekomendasi", label: "Surat Rekomendasi", icon: IconDocument },
      { href: "/mahasiswa/konversi", label: "Konversi Magang", icon: IconExchange },
      { href: "/mahasiswa/logbook", label: "Logbook", icon: IconBook },
      { href: "/mahasiswa/laporan-akhir", label: "Laporan Akhir", icon: IconScroll },
      { href: "/mahasiswa/nilai-akhir", label: "Nilai Akhir", icon: IconAward },
    ],
  },
  {
    label: "Akun",
    items: [{ href: "/mahasiswa/profil", label: "Profil Saya", icon: IconUser }],
  },
] as const;

/** Layout bersidebar biru (#315780) dengan grup navigasi, mode ciutkan, dan laci menu mobile. */
export function MahasiswaShell({ children, locked = false }: { children: ReactNode; locked?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const identitas = useIdentitas();
  const { user } = useSessionUser();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const raf = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        menuBtnRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const closeDrawer = () => {
    setOpen(false);
    menuBtnRef.current?.focus();
  };

  const keluar = async () => {
    await logoutSession();
    router.replace("/login");
  };

  const displayName = identitas?.nama || user?.nama_lengkap || "";
  const initials = displayName.trim()
    ? displayName.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()
    : "MH";

  const renderSidebar = (isCompact: boolean, inDrawer: boolean) => {
    const brandNode = (
      <div className="flex min-w-0 items-center gap-3">
        <GunadarmaEmblem onDark size={38} className="h-9 w-9 rounded-xl p-1" />
        {!isCompact && (
          <div className="min-w-0">
            <p className="font-editorial truncate text-base font-semibold leading-tight text-white">SiMagang.</p>
            <p className="truncate text-[11px] text-white/75">Universitas Gunadarma</p>
          </div>
        )}
      </div>
    );

    return (
      <div className="shell-dark flex h-full flex-col justify-between bg-[#315780] text-white">
        <div className="flex min-h-0 flex-1 flex-col">
          <div
            className={`flex items-center border-b border-white/15 px-4 py-4 ${
              isCompact ? "justify-center gap-1" : "justify-between gap-2"
            }`}
          >
            {locked ? (
              brandNode
            ) : (
              <Link
                href="/mahasiswa"
                onClick={() => inDrawer && setOpen(false)}
                title="SiMagang · Beranda Mahasiswa"
                className="min-w-0 transition hover:opacity-95"
              >
                {brandNode}
              </Link>
            )}

            {!inDrawer ? (
              <button
                type="button"
                onClick={() => setCollapsed((c) => !c)}
                aria-expanded={!collapsed}
                aria-label={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
                title={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white transition hover:bg-white/20"
              >
                {collapsed ? <IconChevronRight size={16} /> : <IconChevronLeft size={16} />}
              </button>
            ) : (
              <button
                ref={closeBtnRef}
                type="button"
                onClick={closeDrawer}
                aria-label="Tutup menu navigasi"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/25 bg-white/10 text-white hover:bg-white/20"
              >
                <IconClose size={18} />
              </button>
            )}
          </div>

          <nav aria-label="Navigasi Mahasiswa" className="flex-1 space-y-5 overflow-y-auto p-3">
            {groups.map((grp) => (
              <div key={grp.label}>
                {!isCompact && (
                  <p className="mb-1.5 px-3 text-[11px] font-semibold text-white/65">
                    {grp.label}
                  </p>
                )}
                <div className="space-y-1">
                  {grp.items.map((it) => {
                    const active = it.href === "/mahasiswa" ? pathname === it.href : pathname.startsWith(it.href);
                    const Icon = it.icon;
                    return (
                      <Link
                        key={it.href}
                        href={it.href}
                        onClick={() => inDrawer && setOpen(false)}
                        aria-disabled={locked}
                        aria-label={it.label}
                        title={it.label}
                        aria-current={active ? "page" : undefined}
                        className={`flex min-h-[42px] items-center rounded-lg px-3 py-2 text-[13px] transition ${
                          isCompact ? "justify-center" : "gap-3"
                        } ${
                          active
                            ? "border-l-[3px] border-l-[#DCE8F4] bg-white/15 font-semibold text-white"
                            : "border-l-[3px] border-l-transparent font-medium text-white/80 hover:bg-white/10 hover:text-white"
                        } ${locked ? "pointer-events-none opacity-60" : ""}`}
                      >
                        <Icon size={17} className={active ? "text-white" : "text-white/80"} />
                        {!isCompact && <span className="truncate">{it.label}</span>}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        <div className="border-t border-white/15 p-3">
          <Link
            href="/mahasiswa/profil"
            aria-disabled={locked}
            title={displayName || "Profil Mahasiswa"}
            onClick={() => inDrawer && setOpen(false)}
            className={`flex items-center rounded-xl border border-white/15 bg-[#2E4A6D] p-2.5 transition hover:bg-[#385880] ${
              isCompact ? "justify-center" : "gap-3"
            } ${locked ? "pointer-events-none opacity-60" : ""}`}
          >
            {user?.foto_profil ? (
              <img src={user.foto_profil} alt={identitas?.nama ?? "Profil"} className="h-9 w-9 shrink-0 rounded-full object-cover" />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#5B7EA8] text-xs font-bold text-white">{initials}</div>
            )}
            {!isCompact && (
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white" title={displayName || "Mahasiswa"}>{displayName || "Mahasiswa"}</p>
                <p className="truncate text-[11px] text-white/75 tabular-nums">{identitas?.npm ? `${identitas.npm} · Mahasiswa` : "Mahasiswa"}</p>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={keluar}
            aria-label="Keluar"
            title="Keluar"
            className={`mt-2.5 flex min-h-[42px] w-full items-center justify-center rounded-lg text-[13px] font-semibold text-white/85 transition hover:bg-white/10 hover:text-white ${
              isCompact ? "" : "gap-2"
            }`}
          >
            <IconLogout size={16} />
            {!isCompact && <span>Keluar</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <aside
        className={`fixed inset-y-0 left-0 z-30 hidden transition-[width] duration-150 lg:block ${
          collapsed ? "w-[76px]" : "w-[252px]"
        }`}
      >
        {renderSidebar(collapsed, false)}
      </aside>

      <header className="shell-dark sticky top-0 z-30 flex h-14 items-center justify-between bg-[#315780] px-4 text-white lg:hidden">
        <div className="flex items-center gap-2.5">
          <GunadarmaEmblem onDark size={32} className="h-8 w-8 rounded-lg p-[3px]" />
          <span className="font-editorial text-base font-semibold text-white">SiMagang.</span>
        </div>
        <button
          ref={menuBtnRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-controls="mhs-mobile-drawer"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-3.5 text-xs font-semibold text-white hover:bg-white/20"
        >
          <IconMenu size={16} />
          <span>Menu</span>
        </button>
      </header>

      {open && (
        <div id="mhs-mobile-drawer" className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/45" onClick={closeDrawer} />
          <div className="relative h-full w-72 max-w-[85vw] shadow-xl">{renderSidebar(false, true)}</div>
        </div>
      )}

      <main className={`transition-[padding] duration-150 ${collapsed ? "lg:pl-[76px]" : "lg:pl-[252px]"}`}>
        <div className="mx-auto max-w-5xl px-5 py-8 sm:px-8 lg:py-10">{children}</div>
      </main>
    </div>
  );
}
