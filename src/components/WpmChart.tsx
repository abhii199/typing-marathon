import { BUCKET_SEC, formatClock, type TimelinePoint } from "@/lib/stats";

const W = 640;
const H = 200;
const PAD = { top: 12, right: 12, bottom: 26, left: 36 };

export default function WpmChart({ points }: { points: TimelinePoint[] }) {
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
  const step = tMax <= 60 ? 10 : tMax <= 180 ? 30 : 60;
  const xTicks: number[] = [];
  for (let t = step; t <= tMax; t += step) xTicks.push(t);

  return (
    <figure className="m-0">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Words per minute over time">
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
            {formatClock(t)}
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
        <span>per {BUCKET_SEC} seconds</span>
      </figcaption>
    </figure>
  );
}
