import { attachVisitorCookie, readJsonBody, readVisitor } from "@/lib/http";
import { VERIFY_GLOBAL_RATE_LIMIT, VERIFY_RATE_LIMIT } from "@/lib/limits";
import { allowScopedRequest } from "@/lib/rate-limit";
import type { StudyPack } from "@/lib/types";
import { isLecture, isStudyCard, isStudyPack } from "@/lib/validate";
import { summarizePack, verifyCard } from "@/lib/verify/receipt";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const visitor = readVisitor(request);
  const reply = (response: Response) => attachVisitorCookie(response, request, visitor);
  if (!allowScopedRequest("verify", visitor.id, VERIFY_RATE_LIMIT, VERIFY_GLOBAL_RATE_LIMIT)) {
    return reply(Response.json({ error: "Too many verification requests." }, { status: 429 }));
  }

  try {
    const body = await readJsonBody(request);
    if (body instanceof Response) return reply(body);
    const payload = body as { lecture?: unknown; card?: unknown; pack?: unknown };
    if (!isLecture(payload.lecture)) {
      return reply(Response.json({ error: "A parsed lecture is required." }, { status: 400 }));
    }
    if (isStudyCard(payload.card)) {
      const receipt = await verifyCard(payload.lecture, payload.card);
      return reply(Response.json({ receipt }));
    }
    if (isStudyPack(payload.pack)) {
      const cards = [];
      for (const card of payload.pack.cards) {
        const receipt = await verifyCard(payload.lecture, card);
        cards.push({ ...card, status: receipt.status, receipt });
      }
      const pack: StudyPack = { ...payload.pack, cards, ...summarizePack(cards) };
      return reply(Response.json({ pack }));
    }
    return reply(Response.json({ error: "A card or study pack is required." }, { status: 400 }));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Verification failed.";
    return reply(Response.json({ error: message }, { status: 500 }));
  }
}
