import { geminiConfigured } from "@/lib/generate/gemini";

export const runtime = "nodejs";

export async function GET() {
  const gemini = geminiConfigured();
  return Response.json({
    generationMode: gemini ? "gemini" : "local",
    geminiAvailable: gemini,
    verification: "deterministic-live",
    label: gemini ? "Gemini AI" : "Built-in Local Engine",
    note: "Verification is always 100% deterministic and live, independent of the generation mode.",
  });
}
