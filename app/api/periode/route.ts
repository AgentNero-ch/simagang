import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/backend/middleware/auth";
import { AppError, handleApiError } from "@/backend/middleware/errors";
import {
  getActivePeriode,
  listPeriodes,
  upsertPeriode,
} from "@/backend/services/periode.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [periode, items] = await Promise.all([
      getActivePeriode(),
      listPeriodes(),
    ]);
    return NextResponse.json({ periode, items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole(req, ["admin"]);
    if (!user.id_admin) throw new AppError(403, "Profil admin tidak ditemukan.");
    const body = await req.json();
    const periode = await upsertPeriode(user.id_admin, body);
    return NextResponse.json({ ok: true, periode }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
