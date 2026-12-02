import { env } from "../config/env";
import { query } from "../db/pool";
import { signMagicLinkToken } from "../middleware/auth";
import { deliverBrandedEmail } from "./mailer";

export async function getStudentContact(idMahasiswa: number): Promise<{
  id_user: number;
  email: string;
  nama_lengkap: string;
} | null> {
  const { rows } = await query<{
    id_user: number;
    email: string;
    nama_lengkap: string;
  }>(
    `SELECT u.id_user, u.email, u.nama_lengkap
     FROM mahasiswa m
     JOIN users u ON u.id_user = m.id_user
     WHERE m.id_mahasiswa = $1 AND u.is_aktif = TRUE
     LIMIT 1`,
    [idMahasiswa]
  );
  return rows[0] ?? null;
}

export async function sendNotificationEmail(params: {
  idUser: number;
  emailTujuan: string;
  namaPenerima: string;
  subjek: string;
  badgeLabel: string;
  headline: string;
  pesan: string;
  catatan?: string | null;
  catatanTone?: "info" | "danger" | "success";
  ctaLabel: string;
  targetPath: string;
  idPengajuanSurat?: number | null;
  markSuratEmailSent?: boolean;
}): Promise<{ statusKirim: "terkirim" | "gagal"; pesanError?: string }> {
  const magicToken = signMagicLinkToken(params.idUser, params.targetPath);
  const magicUrl = `${env.appUrl.replace(/\/+$/, "")}/api/auth/magic?token=${encodeURIComponent(magicToken)}`;

  return deliverBrandedEmail({
    idUser: params.idUser,
    emailTujuan: params.emailTujuan,
    namaPenerima: params.namaPenerima || "Mahasiswa",
    subjek: params.subjek,
    badgeLabel: params.badgeLabel,
    headline: params.headline,
    pesan: params.pesan,
    catatan: params.catatan,
    catatanTone: params.catatanTone,
    ctaLabel: params.ctaLabel,
    actionUrl: magicUrl,
    linkHintText: "Jika tombol tidak berfungsi, buka tautan ini di browser:",
    plainLinkLead: `${params.ctaLabel} langsung melalui tautan berikut (berlaku 7 hari):`,
    idPengajuanSurat: params.idPengajuanSurat,
    markSuratEmailSent: params.markSuratEmailSent,
  });
}

export async function sendSuratRekomendasiEmail(params: {
  idPengajuanSurat: number;
  idUser: number;
  emailTujuan: string;
  namaMahasiswa: string;
  namaPerusahaan: string;
  pdfPath?: string;
}): Promise<{ statusKirim: "terkirim" | "gagal"; pesanError?: string }> {
  return sendNotificationEmail({
    idUser: params.idUser,
    emailTujuan: params.emailTujuan,
    namaPenerima: params.namaMahasiswa,
    subjek: `Surat Rekomendasi Magang Terbit - ${params.namaPerusahaan}`,
    badgeLabel: "SURAT REKOMENDASI",
    headline: "Surat Rekomendasi Magang Anda Sudah Terbit",
    pesan: `Pengajuan Surat Rekomendasi Magang Anda untuk ${params.namaPerusahaan} telah disetujui dan diterbitkan oleh Program Studi Sistem Informasi Universitas Gunadarma. Klik tombol di bawah untuk langsung melihat dan mengunduh surat resmi Anda.`,
    catatanTone: "success",
    ctaLabel: "Buka Surat Rekomendasi",
    targetPath: "/mahasiswa/surat-rekomendasi",
    idPengajuanSurat: params.idPengajuanSurat,
    markSuratEmailSent: true,
  });
}
