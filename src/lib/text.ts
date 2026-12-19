const STOPWORDS = new Set([
  "the", "a", "an", "and", "or", "of", "to", "in", "on", "for", "is", "are",
  "was", "were", "be", "by", "with", "as", "that", "this", "it", "from", "at",
  "into", "than", "then", "so", "if", "we", "you", "they", "their", "its",
  "can", "may", "not", "but", "also", "using", "used", "use",
]);

export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenize(value: string): string[] {
  const normalized = normalizeText(value);
  return normalized ? normalized.split(" ") : [];
}

export function contentTokens(value: string): string[] {
  return tokenize(value).filter((token) => (token.length > 2 || /\d/.test(token)) && !STOPWORDS.has(token));
}

export function ngrams(tokens: string[], n: number): string[] {
  if (tokens.length < n) return tokens.length ? [tokens.join(" ")] : [];
  const grams: string[] = [];
  for (let i = 0; i <= tokens.length - n; i += 1) {
    grams.push(tokens.slice(i, i + n).join(" "));
  }
  return grams;
}

export function overlapRatio(needles: string[], haystack: Set<string>): number {
  if (needles.length === 0) return 0;
  let hits = 0;
  for (const needle of needles) {
    if (haystack.has(needle)) hits += 1;
  }
  return hits / needles.length;
}

export function splitParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((part) => part.replace(/\s+/g, " ").trim())
    .filter((part) => part.length > 0);
}

export function lecturePlainText(pages: { page: number; section: string; paragraphs: string[] }[]): string {
  return pages
    .map((page) => `Page ${page.page} · ${page.section}\n${page.paragraphs.join("\n\n")}`)
    .join("\n\n");
}
