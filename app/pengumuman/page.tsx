import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LandingNavbar } from "@/components/LandingNavbar";
import AnnouncementPage from "@/app/mahasiswa/pengumuman/page";

export default function PublicAnnouncementPage() {
  return (
    <main className="min-h-screen bg-white">
      <LandingNavbar />

      <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className="py-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full border border-brand-line px-5 py-2.5 text-xs font-bold text-brand transition hover:bg-brand-soft"
          >
            <ArrowLeft size={15} />
            Kembali ke Beranda
          </Link>
        </div>

        <AnnouncementPage />
      </div>
    </main>
  );
}