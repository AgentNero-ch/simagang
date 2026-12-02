import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/backend/middleware/auth";
import { handleApiError } from "@/backend/middleware/errors";
import { parsePositiveInt } from "@/backend/middleware/http";
import {
  getSuratById,
  updateSuratByMahasiswa,
} from "@/backend/services/surat.service";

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
    const item = await getSuratById(user, sid);
    return NextResponse.json({ item });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole(req, ["mahasiswa"]);
    const { id } = await context.params;
    const sid = parsePositiveInt(id, "ID surat");
    const body = await req.json();
    const item = await updateSuratByMahasiswa(user, sid, body);
    return NextResponse.json({ ok: true, item });
  } catch (err) {
    return handleApiError(err);
  }
}
