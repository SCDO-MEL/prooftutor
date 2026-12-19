import { spawn, spawnSync } from "node:child_process";
import { CODE_TIMEOUT_MS, MAX_CODE_CHARS } from "../limits";
import type { CheckResult, CodeLanguage, CodePayload } from "../types";
import { JS_RUNNER } from "./js-runner";
import { PYTHON_HARNESS } from "./python-harness";

export type CodeVerification = {
  checks: CheckResult[];
  trace: {
    language: CodeLanguage | null;
    runtime: string | null;
    stdout: string;
    elapsedMs: number;
    timedOut: boolean;
    tests: Array<{ name: string; passed: boolean; error?: string }>;
  } | null;
};

type Execution = {
  runtime: string;
  stdout: string;
  elapsedMs: number;
  timedOut: boolean;
  tests: Array<{ name: string; passed: boolean; error?: string }>;
};

const MAX_TESTS = 8;
const MAX_IN_FLIGHT = 2;
let inFlight = 0;
const waiters: Array<() => void> = [];

let unshareReady: boolean | null = null;

function canUnshare(): boolean {
  if (unshareReady != null) return unshareReady;
  const probe = spawnSync(
    "/usr/bin/unshare",
    ["--user", "--map-root-user", "--net", "--pid", "--fork", "--mount-proc", "--", "/usr/bin/python3", "-I", "-S", "-c", "print(1)"],
    { encoding: "utf8", timeout: 2000, env: { PATH: "/usr/bin:/bin", NODE_ENV: "production" } },
  );
  unshareReady = probe.status === 0 && probe.stdout.trim() === "1";
  return unshareReady;
}

async function withSlot<T>(work: () => Promise<T>): Promise<T> {
  if (inFlight >= MAX_IN_FLIGHT) {
    await new Promise<void>((resolve) => waiters.push(resolve));
  }
  inFlight += 1;
  try {
    return await work();
  } finally {
    inFlight -= 1;
    waiters.shift()?.();
  }
}

function rejectUnsafeSource(source: string): string | null {
  if (source.length > MAX_CODE_CHARS) return "Code exceeds the sandbox length limit.";
  return null;
}

function runChild(
  command: string,
  args: string[],
  input: string,
  timeoutMs: number,
  runtime: string,
  tests: CodePayload["tests"],
): Promise<Execution> {
  const started = Date.now();
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      stdio: ["pipe", "pipe", "pipe"],
      env: {
        NODE_ENV: "production",
        PATH: "/usr/bin:/bin",
        PYTHONIOENCODING: "utf-8",
        PYTHONDONTWRITEBYTECODE: "1",
      },
    });

    let stdout = "";
    let stderr = "";
    let settled = false;

    const finish = (result: Execution) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      finish({
        runtime,
        stdout: stdout.slice(0, 4000),
        elapsedMs: Date.now() - started,
        timedOut: true,
        tests: tests.map((test) => ({
          name: test.name,
          passed: false,
          error: `Timed out after ${timeoutMs} ms`,
        })),
      });
    }, timeoutMs);

    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
      if (stdout.length > 20_000) child.kill("SIGKILL");
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      finish({
        runtime,
        stdout: "",
        elapsedMs: Date.now() - started,
        timedOut: false,
        tests: tests.map((test) => ({ name: test.name, passed: false, error: error.message })),
      });
    });
    child.on("close", () => {
      clearTimeout(timer);
      if (settled) return;
      const line = stdout.trim().split("\n").filter(Boolean).at(-1) ?? "";
      try {
        const parsed = JSON.parse(line) as {
          stdout?: string;
          timedOut?: boolean;
          tests?: Array<{ name: string; passed: boolean; error?: string }>;
        };
        finish({
          runtime,
          stdout: (parsed.stdout ?? "").slice(0, 4000),
          elapsedMs: Date.now() - started,
          timedOut: Boolean(parsed.timedOut),
          tests: parsed.tests ?? tests.map((test) => ({ name: test.name, passed: false, error: "No test output" })),
        });
      } catch {
        finish({
          runtime,
          stdout: stdout.slice(0, 4000),
          elapsedMs: Date.now() - started,
          timedOut: false,
          tests: tests.map((test) => ({
            name: test.name,
            passed: false,
            error: (stderr || stdout || "Sandbox produced no JSON result").slice(0, 500),
          })),
        });
      }
    });

    child.stdin.write(input);
    child.stdin.end();
  });
}

function unavailable(tests: CodePayload["tests"], runtime: string): Promise<Execution> {
  return Promise.resolve({
    runtime,
    stdout: "",
    elapsedMs: 0,
    timedOut: false,
    tests: tests.map((test) => ({
      name: test.name,
      passed: false,
      error: "The isolated code runner is unavailable.",
    })),
  });
}

function runJavascript(source: string, tests: CodePayload["tests"], timeoutMs: number) {
  if (!canUnshare()) return unavailable(tests, "Isolated Node sandbox");
  return runChild(
    "/usr/bin/unshare",
    [
      "--user",
      "--map-root-user",
      "--net",
      "--pid",
      "--fork",
      "--mount-proc",
      "--",
      process.execPath,
      "--permission",
      "-e",
      JS_RUNNER,
    ],
    JSON.stringify({ source, tests }),
    timeoutMs,
    "Isolated Node sandbox",
    tests,
  );
}

function runPython(source: string, tests: CodePayload["tests"], timeoutMs: number) {
  if (!canUnshare()) return unavailable(tests, "Isolated CPython sandbox");
  const pythonArgs = ["-I", "-S", "-c", PYTHON_HARNESS];
  const limited = ["/usr/bin/prlimit", "--cpu=2", "--as=268435456", "--nofile=32", "--", "/usr/bin/python3", ...pythonArgs];
  return runChild(
    "/usr/bin/unshare",
    ["--user", "--map-root-user", "--net", "--pid", "--fork", "--mount-proc", "--", ...limited],
    JSON.stringify({ source, tests }),
    timeoutMs,
    "Isolated CPython sandbox",
    tests,
  );
}

export async function verifyCode(
  payload: CodePayload | undefined,
  cardId: string,
  sourceOverride?: string,
): Promise<CodeVerification> {
  if (!payload) return { checks: [], trace: null };

  const source = sourceOverride ?? payload.solution;
  const tests = payload.tests.slice(0, MAX_TESTS);
  const unsafe =
    rejectUnsafeSource(source) ??
    tests.map((test) => rejectUnsafeSource(test.assertion)).find(Boolean) ??
    (payload.tests.length === 0 ? "No unit tests were attached to this code card." : null) ??
    (payload.tests.length > MAX_TESTS ? "Too many unit tests for one card." : null);

  if (unsafe) {
    return {
      checks: [
        {
          id: `${cardId}-code-sandbox`,
          verifier: "code",
          passed: false,
          summary: unsafe,
          detail: { reason: "unsafe-source" },
        },
      ],
      trace: {
        language: payload.language,
        runtime: null,
        stdout: "",
        elapsedMs: 0,
        timedOut: false,
        tests: payload.tests.map((test) => ({ name: test.name, passed: false, error: unsafe })),
      },
    };
  }

  const execution = await withSlot(() =>
    payload.language === "javascript"
      ? runJavascript(source, tests, CODE_TIMEOUT_MS)
      : runPython(source, tests, CODE_TIMEOUT_MS),
  );

  const checks: CheckResult[] = execution.tests.map((test, index) => ({
    id: `${cardId}-code-${index + 1}`,
    verifier: "code",
    passed: test.passed && !execution.timedOut,
    summary: test.passed
      ? `${test.name}: passed in the ${execution.runtime}.`
      : `${test.name}: ${test.error ?? "failed"}`,
    detail: {
      test: test.name,
      passed: test.passed,
      error: test.error ?? null,
      runtime: execution.runtime,
      elapsedMs: execution.elapsedMs,
      timedOut: execution.timedOut,
    },
  }));

  return {
    checks,
    trace: {
      language: payload.language,
      runtime: execution.runtime,
      stdout: execution.stdout,
      elapsedMs: execution.elapsedMs,
      timedOut: execution.timedOut,
      tests: execution.tests,
    },
  };
}
