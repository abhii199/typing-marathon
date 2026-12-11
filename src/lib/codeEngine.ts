import { buildTimeline, type Sample, type TimelinePoint } from "@/lib/stats";
import { tokenizeLine, type TokenKind } from "@/lib/highlight";
import type { Language } from "@/lib/problems";

/**
 * One character of the snippet. Leading indentation is `auto`: the user never
 * types it, the caret jumps over it after Enter, like an editor's auto-indent.
 */
export type Cell = {
  ch: string;
  auto: boolean;
  line: number;
  col: number;
  index: number;
  kind: TokenKind;
};

export type Snippet = { cells: Cell[]; lines: Cell[][]; start: number };

export type Engine = {
  /** What was typed at each cell; null = not typed yet. Auto cells stay null. */
  typed: (string | null)[];
  cursor: number;
  correctKeys: number;
  totalKeys: number;
  /** The last key was rejected (Enter mid-line, or a non-Enter key at a line end). */
  blocked: boolean;
};

export function buildSnippet(code: string, lang: Language): Snippet {
  const rawLines = code.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n");
  const cells: Cell[] = [];
  const lines: Cell[][] = [];

  rawLines.forEach((raw, line) => {
    const text = raw.trimEnd();
    const indent = text.length - text.trimStart().length;
    const kinds = tokenizeLine(text, lang);
    const lineCells: Cell[] = [];
    const index = () => cells.length + lineCells.length;
    for (let col = 0; col < text.length; col++) {
      lineCells.push({ ch: text[col], auto: col < indent, line, col, index: index(), kind: kinds[col] });
    }
    if (line < rawLines.length - 1) {
      lineCells.push({ ch: "\n", auto: false, line, col: text.length, index: index(), kind: "plain" });
    }
    cells.push(...lineCells);
    lines.push(lineCells);
  });

  return { cells, lines, start: skipAuto(cells, 0) };
}

function skipAuto(cells: Cell[], i: number): number {
  while (i < cells.length && cells[i].auto) i++;
  return i;
}

export function initEngine(snippet: Snippet): Engine {
  return {
    typed: new Array(snippet.cells.length).fill(null),
    cursor: snippet.start,
    correctKeys: 0,
    totalKeys: 0,
    blocked: false,
  };
}

export function isComplete(snippet: Snippet, e: Engine): boolean {
  return e.cursor >= snippet.cells.length;
}

/** Type one character ("\n" for Enter). */
export function typeChar(snippet: Snippet, e: Engine, ch: string): Engine {
  const { cells } = snippet;
  if (e.cursor >= cells.length) return e;
  const expected = cells[e.cursor].ch;
  const totalKeys = e.totalKeys + 1;

  // Line boundaries must line up: never advance across or before a newline on a wrong key.
  if ((expected === "\n") !== (ch === "\n")) {
    return { ...e, totalKeys, blocked: true };
  }

  const typed = e.typed.slice();
  typed[e.cursor] = ch;
  const next = ch === "\n" ? skipAuto(cells, e.cursor + 1) : e.cursor + 1;
  return {
    typed,
    cursor: next,
    totalKeys,
    correctKeys: e.correctKeys + (ch === expected ? 1 : 0),
    blocked: false,
  };
}

function prevTypeable(cells: Cell[], i: number): number {
  let p = i - 1;
  while (p >= 0 && cells[p].auto) p--;
  return p;
}

export function backspace(snippet: Snippet, e: Engine): Engine {
  const p = prevTypeable(snippet.cells, e.cursor);
  if (p < 0) return { ...e, blocked: false };
  const typed = e.typed.slice();
  typed[p] = null;
  return { ...e, typed, cursor: p, blocked: false };
}

/** Option/Ctrl+Backspace: delete back to the previous word boundary, staying on this line. */
export function backspaceWord(snippet: Snippet, e: Engine): Engine {
  const { cells } = snippet;
  const isSpace = (i: number) => cells[i].ch === " ";
  const lineStart = (i: number) => i < 0 || cells[i].ch === "\n" || cells[i].auto;

  let p = e.cursor - 1;
  if (lineStart(p)) return backspace(snippet, e);
  while (!lineStart(p) && isSpace(p)) p--;
  while (!lineStart(p) && !isSpace(p)) p--;

  const typed = e.typed.slice();
  for (let i = p + 1; i < e.cursor; i++) typed[i] = null;
  return { ...e, typed, cursor: p + 1, blocked: false };
}

export type CodeStats = {
  wpm: number;
  rawWpm: number;
  accuracy: number;
  correctChars: number;
  incorrectChars: number;
  lines: number;
  durationSec: number;
  timeline: TimelinePoint[];
};

export function computeCodeStats(
  snippet: Snippet,
  e: Engine,
  elapsedMs: number,
  samples: Sample[]
): CodeStats {
  let correctChars = 0;
  let incorrectChars = 0;
  snippet.cells.forEach((cell, i) => {
    const t = e.typed[i];
    if (cell.auto || t === null) return;
    if (t === cell.ch) correctChars++;
    else incorrectChars++;
  });

  const durationSec = Math.max(elapsedMs / 1000, 0.001);
  const minutes = durationSec / 60;
  return {
    wpm: correctChars / 5 / minutes,
    rawWpm: (correctChars + incorrectChars) / 5 / minutes,
    accuracy: e.totalKeys > 0 ? (e.correctKeys / e.totalKeys) * 100 : 0,
    correctChars,
    incorrectChars,
    lines: snippet.lines.length,
    durationSec,
    timeline: buildTimeline(samples, Math.max(1, Math.round(durationSec))),
  };
}
