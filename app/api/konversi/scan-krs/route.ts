import { NextRequest, NextResponse } from "next/server";
import { MAX_FILE_BYTES_5MB } from "@/backend/config/constants";
import { query } from "@/backend/db/pool";
import { requireRole } from "@/backend/middleware/auth";
import { AppError, handleApiError } from "@/backend/middleware/errors";
import {
  parseKrsPdfBuffer,
  validateKrsMatchesAcademic,
  validateKrsOwnership,
} from "@/backend/services/krs.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole(req, ["mahasiswa"]);
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File) || file.size === 0) {
      throw new AppError(400, "File PDF KRS wajib dipilih.");
    }
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      throw new AppError(400, "File KRS harus berformat PDF.");
    }
    if (file.size > MAX_FILE_BYTES_5MB) {
      throw new AppError(400, "Ukuran file KRS maksimal 5 MB.");
    }

    const kelasRaw = formData.get("kelas");
    const semesterRaw = formData.get("semester");
    const expectedKelas =
      typeof kelasRaw === "string" && kelasRaw.trim()
        ? kelasRaw.trim()
        : user.kelas ?? null;

    let expectedSemester: number | null = null;
    if (typeof semesterRaw === "string" && semesterRaw.trim()) {
      const parsedSem = Number(semesterRaw.replace(/\D/g, ""));
      if (Number.isFinite(parsedSem) && parsedSem > 0) {
        expectedSemester = parsedSem;
      }
    }
    if (expectedSemester === null && user.id_mahasiswa) {
      const akRes = await query<{ semester: number; is_filled: boolean }>(
        `SELECT semester, is_filled FROM data_akademik WHERE id_mahasiswa = $1`,
        [user.id_mahasiswa]
      );
      if (akRes.rows[0]?.is_filled) {
        expectedSemester = Number(akRes.rows[0].semester);
      }
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const parsed = parseKrsPdfBuffer(buffer);
    validateKrsOwnership(parsed, user.npm);
    validateKrsMatchesAcademic(parsed, {
      kelas: expectedKelas,
      semester: expectedSemester,
    });

    return NextResponse.json({ ok: true, krs: parsed });
  } catch (err) {
    return handleApiError(err);
  }
}
