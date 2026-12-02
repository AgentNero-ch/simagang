import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/backend/middleware/auth";
import { AppError, handleApiError } from "@/backend/middleware/errors";
import { getMahasiswaDashboardSummary } from "@/backend/services/dashboard.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await requireRole(req, ["mahasiswa"]);
    if (!user.id_mahasiswa) {
      throw new AppError(403, "Profil mahasiswa belum lengkap.");
    }
    const summary = await getMahasiswaDashboardSummary(user.id_mahasiswa);
    return NextResponse.json({ summary });
  } catch (err) {
    return handleApiError(err);
  }
}
