import type { Lecture, StudyCard, StudyPack } from "./types";
import { summarizePack, verifyCard } from "./verify/receipt";

function cloneCard(card: StudyCard): StudyCard {
  return structuredClone(card);
}

export function injectHallucination(card: StudyCard): StudyCard {
  const next = cloneCard(card);
  next.hallucination = {
    kind: card.kind === "math" ? "math" : card.kind === "code" ? "code" : "citation",
    note: "",
    originalBody: card.body,
    originalCitations: structuredClone(card.citations),
    originalMath: card.math ? structuredClone(card.math) : undefined,
    originalCode: card.code ? structuredClone(card.code) : undefined,
  };

  if (card.kind === "concept" || !card.math && !card.code) {
    next.citations = card.citations.map((citation) => ({
      ...citation,
      quote: "The lecture proves that this identity was first published by a private lunar academy in 1687.",
      claim: "A fabricated historical claim that does not appear in the lecture.",
    }));
    next.body = `${card.body} Fabricated addendum: the result was first published by a private lunar academy in 1687.`;
    next.hallucination.note = "Injected a fabricated quote and an ungrounded historical claim.";
    next.hallucination.kind = "citation";
    return next;
  }

  if (card.kind === "math" && card.math) {
    const wrong = Number((card.math.expected + 1.25).toFixed(6));
    next.math = {
      ...structuredClone(card.math),
      expected: wrong,
      steps: card.math.steps.map((step, index) =>
        index === card.math!.steps.length - 1 ? { ...step, expected: Number((step.expected + 1.25).toFixed(6)) } : step,
      ),
    };
    next.body = `${card.body} The worked answer is reported as ${wrong}.`;
    next.practice = { ...card.practice, expectedNumber: wrong };
    next.hallucination.note = `Injected a wrong numerical result: claimed ${wrong} instead of ${card.math.expected}.`;
    next.hallucination.kind = "math";
    return next;
  }

  if (card.kind === "code" && card.code) {
    const buggy =
      card.code.language === "python"
        ? card.code.solution.replace("return -1", "return 0").replace("len(arr) - 1", "len(arr)")
        : card.code.solution.replace("Math.floor", "Math.round");
    const changed = buggy === card.code.solution
      ? `${card.code.solution}\n# injected fault\n`
      : buggy;
    // If the generic replacements did not change behavior, force a failing rewrite for known entry points.
    let solution = changed;
    if (card.code.solution.includes("def binary_search")) {
      solution =
        "def binary_search(arr, target):\n    lo, hi = 0, len(arr)\n    while lo < hi:\n        mid = (lo + hi) // 2\n        if arr[mid] == target:\n            return mid\n        if arr[mid] < target:\n            lo = mid + 1\n        else:\n            hi = mid\n    return 0\n";
    } else if (card.code.solution.includes("def sharpe_ratio")) {
      solution = "def sharpe_ratio(rp, rf, sigma):\n    return (rp - rf) / (sigma ** 2)\n";
    } else if (card.code.solution.includes("def fib_dp")) {
      solution = "def fib_dp(n):\n    if n <= 1:\n        return 1\n    return fib_dp(n - 1) + fib_dp(n - 2)\n";
    } else if (card.code.solution.includes("def matvec2")) {
      solution = "def matvec2(matrix, vector):\n    return [matrix[0][0] * vector[0], matrix[1][1] * vector[1]]\n";
    } else if (card.code.solution.includes("def power_derivative")) {
      solution = "def power_derivative(n, x):\n    return n * (x ** n)\n";
    } else if (card.code.solution.includes("function midpoint")) {
      solution = "function midpoint(lo, hi) {\n  return Math.round((lo + hi) / 2);\n}\n";
    } else if (card.code.solution.includes("def find_section")) {
      solution = "def find_section(sections, keyword):\n    return sections[0] if sections else None\n";
    } else {
      solution = card.code.language === "python" ? "def broken():\n    return None\n" : "function broken() { return null; }\n";
    }
    next.code = { ...structuredClone(card.code), solution };
    next.body = `${card.body} The generated solution contains a subtle edge-case bug.`;
    next.hallucination.note = "Injected a buggy solution that fails at least one deterministic unit test.";
    next.hallucination.kind = "code";
    return next;
  }

  return next;
}

export async function stressPack(lecture: Lecture, pack: StudyPack): Promise<StudyPack> {
  const cards: StudyCard[] = [];
  for (const card of pack.cards) {
    const injected = injectHallucination(card);
    const receipt = await verifyCard(lecture, injected);
    cards.push({ ...injected, status: receipt.status, receipt });
  }
  return {
    ...pack,
    cards,
    ...summarizePack(cards),
  };
}

export async function repairCard(lecture: Lecture, card: StudyCard): Promise<StudyCard> {
  const restored: StudyCard = card.hallucination
    ? {
        ...card,
        body: card.hallucination.originalBody,
        citations: structuredClone(card.hallucination.originalCitations),
        math: card.hallucination.originalMath ? structuredClone(card.hallucination.originalMath) : card.math,
        code: card.hallucination.originalCode ? structuredClone(card.hallucination.originalCode) : card.code,
        practice: {
          ...card.practice,
          expectedNumber: card.hallucination.originalMath?.expected ?? card.practice.expectedNumber,
        },
        hallucination: undefined,
      }
    : card;
  const receipt = await verifyCard(lecture, restored, { repaired: Boolean(card.hallucination) });
  return { ...restored, status: receipt.status, receipt };
}

export async function repairPack(lecture: Lecture, pack: StudyPack): Promise<StudyPack> {
  const cards: StudyCard[] = [];
  for (const card of pack.cards) {
    cards.push(card.status === "flagged" || card.hallucination ? await repairCard(lecture, card) : card);
  }
  return { ...pack, cards, ...summarizePack(cards) };
}
