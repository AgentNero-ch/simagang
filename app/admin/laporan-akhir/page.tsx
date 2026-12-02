"use client";

import { AdminMonitor, MonitorRow } from "@/components/AdminMonitor";
import { useReviews } from "@/lib/review-store";

export default function AdminLaporanAkhir() {
  const { items } = useReviews("laporan");
  const rows: MonitorRow[] = items.map((r) => ({ id: r.id, nama: r.nama, npm: r.npm, dosen: r.dosen, judul: r.judul, sub: r.mitra, berkas: r.berkas, ukuran: r.ukuran, tanggal: r.tanggal, status: r.status, feedback: r.feedback, feedbackOleh: r.feedbackOleh, downloadUrl: r.downloadUrl, signedDownloadUrl: r.file_signed ? `/api/laporan-akhir/${r.id}/download?signed=1` : undefined }));
  return (
    <AdminMonitor
      pill="MONITORING MAHASISWA" title="Laporan Akhir Mahasiswa"
      desc="Pantau laporan akhir magang seluruh mahasiswa beserta status pemeriksaan dosen pendamping."
      judulHead="JUDUL LAPORAN & BERKAS" judulLabel="Judul Laporan" rows={rows}
    />
  );
}