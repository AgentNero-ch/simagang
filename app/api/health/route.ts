import { NextResponse } from "next/server";
import { query } from "@/backend/db/pool";
import { handleApiError } from "@/backend/middleware/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const res = await query<{ now: string; tables: number }>(`
      SELECT NOW()::text AS now,
             (SELECT COUNT(*)::int FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE') AS tables
    `);
    return NextResponse.json({
      ok: true,
      database: "connected",
      tables: res.rows[0].tables,
      timestamp: res.rows[0].now,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
