# ProofTutor

ProofTutor is a study tool for students who use AI tutors and cannot tell a grounded explanation from a confident mistake. It turns a lecture into a study pack, then audits every citation, numerical step, and code solution with deterministic verifiers and a reproducible receipt.

Built for the SLAY HACKS 2026 AI Hackathon.

## Problem

Large language models hallucinate citations, make quiet arithmetic mistakes, and emit code that fails on edge cases. A student reading a polished explanation has no independent way to check the claim against the lecture, recompute the number, or run the code.

## Solution

ProofTutor separates generation from verification:

1. **Ingest** a PDF, Markdown file, plain-text notes, or one of three built-in university lecture packs.
2. **Generate** concept summaries, worked math examples, and coding problems.
3. **Verify** every card with live deterministic checkers.
4. **Issue a receipt** with the source locator, math trace, code trace, and a SHA-256 hash.

Generation can use Gemini when `GEMINI_API_KEY` is set. The app works with no API key and no sign-in. In that case the Built-in Local Engine generates the pack. Verification is always deterministic and live, in both modes.

## Architecture

```mermaid
flowchart LR
  A[Lecture PDF / Markdown / text] --> B[Parser]
  C[Built-in lecture packs] --> B
  B --> D{GEMINI_API_KEY set and upload?}
  D -->|yes| E[Gemini AI generation]
  D -->|no| F[Built-in Local Engine]
  E --> G[Study pack]
  F --> G
  G --> H[Citation grounding verifier]
  G --> I[Math and formula verifier]
  G --> J[Sandboxed code verifier]
  H --> K[Verifiable receipt]
  I --> K
  J --> K
  K --> L[Study UI, stress test, practice mode]
```

## The three deterministic verifiers

### Citation grounding

Each cited quote is normalized and matched against the parsed lecture pages and paragraphs. The verifier tries an exact normalized substring match first, then token n-gram overlap. It also checks that the claim shares content with the matched quote and paragraph, and that a page hint agrees with the located page. A fabricated quote, or a real quote attached to an unrelated claim, is flagged.

### Math and formula

Worked steps and the final answer are evaluated with a restricted math.js scope. Expressions may use numbers, arithmetic, and a small allowlist of functions such as `sqrt`, `ln`, and `normcdf`. The receipt shows the claimed value beside the independently evaluated value. A student practice answer is checked against that live evaluation.

### Sandboxed code

Python and JavaScript solutions run in a separate process with a 2 second timeout and a clean environment that does not include the server's API key. When the host allows it, that process also runs in a network-isolated namespace. Python checks use a syntax and attribute allowlist, or the bounded Python subset runner when Python 3 is unavailable. JavaScript checks use a restricted Node process. The receipt records each unit test, stdout, runtime, and whether the sandbox timed out.

## Hallucination stress test

**Inject Hallucination (Stress Test)** rewrites the pack on purpose: a fabricated quote, a wrong numerical result, or a buggy edge-case function. The verifiers run again and mark the cards **FLAGGED**, with the failing receipt. **Auto-Repair & Re-Verify** restores the grounded card and runs the same checkers again, which returns the card to **REPAIRED & VERIFIED**.

## Local setup

Requirements: Node.js 20+ and Python 3 for the Python code sandbox.

```bash
npm install
npm test
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). No login is required.

Optional live Gemini generation for uploaded lectures:

```bash
export GEMINI_API_KEY=your_key_here
npm run dev
```

Do not commit the key. The browser never receives it.

Useful commands:

```bash
npm test
npm run lint
npm run build
npm start
```

Sample files for the upload path:

- `public/samples/quant-notes.md`
- `public/samples/sharpe-notes.pdf`

## API

| Route | Purpose |
| --- | --- |
| `GET /api/status` | Generation mode and verification note |
| `GET /api/lectures` | Built-in lecture list |
| `POST /api/ingest` | Load a built-in pack or parse an upload |
| `POST /api/generate` | Generate a study pack and verify every card |
| `POST /api/verify` | Re-run deterministic verification |
| `POST /api/stress` | Inject hallucinations and re-verify |
| `POST /api/repair` | Restore flagged cards and re-verify |
| `POST /api/practice` | Verify a student's own answer or code |

## Open-Source, Third-Party & AI Tools Disclosure

Required by SLAY HACKS 2026 Rule §7 and the submission guidance on AI implementation.

### Original work

The ProofTutor product concept, lecture packs, study-card content, verifier design, receipt format, stress-test flow, and user interface in this repository were written for this hackathon submission.

### Application frameworks and libraries

| Component | Role | License |
| --- | --- | --- |
| Next.js | Web application and API routes | MIT |
| React | User interface | MIT |
| TypeScript | Application language | Apache-2.0 |
| Tailwind CSS | Styling | MIT |
| math.js | Deterministic expression evaluation | Apache-2.0 |
| unpdf | PDF text extraction | MIT |
| Vitest | Automated tests | MIT |
| Node.js permission model, `vm`, `crypto`, and `child_process` | Isolated JavaScript runner, receipt hashes, Python subprocess | Node.js license |
| CPython 3 | Python sandbox runtime | PSF |

### AI models and services

- **Google Gemini** (`gemini-2.0-flash`) is optional. If `GEMINI_API_KEY` is present, uploaded lectures may be sent to the Gemini API to draft study cards. The key is read only from the server environment. Gemini output is never treated as verified until the deterministic checkers run.
- **Built-in Local Engine** is the default generator. It uses extractive selection and structured templates written in this repository. It is not a hosted model.
- No student lecture upload is stored in a database. The published demo keeps lecture and pack state in the browser session for the current visit.

### Development tools

This project was implemented with the assistance of an AI coding agent in Cursor / Grok Build. The generated code was reviewed, tested, and corrected in this repository. No third-party lecture text, copyrighted problem sets, or private student data are included. The three lecture packs are original teaching notes written for the demo.

### Limitations

- Citation grounding checks textual support in the uploaded lecture. It does not prove that the lecture itself is correct.
- The math verifier checks the expressions attached to a card. It does not infer an unstated formula from prose.
- Python cards run in a separate Python 3 process when that runtime is available, and otherwise in a separate Node process that executes the bounded Python subset. JavaScript cards run in a separate Node process.
- Gemini generation depends on the external API, network access, and the quality of the model response. If Gemini is missing or returns an unusable pack, ProofTutor falls back to the local engine.
- The code sandbox runs submitted solutions in a separate process with a short timeout. It accepts the small Python and JavaScript subset used by the lecture problems.

## License

MIT. See the dependency licenses above for third-party components.

Submitted project: [Devpost](https://devpost.com/software/prooftutor) · [GitHub](https://github.com/SCDO-MEL/prooftutor)
