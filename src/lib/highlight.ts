import type { Language } from "@/lib/problems";

export type TokenKind = "plain" | "kw" | "str" | "num" | "type" | "fn" | "com";

const KEYWORDS: Record<Language, Set<string>> = {
  ts: new Set([
    "function", "const", "let", "var", "return", "if", "else", "for", "while", "do", "of", "in",
    "new", "class", "constructor", "public", "private", "protected", "readonly", "static", "this",
    "null", "undefined", "true", "false", "typeof", "instanceof", "void", "export", "import", "from",
    "type", "interface", "extends", "implements", "break", "continue", "switch", "case", "default",
    "throw", "try", "catch", "finally", "async", "await", "yield",
  ]),
  rust: new Set([
    "fn", "let", "mut", "return", "if", "else", "for", "while", "loop", "in", "match", "use",
    "struct", "enum", "impl", "trait", "pub", "crate", "mod", "self", "super", "as", "break",
    "continue", "where", "ref", "move", "const", "static", "true", "false", "dyn", "unsafe",
  ]),
};

const PRIMITIVES: Record<Language, Set<string>> = {
  ts: new Set(["number", "string", "boolean", "bigint", "symbol", "any", "unknown", "never", "object"]),
  rust: new Set([
    "i8", "i16", "i32", "i64", "i128", "isize", "u8", "u16", "u32", "u64", "u128", "usize",
    "f32", "f64", "bool", "char", "str", "Self",
  ]),
};

const isIdentStart = (c: string) => /[A-Za-z_$]/.test(c);
const isIdent = (c: string) => /[A-Za-z0-9_$]/.test(c);

/**
 * A small single-line highlighter: enough to colour keywords, strings, numbers,
 * types and calls in the bundled snippets. Returns one kind per character.
 */
export function tokenizeLine(text: string, lang: Language): TokenKind[] {
  const kinds: TokenKind[] = new Array(text.length).fill("plain");
  const mark = (from: number, to: number, kind: TokenKind) => {
    for (let k = from; k < to; k++) kinds[k] = kind;
  };

  let i = 0;
  while (i < text.length) {
    const c = text[i];

    if (c === "/" && text[i + 1] === "/") {
      mark(i, text.length, "com");
      break;
    }

    if (c === '"' || c === "`" || c === "'") {
      let j = i + 1;
      while (j < text.length && text[j] !== c) j += text[j] === "\\" ? 2 : 1;
      mark(i, Math.min(j + 1, text.length), "str");
      i = j + 1;
      continue;
    }

    if (/[0-9]/.test(c)) {
      let j = i;
      while (j < text.length && /[0-9_.a-z]/i.test(text[j])) j++;
      mark(i, j, "num");
      i = j;
      continue;
    }

    if (isIdentStart(c)) {
      let j = i;
      while (j < text.length && isIdent(text[j])) j++;
      const word = text.slice(i, j);
      let k = j;
      while (text[k] === " ") k++;
      let kind: TokenKind = "plain";
      if (KEYWORDS[lang].has(word)) kind = "kw";
      else if (PRIMITIVES[lang].has(word) || /^[A-Z]/.test(word)) kind = "type";
      else if (text[k] === "(" || (lang === "rust" && text[j] === "!")) kind = "fn";
      else if (word === "Infinity" || word === "NaN") kind = "num";
      mark(i, j, kind);
      if (lang === "rust" && kind === "fn" && text[j] === "!") kinds[j] = "fn";
      i = j;
      continue;
    }

    i++;
  }
  return kinds;
}
