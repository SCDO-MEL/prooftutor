import { contentTokens, overlapRatio } from "./text";
import type { Lecture, StudyCard } from "./types";
import { verifyCode } from "./verify/code";
import { verifyNumericAnswer } from "./verify/math";
import { verifyCard } from "./verify/receipt";

export async function verifyPracticeAttempt(
  lecture: Lecture,
  card: StudyCard,
  attempt: string,
): Promise<{
  passed: boolean;
  summary: string;
  detail: Record<string, unknown>;
}> {
  if (card.practice.answerType === "number") {
    const expected = card.math?.expected ?? card.practice.expectedNumber;
    if (typeof expected !== "number") {
      return { passed: false, summary: "This card has no verified numeric answer.", detail: {} };
    }
    // Recompute from the expression so practice checks the math, not a stale label.
    const live = card.math ? await verifyCard(lecture, card) : null;
    const liveExpected =
      live?.mathTrace.find((row) => row.label === "Final answer")?.evaluated ?? expected;
    const result = verifyNumericAnswer(attempt, liveExpected, card.practice.tolerance ?? card.math?.tolerance ?? 1e-4);
    return { passed: result.passed, summary: result.summary, detail: { parsed: result.parsed, expected: liveExpected } };
  }

  if (card.practice.answerType === "code") {
    if (!card.code) {
      return { passed: false, summary: "This card has no code tests.", detail: {} };
    }
    const result = await verifyCode(card.code, `${card.id}-practice`, attempt);
    const passed = result.checks.length > 0 && result.checks.every((check) => check.passed);
    return {
      passed,
      summary: passed
        ? `All ${result.checks.length} sandbox tests passed.`
        : `${result.checks.filter((check) => check.passed).length}/${result.checks.length} sandbox tests passed.`,
      detail: { trace: result.trace },
    };
  }

  const keyPoints = (card.practice.keyPoints ?? contentTokens(card.citations[0]?.claim ?? card.body).slice(0, 4))
    .flatMap((point) => {
      const tokens = contentTokens(point);
      return tokens.length > 0 ? tokens : [point.toLowerCase()];
    });
  const answerTokens = new Set(contentTokens(attempt));
  const score = overlapRatio(keyPoints, answerTokens);
  const lectureHit = card.citations.some((citation) =>
    lecture.pages.some((page) => page.paragraphs.some((paragraph) => paragraph.includes(citation.quote.slice(0, 40)))),
  );
  const passed = attempt.trim().length >= 12 && score >= 0.5 && lectureHit;
  return {
    passed,
    summary: passed
      ? "Your answer covers the grounded key points from the lecture."
      : "Your answer is missing key points that the lecture uses for this claim.",
    detail: { score: Number(score.toFixed(3)), keyPoints },
  };
}
