import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/backend/middleware/auth";
import { handleApiError } from "@/backend/middleware/errors";
import { parsePositiveInt } from "@/backend/middleware/http";
import { reviewLaporanAkhir } from "@/backend/services/laporan.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole(req, ["dosen_pendamping"]);
    const { id } = await context.params;
    const lid = parsePositiveInt(id, "ID laporan");
    const body = await req.json();
    const item = await reviewLaporanAkhir(user, lid, body);
    return NextResponse.json({ ok: true, item });
  } catch (err) {
    return handleApiError(err);
  }
}
