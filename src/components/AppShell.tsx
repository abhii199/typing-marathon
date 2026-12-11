"use client";

import { useEffect, useState } from "react";
import TypingTest from "@/components/TypingTest";
import CodeMode from "@/components/CodeMode";
import { readStorage, writeStorage } from "@/lib/storage";

type Section = "words" | "code";

const SECTION_KEY = "typemarathon:section";
const SECTIONS: { value: Section; label: string }[] = [
  { value: "words", label: "words" },
  { value: "code", label: "code" },
];

export default function AppShell() {
  const [section, setSection] = useState<Section>("words");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      if (readStorage(SECTION_KEY) === "code") setSection("code");
      setReady(true);
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const choose = (next: Section) => {
    setSection(next);
    writeStorage(SECTION_KEY, next);
  };

  return (
    <div className="flex min-h-screen w-full flex-col items-center px-6 py-10">
      <header className="mb-12 flex w-full max-w-5xl items-center justify-between gap-4">
        <div className="text-xl font-bold tracking-tight" aria-label="typemarathon">
          <span className="text-caret">~/typemarathon</span>
          <span className="text-sub"> $</span>
          <span className="prompt-cursor" aria-hidden />
        </div>
        <nav className="flex gap-1 rounded-md border border-border p-1 text-sm" aria-label="Practice type">
          {SECTIONS.map((s) => (
            <button
              key={s.value}
              type="button"
              aria-pressed={section === s.value}
              onClick={() => choose(s.value)}
              className={`rounded-md px-3 py-1 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-caret ${
                section === s.value ? "bg-bg-soft text-caret" : "text-sub hover:text-text-active"
              }`}
            >
              {s.label}
            </button>
          ))}
        </nav>
      </header>

      {ready && (section === "words" ? <TypingTest /> : <CodeMode />)}
    </div>
  );
}
