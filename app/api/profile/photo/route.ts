import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/backend/middleware/auth";
import { AppError, handleApiError } from "@/backend/middleware/errors";
import {
  deleteUserProfilePhoto,
  getUserProfilePhotoFile,
  uploadUserProfilePhoto,
} from "@/backend/services/profile.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const file = getUserProfilePhotoFile(user);
    return new NextResponse(new Uint8Array(file.buffer), {
      status: 200,
      headers: {
        "Content-Type": file.contentType,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      throw new AppError(400, "Pilih berkas foto profil terlebih dahulu.");
    }
    const res = await uploadUserProfilePhoto(user, file);
    return NextResponse.json(res);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const res = await deleteUserProfilePhoto(user);
    return NextResponse.json(res);
  } catch (err) {
    return handleApiError(err);
  }
}
