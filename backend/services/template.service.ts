import { query } from "../db/pool";
import { fmtDateID, fmtSizeKb, MAX_FILE_BYTES_5MB } from "../config/constants";
import { AppError } from "../middleware/errors";
import { SessionUser } from "../middleware/auth";
import {
  generateTemplateLaporanPdfBuffer,
  generateTemplateLogbookPdfBuffer,
} from "./pdf.service";
import { readStoredFile, saveBufferToStorage, saveUploadedFile } from "./storage.service";

const BUILTIN_TEMPLATE_FILES: Record<"logbook" | "laporan_akhir", string> = {
  logbook: "Template_Logbook_Magang.pdf",
  laporan_akhir: "Template_Laporan_Magang.pdf",
};

export async function listTemplates() {
  const { rows } = await query<{
    id_template: number;
    jenis_template: "logbook" | "laporan_akhir";
    nama_file: string;
    ukuran_kb: string;
    tgl_unggah: string;
  }>(
    `SELECT DISTINCT ON (jenis_template)
            id_template, jenis_template, nama_file, ukuran_kb, tgl_unggah
     FROM template_dokumen
     ORDER BY jenis_template, tgl_unggah DESC, id_template DESC`
  );

  return rows.map((r) => ({
    id_template: r.id_template,
    jenis_template: r.jenis_template,
    nama_file: r.nama_file,
    ukuran: fmtSizeKb(r.ukuran_kb),
    tanggal: fmtDateID(r.tgl_unggah, true),
    downloadUrl: `/api/templates/${r.jenis_template}/download`,
  }));
}

export async function uploadTemplate(
  user: SessionUser,
  jenisTemplate: "logbook" | "laporan_akhir",
  file: File
) {
  let idDosen = user.id_dosen;
  if (!idDosen) {
    if (user.role !== "admin") {
      throw new AppError(403, "Hanya dosen pendamping atau admin yang dapat mengunggah template.");
    }
    const d = await query<{ id_dosen: number }>(
      `SELECT id_dosen FROM dosen_pendamping ORDER BY id_dosen ASC LIMIT 1`
    );
    idDosen = d.rows[0]?.id_dosen ?? null;
  }
  if (!idDosen) {
    throw new AppError(400, "Belum ada profil dosen pendamping untuk pencatatan template.");
  }

  const saved = await saveUploadedFile(
    file,
    "template",
    ["pdf", "doc", "docx"],
    MAX_FILE_BYTES_5MB
  );

  const { rows } = await query<{ id_template: number }>(
    `INSERT INTO template_dokumen (id_dosen, jenis_template, nama_file, path_file, ukuran_kb)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id_template`,
    [idDosen, jenisTemplate, saved.namaFile, saved.pathFile, saved.ukuranKb]
  );

  return {
    id_template: rows[0].id_template,
    jenis_template: jenisTemplate,
    nama_file: saved.namaFile,
    ukuran: fmtSizeKb(saved.ukuranKb),
    downloadUrl: `/api/templates/${jenisTemplate}/download`,
  };
}

export async function downloadTemplateFile(jenis: "logbook" | "laporan_akhir") {
  const { rows } = await query<{ nama_file: string; path_file: string }>(
    `SELECT nama_file, path_file
     FROM template_dokumen
     WHERE jenis_template = $1
     ORDER BY tgl_unggah DESC, id_template DESC
     LIMIT 1`,
    [jenis]
  );

  const defaultName = BUILTIN_TEMPLATE_FILES[jenis];
  const builtinPath = `template/${defaultName}`;
  const rowPath = rows[0]?.path_file?.replace(/\\/g, "/").replace(/^\/+/, "") ?? "";

  if (!rows[0] || rowPath === builtinPath) {
    const buffer =
      jenis === "logbook"
        ? await generateTemplateLogbookPdfBuffer()
        : await generateTemplateLaporanPdfBuffer();
    try {
      saveBufferToStorage(buffer, "template", defaultName);
    } catch {
      // Best-effort sync to disk
    }
    return {
      buffer,
      contentType: "application/pdf",
      filename: defaultName,
      downloadName: rows[0]?.nama_file || defaultName,
    };
  }

  const f = readStoredFile(rows[0].path_file);
  return { ...f, downloadName: rows[0].nama_file };
}
