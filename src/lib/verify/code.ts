import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import path from "node:path";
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
const MAX_WAITERS = 8;
let inFlight = 0;
const waiters: Array<() => void> = [];

let pythonBinary: string | null | undefined;
let networkIsolationReady: boolean | null = null;
let permissionFlagReady: boolean | null = null;

function commandWorks(command: string, args: string[]): boolean {
  const probe = spawnSync(command, args, {
    encoding: "utf8",
    timeout: 1500,
    env: { PATH: process.env.PATH ?? "/usr/bin:/bin", NODE_ENV: "production" },
  });
  return probe.status === 0 && probe.stdout.trim() === "1";
}

function findPython(): string | null {
  if (pythonBinary !== undefined) return pythonBinary;
  const candidates = ["/usr/bin/python3", "/usr/local/bin/python3", "python3", "python"];
  pythonBinary = candidates.find((candidate) => commandWorks(candidate, ["-I", "-S", "-c", "print(1)"])) ?? null;
  return pythonBinary;
}

function canIsolateNetwork(): boolean {
  if (networkIsolationReady != null) return networkIsolationReady;
  networkIsolationReady = commandWorks("/usr/bin/unshare", [
    "--user",
    "--map-root-user",
    "--net",
    "--",
    process.execPath,
    "-e",
    "process.stdout.write('1')",
  ]);
  return networkIsolationReady;
}

function canUsePermissionFlag(): boolean {
  if (permissionFlagReady != null) return permissionFlagReady;
  permissionFlagReady = commandWorks(process.execPath, ["--permission", "-e", "process.stdout.write('1')"]);
  return permissionFlagReady;
}

function isolatedSpawn(command: string, args: string[]): { command: string; args: string[] } {
  if (!canIsolateNetwork()) return { command, args };
  return {
    command: "/usr/bin/unshare",
    args: ["--user", "--map-root-user", "--net", "--", command, ...args],
  };
}

function subsetRunnerPath(): string {
  return path.join(process.cwd(), "runners", "run-python-subset.mjs");
}

async function withSlot<T>(work: () => Promise<T>): Promise<T | null> {
  if (inFlight >= MAX_IN_FLIGHT) {
    if (waiters.length >= MAX_WAITERS) return null;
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

function killTree(child: ChildProcess) {
  if (child.pid) {
    try {
      process.kill(-child.pid, "SIGKILL");
      return;
    } catch {
      // Fall through and kill the direct child if it has no process group.
    }
  }
  try {
    child.kill("SIGKILL");
  } catch {
    // The process may already have exited.
  }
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
      detached: true,
      env: {
        NODE_ENV: "production",
        PATH: process.env.PATH ?? "/usr/bin:/bin",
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
      killTree(child);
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

    child.stdout?.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
      if (stdout.length > 20_000) killTree(child);
    });
    child.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });
    child.on("error", () => {
      clearTimeout(timer);
      finish({
        runtime,
        stdout: "",
        elapsedMs: Date.now() - started,
        timedOut: false,
        tests: tests.map((test) => ({ name: test.name, passed: false, error: "spawn-failed" })),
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

    child.stdin?.on("error", () => undefined);
    child.stdin?.write(input);
    child.stdin?.end();
  });
}

function runnerUnavailable(execution: Execution): boolean {
  return execution.tests.some(
    (test) => test.error === "spawn-failed" || test.error === "Sandbox produced no JSON result",
  );
}

function unavailableExecution(tests: CodePayload["tests"], runtime: string): Execution {
  return {
    runtime,
    stdout: "",
    elapsedMs: 0,
    timedOut: false,
    tests: tests.map((test) => ({
      name: test.name,
      passed: false,
      error: "The isolated code runner is unavailable.",
    })),
  };
}

async function runJavascript(source: string, tests: CodePayload["tests"], timeoutMs: number): Promise<Execution> {
  const nodeArgs = canUsePermissionFlag() ? ["--permission", "-e", JS_RUNNER] : ["-e", JS_RUNNER];
  const isolated = isolatedSpawn(process.execPath, nodeArgs);
  const child = await runChild(
    isolated.command,
    isolated.args,
    JSON.stringify({ source, tests }),
    timeoutMs,
    "Isolated Node sandbox",
    tests,
  );
  if (!runnerUnavailable(child)) return child;
  return unavailableExecution(tests, "Isolated Node sandbox");
}

async function runPython(source: string, tests: CodePayload["tests"], timeoutMs: number): Promise<Execution> {
  const python = findPython();
  if (python) {
    const isolated = isolatedSpawn(python, ["-I", "-S", "-c", PYTHON_HARNESS]);
    const child = await runChild(
      isolated.command,
      isolated.args,
      JSON.stringify({ source, tests }),
      timeoutMs,
      "Isolated CPython sandbox",
      tests,
    );
    if (!runnerUnavailable(child)) return child;
  }

  const runner = subsetRunnerPath();
  const subsetArgs = canUsePermissionFlag()
    ? ["--permission", `--allow-fs-read=${path.dirname(runner)}`, runner]
    : [runner];
  const isolated = isolatedSpawn(process.execPath, subsetArgs);
  const child = await runChild(
    isolated.command,
    isolated.args,
    JSON.stringify({ source, tests }),
    timeoutMs,
    "Bounded Python subset",
    tests,
  );
  if (!runnerUnavailable(child)) return child;
  return unavailableExecution(tests, "Bounded Python subset");
}

function busyExecution(tests: CodePayload["tests"], language: CodeLanguage): Execution {
  return {
    runtime: language === "javascript" ? "Bounded Node sandbox" : "Bounded Python subset",
    stdout: "",
    elapsedMs: 0,
    timedOut: false,
    tests: tests.map((test) => ({
      name: test.name,
      passed: false,
      error: "Too many code checks are already waiting.",
    })),
  };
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

  const execution =
    (await withSlot(() =>
      payload.language === "javascript" ? runJavascript(source, tests, CODE_TIMEOUT_MS) : runPython(source, tests, CODE_TIMEOUT_MS),
    )) ?? busyExecution(tests, payload.language);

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
