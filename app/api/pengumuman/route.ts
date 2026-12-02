import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/backend/middleware/auth";
import { AppError, handleApiError } from "@/backend/middleware/errors";
import {
  createPengumuman,
  listPengumuman,
} from "@/backend/services/pengumuman.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const items = await listPengumuman({
      kategori: searchParams.get("kategori") ?? undefined,
      q: searchParams.get("q") ?? undefined,
    });
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole(req, ["admin"]);
    if (!user.id_admin) throw new AppError(403, "Profil admin tidak ditemukan.");
    const body = await req.json();
    const created = await createPengumuman(user.id_admin, body);
    return NextResponse.json({ ok: true, ...created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
