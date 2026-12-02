import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/backend/middleware/auth";
import { AppError, handleApiError } from "@/backend/middleware/errors";
import { parsePositiveInt } from "@/backend/middleware/http";
import { tinjauKonversi } from "@/backend/services/konversi.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireRole(req, ["admin"]);
    const { id } = await context.params;
    const kid = parsePositiveInt(id, "ID konversi");
    const contentType = req.headers.get("content-type") ?? "";

    if (contentType.includes("multipart/form-data")) {
      const fd = await req.formData();
      const keputusan = String(fd.get("keputusan") ?? "");
      if (keputusan !== "dikonversi" && keputusan !== "ditolak") {
        throw new AppError(400, "Keputusan peninjauan tidak valid.");
      }
      const idDosenRaw = fd.get("id_dosen");
      const matkulRaw = fd.get("matkul");
      const fileSurat = fd.get("file_surat");

      let matkulCodes: string[] = [];
      if (typeof matkulRaw === "string" && matkulRaw.trim()) {
        try {
          matkulCodes = JSON.parse(matkulRaw);
        } catch {
          matkulCodes = matkulRaw.split(",").map((s) => s.trim()).filter(Boolean);
        }
      }

      const item = await tinjauKonversi(user, kid, {
        keputusan,
        alasan_penolakan: fd.get("alasan_penolakan")
          ? String(fd.get("alasan_penolakan"))
          : undefined,
        id_dosen: idDosenRaw ? Number(idDosenRaw) : undefined,
        matkulCodes,
        fileSurat: fileSurat instanceof File ? fileSurat : null,
        nomor_surat: fd.get("nomor_surat")
          ? String(fd.get("nomor_surat"))
          : undefined,
      });
      return NextResponse.json({ ok: true, item });
    }

    const body = await req.json();
    if (body.keputusan !== "dikonversi" && body.keputusan !== "ditolak") {
      throw new AppError(400, "Keputusan peninjauan tidak valid.");
    }
    const item = await tinjauKonversi(user, kid, {
      keputusan: body.keputusan,
      alasan_penolakan: body.alasan_penolakan,
      id_dosen: body.id_dosen ? Number(body.id_dosen) : undefined,
      matkulCodes: Array.isArray(body.matkul) ? body.matkul : [],
      fileSurat: null,
      nomor_surat:
        typeof body.nomor_surat === "string" ? body.nomor_surat : undefined,
    });
    return NextResponse.json({ ok: true, item });
  } catch (err) {
    return handleApiError(err);
  }
}
