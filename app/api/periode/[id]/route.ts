import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/backend/middleware/auth";
import { AppError, handleApiError } from "@/backend/middleware/errors";
import { parsePositiveInt } from "@/backend/middleware/http";
import {
  deletePeriode,
  updatePeriode,
} from "@/backend/services/periode.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole(req, ["admin"]);
    if (!user.id_admin) {
      throw new AppError(403, "Profil admin tidak ditemukan.");
    }
    const { id } = await context.params;
    const pid = parsePositiveInt(id, "ID periode");
    const body = await req.json();
    const periode = await updatePeriode(user.id_admin, pid, body);
    return NextResponse.json({ ok: true, periode });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireRole(req, ["admin"]);
    const { id } = await context.params;
    const pid = parsePositiveInt(id, "ID periode");
    const result = await deletePeriode(pid);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return handleApiError(err);
  }
}
