import type { Cell } from "./streak";

// The grid sends one letter per cell to the browser instead of a word, to keep the page small.
// " " is a day before the habit existed.
export const CODE: Record<Cell, string> = {
  done: "d",
  sick: "s",
  travel: "t",
  mistake: "m",
  fail: "f",
  miss: "x",
  open: "o",
  off: "r",
};

// The way back: a letter's cell.
export const CELL = Object.fromEntries(Object.entries(CODE).map(([cell, code]) => [code, cell])) as Record<string, Cell>;

export function describe(code: string): string {
  switch (code) {
    case "d": return "done";
    case "s": return "skipped, sick";
    case "t": return "skipped, travel";
    case "m": return "skipped, my mistake";
    case "f":
    case "x": return "missed";
    case "o": return "not done yet";
    case "r": return "day off";
    default: return "before this habit existed";
  }
}
