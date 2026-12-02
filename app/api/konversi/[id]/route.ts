import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/backend/middleware/auth";
import { handleApiError } from "@/backend/middleware/errors";
import { parsePositiveInt } from "@/backend/middleware/http";
import { getKonversiDetail } from "@/backend/services/konversi.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole(req, ["mahasiswa", "admin"]);
    const { id } = await context.params;
    const kid = parsePositiveInt(id, "ID konversi");
    const item = await getKonversiDetail(user, kid);
    return NextResponse.json({ item });
  } catch (err) {
    return handleApiError(err);
  }
}
