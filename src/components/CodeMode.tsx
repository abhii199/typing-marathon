"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  backspace,
  backspaceWord,
  buildSnippet,
  computeCodeStats,
  initEngine,
  isComplete,
  typeChar,
  type CodeStats,
  type Engine,
} from "@/lib/codeEngine";
import { LANGUAGES, PROBLEMS, type Language, type Problem } from "@/lib/problems";
import { formatClock, type Sample } from "@/lib/stats";
import { readNumber, readStorage, writeStorage } from "@/lib/storage";
import CodeResults from "@/components/CodeResults";
import TerminalWindow from "@/components/TerminalWindow";

const LANG_KEY = "typemarathon:code:lang";
const PROBLEM_KEY = "typemarathon:code:problem";
const bestKey = (lang: Language, id: string) => `typemarathon:code:best:${lang}:${id}`;

const VISIBLE_LINES = 14;
const LINE_HEIGHT = 1.7; // em
const LINES_ABOVE_CARET = 4;

/** Picks the problem and language; each attempt is a fresh, keyed CodeSession. */
export default function CodeMode() {
  const [ready, setReady] = useState(false);
  const [lang, setLang] = useState<Language>("ts");
  const [index, setIndex] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [bests, setBests] = useState<Record<string, number>>({});

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const storedLang = readStorage(LANG_KEY);
      if (storedLang === "ts" || storedLang === "rust") setLang(storedLang);
      const storedProblem = PROBLEMS.findIndex((p) => p.id === readStorage(PROBLEM_KEY));
      if (storedProblem >= 0) setIndex(storedProblem);
      const loaded: Record<string, number> = {};
      for (const p of PROBLEMS) {
        for (const l of LANGUAGES) {
          const best = readNumber(bestKey(l.value, p.id));
          if (best !== null) loaded[`${l.value}:${p.id}`] = best;
        }
      }
      setBests(loaded);
      setReady(true);
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const problem = PROBLEMS[index];
  const language = LANGUAGES.find((l) => l.value === lang)!;
  const best = bests[`${lang}:${problem.id}`] ?? null;

  const selectProblem = useCallback((i: number) => {
    setIndex(i);
    writeStorage(PROBLEM_KEY, PROBLEMS[i].id);
  }, []);

  const changeLang = useCallback((l: Language) => {
    setLang(l);
    writeStorage(LANG_KEY, l);
  }, []);

  const next = useCallback(() => selectProblem((index + 1) % PROBLEMS.length), [index, selectProblem]);
  const retry = useCallback(() => setAttempt((a) => a + 1), []);

  const record = useCallback(
    (wpm: number) => {
      const key = `${lang}:${problem.id}`;
      setBests((prev) => {
        if (prev[key] !== undefined && prev[key] >= wpm) return prev;
        writeStorage(bestKey(lang, problem.id), String(wpm));
        return { ...prev, [key]: wpm };
      });
    },
    [lang, problem.id]
  );

  const renderControls = (running: boolean) => (
    <div
      className={`flex flex-wrap items-center gap-2 transition-opacity duration-200 ${
        running ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <div className="flex gap-1 rounded-lg bg-bg-soft p-1 text-sm" role="radiogroup" aria-label="Language">
        {LANGUAGES.map((l) => (
          <button
            key={l.value}
            type="button"
            role="radio"
            aria-checked={l.value === lang}
            tabIndex={running ? -1 : 0}
            onClick={() => changeLang(l.value)}
            className={`rounded-md px-3 py-1 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-caret ${
              l.value === lang ? "text-caret" : "text-sub hover:text-text-active"
            }`}
          >
            {l.label}
          </button>
        ))}
      </div>
      <select
        aria-label="Problem"
        value={index}
        tabIndex={running ? -1 : 0}
        onChange={(e) => selectProblem(Number(e.target.value))}
        className="rounded-lg bg-bg-soft px-3 py-1.5 text-sm text-text-active outline-none focus-visible:ring-1 focus-visible:ring-caret"
      >
        {PROBLEMS.map((p, i) => {
          const b = bests[`${lang}:${p.id}`];
          return (
            <option key={p.id} value={i}>
              {i + 1}. {p.title} · {p.difficulty}
              {b !== undefined ? ` · ✓ ${b} wpm` : ""}
            </option>
          );
        })}
      </select>
      <button
        type="button"
        tabIndex={running ? -1 : 0}
        onClick={next}
        className="rounded-lg bg-bg-soft px-3 py-1.5 text-sm text-sub transition-colors hover:text-text-active focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-caret"
      >
        next →
      </button>
    </div>
  );

  if (!ready) return <main className="flex w-full max-w-5xl flex-1" />;

  return (
    <CodeSession
      key={`${lang}:${problem.id}:${attempt}`}
      problem={problem}
      lang={lang}
      languageLabel={language.label}
      indentUnit={language.indent}
      best={best}
      onRecord={record}
      onNext={next}
      onRetry={retry}
      renderControls={renderControls}
    />
  );
}

type Phase = "idle" | "running" | "finished";

type SessionProps = {
  problem: Problem;
  lang: Language;
  languageLabel: string;
  indentUnit: number;
  best: number | null;
  onRecord: (wpm: number) => void;
  onNext: () => void;
  onRetry: () => void;
  renderControls: (running: boolean) => React.ReactNode;
};

function CodeSession({
  problem,
  lang,
  languageLabel,
  indentUnit,
  best,
  onRecord,
  onNext,
  onRetry,
  renderControls,
}: SessionProps) {
  const snippet = useMemo(() => buildSnippet(problem.code[lang], lang), [problem, lang]);
  const [engine, setEngine] = useState<Engine>(() => initEngine(snippet));
  const [phase, setPhase] = useState<Phase>("idle");
  const [focused, setFocused] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [caret, setCaret] = useState({ x: 0, y: 0, w: 0, h: 0, ready: false });
  const [live, setLive] = useState({ elapsedMs: 0, wpm: 0 });
  const [result, setResult] = useState<{
    stats: CodeStats;
    previousBest: number | null;
    isNewBest: boolean;
  } | null>(null);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const codeRef = useRef<HTMLDivElement>(null);
  const cellRefs = useRef<Map<number, HTMLSpanElement>>(new Map());
  const engineRef = useRef(engine);
  const startRef = useRef(0);
  const samplesRef = useRef<Sample[]>([]);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    engineRef.current = engine;
  }, [engine]);

  useEffect(() => {
    const id = requestAnimationFrame(() => inputRef.current?.focus());
    return () => {
      cancelAnimationFrame(id);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, []);

  const recordSamples = useCallback((upToSec: number, e: Engine) => {
    while (samplesRef.current.length < upToSec) {
      samplesRef.current.push({ correct: e.correctKeys, total: e.totalKeys });
    }
  }, []);

  const finish = useCallback(
    (final: Engine) => {
      const elapsedMs = Date.now() - startRef.current;
      recordSamples(Math.max(1, Math.round(elapsedMs / 1000)), final);
      const stats = computeCodeStats(snippet, final, elapsedMs, samplesRef.current);
      const rounded = Math.round(stats.wpm);
      const isNewBest = rounded > 0 && (best === null || rounded > best);
      if (isNewBest) onRecord(rounded);
      setResult({ stats, previousBest: best, isNewBest });
      setPhase("finished");
      setIsTyping(false);
      inputRef.current?.blur();
    },
    [snippet, best, onRecord, recordSamples]
  );

  useEffect(() => {
    if (phase !== "running") return;
    const id = setInterval(() => {
      const elapsedMs = Date.now() - startRef.current;
      recordSamples(Math.floor(elapsedMs / 1000), engineRef.current);
      const minutes = elapsedMs / 60000;
      setLive({ elapsedMs, wpm: minutes > 0 ? engineRef.current.correctKeys / 5 / minutes : 0 });
    }, 250);
    return () => clearInterval(id);
  }, [phase, recordSamples]);

  const markTyping = useCallback(() => {
    setIsTyping(true);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => setIsTyping(false), 700);
  }, []);

  const apply = useCallback(
    (next: Engine, startsTimer: boolean) => {
      if (phase === "idle" && startsTimer) {
        startRef.current = Date.now();
        setPhase("running");
      }
      setEngine(next);
      markTyping();
      if (isComplete(snippet, next)) finish(next);
    },
    [phase, snippet, markTyping, finish]
  );

  // Control keys come through keydown...
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.nativeEvent.isComposing) return;
      if (e.key === "Escape") {
        e.preventDefault();
        onRetry();
        return;
      }
      if (e.key === "Tab") {
        // Indentation is automatic, so Tab never moves focus away mid-run.
        e.preventDefault();
        return;
      }
      if (phase === "finished") return;
      if (e.key === "Backspace") {
        e.preventDefault();
        apply(e.altKey || e.ctrlKey ? backspaceWord(snippet, engine) : backspace(snippet, engine), false);
      } else if (e.key === "Enter") {
        e.preventDefault();
        apply(typeChar(snippet, engine, "\n"), true);
      }
    },
    [phase, snippet, engine, onRetry, apply]
  );

  // ...and text through the input event, which also covers IME, dead keys and phone keyboards.
  const handleInput = useCallback(
    (e: React.FormEvent<HTMLTextAreaElement>) => {
      const el = e.currentTarget;
      if ((e.nativeEvent as InputEvent).isComposing) return;
      const text = el.value.replace(/\r/g, "");
      el.value = "";
      if (!text || phase === "finished") return;
      let next = engine;
      for (const ch of text) {
        next = typeChar(snippet, next, ch === "\t" ? " " : ch);
        if (isComplete(snippet, next)) break;
      }
      apply(next, true);
    },
    [phase, snippet, engine, apply]
  );

  // Results shortcuts, and "press any key to focus".
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase === "finished") {
        if (e.key === "Tab" || e.key === "Enter") {
          e.preventDefault();
          onNext();
        } else if (e.key === "Escape") {
          e.preventDefault();
          onRetry();
        }
        return;
      }
      const active = document.activeElement;
      if (active === inputRef.current) return;
      if (active instanceof HTMLButtonElement || active instanceof HTMLSelectElement) return;
      if (e.metaKey || e.ctrlKey || e.key.length !== 1) return;
      inputRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, onNext, onRetry]);

  const updateCaret = useCallback(() => {
    const container = codeRef.current;
    const target = cellRefs.current.get(engine.cursor);
    if (!container || !target) {
      setCaret((c) => (c.ready ? { ...c, ready: false } : c));
      return;
    }
    const base = container.getBoundingClientRect();
    const rect = target.getBoundingClientRect();
    setCaret({ x: rect.left - base.left, y: rect.top - base.top, w: rect.width, h: rect.height, ready: true });
  }, [engine.cursor]);

  useLayoutEffect(() => {
    updateCaret();
  }, [updateCaret]);

  useEffect(() => {
    window.addEventListener("resize", updateCaret);
    return () => window.removeEventListener("resize", updateCaret);
  }, [updateCaret]);

  const setCellRef = useCallback((index: number, el: HTMLSpanElement | null) => {
    if (el) cellRefs.current.set(index, el);
    else cellRefs.current.delete(index);
  }, []);

  if (phase === "finished" && result) {
    return (
      <main className="flex w-full max-w-5xl flex-1 flex-col justify-center">
        <CodeResults
          stats={result.stats}
          problem={problem}
          languageLabel={languageLabel}
          previousBest={result.previousBest}
          isNewBest={result.isNewBest}
          onNext={onNext}
          onRetry={onRetry}
        />
      </main>
    );
  }

  const running = phase === "running";
  const cells = snippet.cells;
  const caretLine = cells[engine.cursor]?.line ?? snippet.lines.length - 1;
  const maxOffset = Math.max(0, snippet.lines.length - VISIBLE_LINES);
  const offset = Math.min(maxOffset, Math.max(0, caretLine - LINES_ABOVE_CARET));
  const visible = Math.min(VISIBLE_LINES, snippet.lines.length);
  const gutterWidth = `${String(snippet.lines.length).length + 1}ch`;

  return (
    <main className="flex w-full max-w-5xl flex-1 flex-col justify-center">
      <div className="mb-5 flex min-h-10 flex-wrap items-end justify-between gap-4">
        <div className="flex items-baseline gap-4 tabular-nums">
          {running ? (
            <>
              <span className="text-3xl text-caret">{formatClock(live.elapsedMs / 1000)}</span>
              {live.elapsedMs > 2000 && <span className="text-lg text-sub">{Math.round(live.wpm)} wpm</span>}
            </>
          ) : (
            <span className="text-sm text-sub">start typing to begin</span>
          )}
        </div>
        {renderControls(running)}
      </div>

      <section
        className={`mb-5 rounded-lg border border-border px-5 py-4 transition-opacity duration-200 ${
          running ? "opacity-70" : "opacity-100"
        }`}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 className="text-lg text-text-active">
            {problem.title}
            <span className={`ml-3 text-xs ${problem.difficulty === "easy" ? "text-sub" : "text-caret"}`}>
              {problem.difficulty}
            </span>
            <span className="ml-3 text-xs text-sub">{problem.topic}</span>
          </h2>
          <div className="text-xs text-sub">
            {problem.time} time · {problem.space} space
            {best !== null && <span className="ml-3">best {best} wpm</span>}
          </div>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-text-active/85">{problem.description}</p>
      </section>

      <TerminalWindow
        title={`${problem.id.replace(/-/g, "_")}.${lang === "ts" ? "ts" : "rs"}`}
        right={<span className="text-xs">{languageLabel}</span>}
      >
      <div className="typing-area relative w-full cursor-text" onClick={() => inputRef.current?.focus()}>
        {!focused && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center fade-in">
            <span className="rounded-md border border-border bg-bg px-4 py-2 text-sm text-text-active">
              click or press any key to focus
            </span>
          </div>
        )}

        <div
          className="code-view relative overflow-hidden"
          style={{
            height: `${visible * LINE_HEIGHT}em`,
            fontSize: "clamp(1rem, 1.5vw, 1.2rem)",
            lineHeight: LINE_HEIGHT,
          }}
        >
          <div
            ref={codeRef}
            className="relative select-none transition-[opacity,transform] duration-200"
            style={{
              transform: `translateY(-${offset * LINE_HEIGHT}em)`,
              opacity: focused ? 1 : 0.7,
            }}
          >
            {caret.ready && (
              <div
                className={`caret ${!isTyping && focused ? "blink" : ""}`}
                style={{
                  transform: `translate(${caret.x}px, ${caret.y}px)`,
                  width: `${caret.w}px`,
                  height: `${caret.h}px`,
                  opacity: focused ? 1 : 0,
                }}
              />
            )}

            {snippet.lines.map((lineCells, li) => (
              <div
                key={li}
                className={`code-line ${li === caretLine ? "current" : ""}`}
                style={{ height: `${LINE_HEIGHT}em` }}
              >
                <span className="code-gutter" style={{ width: gutterWidth }}>
                  {li + 1}
                </span>
                <span className="code-text">
                  {lineCells.map((cell) => {
                    const ref = (el: HTMLSpanElement | null) => setCellRef(cell.index, el);
                    if (cell.auto) {
                      const guide = cell.col % indentUnit === 0 ? " guide" : "";
                      return (
                        <span key={cell.index} ref={ref} className={`code-indent${guide}`}>
                          {" "}
                        </span>
                      );
                    }
                    const typed = engine.typed[cell.index];
                    const isCursor = cell.index === engine.cursor;
                    if (cell.ch === "\n") {
                      const cls = isCursor ? (engine.blocked ? "code-nl blocked" : "code-nl next") : "code-nl";
                      return (
                        <span key={cell.index} ref={ref} className={cls} aria-hidden>
                          {isCursor ? "↵" : " "}
                        </span>
                      );
                    }
                    const state = typed === null ? "upcoming" : typed === cell.ch ? "correct" : "incorrect";
                    const blocked = isCursor && engine.blocked ? " blocked" : "";
                    return (
                      <span key={cell.index} ref={ref} className={`code-char ${state} tok-${cell.kind}${blocked}`}>
                        {cell.ch}
                      </span>
                    );
                  })}
                </span>
              </div>
            ))}
          </div>
        </div>

        <textarea
          ref={inputRef}
          className="absolute inset-0 h-full w-full cursor-default resize-none opacity-0"
          aria-label={`Type the ${languageLabel} solution for ${problem.title}`}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          onPaste={(e) => e.preventDefault()}
          onDrop={(e) => e.preventDefault()}
          onKeyDown={handleKeyDown}
          onInput={handleInput}
          onCompositionEnd={handleInput}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
      </div>
      </TerminalWindow>

      <div className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-xs text-sub">
        <span>
          <kbd className="kbd">enter</kbd> new line
        </span>
        <span>indentation is automatic</span>
        <span>
          <kbd className="kbd">opt</kbd>+<kbd className="kbd">⌫</kbd> delete word
        </span>
        <span>
          <kbd className="kbd">esc</kbd> restart
        </span>
      </div>
    </main>
  );
}
