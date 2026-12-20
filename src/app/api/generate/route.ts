import { attachVisitorCookie, readJsonBody, readVisitor } from "@/lib/http";
import { GENERATE_GLOBAL_RATE_LIMIT, GENERATE_RATE_LIMIT } from "@/lib/limits";
import { buildStudyPack } from "@/lib/pipeline";
import { allowScopedRequest } from "@/lib/rate-limit";
import { isLecture } from "@/lib/validate";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const visitor = readVisitor(request);
  const reply = (response: Response) => attachVisitorCookie(response, request, visitor);
  if (!allowScopedRequest("generate", visitor.id, GENERATE_RATE_LIMIT, GENERATE_GLOBAL_RATE_LIMIT)) {
    return reply(Response.json({ error: "Too many generation requests. Wait a minute and try again." }, { status: 429 }));
  }

  try {
    const body = await readJsonBody(request);
    if (body instanceof Response) return reply(body);
    const payload = body as { lecture?: unknown; preferGemini?: boolean };
    if (!isLecture(payload.lecture)) {
      return reply(Response.json({ error: "A parsed lecture is required." }, { status: 400 }));
    }
    const pack = await buildStudyPack(payload.lecture, payload.preferGemini !== false, visitor.id);
    return reply(Response.json({ pack }));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Generation failed.";
    return reply(Response.json({ error: message }, { status: 500 }));
  }
}
