"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Download,
  FileText,
  Loader2,
  Printer,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { GunadarmaEmblem } from "@/components/Logo";

type LoadedDoc =
  | { kind: "pdf"; bytes: Uint8Array; filename: string; blobUrl: string }
  | { kind: "image"; filename: string; blobUrl: string }
  | { kind: "other"; filename: string; contentType: string; blobUrl: string };

function isSafeApiUrl(raw: string | null): raw is string {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/api/")) return false;
  if (
    trimmed.includes("//") ||
    trimmed.includes("..") ||
    /^(https?:|javascript:|data:)/i.test(trimmed)
  ) {
    return false;
  }
  return true;
}

function appendPreviewParam(apiUrl: string): string {
  const [pathPart, queryPart = ""] = apiUrl.split("?");
  const params = new URLSearchParams(queryPart);
  params.delete("view");
  params.set("preview", "1");
  const qs = params.toString();
  return qs ? `${pathPart}?${qs}` : pathPart;
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const buf = new ArrayBuffer(bin.length);
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function parseDownloadName(header: string | null, fallback: string): string {
  if (header) {
    const utf8 = header.match(/filename\*=UTF-8''([^;]+)/i);
    if (utf8?.[1]) {
      try {
        return decodeURIComponent(utf8[1].replace(/["']/g, ""));
      } catch {
        // ignore malformed URI sequence
      }
    }
    const quoted = header.match(/filename="([^"]+)"/i);
    if (quoted?.[1]) return quoted[1];
    const plain = header.match(/filename=([^;]+)/i);
    if (plain?.[1]) return plain[1].trim();
  }
  return fallback || "dokumen.pdf";
}

function ViewerInner() {
  const searchParams = useSearchParams();
  const rawUrl = searchParams.get("url");
  const titleParam = searchParams.get("title")?.trim() || "";

  const [docState, setDocState] = useState<LoadedDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [numPages, setNumPages] = useState(0);
  const [renderingPages, setRenderingPages] = useState(false);
  const [zoom, setZoom] = useState(1);

  const pagesHostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isSafeApiUrl(rawUrl)) {
      setError("Tautan dokumen tidak valid atau tidak diizinkan.");
      setLoading(false);
      return;
    }

    let cancelled = false;
    let createdBlobUrl = "";

    (async () => {
      setLoading(true);
      setError("");
      setDocState(null);
      setNumPages(0);

      try {
        const res = await fetch(appendPreviewParam(rawUrl), {
          credentials: "include",
          cache: "no-store",
        });
        if (!res.ok) {
          let msg = `Gagal memuat dokumen (${res.status}).`;
          const ctErr = res.headers.get("content-type") ?? "";
          if (ctErr.includes("application/json")) {
            const body = await res.json().catch(() => null);
            if (body?.error) msg = String(body.error);
          }
          throw new Error(msg);
        }

        const resContentType = (res.headers.get("content-type") ?? "").toLowerCase();
        let bytes: Uint8Array<ArrayBuffer>;
        let effectiveCt = resContentType;
        let filename = parseDownloadName(
          res.headers.get("content-disposition"),
          titleParam || "dokumen.pdf"
        );

        if (resContentType.includes("application/json")) {
          const payload = (await res.json()) as {
            filename?: string;
            contentType?: string;
            data?: string;
          };
          if (!payload || typeof payload.data !== "string") {
            throw new Error("Respons pratinjau dokumen tidak valid.");
          }
          bytes = base64ToBytes(payload.data);
          effectiveCt = (payload.contentType ?? "").toLowerCase();
          if (payload.filename) filename = payload.filename;
        } else {
          const rawBuf = await res.arrayBuffer();
          bytes = new Uint8Array(rawBuf);
        }

        const headerStr = new TextDecoder("latin1").decode(bytes.subarray(0, 5));
        const lowerName = filename.toLowerCase();
        const isPdf =
          effectiveCt.includes("application/pdf") ||
          headerStr === "%PDF-" ||
          lowerName.endsWith(".pdf");
        const isImage =
          effectiveCt.startsWith("image/jpeg") ||
          effectiveCt.startsWith("image/png") ||
          effectiveCt.startsWith("image/webp") ||
          /\.(jpe?g|png|webp)$/.test(lowerName);

        const blob = new Blob([bytes], {
          type: isPdf
            ? "application/pdf"
            : effectiveCt || "application/octet-stream",
        });
        createdBlobUrl = URL.createObjectURL(blob);

        if (cancelled) {
          URL.revokeObjectURL(createdBlobUrl);
          return;
        }

        if (isPdf) {
          setDocState({
            kind: "pdf",
            bytes,
            filename,
            blobUrl: createdBlobUrl,
          });
        } else if (isImage) {
          setDocState({
            kind: "image",
            filename,
            blobUrl: createdBlobUrl,
          });
        } else {
          setDocState({
            kind: "other",
            filename,
            contentType: effectiveCt || "application/octet-stream",
            blobUrl: createdBlobUrl,
          });
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Terjadi kesalahan saat memuat dokumen."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      if (createdBlobUrl) {
        URL.revokeObjectURL(createdBlobUrl);
      }
    };
  }, [rawUrl, titleParam]);

  useEffect(() => {
    if (docState?.filename) {
      document.title = `${titleParam || docState.filename} · SiMagang`;
    }
  }, [docState, titleParam]);

  useEffect(() => {
    if (!docState || docState.kind !== "pdf") return;
    const host = pagesHostRef.current;
    if (!host) return;

    let cancelled = false;
    let loadingTaskRef: { destroy: () => Promise<void> } | null = null;
    const activeTasks: Array<{ cancel: () => void }> = [];

    (async () => {
      setRenderingPages(true);
      try {
        const pdfjsLib = await import("pdfjs-dist");
        pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

        // Salin bytes sebelum diserahkan ke worker PDF.js
        const dataCopy = new Uint8Array(docState.bytes.slice(0));
        const loadingTask = pdfjsLib.getDocument({ data: dataCopy });
        loadingTaskRef = loadingTask;
        const pdf = await loadingTask.promise;

        if (cancelled) {
          await loadingTask.destroy().catch(() => {});
          return;
        }

        setNumPages(pdf.numPages);
        host.innerHTML = "";

        const baseScale = 1.35 * zoom;
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);

        for (let pageNo = 1; pageNo <= pdf.numPages; pageNo++) {
          if (cancelled) break;
          const page = await pdf.getPage(pageNo);
          if (cancelled) break;

          const viewport = page.getViewport({ scale: baseScale });
          const wrapper = document.createElement("div");
          wrapper.className =
            "viewer-page-sheet max-w-full overflow-hidden rounded-lg bg-white shadow-[0_8px_28px_rgba(0,0,0,0.32)] print:m-0 print:rounded-none print:shadow-none";

          const canvas = document.createElement("canvas");
          canvas.width = Math.floor(viewport.width * dpr);
          canvas.height = Math.floor(viewport.height * dpr);
          canvas.style.width = `${Math.floor(viewport.width)}px`;
          canvas.style.maxWidth = "100%";
          canvas.style.height = "auto";
          canvas.className = "block max-w-full h-auto";
          wrapper.appendChild(canvas);
          host.appendChild(wrapper);

          const task = page.render({
            canvas,
            viewport,
            transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
            background: "#ffffff",
          });
          activeTasks.push(task);
          await task.promise;
        }
      } catch (err) {
        if (!cancelled) {
          const msg =
            err instanceof Error ? err.message : "Gagal merender halaman PDF.";
          if (!/cancel/i.test(msg)) {
            setError(`Gagal merender dokumen PDF: ${msg}`);
          }
        }
      } finally {
        if (!cancelled) setRenderingPages(false);
      }
    })();

    return () => {
      cancelled = true;
      for (const t of activeTasks) {
        try {
          t.cancel();
        } catch {
          // ignore
        }
      }
      if (loadingTaskRef) {
        loadingTaskRef.destroy().catch(() => {});
      }
    };
  }, [docState, zoom]);

  const zoomOut = useCallback(
    () => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2)))),
    []
  );
  const zoomIn = useCallback(
    () => setZoom((z) => Math.min(2.0, Number((z + 0.15).toFixed(2)))),
    []
  );
  const zoomReset = useCallback(() => setZoom(1), []);

  const displayTitle = titleParam || docState?.filename || "Pratinjau Dokumen";

  return (
    <div className="min-h-screen bg-[#1E293B] text-white print:bg-white print:text-black">
      <style jsx global>{`
        @media print {
          @page {
            margin: 6mm;
          }
          body {
            background: #ffffff !important;
          }
          .viewer-page-sheet {
            break-after: page;
            page-break-after: always;
          }
          .viewer-page-sheet:last-child {
            break-after: auto;
            page-break-after: auto;
          }
        }
      `}</style>

      {/* TOOLBAR ATAS */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0F172A]/95 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <GunadarmaEmblem onDark size={36} className="h-9 w-9 rounded-xl p-1" />
            <div className="min-w-0">
              <h1 className="truncate text-sm font-extrabold text-white" title={displayTitle}>
                {displayTitle}
              </h1>
              <p className="text-[11px] text-slate-300">
                {docState?.kind === "pdf"
                  ? numPages > 0
                    ? `${numPages} halaman · Dokumen PDF`
                    : "Memuat halaman PDF..."
                  : docState?.kind === "image"
                  ? "Pratinjau Gambar"
                  : loading
                  ? "Mengambil dokumen..."
                  : "Pratinjau Dokumen SiMagang"}
              </p>
            </div>
          </div>

          {docState && !error && (
            <div className="flex flex-wrap items-center gap-2">
              {(docState.kind === "pdf" || docState.kind === "image") && (
                <div className="flex items-center rounded-xl border border-white/15 bg-white/5 px-1 py-1">
                  <button
                    type="button"
                    onClick={zoomOut}
                    disabled={zoom <= 0.5}
                    title="Perkecil"
                    className="rounded-lg p-1.5 text-slate-200 transition hover:bg-white/10 disabled:opacity-40"
                  >
                    <ZoomOut size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={zoomReset}
                    title="Reset 100%"
                    className="min-w-[52px] px-2 text-center text-xs font-bold text-white"
                  >
                    {Math.round(zoom * 100)}%
                  </button>
                  <button
                    type="button"
                    onClick={zoomIn}
                    disabled={zoom >= 2.0}
                    title="Perbesar"
                    className="rounded-lg p-1.5 text-slate-200 transition hover:bg-white/10 disabled:opacity-40"
                  >
                    <ZoomIn size={15} />
                  </button>
                </div>
              )}

              {(docState.kind === "pdf" || docState.kind === "image") && (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-white/20"
                >
                  <Printer size={14} /> Cetak
                </button>
              )}

              <a
                href={docState.blobUrl}
                download={docState.filename}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#315780] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#3F6B9B]"
              >
                <Download size={14} /> Unduh
              </a>
            </div>
          )}
        </div>
      </header>

      {/* AREA KONTEN DOKUMEN */}
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 print:max-w-none print:p-0">
        {loading && (
          <div className="flex flex-col items-center justify-center py-28 text-center">
            <Loader2 size={32} className="animate-spin text-sky-300" />
            <p className="mt-3 text-xs font-semibold text-slate-300">
              Sedang memuat pratinjau dokumen...
            </p>
          </div>
        )}

        {!loading && error && (
          <div className="mx-auto mt-10 max-w-md rounded-2xl border border-red-400/30 bg-slate-900/90 p-7 text-center">
            <AlertCircle size={34} className="mx-auto text-red-400" />
            <h2 className="mt-3 text-base font-extrabold text-white">
              Dokumen Tidak Dapat Dibuka
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              {error}
            </p>
          </div>
        )}

        {!loading && !error && docState?.kind === "pdf" && (
          <div className="relative">
            {renderingPages && numPages === 0 && (
              <div className="flex flex-col items-center justify-center py-24">
                <Loader2 size={28} className="animate-spin text-sky-300" />
                <p className="mt-2.5 text-xs text-slate-300">
                  Menyiapkan halaman PDF...
                </p>
              </div>
            )}
            <div
              ref={pagesHostRef}
              className="flex flex-col items-center gap-5 print:block print:gap-0"
            />
          </div>
        )}

        {!loading && !error && docState?.kind === "image" && (
          <div className="flex justify-center py-4 print:p-0">
            <div
              className="overflow-hidden rounded-lg bg-white p-2 shadow-2xl print:rounded-none print:p-0 print:shadow-none"
              style={{ width: `${Math.round(zoom * 100)}%`, maxWidth: "100%" }}
            >
              <img
                src={docState.blobUrl}
                alt={docState.filename}
                className="block h-auto w-full rounded"
              />
            </div>
          </div>
        )}

        {!loading && !error && docState?.kind === "other" && (
          <div className="mx-auto mt-10 max-w-md rounded-2xl border border-white/10 bg-slate-900 p-7 text-center">
            <FileText size={34} className="mx-auto text-sky-300" />
            <h2 className="mt-3 text-base font-extrabold text-white">
              Pratinjau Tidak Tersedia untuk Format Ini
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              Berkas <b>{docState.filename}</b> ({docState.contentType}) tidak
              dapat ditampilkan langsung di browser. Silakan unduh untuk
              membukanya.
            </p>
            <a
              href={docState.blobUrl}
              download={docState.filename}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#315780] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#3F6B9B]"
            >
              <Download size={14} /> Unduh Dokumen
            </a>
          </div>
        )}
      </main>
    </div>
  );
}

export default function DocumentViewerPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#1E293B] text-xs font-semibold text-slate-300">
          Menyiapkan pratinjau dokumen...
        </div>
      }
    >
      <ViewerInner />
    </Suspense>
  );
}
