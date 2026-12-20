const module = { exports: {} };
const exports = module.exports;
// Generated from src/lib/verify/python-subset.ts for the isolated child runner.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.executePythonSubset = executePythonSubset;
class Budget {
    deadline;
    maxSteps;
    steps = 0;
    constructor(deadline, maxSteps) {
        this.deadline = deadline;
        this.maxSteps = maxSteps;
    }
    tick() {
        this.steps += 1;
        if (this.steps > this.maxSteps || Date.now() > this.deadline) {
            throw new PyTimeout();
        }
    }
}
class PyTimeout extends Error {
    constructor() {
        super("sandbox timeout");
    }
}
class PyError extends Error {
    typeName;
    constructor(typeName, message) {
        super(message);
        this.typeName = typeName;
    }
}
class ReturnSignal {
    value;
    constructor(value) {
        this.value = value;
    }
}
class BreakSignal {
}
class ContinueSignal {
}
const ALLOWED_ATTRS = new Set([
    "lower",
    "upper",
    "strip",
    "lstrip",
    "rstrip",
    "split",
    "rsplit",
    "join",
    "append",
    "extend",
    "startswith",
    "endswith",
    "replace",
    "find",
    "count",
    "index",
    "keys",
    "values",
    "items",
    "get",
    "pop",
    "sort",
    "reverse",
    "copy",
    "add",
    "remove",
    "isdigit",
    "isalpha",
    "isalnum",
]);
function isDict(value) {
    return Boolean(value && typeof value === "object" && !Array.isArray(value) && "__pyDict" in value);
}
function isCallable(value) {
    return Boolean(value && typeof value === "object" && !Array.isArray(value) && "__pyCall" in value);
}
function truthy(value) {
    if (value == null || value === false)
        return false;
    if (value === true)
        return true;
    if (typeof value === "number")
        return value !== 0;
    if (typeof value === "string")
        return value.length > 0;
    if (Array.isArray(value))
        return value.length > 0;
    if (isDict(value))
        return value.entries.length > 0;
    return true;
}
function pyEqual(left, right) {
    if (typeof left === "number" && typeof right === "number")
        return left === right;
    if (typeof left === "string" && typeof right === "string")
        return left === right;
    if (typeof left === "boolean" && typeof right === "boolean")
        return left === right;
    if (left == null && right == null)
        return true;
    if (Array.isArray(left) && Array.isArray(right)) {
        return left.length === right.length && left.every((item, index) => pyEqual(item, right[index]));
    }
    return left === right;
}
function pyCompare(left, right) {
    if (typeof left === "number" && typeof right === "number")
        return left === right ? 0 : left < right ? -1 : 1;
    if (typeof left === "string" && typeof right === "string")
        return left === right ? 0 : left < right ? -1 : 1;
    throw new PyError("TypeError", "values cannot be compared");
}
function pyStr(value) {
    if (value == null)
        return "None";
    if (value === true)
        return "True";
    if (value === false)
        return "False";
    if (typeof value === "string")
        return value;
    if (typeof value === "number")
        return String(value);
    if (Array.isArray(value))
        return `[${value.map((item) => pyRepr(item)).join(", ")}]`;
    if (isDict(value))
        return `{${value.entries.map(([key, item]) => `${pyRepr(key)}: ${pyRepr(item)}`).join(", ")}}`;
    if (isCallable(value))
        return `<function ${value.name}>`;
    return String(value);
}
function pyRepr(value) {
    if (typeof value === "string")
        return JSON.stringify(value);
    return pyStr(value);
}
function asNumber(value) {
    if (typeof value === "number")
        return value;
    if (typeof value === "boolean")
        return value ? 1 : 0;
    throw new PyError("TypeError", "expected a number");
}
function tokenize(source) {
    const tokens = [];
    const lines = source.replace(/\t/g, "    ").split("\n");
    const indents = [0];
    let depth = 0;
    lines.forEach((rawLine, lineIndex) => {
        const line = lineIndex + 1;
        if (!rawLine.trim() || rawLine.trim().startsWith("#"))
            return;
        const indent = rawLine.match(/^ */)?.[0].length ?? 0;
        if (depth === 0) {
            if (indent > indents[indents.length - 1]) {
                indents.push(indent);
                tokens.push({ kind: "indent", value: "", line });
            }
            while (indent < indents[indents.length - 1]) {
                indents.pop();
                tokens.push({ kind: "dedent", value: "", line });
            }
            if (indent !== indents[indents.length - 1])
                throw new PyError("SyntaxError", "inconsistent indentation");
        }
        let i = depth === 0 ? indent : 0;
        while (i < rawLine.length) {
            const char = rawLine[i];
            if (char === " " || char === "\r") {
                i += 1;
                continue;
            }
            if (char === "#")
                break;
            const two = rawLine.slice(i, i + 2);
            if (["==", "!=", "<=", ">=", "//", "**", "+=", "-=", "*=", "/="].includes(two)) {
                tokens.push({ kind: "op", value: two, line });
                i += 2;
                continue;
            }
            if ("+-*/%<>()[]{}:,.=".includes(char)) {
                tokens.push({ kind: "op", value: char, line });
                if (char === "(" || char === "[" || char === "{")
                    depth += 1;
                if (char === ")" || char === "]" || char === "}")
                    depth = Math.max(0, depth - 1);
                i += 1;
                continue;
            }
            if (char === "'" || char === '"') {
                let j = i + 1;
                let text = "";
                while (j < rawLine.length && rawLine[j] !== char) {
                    if (rawLine[j] === "\\" && j + 1 < rawLine.length) {
                        const next = rawLine[j + 1];
                        text += next === "n" ? "\n" : next === "t" ? "\t" : next;
                        j += 2;
                        continue;
                    }
                    text += rawLine[j];
                    j += 1;
                }
                if (rawLine[j] !== char)
                    throw new PyError("SyntaxError", "unterminated string");
                tokens.push({ kind: "string", value: text, line });
                i = j + 1;
                continue;
            }
            if (/[0-9]/.test(char) || (char === "." && /[0-9]/.test(rawLine[i + 1] ?? ""))) {
                let j = i;
                while (j < rawLine.length && /[0-9.]/.test(rawLine[j]))
                    j += 1;
                if ((rawLine[j] === "e" || rawLine[j] === "E") && /[0-9+-]/.test(rawLine[j + 1] ?? "")) {
                    j += 1;
                    if (rawLine[j] === "+" || rawLine[j] === "-")
                        j += 1;
                    while (j < rawLine.length && /[0-9]/.test(rawLine[j]))
                        j += 1;
                }
                tokens.push({ kind: "number", value: rawLine.slice(i, j), line });
                i = j;
                continue;
            }
            if (/[A-Za-z_]/.test(char)) {
                let j = i + 1;
                while (j < rawLine.length && /[A-Za-z0-9_]/.test(rawLine[j]))
                    j += 1;
                const word = rawLine.slice(i, j);
                const keywords = new Set([
                    "def",
                    "return",
                    "if",
                    "elif",
                    "else",
                    "while",
                    "for",
                    "in",
                    "pass",
                    "break",
                    "continue",
                    "assert",
                    "raise",
                    "try",
                    "except",
                    "and",
                    "or",
                    "not",
                    "is",
                    "True",
                    "False",
                    "None",
                ]);
                tokens.push({ kind: keywords.has(word) ? word : "name", value: word, line });
                i = j;
                continue;
            }
            throw new PyError("SyntaxError", `unexpected character ${char}`);
        }
        if (depth === 0)
            tokens.push({ kind: "newline", value: "", line });
    });
    while (indents.length > 1) {
        indents.pop();
        tokens.push({ kind: "dedent", value: "", line: lines.length });
    }
    tokens.push({ kind: "eof", value: "", line: lines.length });
    return tokens;
}
class Parser {
    tokens;
    index = 0;
    constructor(tokens) {
        this.tokens = tokens;
    }
    peek() {
        return this.tokens[this.index] ?? { kind: "eof", value: "", line: 0 };
    }
    eat(kind, value) {
        const token = this.peek();
        if (kind && token.kind !== kind)
            throw new PyError("SyntaxError", `expected ${kind}`);
        if (value && token.value !== value)
            throw new PyError("SyntaxError", `expected ${value}`);
        this.index += 1;
        return token;
    }
    match(kind, value) {
        const token = this.peek();
        if (token.kind !== kind)
            return false;
        if (value && token.value !== value)
            return false;
        this.index += 1;
        return true;
    }
    parseModule() {
        const body = [];
        while (this.peek().kind !== "eof") {
            if (this.match("newline"))
                continue;
            body.push(this.parseStmt());
        }
        return body;
    }
    parseBlock() {
        this.eat("newline");
        this.eat("indent");
        const body = [];
        while (this.peek().kind !== "dedent" && this.peek().kind !== "eof") {
            if (this.match("newline"))
                continue;
            body.push(this.parseStmt());
        }
        this.eat("dedent");
        return body;
    }
    parseStmt() {
        const token = this.peek();
        if (token.kind === "def") {
            this.eat("def");
            const name = this.eat("name").value;
            this.eat("op", "(");
            const params = [];
            if (!this.match("op", ")")) {
                params.push(this.eat("name").value);
                while (this.match("op", ","))
                    params.push(this.eat("name").value);
                this.eat("op", ")");
            }
            this.eat("op", ":");
            return { type: "def", name, params, body: this.parseBlock() };
        }
        if (token.kind === "if")
            return this.parseIf();
        if (token.kind === "while") {
            this.eat("while");
            const test = this.parseExpr();
            this.eat("op", ":");
            return { type: "while", test, body: this.parseBlock() };
        }
        if (token.kind === "for") {
            this.eat("for");
            const target = this.eat("name").value;
            this.eat("in");
            const iter = this.parseExpr();
            this.eat("op", ":");
            return { type: "for", target, iter, body: this.parseBlock() };
        }
        if (token.kind === "try") {
            this.eat("try");
            this.eat("op", ":");
            const body = this.parseBlock();
            this.eat("except");
            let handler = null;
            if (this.peek().kind === "name")
                handler = this.eat("name").value;
            this.eat("op", ":");
            return { type: "try", body, handler, handlerBody: this.parseBlock() };
        }
        if (this.match("return")) {
            const value = this.peek().kind === "newline" ? null : this.parseExpr();
            this.eat("newline");
            return { type: "return", value };
        }
        if (this.match("assert")) {
            const test = this.parseExpr();
            this.eat("newline");
            return { type: "assert", test };
        }
        if (this.match("raise")) {
            const value = this.peek().kind === "newline" ? null : this.parseExpr();
            this.eat("newline");
            return { type: "raise", value };
        }
        if (this.match("pass")) {
            this.eat("newline");
            return { type: "pass" };
        }
        if (this.match("break")) {
            this.eat("newline");
            return { type: "break" };
        }
        if (this.match("continue")) {
            this.eat("newline");
            return { type: "continue" };
        }
        const expr = this.parseExpr();
        const targets = [expr];
        while (this.match("op", ","))
            targets.push(this.parseExpr());
        if (this.peek().kind === "op" && ["=", "+=", "-=", "*=", "/="].includes(this.peek().value)) {
            const op = this.eat("op").value;
            const values = [this.parseExpr()];
            while (this.match("op", ","))
                values.push(this.parseExpr());
            this.eat("newline");
            if (op === "=")
                return { type: "assign", targets, values };
            if (targets.length !== 1 || values.length !== 1)
                throw new PyError("SyntaxError", "unsupported assignment");
            return { type: "aug", target: targets[0], op: op[0], value: values[0] };
        }
        this.eat("newline");
        if (targets.length !== 1)
            throw new PyError("SyntaxError", "unexpected comma");
        return { type: "expr", expr };
    }
    parseIf() {
        this.eat("if");
        const branches = [{ test: this.parseExpr(), body: (this.eat("op", ":"), this.parseBlock()) }];
        while (this.peek().kind === "elif") {
            this.eat("elif");
            const test = this.parseExpr();
            this.eat("op", ":");
            branches.push({ test, body: this.parseBlock() });
        }
        let orelse = [];
        if (this.match("else")) {
            this.eat("op", ":");
            orelse = this.parseBlock();
        }
        return { type: "if", branches, orelse };
    }
    parseExpr() {
        return this.parseOr();
    }
    parseOr() {
        let left = this.parseAnd();
        while (this.match("or"))
            left = { type: "bool", op: "or", left, right: this.parseAnd() };
        return left;
    }
    parseAnd() {
        let left = this.parseNot();
        while (this.match("and"))
            left = { type: "bool", op: "and", left, right: this.parseNot() };
        return left;
    }
    parseNot() {
        if (this.match("not"))
            return { type: "unary", op: "not", expr: this.parseNot() };
        return this.parseCompare();
    }
    parseCompare() {
        const left = this.parseAdd();
        const ops = [];
        while (true) {
            const token = this.peek();
            let op = null;
            if (token.kind === "op" && ["==", "!=", "<", ">", "<=", ">="].includes(token.value))
                op = this.eat("op").value;
            else if (this.match("in"))
                op = "in";
            else if (token.kind === "not" && this.tokens[this.index + 1]?.kind === "in") {
                this.eat("not");
                this.eat("in");
                op = "not in";
            }
            else if (this.match("is"))
                op = this.match("not") ? "is not" : "is";
            if (!op)
                break;
            ops.push({ op, right: this.parseAdd() });
        }
        return ops.length ? { type: "compare", left, ops } : left;
    }
    parseAdd() {
        let left = this.parseMul();
        while (this.peek().kind === "op" && (this.peek().value === "+" || this.peek().value === "-")) {
            const op = this.eat("op").value;
            left = { type: "binary", op, left, right: this.parseMul() };
        }
        return left;
    }
    parseMul() {
        let left = this.parseUnary();
        while (this.peek().kind === "op" && ["*", "/", "//", "%"].includes(this.peek().value)) {
            const op = this.eat("op").value;
            left = { type: "binary", op, left, right: this.parseUnary() };
        }
        return left;
    }
    parseUnary() {
        if (this.peek().kind === "op" && (this.peek().value === "+" || this.peek().value === "-")) {
            const op = this.eat("op").value;
            return { type: "unary", op, expr: this.parseUnary() };
        }
        return this.parsePower();
    }
    parsePower() {
        const left = this.parsePostfix();
        if (this.match("op", "**"))
            return { type: "binary", op: "**", left, right: this.parseUnary() };
        return left;
    }
    parsePostfix() {
        let expr = this.parsePrimary();
        while (true) {
            if (this.match("op", "(")) {
                const args = [];
                if (!this.match("op", ")")) {
                    args.push(this.parseExpr());
                    while (this.match("op", ",")) {
                        if (this.peek().kind === "op" && this.peek().value === ")")
                            break;
                        args.push(this.parseExpr());
                    }
                    this.eat("op", ")");
                }
                expr = { type: "call", callee: expr, args };
                continue;
            }
            if (this.match("op", ".")) {
                expr = { type: "attr", expr, name: this.eat("name").value };
                continue;
            }
            if (this.match("op", "[")) {
                const index = this.parseExpr();
                this.eat("op", "]");
                expr = { type: "subscript", expr, index };
                continue;
            }
            break;
        }
        return expr;
    }
    parsePrimary() {
        const token = this.peek();
        if (this.match("number"))
            return { type: "literal", value: Number(token.value) };
        if (this.match("string"))
            return { type: "literal", value: token.value };
        if (this.match("True"))
            return { type: "literal", value: true };
        if (this.match("False"))
            return { type: "literal", value: false };
        if (this.match("None"))
            return { type: "literal", value: null };
        if (this.match("name"))
            return { type: "name", name: token.value };
        if (this.match("op", "(")) {
            if (this.match("op", ")"))
                return { type: "tuple", items: [] };
            const first = this.parseExpr();
            if (this.match("op", ",")) {
                const items = [first];
                while (!(this.peek().kind === "op" && this.peek().value === ")")) {
                    items.push(this.parseExpr());
                    if (!this.match("op", ","))
                        break;
                }
                this.eat("op", ")");
                return { type: "tuple", items };
            }
            this.eat("op", ")");
            return first;
        }
        if (this.match("op", "[")) {
            const items = [];
            if (!this.match("op", "]")) {
                items.push(this.parseExpr());
                while (this.match("op", ",")) {
                    if (this.peek().kind === "op" && this.peek().value === "]")
                        break;
                    items.push(this.parseExpr());
                }
                this.eat("op", "]");
            }
            return { type: "list", items };
        }
        throw new PyError("SyntaxError", `unexpected token ${token.kind}`);
    }
}
function builtin(name, call) {
    return { __pyCall: true, name, call };
}
function makeBuiltins(stdout) {
    const table = {
        None: null,
        True: true,
        False: false,
        abs: builtin("abs", (args) => Math.abs(asNumber(args[0]))),
        len: builtin("len", (args) => {
            const value = args[0];
            if (typeof value === "string" || Array.isArray(value))
                return value.length;
            if (isDict(value))
                return value.entries.length;
            throw new PyError("TypeError", "object has no len");
        }),
        min: builtin("min", (args) => Math.min(...(Array.isArray(args[0]) ? args[0] : args).map(asNumber))),
        max: builtin("max", (args) => Math.max(...(Array.isArray(args[0]) ? args[0] : args).map(asNumber))),
        sum: builtin("sum", (args) => (Array.isArray(args[0]) ? args[0] : []).reduce((total, item) => total + asNumber(item), 0)),
        int: builtin("int", (args) => Math.trunc(typeof args[0] === "string" ? Number(args[0]) : asNumber(args[0]))),
        float: builtin("float", (args) => (typeof args[0] === "string" ? Number(args[0]) : asNumber(args[0]))),
        str: builtin("str", (args) => pyStr(args[0] ?? null)),
        bool: builtin("bool", (args) => truthy(args[0] ?? null)),
        round: builtin("round", (args) => Math.round(asNumber(args[0]))),
        pow: builtin("pow", (args) => asNumber(args[0]) ** asNumber(args[1])),
        all: builtin("all", (args) => (Array.isArray(args[0]) ? args[0].every(truthy) : false)),
        any: builtin("any", (args) => (Array.isArray(args[0]) ? args[0].some(truthy) : false)),
        callable: builtin("callable", (args) => isCallable(args[0])),
        range: builtin("range", (args) => {
            const nums = args.map(asNumber);
            const start = nums.length === 1 ? 0 : nums[0];
            const stop = nums.length === 1 ? nums[0] : nums[1];
            const step = nums.length === 3 ? nums[2] : 1;
            if (step === 0)
                throw new PyError("ValueError", "range step cannot be zero");
            const out = [];
            for (let value = start; step > 0 ? value < stop : value > stop; value += step) {
                out.push(value);
                if (out.length > 10000)
                    throw new PyError("ValueError", "range is too large");
            }
            return out;
        }),
        list: builtin("list", (args) => (Array.isArray(args[0]) ? [...args[0]] : [])),
        print: builtin("print", (args) => {
            stdout.push(args.map(pyStr).join(" "));
            return null;
        }),
        ValueError: builtin("ValueError", (args) => {
            throw new PyError("ValueError", pyStr(args[0] ?? "ValueError"));
        }),
        AssertionError: builtin("AssertionError", (args) => {
            throw new PyError("AssertionError", pyStr(args[0] ?? "AssertionError"));
        }),
        Exception: builtin("Exception", (args) => {
            throw new PyError("Exception", pyStr(args[0] ?? "Exception"));
        }),
        TypeError: builtin("TypeError", (args) => {
            throw new PyError("TypeError", pyStr(args[0] ?? "TypeError"));
        }),
        IndexError: builtin("IndexError", (args) => {
            throw new PyError("IndexError", pyStr(args[0] ?? "IndexError"));
        }),
        KeyError: builtin("KeyError", (args) => {
            throw new PyError("KeyError", pyStr(args[0] ?? "KeyError"));
        }),
        ZeroDivisionError: builtin("ZeroDivisionError", (args) => {
            throw new PyError("ZeroDivisionError", pyStr(args[0] ?? "division by zero"));
        }),
    };
    return table;
}
function method(name, receiver) {
    return builtin(name, (args) => {
        if (typeof receiver === "string") {
            if (name === "lower")
                return receiver.toLowerCase();
            if (name === "upper")
                return receiver.toUpperCase();
            if (name === "strip")
                return receiver.trim();
            if (name === "startswith")
                return receiver.startsWith(String(args[0] ?? ""));
            if (name === "endswith")
                return receiver.endsWith(String(args[0] ?? ""));
            if (name === "replace")
                return receiver.split(String(args[0] ?? "")).join(String(args[1] ?? ""));
            if (name === "find")
                return receiver.indexOf(String(args[0] ?? ""));
            if (name === "count")
                return receiver.split(String(args[0] ?? "")).length - 1;
            if (name === "split")
                return receiver.split(args[0] == null ? /\s+/ : String(args[0]));
            if (name === "isdigit")
                return receiver.length > 0 && /^[0-9]+$/.test(receiver);
            if (name === "isalpha")
                return receiver.length > 0 && /^[A-Za-z]+$/.test(receiver);
            if (name === "isalnum")
                return receiver.length > 0 && /^[A-Za-z0-9]+$/.test(receiver);
        }
        if (Array.isArray(receiver)) {
            if (name === "append") {
                receiver.push(args[0] ?? null);
                return null;
            }
            if (name === "extend" && Array.isArray(args[0])) {
                receiver.push(...args[0]);
                return null;
            }
            if (name === "pop")
                return receiver.pop() ?? null;
            if (name === "reverse") {
                receiver.reverse();
                return null;
            }
            if (name === "copy")
                return [...receiver];
            if (name === "sort") {
                receiver.sort((a, b) => pyCompare(a, b));
                return null;
            }
            if (name === "index")
                return receiver.findIndex((item) => pyEqual(item, args[0] ?? null));
            if (name === "count")
                return receiver.filter((item) => pyEqual(item, args[0] ?? null)).length;
            if (name === "join" && typeof args[0] !== "undefined") {
                const parts = Array.isArray(args[0]) ? args[0] : [];
                return parts.map((item) => (typeof item === "string" ? item : pyStr(item))).join(receiver.map(String).join(""));
            }
        }
        if (typeof receiver === "string" && name === "join" && Array.isArray(args[0])) {
            return args[0].map((item) => (typeof item === "string" ? item : pyStr(item))).join(receiver);
        }
        throw new PyError("TypeError", `unsupported method ${name}`);
    });
}
class Interpreter {
    globals;
    budget;
    constructor(globals, budget) {
        this.globals = globals;
        this.budget = budget;
    }
    run(statements, scope = this.globals) {
        for (const statement of statements)
            this.exec(statement, scope);
        return null;
    }
    exec(statement, scope) {
        this.budget.tick();
        switch (statement.type) {
            case "pass":
                return;
            case "break":
                throw new BreakSignal();
            case "continue":
                throw new ContinueSignal();
            case "expr":
                this.eval(statement.expr, scope);
                return;
            case "assign": {
                const values = statement.values.map((value) => this.eval(value, scope));
                if (statement.targets.length === 1 && values.length === 1) {
                    this.assign(statement.targets[0], values[0], scope);
                    return;
                }
                const unpacked = values.length === 1 && Array.isArray(values[0]) ? values[0] : values;
                if (unpacked.length !== statement.targets.length)
                    throw new PyError("ValueError", "assignment size mismatch");
                statement.targets.forEach((target, index) => this.assign(target, unpacked[index], scope));
                return;
            }
            case "aug": {
                const current = this.eval(statement.target, scope);
                const next = this.binary(statement.op, current, this.eval(statement.value, scope));
                this.assign(statement.target, next, scope);
                return;
            }
            case "return":
                throw new ReturnSignal(statement.value ? this.eval(statement.value, scope) : null);
            case "assert":
                if (!truthy(this.eval(statement.test, scope)))
                    throw new PyError("AssertionError", "assertion failed");
                return;
            case "raise": {
                const value = statement.value ? this.eval(statement.value, scope) : null;
                if (value instanceof Object && isCallable(value)) {
                    value.call([], this.budget);
                }
                throw new PyError("Exception", pyStr(value));
            }
            case "if":
                for (const branch of statement.branches) {
                    if (truthy(this.eval(branch.test, scope))) {
                        this.run(branch.body, scope);
                        return;
                    }
                }
                this.run(statement.orelse, scope);
                return;
            case "while":
                while (truthy(this.eval(statement.test, scope))) {
                    this.budget.tick();
                    try {
                        this.run(statement.body, scope);
                    }
                    catch (error) {
                        if (error instanceof ContinueSignal)
                            continue;
                        if (error instanceof BreakSignal)
                            break;
                        throw error;
                    }
                }
                return;
            case "for": {
                const iterable = this.eval(statement.iter, scope);
                const items = Array.isArray(iterable) ? iterable : typeof iterable === "string" ? [...iterable] : null;
                if (!items)
                    throw new PyError("TypeError", "object is not iterable");
                for (const item of items) {
                    this.budget.tick();
                    scope[statement.target] = item;
                    try {
                        this.run(statement.body, scope);
                    }
                    catch (error) {
                        if (error instanceof ContinueSignal)
                            continue;
                        if (error instanceof BreakSignal)
                            break;
                        throw error;
                    }
                }
                return;
            }
            case "def": {
                const fn = {
                    __pyCall: true,
                    name: statement.name,
                    call: (args, budget) => {
                        const local = { ...this.globals, ...scope };
                        statement.params.forEach((param, index) => {
                            local[param] = args[index] ?? null;
                        });
                        try {
                            new Interpreter(local, budget).run(statement.body, local);
                        }
                        catch (error) {
                            if (error instanceof ReturnSignal)
                                return error.value;
                            throw error;
                        }
                        return null;
                    },
                };
                scope[statement.name] = fn;
                this.globals[statement.name] = fn;
                return;
            }
            case "try":
                try {
                    this.run(statement.body, scope);
                }
                catch (error) {
                    if (error instanceof PyTimeout || error instanceof ReturnSignal || error instanceof BreakSignal || error instanceof ContinueSignal) {
                        throw error;
                    }
                    const typeName = error instanceof PyError ? error.typeName : "Exception";
                    if (statement.handler && statement.handler !== typeName && statement.handler !== "Exception")
                        throw error;
                    this.run(statement.handlerBody, scope);
                }
                return;
        }
    }
    assign(target, value, scope) {
        if (target.type === "name") {
            scope[target.name] = value;
            return;
        }
        if (target.type === "subscript") {
            const receiver = this.eval(target.expr, scope);
            const index = this.eval(target.index, scope);
            if (Array.isArray(receiver) && typeof index === "number") {
                receiver[index < 0 ? receiver.length + index : index] = value;
                return;
            }
        }
        throw new PyError("SyntaxError", "unsupported assignment");
    }
    eval(expr, scope) {
        this.budget.tick();
        switch (expr.type) {
            case "literal":
                return expr.value;
            case "name": {
                if (expr.name in scope)
                    return scope[expr.name];
                if (expr.name in this.globals)
                    return this.globals[expr.name];
                throw new PyError("NameError", `${expr.name} is not defined`);
            }
            case "list":
            case "tuple":
                return expr.items.map((item) => this.eval(item, scope));
            case "unary": {
                const value = this.eval(expr.expr, scope);
                if (expr.op === "not")
                    return !truthy(value);
                if (expr.op === "-")
                    return -asNumber(value);
                return asNumber(value);
            }
            case "binary":
                return this.binary(expr.op, this.eval(expr.left, scope), this.eval(expr.right, scope));
            case "bool": {
                const left = this.eval(expr.left, scope);
                if (expr.op === "and")
                    return truthy(left) ? this.eval(expr.right, scope) : left;
                return truthy(left) ? left : this.eval(expr.right, scope);
            }
            case "compare": {
                let left = this.eval(expr.left, scope);
                for (const step of expr.ops) {
                    const right = this.eval(step.right, scope);
                    if (!this.compare(step.op, left, right))
                        return false;
                    left = right;
                }
                return true;
            }
            case "call": {
                const callee = this.eval(expr.callee, scope);
                if (!isCallable(callee))
                    throw new PyError("TypeError", "object is not callable");
                return callee.call(expr.args.map((arg) => this.eval(arg, scope)), this.budget);
            }
            case "attr": {
                if (!ALLOWED_ATTRS.has(expr.name))
                    throw new PyError("ValueError", "Blocked attribute");
                return method(expr.name, this.eval(expr.expr, scope));
            }
            case "subscript": {
                const receiver = this.eval(expr.expr, scope);
                const index = this.eval(expr.index, scope);
                if ((typeof receiver === "string" || Array.isArray(receiver)) && typeof index === "number") {
                    const resolved = index < 0 ? receiver.length + index : index;
                    const value = receiver[resolved];
                    if (value === undefined)
                        throw new PyError("IndexError", "index out of range");
                    return value;
                }
                throw new PyError("TypeError", "unsupported subscript");
            }
            case "ifexp":
                return truthy(this.eval(expr.test, scope)) ? this.eval(expr.body, scope) : this.eval(expr.orelse, scope);
        }
    }
    binary(op, left, right) {
        if (op === "+") {
            if (typeof left === "string" && typeof right === "string")
                return left + right;
            if (Array.isArray(left) && Array.isArray(right))
                return [...left, ...right];
            return asNumber(left) + asNumber(right);
        }
        if (op === "-")
            return asNumber(left) - asNumber(right);
        if (op === "*")
            return asNumber(left) * asNumber(right);
        if (op === "/") {
            const divisor = asNumber(right);
            if (divisor === 0)
                throw new PyError("ZeroDivisionError", "division by zero");
            return asNumber(left) / divisor;
        }
        if (op === "//") {
            const divisor = asNumber(right);
            if (divisor === 0)
                throw new PyError("ZeroDivisionError", "division by zero");
            return Math.floor(asNumber(left) / divisor);
        }
        if (op === "%")
            return asNumber(left) % asNumber(right);
        if (op === "**")
            return asNumber(left) ** asNumber(right);
        throw new PyError("SyntaxError", `unsupported operator ${op}`);
    }
    compare(op, left, right) {
        if (op === "==" || op === "is")
            return pyEqual(left, right);
        if (op === "!=" || op === "is not")
            return !pyEqual(left, right);
        if (op === "<")
            return pyCompare(left, right) < 0;
        if (op === ">")
            return pyCompare(left, right) > 0;
        if (op === "<=")
            return pyCompare(left, right) <= 0;
        if (op === ">=")
            return pyCompare(left, right) >= 0;
        if (op === "in" || op === "not in") {
            let found = false;
            if (typeof right === "string" && typeof left === "string")
                found = right.includes(left);
            else if (Array.isArray(right))
                found = right.some((item) => pyEqual(item, left));
            return op === "in" ? found : !found;
        }
        return false;
    }
}
function rejectUnsafe(source) {
    if (/\b(__|import|eval|exec|open|globals|locals|getattr|setattr)\b/.test(source)) {
        return "Blocked syntax";
    }
    return null;
}
function executePythonSubset(source, tests, timeoutMs) {
    const unsafe = rejectUnsafe(source) ?? tests.map((test) => rejectUnsafe(test.assertion)).find(Boolean);
    if (unsafe) {
        return {
            stdout: "",
            timedOut: false,
            tests: tests.map((test) => ({ name: test.name, passed: false, error: unsafe })),
        };
    }
    const stdout = [];
    const budget = new Budget(Date.now() + timeoutMs, 250_000);
    const globals = makeBuiltins(stdout);
    const interpreter = new Interpreter(globals, budget);
    try {
        interpreter.run(new Parser(tokenize(source)).parseModule());
    }
    catch (error) {
        const timedOut = error instanceof PyTimeout;
        const message = timedOut ? "sandbox timeout" : error instanceof Error ? error.message : "Python execution failed";
        return {
            stdout: stdout.join("\n").slice(0, 4000),
            timedOut,
            tests: tests.map((test) => ({ name: test.name, passed: false, error: message.slice(0, 500) })),
        };
    }
    const results = [];
    for (const test of tests) {
        try {
            interpreter.run(new Parser(tokenize(test.assertion)).parseModule());
            results.push({ name: test.name, passed: true });
        }
        catch (error) {
            const timedOut = error instanceof PyTimeout;
            const message = timedOut ? "sandbox timeout" : error instanceof Error ? error.message : "assertion failed";
            results.push({ name: test.name, passed: false, error: message.slice(0, 500) });
            if (timedOut)
                return { stdout: stdout.join("\n").slice(0, 4000), timedOut: true, tests: results };
        }
    }
    return { stdout: stdout.join("\n").slice(0, 4000), timedOut: false, tests: results };
}

const runSubset = module.exports.executePythonSubset;

let raw = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  raw += chunk;
  if (raw.length > 24000) process.exit(2);
});
process.stdin.on("end", () => {
  const payload = JSON.parse(raw);
  const source = typeof payload.source === "string" ? payload.source : "";
  const tests = Array.isArray(payload.tests) ? payload.tests : [];
  const result = runSubset(source, tests, 1500);
  process.stdout.write(JSON.stringify(result));
});
