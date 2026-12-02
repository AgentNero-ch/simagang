import { NextResponse } from "next/server";
import { AppError } from "./errors";

export function parsePositiveInt(raw: string, label = "ID"): number {
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) {
    throw new AppError(400, `${label} tidak valid.`);
  }
  return num;
}

export function fileResponse(
  file: { buffer: Buffer; contentType: string; downloadName: string },
  inline = false,
  asJson = false
) {
  const safeName = file.downloadName.replace(/["\r\n]/g, "_");
  if (asJson) {
    return NextResponse.json(
      {
        filename: safeName,
        contentType: file.contentType,
        data: file.buffer.toString("base64"),
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
          Pragma: "no-cache",
          Expires: "0",
        },
      }
    );
  }
  return new NextResponse(new Uint8Array(file.buffer), {
    status: 200,
    headers: {
      "Content-Type": file.contentType,
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${safeName}"`,
      "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      Pragma: "no-cache",
      Expires: "0",
    },
  });
}
