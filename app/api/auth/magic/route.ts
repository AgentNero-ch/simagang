import { NextRequest, NextResponse } from "next/server";
import { env } from "@/backend/config/env";
import { query } from "@/backend/db/pool";
import {
  cookieOptions,
  DbRole,
  signToken,
  verifyMagicLinkToken,
} from "@/backend/middleware/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const origin = req.nextUrl.origin || env.appUrl;
  const token = req.nextUrl.searchParams.get("token") ?? "";
  const payload = verifyMagicLinkToken(token);

  if (!payload) {
    return NextResponse.redirect(new URL("/login?error=magic_invalid", origin));
  }

  const { rows } = await query<{
    id_user: number;
    role: DbRole;
    is_aktif: boolean;
  }>(
    `SELECT id_user, role, is_aktif FROM users WHERE id_user = $1 LIMIT 1`,
    [payload.id_user]
  );

  const u = rows[0];
  if (!u) {
    return NextResponse.redirect(new URL("/login?error=magic_invalid", origin));
  }
  if (!u.is_aktif) {
    return NextResponse.redirect(new URL("/login?error=account_disabled", origin));
  }

  await query(`UPDATE users SET terakhir_login = NOW() WHERE id_user = $1`, [
    u.id_user,
  ]);

  const sessionToken = signToken({ id_user: u.id_user, role: u.role });
  const res = NextResponse.redirect(new URL(payload.target, origin));
  res.cookies.set({
    ...cookieOptions(),
    value: sessionToken,
  });
  return res;
}
