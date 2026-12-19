import { rejectOversizedBody } from "@/lib/http";
import { VERIFY_RATE_LIMIT } from "@/lib/limits";
import { rateLimit } from "@/lib/rate-limit";
import { stressPack } from "@/lib/stress";
import { isLecture, isStudyPack } from "@/lib/validate";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const oversized = rejectOversizedBody(request);
  if (oversized) return oversized;
  const limited = rateLimit("stress", VERIFY_RATE_LIMIT);
  if (!limited.ok) return Response.json({ error: "Too many verification requests." }, { status: 429 });

  try {
    const body = (await request.json()) as { lecture?: unknown; pack?: unknown };
    if (!isLecture(body.lecture) || !isStudyPack(body.pack)) {
      return Response.json({ error: "Lecture and study pack are required." }, { status: 400 });
    }
    const pack = await stressPack(body.lecture, body.pack);
    return Response.json({ pack });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Stress test failed.";
    return Response.json({ error: message }, { status: 500 });
  }
}
