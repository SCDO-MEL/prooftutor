import { rejectOversizedBody } from "@/lib/http";
import { VERIFY_RATE_LIMIT } from "@/lib/limits";
import { rateLimit } from "@/lib/rate-limit";
import { repairCard, repairPack } from "@/lib/stress";
import type { StudyPack } from "@/lib/types";
import { isLecture, isStudyCard, isStudyPack } from "@/lib/validate";
import { summarizePack } from "@/lib/verify/receipt";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const oversized = rejectOversizedBody(request);
  if (oversized) return oversized;
  const limited = rateLimit("repair", VERIFY_RATE_LIMIT);
  if (!limited.ok) return Response.json({ error: "Too many verification requests." }, { status: 429 });

  try {
    const body = (await request.json()) as { lecture?: unknown; pack?: unknown; card?: unknown };
    if (!isLecture(body.lecture)) {
      return Response.json({ error: "A parsed lecture is required." }, { status: 400 });
    }
    if (isStudyCard(body.card) && isStudyPack(body.pack)) {
      const repaired = await repairCard(body.lecture, body.card);
      const cards = body.pack.cards.map((card) => (card.id === repaired.id ? repaired : card));
      const pack: StudyPack = { ...body.pack, cards, ...summarizePack(cards) };
      return Response.json({ pack, card: repaired });
    }
    if (isStudyPack(body.pack)) {
      const pack = await repairPack(body.lecture, body.pack);
      return Response.json({ pack });
    }
    return Response.json({ error: "A study pack is required." }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Repair failed.";
    return Response.json({ error: message }, { status: 500 });
  }
}
