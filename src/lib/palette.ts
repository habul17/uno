import type { CSSProperties } from "react";

// The 20 colors a habit can have, by number: that number is what's saved. Each has a shade for the
// dark theme and one for the light (design/tokens.json, habit-0 to habit-19). A habit's name, its
// ring, its ✓ and its skips use its color; ✕ stays grey. Never reorder or shorten this list.
export const COLOR_NAMES = [
  "red", "deep orange", "orange", "amber", "yellow", "lime", "light green", "green", "teal", "cyan",
  "light blue", "blue", "indigo", "deep purple", "purple", "pink", "brown", "plain", "grey", "light grey",
];

// A new habit is plain until another color is picked for it: white on dark, black on light.
export const NEW_COLOR = 17;

export function isColor(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value < COLOR_NAMES.length;
}

// A habit saved with no color (from before colors could be picked) gets one from this list, by its
// place in the order the habits were added, so habits next to each other differ.
// A habit's place never changes, so neither does its color.
const PICKED = [11, 7, 2, 14, 9, 0, 4, 15, 8, 12, 6, 1];

export function colorIndex(color: number | null, position: number): number {
  if (isColor(color)) return color;
  const i = Math.abs(Math.trunc(position)) % PICKED.length;
  return PICKED[i];
}

// Sets a habit's color for everything inside: its name, ring, ✓ and skips (--hc in globals.css).
export function hue(color: number | undefined): CSSProperties | undefined {
  return color === undefined ? undefined : ({ "--hc": `var(--habit-${color})` } as CSSProperties);
}

// The confetti's colors: the habits' own. Plain, grey and brown ones are left out, since on a light
// page they'd look like dirt. If that leaves nothing, it's four bright ones.
const BRIGHT = COLOR_NAMES.indexOf("brown"); // every color before it is a bright one
export function confettiColors(colors: number[]): number[] {
  const bright = [...new Set(colors)].filter((c) => c < BRIGHT);
  return bright.length > 0 ? bright : [7, 2, 9, 14];
}

// A color as the theme on screen shows it, like "#f5f5f5", for what can't read CSS (the confetti).
export function shownColor(color: number): string {
  return getComputedStyle(document.documentElement).getPropertyValue(`--habit-${color}`).trim();
}
