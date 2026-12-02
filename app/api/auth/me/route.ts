import { NextRequest, NextResponse } from "next/server";
import {
  getPendingRegistration,
  getSessionUser,
  toFrontendRole,
} from "@/backend/middleware/auth";
import { handleApiError } from "@/backend/middleware/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (user) {
      return NextResponse.json({
        authenticated: true,
        pending: false,
        user: {
          ...user,
          foto_profil: user.foto_profil
            ? `/api/profile/photo?v=${encodeURIComponent(user.foto_profil)}`
            : null,
          identitas:
            user.npm && user.nama_lengkap
              ? { nama: user.nama_lengkap, npm: user.npm, kelas: user.kelas }
              : null,
        },
      });
    }

    const pending = getPendingRegistration(req);
    if (pending) {
      return NextResponse.json({
        authenticated: true,
        pending: true,
        user: {
          id_user: 0,
          username: pending.username,
          email: pending.email_from_login ? pending.email : "",
          nama_lengkap: pending.nama_lengkap ?? "",
          role: "mahasiswa",
          frontendRole: toFrontendRole("mahasiswa"),
          auth_provider: pending.auth_provider ?? "local",
          foto_profil: null,
          id_mahasiswa: null,
          npm: null,
          kelas: null,
          id_dosen: null,
          id_admin: null,
          identitas: null,
        },
      });
    }

    return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
  } catch (err) {
    return handleApiError(err);
  }
}
