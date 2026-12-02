import { NextRequest } from "next/server";
import { requireRole } from "@/backend/middleware/auth";
import { handleApiError } from "@/backend/middleware/errors";
import { fileResponse, parsePositiveInt } from "@/backend/middleware/http";
import { downloadKonversiFile } from "@/backend/services/konversi.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole(req, ["mahasiswa", "admin"]);
    const { id } = await context.params;
    const kid = parsePositiveInt(id, "ID konversi");
    const sp = new URL(req.url).searchParams;
    const typeParam = sp.get("type");
    const type =
      typeParam === "formulir" ||
      typeParam === "lampiran" ||
      typeParam === "surat-ttd"
        ? typeParam
        : "surat";
    const inline = sp.get("view") === "1";
    const preview = sp.get("preview") === "1";
    const file = await downloadKonversiFile(user, kid, type);
    return fileResponse(file, inline, preview);
  } catch (err) {
    return handleApiError(err);
  }
}
