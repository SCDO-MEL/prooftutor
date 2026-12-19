import { GEMINI_TIMEOUT_MS, MAX_LECTURE_CHARS } from "../limits";
import { lecturePlainText } from "../text";
import type { Lecture, StudyCard } from "../types";

type GeminiCard = {
  kind?: string;
  title?: string;
  body?: string;
  quote?: string;
  claim?: string;
  pageHint?: number;
  mathExpression?: string;
  mathExpected?: number;
  codeLanguage?: string;
  codeSolution?: string;
  codeTests?: Array<{ name?: string; assertion?: string }>;
};

function geminiKey(): string {
  return process.env.GEMINI_API_KEY?.trim() ?? "";
}

export function geminiConfigured(): boolean {
  return geminiKey().length > 0;
}

function asKind(value: string | undefined): StudyCard["kind"] | null {
  if (value === "concept" || value === "math" || value === "code") return value;
  return null;
}

function toCards(raw: GeminiCard[]): StudyCard[] {
  const cards: StudyCard[] = [];
  raw.slice(0, 8).forEach((item, index) => {
    const kind = asKind(item.kind);
    if (!kind || !item.title || !item.body || !item.quote || !item.claim) return;
    const card: StudyCard = {
      id: `gemini-${kind}-${index + 1}`,
      kind,
      title: item.title.slice(0, 140),
      body: item.body.slice(0, 1200),
      citations: [
        {
          quote: item.quote.slice(0, 600),
          claim: item.claim.slice(0, 400),
          pageHint: typeof item.pageHint === "number" ? item.pageHint : undefined,
        },
      ],
      practice: {
        prompt: `Check your understanding of: ${item.title}`.slice(0, 240),
        answerType: kind === "math" ? "number" : kind === "code" ? "code" : "text",
        expectedNumber: kind === "math" ? item.mathExpected : undefined,
        tolerance: 1e-4,
        keyPoints: kind === "concept" ? item.claim.split(/\s+/).slice(0, 4) : undefined,
      },
    };

    if (kind === "math" && item.mathExpression && typeof item.mathExpected === "number") {
      card.math = {
        prompt: item.body.slice(0, 240),
        steps: [{ label: "Generated expression", expression: item.mathExpression, expected: item.mathExpected }],
        finalExpression: item.mathExpression,
        expected: item.mathExpected,
        tolerance: 1e-4,
      };
    }

    if (
      kind === "code" &&
      item.codeSolution &&
      Array.isArray(item.codeTests) &&
      item.codeTests.length > 0
    ) {
      const language = item.codeLanguage === "javascript" ? "javascript" : "python";
      card.code = {
        language,
        prompt: item.body.slice(0, 240),
        starter: language === "python" ? "# Write your solution\n" : "// Write your solution\n",
        solution: item.codeSolution.slice(0, 4000),
        tests: item.codeTests
          .filter((test) => test.name && test.assertion)
          .slice(0, 6)
          .map((test) => ({ name: String(test.name).slice(0, 80), assertion: String(test.assertion).slice(0, 500) })),
      };
    }

    if (kind === "math" && !card.math) return;
    if (kind === "code" && !card.code) return;
    cards.push(card);
  });
  return cards;
}

export async function generateGeminiCards(lecture: Lecture): Promise<StudyCard[] | null> {
  const key = geminiKey();
  if (!key) return null;

  const lectureText = lecturePlainText(lecture.pages).slice(0, MAX_LECTURE_CHARS);
  const prompt = `You are generating a university study pack from the lecture below.
Return ONLY JSON with this shape:
{"cards":[{"kind":"concept"|"math"|"code","title":"...","body":"...","quote":"exact sentence copied from the lecture","claim":"short claim supported by that quote","pageHint":1,"mathExpression":"optional mathjs expression","mathExpected":0,"codeLanguage":"python"|"javascript","codeSolution":"optional source","codeTests":[{"name":"...","assertion":"python assert or javascript throw"}]}]}
Rules:
- Copy every quote verbatim from the lecture. Do not invent citations.
- Include at least 2 concept cards, 1 math card, and 1 code card when the lecture supports them.
- Math expressions may use only numbers and + - * / ^ parentheses sqrt log ln exp.
- Code tests must be deterministic.
Lecture:
${lectureText}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);
  try {
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": key,
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
        }),
        signal: controller.signal,
      },
    );
    if (!response.ok) return null;
    const payload = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
    const parsed = JSON.parse(text) as { cards?: GeminiCard[] };
    if (!Array.isArray(parsed.cards)) return null;
    const cards = toCards(parsed.cards);
    return cards.length >= 2 ? cards : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
