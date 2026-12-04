import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/backend/middleware/auth";
import { handleApiError } from "@/backend/middleware/errors";
import { createSurat, listSurat } from "@/backend/services/surat.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await requireRole(req, ["mahasiswa", "admin"]);
    const sp = new URL(req.url).searchParams;
    const status = sp.get("status") ?? undefined;
    const jenisPerusahaan = sp.get("jenis_perusahaan") ?? undefined;
    const items = await listSurat(user, status, jenisPerusahaan);
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole(req, ["mahasiswa"]);
    const body = await req.json();
    const item = await createSurat(user, body);
    return NextResponse.json({ ok: true, item }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
