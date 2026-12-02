import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/backend/middleware/auth";
import { AppError, handleApiError } from "@/backend/middleware/errors";
import { parsePositiveInt } from "@/backend/middleware/http";
import { uploadSuratKonversiTtd } from "@/backend/services/konversi.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole(req, ["mahasiswa"]);
    const { id } = await context.params;
    const kid = parsePositiveInt(id, "ID konversi");
    const fd = await req.formData();
    const file = fd.get("file");
    if (!(file instanceof File)) {
      throw new AppError(400, "Berkas PDF surat konversi bertanda tangan wajib diunggah.");
    }
    const item = await uploadSuratKonversiTtd(user, kid, file);
    return NextResponse.json({ ok: true, item });
  } catch (err) {
    return handleApiError(err);
  }
}
