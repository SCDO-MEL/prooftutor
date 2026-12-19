export const PYTHON_HARNESS = String.raw`
import ast, json, sys, builtins, traceback, signal

ALLOWED_NODES = {
    ast.Module, ast.FunctionDef, ast.AsyncFunctionDef, ast.Return, ast.Assign, ast.AnnAssign,
    ast.AugAssign, ast.If, ast.While, ast.For, ast.Break, ast.Continue, ast.Pass, ast.Expr,
    ast.Call, ast.Name, ast.Load, ast.Store, ast.Constant, ast.BinOp, ast.UnaryOp, ast.BoolOp,
    ast.Compare, ast.Subscript, ast.Slice, ast.List, ast.Tuple, ast.Dict, ast.Set, ast.ListComp,
    ast.SetComp, ast.DictComp, ast.comprehension, ast.IfExp, ast.Assert,
    ast.Raise, ast.Try, ast.ExceptHandler, ast.Attribute, ast.arguments, ast.arg, ast.keyword,
    ast.Lambda, ast.JoinedStr, ast.FormattedValue, ast.Starred, ast.BoolOp,
    ast.And, ast.Or, ast.Not, ast.Add, ast.Sub, ast.Mult, ast.Div, ast.FloorDiv, ast.Mod, ast.Pow,
    ast.LShift, ast.RShift, ast.BitOr, ast.BitXor, ast.BitAnd, ast.USub, ast.UAdd, ast.Invert,
    ast.Eq, ast.NotEq, ast.Lt, ast.LtE, ast.Gt, ast.GtE, ast.In, ast.NotIn, ast.Is, ast.IsNot,
    ast.withitem,
}

BANNED_NAMES = {
    "eval", "exec", "compile", "open", "__import__", "breakpoint", "globals", "locals", "vars",
    "getattr", "setattr", "delattr", "hasattr", "input", "help", "memoryview", "classmethod",
    "staticmethod", "super", "type", "object", "property", "dir", "id", "exit", "quit",
    "copyright", "credits", "license", "__build_class__",
}

ALLOWED_ATTRS = {
    "lower", "upper", "strip", "lstrip", "rstrip", "split", "rsplit", "join",
    "append", "extend", "startswith", "endswith", "replace", "find", "count",
    "index", "keys", "values", "items", "get", "pop", "sort", "reverse", "copy",
    "add", "remove", "isdigit", "isalpha", "isalnum",
}

SAFE_BUILTINS = {
    "abs": abs, "min": min, "max": max, "sum": sum, "len": len, "range": range,
    "enumerate": enumerate, "zip": zip, "list": list, "dict": dict, "tuple": tuple, "set": set,
    "sorted": sorted, "reversed": reversed, "int": int, "float": float, "str": str, "bool": bool,
    "round": round, "pow": pow, "all": all, "any": any, "isinstance": isinstance, "print": print,
    "callable": callable,
    "ValueError": ValueError, "AssertionError": AssertionError, "Exception": Exception,
    "TypeError": TypeError, "IndexError": IndexError, "KeyError": KeyError, "ZeroDivisionError": ZeroDivisionError,
    "True": True, "False": False, "None": None,
}

def gate(source):
    tree = ast.parse(source)
    for node in ast.walk(tree):
        if type(node) not in ALLOWED_NODES:
            raise ValueError("Blocked syntax: " + type(node).__name__)
        if isinstance(node, ast.Attribute) and node.attr not in ALLOWED_ATTRS:
            raise ValueError("Blocked attribute")
        if isinstance(node, ast.Name) and (node.id in BANNED_NAMES or node.id.startswith("__")):
            raise ValueError("Blocked name")
        if isinstance(node, ast.FunctionDef) and node.name.startswith("__"):
            raise ValueError("Blocked function name")
    return tree

def audit(event, args):
    blocked_prefixes = ("os.", "socket.", "subprocess.", "ctypes.", "shutil.", "pathlib.")
    blocked = {
        "open", "pty.spawn", "glob.glob", "imaplib.open",
        "smtplib.connect", "urllib.Request", "webbrowser.open", "pickle.find_class",
    }
    if event in blocked or event.startswith(blocked_prefixes):
        raise RuntimeError("Blocked operation")

sys.addaudithook(audit)

def alarm(_signum, _frame):
    raise TimeoutError("sandbox timeout")

signal.signal(signal.SIGALRM, alarm)
signal.alarm(2)

payload = json.load(sys.stdin)
source = payload["source"]
tests = payload["tests"]
real_stdout = sys.stdout
stdout_chunks = []

class Capture:
    def write(self, data):
        stdout_chunks.append(str(data))
        return len(data)
    def flush(self):
        return None

def finish(result):
    real_stdout.write(json.dumps(result))
    raise SystemExit(0)

try:
    gate(source)
    for test in tests:
        gate(test["assertion"])
except Exception as exc:
    finish({
        "ok": False,
        "stdout": "",
        "tests": [{"name": test["name"], "passed": False, "error": str(exc)[:500]} for test in tests],
    })

namespace = {"__builtins__": SAFE_BUILTINS, "__name__": "__sandbox__"}
sys.stdout = Capture()
try:
    exec(compile(source, "<student>", "exec"), namespace, namespace)
except Exception:
    err = traceback.format_exc(limit=3)
    finish({
        "ok": False,
        "stdout": "".join(stdout_chunks)[:4000],
        "tests": [{"name": test["name"], "passed": False, "error": err[:500]} for test in tests],
    })

results = []
for test in tests:
    try:
        exec(compile(test["assertion"], "<test>", "exec"), namespace, namespace)
        results.append({"name": test["name"], "passed": True})
    except Exception as exc:
        results.append({"name": test["name"], "passed": False, "error": str(exc)[:500]})

finish({
    "ok": all(item["passed"] for item in results) and len(results) > 0,
    "stdout": "".join(stdout_chunks)[:4000],
    "tests": results,
})
`;
