import zlib from "node:zlib";
import { AppError } from "../middleware/errors";
import {
  isKelasTingkatEligible,
  KELAS_ERROR_MSG,
  normalizeKelas,
  SEMESTER_ELIGIBLE_MAX,
  SEMESTER_ELIGIBLE_MIN,
} from "../config/constants";

export type KrsMatkulItem = {
  kode: string;
  nama: string;
  sks: number;
  jenis?: string | null;
  kelas?: string | null;
};

export type ParsedKrs = {
  nama: string;
  npm: string;
  fakultas: string;
  jurusan: string;
  semester: number | null;
  kelas: string;
  tahun_akademik: string;
  total_sks: number;
  total_sks_krs: number | null;
  matkul: KrsMatkulItem[];
};

function decodePdfLiteralString(src: string, openParenIdx: number): { text: string; endIdx: number } {
  let i = openParenIdx + 1;
  let depth = 1;
  let out = "";

  while (i < src.length && depth > 0) {
    const ch = src[i];
    if (ch === "\\") {
      const next = src[i + 1] ?? "";
      if (next === "n") {
        out += "\n";
        i += 2;
      } else if (next === "r") {
        out += "\r";
        i += 2;
      } else if (next === "t") {
        out += "\t";
        i += 2;
      } else if (next === "b") {
        out += "\b";
        i += 2;
      } else if (next === "f") {
        out += "\f";
        i += 2;
      } else if (/[0-7]/.test(next)) {
        const oct = src.slice(i + 1, i + 4).match(/^[0-7]{1,3}/)?.[0] ?? next;
        out += String.fromCharCode(parseInt(oct, 8));
        i += 1 + oct.length;
      } else {
        out += next;
        i += 2;
      }
      continue;
    }
    if (ch === "(") {
      depth++;
      out += ch;
      i++;
      continue;
    }
    if (ch === ")") {
      depth--;
      if (depth === 0) {
        return { text: out, endIdx: i };
      }
      out += ch;
      i++;
      continue;
    }
    out += ch;
    i++;
  }

  return { text: out, endIdx: i };
}

function extractTokensFromContentStream(content: string): string[] {
  const tokens: string[] = [];
  let i = 0;

  while (i < content.length) {
    const ch = content[i];

    // Skip comments
    if (ch === "%") {
      const nl = content.indexOf("\n", i);
      if (nl === -1) break;
      i = nl + 1;
      continue;
    }

    // Handle array [...] TJ
    if (ch === "[") {
      let j = i + 1;
      let combined = "";
      let closed = false;
      while (j < content.length) {
        if (content[j] === "(") {
          const { text, endIdx } = decodePdfLiteralString(content, j);
          combined += text;
          j = endIdx + 1;
          continue;
        }
        if (content[j] === "]") {
          closed = true;
          j++;
          break;
        }
        j++;
      }
      if (closed) {
        const after = content.slice(j, j + 16).match(/^\s*(TJ|Tj)\b/);
        if (after) {
          const cleaned = combined.replace(/\s+/g, " ").trim();
          if (cleaned) tokens.push(cleaned);
          i = j + after[0].length;
          continue;
        }
      }
      i++;
      continue;
    }

    // Handle standalone (...) Tj
    if (ch === "(") {
      const { text, endIdx } = decodePdfLiteralString(content, i);
      const after = content.slice(endIdx + 1, endIdx + 17).match(/^\s*(Tj|TJ|'|")\b/);
      if (after) {
        const cleaned = text.replace(/\s+/g, " ").trim();
        if (cleaned) tokens.push(cleaned);
        i = endIdx + 1 + after[0].length;
        continue;
      }
      i = endIdx + 1;
      continue;
    }

    i++;
  }

  return tokens;
}

export function extractPdfTextTokens(buffer: Buffer): string[] {
  if (buffer.length < 5 || buffer.subarray(0, 5).toString("utf8") !== "%PDF-") {
    throw new AppError(400, "File KRS harus berupa dokumen PDF yang valid.");
  }

  const rawLatin = buffer.toString("latin1");
  const allTokens: string[] = [];
  let pos = 0;

  while ((pos = rawLatin.indexOf("stream", pos)) !== -1) {
    // Ensure "stream" is not part of "endstream"
    if (pos >= 3 && rawLatin.slice(pos - 3, pos + 6) === "endstream") {
      pos += 6;
      continue;
    }

    let start = pos + 6;
    if (buffer[start] === 0x0d && buffer[start + 1] === 0x0a) start += 2;
    else if (buffer[start] === 0x0a) start += 1;
    else if (buffer[start] === 0x0d) start += 1;

    const end = rawLatin.indexOf("endstream", start);
    if (end === -1) break;

    const rawSlice = buffer.subarray(start, end);
    let content: string | null = null;

    try {
      content = zlib.inflateSync(rawSlice).toString("latin1");
    } catch {
      const candidate = rawSlice.toString("latin1");
      if (candidate.includes("TJ") || candidate.includes("Tj")) {
        content = candidate;
      }
    }

    if (content && (content.includes("TJ") || content.includes("Tj"))) {
      allTokens.push(...extractTokensFromContentStream(content));
    }

    pos = end + 9;
  }

  return allTokens;
}

function readHeaderValue(tokens: string[], label: string): string {
  const upperLabel = label.toUpperCase();
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i].trim();
    const u = t.toUpperCase();

    if (u === upperLabel || u === `${upperLabel}:` || u === `${upperLabel} :`) {
      let j = i + 1;
      if (tokens[j]?.trim() === ":") j++;
      return (tokens[j] ?? "").trim();
    }

    const inlineMatch = t.match(new RegExp(`^${label}\\s*:\\s*(.+)$`, "i"));
    if (inlineMatch) {
      return inlineMatch[1].trim();
    }
  }
  return "";
}

export function parseKrsPdfBuffer(buffer: Buffer): ParsedKrs {
  const tokens = extractPdfTextTokens(buffer);

  const nama = readHeaderValue(tokens, "NAMA");
  const npmRaw = readHeaderValue(tokens, "NPM");
  const npm = npmRaw.match(/\d{8}/)?.[0] ?? "";
  const fakultas = readHeaderValue(tokens, "FAKULTAS");
  const jurusan = readHeaderValue(tokens, "JURUSAN");
  const semRaw = readHeaderValue(tokens, "JUMLAH SEMESTER");
  const semNum = parseInt(semRaw, 10);
  const semester = !Number.isNaN(semNum) && semNum >= 1 && semNum <= 14 ? semNum : null;
  const kelasRaw = readHeaderValue(tokens, "KELAS");
  const kelas = kelasRaw.replace(/\s*\([^)]*\)\s*$/, "").trim();
  const tahunRaw = readHeaderValue(tokens, "TAHUN");
  const tahun_akademik = tahunRaw.replace(/\s*\/\s*/g, "/").trim();

  const totalKrsRaw = readHeaderValue(tokens, "TOTAL SKS");
  const totalKrsNum = parseInt(totalKrsRaw, 10);
  const total_sks_krs = !Number.isNaN(totalKrsNum) ? totalKrsNum : null;

  const kodeRegex = /^[A-Z]{2,4}-?\d{5,6}$/;
  const kelasRegex = /^\d[A-Z]{2}\d{2}$/i;
  const jenisRegex = /^[UWP]$/i;
  const sksRegex = /^[1-8]$/;

  const matkul: KrsMatkulItem[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < tokens.length; i++) {
    const kode = tokens[i].trim();
    if (!kodeRegex.test(kode) || seen.has(kode)) continue;

    const nameParts: string[] = [];
    let rowKelas: string | null = null;
    let rowJenis: string | null = null;
    let rowSks: number | null = null;

    for (let j = i + 1; j < Math.min(i + 11, tokens.length); j++) {
      const tok = tokens[j].trim();
      if (!tok) continue;
      if (kodeRegex.test(tok)) break;
      if (/^TOTAL\s+SKS/i.test(tok)) break;
      if (/^\d+\.$/.test(tok) && rowSks !== null) break;

      if (kelasRegex.test(tok) && !rowKelas) {
        rowKelas = tok.toUpperCase();
        continue;
      }
      if (jenisRegex.test(tok) && rowKelas && !rowJenis) {
        rowJenis = tok.toUpperCase();
        continue;
      }
      if (sksRegex.test(tok) && nameParts.length > 0 && (rowKelas || rowJenis || j > i + 1)) {
        rowSks = Number(tok);
        break;
      }

      nameParts.push(tok);
    }

    const namaMk = nameParts
      .join(" ")
      .replace(/\s*\*\s*$/, "")
      .replace(/\s+/g, " ")
      .trim();

    if (namaMk && rowSks !== null) {
      seen.add(kode);
      matkul.push({
        kode,
        nama: namaMk,
        sks: rowSks,
        jenis: rowJenis,
        kelas: rowKelas,
      });
    }
  }

  if (matkul.length === 0) {
    throw new AppError(
      400,
      "Daftar mata kuliah tidak ditemukan pada PDF KRS. Pastikan mengunggah file PDF KRS asli dari Studentsite Gunadarma (bukan foto/scan gambar)."
    );
  }

  const total_sks = matkul.reduce((sum, m) => sum + m.sks, 0);

  return {
    nama,
    npm,
    fakultas,
    jurusan,
    semester,
    kelas,
    tahun_akademik,
    total_sks,
    total_sks_krs,
    matkul,
  };
}

export function validateKrsOwnership(parsed: ParsedKrs, expectedNpm: string | null) {
  if (!expectedNpm) {
    throw new AppError(400, "Lengkapi identitas NPM mahasiswa terlebih dahulu.");
  }
  if (!parsed.npm) {
    throw new AppError(
      400,
      "NPM tidak ditemukan pada file PDF KRS. Pastikan mengunggah PDF KRS asli dari Studentsite Gunadarma."
    );
  }
  if (parsed.npm !== expectedNpm) {
    throw new AppError(
      400,
      `NPM pada KRS (${parsed.npm}) tidak sesuai dengan NPM akun Anda (${expectedNpm}). Wajib mengunggah KRS milik Anda sendiri.`
    );
  }
}

export function validateKrsMatchesAcademic(
  parsed: ParsedKrs,
  expected: { kelas?: string | null; semester?: number | null }
) {
  const krsKelas = normalizeKelas(parsed.kelas);
  const expectedKelas = normalizeKelas(expected.kelas);

  if (!krsKelas) {
    throw new AppError(
      400,
      "Informasi kelas tidak ditemukan pada file PDF KRS. Pastikan mengunggah PDF KRS asli dari Studentsite Gunadarma."
    );
  }
  if (!isKelasTingkatEligible(krsKelas)) {
    throw new AppError(
      400,
      `Kelas pada KRS (${krsKelas}) bukan tingkat 3 atau 4. ${KELAS_ERROR_MSG}`
    );
  }
  if (expectedKelas && krsKelas !== expectedKelas) {
    throw new AppError(
      400,
      `Kelas pada KRS (${krsKelas}) tidak sesuai dengan kelas yang Anda input (${expectedKelas}). Harap sesuaikan kelas atau unggah KRS yang benar.`
    );
  }

  if (parsed.semester == null) {
    throw new AppError(
      400,
      "Informasi semester tidak ditemukan pada file PDF KRS. Pastikan mengunggah PDF KRS asli dari Studentsite Gunadarma."
    );
  }
  if (
    parsed.semester < SEMESTER_ELIGIBLE_MIN ||
    parsed.semester > SEMESTER_ELIGIBLE_MAX
  ) {
    throw new AppError(
      400,
      `Semester pada KRS (Semester ${parsed.semester}) tidak memenuhi syarat. Pengajuan konversi hanya untuk semester ${SEMESTER_ELIGIBLE_MIN} sampai ${SEMESTER_ELIGIBLE_MAX}.`
    );
  }
  if (expected.semester != null && parsed.semester !== expected.semester) {
    throw new AppError(
      400,
      `Semester pada KRS (Semester ${parsed.semester}) tidak sesuai dengan semester yang Anda input (Semester ${expected.semester}). Harap sesuaikan data semester atau unggah KRS semester berjalan yang sesuai.`
    );
  }
}
