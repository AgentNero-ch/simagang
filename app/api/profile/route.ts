import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/backend/middleware/auth";
import { handleApiError } from "@/backend/middleware/errors";
import { getUserProfile, updateUserEmail } from "@/backend/services/profile.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const profile = await getUserProfile(user);
    return NextResponse.json({ ok: true, profile });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const body = await req.json();
    const result = await updateUserEmail(user, body);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
