"use client";

import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useRef } from "react";
import { addItem, checkItem, checkStep, markToday, removeItem, reorderHabits, skipRest, skipToday } from "@/app/actions";
import { burst, buzz, claim, preloadConfetti, trackPresses, unclaim } from "@/lib/celebrate";
import { describe } from "@/lib/cells";
import { dayIn } from "@/lib/day";
import type { loadBoard } from "@/lib/load";
import { momentKey, momentsOf, type Moment } from "@/lib/moments";
import { confettiColors, NEW_COLOR, shownColor } from "@/lib/palette";
import { refreshIfReachable } from "@/lib/saving";
import { cheer, say } from "@/lib/say";
import { nextScore } from "@/lib/streak";
import { allChecked, blocker } from "@/lib/today";
import { useLive, useRun } from "./hooks";
import { Face } from "./Marks";

export type Step = { id: string; name: string };
export type BoardRow = {
  id: string;
  name: string;
  priority: number | null;
  color: number; // which of the 20 (lib/palette.ts)
  days: number; // the weekdays it's on now (lib/days.ts)
  nextDays: number; // the same, unless a change starts tomorrow
  cells: string; // one letter per day, today first (lib/cells.ts)
  score: number; // the strength ring when today started (lib/streak.ts)
  steps: Step[]; // none: an ordinary habit. Some: a routine.
  canMistake: boolean;
  tokens: number; // held when today started
  streakIfDone: number; // the streak a ✓ today makes (lib/load.ts), for its celebration
  tokenIfDone: boolean; // whether that ✓ earns a token
};
export type BoardItem = { id: string; kind: "must" | "dont"; habitId: string | null; name: string; done: boolean };
export type BoardData = Awaited<ReturnType<typeof loadBoard>>;

type Reason = "sick" | "travel" | "mistake";
// The popups a tap on a habit can lead to, on either page (DayPopups.tsx).
export type DayPanel = { kind: "skip"; id: string } | { kind: "rest"; id: string; reason: "sick" | "travel" } | { kind: "steps"; id: string };
type DayPanels = { open: (p: DayPanel) => number; closeAll: () => void; close: (n: number) => void };

// Today's marks, kept here so a tap shows at once; the server's answer replaces them.
type Marks = {
  codes: Record<string, string>; // habit id -> today's letter
  checks: Record<string, boolean>; // step id -> ticked today
  order: string[] | null; // the Habits page's order after a drag, until the server has it
};

const SKIP_CODE = { sick: "s", travel: "t" } as const;

// The rows in the order a drag left them. A row the order doesn't know (added elsewhere) goes last.
function inOrder<T extends { id: string }>(rows: T[], order: string[] | null): T[] {
  if (!order) return rows;
  const at = new Map(order.map((id, i) => [id, i]));
  return [...rows].sort((a, b) => (at.get(a.id) ?? order.length) - (at.get(b.id) ?? order.length));
}

// The rules of today, shared by Today and Habits, so a tick, a lock or a skip works the same on both.
export function useBoard(board: BoardData, tz: string, panels: DayPanels) {
  const { day: today } = board;
  const router = useRouter();
  const run = useRun();
  const live = useLive<BoardRow>(board.rows);
  const items = useLive<BoardItem>(board.items);
  const [state, mark] = useOptimistic<Marks, Partial<Marks>>(
    {
      codes: Object.fromEntries(board.rows.map((r) => [r.id, r.cells[0]])),
      checks: Object.fromEntries(board.checked.map((id) => [id, true])),
      order: null,
    },
    (s, c) => ({ codes: { ...s.codes, ...c.codes }, checks: { ...s.checks, ...c.checks }, order: c.order ?? s.order }),
  );
  const rows = inOrder(live.list, state.order);
  const steps = useRef<{ popup: number; closing?: number }>({ popup: 0 }); // the last steps popup

  // A phone can keep the app open past midnight: load the new day when it starts.
  useEffect(() => {
    const check = () => {
      if (document.visibilityState === "visible" && dayIn(tz) !== today) void refreshIfReachable(() => router.refresh());
    };
    document.addEventListener("visibilitychange", check);
    const timer = setInterval(check, 60_000);
    return () => {
      document.removeEventListener("visibilitychange", check);
      clearInterval(timer);
    };
  }, [today, tz, router]);

  useEffect(() => {
    trackPresses();
    preloadConfetti();
  }, []);

  const byId = new Map(rows.map((r) => [r.id, r]));
  // 1, 2, 3, wherever they sit on the Habits page.
  const priorityRows = rows.filter((r) => r.priority !== null).sort((a, b) => a.priority! - b.priority!);
  const priorities = priorityRows.map((r) => ({ id: r.id, name: r.name, priority: r.priority!, open: state.codes[r.id] === "o" }));
  const blockedBy = (priority: number | null) => blocker(priorities, priority);
  const isChecked = (stepId: string) => state.checks[stepId] === true;
  const stepsDone = (r: BoardRow) => r.steps.filter((s) => isChecked(s.id)).length;
  const listOf = (kind: BoardItem["kind"]) => items.list.filter((i) => i.kind === kind);

  // A ✓: a tiny buzz, or a celebration when it reaches a moment (lib/moments.ts) for the first
  // time today. One burst and one line however many it reaches: the biggest. Returns what to
  // undo if the tap doesn't save, so the moment can still come when it does.
  // ticked: the habit this ✓ completes (a routine's last step counts). item: the task it ticks.
  function celebrate({ codes = {}, ticked = null, item }: { codes?: Record<string, string>; ticked?: string | null; item?: string }) {
    const musts = listOf("must");
    const itemsBefore = Object.fromEntries(items.list.map((i) => [i.id, i.done]));
    const found = momentsOf({
      rows,
      musts,
      ticked,
      before: state.codes,
      after: { ...state.codes, ...codes },
      itemsBefore,
      itemsAfter: item ? { ...itemsBefore, [item]: true } : itemsBefore,
    });
    const fresh = claim(today, found.map(momentKey));
    const top = found.find((x) => fresh.includes(momentKey(x)));
    if (!top) {
      buzz(12);
      return () => unclaim(today, fresh);
    }
    buzz(40);
    void burst(colorsFor(top, musts), top.kind === "streak");
    cheer(lineFor(top));
    return () => unclaim(today, fresh);
  }

  function colorsFor(x: Moment, musts: BoardItem[]) {
    const from =
      x.kind === "streak" ? [byId.get(x.id)] : x.kind === "habits" ? rows.filter((r) => state.codes[r.id] !== "r") : musts.map((i) => (i.habitId ? byId.get(i.habitId) : undefined));
    return confettiColors(from.map((r) => r?.color ?? NEW_COLOR)).map(shownColor);
  }

  function lineFor(x: Moment) {
    if (x.kind === "streak") return `🎉 ${byId.get(x.id)?.name ?? ""} · ${x.days} days${x.token ? " · +1 token" : ""}`;
    if (x.kind === "habits") return "🎉 All done for today";
    return x.count === 3 ? "🎉 All 3 musts done" : "🎉 All musts done";
  }

  // Says what has to come first. Returns true when something does.
  function waits(priority: number | null) {
    const b = blockedBy(priority);
    if (b) say(`Do ${b.name} first.`);
    return !!b;
  }

  // A day off can't be ticked or skipped. It's the habit's own plan, so there's nothing to do.
  function offToday(r: BoardRow) {
    if (state.codes[r.id] !== "r") return false;
    say(`${r.name} is off today.`);
    return true;
  }

  // A tap does the next step, like Loop: ✕ → ✓ → − (a skip: its reason is picked first) → ✕.
  function tapRow(r: BoardRow) {
    if (offToday(r)) return;
    const code = state.codes[r.id];
    if (r.steps.length > 0) {
      // A routine is ✓ once its steps are: a tap opens them (the popup can skip it too).
      if (code === "o" || code === "d") {
        if (code === "o" && waits(r.priority)) return;
        return openSteps(r);
      }
      // A skip or a ✗: a tap clears it (always allowed), and a token used today comes back.
      // A ✗ then opens the steps, unless a priority has to come first.
      const back = allChecked(r.steps.map((s) => s.id), isChecked) ? "d" : "o";
      run(() => mark({ codes: { [r.id]: back } }), () => markToday(r.id, null));
      if (code === "f" && back === "o" && !waits(r.priority)) openSteps(r);
      return;
    }
    if (code === "o" || code === "f") {
      if (waits(r.priority)) return;
      const codes = { [r.id]: "d" };
      return run(() => mark({ codes }), () => markToday(r.id, "done"), { onFail: celebrate({ codes, ticked: r.id }) });
    }
    // ✓: the popup opens even behind a lock, so Undo ✓ is always there; a skip reason checks the lock.
    if (code === "d") {
      say("");
      return panels.open({ kind: "skip", id: r.id });
    }
    undo(r); // a skip: back to ✕, and a token used today comes back
  }

  function openSteps(r: BoardRow) {
    steps.current = { popup: panels.open({ kind: "steps", id: r.id }) };
  }

  // Back to ✕, without a skip in between.
  function undo(r: BoardRow) {
    run(() => mark({ codes: { [r.id]: "o" } }), () => markToday(r.id, null));
  }

  function skip(r: BoardRow, reason: Reason) {
    if (waits(r.priority)) return;
    const code = reason === "mistake" ? (r.canMistake ? "m" : "f") : SKIP_CODE[reason];
    run(() => mark({ codes: { [r.id]: code } }), () => skipToday(r.id, reason));
    if (reason !== "mistake" && openBut(r.id) > 0) {
      panels.closeAll();
      panels.open({ kind: "rest", id: r.id, reason });
    } else panels.closeAll();
  }

  const openBut = (id: string) => rows.filter((x) => x.id !== id && state.codes[x.id] === "o").length;

  function skipOthers(reason: "sick" | "travel") {
    const codes = Object.fromEntries(rows.filter((x) => state.codes[x.id] === "o").map((x) => [x.id, SKIP_CODE[reason]]));
    run(() => mark({ codes }), () => skipRest(reason));
    panels.closeAll();
  }

  function toggleStep(r: BoardRow, stepId: string) {
    const code = state.codes[r.id];
    window.clearTimeout(steps.current.closing); // another tap, like a slip on the last step: it stays open
    if (isChecked(stepId)) {
      return run(() => mark({ checks: { [stepId]: false }, codes: code === "d" ? { [r.id]: "o" } : {} }), () => checkStep(stepId, false));
    }
    if (waits(r.priority)) return;
    const last = r.steps.every((s) => s.id === stepId || isChecked(s.id));
    const completes = last && code === "o";
    const codes: Record<string, string> = completes ? { [r.id]: "d" } : {};
    run(() => mark({ checks: { [stepId]: true }, codes }), () => checkStep(stepId, true), { onFail: celebrate({ codes, ticked: completes ? r.id : null }) });
    if (!last) return;
    const { popup } = steps.current;
    steps.current.closing = window.setTimeout(() => panels.close(popup), 400); // all done: back to the page
  }

  function tapItem(it: BoardItem) {
    const row = it.habitId ? byId.get(it.habitId) : undefined;
    if (row) return tapRow(row);
    const set = (done: boolean) => () => items.change({ edit: [{ id: it.id, done }] });
    if (it.done) return run(set(false), () => checkItem(it.id, false));
    if (waits(null)) return;
    run(set(true), () => checkItem(it.id, true), { onFail: celebrate({ item: it.id }) });
  }

  // Text that's a habit's name puts that habit on the list. onFail: the name goes back in its box.
  function addTo(kind: BoardItem["kind"], text: string, onFail: () => void) {
    const row = rows.find((r) => r.name.toLowerCase() === text.toLowerCase());
    if (row && listOf(kind).some((i) => i.habitId === row.id)) return say("It's on the list already.");
    const it: BoardItem = { id: crypto.randomUUID(), kind, habitId: row?.id ?? null, name: text, done: false };
    run(() => items.change({ add: it }), () => addItem(kind, text, it.id), { failed: `Didn't save “${text}”. Add it again.`, onFail });
  }

  function takeOff(it: BoardItem) {
    run(() => items.change({ remove: it.id }), () => removeItem(it.id));
  }

  function move(ids: string[]) {
    run(() => mark({ order: ids }), () => reorderHabits(ids), { failed: "Didn't save. Drag it again." });
  }

  function label(r: BoardRow) {
    const code = state.codes[r.id];
    if (code === "r") return `${r.name}, today: day off`;
    const b = code === "o" ? blockedBy(r.priority) : null;
    if (b) return `${r.name}, today: locked until ${b.name} is done`;
    if (r.steps.length && code === "o") return `${r.name}, today: ${stepsDone(r)} of ${r.steps.length} steps. Tap for the steps.`;
    if (r.steps.length && code === "d") return `${r.name}, today: done. Tap for the steps.`;
    const next = code === "o" || code === "f" ? "Tap to tick." : code === "d" ? "Tap to skip." : "Tap to clear.";
    return `${r.name}, today: ${describe(code)}. ${next}`;
  }

  function face(r: BoardRow) {
    const code = state.codes[r.id];
    return <Face code={code} locked={code === "o" && !!blockedBy(r.priority)} steps={r.steps.length} checked={stepsDone(r)} />;
  }

  // The ring moves with today's tap: a ✓ adds to it and a ✗ takes from it, as the server will.
  function strength(r: BoardRow) {
    const code = state.codes[r.id];
    if (code === "d") return nextScore(r.score, true);
    if (code === "f") return nextScore(r.score, false);
    return r.score;
  }

  return {
    today,
    rows,
    codes: state.codes,
    priorityRows,
    somePriorityOpen: priorities.some((p) => p.open),
    locked: !!blockedBy(null), // whether a task has to wait
    row: (id: string) => byId.get(id),
    change: live.change, // a habit's name, days, color, priority or steps, before they're saved
    run,
    listOf,
    pending: items.pending,
    isChecked,
    stepsDone,
    openBut,
    waits,
    tapRow,
    tapItem,
    toggleStep,
    skip,
    skipOthers,
    undo,
    addTo,
    takeOff,
    move,
    label,
    face,
    strength,
  };
}

export type BoardApi = ReturnType<typeof useBoard>;
