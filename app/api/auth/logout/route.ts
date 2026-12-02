import { NextResponse } from "next/server";
import { cookieOptions } from "@/backend/middleware/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set({
    ...cookieOptions(0),
    value: "",
  });
  return res;
}
