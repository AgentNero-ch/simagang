import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { env } from "../config/env";
import { AppError } from "../middleware/errors";

const MIME_BY_EXT: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

const ALLOWED_MIMES: Record<string, string[]> = {
  pdf: ["application/pdf", "application/octet-stream"],
  doc: ["application/msword", "application/octet-stream"],
  docx: [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/octet-stream",
    "application/zip",
  ],
  jpg: ["image/jpeg", "image/jpg"],
  jpeg: ["image/jpeg", "image/jpg"],
  png: ["image/png"],
  webp: ["image/webp"],
};

export function getStorageRoot(): string {
  const root = path.resolve(process.cwd(), env.storageDir);
  if (!fs.existsSync(root)) {
    fs.mkdirSync(root, { recursive: true });
  }
  return root;
}

export function resolveSafeStoragePath(relativePath: string): string {
  const root = getStorageRoot();
  const normalized = relativePath.replace(/^[\\/]+/, "").replace(/^storage[\\/]/, "");
  const resolved = path.resolve(root, normalized);
  if (!resolved.startsWith(root + path.sep) && resolved !== root) {
    throw new AppError(403, "Akses path berkas tidak diizinkan.");
  }
  return resolved;
}

export function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "dokumen";
}

export async function saveUploadedFile(
  file: File,
  subdir: string,
  allowedExts: string[],
  maxBytes: number
): Promise<{
  namaFile: string;
  pathFile: string;
  tipeFile: string;
  ukuranKb: number;
}> {
  if (!file || typeof file.arrayBuffer !== "function") {
    throw new AppError(400, "Berkas wajib diunggah.");
  }
  if (file.size <= 0) {
    throw new AppError(400, "Berkas tidak boleh kosong.");
  }
  if (file.size > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    throw new AppError(400, `Ukuran berkas maksimal ${maxMb} MB.`);
  }

  const origName = file.name || "dokumen.pdf";
  const extRaw = path.extname(origName).toLowerCase().replace(/^\./, "");
  const ext = extRaw === "jpeg" ? "jpg" : extRaw;

  if (!allowedExts.includes(ext) && !allowedExts.includes(extRaw)) {
    throw new AppError(
      400,
      `Format berkas harus ${allowedExts.map((e) => e.toUpperCase()).join(", ")}.`
    );
  }

  if (file.type) {
    const validMimes = ALLOWED_MIMES[extRaw] ?? ALLOWED_MIMES[ext] ?? [];
    if (validMimes.length > 0 && !validMimes.includes(file.type)) {
      throw new AppError(400, "Tipe MIME berkas tidak sesuai dengan ekstensi.");
    }
  }

  const root = getStorageRoot();
  const dir = path.resolve(root, subdir);
  if (!dir.startsWith(root + path.sep) && dir !== root) {
    throw new AppError(403, "Direktori penyimpanan tidak valid.");
  }
  fs.mkdirSync(dir, { recursive: true });

  const safeBase = sanitizeFilename(path.basename(origName, path.extname(origName)));
  const uniqueName = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}-${safeBase}.${ext}`;
  const fullPath = path.resolve(dir, uniqueName);
  const relPath = path.posix.join(subdir.replace(/\\/g, "/"), uniqueName);

  const buf = Buffer.from(await file.arrayBuffer());
  if (ext === "pdf") {
    if (buf.length < 5 || buf.subarray(0, 5).toString("latin1") !== "%PDF-") {
      throw new AppError(400, "Berkas bukan dokumen PDF yang valid.");
    }
  } else if (ext === "jpg" || ext === "jpeg") {
    if (buf.length < 3 || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) {
      throw new AppError(400, "Berkas gambar JPG tidak valid.");
    }
  } else if (ext === "png") {
    if (buf.length < 8 || buf[0] !== 0x89 || buf[1] !== 0x50 || buf[2] !== 0x4e || buf[3] !== 0x47) {
      throw new AppError(400, "Berkas gambar PNG tidak valid.");
    }
  } else if (ext === "webp") {
    if (
      buf.length < 12 ||
      buf.subarray(0, 4).toString("latin1") !== "RIFF" ||
      buf.subarray(8, 12).toString("latin1") !== "WEBP"
    ) {
      throw new AppError(400, "Berkas gambar WEBP tidak valid.");
    }
  }

  fs.writeFileSync(fullPath, buf);

  return {
    namaFile: origName,
    pathFile: relPath,
    tipeFile: ext,
    ukuranKb: Number((file.size / 1024).toFixed(1)),
  };
}

export function saveBufferToStorage(
  buffer: Buffer,
  subdir: string,
  filename: string
): string {
  const root = getStorageRoot();
  const dir = path.resolve(root, subdir);
  fs.mkdirSync(dir, { recursive: true });
  const safeName = sanitizeFilename(filename);
  const fullPath = path.resolve(dir, safeName);
  fs.writeFileSync(fullPath, buffer);
  return path.posix.join(subdir.replace(/\\/g, "/"), safeName);
}

export function readStoredFile(relativePath: string): {
  buffer: Buffer;
  contentType: string;
  filename: string;
} {
  const fullPath = resolveSafeStoragePath(relativePath);
  if (!fs.existsSync(fullPath)) {
    throw new AppError(404, "Berkas tidak ditemukan di server.");
  }
  const ext = path.extname(fullPath).toLowerCase().replace(/^\./, "");
  return {
    buffer: fs.readFileSync(fullPath),
    contentType: MIME_BY_EXT[ext] ?? "application/octet-stream",
    filename: path.basename(fullPath),
  };
}
