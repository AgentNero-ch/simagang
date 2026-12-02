import { NextRequest } from "next/server";
import { requireRole } from "@/backend/middleware/auth";
import { handleApiError } from "@/backend/middleware/errors";
import { fileResponse, parsePositiveInt } from "@/backend/middleware/http";
import { downloadLaporanFile } from "@/backend/services/laporan.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole(req, ["mahasiswa", "admin", "dosen_pendamping"]);
    const { id } = await context.params;
    const lid = parsePositiveInt(id, "ID laporan");
    const sp = new URL(req.url).searchParams;
    const inline = sp.get("view") === "1";
    const preview = sp.get("preview") === "1";
    const signed = sp.get("signed") === "1";
    const file = await downloadLaporanFile(user, lid, signed);
    return fileResponse(file, inline, preview);
  } catch (err) {
    return handleApiError(err);
  }
}
