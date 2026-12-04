import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/backend/middleware/auth";
import { AppError, handleApiError } from "@/backend/middleware/errors";
import {
  getNilaiForMahasiswa,
  listNilaiForAdmin,
  saveOrSubmitNilai,
} from "@/backend/services/nilai.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await requireRole(req, ["mahasiswa", "admin"]);
    if (user.role === "mahasiswa") {
      const data = await getNilaiForMahasiswa(user);
      return NextResponse.json(data);
    }
    const items = await listNilaiForAdmin();
    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole(req, ["mahasiswa"]);
    const contentType = req.headers.get("content-type") ?? "";

    if (contentType.includes("multipart/form-data")) {
      const fd = await req.formData();
      const action = String(fd.get("action") ?? "submit") === "draft" ? "draft" : "submit";
      const nama_perusahaan = String(fd.get("nama_perusahaan") ?? "");
      const jenis_perusahaan = String(fd.get("jenis_perusahaan") ?? "");
      const nama_pembimbing_mitra = String(fd.get("nama_pembimbing_mitra") ?? "");
      const posisi_divisi = String(fd.get("posisi_divisi") ?? "");
      const periode_pelaksanaan = String(fd.get("periode_pelaksanaan") ?? "");
      const nilai_akhir = Number(fd.get("nilai_akhir") ?? NaN);
      const catatan_evaluasi = fd.get("catatan_evaluasi")
        ? String(fd.get("catatan_evaluasi"))
        : undefined;
      const files = fd
        .getAll("files")
        .filter((f): f is File => f instanceof File && f.size > 0);

      if (
        !nama_perusahaan.trim() ||
        !nama_pembimbing_mitra.trim() ||
        !posisi_divisi.trim() ||
        !periode_pelaksanaan.trim()
      ) {
        throw new AppError(400, "Informasi mitra magang wajib dilengkapi.");
      }

      const data = await saveOrSubmitNilai(user, {
        nama_perusahaan,
        jenis_perusahaan,
        nama_pembimbing_mitra,
        posisi_divisi,
        periode_pelaksanaan,
        nilai_akhir,
        catatan_evaluasi,
        action,
        files,
      });
      return NextResponse.json({ ok: true, ...data }, { status: 201 });
    }

    const body = await req.json();
    const data = await saveOrSubmitNilai(user, {
      nama_perusahaan: String(body.nama_perusahaan ?? ""),
      jenis_perusahaan: String(body.jenis_perusahaan ?? ""),
      nama_pembimbing_mitra: String(body.nama_pembimbing_mitra ?? ""),
      posisi_divisi: String(body.posisi_divisi ?? ""),
      periode_pelaksanaan: String(body.periode_pelaksanaan ?? ""),
      nilai_akhir: Number(body.nilai_akhir ?? NaN),
      catatan_evaluasi: body.catatan_evaluasi,
      action: body.action === "draft" ? "draft" : "submit",
      files: [],
    });
    return NextResponse.json({ ok: true, ...data }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
