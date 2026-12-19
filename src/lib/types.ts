export type GenerationMode = "gemini" | "local";

export type CardKind = "concept" | "math" | "code";

export type VerificationStatus = "verified" | "flagged" | "repaired";

export type LecturePage = {
  page: number;
  section: string;
  paragraphs: string[];
};

export type Lecture = {
  id: string;
  title: string;
  course: string;
  sourceKind: "builtin" | "upload";
  filename?: string;
  pages: LecturePage[];
};

export type CitationClaim = {
  quote: string;
  claim: string;
  pageHint?: number;
  sectionHint?: string;
};

export type MathStep = {
  label: string;
  expression: string;
  expected: number;
};

export type MathPayload = {
  prompt: string;
  steps: MathStep[];
  finalExpression: string;
  expected: number;
  tolerance?: number;
  unit?: string;
};

export type CodeLanguage = "python" | "javascript";

export type CodeTest = {
  name: string;
  assertion: string;
};

export type CodePayload = {
  language: CodeLanguage;
  prompt: string;
  starter: string;
  solution: string;
  tests: CodeTest[];
};

export type PracticeSpec = {
  prompt: string;
  answerType: "text" | "number" | "code";
  expectedNumber?: number;
  tolerance?: number;
  keyPoints?: string[];
};

export type HallucinationKind = "citation" | "math" | "code";

export type StudyCard = {
  id: string;
  kind: CardKind;
  title: string;
  body: string;
  citations: CitationClaim[];
  math?: MathPayload;
  code?: CodePayload;
  practice: PracticeSpec;
  status?: VerificationStatus;
  receipt?: VerificationReceipt;
  hallucination?: {
    kind: HallucinationKind;
    note: string;
    originalBody: string;
    originalCitations: CitationClaim[];
    originalMath?: MathPayload;
    originalCode?: CodePayload;
  };
};

export type StudyPack = {
  id: string;
  lectureId: string;
  title: string;
  generationMode: GenerationMode;
  generationNote: string;
  cards: StudyCard[];
  trustScore: number;
  checksPassed: number;
  checksTotal: number;
};

export type SourceHighlight = {
  page: number;
  section: string;
  paragraph: string;
  quote: string;
  matched: boolean;
  locator: string;
};

export type CheckResult = {
  id: string;
  verifier: "citation" | "math" | "code";
  passed: boolean;
  summary: string;
  detail: Record<string, unknown>;
};

export type VerificationReceipt = {
  cardId: string;
  status: VerificationStatus;
  checks: CheckResult[];
  passed: number;
  total: number;
  hash: string;
  verifiedAt: string;
  sourceHighlights: SourceHighlight[];
  mathTrace: Array<{
    label: string;
    expression: string;
    expected: number;
    evaluated: number | null;
    passed: boolean;
  }>;
  codeTrace: {
    language: CodeLanguage | null;
    runtime: string | null;
    stdout: string;
    elapsedMs: number;
    timedOut: boolean;
    tests: Array<{ name: string; passed: boolean; error?: string }>;
  } | null;
};

export type LectureSummary = {
  id: string;
  title: string;
  course: string;
  blurb: string;
  topics: string[];
  pageCount: number;
};
