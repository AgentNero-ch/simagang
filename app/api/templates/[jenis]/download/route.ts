import { NextRequest } from "next/server";
import { requireAuth } from "@/backend/middleware/auth";
import { AppError, handleApiError } from "@/backend/middleware/errors";
import { fileResponse } from "@/backend/middleware/http";
import { downloadTemplateFile } from "@/backend/services/template.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ jenis: string }> }
) {
  try {
    await requireAuth(req);
    const { jenis } = await context.params;
    if (jenis !== "logbook" && jenis !== "laporan_akhir") {
      throw new AppError(400, "Jenis template tidak valid.");
    }
    const inline = req.nextUrl.searchParams.get("view") === "1";
    const preview = req.nextUrl.searchParams.get("preview") === "1";
    const file = await downloadTemplateFile(jenis);
    return fileResponse(file, inline, preview);
  } catch (err) {
    return handleApiError(err);
  }
}
