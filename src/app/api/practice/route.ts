import { attachVisitorCookie, readJsonBody, readVisitor } from "@/lib/http";
import { MAX_CODE_CHARS, MAX_TEXT_ANSWER_CHARS, VERIFY_GLOBAL_RATE_LIMIT, VERIFY_RATE_LIMIT } from "@/lib/limits";
import { verifyPracticeAttempt } from "@/lib/practice";
import { allowScopedRequest } from "@/lib/rate-limit";
import { isLecture, isStudyCard } from "@/lib/validate";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const visitor = readVisitor(request);
  const reply = (response: Response) => attachVisitorCookie(response, request, visitor);
  if (!allowScopedRequest("practice", visitor.id, VERIFY_RATE_LIMIT, VERIFY_GLOBAL_RATE_LIMIT)) {
    return reply(Response.json({ error: "Too many verification requests." }, { status: 429 }));
  }

  try {
    const body = await readJsonBody(request);
    if (body instanceof Response) return reply(body);
    const payload = body as { lecture?: unknown; card?: unknown; attempt?: unknown };
    if (!isLecture(payload.lecture) || !isStudyCard(payload.card) || typeof payload.attempt !== "string") {
      return reply(Response.json({ error: "Lecture, card, and attempt are required." }, { status: 400 }));
    }
    const limit = payload.card.practice?.answerType === "code" ? MAX_CODE_CHARS : MAX_TEXT_ANSWER_CHARS;
    if (payload.attempt.length > limit) {
      return reply(Response.json({ error: "Attempt is too long." }, { status: 400 }));
    }
    const result = await verifyPracticeAttempt(payload.lecture, payload.card, payload.attempt);
    return reply(Response.json({ result }));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Practice verification failed.";
    return reply(Response.json({ error: message }, { status: 500 }));
  }
}
