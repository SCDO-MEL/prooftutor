import { describe, expect, it } from "vitest";
import { POST as generatePost } from "@/app/api/generate/route";
import { POST as ingestPost } from "@/app/api/ingest/route";
import { POST as practicePost } from "@/app/api/practice/route";
import { POST as repairPost } from "@/app/api/repair/route";
import { GET as statusGet } from "@/app/api/status/route";
import { POST as stressPost } from "@/app/api/stress/route";
import { lectureFromText } from "@/lib/ingest";
import type { Lecture, StudyPack } from "@/lib/types";

async function json(response: Response) {
  return response.json() as Promise<Record<string, unknown>>;
}

describe("API routes", () => {
  it("reports local generation when no Gemini key is required", async () => {
    const response = await statusGet();
    const body = await json(response);
    expect(body.verification).toBe("deterministic-live");
    expect(body.label === "Built-in Local Engine" || body.label === "Gemini AI").toBe(true);
  });

  it("loads a built-in pack, generates a verified study pack, and survives the stress test", async () => {
    const ingest = await ingestPost(
      new Request("http://localhost/api/ingest", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ packId: "algorithms-python" }),
      }),
    );
    const ingestBody = (await json(ingest)) as { lecture: Lecture };
    expect(ingest.status).toBe(200);
    expect(ingestBody.lecture.pages.length).toBeGreaterThan(2);

    const generated = await generatePost(
      new Request("http://localhost/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lecture: ingestBody.lecture, preferGemini: false }),
      }),
    );
    const generatedBody = (await json(generated)) as { pack: StudyPack };
    expect(generated.status).toBe(200);
    expect(generatedBody.pack.cards.length).toBeGreaterThan(3);
    expect(generatedBody.pack.cards.every((card) => card.status === "verified")).toBe(true);
    expect(generatedBody.pack.trustScore).toBe(100);

    const stressed = await stressPost(
      new Request("http://localhost/api/stress", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lecture: ingestBody.lecture, pack: generatedBody.pack }),
      }),
    );
    const stressedBody = (await json(stressed)) as { pack: StudyPack };
    expect(stressedBody.pack.cards.some((card) => card.status === "flagged")).toBe(true);
    expect(stressedBody.pack.trustScore).toBeLessThan(100);

    const repaired = await repairPost(
      new Request("http://localhost/api/repair", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lecture: ingestBody.lecture, pack: stressedBody.pack }),
      }),
    );
    const repairedBody = (await json(repaired)) as { pack: StudyPack };
    expect(repairedBody.pack.cards.every((card) => card.status === "repaired" || card.status === "verified")).toBe(
      true,
    );
    expect(repairedBody.pack.trustScore).toBe(100);

    const mathCard = repairedBody.pack.cards.find((card) => card.kind === "math");
    expect(mathCard).toBeTruthy();
    const practice = await practicePost(
      new Request("http://localhost/api/practice", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          lecture: ingestBody.lecture,
          card: mathCard,
          attempt: String(mathCard?.math?.expected),
        }),
      }),
    );
    const practiceBody = (await json(practice)) as { result: { passed: boolean } };
    expect(practiceBody.result.passed).toBe(true);
  });

  it("parses an uploaded markdown lecture and verifies the generated pack", async () => {
    const lecture = lectureFromText(
      "Uploaded notes",
      "# Discounting\n\nA cash flow of 100 is worth less later. The notes record 10 + 5 = 15 as a warm-up sum.\n\n# Search\n\nBinary search needs a sorted array.",
    );
    const generated = await generatePost(
      new Request("http://localhost/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lecture, preferGemini: false }),
      }),
    );
    const body = (await json(generated)) as { pack: StudyPack };
    expect(generated.status).toBe(200);
    expect(body.pack.generationMode).toBe("local");
    expect(body.pack.cards.some((card) => card.kind === "concept")).toBe(true);
    expect(body.pack.cards.every((card) => card.receipt && card.receipt.hash.length === 64)).toBe(true);
  });
});
