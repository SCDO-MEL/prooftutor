import type { CheckResult, CitationClaim, Lecture, SourceHighlight } from "../types";
import { contentTokens, ngrams, normalizeText, overlapRatio, tokenize } from "../text";

export type CitationVerification = {
  checks: CheckResult[];
  highlights: SourceHighlight[];
};

type LocatedParagraph = {
  page: number;
  section: string;
  paragraph: string;
  normalized: string;
};

function locateParagraphs(lecture: Lecture): LocatedParagraph[] {
  const located: LocatedParagraph[] = [];
  for (const page of lecture.pages) {
    for (const paragraph of page.paragraphs) {
      located.push({
        page: page.page,
        section: page.section,
        paragraph,
        normalized: normalizeText(paragraph),
      });
    }
  }
  return located;
}

function findQuote(quote: string, paragraphs: LocatedParagraph[]) {
  const normalizedQuote = normalizeText(quote);
  if (!normalizedQuote) {
    return { matched: false, method: "empty", paragraph: null as LocatedParagraph | null, score: 0 };
  }

  for (const paragraph of paragraphs) {
    if (paragraph.normalized.includes(normalizedQuote)) {
      return { matched: true, method: "exact-normalized", paragraph, score: 1 };
    }
  }

  const quoteTokens = tokenize(quote);
  const quoteGrams = new Set(ngrams(quoteTokens, Math.min(3, Math.max(1, quoteTokens.length))));
  let best: LocatedParagraph | null = null;
  let bestScore = 0;
  for (const paragraph of paragraphs) {
    const paragraphGrams = new Set(ngrams(tokenize(paragraph.paragraph), Math.min(3, Math.max(1, quoteTokens.length))));
    const score = overlapRatio([...quoteGrams], paragraphGrams);
    if (score > bestScore) {
      bestScore = score;
      best = paragraph;
    }
  }

  const threshold = quoteTokens.length >= 8 ? 0.72 : 0.9;
  if (best && bestScore >= threshold && quoteTokens.length >= 6) {
    return { matched: true, method: "ngram-overlap", paragraph: best, score: bestScore };
  }

  return { matched: false, method: "ungrounded", paragraph: best, score: bestScore };
}

function claimGrounded(
  claim: string,
  quote: string,
  paragraph: LocatedParagraph | null,
  lectureText: string,
  quoteMatched: boolean,
): {
  grounded: boolean;
  score: number;
} {
  const claimTokens = contentTokens(claim);
  if (claimTokens.length === 0) return { grounded: false, score: 0 };
  const scope = paragraph ? `${quote} ${paragraph.paragraph} ${paragraph.section}` : `${quote} ${lectureText}`;
  const scopeSet = new Set(contentTokens(scope));
  const score = overlapRatio(claimTokens, scopeSet);
  const threshold = quoteMatched ? 0.34 : 0.5;
  return { grounded: score >= threshold, score };
}

export function verifyCitations(lecture: Lecture, citations: CitationClaim[], cardId: string): CitationVerification {
  const paragraphs = locateParagraphs(lecture);
  const lectureText = paragraphs.map((item) => item.paragraph).join(" ");
  const checks: CheckResult[] = [];
  const highlights: SourceHighlight[] = [];

  if (citations.length === 0) {
    checks.push({
      id: `${cardId}-citation-missing`,
      verifier: "citation",
      passed: false,
      summary: "No citation was attached, so the claim cannot be grounded in the lecture.",
      detail: { reason: "missing-citation" },
    });
    return { checks, highlights };
  }

  citations.forEach((citation, index) => {
    const quoteHit = findQuote(citation.quote, paragraphs);
    const claimHit = claimGrounded(
      citation.claim,
      citation.quote,
      quoteHit.paragraph,
      lectureText,
      quoteHit.matched,
    );
    const pageOk =
      citation.pageHint == null ||
      quoteHit.paragraph == null ||
      citation.pageHint === quoteHit.paragraph.page;
    const passed = quoteHit.matched && claimHit.grounded && pageOk;

    const locator = quoteHit.paragraph
      ? `Page ${quoteHit.paragraph.page} · ${quoteHit.paragraph.section}`
      : "No matching paragraph";

    highlights.push({
      page: quoteHit.paragraph?.page ?? citation.pageHint ?? 0,
      section: quoteHit.paragraph?.section ?? citation.sectionHint ?? "Unlocated",
      paragraph: quoteHit.paragraph?.paragraph ?? "",
      quote: citation.quote,
      matched: quoteHit.matched,
      locator,
    });

    let summary = "Quote and claim are grounded in the lecture.";
    if (!quoteHit.matched) {
      summary = "Cited quote was not found in the parsed lecture pages.";
    } else if (!claimHit.grounded) {
      summary = "The claim is not supported by the cited lecture paragraph.";
    } else if (!pageOk) {
      summary = `Quote was found on page ${quoteHit.paragraph?.page}, not the cited page ${citation.pageHint}.`;
    }

    checks.push({
      id: `${cardId}-citation-${index + 1}`,
      verifier: "citation",
      passed,
      summary,
      detail: {
        quote: citation.quote,
        claim: citation.claim,
        method: quoteHit.method,
        quoteScore: Number(quoteHit.score.toFixed(3)),
        claimScore: Number(claimHit.score.toFixed(3)),
        locator,
        pageHint: citation.pageHint ?? null,
        matchedPage: quoteHit.paragraph?.page ?? null,
      },
    });
  });

  return { checks, highlights };
}
