import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class AppError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function handleApiError(err: unknown): NextResponse {
  if (err instanceof AppError) {
    return NextResponse.json(
      { error: err.message, ...(err.details !== undefined ? { details: err.details } : {}) },
      { status: err.status }
    );
  }
  if (err instanceof ZodError) {
    const first = err.issues[0];
    return NextResponse.json(
      {
        error: first ? first.message : "Data tidak valid.",
        details: err.issues,
      },
      { status: 400 }
    );
  }
  const pgErr = err as { code?: string; detail?: string; message?: string };
  if (pgErr?.code === "23505") {
    return NextResponse.json(
      { error: "Data duplikat sudah terdaftar.", details: pgErr.detail },
      { status: 409 }
    );
  }
  if (pgErr?.code === "23503") {
    return NextResponse.json(
      { error: "Referensi data tidak ditemukan.", details: pgErr.detail },
      { status: 400 }
    );
  }
  if (pgErr?.code === "23514") {
    return NextResponse.json(
      { error: "Data melanggar batasan nilai sistem.", details: pgErr.detail },
      { status: 400 }
    );
  }
  console.error("[API ERROR]", err);
  return NextResponse.json(
    { error: "Terjadi kesalahan pada server." },
    { status: 500 }
  );
}
