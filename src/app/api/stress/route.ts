import { attachVisitorCookie, readJsonBody, readVisitor } from "@/lib/http";
import { VERIFY_GLOBAL_RATE_LIMIT, VERIFY_RATE_LIMIT } from "@/lib/limits";
import { allowScopedRequest } from "@/lib/rate-limit";
import { stressPack } from "@/lib/stress";
import { isLecture, isStudyPack } from "@/lib/validate";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const visitor = readVisitor(request);
  const reply = (response: Response) => attachVisitorCookie(response, request, visitor);
  if (!allowScopedRequest("stress", visitor.id, VERIFY_RATE_LIMIT, VERIFY_GLOBAL_RATE_LIMIT)) {
    return reply(Response.json({ error: "Too many verification requests." }, { status: 429 }));
  }

  try {
    const body = await readJsonBody(request);
    if (body instanceof Response) return reply(body);
    const payload = body as { lecture?: unknown; pack?: unknown };
    if (!isLecture(payload.lecture) || !isStudyPack(payload.pack)) {
      return reply(Response.json({ error: "Lecture and study pack are required." }, { status: 400 }));
    }
    const pack = await stressPack(payload.lecture, payload.pack);
    return reply(Response.json({ pack }));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Stress test failed.";
    return reply(Response.json({ error: message }, { status: 500 }));
  }
}
