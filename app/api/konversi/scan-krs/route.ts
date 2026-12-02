import { NextRequest, NextResponse } from "next/server";
import { MAX_FILE_BYTES_5MB } from "@/backend/config/constants";
import { requireRole } from "@/backend/middleware/auth";
import { AppError, handleApiError } from "@/backend/middleware/errors";
import { parseKrsPdfBuffer, validateKrsOwnership } from "@/backend/services/krs.service";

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

    const buffer = Buffer.from(await file.arrayBuffer());
    const parsed = parseKrsPdfBuffer(buffer);
    validateKrsOwnership(parsed, user.npm);

    return NextResponse.json({ ok: true, krs: parsed });
  } catch (err) {
    return handleApiError(err);
  }
}
