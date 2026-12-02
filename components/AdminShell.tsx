"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ReactNode, useEffect, useRef, useState } from "react";
import { GunadarmaEmblem } from "@/components/Logo";
import {
  IconBell,
  IconBook,
  IconCalendar,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconClose,
  IconDocument,
  IconExchange,
  IconGrid,
  IconLogout,
  IconMenu,
  IconScroll,
  IconUsers,
} from "@/components/NavIcons";
import { clearCurrentUser, logoutSession, useSessionUser } from "@/lib/session";

type Role = "admin" | "dosen";

const cfg = {
  admin: {
    base: "/admin",
    user: "admin",
    initials: "AD",
    roleLabel: "Administrator",
    groups: [
      {
        label: "Ringkasan",
        items: [{ href: "/admin", label: "Dashboard", icon: IconGrid }],
      },
      {
        label: "Validasi Pengajuan",
        items: [
          { href: "/admin/surat", label: "Validasi Surat", icon: IconDocument },
          { href: "/admin/konversi", label: "Peninjauan Konversi", icon: IconExchange },
          { href: "/admin/nilai-akhir", label: "Nilai Akhir", icon: IconCheck },
        ],
      },
      {
        label: "Pemantauan",
        items: [
          { href: "/admin/logbook", label: "Logbook Mahasiswa", icon: IconBook },
          { href: "/admin/laporan-akhir", label: "Laporan Akhir", icon: IconScroll },
          { href: "/admin/dosen", label: "Kelola Dosen", icon: IconUsers },
        ],
      },
      {
        label: "Pengaturan Prodi",
        items: [
          { href: "/admin/periode", label: "Periode & Jadwal", icon: IconCalendar },
          { href: "/admin/pengumuman", label: "Kelola Pengumuman", icon: IconBell },
        ],
      },
    ],
  },
  dosen: {
    base: "/dosen",
    user: "Dosen Pembimbing",
    initials: "DP",
    roleLabel: "Dosen Pembimbing",
    groups: [
      {
        label: "Ringkasan",
        items: [{ href: "/dosen", label: "Dashboard", icon: IconGrid }],
      },
      {
        label: "Bimbingan",
        items: [
          { href: "/dosen/mahasiswa", label: "Mahasiswa Bimbingan", icon: IconUsers },
          { href: "/dosen/logbook", label: "Review Logbook", icon: IconBook },
          { href: "/dosen/laporan-akhir", label: "Laporan Akhir", icon: IconScroll },
        ],
      },
    ],
  },
} as const;

const homeByRole = (r?: string) =>
  r === "admin" ? "/admin" : r === "dosen" ? "/dosen" : "/mahasiswa/dashboard";

/** Layout sidebar biru tua (#263B5B) untuk Admin & Dosen Pendamping dengan grup menu & mode ciutkan. */
export function AdminShell({ role, children }: { role: Role; children: ReactNode }) {
  const c = cfg[role];
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [ready, setReady] = useState(false);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  const { user, ready: sessionReady } = useSessionUser();

  useEffect(() => {
    if (!sessionReady) return;
    if (!user) {
      clearCurrentUser();
      router.replace("/login");
      return;
    }
    if (user.frontendRole !== role) {
      router.replace(homeByRole(user.frontendRole));
      return;
    }
    setReady(true);
  }, [role, router, user, sessionReady]);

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

  const userName = user?.nama_lengkap || c.user;
  const keluar = async () => {
    await logoutSession();
    router.replace("/login");
  };
  const isActive = (href: string) => (href === c.base ? pathname === href : pathname.startsWith(href));

  const renderSidebar = (isCompact: boolean, inDrawer: boolean) => (
    <div className="shell-dark flex h-full flex-col justify-between bg-[#263B5B] text-white">
      <div className="flex min-h-0 flex-1 flex-col">
        <div
          className={`flex items-center border-b border-white/15 px-4 py-4 ${
            isCompact ? "justify-center gap-1" : "justify-between gap-2"
          }`}
        >
          <Link
            href={c.base}
            onClick={() => inDrawer && setOpen(false)}
            title={`SiMagang · ${c.roleLabel}`}
            className="flex min-w-0 items-center gap-3 transition hover:opacity-95"
          >
            <GunadarmaEmblem onDark size={38} className="h-9 w-9 rounded-xl p-1" />
            {!isCompact && (
              <div className="min-w-0">
                <p className="font-editorial truncate text-base font-semibold leading-tight text-white">SiMagang.</p>
                <p className="truncate text-[11px] text-white/70">Universitas Gunadarma</p>
              </div>
            )}
          </Link>

          {!inDrawer ? (
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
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

        <nav aria-label={`Navigasi ${c.roleLabel}`} className="flex-1 space-y-5 overflow-y-auto p-3">
          {c.groups.map((grp) => (
            <div key={grp.label}>
              {!isCompact && (
                <p className="mb-1.5 px-3 text-[11px] font-semibold text-white/60">
                  {grp.label}
                </p>
              )}
              <div className="space-y-1">
                {grp.items.map((it) => {
                  const active = isActive(it.href);
                  const Icon = it.icon;
                  return (
                    <Link
                      key={it.href}
                      href={it.href}
                      onClick={() => inDrawer && setOpen(false)}
                      aria-label={it.label}
                      title={it.label}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-[42px] items-center rounded-lg px-3 py-2 text-[13px] transition ${
                        isCompact ? "justify-center" : "gap-3"
                      } ${
                        active
                          ? "border-l-[3px] border-l-[#91B1D1] bg-[#4D6B8F] font-semibold text-white"
                          : "border-l-[3px] border-l-transparent font-medium text-white/80 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <Icon size={17} className={active ? "text-white" : "text-white/75"} />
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
        <div
          className={`flex items-center rounded-xl border border-white/15 bg-white/5 p-2.5 ${
            isCompact ? "justify-center" : "gap-3"
          }`}
          title={`${userName} · ${c.roleLabel}`}
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#4D6B8F] text-xs font-bold text-white">
            {c.initials}
          </div>
          {!isCompact && (
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">{userName}</p>
              <p className="text-[11px] text-white/70">{c.roleLabel}</p>
            </div>
          )}
        </div>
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

  if (!ready) return null;
  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <aside
        className={`fixed inset-y-0 left-0 z-30 hidden transition-[width] duration-150 lg:block ${
          collapsed ? "w-[76px]" : "w-[252px]"
        }`}
      >
        {renderSidebar(collapsed, false)}
      </aside>

      <header className="shell-dark sticky top-0 z-30 flex h-14 items-center justify-between bg-[#263B5B] px-4 text-white lg:hidden">
        <div className="flex items-center gap-2.5">
          <GunadarmaEmblem onDark size={32} className="h-8 w-8 rounded-lg p-[3px]" />
          <span className="font-editorial text-base font-semibold text-white">SiMagang.</span>
        </div>
        <button
          ref={menuBtnRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-controls="admin-mobile-drawer"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-3.5 text-xs font-semibold text-white hover:bg-white/20"
        >
          <IconMenu size={16} />
          <span>Menu</span>
        </button>
      </header>

      {open && (
        <div id="admin-mobile-drawer" className="fixed inset-0 z-40 lg:hidden">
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
