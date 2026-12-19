import { rejectOversizedBody } from "@/lib/http";
import { VERIFY_RATE_LIMIT } from "@/lib/limits";
import { rateLimit } from "@/lib/rate-limit";
import type { StudyPack } from "@/lib/types";
import { isLecture, isStudyCard, isStudyPack } from "@/lib/validate";
import { summarizePack, verifyCard } from "@/lib/verify/receipt";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const oversized = rejectOversizedBody(request);
  if (oversized) return oversized;
  const limited = rateLimit("verify", VERIFY_RATE_LIMIT);
  if (!limited.ok) return Response.json({ error: "Too many verification requests." }, { status: 429 });

  try {
    const body = (await request.json()) as { lecture?: unknown; card?: unknown; pack?: unknown };
    if (!isLecture(body.lecture)) {
      return Response.json({ error: "A parsed lecture is required." }, { status: 400 });
    }
    if (isStudyCard(body.card)) {
      const receipt = await verifyCard(body.lecture, body.card);
      return Response.json({ receipt });
    }
    if (isStudyPack(body.pack)) {
      const cards = [];
      for (const card of body.pack.cards) {
        const receipt = await verifyCard(body.lecture, card);
        cards.push({ ...card, status: receipt.status, receipt });
      }
      const pack: StudyPack = { ...body.pack, cards, ...summarizePack(cards) };
      return Response.json({ pack });
    }
    return Response.json({ error: "A card or study pack is required." }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Verification failed.";
    return Response.json({ error: message }, { status: 500 });
  }
}
