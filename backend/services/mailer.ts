import fs from "node:fs";
import path from "node:path";
import nodemailer from "nodemailer";
import { env } from "../config/env";
import { query } from "../db/pool";

export function escHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function deliverBrandedEmail(params: {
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
  actionUrl: string;
  linkHintText: string;
  plainLinkLead: string;
  idPengajuanSurat?: number | null;
  markSuratEmailSent?: boolean;
}): Promise<{ statusKirim: "terkirim" | "gagal"; pesanError?: string }> {
  const isLocal =
    env.smtpHost === "127.0.0.1" || env.smtpHost.toLowerCase() === "localhost";
  const fromHeader =
    env.smtpUser && env.smtpFrom.includes("no-reply@simagang.gunadarma.ac.id")
      ? `"SiMagang Prodi SI Gunadarma (No-Reply)" <${env.smtpUser}>`
      : env.smtpFrom;

  const { rows } = await query<{ id_notifikasi: number }>(
    `INSERT INTO notifikasi_email (id_pengajuan_surat, id_user, email_tujuan, subjek, status_kirim)
     VALUES ($1, $2, $3, $4, 'menunggu')
     RETURNING id_notifikasi`,
    [params.idPengajuanSurat ?? null, params.idUser, params.emailTujuan, params.subjek.slice(0, 150)]
  );
  const idNotifikasi = rows[0].id_notifikasi;

  try {
    const transporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpSecure,
      connectionTimeout: isLocal ? 1000 : 10000,
      greetingTimeout: isLocal ? 1000 : 10000,
      socketTimeout: isLocal ? 1500 : 20000,
      ...(env.smtpUser
        ? { auth: { user: env.smtpUser, pass: env.smtpPass } }
        : {}),
    });

    const safeNama = escHtml(params.namaPenerima || "Pengguna SiMagang");
    const safeBadge = escHtml(params.badgeLabel);
    const safeHeadline = escHtml(params.headline);
    const safePesan = escHtml(params.pesan).replace(/\n/g, "<br/>");
    const safeCta = escHtml(params.ctaLabel);
    const safeCatatan = params.catatan?.trim()
      ? escHtml(params.catatan.trim()).replace(/\n/g, "<br/>")
      : "";

    const catatanColors =
      params.catatanTone === "danger"
        ? "border:1px solid #F6C9C9;background:#FDECEC;color:#7B2020;"
        : params.catatanTone === "success"
        ? "border:1px solid #BFE3CC;background:#E8F5EE;color:#22543D;"
        : "border:1px solid #DCE5EF;background:#F8FAFC;color:#334155;";

    const catatanHtml = safeCatatan
      ? `<div style="margin:16px 0;padding:12px 14px;border-radius:10px;font-size:13px;${catatanColors}"><strong>Catatan:</strong><br/>${safeCatatan}</div>`
      : "";

    const textParts = [
      `Halo ${params.namaPenerima || "Pengguna SiMagang"},`,
      "",
      params.headline,
      params.pesan,
      params.catatan?.trim() ? `\nCatatan: ${params.catatan.trim()}` : "",
      "",
      params.plainLinkLead,
      params.actionUrl,
      "",
      "Email ini dikirim otomatis oleh sistem SiMagang (no-reply). Mohon tidak membalas email ini.",
    ];

    const logoPath = path.join(process.cwd(), "app", "icon.png");
    const hasLogo = fs.existsSync(logoPath);
    const logoCell = hasLogo
      ? `<td valign="middle" style="width:44px;padding-right:14px;"><div style="width:44px;height:44px;background:#ffffff;border-radius:10px;padding:4px;box-sizing:border-box;"><img src="cid:logo-gunadarma" alt="Universitas Gunadarma" width="36" height="36" style="display:block;width:36px;height:36px;border:0;outline:none;"/></div></td>`
      : "";

    await transporter.sendMail({
      from: fromHeader,
      replyTo: "no-reply@simagang.gunadarma.ac.id",
      to: params.emailTujuan,
      subject: params.subjek,
      text: textParts.filter((x) => x !== undefined).join("\n"),
      html: `
        <div style="font-family:Segoe UI,Arial,sans-serif;max-width:600px;margin:0 auto;color:#1E293B;line-height:1.6;">
          <div style="background:#263B5B;color:#ffffff;padding:20px 24px;border-radius:14px 14px 0 0;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
              <tr>
                ${logoCell}
                <td valign="middle">
                  <p style="margin:0;font-size:10px;font-weight:700;letter-spacing:1.4px;opacity:.85;color:#ffffff;">${safeBadge} · SIMAGANG GUNADARMA</p>
                  <h2 style="margin:6px 0 0;font-size:18px;font-weight:800;line-height:1.3;color:#ffffff;">${safeHeadline}</h2>
                </td>
              </tr>
            </table>
          </div>
          <div style="border:1px solid #E2E8F0;border-top:none;padding:24px;border-radius:0 0 14px 14px;background:#ffffff;">
            <p style="margin-top:0;">Halo <strong>${safeNama}</strong>,</p>
            <p style="font-size:14px;">${safePesan}</p>
            ${catatanHtml}
            <div style="margin:24px 0;">
              <a href="${params.actionUrl}" style="display:inline-block;background:#315780;color:#ffffff;text-decoration:none;font-size:13px;font-weight:700;padding:12px 22px;border-radius:10px;">
                ${safeCta} →
              </a>
            </div>
            <p style="font-size:11px;color:#64748B;word-break:break-all;">${escHtml(params.linkHintText)}<br/><a href="${params.actionUrl}" style="color:#315780;">${params.actionUrl}</a></p>
            <hr style="border:none;border-top:1px solid #E2E8F0;margin:20px 0;"/>
            <p style="margin:0;font-size:11px;color:#94A3B8;">Email ini dikirim otomatis oleh sistem SiMagang (<strong>no-reply</strong>). Mohon tidak membalas email ini.</p>
          </div>
        </div>
      `,
      ...(hasLogo
        ? {
            attachments: [
              {
                filename: "logo-gunadarma.png",
                path: logoPath,
                cid: "logo-gunadarma",
                contentDisposition: "inline" as const,
              },
            ],
          }
        : {}),
    });

    await query(
      `UPDATE notifikasi_email SET status_kirim = 'terkirim', tgl_kirim = NOW() WHERE id_notifikasi = $1`,
      [idNotifikasi]
    );
    if (params.markSuratEmailSent && params.idPengajuanSurat) {
      await query(
        `UPDATE pengajuan_surat SET tgl_email_terkirim = NOW() WHERE id_pengajuan_surat = $1`,
        [params.idPengajuanSurat]
      );
    }

    return { statusKirim: "terkirim" };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (!isLocal) console.error("[SiMagang SMTP]", msg);
    await query(
      `UPDATE notifikasi_email SET status_kirim = 'gagal', pesan_error = $1 WHERE id_notifikasi = $2`,
      [msg.slice(0, 500), idNotifikasi]
    );
    return { statusKirim: "gagal", pesanError: msg };
  }
}
