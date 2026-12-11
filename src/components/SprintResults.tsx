"use client";

import { formatClock, type SprintStats, type TimelinePoint } from "@/lib/stats";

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

const W = 640;
const H = 200;
const PAD = { top: 12, right: 12, bottom: 26, left: 36 };

function WpmChart({ points }: { points: TimelinePoint[] }) {
  if (points.length < 2) return null;

  const maxVal = Math.max(...points.map((p) => Math.max(p.wpm, p.raw)), 20);
  const yMax = Math.ceil(maxVal / 20) * 20;
  const tMax = points[points.length - 1].t;
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const x = (t: number) => PAD.left + (t / tMax) * innerW;
  const y = (v: number) => PAD.top + innerH - (v / yMax) * innerH;
  const line = (key: "wpm" | "raw") =>
    points.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.t).toFixed(1)},${y(p[key]).toFixed(1)}`).join(" ");

  const yTicks = [0, 1, 2, 3, 4].map((i) => (yMax / 4) * i);
  const xTicks: number[] = [];
  for (let m = 1; m * 60 <= tMax; m++) xTicks.push(m * 60);

  return (
    <figure className="m-0">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Words per minute over the sprint">
        {yTicks.map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} stroke="var(--bg-soft)" strokeWidth={1} />
            <text x={PAD.left - 8} y={y(v)} dy="0.35em" textAnchor="end" fontSize={11} fill="var(--sub)">
              {Math.round(v)}
            </text>
          </g>
        ))}
        {xTicks.map((t) => (
          <text key={t} x={x(t)} y={H - 6} textAnchor="middle" fontSize={11} fill="var(--sub)">
            {t / 60}m
          </text>
        ))}
        <path d={line("raw")} fill="none" stroke="var(--sub)" strokeWidth={1.5} strokeLinejoin="round" />
        <path d={line("wpm")} fill="none" stroke="var(--caret)" strokeWidth={2.5} strokeLinejoin="round" />
      </svg>
      <figcaption className="mt-2 flex gap-5 text-xs text-sub">
        <span className="flex items-center gap-2">
          <span className="inline-block h-0.5 w-4 rounded bg-caret" /> wpm
        </span>
        <span className="flex items-center gap-2">
          <span className="inline-block h-0.5 w-4 rounded bg-sub" /> raw
        </span>
        <span>per 10 seconds</span>
      </figcaption>
    </figure>
  );
}
