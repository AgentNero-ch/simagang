import { query } from "../db/pool";
import { fmtDateID } from "../config/constants";
import { AppError } from "../middleware/errors";
import { pengumumanSchema } from "../validators/schemas";

const CAT_LABEL: Record<string, string> = {
  umum: "Umum",
  akademik: "Akademik",
  magang: "Magang",
  konversi: "Konversi",
  administrasi: "Administrasi",
};

export async function listPengumuman(filters?: {
  kategori?: string;
  q?: string;
  includeInactive?: boolean;
}) {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (!filters?.includeInactive) {
    conditions.push("p.is_aktif = TRUE");
  }
  if (filters?.kategori && filters.kategori.toLowerCase() !== "semua") {
    params.push(filters.kategori.toLowerCase());
    conditions.push(`p.kategori = $${params.length}`);
  }
  if (filters?.q?.trim()) {
    params.push(`%${filters.q.trim().toLowerCase()}%`);
    conditions.push(
      `(LOWER(p.judul) LIKE $${params.length} OR LOWER(p.ringkasan) LIKE $${params.length} OR LOWER(p.kategori) LIKE $${params.length})`
    );
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const { rows } = await query<{
    id_pengumuman: number;
    judul: string;
    kategori: string;
    prioritas: string;
    tgl_terbit: string;
    batas_waktu: string | null;
    layanan_terkait: string | null;
    ringkasan: string;
    isi: string;
    is_aktif: boolean;
  }>(
    `SELECT p.id_pengumuman, p.judul, p.kategori, p.prioritas, p.tgl_terbit,
            p.batas_waktu, p.layanan_terkait, p.ringkasan, p.isi, p.is_aktif
     FROM pengumuman p
     ${where}
     ORDER BY (p.prioritas = 'penting') DESC, p.tgl_terbit DESC, p.id_pengumuman DESC`,
    params
  );

  return rows.map((r) => ({
    id: r.id_pengumuman,
    id_pengumuman: r.id_pengumuman,
    category: CAT_LABEL[r.kategori] ?? r.kategori,
    kategori: r.kategori,
    title: r.judul,
    judul: r.judul,
    excerpt: r.ringkasan || r.judul,
    ringkasan: r.ringkasan,
    content: r.isi ? r.isi.split(/\n{2,}|\r\n\r\n/).filter(Boolean) : [r.ringkasan || r.judul],
    isi: r.isi,
    date: fmtDateID(r.tgl_terbit, true),
    tanggal: fmtDateID(r.tgl_terbit, false),
    tgl_terbit: r.tgl_terbit,
    batas: r.batas_waktu ? `Batas : ${fmtDateID(r.batas_waktu, true)}` : "",
    batas_waktu: r.batas_waktu,
    layanan_terkait: r.layanan_terkait,
    important: r.prioritas === "penting",
    pin: r.prioritas === "penting",
    prioritas: r.prioritas,
    is_aktif: r.is_aktif,
  }));
}

export async function createPengumuman(idAdmin: number, rawInput: unknown) {
  const input = pengumumanSchema.parse(rawInput);
  const { rows } = await query<{ id_pengumuman: number }>(
    `INSERT INTO pengumuman
     (id_admin, judul, kategori, prioritas, tgl_terbit, batas_waktu, layanan_terkait, ringkasan, isi, is_aktif)
     VALUES ($1, $2, $3, $4, COALESCE($5::date, CURRENT_DATE), $6::date, $7, $8, $9, TRUE)
     RETURNING id_pengumuman`,
    [
      idAdmin,
      input.judul,
      input.kategori,
      input.prioritas,
      input.tgl_terbit || null,
      input.batas_waktu || null,
      input.layanan_terkait && input.layanan_terkait !== "Tidak ada tautan layanan"
        ? input.layanan_terkait
        : null,
      input.ringkasan || input.judul,
      input.isi || input.ringkasan || input.judul,
    ]
  );
  return rows[0];
}

export async function updatePengumuman(id: number, rawInput: unknown) {
  const input = pengumumanSchema.partial().parse(rawInput);
  const { rows } = await query(
    `UPDATE pengumuman
     SET judul = COALESCE($1, judul),
         kategori = COALESCE($2, kategori),
         prioritas = COALESCE($3, prioritas),
         tgl_terbit = COALESCE($4::date, tgl_terbit),
         batas_waktu = $5::date,
         layanan_terkait = $6,
         ringkasan = COALESCE($7, ringkasan),
         isi = COALESCE($8, isi),
         is_aktif = COALESCE($9, is_aktif)
     WHERE id_pengumuman = $10
     RETURNING id_pengumuman`,
    [
      input.judul ?? null,
      input.kategori ?? null,
      input.prioritas ?? null,
      input.tgl_terbit || null,
      input.batas_waktu !== undefined ? input.batas_waktu || null : null,
      input.layanan_terkait !== undefined
        ? input.layanan_terkait && input.layanan_terkait !== "Tidak ada tautan layanan"
          ? input.layanan_terkait
          : null
        : null,
      input.ringkasan ?? null,
      input.isi ?? null,
      input.is_aktif ?? null,
      id,
    ]
  );
  if (!rows[0]) throw new AppError(404, "Pengumuman tidak ditemukan.");
  return rows[0];
}

export async function deletePengumuman(id: number) {
  const { rowCount } = await query(
    `DELETE FROM pengumuman WHERE id_pengumuman = $1`,
    [id]
  );
  if (!rowCount) throw new AppError(404, "Pengumuman tidak ditemukan.");
  return { deleted: true };
}
