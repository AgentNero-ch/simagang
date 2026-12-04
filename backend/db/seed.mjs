import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import bcrypt from "bcryptjs";
import PDFDocument from "pdfkit";
import pg from "pg";

const { Pool } = pg;

const STORAGE_ROOT = path.resolve(
  process.cwd(),
  process.env.STORAGE_DIR ?? "backend/storage"
);

function ensureDir(relDir) {
  const dir = path.resolve(STORAGE_ROOT, relDir);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function writeSamplePdf(relPath, title, lines) {
  return new Promise((resolve, reject) => {
    const full = path.resolve(STORAGE_ROOT, relPath);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    const doc = new PDFDocument({ size: "A4", margin: 50 });
    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => {
      const buf = Buffer.concat(chunks);
      fs.writeFileSync(full, buf);
      resolve({ pathFile: relPath, ukuranKb: Number((buf.length / 1024).toFixed(1)) });
    });
    doc.on("error", reject);

    const regFontPath = path.resolve(process.cwd(), "backend/assets/fonts/arial.ttf");
    const boldFontPath = path.resolve(process.cwd(), "backend/assets/fonts/arialbd.ttf");
    let regularFont = "Helvetica";
    let boldFont = "Helvetica-Bold";
    if (fs.existsSync(regFontPath) && fs.existsSync(boldFontPath)) {
      doc.registerFont("UG-Regular", regFontPath);
      doc.registerFont("UG-Bold", boldFontPath);
      regularFont = "UG-Regular";
      boldFont = "UG-Bold";
    }

    const logoPath = path.resolve(process.cwd(), "backend/assets/logo-ug.jpg");
    if (fs.existsSync(logoPath)) {
      try {
        doc.image(logoPath, 50, 38, { fit: [48, 50] });
      } catch {
        // ignore logo decode issue
      }
    }

    doc.font(boldFont).fontSize(14).fillColor("#532B67").text("UNIVERSITAS GUNADARMA", 108, 40, { width: 437 });
    doc.font(boldFont).fontSize(9.5).fillColor("#1E2F4F").text("FAKULTAS ILMU KOMPUTER DAN TEKNOLOGI INFORMASI", 108, 58, { width: 437 });
    doc.font(regularFont).fontSize(8.8).fillColor("#334155").text("Program Studi Sistem Informasi · SiMagang", 108, 72, { width: 437 });
    doc.save();
    doc.moveTo(50, 96).lineTo(545, 96).lineWidth(1.5).stroke("#532B67");
    doc.moveTo(50, 99).lineTo(545, 99).lineWidth(0.5).stroke("#CBD5E1");
    doc.restore();

    doc.y = 116;
    doc.fillColor("#1E2F4F").font(boldFont).fontSize(12).text(title, 50, doc.y, { width: 495, align: "center" });
    doc.moveDown(1);
    doc.fillColor("#111827").font(regularFont).fontSize(10);
    for (const line of lines) {
      if (/^-{3,}$/.test(line.trim())) {
        const ly = doc.y + 3;
        doc.save();
        doc.moveTo(50, ly).lineTo(545, ly).lineWidth(0.7).stroke("#CBD5E1");
        doc.restore();
        doc.y = ly + 10;
        continue;
      }
      doc.text(line, 50, doc.y, { width: 495, lineGap: 2 });
      doc.moveDown(0.35);
    }
    doc.end();
  });
}

function createSignaturePng(relPath) {
  const full = path.resolve(STORAGE_ROOT, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });

  const width = 880;
  const height = 320;
  const raw = Buffer.alloc((width * 4 + 1) * height, 0);

  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
  }

  const inkR = 18;
  const inkG = 38;
  const inkB = 78;

  const smoothstep = (edge0, edge1, x) => {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  };

  // Anti-aliased circular brush with soft radial edge and alpha blending
  const stamp = (cx, cy, radius, opacity = 1) => {
    const minX = Math.max(0, Math.floor(cx - radius - 1.5));
    const maxX = Math.min(width - 1, Math.ceil(cx + radius + 1.5));
    const minY = Math.max(0, Math.floor(cy - radius - 1.5));
    const maxY = Math.min(height - 1, Math.ceil(cy + radius + 1.5));

    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const dx = px - cx;
        const dy = py - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > radius + 1.1) continue;
        const cov = (1 - smoothstep(Math.max(0, radius - 1.2), radius + 1.0, dist)) * opacity;
        if (cov <= 0.002) continue;

        const idx = py * (width * 4 + 1) + 1 + px * 4;
        const dstA = raw[idx + 3] / 255;
        const outA = cov + dstA * (1 - cov);
        if (outA > 0) {
          raw[idx] = Math.round((inkR * cov + raw[idx] * dstA * (1 - cov)) / outA);
          raw[idx + 1] = Math.round((inkG * cov + raw[idx + 1] * dstA * (1 - cov)) / outA);
          raw[idx + 2] = Math.round((inkB * cov + raw[idx + 2] * dstA * (1 - cov)) / outA);
          raw[idx + 3] = Math.min(255, Math.round(outA * 255));
        }
      }
    }
  };

  const cubicBezier = (p0, p1, p2, p3, t) => {
    const u = 1 - t;
    const tt = t * t;
    const uu = u * u;
    const uuu = uu * u;
    const ttt = tt * t;
    const x = uuu * p0[0] + 3 * uu * t * p1[0] + 3 * u * tt * p2[0] + ttt * p3[0];
    const y = uuu * p0[1] + 3 * uu * t * p1[1] + 3 * u * tt * p2[1] + ttt * p3[1];
    const dx =
      3 * uu * (p1[0] - p0[0]) +
      6 * u * t * (p2[0] - p1[0]) +
      3 * tt * (p3[0] - p2[0]);
    const dy =
      3 * uu * (p1[1] - p0[1]) +
      6 * u * t * (p2[1] - p1[1]) +
      3 * tt * (p3[1] - p2[1]);
    return { x, y, dx, dy };
  };

  const drawSpline = (segments, baseWidth, opts = {}) => {
    const stepsPerSeg = opts.steps ?? 360;
    const startTaper = opts.startTaper ?? 0.08;
    const endTaper = opts.endTaper ?? 0.14;
    const minScale = opts.minScale ?? 0.45;
    const maxOpacity = opts.opacity ?? 0.96;
    const totalSegs = segments.length;

    for (let s = 0; s < totalSegs; s++) {
      const [p0, p1, p2, p3] = segments[s];
      for (let i = 0; i <= stepsPerSeg; i++) {
        const localT = i / stepsPerSeg;
        const globalT = (s + localT) / totalSegs;
        const { x, y, dx, dy } = cubicBezier(p0, p1, p2, p3, localT);

        // Calligraphic nib modulation: thicker on downstrokes (dy > 0), finer on upstrokes
        const norm = Math.hypot(dx, dy) || 1;
        const downRatio = Math.max(-1, Math.min(1, dy / norm));
        const nibMod = 0.85 + 0.38 * downRatio;

        let taper = 1;
        if (globalT < startTaper) {
          taper = minScale + (1 - minScale) * smoothstep(0, startTaper, globalT);
        } else if (globalT > 1 - endTaper) {
          taper = minScale + (1 - minScale) * smoothstep(1, 1 - endTaper, globalT);
        }

        const radius = Math.max(1.2, baseWidth * nibMod * taper);
        const op = maxOpacity * (0.7 + 0.3 * taper);
        stamp(x, y, radius, op);
      }
    }
  };

  // Stroke 1: Graceful calligraphic initial 'L' flowing into connected lowercase cursive loops ("Lilis K.")
  drawSpline(
    [
      // Initial upward-left sweep and tall upper 'L' loop
      [[195, 118], [260, 72], [295, 42], [250, 46]],
      [[250, 46], [202, 52], [176, 116], [150, 178]],
      // Lower loop of 'L' sweeping smoothly into lowercase cursive wave
      [[150, 178], [132, 224], [180, 224], [228, 178]],
      [[228, 178], [258, 148], [282, 116], [294, 154]],
      [[294, 154], [306, 186], [330, 178], [358, 128]],
      // Tall mid ascender loop + trailing rhythmic cursive initials
      [[358, 128], [382, 82], [412, 74], [392, 146]],
      [[392, 146], [380, 190], [416, 190], [454, 142]],
      [[454, 142], [478, 114], [504, 122], [516, 156]],
      [[516, 156], [530, 186], [566, 168], [598, 116]],
      // Expressive ascending 'K' loop and graceful horizontal tail
      [[598, 116], [626, 70], [656, 62], [634, 134]],
      [[634, 134], [614, 190], [662, 174], [748, 144]],
    ],
    4.3,
    { startTaper: 0.06, endTaper: 0.16, minScale: 0.38, opacity: 0.96, steps: 320 }
  );

  // Stroke 2: Delicate cursive cross/dot accents for crisp personal signature feel
  drawSpline(
    [[[338, 102], [344, 96], [350, 94], [356, 98]]],
    3.1,
    { startTaper: 0.2, endTaper: 0.2, minScale: 0.5, opacity: 0.92, steps: 100 }
  );
  drawSpline(
    [[[618, 144], [654, 122], [692, 112], [732, 118]]],
    3.2,
    { startTaper: 0.12, endTaper: 0.25, minScale: 0.35, opacity: 0.9, steps: 180 }
  );

  // Stroke 3: Subtle arched calligraphic underline cleanly separated beneath the signature
  drawSpline(
    [
      [[128, 250], [295, 232], [515, 224], [768, 212]],
    ],
    3.1,
    { startTaper: 0.1, endTaper: 0.22, minScale: 0.32, opacity: 0.9, steps: 420 }
  );

  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (const b of buf) {
      c ^= b;
      for (let i = 0; i < 8; i++) {
        c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
      }
    }
    return (c ^ 0xffffffff) >>> 0;
  };

  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const t = Buffer.from(type, "ascii");
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
    return Buffer.concat([len, t, data, crc]);
  };

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw);
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", compressed),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  fs.writeFileSync(full, png);
  return relPath;
}

async function main() {
  const databaseUrl =
    process.env.DATABASE_URL ??
    "postgresql://postgres:postgres@127.0.0.1:5432/simagang";
  const pool = new Pool({ connectionString: databaseUrl });

  ensureDir("ttd");
  ensureDir("template");
  ensureDir("surat");
  ensureDir("lampiran");
  ensureDir("konversi");
  ensureDir("logbook");
  ensureDir("laporan");
  ensureDir("nilai");

  const ttdRel = createSignaturePng("ttd/kaprodi.png");
  const ensureTemplatePdf = async (relPath, title, lines) => {
    const full = path.resolve(STORAGE_ROOT, relPath);
    if (fs.existsSync(full) && fs.statSync(full).size > 20000) {
      return { pathFile: relPath, ukuranKb: Number((fs.statSync(full).size / 1024).toFixed(1)) };
    }
    return writeSamplePdf(relPath, title, lines);
  };
  const tplLogbook = await ensureTemplatePdf("template/Template_Logbook_Magang.pdf", "TEMPLATE LOGBOOK KEGIATAN MAGANG", [
    "Program Studi Sistem Informasi — Fakultas Ilmu Komputer dan Teknologi Informasi",
    "Universitas Gunadarma",
    "------------------------------------------------------------",
    "Petunjuk Pengisian:",
    "1. Isi identitas mahasiswa (Nama, NPM, Mitra Magang, Periode).",
    "2. Catat aktivitas harian/mingguan beserta capaian pembelajaran.",
    "3. Simpan dan unggah dalam format PDF (maksimal 5 MB).",
  ]);
  const tplLaporan = await ensureTemplatePdf("template/Template_Laporan_Magang.pdf", "TEMPLATE LAPORAN AKHIR MAGANG", [
    "Program Studi Sistem Informasi — Fakultas Ilmu Komputer dan Teknologi Informasi",
    "Universitas Gunadarma",
    "------------------------------------------------------------",
    "Sistematika Laporan Akhir:",
    "BAB I   : Pendahuluan (Latar Belakang, Tujuan, Manfaat)",
    "BAB II  : Profil Perusahaan / Mitra Magang",
    "BAB III : Pelaksanaan & Metodologi Kegiatan Magang",
    "BAB IV  : Hasil, Pembahasan, dan Kesimpulan",
    "Lampiran: Lembar Pengesahan Pembimbing Lapangan",
  ]);

  const surat1File = await writeSamplePdf("surat/rek-0001.pdf", "SURAT REKOMENDASI MAGANG - TRAVELOKA", [
    "Mahasiswa: Firyal Aqila Zahwa (NPM: 10123454)",
    "Perusahaan: Traveloka",
    "Durasi: 4 bulan | Posisi: Product Analyst Intern",
    "Status: Disetujui & Terverifikasi Digital",
  ]);
  const surat2File = await writeSamplePdf("surat/rek-0002.pdf", "SURAT REKOMENDASI MAGANG - BANK MANDIRI", [
    "Mahasiswa: Rahma Daniati (NPM: 11123090)",
    "Perusahaan: Bank Mandiri",
    "Durasi: 6 bulan | Posisi: System Analyst Intern",
    "Status: Disetujui & Terverifikasi Digital",
  ]);
  const lampIndri = await writeSamplePdf("lampiran/indri-loa.pdf", "SURAT PENERIMAAN MAGANG (LoA)", [
    "Diberikan kepada: Indri Sekar Sari (NPM: 10123005)",
    "Mitra: PT Telkom Indonesia",
    "Posisi: Data Analyst Intern",
  ]);
  const lampSyarah = await writeSamplePdf("lampiran/syarah-loa.pdf", "SURAT PENERIMAAN MAGANG (LoA)", [
    "Diberikan kepada: Syarah Syafitri (NPM: 11123281)",
    "Mitra: Traveloka",
    "Posisi: Web Developer Intern",
  ]);
  const lampRahma = await writeSamplePdf("lampiran/rahma-loa.pdf", "SURAT PENERIMAAN MAGANG (LoA)", [
    "Diberikan kepada: Rahma Daniati (NPM: 11123090)",
    "Mitra: PT Telkom Indonesia",
    "Posisi: Fullstack Developer Intern",
  ]);
  const lampFiryal = await writeSamplePdf("lampiran/firyal-loa.pdf", "SURAT PENERIMAAN MAGANG (LoA)", [
    "Diberikan kepada: Firyal Aqila Zahwa (NPM: 10123454)",
    "Mitra: PT Telkom Indonesia",
    "Posisi: Backend Developer Intern",
  ]);
  const lampNabila = await writeSamplePdf("lampiran/nabila-loa.pdf", "SURAT PENERIMAAN MAGANG (LoA)", [
    "Diberikan kepada: Nabila Nur Rahmah (NPM: 10123948)",
    "Mitra: Bank BCA",
    "Posisi: UI/UX & System Analyst Intern",
  ]);
  const lampEfan = await writeSamplePdf("lampiran/efan-loa.pdf", "SURAT PENERIMAAN MAGANG (LoA)", [
    "Diberikan kepada: Muhammad Efan (NPM: 10123779)",
    "Mitra: Traveloka",
    "Posisi: Data Engineer Intern",
  ]);
  const konvSyarah = await writeSamplePdf("konversi/surat-konversi-syarah.pdf", "SURAT HASIL KONVERSI MAGANG", [
    "Mahasiswa: Syarah Syafitri (11123281)",
    "Mitra: Traveloka | Dosen: Dr. Budi Santoso, M.Kom.",
    "Mata Kuliah: Praktik Kerja Lapangan (3 SKS), Kerja Praktik Industri (3 SKS)",
  ]);
  const konvRahma = await writeSamplePdf("konversi/surat-konversi-rahma.pdf", "SURAT HASIL KONVERSI MAGANG", [
    "Mahasiswa: Rahma Daniati (11123090)",
    "Mitra: PT Telkom Indonesia | Dosen: Dr. Ir. Hendra Wijaya, M.T.",
    "Mata Kuliah: Praktik Kerja Lapangan (3 SKS), Magang Profesi (2 SKS), Pemrograman Web Lanjut (2 SKS)",
  ]);

  const lbRahma1 = await writeSamplePdf("logbook/rahma-m1-2.pdf", "LOGBOOK MINGGU 1-2", ["Rahma Daniati (11123090) - PT Telkom Indonesia"]);
  const lbRahma2 = await writeSamplePdf("logbook/rahma-m3-4.pdf", "LOGBOOK MINGGU 3-4", ["Rahma Daniati (11123090) - PT Telkom Indonesia"]);
  const lbSyarah1 = await writeSamplePdf("logbook/syarah-m1-2.pdf", "LOGBOOK MINGGU 1-2", ["Syarah Syafitri (11123281) - Traveloka"]);
  const lbSyarah2 = await writeSamplePdf("logbook/syarah-m3-4.pdf", "LOGBOOK MINGGU 3-4", ["Syarah Syafitri (11123281) - Traveloka"]);
  const lbFiryal = await writeSamplePdf("logbook/firyal-m1-2.pdf", "LOGBOOK MINGGU 1-2", ["Firyal Aqila Zahwa (10123454) - PT Telkom Indonesia"]);
  const lbNabila = await writeSamplePdf("logbook/nabila-m1-2.pdf", "LOGBOOK MINGGU 1-2", ["Nabila Nur Rahmah (10123948) - Bank BCA"]);

  const lapRahma = await writeSamplePdf("laporan/rahma-laporan.pdf", "LAPORAN AKHIR MAGANG", ["Pengembangan Dashboard Analitik pada PT Telkom Indonesia - Rahma Daniati"]);
  const lapFiryal = await writeSamplePdf("laporan/firyal-laporan.pdf", "LAPORAN AKHIR MAGANG", ["Pengembangan REST API Layanan Pelanggan pada PT Telkom Indonesia - Firyal Aqila Zahwa"]);
  const lapNabila = await writeSamplePdf("laporan/nabila-laporan.pdf", "LAPORAN AKHIR MAGANG", ["Perancangan Sistem Informasi HR pada Bank BCA - Nabila Nur Rahmah"]);
  const lapEfan = await writeSamplePdf("laporan/efan-laporan.pdf", "LAPORAN AKHIR MAGANG", ["Analisis Data Perjalanan Pengguna pada Traveloka - Muhammad Efan"]);

  const nilaiDoc1 = await writeSamplePdf("nilai/sertifikat-mitra.pdf", "SERTIFIKAT PENILAIAN MAGANG", ["Sertifikat Resmi Penilaian Magang Mitra"]);
  const nilaiDoc2 = await writeSamplePdf("nilai/rekap-penilaian.pdf", "LEMBAR EVALUASI PEMBIMBING MITRA", ["Rekap Nilai Evaluasi Magang"]);

  const client = await pool.connect();
  try {
    const existing = await client.query(`SELECT COUNT(*)::int AS cnt FROM users`);
    if (existing.rows[0].cnt > 0) {
      console.log("Database sudah memiliki data seed (skip duplikasi).");
      return;
    }

    await client.query("BEGIN");

    const passAdmin = await bcrypt.hash("admin123", 10);
    const passKaprodi = await bcrypt.hash("kaprodi123", 10);
    const passDosen = await bcrypt.hash("dosen123", 10);
    const passMhs = await bcrypt.hash("demo123", 10);

    // 1. Admin + Kaprodi
    const uAdmin1 = await client.query(
      `INSERT INTO users (username, email, password_hash, nama_lengkap, role)
       VALUES ('admin.simagang', 'admin.simagang@gmail.com', $1, 'Admin Prodi', 'admin')
       RETURNING id_user`,
      [passAdmin]
    );
    const admin1 = await client.query(
      `INSERT INTO admin (id_user, jabatan, is_penandatangan, file_tanda_tangan)
       VALUES ($1, 'Administrator', FALSE, NULL) RETURNING id_admin`,
      [uAdmin1.rows[0].id_user]
    );

    const uKaprodi = await client.query(
      `INSERT INTO users (username, email, password_hash, nama_lengkap, role)
       VALUES ('kaprodi.si', 'kaprodi.si@gunadarma.ac.id', $1, 'Dr. Lilis Kusnitawati, S.Kom., M.M.S.I.', 'admin')
       RETURNING id_user`,
      [passKaprodi]
    );
    await client.query(
      `INSERT INTO admin (id_user, jabatan, nip, no_telepon, is_penandatangan, file_tanda_tangan)
       VALUES ($1, 'Ketua Program Studi Sistem Informasi', '0315077401', '(021) 78881112', TRUE, $2)`,
      [uKaprodi.rows[0].id_user, ttdRel]
    );
    const idAdmin = admin1.rows[0].id_admin;

    // 2. Dosen Pendamping
    const uHendra = await client.query(
      `INSERT INTO users (username, email, password_hash, nama_lengkap, role)
       VALUES ('hendra', 'hendra.wijaya@gunadarma.ac.id', $1, 'Dr. Ir. Hendra Wijaya, M.T.', 'dosen_pendamping')
       RETURNING id_user`,
      [passDosen]
    );
    const dHendra = await client.query(
      `INSERT INTO dosen_pendamping (id_user, nip) VALUES ($1, '197805122005011002') RETURNING id_dosen`,
      [uHendra.rows[0].id_user]
    );

    const uBudi = await client.query(
      `INSERT INTO users (username, email, password_hash, nama_lengkap, role)
       VALUES ('budi', 'budi.santoso@gunadarma.ac.id', $1, 'Dr. Budi Santoso, M.Kom.', 'dosen_pendamping')
       RETURNING id_user`,
      [passDosen]
    );
    const dBudi = await client.query(
      `INSERT INTO dosen_pendamping (id_user, nip) VALUES ($1, '198002152006041001') RETURNING id_dosen`,
      [uBudi.rows[0].id_user]
    );
    const idHendra = dHendra.rows[0].id_dosen;
    const idBudi = dBudi.rows[0].id_dosen;

    // 3. Periode Magang
    const per = await client.query(
      `INSERT INTO periode_magang (nama_periode, tgl_pembukaan, tgl_penutupan, batas_pengajuan_konversi, is_aktif, status_konversi, id_admin)
       VALUES ('PTA 2026/2027', '2026-01-30', '2026-02-28', '2026-03-05', TRUE, 'buka', $1)
       RETURNING id_periode`,
      [idAdmin]
    );
    const idPeriode = per.rows[0].id_periode;

    // 4. Mahasiswa
    const mhsDefs = [
      { username: "rahma.daniati", email: "rahma.daniati@gmail.com", nama: "Rahma Daniati", npm: "11123090", kelas: "4KA01", ipk: 3.62, sem: 7 },
      { username: "firyal.aqila", email: "firyal.aqila@gmail.com", nama: "Firyal Aqila Zahwa", npm: "10123454", kelas: "4KA01", ipk: 3.74, sem: 7 },
      { username: "nabila.nur", email: "nabila.nur@gmail.com", nama: "Nabila Nur Rahmah", npm: "10123948", kelas: "4KA01", ipk: 3.68, sem: 7 },
      { username: "muhammad.efan", email: "muhammad.efan@gmail.com", nama: "Muhammad Efan", npm: "10123779", kelas: "4KA01", ipk: 3.58, sem: 7 },
      { username: "indri.sekar", email: "indri.sekar@gmail.com", nama: "Indri Sekar Sari", npm: "10123005", kelas: "4KA01", ipk: 3.65, sem: 7 },
      { username: "syarah.syafitri", email: "syarah.syafitri@gmail.com", nama: "Syarah Syafitri", npm: "11123281", kelas: "4KA01", ipk: 3.71, sem: 7 },
    ];
    const mhsMap = {};
    for (const m of mhsDefs) {
      const u = await client.query(
        `INSERT INTO users (username, email, password_hash, nama_lengkap, role)
         VALUES ($1, $2, $3, $4, 'mahasiswa') RETURNING id_user`,
        [m.username, m.email, passMhs, m.nama]
      );
      const mr = await client.query(
        `INSERT INTO mahasiswa (id_user, npm, kelas) VALUES ($1, $2, $3) RETURNING id_mahasiswa`,
        [u.rows[0].id_user, m.npm, m.kelas]
      );
      await client.query(
        `INSERT INTO data_akademik (id_mahasiswa, ipk, semester, sedang_cuti, memiliki_nilai_e, jumlah_magang_terpakai, is_filled, status_verifikasi)
         VALUES ($1, $2, $3, FALSE, FALSE, 0, FALSE, 'belum_diisi')`,
        [mr.rows[0].id_mahasiswa, m.ipk, m.sem]
      );
      mhsMap[m.username] = { id_user: u.rows[0].id_user, id_mahasiswa: mr.rows[0].id_mahasiswa, ...m };
    }

    // 5. Pengumuman
    const pengumumanSeed = [
      {
        judul: "Pembukaan Pengajuan Konversi Magang PTA 2026/2027",
        kategori: "konversi",
        prioritas: "penting",
        tgl_terbit: "2026-01-30",
        batas_waktu: "2026-03-05",
        layanan_terkait: "Konversi Magang",
        ringkasan: "Mahasiswa yang telah melaksanakan kegiatan magang dapat mulai mengajukan konversi SKS melalui sistem SiMagang.",
        isi: "Diberitahukan kepada seluruh mahasiswa Program Studi Sistem Informasi bahwa pengajuan konversi magang untuk periode PTA 2026/2027 telah dibuka.\n\nMahasiswa yang memenuhi persyaratan dapat mengajukan konversi melalui menu Konversi Magang pada sistem SiMagang.\n\nPastikan seluruh data dan dokumen pendukung telah disiapkan sebelum mengirimkan pengajuan. Pengajuan akan melalui proses pemeriksaan dan validasi oleh Admin.",
      },
      {
        judul: "Persyaratan Akademik Peserta Magang",
        kategori: "akademik",
        prioritas: "penting",
        tgl_terbit: "2026-01-28",
        batas_waktu: null,
        layanan_terkait: "Konversi Magang",
        ringkasan: "Perhatikan ketentuan semester, IPK, dan persyaratan akademik sebelum mengajukan konversi magang.",
        isi: "Mahasiswa wajib memperhatikan persyaratan akademik sebelum melakukan pengajuan konversi magang.\n\nPersyaratan yang tercantum dalam panduan periode ini meliputi mahasiswa aktif minimal semester 5, IPK minimal 3.00, tidak memiliki nilai E, dan ketentuan akademik lainnya.\n\nSilakan periksa kembali kelengkapan persyaratan melalui halaman panduan mahasiswa.",
      },
      {
        judul: "Ketentuan Mitra atau Perusahaan Tempat Magang",
        kategori: "magang",
        prioritas: "reguler",
        tgl_terbit: "2026-01-25",
        batas_waktu: null,
        layanan_terkait: "Surat Rekomendasi",
        ringkasan: "Informasi mengenai instansi dan perusahaan yang dapat digunakan sebagai tempat pelaksanaan kegiatan magang.",
        isi: "Mahasiswa diharapkan memperhatikan ketentuan mitra tempat pelaksanaan magang sebelum mengajukan dokumen.\n\nMitra yang diakui mengikuti ketentuan program, antara lain kementerian, BUMN, perusahaan berbadan hukum Tbk, serta program Magenta.\n\nPastikan informasi perusahaan dan posisi magang dicantumkan secara benar pada formulir pengajuan.",
      },
      {
        judul: "Ketentuan Format Dokumen Pengajuan Magang",
        kategori: "administrasi",
        prioritas: "reguler",
        tgl_terbit: "2026-01-20",
        batas_waktu: null,
        layanan_terkait: null,
        ringkasan: "Seluruh dokumen pendukung pengajuan harus disiapkan sesuai format yang telah ditentukan oleh program studi.",
        isi: "Dokumen pendukung pengajuan magang dan konversi harus disiapkan dengan jelas dan dapat dibaca.\n\nDokumen seperti transkrip nilai, surat penerimaan atau Letter of Acceptance (LoA), surat konversi, logbook, dan laporan akhir mengikuti ketentuan format yang berlaku.\n\nPeriksa kembali dokumen sebelum mengunggahnya ke sistem SiMagang.",
      },
      {
        judul: "Batas Waktu Pengajuan Konversi Magang",
        kategori: "konversi",
        prioritas: "penting",
        tgl_terbit: "2026-01-15",
        batas_waktu: "2026-03-05",
        layanan_terkait: "Konversi Magang",
        ringkasan: "Perhatikan batas akhir pengajuan agar proses pemeriksaan dokumen dapat dilakukan sesuai jadwal.",
        isi: "Batas pengajuan konversi magang untuk periode PTA 2026/2027 adalah 05 Maret 2026 sesuai jadwal periode yang ditampilkan pada portal.\n\nMahasiswa diharapkan tidak menunda proses pengajuan hingga mendekati batas waktu.\n\nPastikan pengajuan telah berhasil tersimpan dan statusnya dapat dipantau melalui akun masing-masing.",
      },
      {
        judul: "Penggunaan Logbook Selama Kegiatan Magang",
        kategori: "magang",
        prioritas: "reguler",
        tgl_terbit: "2026-01-10",
        batas_waktu: null,
        layanan_terkait: "Logbook",
        ringkasan: "Mahasiswa wajib mendokumentasikan kegiatan magang secara berkala melalui logbook.",
        isi: "Logbook digunakan untuk mencatat aktivitas dan perkembangan kegiatan magang mahasiswa.\n\nMahasiswa perlu mengisi atau mengunggah logbook sesuai ketentuan yang berlaku agar dapat dipantau oleh dosen pendamping.\n\nPastikan laporan aktivitas disusun secara teratur dan sesuai dengan kegiatan yang benar-benar dilaksanakan.",
      },
    ];
    for (const p of pengumumanSeed) {
      await client.query(
        `INSERT INTO pengumuman (id_admin, judul, kategori, prioritas, tgl_terbit, batas_waktu, layanan_terkait, ringkasan, isi, is_aktif)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, TRUE)`,
        [idAdmin, p.judul, p.kategori, p.prioritas, p.tgl_terbit, p.batas_waktu, p.layanan_terkait, p.ringkasan, p.isi]
      );
    }

    // 6. Pengajuan Surat Rekomendasi
    const s1 = await client.query(
      `INSERT INTO pengajuan_surat
       (id_mahasiswa, id_periode, fakultas, program_studi, semester, tahun_akademik, alamat_rumah, no_handphone,
        subjek_penerima, nama_perusahaan, jenis_perusahaan, alamat_perusahaan, durasi_magang, posisi_magang, email_mahasiswa,
        status, id_admin, tgl_pengajuan, tgl_diverifikasi, file_surat, nomor_surat, kode_barcode, tgl_terbit, tgl_email_terkirim)
       VALUES ($1, $2, 'Fakultas Ilmu Komputer dan Teknologi Informasi', 'Sistem Informasi', 7, 'PTA 2026/2027', 'Jl. Margonda Raya No. 12, Depok', '081234567801',
        'Talent Acquisition', 'Traveloka', 'Perusahaan Tbk', 'Jl. Prof. Dr. Satrio, Jakarta', 4, 'Product Analyst Intern', 'firyal.aqila@gmail.com',
        'disetujui', $3, '2026-10-23 09:00:00', '2026-10-23 11:00:00', $4, '001/SR-MAGANG/SI-FIKTI/UG/2026', NULL, '2026-10-23 11:05:00', '2026-10-23 11:06:00')
       RETURNING id_pengajuan_surat`,
      [mhsMap["firyal.aqila"].id_mahasiswa, idPeriode, idAdmin, surat1File.pathFile]
    );
    await client.query(
      `INSERT INTO notifikasi_email (id_pengajuan_surat, id_user, email_tujuan, subjek, status_kirim, tgl_kirim)
       VALUES ($1, $2, 'firyal.aqila@gmail.com', 'Surat Rekomendasi Magang - Traveloka', 'terkirim', '2026-10-23 11:06:00')`,
      [s1.rows[0].id_pengajuan_surat, mhsMap["firyal.aqila"].id_user]
    );

    const s2 = await client.query(
      `INSERT INTO pengajuan_surat
       (id_mahasiswa, id_periode, fakultas, program_studi, semester, tahun_akademik, alamat_rumah, no_handphone,
        subjek_penerima, nama_perusahaan, jenis_perusahaan, alamat_perusahaan, durasi_magang, posisi_magang, email_mahasiswa,
        status, id_admin, tgl_pengajuan, tgl_diverifikasi, file_surat, nomor_surat, kode_barcode, tgl_terbit, tgl_email_terkirim)
       VALUES ($1, $2, 'Fakultas Ilmu Komputer dan Teknologi Informasi', 'Sistem Informasi', 7, 'PTA 2026/2027', 'Jl. Kelapa Dua No. 8, Depok', '081234567802',
        'HRD', 'Bank Mandiri', 'BUMN', 'Jl. Jend. Gatot Subroto, Jakarta', 6, 'System Analyst Intern', 'rahma.daniati@gmail.com',
        'disetujui', $3, '2026-10-12 09:30:00', '2026-10-12 13:00:00', $4, '002/SR-MAGANG/SI-FIKTI/UG/2026', NULL, '2026-10-12 13:05:00', '2026-10-12 13:06:00')
       RETURNING id_pengajuan_surat`,
      [mhsMap["rahma.daniati"].id_mahasiswa, idPeriode, idAdmin, surat2File.pathFile]
    );
    await client.query(
      `INSERT INTO notifikasi_email (id_pengajuan_surat, id_user, email_tujuan, subjek, status_kirim, tgl_kirim)
       VALUES ($1, $2, 'rahma.daniati@gmail.com', 'Surat Rekomendasi Magang - Bank Mandiri', 'terkirim', '2026-10-12 13:06:00')`,
      [s2.rows[0].id_pengajuan_surat, mhsMap["rahma.daniati"].id_user]
    );

    await client.query(
      `INSERT INTO pengajuan_surat
       (id_mahasiswa, id_periode, fakultas, program_studi, semester, alamat_rumah, no_handphone,
        subjek_penerima, nama_perusahaan, jenis_perusahaan, alamat_perusahaan, durasi_magang, posisi_magang, email_mahasiswa,
        status, tgl_pengajuan)
       VALUES ($1, $2, 'Fakultas Ilmu Komputer dan Teknologi Informasi', 'Sistem Informasi', 7, 'Jl. Juanda No. 20, Depok', '081234567803',
        'HRD Manager', 'PT Telkom Indonesia', 'BUMN', 'Jl. Japati No. 1, Bandung', 3, 'Web Developer', 'nabila.nur@gmail.com',
        'menunggu', '2026-10-08 10:00:00')`,
      [mhsMap["nabila.nur"].id_mahasiswa, idPeriode]
    );

    await client.query(
      `INSERT INTO pengajuan_surat
       (id_mahasiswa, id_periode, fakultas, program_studi, semester, alamat_rumah, no_handphone,
        subjek_penerima, nama_perusahaan, jenis_perusahaan, alamat_perusahaan, durasi_magang, posisi_magang, email_mahasiswa,
        status, tgl_pengajuan)
       VALUES ($1, $2, 'Fakultas Ilmu Komputer dan Teknologi Informasi', 'Sistem Informasi', 7, 'Jl. Sudirman No. 5, Jakarta', '081234567804',
        'System Analyst', 'Bank BCA', 'Perusahaan Tbk', 'Jl. Japati No. 1, Jakarta', 3, 'System Analyst Intern', 'syarah.syafitri@gmail.com',
        'menunggu', '2026-10-02 10:00:00')`,
      [mhsMap["syarah.syafitri"].id_mahasiswa, idPeriode]
    );

    // 7. Pengajuan Konversi + Aktivitas + Lampiran + Detail + Penugasan
    const insertKonversi = async (opts) => {
      const k = await client.query(
        `INSERT INTO pengajuan_konversi
         (id_mahasiswa, id_periode, nama_mitra, jenis_perusahaan, website_mitra, kategori_sektor_bisnis, ukuran_organisasi,
          lokasi_kantor_pusat, lokasi_pelaksanaan_magang, nama_pic, email_pic, telepon_pic, jumlah_mahasiswa_diterima,
          nama_mentor, jabatan_mentor, bidang_keahlian_mentor, pengalaman_mentor, durasi_program, kewajiban_peserta,
          fasilitas, mitra_menggunakan_lms, gambaran_umum_program, posisi_magang, status, tgl_pengajuan,
          id_admin, tgl_keputusan, file_surat_konversi, tgl_terbit_surat)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29)
         RETURNING id_konversi`,
        [
          opts.id_mahasiswa,
          idPeriode,
          opts.nama_mitra,
          opts.jenis_perusahaan ?? (opts.nama_mitra.includes("Telkom") ? "BUMN" : "Perusahaan Tbk"),
          opts.website ?? "https://www.perusahaan.co.id",
          opts.kategori ?? "Teknologi Informasi",
          "Besar (> 500)",
          "Jakarta",
          opts.lokasi ?? "Jakarta Selatan",
          "Budi Santoso",
          "pic@perusahaan.co.id",
          "081298765432",
          5,
          "Rina Kartika",
          "Senior Software Engineer",
          "Web & Data Engineering",
          "5 tahun",
          opts.durasi ?? "6 bulan (Januari-Juni 2027)",
          "Hadir Senin-Jumat pukul 09.00-17.00 dan membuat laporan mingguan.",
          "Laptop, akses sistem, sertifikat",
          true,
          opts.gambaran,
          opts.posisi,
          opts.status,
          opts.tgl_pengajuan ?? "2026-10-10 09:00:00",
          opts.status === "dikonversi" ? idAdmin : null,
          opts.status === "dikonversi" ? "2026-10-11 14:00:00" : null,
          opts.fileSurat ?? null,
          opts.status === "dikonversi" ? "2026-10-11 14:05:00" : null,
        ]
      );
      const idKonv = k.rows[0].id_konversi;
      await client.query(
        `INSERT INTO aktivitas_magang (id_konversi, urutan, nama_aktivitas, deskripsi_aktivitas, capaian_pembelajaran, hard_skills, soft_skills, durasi_aktivitas, metode_bimbingan, metode_penilaian)
         VALUES ($1, 1, $2, $3, 'Mahasiswa mampu mengimplementasikan solusi sistem informasi di lingkungan industri.', 'TypeScript, SQL, Next.js', 'Komunikasi, Kolaborasi', '12 minggu', 'Mentoring mingguan', 'Evaluasi mentor & presentasi')`,
        [idKonv, opts.aktivitasNama ?? "Pengembangan Sistem & Analisis Data", opts.gambaran]
      );
      await client.query(
        `INSERT INTO lampiran_konversi (id_konversi, nama_file, path_file, tipe_file, ukuran_kb)
         VALUES ($1, $2, $3, 'pdf', $4)`,
        [idKonv, opts.lampNama ?? "surat_penerimaan_magang.pdf", opts.lamp.pathFile, opts.lamp.ukuranKb]
      );
      if (opts.status === "diproses") {
        await client.query(
          `UPDATE data_akademik
           SET is_filled = TRUE,
               status_verifikasi = 'menunggu_verifikasi',
               id_periode_akademik = $2
           WHERE id_mahasiswa = $1`,
          [opts.id_mahasiswa, idPeriode]
        );
      }
      if (opts.status === "dikonversi") {
        await client.query(
          `UPDATE data_akademik
           SET jumlah_magang_terpakai = jumlah_magang_terpakai + 1,
               is_filled = TRUE,
               status_verifikasi = 'terverifikasi',
               verified_by_admin = $2,
               tgl_verifikasi = NOW(),
               id_periode_akademik = $3
           WHERE id_mahasiswa = $1`,
          [opts.id_mahasiswa, idAdmin, idPeriode]
        );
        for (const mk of opts.matkul ?? []) {
          await client.query(
            `INSERT INTO detail_konversi (id_konversi, kode_mk, nama_mk, sks) VALUES ($1, $2, $3, $4)`,
            [idKonv, mk.kode, mk.nama, mk.sks]
          );
        }
        if (opts.id_dosen) {
          await client.query(
            `INSERT INTO penugasan_dosen (id_konversi, id_dosen, id_admin) VALUES ($1, $2, $3)`,
            [idKonv, opts.id_dosen, idAdmin]
          );
        }
      }
      return idKonv;
    };

    const kIndri = await insertKonversi({
      id_mahasiswa: mhsMap["indri.sekar"].id_mahasiswa,
      nama_mitra: "PT Telkom Indonesia",
      posisi: "Data Analyst Intern",
      gambaran: "Analisis data perjalanan pengguna dan dashboard BI.",
      status: "diproses",
      lamp: lampIndri,
      lampNama: "surat penerimaan magang.pdf",
    });

    const kSyarah = await insertKonversi({
      id_mahasiswa: mhsMap["syarah.syafitri"].id_mahasiswa,
      nama_mitra: "Traveloka",
      posisi: "Web Developer",
      gambaran: "Pengembangan antarmuka web dan integrasi layanan dashboard.",
      status: "dikonversi",
      lamp: lampSyarah,
      fileSurat: konvSyarah.pathFile,
      id_dosen: idBudi,
      matkul: [
        { kode: "IT-45001", nama: "Praktik Kerja Lapangan", sks: 3 },
        { kode: "IT-45002", nama: "Kerja Praktik Industri", sks: 3 },
      ],
    });

    const kRahma = await insertKonversi({
      id_mahasiswa: mhsMap["rahma.daniati"].id_mahasiswa,
      nama_mitra: "PT Telkom Indonesia",
      posisi: "Fullstack Developer Intern",
      gambaran: "Pengembangan dashboard analitik dan integrasi API internal.",
      status: "dikonversi",
      lamp: lampRahma,
      fileSurat: konvRahma.pathFile,
      id_dosen: idHendra,
      matkul: [
        { kode: "IT-45001", nama: "Praktik Kerja Lapangan", sks: 3 },
        { kode: "IT-45003", nama: "Magang Profesi", sks: 2 },
        { kode: "IT-45006", nama: "Pemrograman Web Lanjut", sks: 2 },
      ],
    });

    const kFiryal = await insertKonversi({
      id_mahasiswa: mhsMap["firyal.aqila"].id_mahasiswa,
      nama_mitra: "PT Telkom Indonesia",
      posisi: "Backend Developer Intern",
      gambaran: "Pengembangan REST API layanan pelanggan.",
      status: "dikonversi",
      lamp: lampFiryal,
      fileSurat: konvRahma.pathFile,
      id_dosen: idHendra,
      matkul: [
        { kode: "IT-45001", nama: "Praktik Kerja Lapangan", sks: 3 },
        { kode: "IT-45004", nama: "Proyek Rekayasa Perangkat Lunak", sks: 3 },
      ],
    });

    const kNabila = await insertKonversi({
      id_mahasiswa: mhsMap["nabila.nur"].id_mahasiswa,
      nama_mitra: "Bank BCA",
      posisi: "System Analyst Intern",
      gambaran: "Perancangan sistem informasi HR perusahaan.",
      status: "dikonversi",
      lamp: lampNabila,
      fileSurat: konvRahma.pathFile,
      id_dosen: idHendra,
      matkul: [
        { kode: "IT-45001", nama: "Praktik Kerja Lapangan", sks: 3 },
        { kode: "IT-45007", nama: "Analisis dan Desain Sistem", sks: 3 },
      ],
    });

    const kEfan = await insertKonversi({
      id_mahasiswa: mhsMap["muhammad.efan"].id_mahasiswa,
      nama_mitra: "Traveloka",
      posisi: "Data Engineer Intern",
      gambaran: "Analisis data perjalanan pengguna pada platform Traveloka.",
      status: "dikonversi",
      lamp: lampEfan,
      fileSurat: konvSyarah.pathFile,
      id_dosen: idHendra,
      matkul: [
        { kode: "IT-45001", nama: "Praktik Kerja Lapangan", sks: 3 },
        { kode: "IT-45005", nama: "Sistem Basis Data Lanjut", sks: 3 },
      ],
    });

    // 8. Template Dokumen
    await client.query(
      `INSERT INTO template_dokumen (id_dosen, jenis_template, nama_file, path_file, ukuran_kb, tgl_unggah)
       VALUES
       ($1, 'logbook', 'Template_Logbook_Magang.pdf', $2, $3, '2026-10-08 08:30:00'),
       ($1, 'laporan_akhir', 'Template_Laporan_Magang.pdf', $4, $5, '2026-10-08 08:35:00')`,
      [idHendra, tplLogbook.pathFile, tplLogbook.ukuranKb, tplLaporan.pathFile, tplLaporan.ukuranKb]
    );

    // 9. Logbook
    await client.query(
      `INSERT INTO logbook (id_konversi, periode_logbook, nama_file, path_file, ukuran_kb, tgl_unggah, status, catatan_dosen, id_dosen, tgl_review)
       VALUES
       ($1, 'Minggu 1-2 (Oktober 2026)', 'Logbook_M1-2.pdf', $2, $3, '2026-10-12 10:00:00', 'disetujui', 'Logbook sudah lengkap dan aktivitas tercatat rapi. Pertahankan ritme pengisian setiap minggu.', $4, '2026-10-14 09:00:00'),
       ($1, 'Minggu 3-4 (Oktober 2026)', 'Logbook_M3-4.pdf', $5, $6, '2026-10-26 10:00:00', 'revisi', 'Deskripsi aktivitas minggu ke-4 masih terlalu singkat. Tambahkan detail tugas dan capaian harian, lalu unggah ulang.', $4, '2026-10-28 09:00:00'),
       ($7, 'Minggu 1-2 (Oktober 2026)', 'Logbook_Syarah_M1-2.pdf', $8, $9, '2026-10-14 10:00:00', 'disetujui', 'Sudah baik dan konsisten.', $10, '2026-10-16 09:00:00'),
       ($7, 'Minggu 3-4 (Oktober 2026)', 'Logbook_Syarah_M3-4.pdf', $11, $12, '2026-10-28 10:00:00', 'menunggu_review', NULL, NULL, NULL),
       ($13, 'Minggu 1-2 (Oktober 2026)', 'Logbook_Firyal_M1-2.pdf', $14, $15, '2026-10-13 10:00:00', 'revisi', 'Tambahkan dokumentasi kegiatan pada setiap minggu.', $4, '2026-10-15 09:00:00'),
       ($16, 'Minggu 1-2 (Oktober 2026)', 'Logbook_Nabila_M1-2.pdf', $17, $18, '2026-10-11 10:00:00', 'disetujui', NULL, $4, '2026-10-12 09:00:00')`,
      [
        kRahma, lbRahma1.pathFile, lbRahma1.ukuranKb, idHendra,
        lbRahma2.pathFile, lbRahma2.ukuranKb,
        kSyarah, lbSyarah1.pathFile, lbSyarah1.ukuranKb, idBudi,
        lbSyarah2.pathFile, lbSyarah2.ukuranKb,
        kFiryal, lbFiryal.pathFile, lbFiryal.ukuranKb,
        kNabila, lbNabila.pathFile, lbNabila.ukuranKb,
      ]
    );

    // 10. Laporan Akhir
    await client.query(
      `INSERT INTO laporan_akhir (id_konversi, judul_laporan, nama_file, path_file, ukuran_kb, tgl_unggah, status, catatan_revisi, id_dosen, tgl_review)
       VALUES
       ($1, 'Pengembangan Dashboard Analitik pada PT Telkom Indonesia', 'laporan_akhir_v1.pdf', $2, $3, '2026-11-05 11:00:00', 'revisi', 'Bab 3 perlu diperjelas pada bagian metodologi, dan lembar pengesahan belum ditandatangani pembimbing lapangan. Silakan perbaiki lalu unggah ulang.', $4, '2026-11-08 09:30:00'),
       ($5, 'Pengembangan REST API Layanan Pelanggan pada PT Telkom Indonesia', 'laporan_akhir.pdf', $6, $7, '2026-10-08 11:00:00', 'menunggu_review', NULL, NULL, NULL),
       ($8, 'Perancangan Sistem Informasi HR pada Bank BCA', 'laporan_akhir.pdf', $9, $10, '2026-10-07 11:00:00', 'disetujui', 'Laporan sudah sesuai template. Disetujui.', $4, '2026-10-09 10:00:00'),
       ($11, 'Analisis Data Perjalanan Pengguna pada Traveloka', 'laporan_akhir.pdf', $12, $13, '2026-10-06 11:00:00', 'menunggu_review', NULL, NULL, NULL)`,
      [
        kRahma, lapRahma.pathFile, lapRahma.ukuranKb, idHendra,
        kFiryal, lapFiryal.pathFile, lapFiryal.ukuranKb,
        kNabila, lapNabila.pathFile, lapNabila.ukuranKb,
        kEfan, lapEfan.pathFile, lapEfan.ukuranKb,
      ]
    );

    // 11. Nilai Akhir (Rahma dibiarkan belum input agar demo form mahasiswa langsung bisa submit; Indri, Firyal, Nabila, Efan, Syarah sudah input)
    const nFiryal = await client.query(
      `INSERT INTO nilai_akhir (id_konversi, nama_perusahaan, jenis_perusahaan, nama_pembimbing_mitra, posisi_divisi, periode_pelaksanaan, nilai_akhir, predikat, catatan_evaluasi, status, tgl_pengajuan)
       VALUES ($1, 'PT Telkom Indonesia', 'BUMN', 'Rina Kusuma', 'Backend Developer Intern', 'Juli - September 2026', 88.00, 'A', 'Mahasiswa menunjukkan kinerja sangat baik, disiplin, dan mampu bekerja sama dengan tim.', 'menunggu_verifikasi', '2026-10-10 10:00:00')
       RETURNING id_nilai_akhir`,
      [kFiryal]
    );
    const nNabila = await client.query(
      `INSERT INTO nilai_akhir (id_konversi, nama_perusahaan, jenis_perusahaan, nama_pembimbing_mitra, posisi_divisi, periode_pelaksanaan, nilai_akhir, predikat, catatan_evaluasi, catatan_admin, status, tgl_pengajuan, id_admin, tgl_publikasi)
       VALUES ($1, 'Bank BCA', 'Perusahaan Tbk', 'Arif Budiman', 'System Analyst Intern', 'Juli - September 2026', 95.00, 'A', 'Sangat baik dalam analisis sistem dan dokumentasi.', 'Nilai sudah sesuai dengan dokumen pendukung yang dilampirkan.', 'dipublikasikan', '2026-10-10 10:00:00', $2, '2026-10-11')
       RETURNING id_nilai_akhir`,
      [kNabila, idAdmin]
    );
    const nEfan = await client.query(
      `INSERT INTO nilai_akhir (id_konversi, nama_perusahaan, jenis_perusahaan, nama_pembimbing_mitra, posisi_divisi, periode_pelaksanaan, nilai_akhir, predikat, catatan_evaluasi, status, tgl_pengajuan)
       VALUES ($1, 'Traveloka', 'Perusahaan Tbk', 'Dimas Pratama', 'Data Engineer Intern', 'Juli - September 2026', 81.00, 'B', 'Mampu membangun pipeline data dengan baik.', 'menunggu_verifikasi', '2026-10-10 10:00:00')
       RETURNING id_nilai_akhir`,
      [kEfan]
    );
    const nSyarah = await client.query(
      `INSERT INTO nilai_akhir (id_konversi, nama_perusahaan, jenis_perusahaan, nama_pembimbing_mitra, posisi_divisi, periode_pelaksanaan, nilai_akhir, predikat, catatan_evaluasi, status, tgl_pengajuan)
       VALUES ($1, 'Traveloka', 'Perusahaan Tbk', 'Sinta Dewi', 'Web Developer', 'Juli - September 2026', 86.00, 'A', 'Konsisten menyelesaikan modul frontend tepat waktu.', 'menunggu_verifikasi', '2026-10-10 10:00:00')
       RETURNING id_nilai_akhir`,
      [kSyarah]
    );

    for (const idNilai of [
      nFiryal.rows[0].id_nilai_akhir,
      nNabila.rows[0].id_nilai_akhir,
      nEfan.rows[0].id_nilai_akhir,
      nSyarah.rows[0].id_nilai_akhir,
    ]) {
      await client.query(
        `INSERT INTO dokumen_nilai_akhir (id_nilai_akhir, nama_file, path_file, tipe_file, ukuran_kb)
         VALUES
         ($1, 'Sertifikat_Penilaian_Magang.pdf', $2, 'pdf', $3),
         ($1, 'Lembar_Evaluasi_Pembimbing_Mitra.pdf', $4, 'pdf', $5)`,
        [idNilai, nilaiDoc1.pathFile, nilaiDoc1.ukuranKb, nilaiDoc2.pathFile, nilaiDoc2.ukuranKb]
      );
    }

    await client.query("COMMIT");
    console.log("Seed database SiMagang berhasil! (kIndri=" + kIndri + ")");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Seed gagal:", err);
  process.exit(1);
});
