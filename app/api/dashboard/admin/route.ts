import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/backend/middleware/auth";
import { handleApiError } from "@/backend/middleware/errors";
import { getAdminDashboardSummary } from "@/backend/services/dashboard.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await requireRole(req, ["admin"]);
    const summary = await getAdminDashboardSummary();
    return NextResponse.json({ summary });
  } catch (err) {
    return handleApiError(err);
  }
}
