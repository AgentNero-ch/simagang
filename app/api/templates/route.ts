import { NextRequest, NextResponse } from "next/server";
import { requireAuth, requireRole } from "@/backend/middleware/auth";
import { AppError, handleApiError } from "@/backend/middleware/errors";
import {
  listTemplates,
  uploadTemplate,
} from "@/backend/services/template.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req);
    const items = await listTemplates();
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole(req, ["dosen_pendamping", "admin"]);
    const fd = await req.formData();
    const jenis = String(fd.get("jenis_template") ?? "");
    if (jenis !== "logbook" && jenis !== "laporan_akhir") {
      throw new AppError(400, "Jenis template harus logbook atau laporan_akhir.");
    }
    const file = fd.get("file");
    if (!(file instanceof File)) {
      throw new AppError(400, "Berkas template wajib diunggah.");
    }
    const item = await uploadTemplate(user, jenis, file);
    return NextResponse.json({ ok: true, item }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
