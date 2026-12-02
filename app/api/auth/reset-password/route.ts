import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/backend/middleware/errors";
import {
  resetPasswordWithToken,
  verifyResetTokenState,
} from "@/backend/services/password-reset.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const token = req.nextUrl.searchParams.get("token") ?? "";
    const res = await verifyResetTokenState(token);
    return NextResponse.json(res);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const res = await resetPasswordWithToken(body);
    return NextResponse.json(res);
  } catch (err) {
    return handleApiError(err);
  }
}
