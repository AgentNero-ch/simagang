import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/backend/middleware/auth";
import { handleApiError } from "@/backend/middleware/errors";
import { parsePositiveInt } from "@/backend/middleware/http";
import { getLaporanAkhirById } from "@/backend/services/laporan.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole(req, ["mahasiswa", "admin", "dosen_pendamping"]);
    const { id } = await context.params;
    const lid = parsePositiveInt(id, "ID laporan");
    const item = await getLaporanAkhirById(user, lid);
    return NextResponse.json({ item });
  } catch (err) {
    return handleApiError(err);
  }
}
