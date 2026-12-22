"use client";

import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useState, useTransition } from "react";
import { refreshIfReachable, saving } from "@/lib/saving";
import { say } from "@/lib/say";

const FAILED = "Didn't save. Try again.";

// Shows a change at once (show), then saves it. If it doesn't save, what was there comes back and a
// message at the top says so, whatever is open by then. onFail: anything else to put back.
export function useRun() {
  const router = useRouter();
  const [, start] = useTransition();
  return function run(show: () => void, save: () => Promise<unknown>, { failed = FAILED, onFail }: { failed?: string; onFail?: () => void } = {}) {
    start(async () => {
      show();
      try {
        await saving(save());
      } catch {
        onFail?.();
        say(failed);
        void refreshIfReachable(() => router.refresh());
      }
    });
  };
}

type Changes<T> = { added: T[]; gone: string[]; edited: Record<string, Partial<T>> };
type Change<T> = { add?: T; remove?: string; edit?: (Partial<T> & { id: string })[] };

// A list that shows its changes before they're saved: what's saved, then what's still on its way
// (each keeps its id once saved), without what was taken off. Call change() inside run's show.
export function useLive<T extends { id: string }>(saved: T[]) {
  const [state, change] = useOptimistic<Changes<T>, Change<T>>({ added: [], gone: [], edited: {} }, (s, c) => ({
    added: c.add ? [...s.added, c.add] : s.added,
    gone: c.remove ? [...s.gone, c.remove] : s.gone,
    edited: c.edit ? { ...s.edited, ...Object.fromEntries(c.edit.map((e) => [e.id, { ...s.edited[e.id], ...e }])) } : s.edited,
  }));
  const known = new Set(saved.map((x) => x.id));
  const list = [...saved, ...state.added.filter((x) => !known.has(x.id))]
    .filter((x) => !state.gone.includes(x.id))
    .map((x) => ({ ...x, ...state.edited[x.id] }));
  return { list, change, pending: (id: string) => !known.has(id) };
}

// Every opening gets its own number, which is its popup's key: closed and opened again at once, it's
// a new popup, not the old one (and what was typed in it) on its way out.
let opened = 0;

// The popup on screen, and the ones that led to it. Going back shows the one before, so each Back
// (or Done, or Cancel) is one step, never the whole way out.
export function usePanels<P extends { kind: string }>() {
  const [stack, setStack] = useState<(P & { n: number })[]>([]);
  const fresh = (p: P) => ({ ...p, n: ++opened });
  return {
    panel: stack.at(-1) ?? null,
    open(p: P): number {
      const next = fresh(p);
      setStack((s) => [...s, next]);
      return next.n;
    },
    back: () => setStack((s) => s.slice(0, -1)),
    closeAll: () => setStack([]),
    // Closes one popup, by its number. For what happens a little later, like a save's answer: by
    // then it may be closed already, with another one up that has to stay.
    close: (n: number) => setStack((s) => s.filter((p) => p.n !== n)),
    openIfNone(p: P) {
      const next = fresh(p);
      setStack((s) => (s.length ? s : [next]));
    },
  };
}

// Once "on" has been true, it stays true while you're on the page. For Do first: after the last
// priority's ✓ it stays where it is, so nothing below moves under a finger that's already on its
// way to the next row. It goes when you leave the page, or when Uno is put away (screen off,
// another app): then it goes at once, with no animation, so it's simply gone when you come back.
// The number is a new key for its AnimatePresence each time that happens, which is what skips
// the animation.
export function useSticky(on: boolean): [boolean, number] {
  const [kept, setKept] = useState(on);
  const [away, setAway] = useState(0);
  if (on && !kept) setKept(true);
  useEffect(() => {
    if (on || !kept) return;
    const hide = () => {
      if (document.visibilityState !== "hidden") return;
      setKept(false);
      setAway((n) => n + 1);
    };
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, [on, kept]);
  return [on || kept, away];
}
