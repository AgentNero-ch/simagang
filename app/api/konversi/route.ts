import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/backend/middleware/auth";
import { AppError, handleApiError } from "@/backend/middleware/errors";
import {
  createKonversi,
  listKonversi,
} from "@/backend/services/konversi.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await requireRole(req, ["mahasiswa", "admin"]);
    const sp = new URL(req.url).searchParams;
    const status = sp.get("status") ?? undefined;
    const jenisPerusahaan = sp.get("jenis_perusahaan") ?? undefined;
    const data = await listKonversi(user, status, jenisPerusahaan);
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole(req, ["mahasiswa"]);
    const formData = await req.formData();
    const payloadRaw = formData.get("payload");
    if (typeof payloadRaw !== "string") {
      throw new AppError(400, "Data formulir konversi wajib disertakan.");
    }
    let payload: unknown;
    try {
      payload = JSON.parse(payloadRaw);
    } catch {
      throw new AppError(400, "Format data JSON formulir konversi tidak valid.");
    }
    const files = formData
      .getAll("files")
      .filter((f): f is File => f instanceof File && f.size > 0);
    const krsFileRaw = formData.get("krs_file");
    const krsFile =
      krsFileRaw instanceof File && krsFileRaw.size > 0 ? krsFileRaw : null;
    const item = await createKonversi(user, payload, files, krsFile);
    return NextResponse.json({ ok: true, item }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
