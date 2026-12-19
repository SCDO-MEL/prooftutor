import { describe, expect, it } from "vitest";
import { evaluateExpression, verifyMath, verifyNumericAnswer } from "@/lib/verify/math";

describe("math verifier", () => {
  it("evaluates the classroom Sharpe ratio", () => {
    expect(evaluateExpression("(0.12 - 0.03) / 0.15")).toBeCloseTo(0.6, 10);
    const result = verifyMath(
      {
        prompt: "Sharpe",
        steps: [
          { label: "Excess return", expression: "0.12 - 0.03", expected: 0.09 },
          { label: "Sharpe ratio", expression: "0.09 / 0.15", expected: 0.6 },
        ],
        finalExpression: "(0.12 - 0.03) / 0.15",
        expected: 0.6,
      },
      "math-pass",
    );
    expect(result.checks.every((check) => check.passed)).toBe(true);
  });

  it("flags a wrong claimed result", () => {
    const result = verifyMath(
      {
        prompt: "Sharpe",
        steps: [{ label: "Sharpe ratio", expression: "0.09 / 0.15", expected: 1.85 }],
        finalExpression: "(0.12 - 0.03) / 0.15",
        expected: 1.85,
      },
      "math-fail",
    );
    expect(result.checks.some((check) => !check.passed)).toBe(true);
    expect(result.trace.at(-1)?.evaluated).toBeCloseTo(0.6, 10);
  });

  it("rejects unsafe expressions and checks a student number", () => {
    expect(() => evaluateExpression("process.exit(1)")).toThrow();
    expect(verifyNumericAnswer("0.6", 0.6).passed).toBe(true);
    expect(verifyNumericAnswer("0.06", 0.6).passed).toBe(false);
  });
});
