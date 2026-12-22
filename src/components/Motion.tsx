"use client";

import { domAnimation, LazyMotion, MotionConfig } from "motion/react";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { calm } from "@/lib/calm";

// Motion (popups and lists) with only the animation features Uno uses, so it stays small. They
// load with the page, not after it: until they arrive, a popup would sit invisible at its start.
// "user": with the phone's Remove animations on, nothing moves; fades stay.
export function MotionRoot({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}

// How deep a page is: one you open from another slides in from the right, and going back
// slides in from the left. Today and Habits sit side by side, like their tabs.
function rank(path: string): number {
  if (path === "/") return 0;
  if (path === "/habits" || path === "/dates") return 1;
  if (path === "/habits/new" || /^\/row\/[^/]+$/.test(path)) return 2;
  return 3; // a habit's edit page
}

// Each new page slides in when the address changes (a save's refresh doesn't change it). It's a
// plain animation on the page itself, not a View Transition: those drop taps while they run,
// and here a tap always works, even mid-slide. A fast second switch skips the slide: the page
// just shows.
export function PageSlide({ children }: { children: ReactNode }) {
  const path = usePathname();
  const main = useRef<HTMLElement>(null);
  const last = useRef(path);
  const slide = useRef<Animation | null>(null);
  useLayoutEffect(() => {
    const from = last.current;
    last.current = path;
    const el = main.current;
    if (from === path || !el || calm()) return;
    if (slide.current?.playState === "running") {
      slide.current.cancel();
      slide.current = null;
      return;
    }
    const dir = Math.sign(rank(path) - rank(from));
    slide.current = el.animate([{ opacity: 0, transform: `translateX(${dir * 24}px)` }, { opacity: 1, transform: "none" }], {
      duration: 200,
      easing: "cubic-bezier(.2,.8,.3,1)",
    });
  }, [path]);
  return (
    <main ref={main} className="shell">
      {children}
    </main>
  );
}
