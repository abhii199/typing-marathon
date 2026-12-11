import type { ReactNode } from "react";

/** A terminal-style window frame: traffic-light dots, centered title, optional right slot. */
export default function TerminalWindow({
  title,
  right,
  children,
  className = "",
}: {
  title: ReactNode;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`term-window ${className}`}>
      <div className="term-titlebar">
        <span className="term-dots" aria-hidden>
          <i />
          <i />
          <i />
        </span>
        <span className="term-title">{title}</span>
        <span className="min-w-[52px] text-right tabular-nums">{right}</span>
      </div>
      <div className="term-body">{children}</div>
    </div>
  );
}
