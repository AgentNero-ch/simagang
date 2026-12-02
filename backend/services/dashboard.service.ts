import { fmtDateID } from "../config/constants";
import { query } from "../db/pool";
import { AppError } from "../middleware/errors";
import { getActivePeriode } from "./periode.service";

export async function getAdminDashboardSummary() {
  const [countsRes, pengumumanRes] = await Promise.all([
    query<{
      surat_menunggu: number;
      konversi_proses: number;
      nilai_belum: number;
    }>(`
      SELECT
        (SELECT COUNT(*)::int FROM pengajuan_surat WHERE status = 'menunggu') AS surat_menunggu,
        (SELECT COUNT(*)::int FROM pengajuan_konversi WHERE status = 'diproses') AS konversi_proses,
        (SELECT COUNT(*)::int FROM pengajuan_konversi pk
         LEFT JOIN nilai_akhir na ON na.id_konversi = pk.id_konversi
         WHERE pk.status = 'dikonversi' AND (na.id_nilai_akhir IS NULL OR na.status = 'draft')) AS nilai_belum
    `),
    query<{ total: number }>(
      `SELECT COUNT(*)::int AS total FROM pengumuman WHERE is_aktif = TRUE`
    ),
  ]);

  const rekap = await getAdminRekapitulasi();
  const c = countsRes.rows[0];

  return {
    suratMenunggu: c.surat_menunggu,
    konversiProses: c.konversi_proses,
    nilaiBelum: c.nilai_belum,
    pengumumanAktif: pengumumanRes.rows[0].total,
    antrean: c.surat_menunggu + c.konversi_proses + c.nilai_belum,
    mahasiswaSelesai: rekap.filter((r) => r.status === "selesai").length,
    mahasiswaDitolak: rekap.filter((r) => r.status === "ditolak").length,
    mahasiswaProses: rekap.filter((r) => r.status === "proses").length,
    totalMahasiswa: rekap.length,
  };
}

export async function getAdminRekapitulasi(statusFilter?: string, idPeriode?: number) {
  const params: unknown[] = [];
  let periodeJoinFilter = "";
  if (idPeriode) {
    params.push(idPeriode);
    periodeJoinFilter = `AND id_periode = $${params.length}`;
  }

  const { rows } = await query<{
    id_mahasiswa: number;
    nama_lengkap: string;
    npm: string;
    surat_status: string | null;
    konversi_status: string | null;
    nilai_status: string | null;
  }>(
    `SELECT m.id_mahasiswa, u.nama_lengkap, m.npm,
            (SELECT ps.status FROM pengajuan_surat ps
             WHERE ps.id_mahasiswa = m.id_mahasiswa ${periodeJoinFilter}
             ORDER BY ps.tgl_pengajuan DESC LIMIT 1) AS surat_status,
            (SELECT pk.status FROM pengajuan_konversi pk
             WHERE pk.id_mahasiswa = m.id_mahasiswa ${periodeJoinFilter}
             ORDER BY pk.tgl_pengajuan DESC LIMIT 1) AS konversi_status,
            (SELECT na.status FROM nilai_akhir na
             JOIN pengajuan_konversi pk ON pk.id_konversi = na.id_konversi
             WHERE pk.id_mahasiswa = m.id_mahasiswa ${periodeJoinFilter}
             ORDER BY pk.tgl_pengajuan DESC LIMIT 1) AS nilai_status
     FROM mahasiswa m
     JOIN users u ON u.id_user = m.id_user
     ORDER BY u.nama_lengkap ASC`,
    params
  );

  const suratLabel = (s: string | null) =>
    s === "disetujui"
      ? "Disetujui"
      : s === "ditolak"
      ? "Ditolak"
      : s === "menunggu"
      ? "Menunggu"
      : s === "perlu_perbaikan"
      ? "Perlu perbaikan"
      : "Belum Mengajukan";

  const konvLabel = (s: string | null) =>
    s === "dikonversi"
      ? "Dikonversi"
      : s === "ditolak"
      ? "Ditolak"
      : s === "diproses"
      ? "Diproses"
      : "Belum Diproses";

  const nilaiLabel = (s: string | null) =>
    s && s !== "draft" ? "Selesai" : "Belum Input";

  const mapped = rows
    .filter((r) => r.surat_status || r.konversi_status || r.nilai_status)
    .map((r) => {
      const surat = suratLabel(r.surat_status);
      const konversi = konvLabel(r.konversi_status);
      const nilai = nilaiLabel(r.nilai_status);

      let status: "selesai" | "ditolak" | "proses" = "proses";
      if (surat === "Ditolak" || konversi === "Ditolak") {
        status = "ditolak";
      } else if (konversi === "Dikonversi" && nilai === "Selesai") {
        status = "selesai";
      }

      return {
        id_mahasiswa: r.id_mahasiswa,
        nama: r.nama_lengkap,
        npm: r.npm,
        surat,
        konversi,
        nilai,
        status,
      };
    });

  if (statusFilter && ["selesai", "ditolak", "proses"].includes(statusFilter)) {
    return mapped.filter((m) => m.status === statusFilter);
  }
  return mapped;
}

export async function getDosenDashboardSummary(idDosen: number) {
  const { rows } = await query<{
    total_bimbingan: number;
    logbook_menunggu: number;
    laporan_menunggu: number;
  }>(
    `SELECT
       (SELECT COUNT(*)::int FROM penugasan_dosen WHERE id_dosen = $1) AS total_bimbingan,
       (SELECT COUNT(*)::int FROM logbook lb
        JOIN penugasan_dosen pd ON pd.id_konversi = lb.id_konversi
        WHERE pd.id_dosen = $1 AND lb.status = 'menunggu_review') AS logbook_menunggu,
       (SELECT COUNT(*)::int FROM laporan_akhir la
        JOIN penugasan_dosen pd ON pd.id_konversi = la.id_konversi
        WHERE pd.id_dosen = $1 AND la.status = 'menunggu_review') AS laporan_menunggu`,
    [idDosen]
  );

  return rows[0] ?? { total_bimbingan: 0, logbook_menunggu: 0, laporan_menunggu: 0 };
}

type TahapStatus = "selesai" | "proses" | "revisi" | "belum";

export async function getMahasiswaDashboardSummary(idMahasiswa: number) {
  const [profilRes, suratStatsRes, suratListRes, konvStatsRes, konvListRes, pengumumanRes, activePeriode] =
    await Promise.all([
      query<{
        nama_lengkap: string;
        email: string;
        foto_profil: string | null;
        npm: string;
        kelas: string | null;
        ipk: string | number | null;
        semester: number | null;
        sedang_cuti: boolean | null;
        memiliki_nilai_e: boolean | null;
        jumlah_magang_terpakai: number | null;
        is_filled: boolean | null;
        status_verifikasi: string | null;
        catatan_admin: string | null;
      }>(
        `SELECT u.nama_lengkap, u.email, u.foto_profil, m.npm, m.kelas,
                da.ipk, da.semester, da.sedang_cuti, da.memiliki_nilai_e, da.jumlah_magang_terpakai,
                da.is_filled, da.status_verifikasi, da.catatan_admin
         FROM mahasiswa m
         JOIN users u ON u.id_user = m.id_user
         LEFT JOIN data_akademik da ON da.id_mahasiswa = m.id_mahasiswa
         WHERE m.id_mahasiswa = $1`,
        [idMahasiswa]
      ),
      query<{
        total: number;
        disetujui: number;
        menunggu: number;
        perlu_perbaikan: number;
        ditolak: number;
      }>(
        `SELECT
           COUNT(*)::int AS total,
           COUNT(*) FILTER (WHERE status = 'disetujui')::int AS disetujui,
           COUNT(*) FILTER (WHERE status = 'menunggu')::int AS menunggu,
           COUNT(*) FILTER (WHERE status = 'perlu_perbaikan')::int AS perlu_perbaikan,
           COUNT(*) FILTER (WHERE status = 'ditolak')::int AS ditolak
         FROM pengajuan_surat
         WHERE id_mahasiswa = $1`,
        [idMahasiswa]
      ),
      query<{
        id_pengajuan_surat: number;
        nama_perusahaan: string;
        posisi_magang: string;
        durasi_magang: number;
        status: string;
        nomor_surat: string | null;
        tgl_pengajuan: string;
        file_surat: string | null;
        alasan_penolakan: string | null;
      }>(
        `SELECT id_pengajuan_surat, nama_perusahaan, posisi_magang, durasi_magang,
                status, nomor_surat, tgl_pengajuan, file_surat, alasan_penolakan
         FROM pengajuan_surat
         WHERE id_mahasiswa = $1
         ORDER BY tgl_pengajuan DESC, id_pengajuan_surat DESC
         LIMIT 4`,
        [idMahasiswa]
      ),
      query<{
        total: number;
        dikonversi: number;
        diproses: number;
        ditolak: number;
      }>(
        `SELECT
           COUNT(*)::int AS total,
           COUNT(*) FILTER (WHERE status = 'dikonversi')::int AS dikonversi,
           COUNT(*) FILTER (WHERE status = 'diproses')::int AS diproses,
           COUNT(*) FILTER (WHERE status = 'ditolak')::int AS ditolak
         FROM pengajuan_konversi
         WHERE id_mahasiswa = $1`,
        [idMahasiswa]
      ),
      query<{
        id_konversi: number;
        id_periode: number;
        nama_mitra: string;
        posisi_magang: string;
        durasi_program: string;
        status: string;
        nomor_surat: string | null;
        tgl_pengajuan: string;
        alasan_penolakan: string | null;
        file_surat_konversi: string | null;
        file_surat_konversi_ttd: string | null;
        total_sks: number;
        dosen_nama: string | null;
        dosen_nip: string | null;
      }>(
        `SELECT pk.id_konversi, pk.id_periode, pk.nama_mitra, pk.posisi_magang, pk.durasi_program,
                pk.status, pk.nomor_surat, pk.tgl_pengajuan, pk.alasan_penolakan,
                pk.file_surat_konversi, pk.file_surat_konversi_ttd,
                COALESCE((SELECT SUM(dk.sks)::int FROM detail_konversi dk WHERE dk.id_konversi = pk.id_konversi), 0) AS total_sks,
                du.nama_lengkap AS dosen_nama, dp.nip AS dosen_nip
         FROM pengajuan_konversi pk
         LEFT JOIN penugasan_dosen pd ON pd.id_konversi = pk.id_konversi
         LEFT JOIN dosen_pendamping dp ON dp.id_dosen = pd.id_dosen
         LEFT JOIN users du ON du.id_user = dp.id_user
         WHERE pk.id_mahasiswa = $1
         ORDER BY pk.tgl_pengajuan DESC, pk.id_konversi DESC
         LIMIT 4`,
        [idMahasiswa]
      ),
      query<{
        id_pengumuman: number;
        judul: string;
        kategori: string;
        prioritas: string;
        tgl_terbit: string;
        batas_waktu: string | null;
        ringkasan: string;
      }>(
        `SELECT id_pengumuman, judul, kategori, prioritas, tgl_terbit, batas_waktu, ringkasan
         FROM pengumuman
         WHERE is_aktif = TRUE
         ORDER BY (prioritas = 'penting') DESC, tgl_terbit DESC, id_pengumuman DESC
         LIMIT 3`
      ),
      getActivePeriode(),
    ]);

  const prof = profilRes.rows[0];
  if (!prof) {
    throw new AppError(404, "Profil mahasiswa tidak ditemukan.");
  }

  const ipk = Number(prof.ipk ?? 3.5);
  const semester = Number(prof.semester ?? 5);
  const sedang_cuti = Boolean(prof.sedang_cuti);
  const memiliki_nilai_e = Boolean(prof.memiliki_nilai_e);
  const jumlah_magang_terpakai = Number(prof.jumlah_magang_terpakai ?? 0);
  const is_filled = Boolean(prof.is_filled);
  const status_verifikasi = (prof.status_verifikasi ?? (is_filled ? "menunggu_verifikasi" : "belum_diisi")) as
    | "belum_diisi"
    | "menunggu_verifikasi"
    | "terverifikasi"
    | "revisi"
    | "ditolak";
  const catatan_admin = prof.catatan_admin ?? null;
  const maks_kuota = 2;
  const sisa_kuota = Math.max(0, maks_kuota - jumlah_magang_terpakai);

  const alasan_tidak_eligible: string[] = [];
  if (!is_filled) {
    alasan_tidak_eligible.push("Data kelayakan akademik belum diisi.");
  } else {
    if (semester < 5) alasan_tidak_eligible.push("Semester minimal adalah semester 5.");
    if (ipk < 3.0) alasan_tidak_eligible.push("IPK minimal untuk konversi magang adalah 3.00.");
    if (sedang_cuti) alasan_tidak_eligible.push("Mahasiswa tidak boleh sedang dalam status cuti akademik.");
    if (memiliki_nilai_e) alasan_tidak_eligible.push("Terdapat nilai E pada transkrip nilai.");
    if (jumlah_magang_terpakai >= maks_kuota) alasan_tidak_eligible.push("Kuota maksimal 2 kali konversi magang telah habis.");
    if (status_verifikasi === "ditolak") alasan_tidak_eligible.push("Data akademik ditolak saat verifikasi Admin.");
  }

  const suratStats = suratStatsRes.rows[0] ?? {
    total: 0,
    disetujui: 0,
    menunggu: 0,
    perlu_perbaikan: 0,
    ditolak: 0,
  };
  const konvStats = konvStatsRes.rows[0] ?? {
    total: 0,
    dikonversi: 0,
    diproses: 0,
    ditolak: 0,
  };

  // Prefer latest approved/pending konversi in active period, else latest approved/overall
  const aktifRow =
    (activePeriode
      ? konvListRes.rows.find(
          (r) =>
            Number(r.id_periode) === activePeriode.id_periode &&
            (r.status === "dikonversi" || r.status === "diproses")
        )
      : null) ??
    konvListRes.rows.find((r) => r.status === "dikonversi") ??
    konvListRes.rows[0] ??
    null;

  let matkul: { kode_mk: string | null; nama_mk: string; sks: number }[] = [];
  let logbook = {
    total: 0,
    disetujui: 0,
    menunggu_review: 0,
    revisi: 0,
    last_upload_fmt: null as string | null,
  };
  let laporan = {
    exists: false,
    judul_laporan: null as string | null,
    status: null as string | null,
    has_signed: false,
    catatan_revisi: null as string | null,
    tgl_unggah_fmt: null as string | null,
  };
  let nilai = {
    exists: false,
    status: null as string | null,
    nilai_akhir: null as number | null,
    nilai_koreksi: null as number | null,
    predikat: null as string | null,
    tgl_publikasi_fmt: null as string | null,
    catatan_admin: null as string | null,
  };

  if (aktifRow) {
    const [mkRes, lbRes, lapRes, nilaiRes] = await Promise.all([
      query<{ kode_mk: string | null; nama_mk: string; sks: number }>(
        `SELECT kode_mk, nama_mk, sks FROM detail_konversi WHERE id_konversi = $1 ORDER BY id_detail ASC`,
        [aktifRow.id_konversi]
      ),
      query<{
        total: number;
        disetujui: number;
        menunggu_review: number;
        revisi: number;
        last_upload: string | null;
      }>(
        `SELECT
           COUNT(*)::int AS total,
           COUNT(*) FILTER (WHERE status = 'disetujui')::int AS disetujui,
           COUNT(*) FILTER (WHERE status = 'menunggu_review')::int AS menunggu_review,
           COUNT(*) FILTER (WHERE status = 'revisi')::int AS revisi,
           MAX(tgl_unggah) AS last_upload
         FROM logbook
         WHERE id_konversi = $1`,
        [aktifRow.id_konversi]
      ),
      query<{
        judul_laporan: string;
        status: string;
        file_signed: string | null;
        catatan_revisi: string | null;
        tgl_unggah: string;
      }>(
        `SELECT judul_laporan, status, file_signed, catatan_revisi, tgl_unggah
         FROM laporan_akhir
         WHERE id_konversi = $1
         LIMIT 1`,
        [aktifRow.id_konversi]
      ),
      query<{
        status: string;
        nilai_akhir: string | number;
        nilai_koreksi: string | number | null;
        predikat: string | null;
        tgl_publikasi: string | null;
        catatan_admin: string | null;
      }>(
        `SELECT status, nilai_akhir, nilai_koreksi, predikat, tgl_publikasi, catatan_admin
         FROM nilai_akhir
         WHERE id_konversi = $1
         LIMIT 1`,
        [aktifRow.id_konversi]
      ),
    ]);

    matkul = mkRes.rows;
    const lbRow = lbRes.rows[0];
    if (lbRow) {
      logbook = {
        total: lbRow.total,
        disetujui: lbRow.disetujui,
        menunggu_review: lbRow.menunggu_review,
        revisi: lbRow.revisi,
        last_upload_fmt: lbRow.last_upload ? fmtDateID(lbRow.last_upload, true) : null,
      };
    }

    const lapRow = lapRes.rows[0];
    if (lapRow) {
      laporan = {
        exists: true,
        judul_laporan: lapRow.judul_laporan,
        status: lapRow.status,
        has_signed: Boolean(lapRow.file_signed),
        catatan_revisi: lapRow.catatan_revisi,
        tgl_unggah_fmt: fmtDateID(lapRow.tgl_unggah, true),
      };
    }

    const nRow = nilaiRes.rows[0];
    if (nRow) {
      nilai = {
        exists: true,
        status: nRow.status,
        nilai_akhir: Number(nRow.nilai_akhir),
        nilai_koreksi: nRow.nilai_koreksi !== null ? Number(nRow.nilai_koreksi) : null,
        predikat: nRow.predikat,
        tgl_publikasi_fmt: nRow.tgl_publikasi ? fmtDateID(nRow.tgl_publikasi, true) : null,
        catatan_admin: nRow.catatan_admin,
      };
    }
  }

  const total_sks_dikonversi = matkul.reduce((sum, m) => sum + Number(m.sks), 0);

  const sisa_hari_konversi: number | null = activePeriode
    ? activePeriode.sisa_hari_konversi
    : null;

  const tahap_magang: {
    key: string;
    label: string;
    status: TahapStatus;
    detail: string;
    href: string;
  }[] = [
    {
      key: "surat",
      label: "Surat Rekomendasi",
      status:
        suratStats.disetujui > 0
          ? "selesai"
          : suratStats.perlu_perbaikan > 0 || (suratStats.total > 0 && suratStats.ditolak === suratStats.total)
          ? "revisi"
          : suratStats.menunggu > 0
          ? "proses"
          : "belum",
      detail:
        suratStats.disetujui > 0
          ? `${suratStats.disetujui} terbit`
          : suratStats.perlu_perbaikan > 0
          ? "Perlu perbaikan"
          : suratStats.menunggu > 0
          ? `${suratStats.menunggu} menunggu`
          : "Belum diajukan",
      href: "/mahasiswa/surat-rekomendasi",
    },
    {
      key: "konversi",
      label: "Konversi SKS",
      status:
        aktifRow?.status === "dikonversi"
          ? "selesai"
          : aktifRow?.status === "ditolak"
          ? "revisi"
          : aktifRow?.status === "diproses"
          ? "proses"
          : "belum",
      detail:
        aktifRow?.status === "dikonversi"
          ? `${total_sks_dikonversi} SKS diakui`
          : aktifRow?.status === "ditolak"
          ? "Ditolak"
          : aktifRow?.status === "diproses"
          ? "Ditinjau admin"
          : "Belum diajukan",
      href: "/mahasiswa/konversi",
    },
    {
      key: "surat_ttd",
      label: "Surat Konversi TTD",
      status: aktifRow?.file_surat_konversi_ttd
        ? "selesai"
        : aktifRow?.status === "dikonversi"
        ? "proses"
        : "belum",
      detail: aktifRow?.file_surat_konversi_ttd
        ? "Sudah diunggah"
        : aktifRow?.status === "dikonversi"
        ? "Perlu diunggah"
        : "Menunggu konversi",
      href: "/mahasiswa/konversi",
    },
    {
      key: "logbook",
      label: "Logbook Bimbingan",
      status:
        logbook.disetujui > 0 && logbook.revisi === 0
          ? "selesai"
          : logbook.revisi > 0
          ? "revisi"
          : logbook.total > 0
          ? "proses"
          : "belum",
      detail:
        logbook.revisi > 0
          ? `${logbook.revisi} perlu revisi`
          : logbook.disetujui > 0
          ? `${logbook.disetujui} disetujui`
          : logbook.total > 0
          ? `${logbook.total} menunggu review`
          : "Belum diisi",
      href: "/mahasiswa/logbook",
    },
    {
      key: "laporan",
      label: "Laporan Akhir",
      status:
        laporan.status === "disetujui" && laporan.has_signed
          ? "selesai"
          : laporan.status === "revisi"
          ? "revisi"
          : laporan.exists
          ? "proses"
          : "belum",
      detail:
        laporan.status === "disetujui" && laporan.has_signed
          ? "Disetujui & TTD"
          : laporan.status === "disetujui"
          ? "Unggah versi TTD"
          : laporan.status === "revisi"
          ? "Perlu revisi"
          : laporan.exists
          ? "Menunggu review"
          : "Belum diunggah",
      href: "/mahasiswa/laporan-akhir",
    },
    {
      key: "nilai",
      label: "Nilai Akhir",
      status:
        nilai.status === "dipublikasikan" || nilai.status === "disetujui"
          ? "selesai"
          : nilai.status === "revisi"
          ? "revisi"
          : nilai.exists
          ? "proses"
          : "belum",
      detail:
        nilai.status === "dipublikasikan" || nilai.status === "disetujui"
          ? `Predikat ${nilai.predikat ?? "-"}`
          : nilai.status === "revisi"
          ? "Perlu revisi"
          : nilai.status === "menunggu_verifikasi"
          ? "Diverifikasi admin"
          : nilai.exists
          ? "Draft tersimpan"
          : "Belum diinput",
      href: "/mahasiswa/nilai-akhir",
    },
  ];

  type NextAction = {
    title: string;
    description: string;
    ctaLabel: string;
    href: string;
    tone: "info" | "warning" | "success";
  };

  let next_action: NextAction;
  if (status_verifikasi === "revisi") {
    next_action = {
      title: "Revisi Data Kelayakan Akademik",
      description:
        catatan_admin ||
        "Admin meminta perbaikan data akademik (IPK/Semester/Cuti/Nilai E) sebelum konversi disetujui.",
      ctaLabel: "Perbaiki Data Akademik",
      href: "/mahasiswa/konversi",
      tone: "warning",
    };
  } else if (suratStats.perlu_perbaikan > 0) {
    next_action = {
      title: "Perbaiki Pengajuan Surat Rekomendasi",
      description: "Ada pengajuan surat yang memerlukan perbaikan sebelum diterbitkan admin.",
      ctaLabel: "Lihat Surat",
      href: "/mahasiswa/surat-rekomendasi",
      tone: "warning",
    };
  } else if (logbook.revisi > 0) {
    next_action = {
      title: "Perbaiki Catatan Logbook",
      description: `${logbook.revisi} entri logbook meminta revisi dari dosen pendamping.`,
      ctaLabel: "Buka Logbook",
      href: "/mahasiswa/logbook",
      tone: "warning",
    };
  } else if (laporan.status === "revisi") {
    next_action = {
      title: "Revisi Laporan Akhir Magang",
      description: "Dosen pendamping memberikan catatan revisi pada laporan akhir Anda.",
      ctaLabel: "Perbaiki Laporan",
      href: "/mahasiswa/laporan-akhir",
      tone: "warning",
    };
  } else if (nilai.status === "revisi") {
    next_action = {
      title: "Perbaiki Input Nilai Akhir",
      description: "Admin meminta penyesuaian data atau berkas nilai akhir dari mitra.",
      ctaLabel: "Cek Nilai Akhir",
      href: "/mahasiswa/nilai-akhir",
      tone: "warning",
    };
  } else if (aktifRow?.status === "ditolak") {
    next_action = {
      title: "Ajukan Ulang Konversi Magang",
      description: "Pengajuan konversi terakhir ditolak. Periksa alasan lalu kirim pengajuan baru.",
      ctaLabel: "Buka Konversi",
      href: "/mahasiswa/konversi",
      tone: "warning",
    };
  } else if (suratStats.total === 0) {
    next_action = {
      title: "Mulai dari Surat Rekomendasi",
      description: "Ajukan surat rekomendasi resmi prodi ke perusahaan tujuan magang Anda.",
      ctaLabel: "Ajukan Surat",
      href: "/mahasiswa/surat-rekomendasi",
      tone: "info",
    };
  } else if (suratStats.disetujui === 0 && suratStats.menunggu > 0) {
    next_action = {
      title: "Menunggu Verifikasi Surat Rekomendasi",
      description: "Pengajuan surat Anda sedang diperiksa admin prodi untuk diterbitkan.",
      ctaLabel: "Pantau Status",
      href: "/mahasiswa/surat-rekomendasi",
      tone: "info",
    };
  } else if (!aktifRow) {
    next_action = {
      title: "Ajukan Konversi SKS Magang",
      description: "Unggah KRS semester berjalan dan lengkapi aktivitas magang untuk konversi SKS.",
      ctaLabel: "Ajukan Konversi",
      href: "/mahasiswa/konversi",
      tone: "info",
    };
  } else if (aktifRow.status === "diproses") {
    next_action = {
      title: "Pengajuan Konversi Sedang Ditinjau",
      description: "Admin prodi sedang memverifikasi mata kuliah konversi dan dosen pendamping Anda.",
      ctaLabel: "Lihat Konversi",
      href: "/mahasiswa/konversi",
      tone: "info",
    };
  } else if (aktifRow.status === "dikonversi" && !aktifRow.file_surat_konversi_ttd) {
    next_action = {
      title: "Unggah Surat Konversi Bertanda Tangan",
      description: "Unduh surat hasil konversi, tandatangani, lalu unggah kembali PDF bertanda tangan.",
      ctaLabel: "Unggah Surat TTD",
      href: "/mahasiswa/konversi",
      tone: "info",
    };
  } else if (logbook.total === 0) {
    next_action = {
      title: "Mulai Unggah Logbook Magang",
      description: "Catat aktivitas magang Anda sesuai template dan unggah PDF logbook ke sistem.",
      ctaLabel: "Kelola Logbook",
      href: "/mahasiswa/logbook",
      tone: "info",
    };
  } else if (!laporan.exists) {
    next_action = {
      title: "Unggah Laporan Akhir Magang",
      description: "Unggah draf laporan akhir magang untuk direview oleh dosen pendamping.",
      ctaLabel: "Unggah Laporan",
      href: "/mahasiswa/laporan-akhir",
      tone: "info",
    };
  } else if (laporan.status === "disetujui" && !laporan.has_signed) {
    next_action = {
      title: "Unggah Laporan Akhir Bertanda Tangan",
      description: "Laporan akhir sudah disetujui dosen. Lengkapi berkas pengesahan bertanda tangan.",
      ctaLabel: "Unggah Berkas TTD",
      href: "/mahasiswa/laporan-akhir",
      tone: "info",
    };
  } else if (!nilai.exists || nilai.status === "draft") {
    next_action = {
      title: "Input & Ajukan Nilai Akhir Magang",
      description: "Lengkapi nilai pembimbing mitra dan sertifikat penyelesaian magang Anda.",
      ctaLabel: "Input Nilai Akhir",
      href: "/mahasiswa/nilai-akhir",
      tone: "info",
    };
  } else if (nilai.status === "menunggu_verifikasi") {
    next_action = {
      title: "Menunggu Verifikasi Nilai Akhir",
      description: "Pengajuan nilai akhir sedang diverifikasi admin sebelum dipublikasikan.",
      ctaLabel: "Pantau Nilai",
      href: "/mahasiswa/nilai-akhir",
      tone: "info",
    };
  } else if (
    activePeriode?.konversi_terbuka &&
    (!aktifRow || Number(aktifRow.id_periode) !== activePeriode.id_periode) &&
    sisa_kuota > 0
  ) {
    next_action = {
      title: `Periode Baru ${activePeriode.nama_periode} Telah Dibuka`,
      description: `Magang sebelumnya sudah tuntas dinilai dan kuota magang Anda masih tersisa ${sisa_kuota} kali. Konfirmasi data akademik terbaru untuk mengajukan konversi ke-2.`,
      ctaLabel: "Ajukan Konversi Ke-2",
      href: "/mahasiswa/konversi",
      tone: "info",
    };
  } else {
    next_action = {
      title: "Seluruh Tahapan Magang Telah Selesai!",
      description: "Selamat, seluruh proses magang hingga publikasi nilai akhir telah tuntas.",
      ctaLabel: "Lihat Nilai Akhir",
      href: "/mahasiswa/nilai-akhir",
      tone: "success",
    };
  }

  return {
    profil: {
      nama_lengkap: prof.nama_lengkap,
      npm: prof.npm,
      kelas: prof.kelas,
      email: prof.email,
      foto_profil: prof.foto_profil,
    },
    akademik: {
      ipk,
      semester,
      sedang_cuti,
      memiliki_nilai_e,
      jumlah_magang_terpakai,
      maks_kuota,
      sisa_kuota,
      is_filled,
      status_verifikasi,
      catatan_admin,
      eligible_konversi: alasan_tidak_eligible.length === 0,
      alasan_tidak_eligible,
    },
    periode: activePeriode
      ? {
          id_periode: activePeriode.id_periode,
          nama_periode: activePeriode.nama_periode,
          tgl_pembukaan_fmt: activePeriode.tgl_pembukaan_fmt,
          tgl_penutupan_fmt: activePeriode.tgl_penutupan_fmt,
          batas_pengajuan_konversi_fmt: activePeriode.batas_pengajuan_konversi_fmt,
          batas_pengajuan_konversi: activePeriode.batas_pengajuan_konversi,
          is_aktif: activePeriode.is_aktif,
          status_konversi: activePeriode.status_konversi,
          konversi_terbuka: activePeriode.konversi_terbuka,
          alasan_konversi_tutup: activePeriode.alasan_konversi_tutup,
          sisa_hari_konversi,
        }
      : null,
    surat: {
      ...suratStats,
      terbaru: suratListRes.rows.map((r) => ({
        id_pengajuan_surat: r.id_pengajuan_surat,
        nama_perusahaan: r.nama_perusahaan,
        posisi_magang: r.posisi_magang,
        durasi_magang: r.durasi_magang,
        status: r.status,
        nomor_surat: r.nomor_surat,
        tgl_pengajuan_fmt: fmtDateID(r.tgl_pengajuan, true),
        has_file: Boolean(r.file_surat),
        alasan_penolakan: r.alasan_penolakan,
      })),
    },
    konversi: {
      ...konvStats,
      total_sks_dikonversi,
      terbaru: konvListRes.rows.map((r) => ({
        id_konversi: r.id_konversi,
        nama_mitra: r.nama_mitra,
        posisi_magang: r.posisi_magang,
        durasi_program: r.durasi_program,
        status: r.status,
        nomor_surat: r.nomor_surat,
        tgl_pengajuan_fmt: fmtDateID(r.tgl_pengajuan, true),
        total_sks: Number(r.total_sks ?? 0),
        has_surat: Boolean(r.file_surat_konversi),
        has_surat_ttd: Boolean(r.file_surat_konversi_ttd),
      })),
      aktif: aktifRow
        ? {
            id_konversi: aktifRow.id_konversi,
            nama_mitra: aktifRow.nama_mitra,
            posisi_magang: aktifRow.posisi_magang,
            durasi_program: aktifRow.durasi_program,
            status: aktifRow.status,
            nomor_surat: aktifRow.nomor_surat,
            tgl_pengajuan_fmt: fmtDateID(aktifRow.tgl_pengajuan, true),
            alasan_penolakan: aktifRow.alasan_penolakan,
            has_surat: Boolean(aktifRow.file_surat_konversi),
            has_surat_ttd: Boolean(aktifRow.file_surat_konversi_ttd),
            dosen_nama: aktifRow.dosen_nama,
            dosen_nip: aktifRow.dosen_nip,
            matkul,
          }
        : null,
    },
    logbook,
    laporan,
    nilai,
    pengumuman: pengumumanRes.rows.map((p) => ({
      id_pengumuman: p.id_pengumuman,
      judul: p.judul,
      kategori: p.kategori,
      prioritas: p.prioritas,
      tgl_terbit_fmt: fmtDateID(p.tgl_terbit, true),
      batas_waktu_fmt: p.batas_waktu ? fmtDateID(p.batas_waktu, true) : null,
      ringkasan: p.ringkasan,
    })),
    tahap_magang,
    next_action,
  };
}
