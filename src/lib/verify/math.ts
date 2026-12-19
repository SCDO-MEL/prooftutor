import { create, all, type MathJsInstance } from "mathjs";
import type { CheckResult, MathPayload } from "../types";

const math: MathJsInstance = create(all, {});

const ALLOWED_IDENTIFIERS = new Set([
  "sqrt",
  "log",
  "log10",
  "ln",
  "exp",
  "abs",
  "min",
  "max",
  "pow",
  "sin",
  "cos",
  "tan",
  "pi",
  "e",
  "normcdf",
]);

function normcdf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const abs = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * abs);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const erf = 1 - ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-abs * abs);
  return 0.5 * (1 + sign * erf);
}

const SCOPE = {
  normcdf,
  ln: (value: number) => Math.log(value),
};

export function assertSafeExpression(expression: string): void {
  const trimmed = expression.trim();
  if (!trimmed || trimmed.length > 240) {
    throw new Error("Expression is empty or too long.");
  }
  if (!/^[0-9a-zA-Z_+\-*/().,\s^]+$/.test(trimmed)) {
    throw new Error("Expression contains characters outside the math verifier alphabet.");
  }
  const identifiers = trimmed.match(/[A-Za-z_][A-Za-z0-9_]*/g) ?? [];
  for (const identifier of identifiers) {
    if (!ALLOWED_IDENTIFIERS.has(identifier)) {
      throw new Error(`Identifier "${identifier}" is not allowed in the math verifier.`);
    }
  }
}

export function evaluateExpression(expression: string): number {
  assertSafeExpression(expression);
  const compiled = math.compile(expression.replace(/\^/g, "^"));
  const value = compiled.evaluate(SCOPE);
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric)) {
    throw new Error("Expression did not evaluate to a finite number.");
  }
  return numeric;
}

function nearlyEqual(actual: number, expected: number, tolerance: number): boolean {
  return Math.abs(actual - expected) <= tolerance;
}

export type MathVerification = {
  checks: CheckResult[];
  trace: Array<{
    label: string;
    expression: string;
    expected: number;
    evaluated: number | null;
    passed: boolean;
  }>;
};

export function verifyMath(payload: MathPayload | undefined, cardId: string): MathVerification {
  if (!payload) {
    return { checks: [], trace: [] };
  }

  const tolerance = payload.tolerance ?? 1e-6;
  const trace: MathVerification["trace"] = [];
  const checks: CheckResult[] = [];

  const rows = [
    ...payload.steps.map((step) => ({
      label: step.label,
      expression: step.expression,
      expected: step.expected,
    })),
    {
      label: "Final answer",
      expression: payload.finalExpression,
      expected: payload.expected,
    },
  ];

  rows.forEach((row, index) => {
    let evaluated: number | null = null;
    let passed = false;
    let summary = "";
    try {
      evaluated = evaluateExpression(row.expression);
      passed = nearlyEqual(evaluated, row.expected, tolerance);
      summary = passed
        ? `${row.label}: evaluated ${evaluated} matches expected ${row.expected}.`
        : `${row.label}: evaluated ${evaluated} but the card claimed ${row.expected}.`;
    } catch (error) {
      summary = `${row.label}: ${error instanceof Error ? error.message : "evaluation failed"}`;
    }

    trace.push({
      label: row.label,
      expression: row.expression,
      expected: row.expected,
      evaluated,
      passed,
    });

    checks.push({
      id: `${cardId}-math-${index + 1}`,
      verifier: "math",
      passed,
      summary,
      detail: {
        expression: row.expression,
        expected: row.expected,
        evaluated,
        tolerance,
        delta: evaluated == null ? null : Math.abs(evaluated - row.expected),
      },
    });
  });

  return { checks, trace };
}

export function verifyNumericAnswer(answer: string, expected: number, tolerance = 1e-4): {
  passed: boolean;
  parsed: number | null;
  summary: string;
} {
  const parsed = Number(String(answer).trim().replace(/,/g, ""));
  if (!Number.isFinite(parsed)) {
    return { passed: false, parsed: null, summary: "Answer is not a finite number." };
  }
  const passed = nearlyEqual(parsed, expected, tolerance);
  return {
    passed,
    parsed,
    summary: passed
      ? `Submitted ${parsed} matches the verified value ${expected}.`
      : `Submitted ${parsed} does not match the verified value ${expected}.`,
  };
}
