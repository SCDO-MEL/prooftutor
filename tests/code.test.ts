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
    expect(result.trace?.runtime).toContain("CPython");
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
