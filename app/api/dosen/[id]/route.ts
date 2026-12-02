import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/backend/middleware/auth";
import { handleApiError } from "@/backend/middleware/errors";
import { parsePositiveInt } from "@/backend/middleware/http";
import { deleteDosen, updateDosen } from "@/backend/services/dosen.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireRole(req, ["admin"]);
    const { id } = await context.params;
    const did = parsePositiveInt(id, "ID dosen");
    const body = await req.json();
    const item = await updateDosen(did, body);
    return NextResponse.json({ ok: true, item });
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
    const did = parsePositiveInt(id, "ID dosen");
    const res = await deleteDosen(did);
    return NextResponse.json(res);
  } catch (err) {
    return handleApiError(err);
  }
}
