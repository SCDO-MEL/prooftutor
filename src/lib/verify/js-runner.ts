export const JS_RUNNER = String.raw`
const vm = require("vm");
let raw = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  raw += chunk;
  if (raw.length > 24000) process.exit(2);
});
process.stdin.on("end", () => {
  const payload = JSON.parse(raw);
  const context = vm.createContext(Object.create(null), {
    codeGeneration: { strings: false, wasm: false },
  });
  vm.runInContext(
    "globalThis.__logs = []; globalThis.console = { log: function() { var parts = []; for (var i = 0; i < arguments.length; i++) parts.push(String(arguments[i])); globalThis.__logs.push(parts.join(' ')); } };",
    context,
  );
  const tests = [];
  const reply = (timedOut) => {
    const logs = Array.isArray(context.__logs) ? context.__logs.map(String).join("\n") : "";
    process.stdout.write(JSON.stringify({
      stdout: logs.slice(0, 4000),
      tests,
      timedOut,
    }));
  };
  try {
    vm.runInContext(payload.source, context, { timeout: 1500, displayErrors: true });
  } catch (error) {
    const message = error && typeof error === "object" && "message" in error ? String(error.message) : String(error || "JavaScript execution failed");
    for (const test of payload.tests) {
      tests.push({ name: test.name, passed: false, error: message.slice(0, 500) });
    }
    reply(/timed out/i.test(message));
    return;
  }
  for (const test of payload.tests) {
    try {
      vm.runInContext(test.assertion, context, { timeout: 1500, displayErrors: true });
      tests.push({ name: test.name, passed: true });
    } catch (error) {
      const message = error && typeof error === "object" && "message" in error ? String(error.message) : String(error || "assertion failed");
      tests.push({ name: test.name, passed: false, error: message.slice(0, 500) });
    }
  }
  reply(false);
});
`;
