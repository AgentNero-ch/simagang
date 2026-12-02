import fs from "node:fs";
import path from "node:path";
import PDFDocument from "pdfkit";
import { resolveSafeStoragePath, saveBufferToStorage } from "./storage.service";

interface FontSet {
  regular: string;
  bold: string;
  italic: string;
  boldItalic: string;
}

const BULAN_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

function cleanText(v?: string | null): string {
  if (!v) return "";
  return v
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trimEnd();
}

function registerFonts(doc: PDFKit.PDFDocument): FontSet {
  const fontDir = path.join(process.cwd(), "backend", "assets", "fonts");
  const reg = path.join(fontDir, "arial.ttf");
  const bold = path.join(fontDir, "arialbd.ttf");
  const italic = path.join(fontDir, "ariali.ttf");
  const boldItalic = path.join(fontDir, "arialbi.ttf");

  if (
    fs.existsSync(reg) &&
    fs.existsSync(bold) &&
    fs.existsSync(italic) &&
    fs.existsSync(boldItalic)
  ) {
    try {
      doc.registerFont("UG-Regular", reg);
      doc.registerFont("UG-Bold", bold);
      doc.registerFont("UG-Italic", italic);
      doc.registerFont("UG-BoldItalic", boldItalic);
      return {
        regular: "UG-Regular",
        bold: "UG-Bold",
        italic: "UG-Italic",
        boldItalic: "UG-BoldItalic",
      };
    } catch {
      // Fallback to built-in Helvetica family if custom TTF fails
    }
  }

  return {
    regular: "Helvetica",
    bold: "Helvetica-Bold",
    italic: "Helvetica-Oblique",
    boldItalic: "Helvetica-BoldOblique",
  };
}

function renderPdfBuffer(
  build: (doc: PDFKit.PDFDocument, fonts: FontSet) => void | Promise<void>,
  opts?: { margin?: number; bufferPages?: boolean }
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: opts?.margin ?? 46,
      bufferPages: opts?.bufferPages ?? false,
    });
    const fonts = registerFonts(doc);
    const chunks: Buffer[] = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    Promise.resolve(build(doc, fonts))
      .then(() => doc.end())
      .catch(reject);
  });
}

function drawLine(
  doc: PDFKit.PDFDocument,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
  color: string
) {
  doc.save();
  doc.moveTo(x1, y1).lineTo(x2, y2).lineWidth(width).stroke(color);
  doc.restore();
}

function drawRect(
  doc: PDFKit.PDFDocument,
  x: number,
  y: number,
  w: number,
  h: number,
  opts?: { fill?: string; stroke?: string; lineWidth?: number }
) {
  doc.save();
  if (opts?.fill && opts?.stroke) {
    doc.lineWidth(opts.lineWidth ?? 0.6).rect(x, y, w, h).fillAndStroke(opts.fill, opts.stroke);
  } else if (opts?.fill) {
    doc.rect(x, y, w, h).fill(opts.fill);
  } else if (opts?.stroke) {
    doc.lineWidth(opts.lineWidth ?? 0.6).rect(x, y, w, h).stroke(opts.stroke);
  }
  doc.restore();
}

function drawLogoUG(doc: PDFKit.PDFDocument, x: number, y: number, w: number, h: number) {
  const logoPath = path.join(process.cwd(), "backend", "assets", "logo-ug.jpg");
  if (!fs.existsSync(logoPath)) return;
  try {
    doc.image(logoPath, x, y, { fit: [w, h], align: "center", valign: "center" });
  } catch {
    // skip if image cannot be decoded
  }
}

function fmtTanggalDDMMYYYY(date: Date): string {
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function fmtTanggalLongID(date: Date): string {
  return `${date.getDate()} ${BULAN_ID[date.getMonth()]} ${date.getFullYear()}`;
}

function terbilangIndonesia(n: number): string {
  const num = Math.max(0, Math.floor(n));
  const satuan = [
    "nol",
    "satu",
    "dua",
    "tiga",
    "empat",
    "lima",
    "enam",
    "tujuh",
    "delapan",
    "sembilan",
    "sepuluh",
    "sebelas",
  ];
  if (num < 12) return satuan[num];
  if (num < 20) return `${satuan[num - 10]} belas`;
  if (num < 100) {
    const puluh = Math.floor(num / 10);
    const sisa = num % 10;
    return sisa === 0 ? `${satuan[puluh]} puluh` : `${satuan[puluh]} puluh ${satuan[sisa]}`;
  }
  return String(num);
}

function formatDurasiTerbilang(durasi: string): string {
  const trimmed = cleanText(durasi).trim();
  if (/^\d+\s*\([^)]+\)\s*bulan\b/i.test(trimmed)) return trimmed;
  const match = trimmed.match(/^(\d+)\s+bulan\b(.*)$/i);
  if (!match) return trimmed;
  const angka = Number(match[1]);
  const rest = match[2] ?? "";
  return `${angka} (${terbilangIndonesia(angka)}) bulan${rest}`;
}

function deriveAngkatanFromNpm(npm: string): string {
  const clean = npm.trim();
  if (/^\d{8}$/.test(clean)) {
    return `20${clean.slice(3, 5)}`;
  }
  return "-";
}

function tryLoadSignature(ttdPath?: string | null): Buffer | null {
  if (!ttdPath) return null;
  try {
    const resolved = resolveSafeStoragePath(ttdPath);
    if (fs.existsSync(resolved)) {
      return fs.readFileSync(resolved);
    }
  } catch {
    return null;
  }
  return null;
}

function stampPageFooters(doc: PDFKit.PDFDocument, fonts: FontSet, marginX = 46) {
  const range = doc.bufferedPageRange();
  const total = range.count;
  for (let i = 0; i < total; i++) {
    doc.switchToPage(range.start + i);
    const prevBottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;

    const lineY = doc.page.height - 34;
    const textY = doc.page.height - 27;
    const contentW = doc.page.width - marginX * 2;

    drawLine(doc, marginX, lineY, doc.page.width - marginX, lineY, 0.5, "#CBD5E1");
    doc.font(fonts.regular).fontSize(7.5).fillColor("#64748B");
    doc.text(
      "SiMagang · Program Studi Sistem Informasi Universitas Gunadarma",
      marginX,
      textY,
      { width: contentW * 0.72, align: "left", lineBreak: false }
    );
    doc.text(`Halaman ${i + 1} dari ${total}`, marginX, textY, {
      width: contentW,
      align: "right",
      lineBreak: false,
    });

    doc.page.margins.bottom = prevBottom;
  }
}

function drawKopGunadarma(doc: PDFKit.PDFDocument, fonts: FontSet, nomorSurat: string): number {
  drawLogoUG(doc, 54, 28, 60, 63);

  const purple = "#532B67";
  doc
    .font(fonts.boldItalic)
    .fontSize(19)
    .fillColor(purple)
    .text("UNIVERSITAS GUNADARMA", 126, 30, { width: 416 });

  drawLine(doc, 126, 54, 542, 54, 1.6, purple);

  const nomorText = cleanText(nomorSurat) || "-";
  doc
    .font(fonts.bold)
    .fontSize(8.8)
    .fillColor("#111827")
    .text(nomorText, 126, 59, { width: 416, lineGap: 1.4 });

  const dirY = Math.max(doc.y + 3, 73);
  doc
    .font(fonts.regular)
    .fontSize(6.8)
    .fillColor("#222222")
    .text(
      "Fakultas Ilmu Komputer, Teknologi Industri, Ekonomi, Teknik Sipil & Perencanaan, Psikologi, Sastra dan Budaya, Ilmu Komunikasi ",
      126,
      dirY,
      { width: 416, lineGap: 1.0, continued: true }
    )
    .font(fonts.bold)
    .fillColor(purple)
    .text("Program Diploma (D3) ", { continued: true })
    .font(fonts.regular)
    .fillColor("#222222")
    .text("Manajemen Informatika, Teknik Komputer, Akuntansi Komputer, Manajemen Keuangan dan Pemasaran. ", {
      continued: true,
    })
    .font(fonts.bold)
    .fillColor(purple)
    .text("Program Sarjana (S1) ", { continued: true })
    .font(fonts.regular)
    .fillColor("#222222")
    .text(
      "Sistem Informasi, Sistem Komputer, Teknik Informatika, Teknik Elektro, Teknik Mesin, Teknik Industri, Akuntansi, Manajemen, Teknik Arsitektur, Teknik Sipil, Psikologi, Sastra Inggris, Ilmu Komunikasi. ",
      { continued: true }
    )
    .font(fonts.bold)
    .fillColor(purple)
    .text("Program Magister (S2) ", { continued: true })
    .font(fonts.regular)
    .fillColor("#222222")
    .text(
      "Sistem Informasi, Manajemen, Teknik Elektro, Sastra Inggris, Psikologi, Teknik Sipil, Teknik Mesin. ",
      { continued: true }
    )
    .font(fonts.bold)
    .fillColor(purple)
    .text("Program Doktor (S3) ", { continued: true })
    .font(fonts.regular)
    .fillColor("#222222")
    .text("Ilmu Ekonomi, Teknologi Informasi, Psikologi.", { continued: false });

  const kopBottom = Math.max(doc.y + 6, 118);
  drawLine(doc, 54, kopBottom, 542, kopBottom, 1.2, "#1F2937");
  doc.fillColor("#111827");
  return kopBottom;
}

function drawKopKonversiGunadarma(
  doc: PDFKit.PDFDocument,
  fonts: FontSet,
  nomorSurat?: string | null
): number {
  drawLogoUG(doc, 54, 28, 64, 67);

  const purple = "#532B67";
  doc
    .font(fonts.bold)
    .fontSize(18.5)
    .fillColor(purple)
    .text("UNIVERSITAS GUNADARMA", 130, 28, { width: 412 });

  const nomorText = cleanText(nomorSurat) || "SK. No.92/DIKTI/Kep/1996";
  doc
    .font(fonts.bold)
    .fontSize(8.6)
    .fillColor("#111827")
    .text(nomorText, 130, 49, { width: 412, lineGap: 1.3 });

  const startY = Math.max(doc.y + 3, 61);
  doc
    .font(fonts.bold)
    .fontSize(7.0)
    .fillColor(purple)
    .text("Program Diploma (D3) ", 130, startY, { width: 412, lineGap: 1.15, continued: true })
    .font(fonts.regular)
    .fillColor("#2B2B2B")
    .text("Manajemen Informatika, Teknik Komputer, Akuntansi Komputer, Manajemen Keuangan, Manajemen Pemasaran")
    .font(fonts.bold)
    .fillColor(purple)
    .text("Program Sarjana (S1) ", 130, doc.y + 1.5, { width: 412, lineGap: 1.15, continued: true })
    .font(fonts.regular)
    .fillColor("#2B2B2B")
    .text(
      "Sistem Informasi, Sistem Komputer, Teknik Informatika, Teknik Elektro, Teknik Mesin, Teknik Industri, Agroteknologi, Akuntansi, Manajemen, Ekonomi Syariah, Teknik Arsitektur, Teknik Sipil, Design Interior, Psikologi, Sastra Inggris, Pariwisata, Sastra Tiongkok, Ilmu Komunikasi, Farmasi, Kedokteran, Kebidanan"
    )
    .font(fonts.bold)
    .fillColor(purple)
    .text("Program Magister (S2) ", 130, doc.y + 1.5, { width: 412, lineGap: 1.15, continued: true })
    .font(fonts.regular)
    .fillColor("#2B2B2B")
    .text(
      "Sistem Informasi, Manajemen, Teknik Elektro, Sastra Inggris, Psikologi, Psikologi Profesi, Teknik Sipil, Teknik Mesin, Ilmu Komunikasi, Arsitektur"
    )
    .font(fonts.bold)
    .fillColor(purple)
    .text("Program Doktor (S3) ", 130, doc.y + 1.5, { width: 412, lineGap: 1.15, continued: true })
    .font(fonts.regular)
    .fillColor("#2B2B2B")
    .text("Ilmu Ekonomi, Teknologi Informasi, Ilmu Psikologi", { continued: false });

  const lineY = Math.max(doc.y + 8, 134);
  drawLine(doc, 54, lineY, 542, lineY, 1.6, "#111827");
  doc.fillColor("#111827");
  return lineY;
}

function drawKopInstitusi(doc: PDFKit.PDFDocument, fonts: FontSet, marginX = 46): number {
  const rightX = doc.page.width - marginX;
  const contentW = rightX - marginX;

  drawLogoUG(doc, marginX, 32, 54, 56);

  doc
    .font(fonts.bold)
    .fontSize(15)
    .fillColor("#532B67")
    .text("UNIVERSITAS GUNADARMA", marginX, 33, { width: contentW, align: "center" });
  doc
    .font(fonts.bold)
    .fontSize(10)
    .fillColor("#1E2F4F")
    .text("FAKULTAS ILMU KOMPUTER DAN TEKNOLOGI INFORMASI", marginX, 52, {
      width: contentW,
      align: "center",
    });
  doc
    .font(fonts.regular)
    .fontSize(9.2)
    .fillColor("#334155")
    .text("Program Studi Sistem Informasi", marginX, 66, {
      width: contentW,
      align: "center",
    });
  doc
    .font(fonts.regular)
    .fontSize(8)
    .fillColor("#64748B")
    .text("Jl. Margonda Raya No. 100, Pondok Cina, Beji, Kota Depok, Jawa Barat 16424", marginX, 79, {
      width: contentW,
      align: "center",
    });

  const lineY = 97;
  drawLine(doc, marginX, lineY, rightX, lineY, 1.5, "#532B67");
  drawLine(doc, marginX, lineY + 3, rightX, lineY + 3, 0.5, "#CBD5E1");
  doc.fillColor("#111827");
  return lineY + 15;
}

function drawKeyValueRows(
  doc: PDFKit.PDFDocument,
  fonts: FontSet,
  rows: [string, string][],
  opts?: {
    x?: number;
    labelWidth?: number;
    colonX?: number;
    valueX?: number;
    valueWidth?: number;
    fontSize?: number;
    lineGap?: number;
    gap?: number;
    onPageBreak?: () => number;
    maxY?: number;
  }
) {
  const x = opts?.x ?? 68;
  const labelWidth = opts?.labelWidth ?? 128;
  const colonX = opts?.colonX ?? x + 132;
  const valueX = opts?.valueX ?? x + 144;
  const valueWidth = opts?.valueWidth ?? 315;
  const fontSize = opts?.fontSize ?? 9.8;
  const lineGap = opts?.lineGap ?? 1.6;
  const gap = opts?.gap ?? 3.5;
  const maxY = opts?.maxY ?? 785;

  for (const [label, rawVal] of rows) {
    const safeVal = cleanText(rawVal) || "-";
    doc.font(fonts.regular).fontSize(fontSize).fillColor("#111827");
    const lh = doc.heightOfString(label, { width: labelWidth, lineGap });
    const vh = doc.heightOfString(safeVal, { width: valueWidth, lineGap });
    const rowH = Math.max(lh, vh, 13);

    if (doc.y + rowH > maxY && opts?.onPageBreak) {
      doc.y = opts.onPageBreak();
    }

    const y = doc.y;
    doc.text(label, x, y, { width: labelWidth, lineGap });
    doc.text(":", colonX, y, { width: 10 });
    doc.text(safeVal, valueX, y, { width: valueWidth, lineGap });
    doc.y = y + rowH + gap;
  }
}

function drawNumberedList(
  doc: PDFKit.PDFDocument,
  fonts: FontSet,
  items: { num: string; text: string; numX: number; txtX: number; rightX: number }[],
  opts?: { fontSize?: number; lineGap?: number; gap?: number }
) {
  const fontSize = opts?.fontSize ?? 9.5;
  const lineGap = opts?.lineGap ?? 1.8;
  const gap = opts?.gap ?? 4;

  for (const item of items) {
    const y = doc.y;
    const width = item.rightX - item.txtX;
    doc.font(fonts.regular).fontSize(fontSize).fillColor("#111827");
    const th = doc.heightOfString(item.text, { width, align: "justify", lineGap });
    doc.text(item.num, item.numX, y, { width: item.txtX - item.numX - 2 });
    doc.text(item.text, item.txtX, y, { width, align: "justify", lineGap });
    doc.y = y + Math.max(th, 13) + gap;
  }
}

export async function generateSuratRekomendasiPdf(data: {
  id_pengajuan_surat: number;
  nomor_surat: string;
  nama_lengkap: string;
  npm: string;
  fakultas: string;
  program_studi: string;
  semester: number;
  tahun_akademik: string;
  alamat_rumah: string;
  no_handphone: string;
  subjek_penerima: string;
  nama_perusahaan: string;
  alamat_perusahaan: string;
  durasi_magang: number;
  posisi_magang: string;
  kaprodi_nama: string;
  kaprodi_jabatan: string;
  kaprodi_nip: string;
  kaprodi_email: string;
  kaprodi_telepon: string;
  kaprodi_ttd_path?: string | null;
}): Promise<string> {
  const ttdBuf = tryLoadSignature(data.kaprodi_ttd_path);

  const buffer = await renderPdfBuffer(
    (doc, fonts) => {
      const kopEnd = drawKopGunadarma(doc, fonts, cleanText(data.nomor_surat));

      const leftX = 68;
      const bodyWidth = 459;

      const titleY = kopEnd + 11;
      doc.font(fonts.bold).fontSize(11.5).fillColor("#111827").text("SURAT REKOMENDASI", leftX, titleY, {
        width: bodyWidth,
        align: "center",
      });
      const underlineY = doc.y + 1;
      const centerMid = leftX + bodyWidth / 2;
      drawLine(doc, centerMid - 72, underlineY, centerMid + 72, underlineY, 1.1, "#111827");

      doc.y = underlineY + 11;
      doc.font(fonts.regular).fontSize(9.5).fillColor("#111827");
      for (const line of [
        "Kepada Yth.",
        cleanText(data.subjek_penerima),
        cleanText(data.nama_perusahaan),
        cleanText(data.alamat_perusahaan),
      ]) {
        doc.text(line || "-", leftX, doc.y, { width: bodyWidth, lineGap: 1.1 });
        doc.y += 0.5;
      }

      doc.y += 8;
      doc.text("Melalui surat ini, saya yang bertanda tangan di bawah ini,", leftX, doc.y, {
        width: bodyWidth,
        lineGap: 1.2,
      });
      doc.y += 3.5;

      drawKeyValueRows(
        doc,
        fonts,
        [
          ["Nama", data.kaprodi_nama],
          ["Jabatan", data.kaprodi_jabatan],
          ["NIP/NIDN", data.kaprodi_nip],
          ["Email", data.kaprodi_email],
          ["No. Telepon/WA", data.kaprodi_telepon],
        ],
        {
          x: leftX,
          labelWidth: 124,
          colonX: leftX + 128,
          valueX: leftX + 140,
          valueWidth: bodyWidth - 140,
          fontSize: 9.5,
          lineGap: 1.2,
          gap: 2.0,
        }
      );

      doc.y += 6;
      doc.text("Memberikan rekomendasi kepada mahasiswa dengan data diri berikut ini:", leftX, doc.y, {
        width: bodyWidth,
        lineGap: 1.2,
      });
      doc.y += 3.5;

      const cleanFakultas =
        cleanText(data.fakultas).replace(/^Fakultas\s+/i, "").trim() || cleanText(data.fakultas);
      drawKeyValueRows(
        doc,
        fonts,
        [
          ["Nama", data.nama_lengkap],
          ["Alamat", data.alamat_rumah],
          ["NPM", data.npm],
          ["Fakultas", cleanFakultas],
          ["Jurusan/Program", data.program_studi],
          ["Semester", String(data.semester)],
          ["Tahun Akademik", data.tahun_akademik],
          ["No. Handphone", data.no_handphone],
        ],
        {
          x: leftX,
          labelWidth: 124,
          colonX: leftX + 128,
          valueX: leftX + 140,
          valueWidth: bodyWidth - 140,
          fontSize: 9.5,
          lineGap: 1.2,
          gap: 2.0,
        }
      );

      doc.y += 6;
      doc
        .font(fonts.regular)
        .fontSize(9.5)
        .text(
          `Mahasiswa di atas kami rekomendasikan untuk menjadi peserta Magang di ${cleanText(data.nama_perusahaan)} pada posisi ${cleanText(data.posisi_magang)} selama ${data.durasi_magang} bulan dengan pertimbangan bahwa mahasiswa tersebut sanggup mengikuti secara penuh dan bertanggung jawab hingga program selesai. Sebagai bentuk dukungan, kami selaku perwakilan kampus menyatakan kesediaan untuk hal berikut:`,
          leftX,
          doc.y,
          { width: bodyWidth, align: "justify", lineGap: 1.4 }
        );

      doc.y += 5;
      drawNumberedList(
        doc,
        fonts,
        [
          {
            num: "1.",
            text: "Memberikan dukungan dan bertanggung jawab atas mahasiswa selama periode pelaksanaan Magang.",
            numX: leftX,
            txtX: leftX + 16,
            rightX: leftX + bodyWidth,
          },
          {
            num: "2.",
            text: "Memberikan pengakuan keikutsertaan mahasiswa dalam Program Magang, Surat Keterangan Pendamping Ijazah, atau hal lainnya yang dapat diakui dan menunjang kegiatan akademik di kampus.",
            numX: leftX,
            txtX: leftX + 16,
            rightX: leftX + bodyWidth,
          },
          {
            num: "3.",
            text: "Menjadi jembatan koordinasi antara Tim Magang dan Mahasiswa apabila terjadi masalah atau kendala di kemudian hari.",
            numX: leftX,
            txtX: leftX + 16,
            rightX: leftX + bodyWidth,
          },
        ],
        { fontSize: 9.4, lineGap: 1.4, gap: 2.5 }
      );

      doc.y += 3;
      doc.font(fonts.regular).fontSize(9.5).text(
        "Demikian surat rekomendasi ini kami buat untuk dipergunakan dalam Program Magang sebagaimana mestinya.",
        leftX,
        doc.y,
        { width: bodyWidth, lineGap: 1.4 }
      );

      const signNeeded = 90;
      let signY = Math.max(doc.y + 12, 650);
      if (signY + signNeeded > 808) {
        doc.addPage({ size: "A4", margin: 42 });
        signY = 56;
      }

      const signX = 335;
      const signWidth = 192;

      doc.font(fonts.regular).fontSize(9.5).fillColor("#111827").text(
        `Jakarta, ${fmtTanggalDDMMYYYY(new Date())}`,
        signX,
        signY,
        { width: signWidth, align: "center" }
      );

      if (ttdBuf) {
        try {
          doc.image(ttdBuf, signX + (signWidth - 108) / 2, signY + 14, {
            fit: [108, 38],
            align: "center",
            valign: "center",
          });
        } catch {
          // skip invalid image
        }
      }

      doc
        .font(fonts.bold)
        .fontSize(9.2)
        .text(cleanText(data.kaprodi_nama), signX, signY + 56, {
          width: signWidth,
          align: "center",
        });
      doc
        .font(fonts.regular)
        .fontSize(8.4)
        .fillColor("#334155")
        .text(cleanText(data.kaprodi_jabatan), signX, doc.y + 1, {
          width: signWidth,
          align: "center",
        });
    },
    { margin: 42 }
  );

  return saveBufferToStorage(
    buffer,
    "surat",
    `rek-${String(data.id_pengajuan_surat).padStart(4, "0")}.pdf`
  );
}

export async function generateSuratKonversiPdf(data: {
  id_konversi: number;
  nomor_surat?: string | null;
  nama_lengkap: string;
  npm: string;
  kelas?: string | null;
  semester?: number | null;
  nama_periode: string;
  nama_mitra: string;
  posisi_magang: string;
  durasi_program: string;
  dosen_nama: string;
  matkul: { kode_mk?: string | null; nama_mk: string; sks: number }[];
  kaprodi_nama: string;
  kaprodi_jabatan: string;
  kaprodi_ttd_path?: string | null;
}): Promise<string> {
  const ttdBuf = tryLoadSignature(data.kaprodi_ttd_path);
  const totalSks = data.matkul.reduce((s, m) => s + Number(m.sks), 0);
  const angkatan = deriveAngkatanFromNpm(data.npm);
  const periodeClean = cleanText(data.nama_periode);
  const periodeUpper = periodeClean.toUpperCase();
  const durasiText = formatDurasiTerbilang(data.durasi_program);
  const totalSksText = `${totalSks} (${terbilangIndonesia(totalSks)}) SKS`;
  const tglStr = fmtTanggalLongID(new Date());
  const semValue = String(data.semester ?? 7);

  const buffer = await renderPdfBuffer(
    (doc, fonts) => {
      const leftX = 60;
      const bodyWidth = 476;
      const rightX = leftX + bodyWidth;

      // ==================== HALAMAN 1 ====================
      const kopEnd = drawKopKonversiGunadarma(doc, fonts, data.nomor_surat);

      doc
        .font(fonts.bold)
        .fontSize(10.3)
        .fillColor("#111827")
        .text("PENETAPAN RENCANA PENGAKUAN SATUAN KREDIT SEMESTER PEMBELAJARAN", leftX, kopEnd + 12, {
          width: bodyWidth,
          align: "center",
          lineGap: 2.0,
        })
        .text(`MAGANG MANDIRI ${periodeUpper}`, leftX, doc.y + 1.5, {
          width: bodyWidth,
          align: "center",
          lineGap: 2.0,
        })
        .text("PROGRAM STUDI SISTEM INFORMASI", leftX, doc.y + 1.5, {
          width: bodyWidth,
          align: "center",
        });

      doc.y += 12;
      doc
        .font(fonts.regular)
        .fontSize(9.5)
        .text(
          "Ketua Program Studi Sistem Informasi Universitas Gunadarma, berdasarkan Peraturan Menteri Pendidikan Tinggi, Sains, dan Teknologi Nomor 39 Tahun 2025 tentang Penjaminan Mutu Pendidikan Tinggi dan Peraturan Akademik Universitas Gunadarma, setelah meninjau kegiatan Magang Mandiri sebagai bentuk pembelajaran di luar program studi yang diikuti oleh mahasiswa berikut:",
          leftX,
          doc.y,
          { width: bodyWidth, align: "justify", lineGap: 2.0 }
        );

      doc.y += 8;
      drawKeyValueRows(
        doc,
        fonts,
        [
          ["Nama", data.nama_lengkap],
          ["NPM", data.npm],
          ["Angkatan", angkatan],
          [
            "Kegiatan",
            `Magang Mandiri sebagai ${cleanText(data.posisi_magang)} di ${cleanText(data.nama_mitra)}, selama ${durasiText}.`,
          ],
        ],
        {
          x: leftX,
          labelWidth: 96,
          colonX: leftX + 102,
          valueX: leftX + 114,
          valueWidth: bodyWidth - 114,
          fontSize: 9.5,
          lineGap: 1.6,
          gap: 3,
        }
      );

      doc.y += 7;
      // Mixed-font continued text uses left align to prevent PDFKit inter-word stretching gaps
      doc
        .font(fonts.regular)
        .fontSize(9.5)
        .text("Dengan ini ", leftX, doc.y, { width: bodyWidth, align: "left", lineGap: 2.0, continued: true })
        .font(fonts.bold)
        .text("menetapkan ", { continued: true })
        .font(fonts.regular)
        .text(`rencana pengakuan satuan kredit semester pembelajaran Magang Mandiri ${periodeClean} sebanyak `, {
          continued: true,
        })
        .font(fonts.bold)
        .text(totalSksText, { continued: true })
        .font(fonts.regular)
        .text(", untuk mata kuliah sebagaimana tercantum dalam lampiran. ", { continued: true })
        .font(fonts.italic)
        .text("(terlampir daftar mata kuliah yang ditetapkan untuk pengakuan satuan kredit semester)", {
          continued: false,
        });

      doc.y += 7;
      doc
        .font(fonts.regular)
        .fontSize(9.5)
        .text(
          "Mata kuliah tersebut ditetapkan oleh Program Studi berdasarkan kesesuaian capaian pembelajaran mata kuliah dengan kegiatan yang diikuti mahasiswa. Penetapan ini dapat ditinjau kembali oleh Program Studi apabila posisi, durasi, atau mitra magang berubah.",
          leftX,
          doc.y,
          { width: bodyWidth, align: "justify", lineGap: 2.0 }
        );

      doc.y += 7;
      doc.text("Pengakuan satuan kredit semester diberikan dengan ketentuan mahasiswa:", leftX, doc.y, {
        width: bodyWidth,
        lineGap: 1.8,
      });
      doc.y += 4;

      drawNumberedList(
        doc,
        fonts,
        [
          {
            num: "1.",
            text: "Memenuhi dan menyelesaikan kewajiban SKS pada semester berjalan di Universitas Gunadarma, yang tidak termasuk dalam mata kuliah yang diakui melalui Magang Mandiri ini, sebagai salah satu prasyarat pemenuhan gelar sarjana di Universitas Gunadarma;",
            numX: leftX + 4,
            txtX: leftX + 20,
            rightX,
          },
          {
            num: "2.",
            text: "Melaksanakan Magang Mandiri sesuai dengan rencana yang telah ditetapkan serta menyerahkan laporan penyelesaian Magang Mandiri kepada Program Studi, meliputi:",
            numX: leftX + 4,
            txtX: leftX + 20,
            rightX,
          },
          {
            num: "a.",
            text: "Logbook kegiatan yang ditandatangani pembimbing lapangan dari mitra (sesuai format yang ditetapkan Program Studi);",
            numX: leftX + 20,
            txtX: leftX + 36,
            rightX,
          },
          {
            num: "b.",
            text: "Bukti penyelesaian dan penilaian dari mitra magang (dapat berupa surat keterangan, sertifikat, atau karya hasil kegiatan);",
            numX: leftX + 20,
            txtX: leftX + 36,
            rightX,
          },
          {
            num: "3.",
            text: "Mengikuti Ujian Capaian Pembelajaran untuk setiap mata kuliah yang ditetapkan dalam lampiran.",
            numX: leftX + 4,
            txtX: leftX + 20,
            rightX,
          },
        ],
        { fontSize: 9.4, lineGap: 1.8, gap: 3.5 }
      );

      doc.y += 4;
      doc
        .font(fonts.bold)
        .fontSize(9.5)
        .text("Pernyataan mahasiswa: ", leftX, doc.y, {
          width: bodyWidth,
          align: "left",
          lineGap: 2.0,
          continued: true,
        })
        .font(fonts.regular)
        .text(
          "Saya telah membaca rencana pengakuan SKS yang ditetapkan oleh Program Studi di atas beserta lampirannya, dan menyatakan bersedia memenuhi seluruh ketentuannya.",
          { continued: false }
        );

      const sign1Needed = 115;
      let signY = Math.max(doc.y + 18, 632);
      if (signY + sign1Needed > 800) {
        doc.addPage({ size: "A4", margin: 42 });
        const contKop = drawKopKonversiGunadarma(doc, fonts, data.nomor_surat);
        signY = contKop + 24;
      }

      // Kolom Kiri: Kaprodi
      doc.font(fonts.regular).fontSize(9.4).fillColor("#111827");
      doc.text("Menetapkan,", leftX, signY + 13, { width: 225 });
      doc.text(cleanText(data.kaprodi_jabatan), leftX, signY + 27, { width: 225 });
      if (ttdBuf) {
        try {
          doc.image(ttdBuf, leftX + 8, signY + 44, {
            fit: [112, 44],
            valign: "center",
          });
        } catch {
          // ignore invalid signature
        }
      }
      doc.font(fonts.bold).fontSize(9.3).text(`(${cleanText(data.kaprodi_nama)})`, leftX, signY + 92, {
        width: 235,
      });

      // Kolom Kanan: Mahasiswa
      const rightSignX = 310;
      doc.font(fonts.regular).fontSize(9.4);
      doc.text(`Depok, ${tglStr}`, rightSignX, signY, { width: 226 });
      doc.text("Menyatakan bersedia,", rightSignX, signY + 13, { width: 226 });
      doc.text("Mahasiswa peserta Magang Mandiri", rightSignX, signY + 27, { width: 226 });
      doc.font(fonts.bold).fontSize(9.3).text(`(${cleanText(data.nama_lengkap)})`, rightSignX, signY + 92, {
        width: 226,
      });

      // ==================== HALAMAN 2 (LAMPIRAN) ====================
      doc.addPage({ size: "A4", margin: 42 });
      const kopEnd2 = drawKopKonversiGunadarma(doc, fonts, data.nomor_surat);

      doc.font(fonts.bold).fontSize(10).fillColor("#111827").text("Lampiran", leftX, kopEnd2 + 12, {
        width: bodyWidth,
      });

      doc
        .font(fonts.bold)
        .fontSize(10.3)
        .text("DAFTAR MATA KULIAH YANG DITETAPKAN UNTUK PENGAKUAN SATUAN KREDIT", leftX, doc.y + 6, {
          width: bodyWidth,
          align: "center",
          lineGap: 2.0,
        })
        .text(`SEMESTER PEMBELAJARAN MAGANG MANDIRI ${periodeUpper}`, leftX, doc.y + 1.5, {
          width: bodyWidth,
          align: "center",
          lineGap: 2.0,
        })
        .text("PROGRAM STUDI SISTEM INFORMASI", leftX, doc.y + 1.5, {
          width: bodyWidth,
          align: "center",
        });

      doc.y += 12;
      drawKeyValueRows(
        doc,
        fonts,
        [
          ["Nama", data.nama_lengkap],
          ["NPM", data.npm],
          ["Angkatan", angkatan],
        ],
        {
          x: leftX,
          labelWidth: 96,
          colonX: leftX + 102,
          valueX: leftX + 114,
          valueWidth: bodyWidth - 114,
          fontSize: 9.5,
          lineGap: 1.6,
          gap: 3,
        }
      );

      doc.y += 10;

      // Tabel Lampiran Mata Kuliah (total width = 476)
      const colNo = 30;
      const colKode = 66;
      const colNama = 136;
      const colSks = 34;
      const colSem = 34;
      const colKet = 176;
      const xNo = leftX;
      const xKode = xNo + colNo;
      const xNama = xKode + colKode;
      const xSks = xNama + colNama;
      const xSem = xSks + colSks;
      const xKet = xSem + colSem;
      const tblW = bodyWidth;

      const drawGridVerticals = (yTop: number, rowH: number, xs: number[]) => {
        for (const vx of xs) {
          drawLine(doc, vx, yTop, vx, yTop + rowH, 0.7, "#1F2937");
        }
      };

      const drawTableHeader = (startY: number): number => {
        const hdrH = 38;
        drawRect(doc, xNo, startY, tblW, hdrH, { fill: "#F3F4F6", stroke: "#1F2937", lineWidth: 0.7 });
        drawGridVerticals(startY, hdrH, [xKode, xSks, xSem, xKet]);
        drawLine(doc, xKode, startY + 19, xSks, startY + 19, 0.7, "#1F2937");
        drawLine(doc, xNama, startY + 19, xNama, startY + hdrH, 0.7, "#1F2937");

        doc.font(fonts.bold).fontSize(8.6).fillColor("#111827");
        doc.text("NO", xNo, startY + 14, { width: colNo, align: "center" });
        doc.text("MATA KULIAH", xKode, startY + 5, { width: colKode + colNama, align: "center" });
        doc.text("KODE", xKode, startY + 24, { width: colKode, align: "center" });
        doc.text("NAMA", xNama, startY + 24, { width: colNama, align: "center" });
        doc.text("SKS", xSks, startY + 14, { width: colSks, align: "center" });
        doc.text("SEM", xSem, startY + 14, { width: colSem, align: "center" });
        doc.text("KETERANGAN", xKet, startY + 14, { width: colKet, align: "center" });
        return startY + hdrH;
      };

      let ty = drawTableHeader(doc.y);
      const ketText =
        "Tidak mengikuti perkuliahan, UTS, UAS/Ujian Utama, Praktikum Penunjang dan Wajib Mengikuti Ujian Capaian Pembelajaran.";

      data.matkul.forEach((m, idx) => {
        const kodeVal = cleanText(m.kode_mk) || "-";
        const namaVal = cleanText(m.nama_mk) || "-";
        doc.font(fonts.regular).fontSize(8.5);
        const hKode = doc.heightOfString(kodeVal, { width: colKode - 8, lineGap: 1.1 });
        const hNama = doc.heightOfString(namaVal, { width: colNama - 10, lineGap: 1.15 });
        const hKet = doc.heightOfString(ketText, { width: colKet - 12, lineGap: 1.15 });
        const rowH = Math.max(hKode, hNama, hKet, 15) + 11;

        if (ty + rowH > 756) {
          doc.addPage({ size: "A4", margin: 42 });
          const nextKop = drawKopKonversiGunadarma(doc, fonts, data.nomor_surat);
          ty = drawTableHeader(nextKop + 16);
        }

        // Crisp outer row rect without bottom double-thick edge artifact
        drawRect(doc, xNo, ty, tblW, rowH, { stroke: "#1F2937", lineWidth: 0.7 });
        drawGridVerticals(ty, rowH, [xKode, xNama, xSks, xSem, xKet]);

        doc.font(fonts.regular).fontSize(8.5).fillColor("#111827");
        const midY = (h: number) => ty + Math.max(5.5, (rowH - h) / 2);

        doc.text(String(idx + 1), xNo, midY(10), { width: colNo, align: "center" });
        doc.text(kodeVal, xKode + 4, midY(hKode), { width: colKode - 8, align: "center", lineGap: 1.1 });
        doc.text(namaVal, xNama + 5, midY(hNama), { width: colNama - 10, lineGap: 1.15 });
        doc.text(String(m.sks), xSks, midY(10), { width: colSks, align: "center" });
        doc.text(semValue, xSem, midY(10), { width: colSem, align: "center" });
        doc.text(ketText, xKet + 6, ty + 5.5, { width: colKet - 12, lineGap: 1.15 });

        ty += rowH;
      });

      const footerH = 22;
      if (ty + footerH > 772) {
        doc.addPage({ size: "A4", margin: 42 });
        const nextKop = drawKopKonversiGunadarma(doc, fonts, data.nomor_surat);
        ty = drawTableHeader(nextKop + 16);
      }

      drawRect(doc, xNo, ty, tblW, footerH, { fill: "#F8FAFC", stroke: "#1F2937", lineWidth: 0.7 });
      drawGridVerticals(ty, footerH, [xSks, xSem, xKet]);

      doc.font(fonts.bold).fontSize(8.8).fillColor("#111827");
      doc.text("JUMLAH SKS", xNo, ty + 6.5, { width: colNo + colKode + colNama, align: "center" });
      doc.text(String(totalSks), xSks, ty + 6.5, { width: colSks, align: "center" });
      ty += footerH;

      const closingText = `Daftar mata kuliah di atas ditetapkan oleh Program Studi Sistem Informasi sebagai dasar pengakuan satuan kredit semester pembelajaran Magang Mandiri ${periodeClean}. Nilai mata kuliah diberikan setelah mahasiswa menyerahkan laporan penyelesaian dan mengikuti Ujian Capaian Pembelajaran.`;
      doc.font(fonts.regular).fontSize(9.4);
      const closingH = doc.heightOfString(closingText, { width: bodyWidth, align: "justify", lineGap: 1.6 });

      if (ty + 12 + closingH + 112 > 812) {
        doc.addPage({ size: "A4", margin: 42 });
        const nextKop = drawKopKonversiGunadarma(doc, fonts, data.nomor_surat);
        doc.y = nextKop + 18;
      } else {
        doc.y = ty + 12;
      }

      doc
        .font(fonts.regular)
        .fontSize(9.4)
        .fillColor("#111827")
        .text(closingText, leftX, doc.y, { width: bodyWidth, align: "justify", lineGap: 1.6 });

      const sign2Y = doc.y + 14;
      const sign2X = 310;
      doc.font(fonts.regular).fontSize(9.4).fillColor("#111827");
      doc.text(`Depok, ${tglStr}`, sign2X, sign2Y, { width: 226 });
      doc.text(cleanText(data.kaprodi_jabatan), sign2X, sign2Y + 13, { width: 226 });
      if (ttdBuf) {
        try {
          doc.image(ttdBuf, sign2X + 8, sign2Y + 29, {
            fit: [112, 42],
            valign: "center",
          });
        } catch {
          // ignore invalid signature
        }
      }
      doc.font(fonts.bold).fontSize(9.3).text(`(${cleanText(data.kaprodi_nama)})`, sign2X, sign2Y + 74, {
        width: 226,
      });
    },
    { margin: 42 }
  );

  return saveBufferToStorage(
    buffer,
    "konversi",
    `surat-konversi-${String(data.id_konversi).padStart(4, "0")}.pdf`
  );
}

export async function generateFormulirKonversiPdf(data: {
  id_konversi: number;
  nama_lengkap: string;
  npm: string;
  kelas?: string | null;
  nama_mitra: string;
  website_mitra?: string | null;
  kategori_sektor_bisnis: string;
  ukuran_organisasi?: string | null;
  lokasi_kantor_pusat?: string | null;
  lokasi_pelaksanaan_magang: string;
  nama_pic: string;
  email_pic: string;
  telepon_pic: string;
  jumlah_mahasiswa_diterima: number;
  nama_mentor: string;
  jabatan_mentor: string;
  bidang_keahlian_mentor: string;
  pengalaman_mentor?: string | null;
  durasi_program: string;
  kewajiban_peserta: string;
  fasilitas?: string | null;
  mitra_menggunakan_lms?: boolean | null;
  gambaran_umum_program: string;
  posisi_magang: string;
  aktivitas: Array<{
    urutan: number;
    nama_aktivitas: string;
    deskripsi_aktivitas: string;
    capaian_pembelajaran: string;
    hard_skills: string;
    soft_skills: string;
    durasi_aktivitas?: string | null;
    metode_bimbingan?: string | null;
    metode_penilaian?: string | null;
  }>;
  lampiran?: Array<{ nama_file: string; tipe_file: string; ukuran_kb: number }>;
}): Promise<Buffer> {
  return renderPdfBuffer(
    (doc, fonts) => {
      const marginX = 46;
      const contentW = doc.page.width - marginX * 2;
      const bottomLimit = 780;

      const startFirstKop = drawKopInstitusi(doc, fonts, marginX);
      doc.y = startFirstKop;

      doc
        .font(fonts.bold)
        .fontSize(12)
        .fillColor("#1E2F4F")
        .text("FORMULIR PENGAJUAN KONVERSI MAGANG", marginX, doc.y, {
          width: contentW,
          align: "center",
        });
      doc
        .font(fonts.regular)
        .fontSize(8.5)
        .fillColor("#64748B")
        .text(
          `Nomor Formulir: #${String(data.id_konversi).padStart(4, "0")}  •  Dicetak: ${fmtTanggalLongID(new Date())}`,
          marginX,
          doc.y + 3,
          { width: contentW, align: "center" }
        );
      doc.y += 14;

      const ensureSpace = (neededH: number) => {
        if (doc.y + neededH > bottomLimit) {
          doc.addPage({ size: "A4", margin: marginX });
          doc.y = 44;
        }
      };

      const drawSectionHeader = (title: string, minFollowingH = 42) => {
        ensureSpace(28 + minFollowingH);
        const y = doc.y;
        const barH = 22;
        drawRect(doc, marginX, y, contentW, barH, { fill: "#EEF2F7" });
        drawRect(doc, marginX, y, 3.5, barH, { fill: "#532B67" });
        doc
          .font(fonts.bold)
          .fontSize(9.8)
          .fillColor("#1E2F4F")
          .text(title, marginX + 10, y + 6, { width: contentW - 14 });
        doc.y = y + barH + 6;
      };

      const drawInfoTable = (rows: [string, string][]) => {
        const labelW = 160;
        const valW = contentW - labelW;
        const padX = 8;
        const padY = 5.5;
        const fontSize = 8.8;
        const lineGap = 1.6;

        for (const [label, rawVal] of rows) {
          const val = cleanText(rawVal) || "-";
          doc.font(fonts.bold).fontSize(fontSize);
          const lh = doc.heightOfString(label, { width: labelW - padX * 2, lineGap });
          doc.font(fonts.regular).fontSize(fontSize);
          const vh = doc.heightOfString(val, { width: valW - padX * 2, lineGap });
          const rowH = Math.max(lh, vh, 12) + padY * 2;

          ensureSpace(rowH);
          const y = doc.y;

          drawRect(doc, marginX, y, labelW, rowH, { fill: "#F8FAFC", stroke: "#CBD5E1", lineWidth: 0.5 });
          drawRect(doc, marginX + labelW, y, valW, rowH, { fill: "#FFFFFF", stroke: "#CBD5E1", lineWidth: 0.5 });

          doc.font(fonts.bold).fontSize(fontSize).fillColor("#334155");
          doc.text(label, marginX + padX, y + padY, { width: labelW - padX * 2, lineGap });

          doc.font(fonts.regular).fontSize(fontSize).fillColor("#111827");
          doc.text(val, marginX + labelW + padX, y + padY, { width: valW - padX * 2, lineGap });

          doc.y = y + rowH;
        }
        doc.y += 12;
      };

      drawSectionHeader("1. Data Mahasiswa & Mitra Magang");
      drawInfoTable([
        ["Nama Lengkap / NPM", `${cleanText(data.nama_lengkap)} / ${cleanText(data.npm)}`],
        ["Kelas", data.kelas || "-"],
        ["Nama Mitra", data.nama_mitra],
        ["Website Mitra", data.website_mitra || "-"],
        ["Kategori / Sektor Bisnis", data.kategori_sektor_bisnis],
        ["Ukuran Organisasi", data.ukuran_organisasi || "-"],
        ["Lokasi Kantor Pusat", data.lokasi_kantor_pusat || "-"],
        ["Lokasi Pelaksanaan", data.lokasi_pelaksanaan_magang],
        ["PIC Mitra", `${cleanText(data.nama_pic)} (${cleanText(data.email_pic)} · ${cleanText(data.telepon_pic)})`],
        ["Jumlah Mahasiswa Diterima", String(data.jumlah_mahasiswa_diterima)],
      ]);

      drawSectionHeader("2. Informasi Program & Mentor");
      drawInfoTable([
        ["Posisi Magang", data.posisi_magang],
        ["Durasi Program", data.durasi_program],
        [
          "Mentor Lapangan",
          `${cleanText(data.nama_mentor)} — ${cleanText(data.jabatan_mentor)} (${cleanText(data.bidang_keahlian_mentor)})`,
        ],
        ["Pengalaman Mentor", data.pengalaman_mentor || "-"],
        ["Mitra Menggunakan LMS", data.mitra_menggunakan_lms ? "Ya" : "Tidak"],
        ["Fasilitas", data.fasilitas || "-"],
        ["Kewajiban Peserta", data.kewajiban_peserta],
        ["Gambaran Umum Program", data.gambaran_umum_program],
      ]);

      drawSectionHeader("3. Rincian Aktivitas Magang", 150);
      if (data.aktivitas.length === 0) {
        drawInfoTable([["Status Aktivitas", "Belum ada rincian aktivitas yang dicatat."]]);
      } else {
        for (const a of data.aktivitas) {
          const cardRows: [string, string][] = [
            ["Deskripsi Aktivitas", a.deskripsi_aktivitas],
            ["Capaian Pembelajaran", a.capaian_pembelajaran],
            ["Hard Skills", a.hard_skills],
            ["Soft Skills", a.soft_skills],
            ["Durasi Aktivitas", a.durasi_aktivitas || "-"],
            ["Metode Bimbingan", a.metode_bimbingan || "-"],
            ["Metode Penilaian", a.metode_penilaian || "-"],
          ];

          const labelW = 138;
          const valW = contentW - labelW;
          const padX = 8;
          const padY = 4.5;
          const fontSize = 8.6;
          const lineGap = 1.5;

          const rowHeights = cardRows.map(([k, v]) => {
            doc.font(fonts.bold).fontSize(fontSize);
            const lh = doc.heightOfString(k, { width: labelW - padX * 2, lineGap });
            doc.font(fonts.regular).fontSize(fontSize);
            const vh = doc.heightOfString(cleanText(v) || "-", { width: valW - padX * 2, lineGap });
            return Math.max(lh, vh, 12) + padY * 2;
          });

          const headerTitle = `Aktivitas ${a.urutan} — ${cleanText(a.nama_aktivitas)}`;
          doc.font(fonts.bold).fontSize(9.2);
          const hdrTextH = doc.heightOfString(headerTitle, { width: contentW - 16, lineGap: 1.4 });
          const hdrH = Math.max(hdrTextH + 10, 22);
          const totalCardH = hdrH + rowHeights.reduce((sum, h) => sum + h, 0);

          if (totalCardH <= bottomLimit - 60) {
            ensureSpace(totalCardH + 8);
          } else {
            ensureSpace(hdrH + rowHeights[0] + 10);
          }

          const drawCardHeader = () => {
            const hy = doc.y;
            drawRect(doc, marginX, hy, contentW, hdrH, {
              fill: "#EEF2F7",
              stroke: "#CBD5E1",
              lineWidth: 0.6,
            });
            doc
              .font(fonts.bold)
              .fontSize(9.2)
              .fillColor("#1E2F4F")
              .text(headerTitle, marginX + 8, hy + 5, { width: contentW - 16, lineGap: 1.4 });
            doc.y = hy + hdrH;
          };

          drawCardHeader();
          cardRows.forEach(([k, v], idx) => {
            const rH = rowHeights[idx];
            if (doc.y + rH > bottomLimit) {
              doc.addPage({ size: "A4", margin: marginX });
              doc.y = 44;
              drawCardHeader();
            }
            const ry = doc.y;
            drawRect(doc, marginX, ry, labelW, rH, { fill: "#FAFAFC", stroke: "#CBD5E1", lineWidth: 0.5 });
            drawRect(doc, marginX + labelW, ry, valW, rH, { fill: "#FFFFFF", stroke: "#CBD5E1", lineWidth: 0.5 });

            doc.font(fonts.bold).fontSize(fontSize).fillColor("#475569");
            doc.text(k, marginX + padX, ry + padY, { width: labelW - padX * 2, lineGap });

            doc.font(fonts.regular).fontSize(fontSize).fillColor("#111827");
            doc.text(cleanText(v) || "-", marginX + labelW + padX, ry + padY, {
              width: valW - padX * 2,
              lineGap,
            });
            doc.y = ry + rH;
          });
          doc.y += 10;
        }
      }

      stampPageFooters(doc, fonts, marginX);
    },
    { margin: 46, bufferPages: true }
  );
}

export async function generateTemplateLogbookPdfBuffer(): Promise<Buffer> {
  return renderPdfBuffer(
    (doc, fonts) => {
      const marginX = 46;
      const contentW = doc.page.width - marginX * 2;
      doc.y = drawKopInstitusi(doc, fonts, marginX);

      doc
        .font(fonts.bold)
        .fontSize(12.5)
        .fillColor("#1E2F4F")
        .text("LOGBOOK KEGIATAN MAGANG MANDIRI", marginX, doc.y, {
          width: contentW,
          align: "center",
        });
      const titleLineY = doc.y + 1.5;
      const midX = doc.page.width / 2;
      drawLine(doc, midX - 135, titleLineY, midX + 135, titleLineY, 1.0, "#1E2F4F");
      doc
        .font(fonts.regular)
        .fontSize(8.5)
        .fillColor("#475569")
        .text("Program Studi Sistem Informasi · Fakultas Ilmu Komputer dan Teknologi Informasi", marginX, titleLineY + 5, {
          width: contentW,
          align: "center",
        });

      doc.y += 10;

      // Grid Identitas Mahasiswa & Mitra (4 kolom x 4 baris, sel isian bersih tanpa titik-titik)
      const colPairs: [[string, string], [string, string]][] = [
        [["Nama Mahasiswa", ""], ["NPM / Kelas", ""]],
        [["Program Studi", "Sistem Informasi"], ["Periode Magang", ""]],
        [["Mitra / Perusahaan", ""], ["Posisi Magang", ""]],
        [["Pembimbing Lapangan", ""], ["Dosen Pendamping", ""]],
      ];
      const lblW = 104;
      const valW = (contentW - lblW * 2) / 2;
      const rH = 22;

      for (const [[k1, v1], [k2, v2]] of colPairs) {
        const y = doc.y;
        const x0 = marginX;
        const x1 = x0 + lblW;
        const x2 = x1 + valW;
        const x3 = x2 + lblW;

        drawRect(doc, x0, y, lblW, rH, { fill: "#F8FAFC", stroke: "#CBD5E1", lineWidth: 0.5 });
        drawRect(doc, x1, y, valW, rH, { fill: "#FFFFFF", stroke: "#CBD5E1", lineWidth: 0.5 });
        drawRect(doc, x2, y, lblW, rH, { fill: "#F8FAFC", stroke: "#CBD5E1", lineWidth: 0.5 });
        drawRect(doc, x3, y, valW, rH, { fill: "#FFFFFF", stroke: "#CBD5E1", lineWidth: 0.5 });

        doc.font(fonts.bold).fontSize(8.2).fillColor("#334155");
        doc.text(k1, x0 + 6, y + 6.5, { width: lblW - 10, lineBreak: false });
        doc.text(k2, x2 + 6, y + 6.5, { width: lblW - 10, lineBreak: false });

        doc.font(fonts.regular).fontSize(8.2).fillColor("#111827");
        if (v1) doc.text(v1, x1 + 6, y + 6.5, { width: valW - 10, lineBreak: false });
        if (v2) doc.text(v2, x3 + 6, y + 6.5, { width: valW - 10, lineBreak: false });
        doc.y = y + rH;
      }

      doc.y += 9;

      // Callout Petunjuk Singkat
      const boxY = doc.y;
      const boxH = 42;
      drawRect(doc, marginX, boxY, contentW, boxH, { fill: "#F8FAFC", stroke: "#CBD5E1", lineWidth: 0.5 });
      drawRect(doc, marginX, boxY, 3, boxH, { fill: "#532B67" });
      doc.font(fonts.bold).fontSize(8.4).fillColor("#1E2F4F").text("Petunjuk Pengisian:", marginX + 10, boxY + 6);
      doc.font(fonts.regular).fontSize(8.0).fillColor("#334155").text(
        "Catat seluruh aktivitas harian/mingguan beserta output dan capaian pembelajaran secara kronologis. Mintakan paraf pembimbing lapangan dari mitra, lalu unggah dalam format PDF (maksimal 5 MB) melalui menu Logbook SiMagang.",
        marginX + 10,
        boxY + 18,
        { width: contentW - 18, lineGap: 1.5 }
      );

      doc.y = boxY + boxH + 10;

      // Tabel Aktivitas Logbook (total = 503pt)
      const cNo = 26;
      const cTgl = 78;
      const cUraian = 196;
      const cCapaian = 145;
      const cParaf = contentW - cNo - cTgl - cUraian - cCapaian;
      const xNo = marginX;
      const xTgl = xNo + cNo;
      const xUraian = xTgl + cTgl;
      const xCapaian = xUraian + cUraian;
      const xParaf = xCapaian + cCapaian;

      const hy = Math.round(doc.y);
      const hdrH = 24;
      drawRect(doc, marginX, hy, contentW, hdrH, { fill: "#E8EEF6", stroke: "#94A3B8", lineWidth: 0.6 });
      for (const vx of [xTgl, xUraian, xCapaian, xParaf]) {
        drawLine(doc, vx, hy, vx, hy + hdrH, 0.6, "#94A3B8");
      }
      drawLine(doc, marginX, hy + hdrH, marginX + contentW, hy + hdrH, 1.1, "#1E2F4F");
      doc.font(fonts.bold).fontSize(8.2).fillColor("#1E2F4F");
      doc.text("No", xNo, hy + 7.5, { width: cNo, align: "center" });
      doc.text("Hari / Tanggal", xTgl, hy + 7.5, { width: cTgl, align: "center" });
      doc.text("Uraian Aktivitas & Output Kerja", xUraian, hy + 7.5, { width: cUraian, align: "center" });
      doc.text("Capaian / Keterampilan", xCapaian, hy + 7.5, { width: cCapaian, align: "center" });
      doc.text("Paraf", xParaf, hy + 7.5, { width: cParaf, align: "center" });

      let ry = hy + hdrH;
      const rowCount = 8;
      const rowH = 38;
      for (let i = 1; i <= rowCount; i++) {
        const bg = i % 2 === 0 ? "#FAFBFD" : "#FFFFFF";
        drawRect(doc, marginX, ry, contentW, rowH, { fill: bg, stroke: "#CBD5E1", lineWidth: 0.6 });
        for (const vx of [xTgl, xUraian, xCapaian, xParaf]) {
          drawLine(doc, vx, ry, vx, ry + rowH, 0.6, "#CBD5E1");
        }
        doc.font(fonts.regular).fontSize(8.3).fillColor("#64748B").text(String(i), xNo, ry + 14, {
          width: cNo,
          align: "center",
        });
        ry += rowH;
      }

      // Blok Pengesahan (aman di atas margin bawah & footer)
      const signY = ry + 16;
      doc.font(fonts.regular).fontSize(8.8).fillColor("#111827");
      doc.text("Mengetahui,", marginX, signY, { width: 200, lineBreak: false });
      doc.text("Pembimbing Lapangan Mitra,", marginX, signY + 12, { width: 200, lineBreak: false });
      drawLine(doc, marginX, signY + 54, marginX + 185, signY + 54, 0.8, "#334155");
      doc.fontSize(8.2).fillColor("#475569").text("(Nama Lengkap & Stempel Mitra)", marginX, signY + 58, {
        width: 185,
        lineBreak: false,
      });

      const rightSignX = marginX + contentW - 190;
      doc.fontSize(8.8).fillColor("#111827");
      doc.text("Depok, _________________________", rightSignX, signY, { width: 190, lineBreak: false });
      doc.text("Mahasiswa Peserta Magang,", rightSignX, signY + 12, { width: 190, lineBreak: false });
      drawLine(doc, rightSignX, signY + 54, rightSignX + 185, signY + 54, 0.8, "#334155");
      doc.fontSize(8.2).fillColor("#475569").text("(Nama Lengkap & NPM)", rightSignX, signY + 58, {
        width: 185,
        lineBreak: false,
      });

      stampPageFooters(doc, fonts, marginX);
    },
    { margin: 46, bufferPages: true }
  );
}

export async function generateTemplateLaporanPdfBuffer(): Promise<Buffer> {
  return renderPdfBuffer(
    (doc, fonts) => {
      const marginX = 46;
      const contentW = doc.page.width - marginX * 2;

      // ==================== HALAMAN 1: PANDUAN & SISTEMATIKA ====================
      doc.y = drawKopInstitusi(doc, fonts, marginX);

      doc
        .font(fonts.bold)
        .fontSize(12)
        .fillColor("#1E2F4F")
        .text("PANDUAN & TEMPLATE LAPORAN AKHIR MAGANG MANDIRI", marginX, doc.y, {
          width: contentW,
          align: "center",
        });
      doc
        .font(fonts.regular)
        .fontSize(8.8)
        .fillColor("#475569")
        .text("Program Studi Sistem Informasi · Fakultas Ilmu Komputer dan Teknologi Informasi", marginX, doc.y + 3, {
          width: contentW,
          align: "center",
        });
      doc.y += 14;

      const drawSectionBanner = (title: string) => {
        const y = doc.y;
        drawRect(doc, marginX, y, contentW, 22, { fill: "#EEF2F7" });
        drawRect(doc, marginX, y, 3.5, 22, { fill: "#532B67" });
        doc.font(fonts.bold).fontSize(9.6).fillColor("#1E2F4F").text(title, marginX + 10, y + 6, {
          width: contentW - 14,
        });
        doc.y = y + 28;
      };

      drawSectionBanner("A. Ketentuan Format Penulisan");
      const formatRows: [string, string][] = [
        ["Ukuran Kertas", "A4 (210 × 297 mm)"],
        ["Jenis & Ukuran Huruf", "Arial 11 pt atau Times New Roman 12 pt (konsisten di seluruh dokumen)"],
        ["Margin Halaman", "Atas 3 cm, Bawah 3 cm, Kiri 4 cm, Kanan 3 cm"],
        ["Spasi Baris", "1,5 spasi (paragraf rata kanan-kiri / justify)"],
        ["Format & Batas Berkas", "PDF, ukuran maksimal 5 MB"],
      ];
      const fLabelW = 160;
      const fValW = contentW - fLabelW;
      for (const [k, v] of formatRows) {
        const y = doc.y;
        const rH = 22;
        drawRect(doc, marginX, y, fLabelW, rH, { fill: "#F8FAFC", stroke: "#CBD5E1", lineWidth: 0.5 });
        drawRect(doc, marginX + fLabelW, y, fValW, rH, { fill: "#FFFFFF", stroke: "#CBD5E1", lineWidth: 0.5 });
        doc.font(fonts.bold).fontSize(8.7).fillColor("#334155").text(k, marginX + 8, y + 6.5, { width: fLabelW - 14 });
        doc.font(fonts.regular).fontSize(8.7).fillColor("#111827").text(v, marginX + fLabelW + 8, y + 6.5, {
          width: fValW - 16,
        });
        doc.y = y + rH;
      }

      doc.y += 14;
      drawSectionBanner("B. Sistematika Laporan Akhir Magang");

      const cBab = 148;
      const cUraian = contentW - cBab;
      const hy = Math.round(doc.y);
      drawRect(doc, marginX, hy, contentW, 24, { fill: "#E8EEF6", stroke: "#94A3B8", lineWidth: 0.6 });
      drawLine(doc, marginX + cBab, hy, marginX + cBab, hy + 24, 0.6, "#94A3B8");
      drawLine(doc, marginX, hy + 24, marginX + contentW, hy + 24, 1.1, "#1E2F4F");
      doc.font(fonts.bold).fontSize(8.6).fillColor("#1E2F4F");
      doc.text("Bagian / Bab", marginX + 8, hy + 7.5, { width: cBab - 14 });
      doc.text("Uraian Isi & Ketentuan Minimal", marginX + cBab + 8, hy + 7.5, { width: cUraian - 14 });
      doc.y = hy + 24;

      const sistematika: [string, string][] = [
        ["Halaman Sampul", "Judul laporan, logo Universitas Gunadarma, nama mahasiswa, NPM, program studi, dan tahun akademik."],
        ["Lembar Pengesahan", "Ditandatangani oleh Pembimbing Lapangan Mitra, Dosen Pendamping, dan Ketua Program Studi (lihat Halaman 2)."],
        ["Kata Pengantar & Daftar Isi", "Ucapan terima kasih, daftar isi, daftar tabel, dan daftar gambar/lampiran."],
        ["BAB I. Pendahuluan", "Latar belakang magang, rumusan tugas/peran, tujuan pelaksanaan magang, manfaat, dan sistematika penulisan."],
        ["BAB II. Profil Mitra Magang", "Sejarah singkat, visi misi, struktur organisasi, bidang usaha/layanan, dan divisi tempat penempatan."],
        ["BAB III. Pelaksanaan Kegiatan", "Jadwal/linimasa kegiatan, deskripsi pekerjaan teknis & non-teknis, metodologi/tools, dan kendala serta solusi."],
        ["BAB IV. Hasil & Kesimpulan", "Output/artefak yang dihasilkan, keterkaitan dengan capaian mata kuliah konversi, kesimpulan, dan saran."],
        ["Daftar Pustaka & Lampiran", "Referensi ilmiah/teknis, logbook kegiatan bertanda tangan, sertifikat/nilai dari mitra, dan dokumentasi kegiatan."],
      ];

      sistematika.forEach(([bab, uraian], idx) => {
        doc.font(fonts.bold).fontSize(8.5);
        const h1 = doc.heightOfString(bab, { width: cBab - 16, lineGap: 1.5 });
        doc.font(fonts.regular).fontSize(8.5);
        const h2 = doc.heightOfString(uraian, { width: cUraian - 16, lineGap: 1.5 });
        const rH = Math.max(h1, h2, 14) + 12;

        const y = doc.y;
        const fill = idx % 2 === 0 ? "#FFFFFF" : "#FAFAFC";
        drawRect(doc, marginX, y, cBab, rH, { fill, stroke: "#CBD5E1", lineWidth: 0.5 });
        drawRect(doc, marginX + cBab, y, cUraian, rH, { fill, stroke: "#CBD5E1", lineWidth: 0.5 });

        doc.font(fonts.bold).fontSize(8.5).fillColor("#1E2F4F").text(bab, marginX + 8, y + 6, {
          width: cBab - 16,
          lineGap: 1.5,
        });
        doc.font(fonts.regular).fontSize(8.5).fillColor("#111827").text(uraian, marginX + cBab + 8, y + 6, {
          width: cUraian - 16,
          lineGap: 1.5,
        });
        doc.y = y + rH;
      });

      // ==================== HALAMAN 2: LEMBAR PENGESAHAN ====================
      doc.addPage({ size: "A4", margin: marginX });
      doc.y = drawKopInstitusi(doc, fonts, marginX);

      doc
        .font(fonts.bold)
        .fontSize(12)
        .fillColor("#1E2F4F")
        .text("LEMBAR PENGESAHAN LAPORAN AKHIR MAGANG MANDIRI", marginX, doc.y + 4, {
          width: contentW,
          align: "center",
        });
      const uY = doc.y + 2;
      const midX = doc.page.width / 2;
      drawLine(doc, midX - 170, uY, midX + 170, uY, 1.0, "#1E2F4F");
      doc.y = uY + 20;

      doc
        .font(fonts.regular)
        .fontSize(9.5)
        .fillColor("#111827")
        .text("Yang bertanda tangan di bawah ini menyatakan bahwa laporan akhir magang berikut telah diperiksa dan disetujui:", marginX, doc.y, {
          width: contentW,
          lineGap: 1.8,
        });
      doc.y += 12;

      const pengesahanRows: [string, string][] = [
        ["Judul Laporan Akhir", ""],
        ["Nama Mahasiswa", ""],
        ["NPM", ""],
        ["Program Studi", "Sistem Informasi (S1)"],
        ["Nama Mitra Magang", ""],
        ["Periode Magang", ""],
      ];
      for (const [k, v] of pengesahanRows) {
        const y = doc.y;
        const rH = 24;
        drawRect(doc, marginX, y, fLabelW, rH, { fill: "#F8FAFC", stroke: "#CBD5E1", lineWidth: 0.5 });
        drawRect(doc, marginX + fLabelW, y, fValW, rH, { fill: "#FFFFFF", stroke: "#CBD5E1", lineWidth: 0.5 });
        doc.font(fonts.bold).fontSize(9).fillColor("#334155").text(k, marginX + 8, y + 7, { width: fLabelW - 14 });
        if (v) {
          doc.font(fonts.regular).fontSize(9).fillColor("#111827").text(v, marginX + fLabelW + 8, y + 7, {
            width: fValW - 16,
          });
        }
        doc.y = y + rH;
      }

      doc.y += 16;
      doc
        .font(fonts.regular)
        .fontSize(9.5)
        .fillColor("#111827")
        .text(
          "Laporan akhir ini disusun sebagai salah satu syarat penyelesaian Program Magang Mandiri dan pengakuan satuan kredit semester pada Program Studi Sistem Informasi, Universitas Gunadarma.",
          marginX,
          doc.y,
          { width: contentW, align: "justify", lineGap: 2.0 }
        );

      const rowSignY = doc.y + 34;
      const boxW = 205;
      const rightColX = doc.page.width - marginX - boxW;

      doc.font(fonts.regular).fontSize(9.2).fillColor("#111827");
      doc.text("Pembimbing Lapangan Mitra,", marginX, rowSignY, { width: boxW, align: "center" });
      drawLine(doc, marginX + 12, rowSignY + 72, marginX + boxW - 12, rowSignY + 72, 0.8, "#334155");
      doc.fontSize(8.4).fillColor("#475569").text("(Nama Terang & Stempel Mitra)", marginX, rowSignY + 76, {
        width: boxW,
        align: "center",
      });

      doc.font(fonts.regular).fontSize(9.2).fillColor("#111827");
      doc.text("Dosen Pendamping Magang,", rightColX, rowSignY, { width: boxW, align: "center" });
      drawLine(doc, rightColX + 12, rowSignY + 72, rightColX + boxW - 12, rowSignY + 72, 0.8, "#334155");
      doc.fontSize(8.4).fillColor("#475569").text("(Nama Terang & NIP/NIDN)", rightColX, rowSignY + 76, {
        width: boxW,
        align: "center",
      });

      const kaprodiY = rowSignY + 125;
      const centerColW = 240;
      const centerColX = (doc.page.width - centerColW) / 2;
      doc.font(fonts.regular).fontSize(9.2).fillColor("#111827");
      doc.text("Mengetahui,", centerColX, kaprodiY, { width: centerColW, align: "center" });
      doc.text("Ketua Program Studi Sistem Informasi", centerColX, kaprodiY + 14, {
        width: centerColW,
        align: "center",
      });
      drawLine(doc, centerColX + 20, kaprodiY + 86, centerColX + centerColW - 20, kaprodiY + 86, 0.8, "#334155");
      doc.fontSize(8.4).fillColor("#475569").text("(Nama Terang & NIP/NIDN)", centerColX, kaprodiY + 90, {
        width: centerColW,
        align: "center",
      });

      stampPageFooters(doc, fonts, marginX);
    },
    { margin: 46, bufferPages: true }
  );
}

export async function generateSamplePdfBuffer(title: string, lines: string[]): Promise<Buffer> {
  return renderPdfBuffer(
    (doc, fonts) => {
      const marginX = 46;
      const contentW = doc.page.width - marginX * 2;
      doc.y = drawKopInstitusi(doc, fonts, marginX);
      doc
        .font(fonts.bold)
        .fontSize(12)
        .fillColor("#1E2F4F")
        .text(cleanText(title), marginX, doc.y, { width: contentW, align: "center" });
      doc.moveDown(1);
      doc.font(fonts.regular).fontSize(10).fillColor("#111827");
      for (const line of lines) {
        if (/^-{3,}$/.test(line.trim())) {
          const ly = doc.y + 3;
          drawLine(doc, marginX, ly, doc.page.width - marginX, ly, 0.7, "#CBD5E1");
          doc.y = ly + 10;
          continue;
        }
        doc.text(cleanText(line), marginX, doc.y, { width: contentW, lineGap: 2 });
        doc.moveDown(0.35);
      }
      stampPageFooters(doc, fonts, marginX);
    },
    { margin: 46, bufferPages: true }
  );
}
