import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/backend/middleware/auth";
import { AppError, handleApiError } from "@/backend/middleware/errors";
import { getDosenDashboardSummary } from "@/backend/services/dashboard.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await requireRole(req, ["dosen_pendamping"]);
    if (!user.id_dosen) {
      throw new AppError(403, "Profil dosen pendamping tidak ditemukan.");
    }
    const summary = await getDosenDashboardSummary(user.id_dosen);
    return NextResponse.json({ summary });
  } catch (err) {
    return handleApiError(err);
  }
}
