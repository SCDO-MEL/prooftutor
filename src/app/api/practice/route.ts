import { rejectOversizedBody } from "@/lib/http";
import { MAX_CODE_CHARS, MAX_TEXT_ANSWER_CHARS, VERIFY_RATE_LIMIT } from "@/lib/limits";
import { verifyPracticeAttempt } from "@/lib/practice";
import { rateLimit } from "@/lib/rate-limit";
import { isLecture, isStudyCard } from "@/lib/validate";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const oversized = rejectOversizedBody(request);
  if (oversized) return oversized;
  const limited = rateLimit("practice", VERIFY_RATE_LIMIT);
  if (!limited.ok) return Response.json({ error: "Too many verification requests." }, { status: 429 });

  try {
    const body = (await request.json()) as { lecture?: unknown; card?: unknown; attempt?: unknown };
    if (!isLecture(body.lecture) || !isStudyCard(body.card) || typeof body.attempt !== "string") {
      return Response.json({ error: "Lecture, card, and attempt are required." }, { status: 400 });
    }
    const limit = body.card.practice?.answerType === "code" ? MAX_CODE_CHARS : MAX_TEXT_ANSWER_CHARS;
    if (body.attempt.length > limit) {
      return Response.json({ error: "Attempt is too long." }, { status: 400 });
    }
    const result = await verifyPracticeAttempt(body.lecture, body.card, body.attempt);
    return Response.json({ result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Practice verification failed.";
    return Response.json({ error: message }, { status: 500 });
  }
}
