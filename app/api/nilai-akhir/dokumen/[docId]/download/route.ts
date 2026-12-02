import { NextRequest } from "next/server";
import { requireRole } from "@/backend/middleware/auth";
import { handleApiError } from "@/backend/middleware/errors";
import { fileResponse, parsePositiveInt } from "@/backend/middleware/http";
import { downloadDokumenNilai } from "@/backend/services/nilai.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ docId: string }> }
) {
  try {
    const user = await requireRole(req, ["mahasiswa", "admin"]);
    const { docId } = await context.params;
    const did = parsePositiveInt(docId, "ID dokumen");
    const sp = new URL(req.url).searchParams;
    const inline = sp.get("view") === "1";
    const preview = sp.get("preview") === "1";
    const file = await downloadDokumenNilai(user, did);
    return fileResponse(file, inline, preview);
  } catch (err) {
    return handleApiError(err);
  }
}
