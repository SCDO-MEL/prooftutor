export const JS_RUNNER = String.raw`
const vm = require("vm");
const hostArrayIsArray = Array.isArray;
const hostJSON = JSON;
let raw = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  raw += chunk;
  if (raw.length > 24000) process.exit(2);
});

function safeMessage(error) {
  try {
    if (error && typeof error === "object" && typeof error.message === "string") {
      return error.message.length > 500 ? error.message.slice(0, 500) : error.message;
    }
  } catch (ignored) {}
  return "JavaScript execution failed";
}

function copyLogs(context) {
  try {
    const value = context.__logs;
    if (!hostArrayIsArray(value)) return "";
    const length = value.length;
    if (typeof length !== "number" || !Number.isFinite(length) || length <= 0) return "";
    const limit = length > 40 ? 40 : length;
    const parts = [];
    for (let i = 0; i < limit; i++) {
      const item = value[i];
      if (typeof item === "string") parts.push(item.length > 500 ? item.slice(0, 500) : item);
    }
    return parts.join("\n");
  } catch (ignored) {
    return "";
  }
}

process.stdin.on("end", () => {
  const payload = hostJSON.parse(raw);
  const context = vm.createContext(Object.create(null), {
    codeGeneration: { strings: false, wasm: false },
  });
  vm.runInContext(
    "(function () {" +
      "var logs = [];" +
      "globalThis.console = { log: function () {" +
        "if (logs.length >= 40) return;" +
        "var parts = [];" +
        "for (var i = 0; i < arguments.length && i < 8; i++) {" +
          "var value = arguments[i];" +
          "var text = typeof value === 'string' ? value : (typeof value === 'number' || typeof value === 'boolean' || value == null ? String(value) : '[object]');" +
          "if (text.length > 200) text = text.slice(0, 200);" +
          "parts.push(text);" +
        "}" +
        "logs.push(parts.join(' '));" +
      "} };" +
      "Object.defineProperty(globalThis, '__logs', { configurable: false, enumerable: false, get: function () { return logs; } });" +
      "Object.freeze(Object.prototype);" +
      "Object.freeze(Array.prototype);" +
      "Object.freeze(Function.prototype);" +
      "Object.freeze(String.prototype);" +
      "Object.freeze(Number.prototype);" +
      "Object.freeze(Boolean.prototype);" +
      "Object.freeze(globalThis.console);" +
    "})();",
    context,
  );
  const tests = [];
  const reply = (timedOut) => {
    process.stdout.write(hostJSON.stringify({
      stdout: copyLogs(context).slice(0, 4000),
      tests,
      timedOut,
    }));
  };
  const source = typeof payload.source === "string" ? payload.source : "";
  const expected = Array.isArray(payload.tests) ? payload.tests : [];
  const timeoutMs = 1500;
  try {
    vm.runInContext(source, context, { timeout: timeoutMs, displayErrors: true });
  } catch (error) {
    const message = safeMessage(error);
    for (const test of expected) {
      tests.push({ name: String(test && test.name ? test.name : "test"), passed: false, error: message });
    }
    reply(/timed out/i.test(message));
    return;
  }
  for (const test of expected) {
    const name = String(test && test.name ? test.name : "test");
    const assertion = test && typeof test.assertion === "string" ? test.assertion : "";
    try {
      vm.runInContext(assertion, context, { timeout: timeoutMs, displayErrors: true });
      tests.push({ name, passed: true });
    } catch (error) {
      const message = safeMessage(error);
      tests.push({ name, passed: false, error: message });
      if (/timed out/i.test(message)) {
        reply(true);
        return;
      }
    }
  }
  reply(false);
});
`;
