import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/backend/middleware/auth";
import { AppError, handleApiError } from "@/backend/middleware/errors";
import {
  listLaporanAkhir,
  uploadLaporanAkhir,
} from "@/backend/services/laporan.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await requireRole(req, ["mahasiswa", "admin", "dosen_pendamping"]);
    const status = new URL(req.url).searchParams.get("status") ?? undefined;
    const items = await listLaporanAkhir(user, status);
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole(req, ["mahasiswa"]);
    const fd = await req.formData();
    const judul = String(fd.get("judul_laporan") ?? fd.get("judul") ?? "");
    const file = fd.get("file");
    if (!(file instanceof File)) {
      throw new AppError(400, "Berkas PDF laporan akhir wajib diunggah.");
    }
    const item = await uploadLaporanAkhir(user, judul, file);
    return NextResponse.json({ ok: true, item }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
