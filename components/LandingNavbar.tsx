import Link from "next/link";
import { Logo } from "@/components/Logo";

export function LandingNavbar() {
  return (
    <header className="sticky top-0 z-50 border-b border-[#E8EDF3] bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-[84px] max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-10">
        <Logo />

        <nav className="hidden items-center gap-8 text-xs font-semibold tracking-wide text-ink-muted md:flex">
          <Link href="/#tentang">TENTANG</Link>
          <Link href="/#fitur">FITUR</Link>
          <Link href="/#alur">ALUR MAGANG</Link>
          <Link href="/pengumuman">PENGUMUMAN</Link>
        </nav>

        <Link
          href="/login"
          className="rounded-full bg-brand px-6 py-3 text-xs font-bold text-white"
        >
          MASUK SEKARANG
        </Link>
      </div>
    </header>
  );
}