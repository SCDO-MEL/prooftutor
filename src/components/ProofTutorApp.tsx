"use client";

import { useEffect, useMemo, useState } from "react";
import type {
  Lecture,
  LectureSummary,
  StudyCard,
  StudyPack,
  VerificationReceipt,
} from "@/lib/types";

type StatusPayload = {
  generationMode: "gemini" | "local";
  geminiAvailable: boolean;
  label: string;
  note: string;
};

function statusLabel(status?: string) {
  if (status === "repaired") return "REPAIRED & VERIFIED";
  if (status === "flagged") return "FLAGGED";
  if (status === "verified") return "VERIFIED";
  return "PENDING";
}

function statusClass(status?: string) {
  if (status === "repaired") return "bg-[var(--repaired-bg)] text-[var(--repaired)]";
  if (status === "flagged") return "bg-[var(--flagged-bg)] text-[var(--flagged)]";
  if (status === "verified") return "bg-[var(--verified-bg)] text-[var(--verified)]";
  return "bg-[#efe8da] text-[var(--ink-soft)]";
}

export function ProofTutorApp() {
  const [status, setStatus] = useState<StatusPayload | null>(null);
  const [lectures, setLectures] = useState<LectureSummary[]>([]);
  const [lecture, setLecture] = useState<Lecture | null>(null);
  const [pack, setPack] = useState<StudyPack | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [receiptCard, setReceiptCard] = useState<StudyCard | null>(null);
  const [practiceCardId, setPracticeCardId] = useState<string | null>(null);
  const [attempt, setAttempt] = useState("");
  const [practiceResult, setPracticeResult] = useState<string | null>(null);

  useEffect(() => {
    void Promise.all([
      fetch("/api/status").then((response) => response.json()),
      fetch("/api/lectures").then((response) => response.json()),
    ]).then(([statusJson, lectureJson]) => {
      setStatus(statusJson as StatusPayload);
      setLectures((lectureJson as { lectures: LectureSummary[] }).lectures ?? []);
    });
  }, []);

  const modeLabel = pack
    ? pack.generationMode === "gemini"
      ? "Gemini AI"
      : "Built-in Local Engine"
    : status?.label ?? "Built-in Local Engine";

  async function loadPack(nextLecture: Lecture) {
    setBusy("Generating study pack and running live verifiers…");
    setError(null);
    setPracticeResult(null);
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lecture: nextLecture, preferGemini: true }),
      });
      const json = (await response.json()) as { pack?: StudyPack; error?: string };
      if (!response.ok || !json.pack) throw new Error(json.error ?? "Generation failed.");
      setLecture(nextLecture);
      setPack(json.pack);
      setReceiptCard(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generation failed.");
    } finally {
      setBusy(null);
    }
  }

  async function openBuiltin(id: string) {
    setBusy("Parsing lecture pack…");
    setError(null);
    try {
      const response = await fetch("/api/ingest", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ packId: id }),
      });
      const json = (await response.json()) as { lecture?: Lecture; error?: string };
      if (!response.ok || !json.lecture) throw new Error(json.error ?? "Could not load pack.");
      await loadPack(json.lecture);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load pack.");
      setBusy(null);
    }
  }

  async function onUpload(file: File) {
    setBusy("Parsing uploaded lecture…");
    setError(null);
    try {
      const form = new FormData();
      form.set("file", file);
      const response = await fetch("/api/ingest", { method: "POST", body: form });
      const json = (await response.json()) as { lecture?: Lecture; error?: string };
      if (!response.ok || !json.lecture) throw new Error(json.error ?? "Upload failed.");
      await loadPack(json.lecture);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
      setBusy(null);
    }
  }

  async function runStress() {
    if (!lecture || !pack) return;
    setBusy("Injecting hallucinations and re-running verifiers…");
    setError(null);
    try {
      const response = await fetch("/api/stress", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lecture, pack }),
      });
      const json = (await response.json()) as { pack?: StudyPack; error?: string };
      if (!response.ok || !json.pack) throw new Error(json.error ?? "Stress test failed.");
      setPack(json.pack);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Stress test failed.");
    } finally {
      setBusy(null);
    }
  }

  async function runRepair(card?: StudyCard) {
    if (!lecture || !pack) return;
    setBusy("Repairing and re-verifying…");
    setError(null);
    try {
      const response = await fetch("/api/repair", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(card ? { lecture, pack, card } : { lecture, pack }),
      });
      const json = (await response.json()) as { pack?: StudyPack; error?: string };
      if (!response.ok || !json.pack) throw new Error(json.error ?? "Repair failed.");
      setPack(json.pack);
      if (receiptCard) {
        setReceiptCard(json.pack.cards.find((item) => item.id === receiptCard.id) ?? null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Repair failed.");
    } finally {
      setBusy(null);
    }
  }

  async function submitPractice(card: StudyCard) {
    if (!lecture) return;
    setBusy("Running the deterministic verifier on your attempt…");
    setPracticeResult(null);
    try {
      const response = await fetch("/api/practice", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ lecture, card, attempt }),
      });
      const json = (await response.json()) as {
        result?: { passed: boolean; summary: string };
        error?: string;
      };
      if (!response.ok || !json.result) throw new Error(json.error ?? "Practice check failed.");
      setPracticeResult(`${json.result.passed ? "VERIFIED" : "FLAGGED"} · ${json.result.summary}`);
    } catch (err) {
      setPracticeResult(err instanceof Error ? err.message : "Practice check failed.");
    } finally {
      setBusy(null);
    }
  }

  const flaggedCount = pack?.cards.filter((card) => card.status === "flagged").length ?? 0;

  return (
    <div className="min-h-screen">
      <header className="border-b border-[var(--rule)] bg-[var(--paper-raised)]">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-mono text-[11px] tracking-[0.18em] text-[var(--burgundy)]">SLAY HACKS 2026</p>
            <h1 className="font-serif text-3xl tracking-tight">ProofTutor</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded-full border border-[var(--rule)] bg-white px-3 py-1">{modeLabel}</span>
            <span className="rounded-full bg-[var(--verified-bg)] px-3 py-1 text-[var(--verified)]">
              Verification always live
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto min-w-0 max-w-6xl px-5 py-8">
        {!pack || !lecture ? (
          <HomePanel
            lectures={lectures}
            busy={busy}
            error={error}
            note={status?.note}
            onOpen={openBuiltin}
            onUpload={onUpload}
          />
        ) : (
          <StudyPanel
            lecture={lecture}
            pack={pack}
            busy={busy}
            error={error}
            flaggedCount={flaggedCount}
            practiceCardId={practiceCardId}
            attempt={attempt}
            practiceResult={practiceResult}
            onBack={() => {
              setPack(null);
              setLecture(null);
              setReceiptCard(null);
            }}
            onStress={runStress}
            onRepairAll={() => runRepair()}
            onRepairCard={(card) => runRepair(card)}
            onInspect={setReceiptCard}
            onPractice={(card) => {
              setPracticeCardId(card.id);
              setAttempt(card.code?.starter ?? "");
              setPracticeResult(null);
            }}
            onAttempt={setAttempt}
            onSubmitPractice={submitPractice}
          />
        )}
      </main>

      {receiptCard?.receipt && lecture ? (
        <ReceiptDrawer
          lecture={lecture}
          card={receiptCard}
          receipt={receiptCard.receipt}
          onClose={() => setReceiptCard(null)}
        />
      ) : null}
    </div>
  );
}

function HomePanel({
  lectures,
  busy,
  error,
  note,
  onOpen,
  onUpload,
}: {
  lectures: LectureSummary[];
  busy: string | null;
  error: string | null;
  note?: string;
  onOpen: (id: string) => void;
  onUpload: (file: File) => void;
}) {
  return (
    <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr]">
      <section>
        <p className="font-mono text-xs tracking-[0.16em] text-[var(--ink-soft)]">GENERATE → VERIFY → RECEIPT</p>
        <h2 className="mt-3 max-w-xl font-serif text-4xl leading-tight sm:text-5xl">
          An AI tutor should show its work, then prove it.
        </h2>
        <p className="mt-5 max-w-xl text-lg leading-8 text-[var(--ink-soft)]">
          ProofTutor builds a study pack from a lecture, then audits every citation, numerical step, and code
          solution with independent deterministic verifiers. The receipt is the product.
        </p>
        <ol className="mt-8 grid gap-3 sm:grid-cols-3">
          {[
            ["01", "Ingest", "PDF, Markdown, text, or a built-in lecture."],
            ["02", "Generate", "Concepts, worked math, and coding practice."],
            ["03", "Verify", "Grounding, arithmetic, and sandboxed tests."],
          ].map(([step, title, copy]) => (
            <li key={step} className="border-t border-[var(--rule)] pt-3">
              <p className="font-mono text-xs text-[var(--burgundy)]">{step}</p>
              <p className="mt-1 font-serif text-xl">{title}</p>
              <p className="mt-1 text-sm leading-6 text-[var(--ink-soft)]">{copy}</p>
            </li>
          ))}
        </ol>
        {note ? <p className="mt-6 text-sm text-[var(--ink-soft)]">{note}</p> : null}
      </section>

      <section className="space-y-4">
        <h3 className="font-serif text-2xl">Open a lecture</h3>
        {lectures.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onOpen(item.id)}
            className="block w-full border border-[var(--rule)] bg-[var(--paper-raised)] p-4 text-left transition hover:border-[var(--burgundy)]"
          >
            <p className="font-mono text-[11px] tracking-[0.14em] text-[var(--ink-soft)]">{item.course}</p>
            <p className="mt-1 font-serif text-2xl">{item.title}</p>
            <p className="mt-2 text-sm leading-6 text-[var(--ink-soft)]">{item.blurb}</p>
            <p className="mt-3 text-xs text-[var(--burgundy)]">{item.topics.join(" · ")}</p>
          </button>
        ))}

        <label className="block cursor-pointer border border-dashed border-[var(--rule)] bg-white p-4">
          <span className="font-serif text-xl">Upload a lecture</span>
          <span className="mt-1 block text-sm text-[var(--ink-soft)]">PDF, Markdown, or plain text · 2 MB max</span>
          <input
            className="mt-3 block w-full text-sm"
            type="file"
            accept=".pdf,.md,.markdown,.txt,application/pdf,text/plain,text/markdown"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onUpload(file);
            }}
          />
        </label>
        <p className="text-sm">
          <a className="text-[var(--burgundy)] underline" href="/samples/quant-notes.md">
            Download sample Markdown notes
          </a>
          {" · "}
          <a className="text-[var(--burgundy)] underline" href="/samples/sharpe-notes.pdf">
            Download sample PDF
          </a>
        </p>
        {busy ? <p className="text-sm text-[var(--ink-soft)]">{busy}</p> : null}
        {error ? <p className="text-sm text-[var(--flagged)]">{error}</p> : null}
      </section>
    </div>
  );
}

function StudyPanel(props: {
  lecture: Lecture;
  pack: StudyPack;
  busy: string | null;
  error: string | null;
  flaggedCount: number;
  practiceCardId: string | null;
  attempt: string;
  practiceResult: string | null;
  onBack: () => void;
  onStress: () => void;
  onRepairAll: () => void;
  onRepairCard: (card: StudyCard) => void;
  onInspect: (card: StudyCard) => void;
  onPractice: (card: StudyCard) => void;
  onAttempt: (value: string) => void;
  onSubmitPractice: (card: StudyCard) => void;
}) {
  const { lecture, pack } = props;
  return (
    <div>
        <div className="flex min-w-0 flex-col gap-4 border-b border-[var(--rule)] pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <button type="button" onClick={props.onBack} className="text-sm text-[var(--burgundy)]">
            ← All lectures
          </button>
          <h2 className="mt-2 font-serif text-4xl">{lecture.title}</h2>
          <p className="mt-1 text-[var(--ink-soft)]">{lecture.course}</p>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--ink-soft)]">{pack.generationNote}</p>
        </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
          <div className="border border-[var(--rule)] bg-white px-4 py-2">
            <p className="font-mono text-[11px] tracking-[0.14em] text-[var(--ink-soft)]">TRUST SCORE</p>
            <p className="font-serif text-2xl">
              {pack.trustScore}% Verified · {pack.checksPassed}/{pack.checksTotal} checks
            </p>
          </div>
          <button
            type="button"
            onClick={props.onStress}
            className="bg-[var(--burgundy)] px-4 py-2 text-sm text-white"
          >
            Inject Hallucination (Stress Test)
          </button>
          <button
            type="button"
            onClick={props.onRepairAll}
            className="border border-[var(--rule)] bg-white px-4 py-2 text-sm"
            disabled={props.flaggedCount === 0}
          >
            Auto-Repair & Re-Verify
          </button>
        </div>
      </div>

      {props.busy ? <p className="mt-4 text-sm text-[var(--ink-soft)]">{props.busy}</p> : null}
      {props.error ? <p className="mt-4 text-sm text-[var(--flagged)]">{props.error}</p> : null}

      <div className="mt-8 grid min-w-0 gap-8 lg:grid-cols-[0.85fr_1.15fr]">
        <aside className="min-w-0 space-y-4">
          <h3 className="font-serif text-2xl">Lecture source</h3>
          {lecture.pages.map((page) => (
            <article key={page.page} className="min-w-0 border border-[var(--rule)] bg-[var(--paper-raised)] p-4">
              <p className="font-mono text-[11px] tracking-[0.14em] break-words text-[var(--ink-soft)]">
                PAGE {page.page} · {page.section}
              </p>
              {page.paragraphs.map((paragraph) => (
                <p key={paragraph.slice(0, 48)} className="mt-3 text-sm leading-6">
                  {paragraph}
                </p>
              ))}
            </article>
          ))}
        </aside>

        <section className="min-w-0 space-y-4">
          <h3 className="font-serif text-2xl">Study pack</h3>
          {pack.cards.map((card) => (
            <article key={card.id} className="min-w-0 border border-[var(--rule)] bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-[11px] tracking-[0.14em] text-[var(--ink-soft)]">
                  {card.kind.toUpperCase()}
                </p>
                <span className={`rounded-full px-3 py-1 text-xs font-medium ${statusClass(card.status)}`}>
                  {statusLabel(card.status)}
                </span>
              </div>
              <h4 className="mt-2 font-serif text-2xl">{card.title}</h4>
              <p className="mt-2 leading-7 text-[var(--ink-soft)]">{card.body}</p>
              {card.hallucination ? (
                <p className="mt-3 border-l-2 border-[var(--flagged)] pl-3 text-sm text-[var(--flagged)]">
                  {card.hallucination.note}
                </p>
              ) : null}
              {card.math ? (
                <div className="mt-4 bg-[var(--paper)] p-3 font-mono text-sm">
                  {card.math.steps.map((step) => (
                    <p key={step.label}>
                      {step.label}: {step.expression} → {step.expected}
                    </p>
                  ))}
                  <p>
                    Final: {card.math.finalExpression} → {card.math.expected}
                  </p>
                </div>
              ) : null}
              {card.code ? (
                <pre className="mt-4 overflow-x-auto bg-[#1c1915] p-3 font-mono text-xs leading-5 text-[#f4f0e6]">
                  {card.code.solution}
                </pre>
              ) : null}
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => props.onInspect(card)}
                  className="border border-[var(--rule)] px-3 py-1.5 text-sm"
                >
                  Inspect Receipt
                </button>
                <button
                  type="button"
                  onClick={() => props.onPractice(card)}
                  className="border border-[var(--rule)] px-3 py-1.5 text-sm"
                >
                  Practice
                </button>
                {card.status === "flagged" ? (
                  <button
                    type="button"
                    onClick={() => props.onRepairCard(card)}
                    className="bg-[var(--repaired)] px-3 py-1.5 text-sm text-white"
                  >
                    Auto-Repair & Re-Verify
                  </button>
                ) : null}
              </div>

              {props.practiceCardId === card.id ? (
                <div className="mt-4 border-t border-[var(--rule)] pt-4">
                  <p className="text-sm font-medium">{card.practice.prompt}</p>
                  {card.practice.answerType === "code" ? (
                    <textarea
                      className="mt-2 h-40 w-full border border-[var(--rule)] bg-[var(--paper)] p-3 font-mono text-sm"
                      value={props.attempt}
                      onChange={(event) => props.onAttempt(event.target.value)}
                    />
                  ) : (
                    <input
                      className="mt-2 w-full border border-[var(--rule)] bg-[var(--paper)] px-3 py-2"
                      value={props.attempt}
                      onChange={(event) => props.onAttempt(event.target.value)}
                      placeholder={card.practice.answerType === "number" ? "Numeric answer" : "Your explanation"}
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => props.onSubmitPractice(card)}
                    className="mt-2 bg-[var(--ink)] px-3 py-1.5 text-sm text-white"
                  >
                    Verify my attempt
                  </button>
                  {props.practiceResult ? (
                    <p
                      className={`mt-3 inline-block rounded-full px-3 py-1 text-sm ${
                        props.practiceResult.startsWith("VERIFIED")
                          ? "bg-[var(--verified-bg)] text-[var(--verified)]"
                          : "bg-[var(--flagged-bg)] text-[var(--flagged)]"
                      }`}
                    >
                      {props.practiceResult}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </article>
          ))}
        </section>
      </div>
    </div>
  );
}

function ReceiptDrawer({
  lecture,
  card,
  receipt,
  onClose,
}: {
  lecture: Lecture;
  card: StudyCard;
  receipt: VerificationReceipt;
  onClose: () => void;
}) {
  const exportJson = useMemo(() => JSON.stringify({ lectureId: lecture.id, cardId: card.id, receipt }, null, 2), [
    lecture.id,
    card.id,
    receipt,
  ]);

  function download() {
    const blob = new Blob([exportJson], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${card.id}-receipt.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="fixed inset-0 z-20 flex justify-end bg-[#1c1915]/30">
      <button type="button" className="h-full flex-1 cursor-default" aria-label="Close receipt" onClick={onClose} />
      <aside className="h-full w-full max-w-full overflow-y-auto border-l border-[var(--rule)] bg-[var(--paper-raised)] p-5 sm:max-w-xl">
        <div className="sticky top-0 z-10 -mx-5 -mt-5 mb-4 flex items-start justify-between gap-3 border-b border-[var(--rule)] bg-[var(--paper-raised)] px-5 py-4">
          <div className="min-w-0">
            <p className="font-mono text-[11px] tracking-[0.14em] text-[var(--ink-soft)]">VERIFICATION RECEIPT</p>
            <h3 className="mt-1 font-serif text-3xl">{card.title}</h3>
          </div>
          <button type="button" onClick={onClose} className="shrink-0 border border-[var(--rule)] bg-white px-3 py-1 text-sm">
            Close
          </button>
        </div>
        <p className={`mt-3 inline-block rounded-full px-3 py-1 text-xs ${statusClass(receipt.status)}`}>
          {statusLabel(receipt.status)} · {receipt.passed}/{receipt.total} checks
        </p>

        <section className="mt-6">
          <h4 className="font-serif text-xl">Source highlight</h4>
          {receipt.sourceHighlights.map((highlight) => (
            <div key={`${highlight.locator}-${highlight.quote.slice(0, 24)}`} className="mt-3 border border-[var(--rule)] bg-white p-3">
              <p className="font-mono text-[11px] text-[var(--ink-soft)]">{highlight.locator}</p>
              <p className="mt-2 text-sm leading-6">
                <Highlighted paragraph={highlight.paragraph} quote={highlight.quote} matched={highlight.matched} />
              </p>
              {!highlight.matched ? (
                <p className="mt-2 text-sm text-[var(--flagged)]">Quoted text: {highlight.quote}</p>
              ) : null}
            </div>
          ))}
        </section>

        {receipt.mathTrace.length > 0 ? (
          <section className="mt-6">
            <h4 className="font-serif text-xl">Math trace</h4>
            <table className="mt-3 w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--rule)] text-[var(--ink-soft)]">
                  <th className="py-2 font-medium">Step</th>
                  <th className="py-2 font-medium">Expected</th>
                  <th className="py-2 font-medium">Evaluated</th>
                </tr>
              </thead>
              <tbody>
                {receipt.mathTrace.map((row) => (
                  <tr key={row.label} className="border-b border-[var(--rule)]">
                    <td className="py-2">
                      {row.label}
                      <div className="font-mono text-xs text-[var(--ink-soft)]">{row.expression}</div>
                    </td>
                    <td className="py-2">{row.expected}</td>
                    <td className={`py-2 ${row.passed ? "text-[var(--verified)]" : "text-[var(--flagged)]"}`}>
                      {row.evaluated ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ) : null}

        {receipt.codeTrace ? (
          <section className="mt-6">
            <h4 className="font-serif text-xl">Code execution trace</h4>
            <p className="mt-2 text-sm text-[var(--ink-soft)]">
              {receipt.codeTrace.runtime} · {receipt.codeTrace.elapsedMs} ms
              {receipt.codeTrace.timedOut ? " · timed out" : ""}
            </p>
            <ul className="mt-3 space-y-2 text-sm">
              {receipt.codeTrace.tests.map((test) => (
                <li key={test.name} className={test.passed ? "text-[var(--verified)]" : "text-[var(--flagged)]"}>
                  {test.passed ? "PASS" : "FAIL"} · {test.name}
                  {test.error ? ` — ${test.error}` : ""}
                </li>
              ))}
            </ul>
            {receipt.codeTrace.stdout ? (
              <pre className="mt-3 overflow-x-auto bg-[var(--paper)] p-3 font-mono text-xs">{receipt.codeTrace.stdout}</pre>
            ) : null}
          </section>
        ) : null}

        <section className="mt-6">
          <h4 className="font-serif text-xl">Checks</h4>
          <ul className="mt-3 space-y-2 text-sm">
            {receipt.checks.map((check) => (
              <li key={check.id}>
                <span className={check.passed ? "text-[var(--verified)]" : "text-[var(--flagged)]"}>
                  {check.passed ? "PASS" : "FAIL"}
                </span>{" "}
                · {check.summary}
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-6">
          <h4 className="font-serif text-xl">Reproducible hash</h4>
          <p className="mt-2 break-all font-mono text-xs">{receipt.hash}</p>
          <button type="button" onClick={download} className="mt-3 border border-[var(--rule)] bg-white px-3 py-1.5 text-sm">
            Export receipt JSON
          </button>
        </section>
      </aside>
    </div>
  );
}

function Highlighted({ paragraph, quote, matched }: { paragraph: string; quote: string; matched: boolean }) {
  if (!matched || !paragraph) return <>{paragraph || "No source paragraph matched this citation."}</>;
  const index = paragraph.toLowerCase().indexOf(quote.toLowerCase());
  if (index < 0) return <>{paragraph}</>;
  return (
    <>
      {paragraph.slice(0, index)}
      <mark className="bg-[#f0dfb4] px-0.5">{paragraph.slice(index, index + quote.length)}</mark>
      {paragraph.slice(index + quote.length)}
    </>
  );
}
