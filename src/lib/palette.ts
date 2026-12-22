import type { CSSProperties } from "react";

// Loop Habit Tracker's 20 habit colors, as its dark theme shows them. A habit's name, its ring,
// its ✓ and its skips use its color; ✕ stays dark grey.
export const PALETTE = [
  "#EF9A9A", // 0 red
  "#FFAB91", // 1 deep orange
  "#FFCC80", // 2 orange
  "#FFECB3", // 3 amber
  "#FFF59D", // 4 yellow
  "#E6EE9C", // 5 lime
  "#C5E1A5", // 6 light green
  "#69F0AE", // 7 green
  "#80CBC4", // 8 teal
  "#80DEEA", // 9 cyan
  "#81D4FA", // 10 light blue
  "#64B5F6", // 11 blue
  "#9FA8DA", // 12 indigo
  "#B39DDB", // 13 deep purple
  "#CE93D8", // 14 purple
  "#F48FB1", // 15 pink
  "#BCAAA4", // 16 brown
  "#F5F5F5", // 17 white
  "#E0E0E0", // 18 grey
  "#9E9E9E", // 19 light grey
] as const;

export const COLOR_NAMES = [
  "red", "deep orange", "orange", "amber", "yellow", "lime", "light green", "green", "teal", "cyan",
  "light blue", "blue", "indigo", "deep purple", "purple", "pink", "brown", "white", "grey", "light grey",
];

// A new habit is white until another color is picked for it.
export const NEW_COLOR = 17;

// A habit saved with no color (from before colors could be picked) gets one from this list, by its
// place in the order the habits were added, so habits next to each other differ.
// A habit's place never changes, so neither does its color.
const PICKED = [11, 7, 2, 14, 9, 0, 4, 15, 8, 12, 6, 1];

export function colorIndex(color: number | null, position: number): number {
  if (color !== null && Number.isInteger(color) && color >= 0 && color < PALETTE.length) return color;
  const i = Math.abs(Math.trunc(position)) % PICKED.length;
  return PICKED[i];
}

export function habitColor(color: number | null, position: number): string {
  return PALETTE[colorIndex(color, position)];
}

// Sets a habit's color for everything inside: its name, ring, ✓ and skips (--hc in globals.css).
export function hue(color: string | undefined): CSSProperties | undefined {
  return color ? ({ "--hc": color } as CSSProperties) : undefined;
}
