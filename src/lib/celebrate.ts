// A celebration's confetti and buzz, and "once a day". Browser only: it runs from taps.
// Which moment a ✓ reaches is worked out in lib/moments.ts.
import { calm } from "./calm";

type Fire = (options: Record<string, unknown>) => Promise<null> | null;
let lib: Promise<Fire> | null = null;
const load = () => (lib ??= import("canvas-confetti").then((m) => m.default as unknown as Fire));

// Loaded once Uno is idle, so the first celebration isn't late on mobile data.
export function preloadConfetti() {
  if (typeof window === "undefined" || calm()) return;
  const go = () =>
    void load().catch(() => {
      lib = null; // try again next time
    });
  if ("requestIdleCallback" in window) window.requestIdleCallback(go, { timeout: 5000 });
  else setTimeout(go, 3000);
}

// Where the finger last went down: the circle a burst comes out of.
let press = { x: 0, y: 0, at: -Infinity };
let tracking = false;
export function trackPresses() {
  if (tracking || typeof window === "undefined") return;
  tracking = true;
  window.addEventListener("pointerdown", (e) => (press = { x: e.clientX, y: e.clientY, at: performance.now() }), { capture: true, passive: true });
}

function origin() {
  let { x, y } = press;
  // From the keyboard, or long after the last touch: the button that has the focus.
  if (performance.now() - press.at > 2000) {
    const r = (document.activeElement as HTMLElement | null)?.getBoundingClientRect();
    x = r ? r.left + r.width / 2 : innerWidth / 2;
    y = r ? r.top + r.height / 2 : innerHeight / 2;
  }
  return { x: x / innerWidth, y: y / innerHeight };
}

// A tiny buzz for a ✓, a slightly longer one for a celebration. Phones without it just skip it.
export function buzz(ms: number) {
  try {
    navigator.vibrate?.(ms);
  } catch {}
}

// About a second of confetti in these colors, over everything; taps go through it.
export async function burst(colors: string[], big: boolean) {
  if (calm()) return;
  const at = origin();
  try {
    const fire = await load();
    fire({
      particleCount: big ? 110 : 45,
      spread: big ? 110 : 70,
      startVelocity: big ? 38 : 26,
      gravity: 1.2,
      decay: 0.9,
      ticks: 60,
      scalar: big ? 1 : 0.85,
      origin: at,
      colors,
      zIndex: 30,
      disableForReducedMotion: true,
    });
  } catch {}
}

// Once a day per moment. The day is the board's (the server's midnight), not the phone's.
const KEY = "uno:cheered:";
function seenOn(day: string): string[] {
  try {
    return JSON.parse(localStorage.getItem(KEY + day) ?? "[]") as string[];
  } catch {
    return [];
  }
}

// Marks the moments as celebrated today and returns the ones that weren't yet.
export function claim(day: string, keys: string[]): string[] {
  const seen = seenOn(day);
  const fresh = keys.filter((k) => !seen.includes(k));
  if (fresh.length === 0) return [];
  try {
    localStorage.setItem(KEY + day, JSON.stringify([...seen, ...fresh]));
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k?.startsWith(KEY) && k !== KEY + day) localStorage.removeItem(k); // older days
    }
  } catch {}
  return fresh;
}

// The tap didn't save: the moment can still be celebrated when it does.
export function unclaim(day: string, keys: string[]) {
  if (keys.length === 0) return;
  try {
    localStorage.setItem(KEY + day, JSON.stringify(seenOn(day).filter((k) => !keys.includes(k))));
  } catch {}
}
