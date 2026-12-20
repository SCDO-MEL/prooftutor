import { randomBytes } from "node:crypto";
import { MAX_UPLOAD_BYTES } from "./limits";

export const MAX_JSON_BYTES = 512 * 1024;
export const MAX_UPLOAD_REQUEST_BYTES = MAX_UPLOAD_BYTES + 64 * 1024;

const VISITOR_COOKIE = "pt_client";
const VISITOR_PATTERN = /^[a-f0-9]{32}$/;

export type Visitor = { id: string; fresh: boolean };

export function readVisitor(request: Request): Visitor {
  const cookie = request.headers.get("cookie") ?? "";
  const match = cookie.match(/(?:^|;\s*)pt_client=([a-f0-9]{32})(?:;|$)/);
  if (match && VISITOR_PATTERN.test(match[1])) return { id: match[1], fresh: false };
  return { id: randomBytes(16).toString("hex"), fresh: true };
}

export function attachVisitorCookie(response: Response, request: Request, visitor: Visitor): Response {
  if (!visitor.fresh) return response;
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  response.headers.append(
    "Set-Cookie",
    `${VISITOR_COOKIE}=${visitor.id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${secure}`,
  );
  return response;
}

function tooLarge(): Response {
  return Response.json({ error: "Request body is too large." }, { status: 413 });
}

export async function readBoundedBytes(request: Request, maxBytes: number): Promise<Uint8Array | Response> {
  const raw = request.headers.get("content-length");
  if (raw) {
    const length = Number(raw);
    if (!Number.isFinite(length) || length < 0 || length > maxBytes) return tooLarge();
  }
  if (!request.body) return new Uint8Array();

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return tooLarge();
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

export async function readJsonBody(request: Request, maxBytes = MAX_JSON_BYTES): Promise<unknown | Response> {
  const bytes = await readBoundedBytes(request, maxBytes);
  if (bytes instanceof Response) return bytes;
  if (bytes.byteLength === 0) {
    return Response.json({ error: "Request body is required." }, { status: 400 });
  }
  try {
    return JSON.parse(new TextDecoder("utf-8").decode(bytes)) as unknown;
  } catch {
    return Response.json({ error: "Request body must be JSON." }, { status: 400 });
  }
}

export async function readFormBody(request: Request, maxBytes = MAX_UPLOAD_REQUEST_BYTES): Promise<FormData | Response> {
  const bytes = await readBoundedBytes(request, maxBytes);
  if (bytes instanceof Response) return bytes;
  const replay = new Request(request.url, {
    method: "POST",
    headers: request.headers,
    body: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
  });
  try {
    return await replay.formData();
  } catch {
    return Response.json({ error: "Attach a PDF, Markdown, or text file." }, { status: 400 });
  }
}
