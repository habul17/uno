// The phone asks for less motion (Android: Remove animations). Nothing moves then: no slides,
// no pops, no confetti. The CSS does the same for its own animations (globals.css).
export function calm() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
