import { NextRequest, NextResponse } from "next/server";
import {
  cookieOptions,
  getPendingRegistration,
  requireRole,
} from "@/backend/middleware/auth";
import { handleApiError } from "@/backend/middleware/errors";
import {
  completePendingMahasiswaRegistration,
  getMahasiswaIdentitas,
  saveMahasiswaIdentitas,
} from "@/backend/services/mahasiswa.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const pending = getPendingRegistration(req);
    if (pending) {
      return NextResponse.json({ identitas: null, pending: true });
    }
    const user = await requireRole(req, ["mahasiswa"]);
    const identitas = await getMahasiswaIdentitas(user.id_user);
    return NextResponse.json({ identitas });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const pending = getPendingRegistration(req);
    if (pending) {
      const result = await completePendingMahasiswaRegistration(pending, body);
      const res = NextResponse.json({
        ok: true,
        identitas: result.identitas,
        user: result.user,
      });
      res.cookies.set({
        ...cookieOptions(),
        value: result.token,
      });
      return res;
    }

    const user = await requireRole(req, ["mahasiswa"]);
    const identitas = await saveMahasiswaIdentitas(user, body);
    return NextResponse.json({ ok: true, identitas });
  } catch (err) {
    return handleApiError(err);
  }
}
