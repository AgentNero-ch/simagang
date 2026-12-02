import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { env } from "@/backend/config/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OAUTH_STATE_COOKIE = "simagang_oauth_state";

export async function GET(req: NextRequest) {
  const origin = req.nextUrl.origin || env.appUrl;

  if (!env.googleClientId || !env.googleClientSecret) {
    return NextResponse.redirect(
      new URL("/login?error=google_not_configured", origin)
    );
  }

  const state = crypto.randomBytes(24).toString("hex");
  const redirectUri = env.googleRedirectUri || `${origin}/api/auth/google/callback`;

  const params = new URLSearchParams({
    client_id: env.googleClientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    prompt: "select_account",
    state,
  });

  const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  const res = NextResponse.redirect(authUrl);
  res.cookies.set({
    name: OAUTH_STATE_COOKIE,
    value: state,
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: env.isProd,
    maxAge: 60 * 10,
  });
  return res;
}
