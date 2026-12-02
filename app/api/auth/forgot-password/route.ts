import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/backend/middleware/errors";
import { requestPasswordReset } from "@/backend/services/password-reset.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const res = await requestPasswordReset(body);
    return NextResponse.json(res);
  } catch (err) {
    return handleApiError(err);
  }
}
