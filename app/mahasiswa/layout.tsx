"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { MahasiswaShell } from "@/components/MahasiswaShell";
import { MahasiswaTopLayout } from "@/components/MahasiswaNavbar";
import { clearCurrentUser, fetchMe } from "@/lib/session";

// Halaman dengan navbar atas; sisanya memakai sidebar.
const TOP_NAV = ["/mahasiswa", "/mahasiswa/pengumuman"];

export default function Layout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const isRegistrasi = pathname === "/mahasiswa/identitas";

  useEffect(() => {
    let active = true;
    fetchMe().then((u) => {
      if (!active) return;
      if (!u) {
        clearCurrentUser();
        router.replace("/login");
        return;
      }
      if (u.frontendRole !== "mahasiswa") {
        router.replace(u.frontendRole === "admin" ? "/admin" : "/dosen");
        return;
      }
      if (!u.identitas && !isRegistrasi) {
        router.replace("/mahasiswa/identitas");
        return;
      }
      setReady(true);
    });
    return () => { active = false; };
  }, [pathname, isRegistrasi, router]);

  if (!ready) return null;
  if (pathname === "/mahasiswa/pengumuman")
    return <MahasiswaTopLayout><div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 lg:px-12">{children}</div></MahasiswaTopLayout>;
  if (TOP_NAV.includes(pathname)) return <MahasiswaTopLayout>{children}</MahasiswaTopLayout>;
  return <MahasiswaShell locked={isRegistrasi}>{children}</MahasiswaShell>;
}
