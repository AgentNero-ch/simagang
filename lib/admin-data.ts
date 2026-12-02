// Data dummy untuk portal Admin & Dosen Pendamping (mengikuti desain Figma).

/** Master mata kuliah Prodi Sistem Informasi yang dapat dikonversi. */
export const matkulList = [
  { kode: "IT-45001", nama: "Praktik Kerja Lapangan", sks: 3 },
  { kode: "IT-45002", nama: "Kerja Praktik Industri", sks: 3 },
  { kode: "IT-45003", nama: "Magang Profesi", sks: 2 },
  { kode: "IT-45004", nama: "Proyek Rekayasa Perangkat Lunak", sks: 3 },
  { kode: "IT-45005", nama: "Sistem Basis Data Lanjut", sks: 3 },
  { kode: "IT-45006", nama: "Pemrograman Web Lanjut", sks: 2 },
  { kode: "IT-45007", nama: "Analisis dan Desain Sistem", sks: 3 },
  { kode: "IT-45008", nama: "Jaringan Komputer Terapan", sks: 2 },
];

export const suratList = [
  { id: "1", nama: "Firyal Aqila Zahwa", npm: "10123659", perusahaan: "Traveloka", detail: "4 bulan · Jl. Prof. Dr. Satrio, Jakarta · u.p. Talent Acquisition", tanggal: "23 Okt 2026", status: "Disetujui" },
  { id: "2", nama: "Rahma daniati", npm: "10125684", perusahaan: "Bank Mandiri", detail: "6 bulan · Jl. Jend. Gatot Subroto, Jakarta · u.p. HRD", tanggal: "12 Okt 2026", status: "Disetujui" },
  { id: "3", nama: "Nabila Nur Rahmah", npm: "10123948", perusahaan: "PT Telkom Indonesia", detail: "3 bulan · Jl. Japati No. 1, Bandung · u.p. HRD Manager", tanggal: "8 Okt 2026", status: "Menunggu" },
  { id: "4", nama: "Syarah Syafitri", npm: "10121369", perusahaan: "Bank BCA", detail: "3 bulan · Jl. Japati No. 1, Jakarta · u.p. System Analyst", tanggal: "2 Okt 2026", status: "Menunggu" },
];

export const konversiList = [
  {
    id: "1", nama: "Indri Sekar Sari", npm: "10126587", kelas: "4KA01",
    posisi: "Data Analyst Intern", deskripsi: "Analisis data perjalanan pengguna dan dashboard BI.",
    berkas: "surat penerimaan magang.pdf", status: "Diproses",
    matkulKonversi: ["IT-45001", "IT-45003", "IT-45006"],
  },
  {
    id: "2", nama: "Syarah Syafitri", npm: "10125496", kelas: "4KA01",
    posisi: "Data Analyst Intern", deskripsi: "Analisis data perjalanan pengguna dan dashboard BI.",
    berkas: "surat penerimaan magang.pdf", status: "Dikonversi",
    matkulKonversi: ["IT-45001", "IT-45002"],
  },
];

export const nilaiList = [
  { id: "1", nama: "Indri Sekar Sari",   npm: "10126587", dosen: "Dr. Ir. Hendra Wijaya, M.T.", nilai: "90", tanggal: "10 Okt 2026", sent: true,  validasi: "Menunggu" as const },
  { id: "2", nama: "Firyal Aqila Zahwa", npm: "10126587", dosen: "Dr. Ir. Hendra Wijaya, M.T.", nilai: "88", tanggal: "10 Okt 2026", sent: true,  validasi: "Menunggu" as const },
  { id: "3", nama: "Nabila Nur Rahmah",  npm: "10126587", dosen: "Dr. Ir. Hendra Wijaya, M.T.", nilai: "95", tanggal: "10 Okt 2026", sent: true,  validasi: "Disetujui" as const },
  { id: "4", nama: "Muhammad Efan",      npm: "10126587", dosen: "Dr. Ir. Hendra Wijaya, M.T.", nilai: "81", tanggal: "10 Okt 2026", sent: true,  validasi: "Menunggu" as const },
  { id: "5", nama: "Rahma Daniati",      npm: "10126587", dosen: "Dr. Ir. Hendra Wijaya, M.T.", nilai: "76", tanggal: "10 Okt 2026", sent: true,  validasi: "Revisi" as const },
  { id: "6", nama: "Syarah Syafitri",    npm: "10126587", dosen: "Dr. Ir. Hendra Wijaya, M.T.", nilai: "69", tanggal: "10 Okt 2026", sent: true,  validasi: "Menunggu" as const },
  { id: "7", nama: "Evangels",           npm: "10126587", dosen: "Dr. Ir. Hendra Wijaya, M.T.", nilai: "-",  tanggal: "",             sent: false, validasi: "Menunggu" as const },
];

export const pengumumanSeed = [
  { judul: "Batas akhir pendaftaran konversi magang semester ganjil 2026/2027", tanggal: "10 Okt 2026", batas: "Batas : 30 Oktober 2027", pin: true },
  { judul: "Pengajuan surat rekomendasi magang periode Januari 2027 telah dibuka", tanggal: "10 Okt 2026", batas: "Batas : 12 Oktober 2027", pin: true },
  { judul: "Jadwal Penetapan dosen pendamping magang", tanggal: "10 Okt 2026", batas: "", pin: false },
  { judul: "Ketentuan pengumpulan logbook mingguan", tanggal: "10 Okt 2026", batas: "", pin: false },
  { judul: "Template laporan akhir magang diperbarui", tanggal: "10 Okt 2026", batas: "", pin: false },
  { judul: "Batas penginputan nilai oleh pembimbing lapangan", tanggal: "10 Okt 2026", batas: "Batas : 12 Oktober 2027", pin: false },
  { judul: "Pemeliharaan sistem SIMagang", tanggal: "10 Okt 2026", batas: "", pin: false },
];

export const mhsBimbingan = [
  { nama: "Syarah Syafitri", npm: "10123984", email: "syarah@gmail.com", perusahaan: "Traveloka", posisi: "Web Developer", logbook: 2, laporan: 1, status: "Menunggu Review" },
  { nama: "Rahma Daniati", npm: "10129483", email: "dania@gmail.com", perusahaan: "Bank Mandiri", posisi: "Data Analyst", logbook: 0, laporan: 1, status: "Menunggu Review" },
];

export const laporanList = [
  { id: "1", nama: "Indri Sekar Sari", npm: "10126587", dosen: "Dr. Ir. Hendra Wijaya, M.T.", tanggal: "11 November 2026", status: "Menunggu Review" },
  { id: "2", nama: "Firyal Aqila Zahwa", npm: "10126587", dosen: "Dr. Ir. Hendra Wijaya, M.T.", tanggal: "11 November 2026", status: "Menunggu Review" },
  { id: "3", nama: "Nabila Nur Rahmah", npm: "10126587", dosen: "Dr. Ir. Hendra Wijaya, M.T.", tanggal: "11 November 2026", status: "Disetujui" },
  { id: "4", nama: "Muhammad Efan", npm: "10126587", dosen: "Dr. Ir. Hendra Wijaya, M.T.", tanggal: "11 November 2026", status: "Menunggu Review" },
  { id: "5", nama: "Rahma Daniati", npm: "10126587", dosen: "Dr. Ir. Hendra Wijaya, M.T.", tanggal: "11 November 2026", status: "Disetujui" },
  { id: "6", nama: "Syarah Syafitri", npm: "10126587", dosen: "Dr. Ir. Hendra Wijaya, M.T.", tanggal: "11 November 2026", status: "Disetujui" },
];

export const logbookAll = [
  { id: "1", nama: "Indri Sekar Sari", npm: "10126587", dosen: "Dr. Ir. Hendra Wijaya, M.T.", judul: "Minggu 1-2 (Oktober 2026)", sub: "PT Telkom Indonesia", berkas: "Logbook_Siti_M1-2.pdf", ukuran: "197 KB", tanggal: "21 Okt 2026", status: "Menunggu Review" },
  { id: "2", nama: "Syarah Syafitri", npm: "10123984", dosen: "Dr. Budi Santoso, M.Kom.", judul: "Minggu 1-2 (Oktober 2026)", sub: "Traveloka", berkas: "Logbook_Syarah_M1-2.pdf", ukuran: "210 KB", tanggal: "14 Okt 2026", status: "Disetujui" },
  { id: "3", nama: "Syarah Syafitri", npm: "10123984", dosen: "Dr. Budi Santoso, M.Kom.", judul: "Minggu 3-4 (Oktober 2026)", sub: "Traveloka", berkas: "Logbook_Syarah_M3-4.pdf", ukuran: "188 KB", tanggal: "28 Okt 2026", status: "Menunggu Review" },
  { id: "4", nama: "Rahma Daniati", npm: "10129483", dosen: "Dr. Budi Santoso, M.Kom.", judul: "Minggu 1-2 (Oktober 2026)", sub: "Bank Mandiri", berkas: "Logbook_Rahma_M1-2.pdf", ukuran: "176 KB", tanggal: "12 Okt 2026", status: "Disetujui" },
  { id: "5", nama: "Firyal Aqila Zahwa", npm: "10125978", dosen: "Dr. Ir. Hendra Wijaya, M.T.", judul: "Minggu 1-2 (Oktober 2026)", sub: "PT Telkom Indonesia", berkas: "Logbook_Firyal_M1-2.pdf", ukuran: "201 KB", tanggal: "13 Okt 2026", status: "Revisi" },
  { id: "6", nama: "Nabila Nur Rahmah", npm: "10123948", dosen: "Dr. Ir. Hendra Wijaya, M.T.", judul: "Minggu 1-2 (Oktober 2026)", sub: "Bank BCA", berkas: "Logbook_Nabila_M1-2.pdf", ukuran: "192 KB", tanggal: "11 Okt 2026", status: "Revisi" },
];