"use client";

import { AdminMonitor, MonitorRow } from "@/components/AdminMonitor";
import { useReviews } from "@/lib/review-store";

export default function AdminLogbook() {
  const { items } = useReviews("logbook");
  const rows: MonitorRow[] = items.map((r) => ({ id: r.id, nama: r.nama, npm: r.npm, dosen: r.dosen, judul: r.judul, sub: r.mitra, berkas: r.berkas, ukuran: r.ukuran, tanggal: r.tanggal, status: r.status, feedback: r.feedback, feedbackOleh: r.feedbackOleh, downloadUrl: r.downloadUrl }));
  return (
    <AdminMonitor
      pill="MONITORING MAHASISWA" title="Logbook Mahasiswa"
      desc="Pantau logbook mingguan seluruh mahasiswa magang beserta status review dosen pendamping."
      judulHead="PERIODE & BERKAS LOGBOOK" judulLabel="Periode Logbook" rows={rows}
    />
  );
}