"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { generateWords } from "@/lib/words";
import { computeStats, formatClock, type Sample, type SprintStats } from "@/lib/stats";
import SprintResults from "@/components/SprintResults";

type CharState = "upcoming" | "correct" | "incorrect" | "extra";

type WordState = {
  text: string;
  typed: string;
};

/** Sprint length in minutes, or endless practice. */
type Mode = number | "endless";
type Phase = "idle" | "running" | "finished";

const MODE_OPTIONS: { value: Mode; label: string }[] = [
  { value: 5, label: "5 min" },
  { value: 10, label: "10 min" },
  { value: "endless", label: "endless" },
];

const INITIAL_COUNT = 120;
const CHUNK_SIZE = 60;
const MODE_KEY = "typemarathon:mode";
const bestKey = (minutes: number) => `typemarathon:best:${minutes}`;

function buildWordStates(words: string[]): WordState[] {
  return words.map((text) => ({ text, typed: "" }));
}

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // storage unavailable (private mode, blocked) - ignore
  }
}

export default function TypingTest() {
  const [words, setWords] = useState<WordState[]>([]);
  const [activeWordIndex, setActiveWordIndex] = useState(0);
  const [focused, setFocused] = useState(false);
  const [caret, setCaret] = useState({ x: 0, y: 0, h: 28, ready: false });
  const [isTyping, setIsTyping] = useState(false);

  const [mode, setMode] = useState<Mode>(5);
  const [phase, setPhase] = useState<Phase>("idle");
  const [live, setLive] = useState({ elapsedMs: 0, wpm: 0 });
  const [result, setResult] = useState<{
    stats: SprintStats;
    previousBest: number | null;
    isNewBest: boolean;
  } | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const wordsRef = useRef<HTMLDivElement>(null);
  const charRefs = useRef<Map<string, HTMLSpanElement>>(new Map());
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lineOffsetRef = useRef(0);

  // Mirrors of state for the timer callback, plus keystroke counters.
  const wordsStateRef = useRef<WordState[]>([]);
  const activeIndexRef = useRef(0);
  const startTimeRef = useRef(0);
  const keysRef = useRef({ correct: 0, total: 0 });
  const samplesRef = useRef<Sample[]>([]);

  const activeWord = words[activeWordIndex];
  const isSprint = mode !== "endless";
  const durationSec = isSprint ? mode * 60 : 0;

  useEffect(() => {
    wordsStateRef.current = words;
    activeIndexRef.current = activeWordIndex;
  }, [words, activeWordIndex]);

  const setCharRef = useCallback((key: string, el: HTMLSpanElement | null) => {
    if (el) charRefs.current.set(key, el);
    else charRefs.current.delete(key);
  }, []);

  const focusInput = useCallback(() => {
    inputRef.current?.focus();
  }, []);

  const reset = useCallback(() => {
    setWords(buildWordStates(generateWords(INITIAL_COUNT)));
    setActiveWordIndex(0);
    setIsTyping(false);
    setPhase("idle");
    setLive({ elapsedMs: 0, wpm: 0 });
    setResult(null);
    keysRef.current = { correct: 0, total: 0 };
    samplesRef.current = [];
    lineOffsetRef.current = 0;
    if (inputRef.current) inputRef.current.value = "";
    if (wordsRef.current) wordsRef.current.style.transform = "translateY(0px)";
    requestAnimationFrame(() => inputRef.current?.focus());
  }, []);

  const changeMode = useCallback(
    (next: Mode) => {
      setMode(next);
      writeStorage(MODE_KEY, String(next));
      reset();
    },
    [reset]
  );

  const maybeAppendWords = useCallback((nextIndex: number, total: number) => {
    if (nextIndex > total - 40) {
      setWords((prev) => [...prev, ...buildWordStates(generateWords(CHUNK_SIZE))]);
    }
  }, []);

  // Client-only setup: random words and the saved mode would mismatch server HTML.
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const stored = readStorage(MODE_KEY);
      if (stored === "endless") setMode("endless");
      else if (stored && MODE_OPTIONS.some((o) => o.value === Number(stored))) setMode(Number(stored));
      setWords(buildWordStates(generateWords(INITIAL_COUNT)));
      focusInput();
    });
    return () => cancelAnimationFrame(id);
  }, [focusInput]);

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, []);

  const markTyping = useCallback(() => {
    setIsTyping(true);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => setIsTyping(false), 700);
  }, []);

  const recordSamples = useCallback((upToSec: number) => {
    while (samplesRef.current.length < upToSec) samplesRef.current.push({ ...keysRef.current });
  }, []);

  const finishSprint = useCallback(() => {
    if (!isSprint) return;
    recordSamples(durationSec);
    const stats = computeStats({
      words: wordsStateRef.current,
      activeIndex: activeIndexRef.current,
      correctKeys: keysRef.current.correct,
      totalKeys: keysRef.current.total,
      durationSec,
      samples: samplesRef.current,
    });

    const storedBest = readStorage(bestKey(mode));
    const previousBest = storedBest !== null && !Number.isNaN(Number(storedBest)) ? Number(storedBest) : null;
    const rounded = Math.round(stats.wpm);
    const isNewBest = rounded > 0 && (previousBest === null || rounded > previousBest);
    if (isNewBest) writeStorage(bestKey(mode), String(rounded));

    setResult({ stats, previousBest, isNewBest });
    setPhase("finished");
    setIsTyping(false);
    inputRef.current?.blur();
  }, [isSprint, durationSec, mode, recordSamples]);

  // Sprint clock.
  useEffect(() => {
    if (phase !== "running" || !isSprint) return;
    const tick = () => {
      const elapsedMs = Date.now() - startTimeRef.current;
      recordSamples(Math.min(Math.floor(elapsedMs / 1000), durationSec));
      if (elapsedMs >= durationSec * 1000) {
        finishSprint();
        return;
      }
      const minutes = elapsedMs / 60000;
      setLive({ elapsedMs, wpm: minutes > 0 ? keysRef.current.correct / 5 / minutes : 0 });
    };
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [phase, isSprint, durationSec, finishSprint, recordSamples]);

  // Any printable key focuses the input; Tab restarts from the results screen.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase === "finished") {
        if (e.key === "Tab") {
          e.preventDefault();
          reset();
        }
        return;
      }
      if (document.activeElement === inputRef.current) return;
      if (document.activeElement instanceof HTMLButtonElement) return;
      if (e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1) return;
      inputRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, reset]);

  const updateCaret = useCallback(() => {
    const container = wordsRef.current;
    if (!container || !activeWord) return;

    const typedLen = activeWord.typed.length;
    const targetCharIndex = Math.min(typedLen, activeWord.text.length - 1);
    const isAtWordEnd = typedLen >= activeWord.text.length;
    const key = `c-${activeWordIndex}-${targetCharIndex}`;
    const target = charRefs.current.get(key);

    if (!target) {
      setCaret((c) => ({ ...c, ready: false }));
      return;
    }

    const containerRect = container.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const x = (isAtWordEnd ? targetRect.right : targetRect.left) - containerRect.left;
    const y = targetRect.top - containerRect.top;
    const h = targetRect.height;

    setCaret({ x, y, h, ready: true });

    const lineHeight = h * 1.85;
    const visibleTop = -lineOffsetRef.current;
    const visibleBottom = visibleTop + lineHeight * 3;
    if (y > visibleBottom) {
      lineOffsetRef.current -= lineHeight;
      container.style.transition = "transform 180ms cubic-bezier(0.2, 0.8, 0.2, 1)";
      container.style.transform = `translateY(${lineOffsetRef.current}px)`;
    } else if (y < visibleTop && lineOffsetRef.current < 0) {
      lineOffsetRef.current = Math.min(0, lineOffsetRef.current + lineHeight);
      container.style.transition = "transform 180ms cubic-bezier(0.2, 0.8, 0.2, 1)";
      container.style.transform = `translateY(${lineOffsetRef.current}px)`;
    }
  }, [activeWord, activeWordIndex]);

  useLayoutEffect(() => {
    updateCaret();
  }, [updateCaret, words, activeWordIndex, phase]);

  useEffect(() => {
    const onResize = () => updateCaret();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [updateCaret]);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value;
      const current = words[activeWordIndex];
      if (!current || phase === "finished") {
        e.target.value = "";
        return;
      }

      if (phase === "idle" && isSprint && value.trim() !== "") {
        startTimeRef.current = Date.now();
        setPhase("running");
      }

      if (value.endsWith(" ")) {
        const typed = value.slice(0, -1);
        if (typed === "") {
          // Space on an empty word does nothing, so you can't skip words by accident.
          e.target.value = "";
          return;
        }
        keysRef.current.total += 1;
        if (typed === current.text) keysRef.current.correct += 1;

        setWords((prev) => {
          const next = [...prev];
          next[activeWordIndex] = { ...next[activeWordIndex], typed };
          return next;
        });
        const nextIndex = activeWordIndex + 1;
        setActiveWordIndex(nextIndex);
        maybeAppendWords(nextIndex, words.length);
        e.target.value = "";
        markTyping();
        return;
      }

      const maxLen = current.text.length + 20;
      const nextTyped = value.slice(0, maxLen);
      for (let i = current.typed.length; i < nextTyped.length; i++) {
        keysRef.current.total += 1;
        if (nextTyped[i] === current.text[i]) keysRef.current.correct += 1;
      }
      setWords((prev) => {
        const next = [...prev];
        next[activeWordIndex] = { ...next[activeWordIndex], typed: nextTyped };
        return next;
      });
      markTyping();
    },
    [activeWordIndex, words, phase, isSprint, markTyping, maybeAppendWords]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Tab") {
        e.preventDefault();
        reset();
        return;
      }

      const input = e.currentTarget;
      if (e.key === "Backspace" && input.value === "" && activeWordIndex > 0) {
        e.preventDefault();
        const prevIndex = activeWordIndex - 1;
        const prevWord = words[prevIndex];
        const prevCorrect = prevWord.typed === prevWord.text;
        if (!prevCorrect) {
          setActiveWordIndex(prevIndex);
          const newValue = prevWord.typed;
          requestAnimationFrame(() => {
            if (inputRef.current) {
              inputRef.current.value = newValue;
              inputRef.current.setSelectionRange(newValue.length, newValue.length);
            }
          });
        }
      }
    },
    [activeWordIndex, words, reset]
  );

  const renderedWords = useMemo(() => {
    const start = Math.max(0, activeWordIndex - 40);
    const end = Math.min(words.length, activeWordIndex + 140);
    return { start, slice: words.slice(start, end) };
  }, [words, activeWordIndex]);

  const caretClass = `caret ${!isTyping && focused ? "blink" : ""}`;
  const running = phase === "running";
  const remainingSec = durationSec - live.elapsedMs / 1000;

  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center px-6 py-10">
      <header className="mb-16 flex w-full max-w-5xl items-center justify-between text-sub">
        <div className="flex items-center gap-3">
          <div className="text-2xl font-semibold tracking-tight text-caret">typemarathon</div>
          <span className="rounded bg-bg-soft px-2 py-0.5 text-xs text-sub">{isSprint ? "sprint" : "marathon"}</span>
        </div>
        <div className="text-sm text-sub">tab to restart</div>
      </header>

      <main className="flex w-full max-w-5xl flex-1 flex-col items-center justify-center">
        {phase === "finished" && result ? (
          <SprintResults
            stats={result.stats}
            previousBest={result.previousBest}
            isNewBest={result.isNewBest}
            onRestart={reset}
          />
        ) : (
          <>
            <div className="mb-4 flex h-10 w-full items-end justify-between gap-4">
              <div className="flex items-baseline gap-4 tabular-nums" aria-live="off">
                {isSprint && (
                  <>
                    <span className={`text-3xl transition-colors ${running ? "text-caret" : "text-sub"}`}>
                      {formatClock(running ? Math.ceil(remainingSec) : durationSec)}
                    </span>
                    {running && live.elapsedMs > 2000 && (
                      <span className="text-lg text-sub">{Math.round(live.wpm)} wpm</span>
                    )}
                    {!running && <span className="text-sm text-sub">start typing to begin</span>}
                  </>
                )}
              </div>

              <div
                className={`flex gap-1 rounded-lg bg-bg-soft p-1 text-sm transition-opacity duration-200 ${
                  running ? "pointer-events-none opacity-0" : "opacity-100"
                }`}
                role="radiogroup"
                aria-label="Mode"
              >
                {MODE_OPTIONS.map((opt) => {
                  const selected = opt.value === mode;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      tabIndex={running ? -1 : 0}
                      onClick={() => changeMode(opt.value)}
                      className={`rounded-md px-3 py-1 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-caret ${
                        selected ? "text-caret" : "text-sub hover:text-text-active"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              className="typing-area relative w-full cursor-text"
              onClick={focusInput}
              role="textbox"
              tabIndex={-1}
            >
              {!focused && (
                <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center text-lg text-text-active/80 fade-in">
                  Click or press any key to focus
                </div>
              )}

              <div
                className="relative overflow-hidden"
                style={{ height: "9.5em", fontSize: "clamp(1.4rem, 2.2vw, 2rem)", lineHeight: 1.85 }}
              >
                <div
                  ref={wordsRef}
                  className="relative select-none pb-8 transition-[filter,opacity] duration-200"
                  style={{ willChange: "transform", filter: focused ? "none" : "blur(1px)", opacity: focused ? 1 : 0.55 }}
                >
                  {caret.ready && (
                    <div
                      className={caretClass}
                      style={{
                        transform: `translate(${caret.x}px, ${caret.y}px)`,
                        height: `${caret.h}px`,
                        opacity: focused ? 1 : 0,
                      }}
                    />
                  )}

                  {renderedWords.slice.map((word, offset) => {
                    const wordIndex = renderedWords.start + offset;
                    const isActive = wordIndex === activeWordIndex;
                    const typed = word.typed;
                    const chars = word.text.split("");
                    const extras = typed.length > chars.length ? typed.slice(chars.length).split("") : [];
                    const wordComplete = typed.length > 0 && wordIndex < activeWordIndex;
                    const wordIncorrect = wordComplete && typed !== word.text;
                    const hasError = isActive
                      ? chars.some((c, i) => typed[i] !== undefined && typed[i] !== c) || extras.length > 0
                      : wordIncorrect;

                    return (
                      <span
                        key={wordIndex}
                        className={`word ${isActive ? "active-word" : ""} ${hasError ? "error-word" : ""}`}
                      >
                        {chars.map((char, charIndex) => {
                          let state: CharState = "upcoming";
                          if (typed[charIndex] === undefined) state = "upcoming";
                          else if (typed[charIndex] === char) state = "correct";
                          else state = "incorrect";
                          return (
                            <span
                              key={charIndex}
                              ref={(el) => setCharRef(`c-${wordIndex}-${charIndex}`, el)}
                              className={`char ${state}`}
                            >
                              {char}
                            </span>
                          );
                        })}
                        {extras.map((char, i) => (
                          <span key={`e-${i}`} className="char extra">
                            {char}
                          </span>
                        ))}
                      </span>
                    );
                  })}
                </div>
              </div>

              <input
                ref={inputRef}
                className="absolute inset-0 h-full w-full cursor-default opacity-0"
                autoCapitalize="off"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                onChange={handleChange}
                onKeyDown={handleKeyDown}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
              />
            </div>

            <div className="mt-16 text-center text-sm text-sub">
              <span className="rounded border border-sub/30 px-2 py-1 text-xs">tab</span> - restart
            </div>
          </>
        )}
      </main>
    </div>
  );
}
