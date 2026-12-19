import { contentTokens } from "../text";
import type { Lecture, StudyCard } from "../types";
import { curatedCards } from "./packs";

function informativeParagraphs(lecture: Lecture) {
  const rows: Array<{ page: number; section: string; paragraph: string; score: number }> = [];
  for (const page of lecture.pages) {
    for (const paragraph of page.paragraphs) {
      const tokens = contentTokens(paragraph);
      const numeric = /\d/.test(paragraph) ? 2 : 0;
      const definition = /\b(defined|definition|equals|formula|return|eigenvalue|derivative)\b/i.test(paragraph)
        ? 2
        : 0;
      rows.push({
        page: page.page,
        section: page.section,
        paragraph,
        score: tokens.length + numeric + definition,
      });
    }
  }
  return rows.sort((a, b) => b.score - a.score);
}

function extractEquation(lecture: Lecture) {
  const pattern =
    /(-?\d+(?:\.\d+)?)\s*([+\-*/])\s*(-?\d+(?:\.\d+)?)\s*=\s*(-?\d+(?:\.\d+)?)/;
  for (const page of lecture.pages) {
    for (const paragraph of page.paragraphs) {
      const match = paragraph.match(pattern);
      if (!match) continue;
      const left = Number(match[1]);
      const right = Number(match[3]);
      const claimed = Number(match[4]);
      const op = match[2];
      const expression = `${left} ${op} ${right}`;
      return { page: page.page, section: page.section, paragraph, expression, claimed, quote: match[0] };
    }
  }
  return null;
}

function extractedFunctionName(source: string): string {
  const match = source.match(/def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/);
  return match?.[1] ?? "solution";
}

function extractCodeBlock(lecture: Lecture): string | null {
  const text = lecture.pages.flatMap((page) => page.paragraphs).join("\n\n");
  const fence = text.match(/```(?:python|py)?\n([\s\S]*?)```/i);
  if (fence?.[1]?.includes("def ")) return fence[1].trim();
  return null;
}

export function generateLocalCards(lecture: Lecture): StudyCard[] {
  const curated = curatedCards(lecture);
  if (curated) return curated;

  const cards: StudyCard[] = [];
  const ranked = informativeParagraphs(lecture).slice(0, 4);

  ranked.forEach((row, index) => {
    const exactQuote = row.paragraph;
    cards.push({
      id: `upload-concept-${index + 1}`,
      kind: "concept",
      title: row.section,
      body: `Extractive summary from page ${row.page}: ${row.paragraph}`,
      citations: [
        {
          quote: exactQuote,
          claim: row.paragraph.slice(0, 180),
          pageHint: row.page,
          sectionHint: row.section,
        },
      ],
      practice: {
        prompt: `Restate the key point from page ${row.page} in your own words.`,
        answerType: "text",
        keyPoints: contentTokens(row.paragraph).slice(0, 4),
      },
    });
  });

  const equation = extractEquation(lecture);
  if (equation) {
    cards.push({
      id: "upload-math-1",
      kind: "math",
      title: "Checked arithmetic from the notes",
      body: `The notes state ${equation.quote}. The verifier recomputes the expression independently.`,
      citations: [
        {
          quote: equation.paragraph,
          claim: `The notes state the equation ${equation.quote}.`,
          pageHint: equation.page,
          sectionHint: equation.section,
        },
      ],
      math: {
        prompt: `Evaluate ${equation.expression}.`,
        steps: [{ label: "Stated equation", expression: equation.expression, expected: equation.claimed }],
        finalExpression: equation.expression,
        expected: equation.claimed,
        tolerance: 1e-6,
      },
      practice: {
        prompt: `Enter the value of ${equation.expression}.`,
        answerType: "number",
        expectedNumber: equation.claimed,
        tolerance: 1e-4,
      },
    });
  } else {
    const numeric = ranked.find((row) => /\d/.test(row.paragraph));
    if (numeric) {
      const numbers = numeric.paragraph.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
      if (numbers.length >= 2) {
        const expression = `${numbers[0]} + ${numbers[1]}`;
        const expected = numbers[0] + numbers[1];
        cards.push({
          id: "upload-math-1",
          kind: "math",
          title: "Arithmetic check on figures from the notes",
          body: `Two figures appear on page ${numeric.page}. This card does not claim the notes added them; it asks the verifier to recompute a transparent sum of those stated figures.`,
          citations: [
            {
              quote: numeric.paragraph,
              claim: numeric.paragraph.slice(0, 180),
              pageHint: numeric.page,
            },
          ],
          math: {
            prompt: `Add the first two figures stated on page ${numeric.page}.`,
            steps: [{ label: "Sum of stated figures", expression, expected }],
            finalExpression: expression,
            expected,
            tolerance: 1e-9,
          },
          practice: {
            prompt: `Enter ${expression}.`,
            answerType: "number",
            expectedNumber: expected,
            tolerance: 1e-6,
          },
        });
      }
    }
  }

  const extracted = extractCodeBlock(lecture);
  const sectionTitles = lecture.pages.map((page) => page.section);
  cards.push({
    id: "upload-code-1",
    kind: "code",
    title: extracted ? "Run the extracted lecture function" : "Locate a lecture section",
    body: extracted
      ? "A Python function was extracted from the uploaded notes and is executed against smoke tests in the sandbox."
      : "Practice a small function that returns the first lecture page whose section title contains a keyword.",
    citations: [
      {
        quote: lecture.pages[0]?.paragraphs[0] ?? lecture.title,
        claim: (lecture.pages[0]?.paragraphs[0] ?? lecture.title).slice(0, 180),
        pageHint: lecture.pages[0]?.page ?? 1,
      },
    ],
    code: extracted
      ? {
          language: "python",
          prompt: "The extracted function is executed as written.",
          starter: extracted,
          solution: extracted,
          tests: [
            {
              name: "defines a function",
              assertion: `assert callable(${extractedFunctionName(extracted)})`,
            },
          ],
        }
      : {
          language: "python",
          prompt: "Implement find_section(sections, keyword).",
          starter: "def find_section(sections, keyword):\n    # Return the first section containing keyword, ignoring case\n    pass\n",
          solution:
            "def find_section(sections, keyword):\n    needle = keyword.lower()\n    for section in sections:\n        if needle in section.lower():\n            return section\n    return None\n",
          tests: [
            {
              name: "finds a real section",
              assertion: `assert find_section(${JSON.stringify(sectionTitles)}, ${JSON.stringify(
                (sectionTitles[0] ?? "Notes").slice(0, 4),
              )}) == ${JSON.stringify(sectionTitles[0] ?? "Notes")}`,
            },
            {
              name: "missing keyword",
              assertion: `assert find_section(${JSON.stringify(sectionTitles)}, "zzzx-not-present") is None`,
            },
          ],
        },
    practice: {
      prompt: "Edit the function and run the verifier on your attempt.",
      answerType: "code",
    },
  });

  return cards;
}
