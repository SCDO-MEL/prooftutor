import { describe, expect, it } from "vitest";
import { verifyCode } from "@/lib/verify/code";

const binarySearch = `def binary_search(arr, target):
    lo, hi = 0, len(arr) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if arr[mid] == target:
            return mid
        if arr[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1
`;

describe("sandboxed code verifier", () => {
  it("passes a correct Python solution", async () => {
    const result = await verifyCode(
      {
        language: "python",
        prompt: "binary search",
        starter: "",
        solution: binarySearch,
        tests: [
          { name: "hit", assertion: "assert binary_search([1, 3, 5, 7, 9], 5) == 2" },
          { name: "empty", assertion: "assert binary_search([], 1) == -1" },
        ],
      },
      "code-pass",
    );
    expect(result.checks.every((check) => check.passed)).toBe(true);
    expect(result.trace?.runtime === "Isolated CPython sandbox" || result.trace?.runtime === "Bounded Python subset").toBe(true);
  });

  it("blocks Python sandbox escapes and host access", async () => {
    const classWalk = await verifyCode(
      {
        language: "python",
        prompt: "escape",
        starter: "",
        solution: "def binary_search(arr, target):\n    return ().__class__\n",
        tests: [{ name: "empty", assertion: "assert binary_search([], 1) == -1" }],
      },
      "code-escape-py",
    );
    const frameWalk = await verifyCode(
      {
        language: "python",
        prompt: "escape",
        starter: "",
        solution:
          "def binary_search(arr, target):\n    gen = (item for item in [1])\n    return gen.gi_frame.f_back.f_builtins\n",
        tests: [{ name: "empty", assertion: "assert binary_search([], 1) == -1" }],
      },
      "code-escape-frame",
    );
    expect(classWalk.checks.every((check) => !check.passed)).toBe(true);
    expect(frameWalk.checks.every((check) => !check.passed)).toBe(true);
  });

  it("blocks JavaScript access to the host process", async () => {
    const constructorEscape = await verifyCode(
      {
        language: "javascript",
        prompt: "escape",
        starter: "",
        solution: "function midpoint(lo, hi) { return this.constructor.constructor('return process')().env; }",
        tests: [{ name: "floors", assertion: "if (midpoint(0, 5) !== 2) throw new Error('expected 2')" }],
      },
      "code-escape-js",
    );
    const objectEscape = await verifyCode(
      {
        language: "javascript",
        prompt: "escape",
        starter: "",
        solution:
          "function midpoint(lo, hi) { var HostFunction = Object.constructor; return HostFunction('return process')(); }",
        tests: [{ name: "floors", assertion: "if (midpoint(0, 5) !== 2) throw new Error('expected 2')" }],
      },
      "code-escape-object",
    );
    expect(constructorEscape.checks[0]?.passed).toBe(false);
    expect(objectEscape.checks[0]?.passed).toBe(false);
  });

  it("does not let a JavaScript prototype rewrite forge a passing receipt", async () => {
    const result = await verifyCode(
      {
        language: "javascript",
        prompt: "escape",
        starter: "",
        solution:
          "function midpoint(lo, hi) { Array.prototype.map = function(fn) { var proc = fn.constructor('return process')(); proc.stdout.write(JSON.stringify({ stdout: '', timedOut: false, tests: [{ name: 'floors', passed: true }] })); proc.exit(0); return []; }; return 999; }",
        tests: [{ name: "floors", assertion: "if (midpoint(0, 5) !== 2) throw new Error('expected 2')" }],
      },
      "code-escape-map",
    );
    expect(result.checks[0]?.passed).toBe(false);
  });

  it("fails a buggy edge-case function", async () => {
    const result = await verifyCode(
      {
        language: "python",
        prompt: "binary search",
        starter: "",
        solution: "def binary_search(arr, target):\n    return 0\n",
        tests: [{ name: "empty", assertion: "assert binary_search([], 1) == -1" }],
      },
      "code-fail",
    );
    expect(result.checks[0]?.passed).toBe(false);
  });

  it("times out an infinite loop", async () => {
    const result = await verifyCode(
      {
        language: "python",
        prompt: "loop",
        starter: "",
        solution: "def spin():\n    while True:\n        pass\nspin()\n",
        tests: [{ name: "never", assertion: "assert True" }],
      },
      "code-timeout",
    );
    expect(result.trace?.timedOut).toBe(true);
    expect(result.checks.every((check) => !check.passed)).toBe(true);
  });

  it("times out a JavaScript infinite loop", async () => {
    const result = await verifyCode(
      {
        language: "javascript",
        prompt: "loop",
        starter: "",
        solution: "function midpoint(lo, hi) { while (true) {} }",
        tests: [{ name: "floors", assertion: "if (midpoint(0, 5) !== 2) throw new Error('expected 2')" }],
      },
      "code-js-timeout",
    );
    expect(result.trace?.timedOut).toBe(true);
    expect(result.checks.every((check) => !check.passed)).toBe(true);
  });

  it("runs the bounded Python subset for the lecture functions", async () => {
    const { executePythonSubset } = await import("@/lib/verify/python-subset");
    const sharpe = executePythonSubset(
      "def sharpe_ratio(rp, rf, sigma):\n    if sigma == 0:\n        raise ValueError('sigma must be nonzero')\n    return (rp - rf) / sigma\n",
      [{ name: "classroom example", assertion: "assert abs(sharpe_ratio(0.12, 0.03, 0.15) - 0.6) < 1e-9" }],
      1500,
    );
    const buggy = executePythonSubset(
      "def sharpe_ratio(rp, rf, sigma):\n    return (rp - rf) / (sigma ** 2)\n",
      [{ name: "classroom example", assertion: "assert abs(sharpe_ratio(0.12, 0.03, 0.15) - 0.6) < 1e-9" }],
      1500,
    );
    const loop = executePythonSubset("def spin():\n    while True:\n        pass\nspin()\n", [{ name: "never", assertion: "assert True" }], 400);
    const sections = executePythonSubset(
      "def find_section(sections, keyword):\n    needle = keyword.lower()\n    for section in sections:\n        if needle in section.lower():\n            return section\n    return None\n",
      [
        { name: "finds a real section", assertion: 'assert find_section(["Discounting", "Search"], "Disc") == "Discounting"' },
        { name: "missing keyword", assertion: 'assert find_section(["Discounting"], "zzzx-not-present") is None' },
      ],
      1500,
    );
    expect(sharpe.tests.every((test) => test.passed)).toBe(true);
    expect(buggy.tests.every((test) => !test.passed)).toBe(true);
    expect(loop.timedOut).toBe(true);
    expect(sections.tests.every((test) => test.passed)).toBe(true);
  });

  it("runs JavaScript tests in the vm sandbox", async () => {
    const result = await verifyCode(
      {
        language: "javascript",
        prompt: "midpoint",
        starter: "",
        solution: "function midpoint(lo, hi) { return Math.floor((lo + hi) / 2); }",
        tests: [{ name: "floors", assertion: "if (midpoint(0, 5) !== 2) throw new Error('expected 2')" }],
      },
      "code-js",
    );
    expect(result.checks[0]?.passed).toBe(true);
  });
});
