import { MAX_UPLOAD_BYTES } from "./limits";

export const MAX_JSON_BYTES = 512 * 1024;

export function rejectOversizedBody(request: Request, maxBytes = MAX_JSON_BYTES): Response | null {
  const raw = request.headers.get("content-length");
  if (!raw) return null;
  const length = Number(raw);
  if (!Number.isFinite(length) || length < 0 || length > maxBytes) {
    return Response.json({ error: "Request body is too large." }, { status: 413 });
  }
  return null;
}

export function rejectOversizedUpload(request: Request): Response | null {
  return rejectOversizedBody(request, MAX_UPLOAD_BYTES + 64 * 1024);
}
