export type WordLike = { text: string; typed: string };

/** Cumulative keystroke counts, sampled once per elapsed second. */
export type Sample = { correct: number; total: number };

export type TimelinePoint = { t: number; wpm: number; raw: number };

export type SprintStats = {
  wpm: number;
  rawWpm: number;
  accuracy: number;
  correctChars: number;
  incorrectChars: number;
  extraChars: number;
  missedChars: number;
  correctWords: number;
  wordsTyped: number;
  durationSec: number;
  peakWpm: number;
  timeline: TimelinePoint[];
};

export const BUCKET_SEC = 10;

type Input = {
  words: WordLike[];
  activeIndex: number;
  correctKeys: number;
  totalKeys: number;
  durationSec: number;
  samples: Sample[];
};

/**
 * WPM follows the usual convention: characters of correctly typed words
 * (plus their trailing space) divided by 5, per minute. Raw WPM counts every
 * typed character. Accuracy is based on keystrokes, so fixed mistakes still count.
 */
export function computeStats({
  words,
  activeIndex,
  correctKeys,
  totalKeys,
  durationSec,
  samples,
}: Input): SprintStats {
  let correctChars = 0;
  let incorrectChars = 0;
  let extraChars = 0;
  let missedChars = 0;
  let correctWordChars = 0;
  let rawChars = 0;
  let correctWords = 0;

  const last = Math.min(activeIndex, words.length - 1);
  for (let i = 0; i <= last; i++) {
    const { text, typed } = words[i];
    const committed = i < activeIndex;
    if (!committed && typed.length === 0) continue;

    for (let j = 0; j < text.length; j++) {
      if (j >= typed.length) {
        if (committed) missedChars++;
      } else if (typed[j] === text[j]) correctChars++;
      else incorrectChars++;
    }
    extraChars += Math.max(0, typed.length - text.length);
    rawChars += typed.length + (committed ? 1 : 0);

    if (committed && typed === text) {
      correctWords++;
      correctWordChars += text.length + 1;
    } else if (!committed && text.startsWith(typed)) {
      correctWordChars += typed.length;
    }
  }

  const minutes = durationSec / 60;
  const perMinute = (chars: number, mins: number) => (mins > 0 ? chars / 5 / mins : 0);

  const timeline = buildTimeline(samples, durationSec);

  return {
    wpm: perMinute(correctWordChars, minutes),
    rawWpm: perMinute(rawChars, minutes),
    accuracy: totalKeys > 0 ? (correctKeys / totalKeys) * 100 : 0,
    correctChars,
    incorrectChars,
    extraChars,
    missedChars,
    correctWords,
    wordsTyped: activeIndex,
    durationSec,
    peakWpm: timeline.reduce((m, p) => Math.max(m, p.wpm), 0),
    timeline,
  };
}

/** WPM and raw WPM per BUCKET_SEC window, from per-second cumulative keystroke samples. */
export function buildTimeline(samples: Sample[], durationSec: number): TimelinePoint[] {
  const perMinute = (chars: number, mins: number) => (mins > 0 ? chars / 5 / mins : 0);
  const at = (sec: number): Sample =>
    sec <= 0 || samples.length === 0
      ? { correct: 0, total: 0 }
      : samples[Math.min(sec, samples.length) - 1];

  const timeline: TimelinePoint[] = [];
  for (let start = 0; start < durationSec; start += BUCKET_SEC) {
    const end = Math.min(start + BUCKET_SEC, durationSec);
    const a = at(start);
    const b = at(end);
    const mins = (end - start) / 60;
    timeline.push({
      t: end,
      wpm: perMinute(b.correct - a.correct, mins),
      raw: perMinute(b.total - a.total, mins),
    });
  }
  return timeline;
}

export function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
