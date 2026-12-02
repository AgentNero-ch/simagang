import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/backend/middleware/auth";
import { AppError, handleApiError } from "@/backend/middleware/errors";
import {
  getDataAkademik,
  updateDataAkademik,
} from "@/backend/services/mahasiswa.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await requireRole(req, ["mahasiswa"]);
    if (!user.id_mahasiswa) {
      throw new AppError(400, "Identitas mahasiswa belum dilengkapi.");
    }
    const syarat = await getDataAkademik(user.id_mahasiswa);
    return NextResponse.json({ syarat });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await requireRole(req, ["mahasiswa", "admin"]);
    const body = await req.json();
    const targetMhsId =
      user.role === "admin" && body.id_mahasiswa
        ? Number(body.id_mahasiswa)
        : user.id_mahasiswa;
    if (!targetMhsId) {
      throw new AppError(400, "Identitas mahasiswa tidak ditemukan.");
    }
    const syarat = await updateDataAkademik(
      targetMhsId,
      body,
      user.role === "admin" ? "admin" : "mahasiswa"
    );
    return NextResponse.json({ ok: true, syarat });
  } catch (err) {
    return handleApiError(err);
  }
}
