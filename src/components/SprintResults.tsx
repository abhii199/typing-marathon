"use client";

import { formatClock, type SprintStats } from "@/lib/stats";
import WpmChart from "@/components/WpmChart";

type Props = {
  stats: SprintStats;
  previousBest: number | null;
  isNewBest: boolean;
  onRestart: () => void;
};

export default function SprintResults({ stats, previousBest, isNewBest, onRestart }: Props) {
  const minutes = Math.round(stats.durationSec / 60);

  return (
    <div className="fade-in flex w-full flex-col gap-10">
      <div className="flex flex-col gap-8 md:flex-row md:items-start">
        <div className="flex shrink-0 flex-row gap-10 md:flex-col md:gap-4">
          <BigStat label="wpm" value={Math.round(stats.wpm)} />
          <BigStat label="acc" value={`${Math.round(stats.accuracy)}%`} />
        </div>
        <div className="min-w-0 flex-1">
          <WpmChart points={stats.timeline} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-x-8 gap-y-5 sm:grid-cols-3 lg:grid-cols-6">
        <SmallStat label="sprint" value={`${minutes} min`} />
        <SmallStat label="raw" value={Math.round(stats.rawWpm)} />
        <SmallStat label="peak" value={Math.round(stats.peakWpm)} hint="best 10-second stretch" />
        <SmallStat
          label="characters"
          value={`${stats.correctChars}/${stats.incorrectChars}/${stats.extraChars}/${stats.missedChars}`}
          hint="correct / incorrect / extra / missed"
        />
        <SmallStat label="words" value={`${stats.correctWords}/${stats.wordsTyped}`} hint="correct / typed" />
        <SmallStat label="time" value={formatClock(stats.durationSec)} />
      </div>

      <div className="flex flex-col items-center gap-4 text-sm">
        {isNewBest ? (
          <div className="text-caret">
            new personal best for {minutes} min
            {previousBest !== null && <span className="text-sub"> (was {previousBest} wpm)</span>}
          </div>
        ) : (
          previousBest !== null && (
            <div className="text-sub">
              personal best for {minutes} min: <span className="text-text-active">{previousBest} wpm</span>
            </div>
          )
        )}
        <button
          type="button"
          onClick={onRestart}
          className="rounded px-4 py-2 text-sub transition-colors hover:bg-bg-soft hover:text-text-active focus-visible:bg-bg-soft focus-visible:text-text-active focus-visible:outline-none"
        >
          next sprint
        </button>
        <div className="text-xs text-sub">
          <span className="rounded border border-sub/30 px-2 py-1">tab</span> - next sprint
        </div>
      </div>
    </div>
  );
}

function BigStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex flex-col leading-none">
      <span className="text-2xl text-sub">{label}</span>
      <span className="text-6xl text-caret tabular-nums">{value}</span>
    </div>
  );
}

function SmallStat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="flex flex-col gap-1" title={hint}>
      <span className="text-sm text-sub">{label}</span>
      <span className="text-2xl text-text-active tabular-nums">{value}</span>
    </div>
  );
}
