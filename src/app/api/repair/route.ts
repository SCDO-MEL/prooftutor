import { attachVisitorCookie, readJsonBody, readVisitor } from "@/lib/http";
import { VERIFY_GLOBAL_RATE_LIMIT, VERIFY_RATE_LIMIT } from "@/lib/limits";
import { allowScopedRequest } from "@/lib/rate-limit";
import { repairCard, repairPack } from "@/lib/stress";
import type { StudyPack } from "@/lib/types";
import { isLecture, isStudyCard, isStudyPack } from "@/lib/validate";
import { summarizePack } from "@/lib/verify/receipt";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const visitor = readVisitor(request);
  const reply = (response: Response) => attachVisitorCookie(response, request, visitor);
  if (!allowScopedRequest("repair", visitor.id, VERIFY_RATE_LIMIT, VERIFY_GLOBAL_RATE_LIMIT)) {
    return reply(Response.json({ error: "Too many verification requests." }, { status: 429 }));
  }

  try {
    const body = await readJsonBody(request);
    if (body instanceof Response) return reply(body);
    const payload = body as { lecture?: unknown; pack?: unknown; card?: unknown };
    if (!isLecture(payload.lecture)) {
      return reply(Response.json({ error: "A parsed lecture is required." }, { status: 400 }));
    }
    if (isStudyCard(payload.card) && isStudyPack(payload.pack)) {
      const repaired = await repairCard(payload.lecture, payload.card);
      const cards = payload.pack.cards.map((card) => (card.id === repaired.id ? repaired : card));
      const pack: StudyPack = { ...payload.pack, cards, ...summarizePack(cards) };
      return reply(Response.json({ pack, card: repaired }));
    }
    if (isStudyPack(payload.pack)) {
      const pack = await repairPack(payload.lecture, payload.pack);
      return reply(Response.json({ pack }));
    }
    return reply(Response.json({ error: "A study pack is required." }, { status: 400 }));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Repair failed.";
    return reply(Response.json({ error: message }, { status: 500 }));
  }
}
