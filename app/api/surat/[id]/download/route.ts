import { NextRequest } from "next/server";
import { requireRole } from "@/backend/middleware/auth";
import { handleApiError } from "@/backend/middleware/errors";
import { fileResponse, parsePositiveInt } from "@/backend/middleware/http";
import { downloadSuratFile } from "@/backend/services/surat.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole(req, ["mahasiswa", "admin"]);
    const { id } = await context.params;
    const sid = parsePositiveInt(id, "ID surat");
    const sp = new URL(req.url).searchParams;
    const inline = sp.get("view") === "1";
    const preview = sp.get("preview") === "1";
    const file = await downloadSuratFile(user, sid);
    return fileResponse(file, inline, preview);
  } catch (err) {
    return handleApiError(err);
  }
}
