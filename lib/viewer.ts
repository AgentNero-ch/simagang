export function buildViewerUrl(apiUrl: string, title?: string): string {
  const params = new URLSearchParams();
  params.set("url", apiUrl);
  if (title) {
    params.set("title", title);
  }
  return `/viewer?${params.toString()}`;
}

export function openDocumentViewer(apiUrl: string, title?: string): void {
  if (typeof window === "undefined") return;
  window.open(buildViewerUrl(apiUrl, title), "_blank", "noopener,noreferrer");
}
