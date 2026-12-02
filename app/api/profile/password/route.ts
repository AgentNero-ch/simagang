import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/backend/middleware/auth";
import { handleApiError } from "@/backend/middleware/errors";
import { changeUserPassword } from "@/backend/services/profile.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const body = await req.json();
    const res = await changeUserPassword(user, body);
    return NextResponse.json(res);
  } catch (err) {
    return handleApiError(err);
  }
}
