import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/backend/middleware/auth";
import { handleApiError } from "@/backend/middleware/errors";
import { parsePositiveInt } from "@/backend/middleware/http";
import { validasiSurat } from "@/backend/services/surat.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole(req, ["admin"]);
    const { id } = await context.params;
    const sid = parsePositiveInt(id, "ID surat");
    const body = await req.json();
    const item = await validasiSurat(user, sid, body);
    return NextResponse.json({ ok: true, item });
  } catch (err) {
    return handleApiError(err);
  }
}
