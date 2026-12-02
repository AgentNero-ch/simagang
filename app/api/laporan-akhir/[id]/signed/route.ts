import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/backend/middleware/auth";
import { AppError, handleApiError } from "@/backend/middleware/errors";
import { parsePositiveInt } from "@/backend/middleware/http";
import { uploadSignedLaporanAkhir } from "@/backend/services/laporan.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole(req, ["dosen_pendamping"]);
    const { id } = await context.params;
    const lid = parsePositiveInt(id, "ID laporan");
    const fd = await req.formData();
    const file = fd.get("file");
    if (!(file instanceof File)) {
      throw new AppError(400, "Berkas laporan bertandatangan wajib diunggah.");
    }
    const item = await uploadSignedLaporanAkhir(user, lid, file);
    return NextResponse.json({ ok: true, item });
  } catch (err) {
    return handleApiError(err);
  }
}
