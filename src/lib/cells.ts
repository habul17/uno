import type { Cell } from "./streak";

// The grid sends one letter per cell to the browser instead of a word, to keep the page small.
// " " is a day before the row existed.
export const CODE: Record<Cell, string> = {
  done: "d",
  sick: "s",
  travel: "t",
  mistake: "m",
  fail: "f",
  miss: "x",
  open: "o",
};

export function glyph(code: string): string {
  if (code === "d") return "✓";
  if (code === "s" || code === "t" || code === "m") return "–";
  if (code === "f" || code === "x") return "✗";
  return "";
}

export function describe(code: string): string {
  switch (code) {
    case "d": return "done";
    case "s": return "skipped, sick";
    case "t": return "skipped, travel";
    case "m": return "skipped, my mistake";
    case "f":
    case "x": return "missed";
    case "o": return "not done yet";
    default: return "before this row existed";
  }
}
