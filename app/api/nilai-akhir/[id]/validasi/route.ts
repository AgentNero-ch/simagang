import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/backend/middleware/auth";
import { handleApiError } from "@/backend/middleware/errors";
import { parsePositiveInt } from "@/backend/middleware/http";
import { validasiNilaiAdmin } from "@/backend/services/nilai.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole(req, ["admin"]);
    const { id } = await context.params;
    const nid = parsePositiveInt(id, "ID nilai akhir");
    const body = await req.json();
    const item = await validasiNilaiAdmin(user, nid, body);
    return NextResponse.json({ ok: true, item });
  } catch (err) {
    return handleApiError(err);
  }
}
