import { sha256Json } from "../hash";
import type { Lecture, StudyCard, VerificationReceipt, VerificationStatus } from "../types";
import { verifyCitations } from "./citation";
import { verifyCode } from "./code";
import { verifyMath } from "./math";

export async function verifyCard(
  lecture: Lecture,
  card: StudyCard,
  options?: { repaired?: boolean; codeOverride?: string },
): Promise<VerificationReceipt> {
  const citation = verifyCitations(lecture, card.citations, card.id);
  const math = card.kind === "math" || card.math ? verifyMath(card.math, card.id) : { checks: [], trace: [] };
  const code =
    card.kind === "code" || card.code
      ? await verifyCode(card.code, card.id, options?.codeOverride)
      : { checks: [], trace: null };

  const checks = [...citation.checks, ...math.checks, ...code.checks];
  const passed = checks.filter((check) => check.passed).length;
  const total = checks.length;
  const allPassed = total > 0 && passed === total;
  const status: VerificationStatus = allPassed ? (options?.repaired ? "repaired" : "verified") : "flagged";

  const receiptBase = {
    cardId: card.id,
    status,
    checks,
    passed,
    total,
    verifiedAt: new Date().toISOString(),
    sourceHighlights: citation.highlights,
    mathTrace: math.trace,
    codeTrace: code.trace,
  };

  const hash = sha256Json({
    lectureId: lecture.id,
    cardId: card.id,
    citations: card.citations,
    math: card.math ?? null,
    code: card.code
      ? {
          language: card.code.language,
          solution: options?.codeOverride ?? card.code.solution,
          tests: card.code.tests,
        }
      : null,
    checks: checks.map((check) => ({
      id: check.id,
      passed: check.passed,
      summary: check.summary,
    })),
  });

  return { ...receiptBase, hash };
}

export function summarizePack(cards: StudyCard[]): {
  trustScore: number;
  checksPassed: number;
  checksTotal: number;
} {
  const checksPassed = cards.reduce((sum, card) => sum + (card.receipt?.passed ?? 0), 0);
  const checksTotal = cards.reduce((sum, card) => sum + (card.receipt?.total ?? 0), 0);
  const trustScore = checksTotal === 0 ? 0 : Math.round((checksPassed / checksTotal) * 100);
  return { trustScore, checksPassed, checksTotal };
}
