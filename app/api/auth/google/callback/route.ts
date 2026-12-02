import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { env } from "@/backend/config/env";
import { cookieOptions } from "@/backend/middleware/auth";
import { AppError } from "@/backend/middleware/errors";
import { loginWithGoogle } from "@/backend/services/auth.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const OAUTH_STATE_COOKIE = "simagang_oauth_state";

function statesMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function GET(req: NextRequest) {
  const origin = req.nextUrl.origin || env.appUrl;

  const failRedirect = (code: string) => {
    const res = NextResponse.redirect(new URL(`/login?error=${code}`, origin));
    res.cookies.delete(OAUTH_STATE_COOKIE);
    return res;
  };

  const oauthError = req.nextUrl.searchParams.get("error");
  if (oauthError) {
    return failRedirect("google_cancelled");
  }

  const code = req.nextUrl.searchParams.get("code") ?? "";
  const state = req.nextUrl.searchParams.get("state") ?? "";
  const savedState = req.cookies.get(OAUTH_STATE_COOKIE)?.value ?? "";

  if (!code || !state || !savedState || !statesMatch(state, savedState)) {
    return failRedirect("google_state_invalid");
  }

  if (!env.googleClientId || !env.googleClientSecret) {
    return failRedirect("google_not_configured");
  }

  const redirectUri = env.googleRedirectUri || `${origin}/api/auth/google/callback`;

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: env.googleClientId,
        client_secret: env.googleClientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return failRedirect("google_failed");
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      return failRedirect("google_failed");
    }

    const profileRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });

    if (!profileRes.ok) {
      return failRedirect("google_failed");
    }

    const profile = (await profileRes.json()) as {
      email?: string;
      email_verified?: boolean;
      name?: string;
    };

    if (!profile.email || profile.email_verified === false) {
      return failRedirect("google_failed");
    }

    const result = await loginWithGoogle({
      email: profile.email,
      name: profile.name,
    });

    const res = NextResponse.redirect(new URL(result.redirect, origin));
    res.cookies.delete(OAUTH_STATE_COOKIE);
    res.cookies.set({
      ...cookieOptions(result.isPending ? 60 * 30 : 60 * 60 * 24 * 7),
      value: result.token,
    });
    return res;
  } catch (err) {
    if (err instanceof AppError && err.status === 403) {
      return failRedirect("account_disabled");
    }
    return failRedirect("google_failed");
  }
}
