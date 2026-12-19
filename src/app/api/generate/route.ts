import { rejectOversizedBody } from "@/lib/http";
import { GENERATE_RATE_LIMIT } from "@/lib/limits";
import { buildStudyPack } from "@/lib/pipeline";
import { rateLimit } from "@/lib/rate-limit";
import { isLecture } from "@/lib/validate";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const oversized = rejectOversizedBody(request);
  if (oversized) return oversized;
  const limited = rateLimit("generate", GENERATE_RATE_LIMIT);
  if (!limited.ok) return Response.json({ error: "Too many generation requests. Wait a minute and try again." }, { status: 429 });

  try {
    const body = (await request.json()) as { lecture?: unknown; preferGemini?: boolean };
    if (!isLecture(body.lecture)) {
      return Response.json({ error: "A parsed lecture is required." }, { status: 400 });
    }
    const pack = await buildStudyPack(body.lecture, body.preferGemini !== false);
    return Response.json({ pack });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Generation failed.";
    return Response.json({ error: message }, { status: 500 });
  }
}
