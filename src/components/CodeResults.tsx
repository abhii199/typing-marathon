"use client";

import type { CodeStats } from "@/lib/codeEngine";
import type { Problem } from "@/lib/problems";
import { formatClock } from "@/lib/stats";
import WpmChart from "@/components/WpmChart";

type Props = {
  stats: CodeStats;
  problem: Problem;
  languageLabel: string;
  previousBest: number | null;
  isNewBest: boolean;
  onNext: () => void;
  onRetry: () => void;
};

export default function CodeResults({
  stats,
  problem,
  languageLabel,
  previousBest,
  isNewBest,
  onNext,
  onRetry,
}: Props) {
  return (
    <div className="fade-in flex w-full flex-col gap-10">
      <div className="flex flex-col gap-8 md:flex-row md:items-start">
        <div className="flex shrink-0 flex-row gap-10 md:flex-col md:gap-4">
          <Big label="wpm" value={Math.round(stats.wpm)} />
          <Big label="acc" value={`${Math.round(stats.accuracy)}%`} />
        </div>
        <div className="min-w-0 flex-1">
          {stats.timeline.length >= 2 ? (
            <WpmChart points={stats.timeline} />
          ) : (
            <div className="flex h-full items-center text-sm text-sub">
              Too short for a speed chart. Charts appear for runs over 20 seconds.
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-x-8 gap-y-5 sm:grid-cols-3 lg:grid-cols-5">
        <Small label="problem" value={problem.title} />
        <Small label="language" value={languageLabel} />
        <Small label="raw" value={Math.round(stats.rawWpm)} />
        <Small
          label="characters"
          value={`${stats.correctChars}/${stats.incorrectChars}`}
          hint="correct / incorrect (indentation not counted)"
        />
        <Small label="time" value={formatClock(stats.durationSec)} hint={`${stats.lines} lines`} />
      </div>

      <section className="rounded-lg bg-bg-soft p-5">
        <h3 className="mb-2 text-sm text-caret">key idea</h3>
        <p className="text-text-active leading-relaxed">{problem.keyIdea}</p>
        <p className="mt-3 text-sm text-sub">
          time <span className="text-text-active">{problem.time}</span> · space{" "}
          <span className="text-text-active">{problem.space}</span>
        </p>
      </section>

      <div className="flex flex-col items-center gap-4 text-sm">
        {isNewBest ? (
          <div className="text-caret">
            new personal best on this problem
            {previousBest !== null && <span className="text-sub"> (was {previousBest} wpm)</span>}
          </div>
        ) : (
          previousBest !== null && (
            <div className="text-sub">
              personal best: <span className="text-text-active">{previousBest} wpm</span>
            </div>
          )
        )}
        <div className="flex gap-2">
          <button type="button" onClick={onRetry} className="btn-ghost">
            retry
          </button>
          <button type="button" onClick={onNext} className="btn-ghost text-text-active">
            next problem
          </button>
        </div>
        <div className="flex gap-4 text-xs text-sub">
          <span>
            <kbd className="kbd">tab</kbd> next problem
          </span>
          <span>
            <kbd className="kbd">esc</kbd> retry
          </span>
        </div>
      </div>
    </div>
  );
}

function Big({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex flex-col leading-none">
      <span className="text-2xl text-sub">{label}</span>
      <span className="text-6xl text-caret tabular-nums">{value}</span>
    </div>
  );
}

function Small({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1" title={hint}>
      <span className="text-sm text-sub">{label}</span>
      <span className="truncate text-xl text-text-active tabular-nums">{value}</span>
    </div>
  );
}
