import "dotenv/config";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const BASE = process.env.TEST_BASE_URL ?? "http://127.0.0.1:3000";
const DB_URL =
  process.env.DATABASE_URL ??
  "postgresql://postgres:postgres@127.0.0.1:5432/simagang";

const { Pool } = pg;

class Client {
  constructor(name) {
    this.name = name;
    this.cookies = new Map();
  }

  cookieHeader() {
    if (this.cookies.size === 0) return "";
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }

  storeCookies(res) {
    const raw =
      typeof res.headers.getSetCookie === "function"
        ? res.headers.getSetCookie()
        : res.headers.get("set-cookie")
        ? [res.headers.get("set-cookie")]
        : [];
    for (const entry of raw) {
      if (!entry) continue;
      const [pair] = entry.split(";");
      const idx = pair.indexOf("=");
      if (idx <= 0) continue;
      const k = pair.slice(0, idx).trim();
      const v = pair.slice(idx + 1).trim();
      if (!v) this.cookies.delete(k);
      else this.cookies.set(k, v);
    }
  }

  async req(path, init = {}) {
    const headers = new Headers(init.headers ?? {});
    const cookie = this.cookieHeader();
    if (cookie) headers.set("cookie", cookie);
    if (
      init.body &&
      typeof init.body === "string" &&
      !headers.has("content-type")
    ) {
      headers.set("content-type", "application/json");
    }

    const res = await fetch(`${BASE}${path}`, {
      ...init,
      headers,
      redirect: "manual",
    });
    this.storeCookies(res);
    const ct = res.headers.get("content-type") ?? "";
    let body = null;
    if (ct.includes("application/json")) {
      body = await res.json();
    } else if (ct.includes("application/pdf")) {
      body = Buffer.from(await res.arrayBuffer());
    } else {
      body = await res.text();
    }
    return { status: res.status, headers: res.headers, body };
  }
}

function makeFakePdfBlob(label = "Test PDF") {
  const minimalPdf = `%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] >> endobj\n%% ${label}\n%%EOF\n`;
  return new Blob([minimalPdf], { type: "application/pdf" });
}

function makeKrsPdfBlob(npm, nama = "E2E Tester") {
  const streamBody = [
    "BT",
    "[(NAMA)] TJ [( :)] TJ [(" + nama + ")] TJ",
    "[(NPM)] TJ [( :)] TJ [(" + npm + ")] TJ",
    "[(JUMLAH SEMESTER)] TJ [( :)] TJ [(7)] TJ",
    "[(KELAS)] TJ [( :)] TJ [(4KA01 \\(D-p\\))] TJ",
    "[(TAHUN)] TJ [( :)] TJ [(PTA 2026 / 2027)] TJ",
    "[(1.)] TJ [(AK011224)] TJ [( Sistem Penunjang Keputusan *)] TJ [(4KA01)] TJ [(U)] TJ [(2)] TJ",
    "[(2.)] TJ [(AK011326)] TJ [( Testing dan Implementasi Sistem *)] TJ [(4KA01)] TJ [(U)] TJ [(3)] TJ",
    "[(3.)] TJ [(IT011243)] TJ [( Business Intelegence)] TJ [(4KA01)] TJ [(W)] TJ [(2)] TJ",
    "[(TOTAL SKS :)] TJ [(7)] TJ",
    "ET",
  ].join("\n");
  const pdf = [
    "%PDF-1.4",
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R >> endobj",
    `4 0 obj << /Length ${Buffer.byteLength(streamBody, "latin1")} >> stream\n${streamBody}\nendstream\nendobj`,
    "%%EOF",
  ].join("\n");
  return new Blob([pdf], { type: "application/pdf" });
}

function makeKonversiFd(npm, nama = "E2E Tester", mitra = "PT Contoh Konversi") {
  const fd = new FormData();
  fd.append(
    "payload",
    JSON.stringify({
      kelas: "4KA01",
      nama_mitra: mitra,
      kategori_sektor_bisnis: "Teknologi Informasi",
      lokasi_pelaksanaan_magang: "Jakarta",
      nama_pic: "Budi",
      email_pic: "budi@contoh.co.id",
      telepon_pic: "081234567890",
      jumlah_mahasiswa_diterima: 2,
      nama_mentor: "Andi",
      jabatan_mentor: "Lead",
      bidang_keahlian_mentor: "Backend",
      posisi_magang: "Backend Developer Intern",
      tgl_diterima: "2027-01-01",
      tgl_selesai: "2027-06-30",
      durasi_program: "6 bulan (1 Januari 2027 – 30 Juni 2027)",
      kewajiban_peserta: "Laporan",
      gambaran_umum_program: "Pengembangan sistem",
      aktivitas: [
        {
          nama_aktivitas: "API Dev",
          deskripsi_aktivitas: "Membuat API",
          capaian_pembelajaran: "Mampu membangun backend terukur",
          hard_skills: "Node.js, PostgreSQL",
          soft_skills: "Komunikasi",
        },
      ],
    })
  );
  fd.append("krs_file", makeKrsPdfBlob(npm, nama), "krs.pdf");
  return fd;
}

let passed = 0;
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`PASS  ${name}`);
  } catch (err) {
    console.error(`FAIL  ${name}:`, err);
    throw err;
  }
}

async function main() {
  const pool = new Pool({ connectionString: DB_URL });
  const anon = new Client("anon");
  const admin = new Client("admin");
  const dosen = new Client("dosen");
  const rahma = new Client("rahma");
  const newMhs = new Client("newMhs");
  const tempDosen = new Client("tempDosen");

  const suffix = Date.now().toString().slice(-5);
  const testMhsUsername = `e2e_mhs_${suffix}`;
  const testMhsNpm = `101${suffix}`; // 8 digits starting with 101
  const testDosenUsername = `e2e_dosen_${suffix}`;
  let createdPengumumanId = null;
  let createdSurat1Id = null;
  let createdSurat2Id = null;
  let createdKonversiId = null;
  let createdLogbookId = null;
  let createdLaporanId = null;
  let createdDosenId = null;
  let initialPeriodeId = null;
  let tempP2Id = null;
  let tempP3Id = null;

  try {
    // 1. Health & Public Endpoints
    await test("GET /api/health returns 19 PostgreSQL tables", async () => {
      const r = await anon.req("/api/health");
      assert.equal(r.status, 200);
      assert.equal(r.body.ok, true);
      assert.equal(r.body.tables, 19);
    });

    await test("Public GET /api/periode & /api/pengumuman & /api/matkul", async () => {
      const p = await anon.req("/api/periode");
      assert.equal(p.status, 200);
      assert.equal(p.body.periode.nama_periode, "PTA 2026/2027");
      assert.equal(typeof p.body.periode.konversi_terbuka, "boolean");
      assert.ok(Array.isArray(p.body.items) && p.body.items.length >= 1);
      initialPeriodeId = p.body.periode.id_periode;

      const ann = await anon.req("/api/pengumuman");
      assert.equal(ann.status, 200);
      assert.ok(ann.body.items.length >= 6);

      const mk = await anon.req("/api/matkul");
      assert.equal(mk.status, 200);
      assert.equal(mk.body.items.length, 8);
    });

    // 2. Auth & RBAC
    await test("Unauthenticated access blocked (401)", async () => {
      const r = await anon.req("/api/surat");
      assert.equal(r.status, 401);
    });

    await test("Wrong admin password rejected (401)", async () => {
      const r = await anon.req("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          identifier: "admin.simagang@gmail.com",
          password: "wrong-password",
        }),
      });
      assert.equal(r.status, 401);
    });

    await test("Login Admin, Dosen, Mahasiswa succeed with HttpOnly cookies", async () => {
      const a = await admin.req("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          identifier: "admin.simagang@gmail.com",
          password: "admin123",
        }),
      });
      assert.equal(a.status, 200);
      assert.equal(a.body.role, "admin");

      const d = await dosen.req("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier: "hendra", password: "dosen123" }),
      });
      assert.equal(d.status, 200);
      assert.equal(d.body.role, "dosen");

      const m = await rahma.req("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          identifier: "rahma.daniati",
          password: "demo123",
        }),
      });
      assert.equal(m.status, 200);
      assert.equal(m.body.role, "mahasiswa");
    });

    await test("Cross-role RBAC enforcement (403)", async () => {
      const r1 = await rahma.req("/api/dosen");
      assert.equal(r1.status, 403);
      const r2 = await dosen.req("/api/dashboard/admin");
      assert.equal(r2.status, 403);
    });

    await test("First-time mahasiswa login defers DB save until valid NPM (101/111 prefix)", async () => {
      const login = await newMhs.req("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          identifier: testMhsUsername,
          password: "pass123",
        }),
      });
      assert.equal(login.status, 200);
      assert.equal(login.body.redirect, "/mahasiswa/identitas");
      assert.equal(login.body.pending, true);

      const beforeDb = await pool.query(
        `SELECT COUNT(*)::int AS cnt FROM users WHERE username = $1`,
        [testMhsUsername]
      );
      assert.equal(beforeDb.rows[0].cnt, 0);

      const blockedSurat = await newMhs.req("/api/surat");
      assert.equal(blockedSurat.status, 401);

      const pendingMe = await newMhs.req("/api/auth/me");
      assert.equal(pendingMe.status, 200);
      assert.equal(pendingMe.body.pending, true);

      const badNpm = await newMhs.req("/api/mahasiswa/identitas", {
        method: "POST",
        body: JSON.stringify({ nama: "E2E Tester", npm: "20123456" }),
      });
      assert.equal(badNpm.status, 400);

      const stillEmptyDb = await pool.query(
        `SELECT COUNT(*)::int AS cnt FROM users WHERE username = $1`,
        [testMhsUsername]
      );
      assert.equal(stillEmptyDb.rows[0].cnt, 0);

      const okNpm = await newMhs.req("/api/mahasiswa/identitas", {
        method: "POST",
        body: JSON.stringify({ nama: "E2E Tester", npm: testMhsNpm }),
      });
      assert.equal(okNpm.status, 200);
      assert.equal(okNpm.body.identitas.npm, testMhsNpm);

      const afterDb = await pool.query(
        `SELECT COUNT(*)::int AS cnt FROM users WHERE username = $1`,
        [testMhsUsername]
      );
      assert.equal(afterDb.rows[0].cnt, 1);

      const allowedSurat = await newMhs.req("/api/surat");
      assert.equal(allowedSurat.status, 200);
    });

    // 3. Surat Rekomendasi E2E
    await test("Mahasiswa submits 2 parallel Surat Rekomendasi", async () => {
      const mkBody = (perusahaan) => ({
        fakultas: "Fakultas Ilmu Komputer dan Teknologi Informasi",
        program_studi: "Sistem Informasi",
        semester: 7,
        alamat_rumah: "Jl. Margonda Raya No. 100",
        no_handphone: "081234567890",
        subjek_penerima: "HRD Manager",
        nama_perusahaan: perusahaan,
        alamat_perusahaan: "Jl. Jenderal Sudirman, Jakarta",
        durasi_magang: 6,
        posisi_magang: "Backend Developer",
        email_mahasiswa: `${testMhsUsername}@student.gunadarma.ac.id`,
      });

      const s1 = await newMhs.req("/api/surat", {
        method: "POST",
        body: JSON.stringify(mkBody("PT E2E Satu Tbk")),
      });
      assert.equal(s1.status, 201);
      createdSurat1Id = s1.body.item.id_pengajuan_surat;

      const s2 = await newMhs.req("/api/surat", {
        method: "POST",
        body: JSON.stringify(mkBody("PT E2E Dua BUMN")),
      });
      assert.equal(s2.status, 201);
      createdSurat2Id = s2.body.item.id_pengajuan_surat;
    });

    await test("Admin approves surat #1 with nomor_surat (generates PDF without QR + logs email), student downloads PDF", async () => {
      const noNum = await admin.req(`/api/surat/${createdSurat1Id}/validasi`, {
        method: "PATCH",
        body: JSON.stringify({ keputusan: "disetujui" }),
      });
      assert.equal(noNum.status, 400);

      const nomorResmi = "SK. No. 92/DIKTI/Kep/1996";
      const val = await admin.req(`/api/surat/${createdSurat1Id}/validasi`, {
        method: "PATCH",
        body: JSON.stringify({ keputusan: "disetujui", nomor_surat: nomorResmi }),
      });
      assert.equal(val.status, 200);
      assert.equal(val.body.item.status_db, "disetujui");
      assert.equal(val.body.item.nomor_surat, nomorResmi);
      assert.equal(val.body.item.kode_barcode, null);
      assert.ok(val.body.item.file_surat);

      const notif = await pool.query(
        `SELECT status_kirim FROM notifikasi_email WHERE id_pengajuan_surat = $1`,
        [createdSurat1Id]
      );
      assert.equal(notif.rows.length, 1);

      const dl = await newMhs.req(`/api/surat/${createdSurat1Id}/download`);
      assert.equal(dl.status, 200);
      assert.ok(dl.headers.get("content-type")?.includes("application/pdf"));
      assert.equal(dl.body.subarray(0, 5).toString("utf8"), "%PDF-");
    });

    await test("Admin rejects surat #2 with reason; mahasiswa edits & resubmits", async () => {
      const rej = await admin.req(`/api/surat/${createdSurat2Id}/validasi`, {
        method: "PATCH",
        body: JSON.stringify({
          keputusan: "ditolak",
          alasan_penolakan: "Alamat perusahaan kurang lengkap.",
        }),
      });
      assert.equal(rej.status, 200);
      assert.equal(rej.body.item.status_db, "ditolak");

      const resub = await newMhs.req(`/api/surat/${createdSurat2Id}`, {
        method: "PUT",
        body: JSON.stringify({
          fakultas: "Fakultas Ilmu Komputer dan Teknologi Informasi",
          program_studi: "Sistem Informasi",
          semester: 7,
          alamat_rumah: "Jl. Margonda Raya No. 100",
          no_handphone: "081234567890",
          subjek_penerima: "Talent Acquisition",
          nama_perusahaan: "PT E2E Dua BUMN",
          alamat_perusahaan: "Jl. Gatot Subroto Kav. 52, Jakarta Selatan",
          durasi_magang: 6,
          posisi_magang: "Backend Developer",
          email_mahasiswa: `${testMhsUsername}@student.gunadarma.ac.id`,
        }),
      });
      assert.equal(resub.status, 200);
      assert.equal(resub.body.item.status_db, "menunggu");
    });

    // 4. Konversi Magang & KRS Scanner E2E
    await test("Konversi KRS scan validates NPM & extracts real CONTOHKRS.pdf courses, eligibility gate blocks low IPK", async () => {
      const krsPath = path.resolve(process.cwd(), "CONTOHKRS.pdf");
      const krsBuf = fs.readFileSync(krsPath);

      const mismatchFd = new FormData();
      mismatchFd.append("file", new Blob([krsBuf], { type: "application/pdf" }), "CONTOHKRS.pdf");
      const mismatchRes = await newMhs.req("/api/konversi/scan-krs", {
        method: "POST",
        body: mismatchFd,
      });
      assert.equal(mismatchRes.status, 400);

      const efan = new Client("efan");
      const efanLogin = await efan.req("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier: "muhammad.efan", password: "demo123" }),
      });
      assert.equal(efanLogin.status, 200);

      const efanFd = new FormData();
      efanFd.append("file", new Blob([krsBuf], { type: "application/pdf" }), "CONTOHKRS.pdf");
      const efanScan = await efan.req("/api/konversi/scan-krs", {
        method: "POST",
        body: efanFd,
      });
      assert.equal(efanScan.status, 200);
      assert.equal(efanScan.body.krs.npm, "10123779");
      assert.equal(efanScan.body.krs.semester, 7);
      assert.equal(efanScan.body.krs.matkul.length, 8);
      assert.equal(efanScan.body.krs.total_sks, 18);

      const initAkad = await newMhs.req("/api/mahasiswa/akademik");
      assert.equal(initAkad.status, 200);
      assert.equal(initAkad.body.syarat.is_filled, false);
      assert.equal(initAkad.body.syarat.status_verifikasi, "belum_diisi");
      assert.equal(initAkad.body.syarat.memenuhi, false);

      const mkFd = () => {
        const fd = new FormData();
        fd.append(
          "payload",
          JSON.stringify({
            nama_mahasiswa: "E2E Tester",
            kelas: "4KA01",
            nama_mitra: "PT Telkom Indonesia",
            kategori_sektor_bisnis: "Telekomunikasi",
            lokasi_pelaksanaan_magang: "Jakarta Selatan",
            nama_pic: "Budi",
            email_pic: "budi@telkom.co.id",
            telepon_pic: "08123456789",
            jumlah_mahasiswa_diterima: 2,
            nama_mentor: "Rina",
            jabatan_mentor: "Tech Lead",
            bidang_keahlian_mentor: "Backend",
            durasi_program: "6 bulan",
            posisi_magang: "Backend Developer Intern",
            kewajiban_peserta: "Hadir Senin-Jumat",
            gambaran_umum_program: "Pengembangan API sistem",
            aktivitas: [
              {
                nama_aktivitas: "REST API Development",
                deskripsi_aktivitas: "Membuat endpoint REST API",
                capaian_pembelajaran: "Mampu membangun backend terukur",
                hard_skills: "Node.js, PostgreSQL",
                soft_skills: "Komunikasi",
              },
            ],
          })
        );
        fd.append("krs_file", makeKrsPdfBlob(testMhsNpm, "E2E Tester"), "krs.pdf");
        return fd;
      };

      const unfilledBlocked = await newMhs.req("/api/konversi", {
        method: "POST",
        body: mkFd(),
      });
      assert.equal(unfilledBlocked.status, 400);

      const low = await newMhs.req("/api/mahasiswa/akademik", {
        method: "PUT",
        body: JSON.stringify({
          ipk: 2.5,
          semester: 7,
          sedang_cuti: false,
          memiliki_nilai_e: false,
          jumlah_magang_terpakai: 0,
        }),
      });
      assert.equal(low.status, 200);
      assert.equal(low.body.syarat.is_filled, true);
      assert.equal(low.body.syarat.memenuhi, false);

      const blocked = await newMhs.req("/api/konversi", {
        method: "POST",
        body: mkFd(),
      });
      assert.equal(blocked.status, 400);

      const okAkad = await newMhs.req("/api/mahasiswa/akademik", {
        method: "PUT",
        body: JSON.stringify({
          ipk: 3.75,
          semester: 7,
          sedang_cuti: false,
          memiliki_nilai_e: false,
          jumlah_magang_terpakai: 9,
        }),
      });
      assert.equal(okAkad.status, 200);
      assert.equal(okAkad.body.syarat.status_verifikasi, "menunggu_verifikasi");
      assert.equal(okAkad.body.syarat.data.jumlah_magang_terpakai, 0);

      const ok = await newMhs.req("/api/konversi", {
        method: "POST",
        body: mkFd(),
      });
      assert.equal(ok.status, 201);
      createdKonversiId = ok.body.item.id_konversi;
      assert.equal(ok.body.item.krsMatkul.length, 3);
      assert.equal(ok.body.item.semesterKrs, 7);
      assert.equal(ok.body.item.posisi_magang, "Backend Developer Intern");
      assert.equal(ok.body.item.akademik.status_verifikasi, "menunggu_verifikasi");
    });

    await test("Admin downloads formulir, verifies academic eligibility, approves konversi + assigns dosen, student downloads & uploads signed surat", async () => {
      const formPdf = await admin.req(
        `/api/konversi/${createdKonversiId}/download?type=formulir`
      );
      assert.equal(formPdf.status, 200);
      assert.equal(formPdf.body.subarray(0, 5).toString("utf8"), "%PDF-");

      const dosenList = await admin.req("/api/dosen");
      const hendra = dosenList.body.items.find((d) => d.username === "hendra");
      assert.ok(hendra);

      const nomorKonversi = "SK. No.92/DIKTI/Kep/1996";
      const buildApproveFd = (nomor) => {
        const fd = new FormData();
        fd.append("keputusan", "dikonversi");
        fd.append("id_dosen", String(hendra.id_dosen));
        if (nomor) fd.append("nomor_surat", nomor);
        fd.append("matkul", JSON.stringify(["AK011224", "AK011326", "IT011243"]));
        return fd;
      };

      // Blocked before admin verifies academic eligibility
      const unverifiedRes = await admin.req(
        `/api/konversi/${createdKonversiId}/tinjau`,
        { method: "PATCH", body: buildApproveFd(nomorKonversi) }
      );
      assert.equal(unverifiedRes.status, 400);

      // Admin requests academic revision
      const revAkad = await admin.req(
        `/api/konversi/${createdKonversiId}/verifikasi-akademik`,
        {
          method: "PATCH",
          body: JSON.stringify({
            keputusan: "revisi",
            catatan_admin: "Cek ulang IPK sesuai DNS terbaru.",
          }),
        }
      );
      assert.equal(revAkad.status, 200);
      assert.equal(revAkad.body.syarat.status_verifikasi, "revisi");

      const revStillBlocked = await admin.req(
        `/api/konversi/${createdKonversiId}/tinjau`,
        { method: "PATCH", body: buildApproveFd(nomorKonversi) }
      );
      assert.equal(revStillBlocked.status, 400);

      // Student revises academic data
      const mhsRevise = await newMhs.req("/api/mahasiswa/akademik", {
        method: "PUT",
        body: JSON.stringify({
          ipk: 3.72,
          semester: 7,
          sedang_cuti: false,
          memiliki_nilai_e: false,
        }),
      });
      assert.equal(mhsRevise.status, 200);
      assert.equal(mhsRevise.body.syarat.status_verifikasi, "menunggu_verifikasi");

      // Admin confirms academic eligibility
      const verOk = await admin.req(
        `/api/konversi/${createdKonversiId}/verifikasi-akademik`,
        { method: "PATCH", body: JSON.stringify({ keputusan: "terverifikasi" }) }
      );
      assert.equal(verOk.status, 200);
      assert.equal(verOk.body.syarat.status_verifikasi, "terverifikasi");

      const noNumRes = await admin.req(
        `/api/konversi/${createdKonversiId}/tinjau`,
        { method: "PATCH", body: buildApproveFd() }
      );
      assert.equal(noNumRes.status, 400);

      const approved = await admin.req(
        `/api/konversi/${createdKonversiId}/tinjau`,
        { method: "PATCH", body: buildApproveFd(nomorKonversi) }
      );
      assert.equal(approved.status, 200);
      assert.equal(approved.body.item.status_db, "dikonversi");
      assert.equal(approved.body.item.nomor_surat, nomorKonversi);
      assert.equal(approved.body.item.totalSks, 7);

      const suratKonv = await newMhs.req(
        `/api/konversi/${createdKonversiId}/download?type=surat`
      );
      assert.equal(suratKonv.status, 200);
      assert.equal(suratKonv.body.subarray(0, 5).toString("utf8"), "%PDF-");

      const ttdFd = new FormData();
      ttdFd.append("file", makeFakePdfBlob("Signed Konversi"), "signed.pdf");
      const upTtd = await newMhs.req(
        `/api/konversi/${createdKonversiId}/surat-ttd`,
        { method: "POST", body: ttdFd }
      );
      assert.equal(upTtd.status, 200);
      assert.ok(upTtd.body.item.file_surat_konversi_ttd);

      // Aturan 2 check: before Nilai Akhir is published, opening Period 2 blocks 2nd conversion
      const p2Create = await admin.req("/api/periode", {
        method: "POST",
        body: JSON.stringify({
          nama_periode: `ATA_E2E_${suffix}`,
          tgl_pembukaan: "2026-08-01",
          batas_pengajuan_konversi: "2026-09-15",
          tgl_penutupan: "2026-12-30",
          status_konversi: "buka",
          is_aktif: true,
          buat_pengumuman: false,
        }),
      });
      assert.equal(p2Create.status, 201);
      tempP2Id = p2Create.body.periode.id_periode;

      const blockedAturan2 = await newMhs.req("/api/konversi");
      assert.equal(blockedAturan2.status, 200);
      assert.equal(blockedAturan2.body.gate.reason_code, "magang_sebelumnya_belum_tuntas");

      const postAturan2 = await newMhs.req("/api/konversi", {
        method: "POST",
        body: makeKonversiFd(testMhsNpm, "E2E Tester", "PT Kedua Belum Tuntas"),
      });
      assert.equal(postAturan2.status, 400);

      // Restore initial period so logbook, laporan, and nilai_akhir tests run against Period 1
      const restoreP1 = await admin.req(`/api/periode/${initialPeriodeId}`, {
        method: "PATCH",
        body: JSON.stringify({ is_aktif: true, status_konversi: "buka" }),
      });
      assert.equal(restoreP1.status, 200);
    });

    // 5. Templates, Logbook & Laporan Akhir
    await test("Templates download, Logbook upload & Dosen review, Laporan Akhir UPSERT & signed upload", async () => {
      const t1 = await newMhs.req("/api/templates/logbook/download");
      assert.equal(t1.status, 200);
      assert.equal(t1.body.subarray(0, 5).toString("utf8"), "%PDF-");
      assert.ok(t1.body.length > 20000, `Expected redesigned logbook PDF > 20KB, got ${t1.body.length}`);
      assert.ok((t1.headers.get("cache-control") ?? "").includes("no-store"));

      const t1View = await newMhs.req("/api/templates/logbook/download?view=1");
      assert.equal(t1View.status, 200);
      assert.ok((t1View.headers.get("content-disposition") ?? "").startsWith("inline"));
      assert.equal(t1View.body.subarray(0, 5).toString("utf8"), "%PDF-");
      assert.ok(t1View.body.length > 20000);

      const t2 = await newMhs.req("/api/templates/laporan_akhir/download");
      assert.equal(t2.status, 200);
      assert.equal(t2.body.subarray(0, 5).toString("utf8"), "%PDF-");
      assert.ok(t2.body.length > 20000, `Expected redesigned laporan PDF > 20KB, got ${t2.body.length}`);

      // Non-PDF rejected
      const badLb = new FormData();
      badLb.append("periode_logbook", "Minggu 1");
      badLb.append(
        "file",
        new Blob(["hello"], { type: "text/plain" }),
        "notes.txt"
      );
      const badRes = await newMhs.req("/api/logbook", {
        method: "POST",
        body: badLb,
      });
      assert.equal(badRes.status, 400);

      // Valid PDF logbook
      const goodLb = new FormData();
      goodLb.append("periode_logbook", "Minggu 1-2 (Nov 2026)");
      goodLb.append("file", makeFakePdfBlob("Logbook"), "lb1.pdf");
      const lbRes = await newMhs.req("/api/logbook", {
        method: "POST",
        body: goodLb,
      });
      assert.equal(lbRes.status, 201);
      createdLogbookId = lbRes.body.item.id_logbook;

      const revLb = await dosen.req(`/api/logbook/${createdLogbookId}/review`, {
        method: "PATCH",
        body: JSON.stringify({ status: "disetujui", catatan: "Rapi dan jelas." }),
      });
      assert.equal(revLb.status, 200);
      assert.equal(revLb.body.item.status_db, "disetujui");

      // Laporan Akhir upload -> revision -> re-upload UPSERT -> approve + signed
      const lapFd1 = new FormData();
      lapFd1.append("judul_laporan", "Laporan E2E v1");
      lapFd1.append("file", makeFakePdfBlob("Lap v1"), "lap_v1.pdf");
      const lap1 = await newMhs.req("/api/laporan-akhir", {
        method: "POST",
        body: lapFd1,
      });
      assert.equal(lap1.status, 201);
      createdLaporanId = lap1.body.item.id_laporan;

      const revLap1 = await dosen.req(
        `/api/laporan-akhir/${createdLaporanId}/review`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: "revisi", catatan: "Perbaiki Bab 3." }),
        }
      );
      assert.equal(revLap1.status, 200);
      assert.equal(revLap1.body.item.status_db, "revisi");

      const lapFd2 = new FormData();
      lapFd2.append("judul_laporan", "Laporan E2E v2");
      lapFd2.append("file", makeFakePdfBlob("Lap v2"), "lap_v2.pdf");
      const lap2 = await newMhs.req("/api/laporan-akhir", {
        method: "POST",
        body: lapFd2,
      });
      assert.equal(lap2.status, 201);
      assert.equal(lap2.body.item.id_laporan, createdLaporanId);
      assert.equal(lap2.body.item.status_db, "menunggu_review");

      const revLap2 = await dosen.req(
        `/api/laporan-akhir/${createdLaporanId}/review`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: "disetujui", catatan: "Sudah mantap." }),
        }
      );
      assert.equal(revLap2.status, 200);
      assert.equal(revLap2.body.item.status_db, "disetujui");

      const signedFd = new FormData();
      signedFd.append("file", makeFakePdfBlob("Signed Lap"), "lap_signed.pdf");
      const signedRes = await dosen.req(
        `/api/laporan-akhir/${createdLaporanId}/signed`,
        { method: "POST", body: signedFd }
      );
      assert.equal(signedRes.status, 200);
      assert.ok(signedRes.body.item.file_signed);
    });

    // 6. Nilai Akhir E2E
    await test("Nilai Akhir draft -> submit with PDF -> Admin approve/koreksi -> dipublikasikan", async () => {
      const draftFd = new FormData();
      draftFd.append("action", "draft");
      draftFd.append("nama_perusahaan", "PT Telkom Indonesia");
      draftFd.append("nama_pembimbing_mitra", "Rina Kartika");
      draftFd.append("posisi_divisi", "Backend Developer");
      draftFd.append("periode_pelaksanaan", "Jul - Des 2026");
      draftFd.append("nilai_akhir", "85");
      const dRes = await newMhs.req("/api/nilai-akhir", {
        method: "POST",
        body: draftFd,
      });
      assert.equal(dRes.status, 201);
      assert.equal(dRes.body.status, "belum");

      const subFd = new FormData();
      subFd.append("action", "submit");
      subFd.append("nama_perusahaan", "PT Telkom Indonesia");
      subFd.append("nama_pembimbing_mitra", "Rina Kartika");
      subFd.append("posisi_divisi", "Backend Developer");
      subFd.append("periode_pelaksanaan", "Jul - Des 2026");
      subFd.append("nilai_akhir", "90");
      subFd.append("catatan_evaluasi", "Sangat baik.");
      subFd.append("files", makeFakePdfBlob("Sertifikat"), "sertifikat.pdf");
      const sRes = await newMhs.req("/api/nilai-akhir", {
        method: "POST",
        body: subFd,
      });
      assert.equal(sRes.status, 201);
      assert.equal(sRes.body.status, "menunggu");
      assert.equal(sRes.body.item.predikat, "A");

      const idNilai = sRes.body.item.id_nilai_akhir;
      const val = await admin.req(`/api/nilai-akhir/${idNilai}/validasi`, {
        method: "PATCH",
        body: JSON.stringify({
          keputusan: "disetujui",
          catatan: "Terverifikasi.",
          nilai_koreksi: 88,
        }),
      });
      assert.equal(val.status, 200);
      assert.equal(val.body.item.status_db, "dipublikasikan");
      assert.equal(val.body.item.predikat, "A");

      const docDl = await admin.req(
        `/api/nilai-akhir/dokumen/${val.body.item.dokumen[0].id_dokumen}/download`
      );
      assert.equal(docDl.status, 200);
      assert.equal(docDl.body.subarray(0, 5).toString("utf8"), "%PDF-");
    });

    // 7. Kelola Dosen, Pengumuman, Dashboards
    await test("Admin CRUD Dosen + deactivate blocks login/me + delete", async () => {
      const cr = await admin.req("/api/dosen", {
        method: "POST",
        body: JSON.stringify({
          nama: "Dr. E2E Dosen, M.Kom.",
          nip: `1990${suffix}001`,
          email: `${testDosenUsername}@gunadarma.ac.id`,
          username: testDosenUsername,
          password: "password123",
          status: "Aktif",
        }),
      });
      assert.equal(cr.status, 201);
      createdDosenId = cr.body.item.id_dosen;

      const loginOk = await tempDosen.req("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          identifier: testDosenUsername,
          password: "password123",
        }),
      });
      assert.equal(loginOk.status, 200);

      const deact = await admin.req(`/api/dosen/${createdDosenId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "Nonaktif" }),
      });
      assert.equal(deact.status, 200);

      const meBlocked = await tempDosen.req("/api/auth/me");
      assert.equal(meBlocked.status, 401);

      const del = await admin.req(`/api/dosen/${createdDosenId}`, {
        method: "DELETE",
      });
      assert.equal(del.status, 200);
      createdDosenId = null;
    });

    await test("Admin CRUD Pengumuman & Dashboards & Rekapitulasi", async () => {
      const cr = await admin.req("/api/pengumuman", {
        method: "POST",
        body: JSON.stringify({
          judul: "E2E Test Pengumuman",
          kategori: "umum",
          prioritas: "penting",
          ringkasan: "Ringkasan E2E",
          isi: "Isi detail E2E",
        }),
      });
      assert.equal(cr.status, 201);
      createdPengumumanId = cr.body.id_pengumuman;

      const upd = await admin.req(`/api/pengumuman/${createdPengumumanId}`, {
        method: "PUT",
        body: JSON.stringify({ judul: "E2E Test Pengumuman Updated" }),
      });
      assert.equal(upd.status, 200);

      const del = await admin.req(`/api/pengumuman/${createdPengumumanId}`, {
        method: "DELETE",
      });
      assert.equal(del.status, 200);
      createdPengumumanId = null;

      const admDash = await admin.req("/api/dashboard/admin");
      assert.equal(admDash.status, 200);
      assert.ok(typeof admDash.body.summary.antrean === "number");

      const rekap = await admin.req("/api/admin/rekapitulasi");
      assert.equal(rekap.status, 200);
      assert.ok(rekap.body.items.length >= 1);

      const dsnDash = await dosen.req("/api/dashboard/dosen");
      assert.equal(dsnDash.status, 200);
      assert.ok(dsnDash.body.summary.total_bimbingan >= 1);

      const bimb = await dosen.req("/api/dosen/bimbingan");
      assert.equal(bimb.status, 200);
      assert.ok(bimb.body.items.length >= 1);

      const mhsDash = await newMhs.req("/api/dashboard/mahasiswa");
      assert.equal(mhsDash.status, 200);
      assert.equal(mhsDash.body.summary.surat.total, 2);
      assert.equal(mhsDash.body.summary.surat.disetujui, 1);
      assert.equal(mhsDash.body.summary.konversi.total, 1);
      assert.equal(mhsDash.body.summary.konversi.dikonversi, 1);
      assert.ok(mhsDash.body.summary.konversi.total_sks_dikonversi >= 1);
      assert.ok(mhsDash.body.summary.logbook.total >= 1);
      assert.equal(mhsDash.body.summary.laporan.exists, true);
      assert.equal(mhsDash.body.summary.nilai.status, "dipublikasikan");
      assert.equal(mhsDash.body.summary.tahap_magang.length, 6);
      assert.ok(mhsDash.body.summary.next_action?.href);

      const mhsDashDenied = await admin.req("/api/dashboard/mahasiswa");
      assert.equal(mhsDashDenied.status, 403);
    });

    await test("Profile immutability (403 on edit Nama/NPM), photo upload/get/delete, and password change", async () => {
      const reEdit = await newMhs.req("/api/mahasiswa/identitas", {
        method: "POST",
        body: JSON.stringify({ nama: "Nama Berubah", npm: "10199999" }),
      });
      assert.equal(reEdit.status, 403);

      const prof = await newMhs.req("/api/profile");
      assert.equal(prof.status, 200);
      assert.equal(prof.body.profile.nama_lengkap, "E2E Tester");
      assert.equal(prof.body.profile.npm, testMhsNpm);

      const pngBuf = fs.readFileSync(
        path.resolve(process.cwd(), "backend", "storage", "ttd", "kaprodi.png")
      );
      const photoFd = new FormData();
      photoFd.append("file", new Blob([pngBuf], { type: "image/png" }), "avatar.png");
      const upPhoto = await newMhs.req("/api/profile/photo", {
        method: "POST",
        body: photoFd,
      });
      assert.equal(upPhoto.status, 200);
      assert.ok(upPhoto.body.foto_profil);

      const getPhoto = await newMhs.req("/api/profile/photo");
      assert.equal(getPhoto.status, 200);

      const meAfterPhoto = await newMhs.req("/api/auth/me");
      assert.equal(meAfterPhoto.status, 200);
      assert.ok(meAfterPhoto.body.user.foto_profil);

      const delPhoto = await newMhs.req("/api/profile/photo", {
        method: "DELETE",
      });
      assert.equal(delPhoto.status, 200);
      assert.equal(delPhoto.body.foto_profil, null);

      const badPass = await newMhs.req("/api/profile/password", {
        method: "PATCH",
        body: JSON.stringify({
          password_lama: "salah123",
          password_baru: "baru1234",
          konfirmasi_password: "baru1234",
        }),
      });
      assert.equal(badPass.status, 400);

      const okPass = await newMhs.req("/api/profile/password", {
        method: "PATCH",
        body: JSON.stringify({
          password_lama: "pass123",
          password_baru: "baru1234",
          konfirmasi_password: "baru1234",
        }),
      });
      assert.equal(okPass.status, 200);

      const oldLogin = await new Client("oldPass").req("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier: testMhsUsername, password: "pass123" }),
      });
      assert.equal(oldLogin.status, 401);

      const newLogin = await new Client("newPass").req("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier: testMhsUsername, password: "baru1234" }),
      });
      assert.equal(newLogin.status, 200);
    });

    await test("Multi-period scheduling: Admin close/open toggle, Opsi X academic re-confirmation, 2nd internship approval & max 2 quota", async () => {
      assert.ok(tempP2Id && initialPeriodeId);

      // 1. Admin switches active period back to Period 2 with status_konversi = 'tutup'
      const p2Closed = await admin.req(`/api/periode/${tempP2Id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_aktif: true, status_konversi: "tutup" }),
      });
      assert.equal(p2Closed.status, 200);
      assert.equal(p2Closed.body.periode.konversi_terbuka, false);

      const closedGate = await newMhs.req("/api/konversi");
      assert.equal(closedGate.status, 200);
      assert.equal(closedGate.body.gate.reason_code, "periode_tutup");

      const blockedClosed = await newMhs.req("/api/konversi", {
        method: "POST",
        body: makeKonversiFd(testMhsNpm, "E2E Tester", "PT Periode Tutup"),
      });
      assert.equal(blockedClosed.status, 400);

      // 2. Admin opens Period 2 -> Opsi X requires student to re-confirm academic data
      const p2Open = await admin.req(`/api/periode/${tempP2Id}`, {
        method: "PATCH",
        body: JSON.stringify({ status_konversi: "buka" }),
      });
      assert.equal(p2Open.status, 200);
      assert.equal(p2Open.body.periode.konversi_terbuka, true);

      const gateOpsiX = await newMhs.req("/api/konversi");
      assert.equal(gateOpsiX.status, 200);
      assert.equal(gateOpsiX.body.syarat.perlu_konfirmasi_periode, true);
      assert.equal(gateOpsiX.body.gate.reason_code, "perlu_konfirmasi_akademik");

      const blockedOpsiX = await newMhs.req("/api/konversi", {
        method: "POST",
        body: makeKonversiFd(testMhsNpm, "E2E Tester", "PT Belum Konfirmasi"),
      });
      assert.equal(blockedOpsiX.status, 400);

      // 3. Student confirms updated academic data (Semester 8) -> gate opens
      const confirmAkad = await newMhs.req("/api/mahasiswa/akademik", {
        method: "PUT",
        body: JSON.stringify({
          ipk: 3.78,
          semester: 8,
          sedang_cuti: false,
          memiliki_nilai_e: false,
        }),
      });
      assert.equal(confirmAkad.status, 200);
      assert.equal(confirmAkad.body.syarat.perlu_konfirmasi_periode, false);

      const gateReady = await newMhs.req("/api/konversi");
      assert.equal(gateReady.status, 200);
      assert.equal(gateReady.body.gate.can_submit, true);

      // 4. Student submits 2nd conversion in Period 2 -> 201
      const sub2 = await newMhs.req("/api/konversi", {
        method: "POST",
        body: makeKonversiFd(testMhsNpm, "E2E Tester", "PT Magang Periode Kedua"),
      });
      assert.equal(sub2.status, 201);
      const konv2Id = sub2.body.item.id_konversi;
      assert.equal(sub2.body.item.id_periode, tempP2Id);

      // Duplicate submission in same active period is blocked
      const dupSamePeriod = await newMhs.req("/api/konversi", {
        method: "POST",
        body: makeKonversiFd(testMhsNpm, "E2E Tester", "PT Duplikat"),
      });
      assert.equal(dupSamePeriod.status, 400);

      // 5. Admin verifies academic & approves 2nd conversion -> jumlah_magang_terpakai = 2
      const ver2 = await admin.req(`/api/konversi/${konv2Id}/verifikasi-akademik`, {
        method: "PATCH",
        body: JSON.stringify({ keputusan: "terverifikasi" }),
      });
      assert.equal(ver2.status, 200);

      const dosenList = await admin.req("/api/dosen");
      const hendra = dosenList.body.items.find((d) => d.username === "hendra");
      const appFd2 = new FormData();
      appFd2.append("keputusan", "dikonversi");
      appFd2.append("id_dosen", String(hendra.id_dosen));
      appFd2.append("nomor_surat", "SK. No.93/DIKTI/Kep/1997");
      appFd2.append("matkul", JSON.stringify(["AK011224", "AK011326"]));

      const app2 = await admin.req(`/api/konversi/${konv2Id}/tinjau`, {
        method: "PATCH",
        body: appFd2,
      });
      assert.equal(app2.status, 200);
      assert.equal(app2.body.item.akademik.jumlah_magang_terpakai, 2);

      // 6. Opening Period 3 triggers kuota_habis (2/2)
      const p3Create = await admin.req("/api/periode", {
        method: "POST",
        body: JSON.stringify({
          nama_periode: `PTA_E2E_3_${suffix}`,
          tgl_pembukaan: "2027-01-05",
          batas_pengajuan_konversi: "2027-02-20",
          tgl_penutupan: "2027-06-30",
          status_konversi: "buka",
          is_aktif: true,
          buat_pengumuman: false,
        }),
      });
      assert.equal(p3Create.status, 201);
      tempP3Id = p3Create.body.periode.id_periode;

      const gateQuotaFull = await newMhs.req("/api/konversi");
      assert.equal(gateQuotaFull.status, 200);
      assert.equal(gateQuotaFull.body.gate.reason_code, "kuota_habis");

      const blockedQuota = await newMhs.req("/api/konversi", {
        method: "POST",
        body: makeKonversiFd(testMhsNpm, "E2E Tester", "PT Melebihi Kuota"),
      });
      assert.equal(blockedQuota.status, 400);

      // Admin guards: cannot delete active period or period with submissions
      const delActiveErr = await admin.req(`/api/periode/${tempP3Id}`, { method: "DELETE" });
      assert.equal(delActiveErr.status, 400);
      const delUsedErr = await admin.req(`/api/periode/${tempP2Id}`, { method: "DELETE" });
      assert.equal(delUsedErr.status, 400);

      // Restore initial period & delete unused Period 3
      await admin.req(`/api/periode/${initialPeriodeId}`, {
        method: "PATCH",
        body: JSON.stringify({ is_aktif: true, status_konversi: "buka" }),
      });
      const delP3Ok = await admin.req(`/api/periode/${tempP3Id}`, { method: "DELETE" });
      assert.equal(delP3Ok.status, 200);
      tempP3Id = null;
    });

    console.log(`\nALL ${passed} E2E API TESTS PASSED!`);
  } finally {
    // Clean up test data so database remains cleanly seeded
    try {
      if (initialPeriodeId) {
        await pool.query(
          `UPDATE periode_magang SET is_aktif = (id_periode = $1), status_konversi = CASE WHEN id_periode = $1 THEN 'buka' ELSE status_konversi END`,
          [initialPeriodeId]
        );
      }
      if (createdPengumumanId) {
        await pool.query(`DELETE FROM pengumuman WHERE id_pengumuman = $1`, [
          createdPengumumanId,
        ]);
      }
      if (createdDosenId) {
        await pool.query(
          `DELETE FROM users WHERE username = $1`,
          [testDosenUsername]
        );
      }
      await pool.query(`DELETE FROM users WHERE username = $1`, [
        testMhsUsername,
      ]);
      const toDelete = [tempP2Id, tempP3Id].filter(Boolean);
      if (toDelete.length > 0) {
        await pool.query(`DELETE FROM periode_magang WHERE id_periode = ANY($1::int[])`, [
          toDelete,
        ]);
      }
    } catch (cleanupErr) {
      console.error("Cleanup error:", cleanupErr);
    }
    await pool.end();
  }
}

main().catch((err) => {
  console.error("\nTEST SUITE FAILED:", err);
  process.exit(1);
});
