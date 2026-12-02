import { NextResponse } from "next/server";
import { MATKUL_LIST } from "@/backend/config/constants";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ items: MATKUL_LIST });
}
