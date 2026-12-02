import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/backend/middleware/auth";
import { handleApiError } from "@/backend/middleware/errors";
import { getAdminRekapitulasi } from "@/backend/services/dashboard.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await requireRole(req, ["admin"]);
    const sp = new URL(req.url).searchParams;
    const status = sp.get("status") ?? undefined;
    const periodeParam = sp.get("periode");
    const idPeriode = periodeParam ? Number(periodeParam) : undefined;
    const items = await getAdminRekapitulasi(
      status,
      idPeriode && Number.isInteger(idPeriode) ? idPeriode : undefined
    );
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}
