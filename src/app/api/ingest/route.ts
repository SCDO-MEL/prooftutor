import { rejectOversizedBody, rejectOversizedUpload } from "@/lib/http";
import { ingestUpload } from "@/lib/ingest";
import { getBuiltinLecture } from "@/lib/lectures";
import { GENERATE_RATE_LIMIT } from "@/lib/limits";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  const oversized = contentType.includes("application/json")
    ? rejectOversizedBody(request)
    : rejectOversizedUpload(request);
  if (oversized) return oversized;
  const limited = rateLimit("ingest", GENERATE_RATE_LIMIT);
  if (!limited.ok) return Response.json({ error: "Too many uploads. Wait a minute and try again." }, { status: 429 });

  try {
    if (contentType.includes("application/json")) {
      const body = (await request.json()) as { packId?: string };
      if (!body.packId) return Response.json({ error: "packId is required." }, { status: 400 });
      const lecture = getBuiltinLecture(body.packId);
      if (!lecture) return Response.json({ error: "Unknown lecture pack." }, { status: 404 });
      return Response.json({ lecture });
    }

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return Response.json({ error: "Attach a PDF, Markdown, or text file." }, { status: 400 });
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const lecture = await ingestUpload({
      filename: file.name || "upload.txt",
      mimeType: file.type || "application/octet-stream",
      bytes,
    });
    return Response.json({ lecture });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not parse that lecture.";
    return Response.json({ error: message }, { status: 400 });
  }
}
