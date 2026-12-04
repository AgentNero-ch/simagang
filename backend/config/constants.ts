export const MATKUL_LIST = [
  { kode: "IT-45001", nama: "Praktik Kerja Lapangan", sks: 3 },
  { kode: "IT-45002", nama: "Kerja Praktik Industri", sks: 3 },
  { kode: "IT-45003", nama: "Magang Profesi", sks: 2 },
  { kode: "IT-45004", nama: "Proyek Rekayasa Perangkat Lunak", sks: 3 },
  { kode: "IT-45005", nama: "Sistem Basis Data Lanjut", sks: 3 },
  { kode: "IT-45006", nama: "Pemrograman Web Lanjut", sks: 2 },
  { kode: "IT-45007", nama: "Analisis dan Desain Sistem", sks: 3 },
  { kode: "IT-45008", nama: "Jaringan Komputer Terapan", sks: 2 },
] as const;

export const MAX_FILE_BYTES_5MB = 5 * 1024 * 1024;
export const MAX_FILE_BYTES_10MB = 10 * 1024 * 1024;

export const SEMESTER_ELIGIBLE_MIN = 5;
export const SEMESTER_ELIGIBLE_MAX = 7;
export const SEMESTER_OPTIONS = [5, 6, 7] as const;

export const JENIS_PERUSAHAAN_OPTIONS = [
  "Kementerian",
  "BUMN",
  "Magenta",
  "Perusahaan Tbk",
] as const;
export type JenisPerusahaan = (typeof JENIS_PERUSAHAAN_OPTIONS)[number];

export const KELAS_TINGKAT_REGEX = /^[34][A-Z]{2}\d{2}$/;
export const KELAS_ERROR_MSG =
  "Kelas wajib tingkat 3 atau 4 (contoh: 3KA01, 4KA01). Mahasiswa di bawah tingkat 3 belum dapat masuk ke sistem maupun mengajukan magang.";

export function normalizeKelas(raw: string | null | undefined): string {
  return (raw ?? "").trim().toUpperCase();
}

export function isKelasTingkatEligible(raw: string | null | undefined): boolean {
  return KELAS_TINGKAT_REGEX.test(normalizeKelas(raw));
}

export function hitungPredikat(nilai: number): string {
  if (nilai >= 85) return "A";
  if (nilai >= 70) return "B";
  if (nilai >= 55) return "C";
  if (nilai >= 40) return "D";
  return "E";
}

export function fmtDateID(
  input: Date | string | null | undefined,
  longMonth = false
): string {
  if (!input) return "";
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return String(input);
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: longMonth ? "long" : "short",
    year: "numeric",
  });
}

export function fmtSizeKb(ukuranKb: number | string): string {
  const kb = Number(ukuranKb);
  if (Number.isNaN(kb)) return "0 KB";
  if (kb >= 1024) {
    return `${(kb / 1024).toFixed(1).replace(".", ",")} MB`;
  }
  return `${Math.round(kb)} KB`;
}
