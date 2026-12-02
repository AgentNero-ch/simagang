import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/backend/middleware/auth";
import { AppError, handleApiError } from "@/backend/middleware/errors";
import { createLogbook, listLogbooks } from "@/backend/services/logbook.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await requireRole(req, ["mahasiswa", "admin", "dosen_pendamping"]);
    const status = new URL(req.url).searchParams.get("status") ?? undefined;
    const items = await listLogbooks(user, status);
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole(req, ["mahasiswa"]);
    const fd = await req.formData();
    const periode = String(fd.get("periode_logbook") ?? fd.get("judul") ?? "");
    const file = fd.get("file");
    if (!(file instanceof File)) {
      throw new AppError(400, "Berkas PDF logbook wajib diunggah.");
    }
    const item = await createLogbook(user, periode, file);
    return NextResponse.json({ ok: true, item }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
