import { NextRequest, NextResponse } from "next/server";
import { cookieOptions } from "@/backend/middleware/auth";
import { handleApiError } from "@/backend/middleware/errors";
import { loginUser } from "@/backend/services/auth.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const result = await loginUser(body);
    const res = NextResponse.json({
      ok: true,
      pending: result.isPending,
      user: result.user,
      role: result.user.frontendRole,
      id: result.user.username,
      redirect: result.redirect,
    });
    res.cookies.set({
      ...cookieOptions(result.isPending ? 60 * 30 : 60 * 60 * 24 * 7),
      value: result.token,
    });
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
