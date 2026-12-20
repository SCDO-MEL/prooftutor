import { attachVisitorCookie, readFormBody, readJsonBody, readVisitor } from "@/lib/http";
import { ingestUpload } from "@/lib/ingest";
import { getBuiltinLecture } from "@/lib/lectures";
import { GENERATE_GLOBAL_RATE_LIMIT, GENERATE_RATE_LIMIT, MAX_UPLOAD_BYTES } from "@/lib/limits";
import { allowScopedRequest } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const visitor = readVisitor(request);
  const reply = (response: Response) => attachVisitorCookie(response, request, visitor);
  if (!allowScopedRequest("ingest", visitor.id, GENERATE_RATE_LIMIT, GENERATE_GLOBAL_RATE_LIMIT)) {
    return reply(Response.json({ error: "Too many uploads. Wait a minute and try again." }, { status: 429 }));
  }

  try {
    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      const body = await readJsonBody(request);
      if (body instanceof Response) return reply(body);
      const payload = body as { packId?: string };
      if (!payload.packId) return reply(Response.json({ error: "packId is required." }, { status: 400 }));
      const lecture = getBuiltinLecture(payload.packId);
      if (!lecture) return reply(Response.json({ error: "Unknown lecture pack." }, { status: 404 }));
      return reply(Response.json({ lecture }));
    }

    const form = await readFormBody(request);
    if (form instanceof Response) return reply(form);
    const file = form.get("file");
    if (!(file instanceof File)) {
      return reply(Response.json({ error: "Attach a PDF, Markdown, or text file." }, { status: 400 }));
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return reply(Response.json({ error: "Uploads are limited to 2 MB." }, { status: 413 }));
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const lecture = await ingestUpload({
      filename: file.name || "upload.txt",
      mimeType: file.type || "application/octet-stream",
      bytes,
    });
    return reply(Response.json({ lecture }));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not parse that lecture.";
    return reply(Response.json({ error: message }, { status: 400 }));
  }
}
