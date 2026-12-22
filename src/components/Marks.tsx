"use client";

import { useLayoutEffect, useRef } from "react";
import { calm } from "@/lib/calm";
import { LockIcon } from "./Icons";

// What a mark shows (the shapes are in globals.css, .mark). code: a cell letter (lib/cells.ts).
// ✓ and a skip's − take the habit's color (--hc, set on its row); not done ✕ is a quiet grey.
// Before today has a mark, a routine shows the steps done so far (like 1/3), and a lock shows
// while a priority comes first.
export function Face({ code, locked = false, steps = 0, checked = 0 }: { code: string; locked?: boolean; steps?: number; checked?: number }) {
  // Not done yet, today or before the habit existed: the grey ✕.
  const kind = code === "o" && locked ? "lock" : code === "o" && steps > 0 ? "prog" : code === "o" || code === " " ? "x" : code;
  const box = useRef<HTMLSpanElement>(null);
  const was = useRef(kind);
  // Only a change animates, never the first draw, so a page opens still: ✓ pops in with a small
  // bounce, and a skip, a ✕ or a lock just fades in.
  useLayoutEffect(() => {
    if (was.current === kind) return;
    was.current = kind;
    if (calm()) return;
    box.current?.animate(kind === "d" ? POP : FADE, { duration: kind === "d" ? 220 : 160, easing: "cubic-bezier(.2,.8,.3,1)" });
  }, [kind]);
  return (
    <span ref={box} className="face">
      {kind === "lock" ? (
        <LockIcon />
      ) : kind === "prog" ? (
        <span className="t-count" aria-hidden="true">
          {checked}/{steps}
        </span>
      ) : (
        <i className={`mark m-${kind}`} aria-hidden="true" />
      )}
    </span>
  );
}

const POP: Keyframe[] = [
  { transform: "scale(.4)", opacity: 0 },
  { transform: "scale(1.18)", opacity: 1, offset: 0.6 },
  { transform: "scale(1)" },
];
const FADE: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];

// The strength ring by a habit's name: the habit's color for how strong it is (in steps of 1/16),
// grey for the rest. score: 0 to 1 (lib/streak.ts).
export function Ring({ score }: { score: number }) {
  const around = 2 * Math.PI * 6;
  const shown = Math.round(Math.min(1, Math.max(0, score)) * 16) / 16;
  return (
    <svg className="ring" width="15" height="15" viewBox="0 0 15 15" fill="none" strokeWidth="3" aria-hidden="true">
      <circle cx="7.5" cy="7.5" r="6" style={{ stroke: "var(--faint)" }} />
      {/* Always drawn, even at 0, so a tap's change slides along the ring (.ring .shown). */}
      <circle className="shown" cx="7.5" cy="7.5" r="6" strokeDasharray={`${shown * around} ${around}`} transform="rotate(-90 7.5 7.5)" style={{ stroke: "var(--hc)" }} />
    </svg>
  );
}
