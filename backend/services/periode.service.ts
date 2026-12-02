// Manajemen periode magang & jadwal buka-tutup konversi SKS
import { query, withTransaction } from "../db/pool";
import { fmtDateID } from "../config/constants";
import { AppError } from "../middleware/errors";
import { periodeSchema, periodeUpdateSchema } from "../validators/schemas";

export type StatusKonversiMode = "otomatis" | "buka" | "tutup";

export type PeriodeDbRow = {
  id_periode: number;
  nama_periode: string;
  tgl_pembukaan: string | Date;
  tgl_penutupan: string | Date;
  batas_pengajuan_konversi: string | Date;
  is_aktif: boolean;
  status_konversi: StatusKonversiMode;
  jumlah_konversi?: number;
  jumlah_surat?: number;
};

export type PeriodeInfo = {
  id_periode: number;
  nama_periode: string;
  tgl_pembukaan: string;
  tgl_penutupan: string;
  batas_pengajuan_konversi: string;
  tgl_pembukaan_fmt: string;
  tgl_penutupan_fmt: string;
  batas_pengajuan_konversi_fmt: string;
  is_aktif: boolean;
  status_konversi: StatusKonversiMode;
  sisa_hari_konversi: number;
  konversi_terbuka: boolean;
  alasan_konversi_tutup: string | null;
  jumlah_konversi?: number;
  jumlah_surat?: number;
};

function toIsoDate(v: string | Date): string {
  if (v instanceof Date) {
    const y = v.getFullYear();
    const m = String(v.getMonth() + 1).padStart(2, "0");
    const d = String(v.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  return String(v).slice(0, 10);
}

function todayJakartaIso(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(
    new Date()
  );
}

function parseUtcDayMs(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

function diffDays(targetIso: string, baseIso: string): number {
  return Math.round(
    (parseUtcDayMs(targetIso) - parseUtcDayMs(baseIso)) / (1000 * 60 * 60 * 24)
  );
}

function enrichPeriode(row: PeriodeDbRow): PeriodeInfo {
  const startIso = toIsoDate(row.tgl_pembukaan);
  const endIso = toIsoDate(row.tgl_penutupan);
  const batasIso = toIsoDate(row.batas_pengajuan_konversi);
  const todayIso = todayJakartaIso();

  const tgl_pembukaan_fmt = fmtDateID(startIso, true);
  const tgl_penutupan_fmt = fmtDateID(endIso, true);
  const batas_pengajuan_konversi_fmt = fmtDateID(batasIso, true);
  const sisa_hari_konversi = diffDays(batasIso, todayIso);
  const mode = (row.status_konversi ?? "otomatis") as StatusKonversiMode;

  let konversi_terbuka = true;
  let alasan_konversi_tutup: string | null = null;

  if (mode === "buka") {
    konversi_terbuka = true;
  } else if (mode === "tutup") {
    konversi_terbuka = false;
    alasan_konversi_tutup = `Pengajuan konversi untuk periode ${row.nama_periode} sedang ditutup oleh Admin.`;
  } else {
    if (todayIso < startIso) {
      konversi_terbuka = false;
      alasan_konversi_tutup = `Pengajuan konversi periode ${row.nama_periode} belum dibuka. Pembukaan dijadwalkan pada ${tgl_pembukaan_fmt}.`;
    } else if (todayIso > batasIso) {
      konversi_terbuka = false;
      alasan_konversi_tutup = `Batas pengajuan konversi periode ${row.nama_periode} telah berakhir pada ${batas_pengajuan_konversi_fmt}.`;
    }
  }

  return {
    id_periode: Number(row.id_periode),
    nama_periode: String(row.nama_periode),
    tgl_pembukaan: startIso,
    tgl_penutupan: endIso,
    batas_pengajuan_konversi: batasIso,
    tgl_pembukaan_fmt,
    tgl_penutupan_fmt,
    batas_pengajuan_konversi_fmt,
    is_aktif: Boolean(row.is_aktif),
    status_konversi: mode,
    sisa_hari_konversi,
    konversi_terbuka,
    alasan_konversi_tutup,
    ...(row.jumlah_konversi !== undefined
      ? { jumlah_konversi: Number(row.jumlah_konversi) }
      : {}),
    ...(row.jumlah_surat !== undefined
      ? { jumlah_surat: Number(row.jumlah_surat) }
      : {}),
  };
}

function validatePeriodeDates(
  startIso: string,
  endIso: string,
  batasIso: string
) {
  if (batasIso < startIso) {
    throw new AppError(
      400,
      "Batas pengajuan konversi tidak boleh lebih awal dari tanggal pembukaan."
    );
  }
  if (endIso < startIso) {
    throw new AppError(
      400,
      "Tanggal penutupan periode tidak boleh lebih awal dari tanggal pembukaan."
    );
  }
}

export async function getActivePeriode(): Promise<PeriodeInfo | null> {
  const { rows } = await query<PeriodeDbRow>(
    `SELECT id_periode, nama_periode, tgl_pembukaan, tgl_penutupan,
            batas_pengajuan_konversi, is_aktif, status_konversi
     FROM periode_magang
     ORDER BY is_aktif DESC, id_periode DESC
     LIMIT 1`
  );
  const p = rows[0];
  return p ? enrichPeriode(p) : null;
}

export async function listPeriodes(): Promise<PeriodeInfo[]> {
  const { rows } = await query<PeriodeDbRow>(
    `SELECT pm.id_periode, pm.nama_periode, pm.tgl_pembukaan, pm.tgl_penutupan,
            pm.batas_pengajuan_konversi, pm.is_aktif, pm.status_konversi,
            (SELECT COUNT(*)::int FROM pengajuan_konversi pk WHERE pk.id_periode = pm.id_periode) AS jumlah_konversi,
            (SELECT COUNT(*)::int FROM pengajuan_surat ps WHERE ps.id_periode = pm.id_periode) AS jumlah_surat
     FROM periode_magang pm
     ORDER BY pm.is_aktif DESC, pm.id_periode DESC`
  );
  return rows.map(enrichPeriode);
}

export async function upsertPeriode(idAdmin: number, rawInput: unknown) {
  const input = periodeSchema.parse(rawInput);
  validatePeriodeDates(
    input.tgl_pembukaan,
    input.tgl_penutupan,
    input.batas_pengajuan_konversi
  );

  const row = await withTransaction(async (client) => {
    if (input.is_aktif) {
      await client.query(`UPDATE periode_magang SET is_aktif = FALSE`);
    }

    const { rows } = await client.query<PeriodeDbRow>(
      `INSERT INTO periode_magang
       (nama_periode, tgl_pembukaan, tgl_penutupan, batas_pengajuan_konversi, is_aktif, status_konversi, id_admin)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id_periode, nama_periode, tgl_pembukaan, tgl_penutupan,
                 batas_pengajuan_konversi, is_aktif, status_konversi`,
      [
        input.nama_periode,
        input.tgl_pembukaan,
        input.tgl_penutupan,
        input.batas_pengajuan_konversi,
        input.is_aktif,
        input.status_konversi,
        idAdmin,
      ]
    );
    const created = rows[0];

    if (input.buat_pengumuman) {
      const openFmt = fmtDateID(input.tgl_pembukaan, true);
      const batasFmt = fmtDateID(input.batas_pengajuan_konversi, true);
      await client.query(
        `INSERT INTO pengumuman
         (id_admin, judul, kategori, prioritas, tgl_terbit, batas_waktu, layanan_terkait, ringkasan, isi, is_aktif)
         VALUES ($1, $2, 'konversi', 'penting', CURRENT_DATE, $3, 'Konversi Magang', $4, $5, TRUE)`,
        [
          idAdmin,
          `Pembukaan Pengajuan Konversi Magang ${input.nama_periode}`,
          input.batas_pengajuan_konversi,
          `Pengajuan konversi SKS magang untuk periode ${input.nama_periode} dibuka mulai ${openFmt} hingga ${batasFmt}.`,
          `Diberitahukan kepada seluruh mahasiswa Program Studi Sistem Informasi bahwa pengajuan konversi magang periode ${input.nama_periode} telah dibuka.\n\nJadwal pengajuan berlangsung mulai ${openFmt} sampai batas akhir ${batasFmt}.\n\nPastikan Anda telah mengkonfirmasi data kelayakan akademik terbaru (IPK, semester berjalan, status cuti, dan nilai E), menyelesaikan tahap Nilai Akhir pada magang sebelumnya (jika mengulang/magang ke-2), serta menyiapkan KRS semester berjalan dalam format PDF.`,
        ]
      );
    }

    return created;
  });

  return enrichPeriode(row);
}

export async function updatePeriode(
  idAdmin: number,
  idPeriode: number,
  rawInput: unknown
) {
  const input = periodeUpdateSchema.parse(rawInput);

  const curRes = await query<PeriodeDbRow>(
    `SELECT id_periode, nama_periode, tgl_pembukaan, tgl_penutupan,
            batas_pengajuan_konversi, is_aktif, status_konversi
     FROM periode_magang WHERE id_periode = $1`,
    [idPeriode]
  );
  const existing = curRes.rows[0];
  if (!existing) {
    throw new AppError(404, "Periode magang tidak ditemukan.");
  }

  const nextNama = input.nama_periode ?? existing.nama_periode;
  const nextStart = input.tgl_pembukaan ?? toIsoDate(existing.tgl_pembukaan);
  const nextEnd = input.tgl_penutupan ?? toIsoDate(existing.tgl_penutupan);
  const nextBatas =
    input.batas_pengajuan_konversi ?? toIsoDate(existing.batas_pengajuan_konversi);
  const nextStatus = input.status_konversi ?? existing.status_konversi;
  const nextAktif =
    input.is_aktif !== undefined ? input.is_aktif : existing.is_aktif;

  validatePeriodeDates(nextStart, nextEnd, nextBatas);

  const updated = await withTransaction(async (client) => {
    if (input.is_aktif === false && existing.is_aktif) {
      const other = await client.query<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM periode_magang WHERE id_periode <> $1 AND is_aktif = TRUE`,
        [idPeriode]
      );
      if ((other.rows[0]?.cnt ?? 0) === 0) {
        throw new AppError(
          400,
          "Minimal harus ada satu periode yang aktif. Aktifkan periode lain terlebih dahulu."
        );
      }
    }

    if (input.is_aktif === true) {
      await client.query(
        `UPDATE periode_magang SET is_aktif = FALSE WHERE id_periode <> $1`,
        [idPeriode]
      );
    }

    const { rows } = await client.query<PeriodeDbRow>(
      `UPDATE periode_magang
       SET nama_periode = $1,
           tgl_pembukaan = $2,
           tgl_penutupan = $3,
           batas_pengajuan_konversi = $4,
           is_aktif = $5,
           status_konversi = $6,
           id_admin = $7
       WHERE id_periode = $8
       RETURNING id_periode, nama_periode, tgl_pembukaan, tgl_penutupan,
                 batas_pengajuan_konversi, is_aktif, status_konversi`,
      [
        nextNama,
        nextStart,
        nextEnd,
        nextBatas,
        nextAktif,
        nextStatus,
        idAdmin,
        idPeriode,
      ]
    );
    return rows[0];
  });

  return enrichPeriode(updated);
}

export async function deletePeriode(idPeriode: number) {
  const curRes = await query<PeriodeDbRow>(
    `SELECT id_periode, is_aktif FROM periode_magang WHERE id_periode = $1`,
    [idPeriode]
  );
  const existing = curRes.rows[0];
  if (!existing) {
    throw new AppError(404, "Periode magang tidak ditemukan.");
  }
  if (existing.is_aktif) {
    throw new AppError(
      400,
      "Tidak dapat menghapus periode yang sedang aktif. Aktifkan periode lain terlebih dahulu."
    );
  }

  const refRes = await query<{ konv_cnt: number; surat_cnt: number }>(
    `SELECT
       (SELECT COUNT(*)::int FROM pengajuan_konversi WHERE id_periode = $1) AS konv_cnt,
       (SELECT COUNT(*)::int FROM pengajuan_surat WHERE id_periode = $1) AS surat_cnt`,
    [idPeriode]
  );
  const counts = refRes.rows[0];
  if ((counts?.konv_cnt ?? 0) > 0 || (counts?.surat_cnt ?? 0) > 0) {
    throw new AppError(
      400,
      "Periode tidak dapat dihapus karena sudah memiliki data pengajuan mahasiswa."
    );
  }

  await query(`DELETE FROM periode_magang WHERE id_periode = $1`, [idPeriode]);
  return { deleted: true };
}
