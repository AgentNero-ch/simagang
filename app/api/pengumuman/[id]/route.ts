import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/backend/middleware/auth";
import { AppError, handleApiError } from "@/backend/middleware/errors";
import { parsePositiveInt } from "@/backend/middleware/http";
import {
  deletePengumuman,
  listPengumuman,
  updatePengumuman,
} from "@/backend/services/pengumuman.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const pid = parsePositiveInt(id, "ID pengumuman");
    const items = await listPengumuman({ includeInactive: true });
    const item = items.find((p) => p.id_pengumuman === pid);
    if (!item) throw new AppError(404, "Pengumuman tidak ditemukan.");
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
    await requireRole(req, ["admin"]);
    const { id } = await context.params;
    const pid = parsePositiveInt(id, "ID pengumuman");
    const body = await req.json();
    const updated = await updatePengumuman(pid, body);
    return NextResponse.json({ ok: true, ...updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireRole(req, ["admin"]);
    const { id } = await context.params;
    const pid = parsePositiveInt(id, "ID pengumuman");
    const res = await deletePengumuman(pid);
    return NextResponse.json(res);
  } catch (err) {
    return handleApiError(err);
  }
}
