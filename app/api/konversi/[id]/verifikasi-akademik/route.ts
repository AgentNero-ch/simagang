import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/backend/middleware/auth";
import { AppError, handleApiError } from "@/backend/middleware/errors";
import { verifikasiAkademikKonversi } from "@/backend/services/konversi.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireRole(req, ["admin"]);
    const { id } = await context.params;
    const kid = Number(id);
    if (!Number.isInteger(kid) || kid <= 0) {
      throw new AppError(400, "ID konversi tidak valid.");
    }
    const body = await req.json();
    const res = await verifikasiAkademikKonversi(admin, kid, body);
    return NextResponse.json({ ok: true, ...res });
  } catch (err) {
    return handleApiError(err);
  }
}
