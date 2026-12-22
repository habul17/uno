"use client";

import { AnimatePresence, m } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useState, useTransition } from "react";
import { addItem, checkItem, checkStep, markToday, removeItem, reorderHabits, skipRest, skipToday } from "@/app/actions";
import { refreshIfReachable, saving } from "@/lib/saving";
import { describe } from "@/lib/cells";
import { burst, buzz, claim, preloadConfetti, trackPresses, unclaim } from "@/lib/celebrate";
import { momentKey, momentsOf, type Moment } from "@/lib/moments";
import { dayIn } from "@/lib/day";
import { nextScore } from "@/lib/streak";
import { allChecked, blocker } from "@/lib/today";
import { Grid, type GridRow } from "./Grid";
import { Appear, Face, Part, PartHead, RemoveSheet, Row, Sheet, useSticky } from "./ui";

export type BoardRow = GridRow & {
  score: number; // the strength ring when today started (lib/streak.ts)
  steps: { id: string; name: string }[]; // none: an ordinary habit. Some: a routine.
  canMistake: boolean;
  tokens: number; // held when today started
  streakIfDone: number; // the streak a ✓ today makes (lib/load.ts), for its celebration
  tokenIfDone: boolean; // whether that ✓ earns a token
};
export type BoardItem = { id: string; kind: "must" | "dont"; habitId: string | null; name: string; done: boolean };

// Today's state, kept here so a tap shows at once; the server's answer replaces it.
type State = {
  codes: Record<string, string>; // habit id -> today's letter
  checks: Record<string, boolean>; // step id -> ticked today
  items: Record<string, boolean>; // task-for-today id -> done
  gone: Record<string, boolean>; // items taken off the list
  added: BoardItem[]; // items on their way to the server
  order: string[] | null; // the Habits page's order after a drag, until the server has it
};
type Change = Partial<State>;
type Reason = "sick" | "travel" | "mistake";
type Panel =
  | { kind: "skip"; id: string }
  | { kind: "rest"; id: string; reason: "sick" | "travel" }
  | { kind: "steps"; id: string }
  | { kind: "remove"; itemId: string }
  | null;

const SKIP_CODE = { sick: "s", travel: "t" } as const;
const FAILED = "Didn't save. Tap again.";

// The rows in the order a drag left them. A row the order doesn't know (added elsewhere) goes last.
function inOrder<T extends { id: string }>(rows: T[], order: string[] | null): T[] {
  if (!order) return rows;
  const at = new Map(order.map((id, i) => [id, i]));
  return [...rows].sort((a, b) => (at.get(a.id) ?? order.length) - (at.get(b.id) ?? order.length));
}

// The Today page ("today": priorities to do first, musts, don'ts) and the Habits page
// ("habits": the grid) share this, so a tick, a lock or a skip works the same on both.
export function Board({
  view,
  today,
  tz,
  days,
  rows,
  checked,
  items,
}: {
  view: "today" | "habits";
  today: string;
  tz: string;
  days: string[];
  rows: BoardRow[];
  checked: string[];
  items: BoardItem[];
}) {
  const router = useRouter();
  const [, start] = useTransition();
  const [panel, setPanel] = useState<Panel>(null);
  const [toast, setToast] = useState("");
  const [cheer, setCheer] = useState(""); // a celebration's line: 2 seconds, and a message wins over it

  const [state, change] = useOptimistic<State, Change>(
    {
      codes: Object.fromEntries(rows.map((r) => [r.id, r.cells[0]])),
      checks: Object.fromEntries(checked.map((id) => [id, true])),
      items: Object.fromEntries(items.map((i) => [i.id, i.done])),
      gone: {},
      added: [],
      order: null,
    },
    (s, c) => ({
      codes: { ...s.codes, ...c.codes },
      checks: { ...s.checks, ...c.checks },
      items: { ...s.items, ...c.items },
      gone: { ...s.gone, ...c.gone },
      added: [...s.added, ...(c.added ?? [])],
      order: c.order ?? s.order,
    }),
  );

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
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!cheer) return;
    const t = setTimeout(() => setCheer(""), 2000);
    return () => clearTimeout(t);
  }, [cheer]);

  useEffect(() => {
    trackPresses();
    preloadConfetti();
  }, []);

  const byId = new Map(rows.map((r) => [r.id, r]));
  // Do first lists them 1, 2, 3, wherever they sit on the Habits page.
  const priorityRows = rows.filter((r) => r.priority !== null).sort((a, b) => a.priority! - b.priority!);
  const priorities = priorityRows.map((r) => ({ id: r.id, name: r.name, priority: r.priority!, open: state.codes[r.id] === "o" }));
  const blockedBy = (priority: number | null) => blocker(priorities, priority);
  const isChecked = (stepId: string) => state.checks[stepId] === true;
  const done = (r: BoardRow) => r.steps.filter((s) => isChecked(s.id)).length;

  function run(update: Change, action: () => Promise<unknown>, failed = FAILED, onFail?: () => void) {
    start(async () => {
      change(update);
      try {
        await saving(action());
      } catch {
        onFail?.();
        setToast(failed);
        void refreshIfReachable(() => router.refresh());
      }
    });
  }

  // A ✓: a tiny buzz, or a celebration when it reaches a moment (lib/moments.ts) for the first
  // time today. One burst and one line however many it reaches: the biggest. Returns what to
  // undo if the tap doesn't save, so the moment can still come when it does.
  // ticked: the habit this ✓ completes (a routine's last step counts), or null for a task.
  function tick(update: Change, ticked: string | null) {
    const musts = list("must");
    const found = momentsOf({
      rows,
      musts,
      ticked,
      before: state.codes,
      after: { ...state.codes, ...update.codes },
      itemsBefore: state.items,
      itemsAfter: { ...state.items, ...update.items },
    });
    const fresh = claim(today, found.map(momentKey));
    const top = found.find((x) => fresh.includes(momentKey(x)));
    if (!top) {
      buzz(12);
      return () => unclaim(today, fresh);
    }
    buzz(40);
    void burst(colorsFor(top, musts), top.kind === "streak");
    setCheer(lineFor(top));
    return () => unclaim(today, fresh);
  }

  function colorsFor(x: Moment, musts: BoardItem[]) {
    if (x.kind === "streak") return [byId.get(x.id)?.color ?? "#ffffff"];
    const from = x.kind === "habits" ? rows.filter((r) => state.codes[r.id] !== "r") : musts.map((i) => (i.habitId ? byId.get(i.habitId) : undefined));
    const colors = [...new Set(from.map((r) => r?.color ?? "#ffffff"))];
    return colors.length ? colors : ["#ffffff"];
  }

  function lineFor(x: Moment) {
    if (x.kind === "streak") return `🎉 ${byId.get(x.id)?.name ?? ""} · ${x.days} days${x.token ? " · +1 token" : ""}`;
    if (x.kind === "habits") return "🎉 All done for today";
    return x.count === 3 ? "🎉 All 3 musts done" : "🎉 All musts done";
  }

  // Says what has to come first. Returns true when something does.
  function waits(priority: number | null) {
    const b = blockedBy(priority);
    if (b) setToast(`Do ${b.name} first.`);
    return !!b;
  }

  // A day off can't be ticked or skipped. It's the habit's own plan, so there's nothing to do.
  function offToday(r: BoardRow) {
    if (state.codes[r.id] !== "r") return false;
    setToast(`${r.name} is off today.`);
    return true;
  }

  // A tap does the next step, like Loop: ✕ → ✓ → − (a skip: its reason is picked first) → ✕.
  function tapRow(r: BoardRow) {
    if (offToday(r)) return;
    const code = state.codes[r.id];
    if (r.steps.length > 0) {
      // A routine is ✓ once its steps are: a tap opens them (the panel can skip it too).
      if (code === "o" || code === "d") {
        if (code === "o" && waits(r.priority)) return;
        return setPanel({ kind: "steps", id: r.id });
      }
      // A skip or a ✗: a tap clears it (always allowed), and a token used today comes back.
      // A ✗ then opens the steps, unless a priority has to come first.
      const back = allChecked(r.steps.map((s) => s.id), isChecked) ? "d" : "o";
      run({ codes: { [r.id]: back } }, () => markToday(r.id, null));
      if (code === "f" && back === "o" && !waits(r.priority)) setPanel({ kind: "steps", id: r.id });
      return;
    }
    if (code === "o" || code === "f") {
      if (waits(r.priority)) return;
      const update = { codes: { [r.id]: "d" } };
      return run(update, () => markToday(r.id, "done"), FAILED, tick(update, r.id));
    }
    // ✓: the panel opens even behind a lock, so Undo ✓ is always there; a skip reason checks the lock.
    if (code === "d") {
      setToast("");
      return setPanel({ kind: "skip", id: r.id });
    }
    // A skip: back to ✕, and a token used today comes back.
    run({ codes: { [r.id]: "o" } }, () => markToday(r.id, null));
  }

  function skip(r: BoardRow, reason: Reason) {
    if (waits(r.priority)) return;
    const code = reason === "mistake" ? (r.canMistake ? "m" : "f") : SKIP_CODE[reason];
    run({ codes: { [r.id]: code } }, () => skipToday(r.id, reason));
    const others = rows.some((x) => x.id !== r.id && state.codes[x.id] === "o");
    setPanel(reason !== "mistake" && others ? { kind: "rest", id: r.id, reason } : null);
  }

  function skipOthers(reason: "sick" | "travel") {
    const codes = Object.fromEntries(rows.filter((x) => state.codes[x.id] === "o").map((x) => [x.id, SKIP_CODE[reason]]));
    run({ codes }, () => skipRest(reason));
    setPanel(null);
  }

  function toggleStep(r: BoardRow, stepId: string) {
    const code = state.codes[r.id];
    if (isChecked(stepId)) {
      run({ checks: { [stepId]: false }, codes: code === "d" ? { [r.id]: "o" } : {} }, () => checkStep(stepId, false));
      return;
    }
    if (waits(r.priority)) return;
    const last = r.steps.every((s) => s.id === stepId || isChecked(s.id));
    const completes = last && code === "o";
    const update = { checks: { [stepId]: true }, codes: completes ? { [r.id]: "d" } : {} };
    run(update, () => checkStep(stepId, true), FAILED, tick(update, completes ? r.id : null));
    if (last) setTimeout(() => setPanel(null), 400); // all done: back to the list
  }

  function tapItem(it: BoardItem) {
    const row = it.habitId ? byId.get(it.habitId) : undefined;
    if (row) return tapRow(row);
    const now = state.items[it.id] === true;
    if (now) return run({ items: { [it.id]: false } }, () => checkItem(it.id, false));
    if (waits(null)) return;
    const update = { items: { [it.id]: true } };
    run(update, () => checkItem(it.id, true), FAILED, tick(update, null));
  }

  // Saved items, then the ones still on their way (each keeps its id once saved: actions.ts newId).
  const saved = new Set(items.map((i) => i.id));
  function list(kind: "must" | "dont") {
    return [...items, ...state.added.filter((i) => !saved.has(i.id))].filter((i) => i.kind === kind && !state.gone[i.id]);
  }

  // onFail: the add popup says it didn't save, so there's no message at the top as well.
  function addTo(kind: "must" | "dont", text: string, onFail: () => void) {
    const row = rows.find((r) => r.name.toLowerCase() === text.trim().toLowerCase());
    if (row && list(kind).some((i) => i.habitId === row.id)) return setToast("It's on the list already.");
    const temp: BoardItem = { id: crypto.randomUUID(), kind, habitId: row?.id ?? null, name: text, done: false };
    run({ added: [temp] }, () => addItem(kind, text, temp.id), "", onFail);
  }

  function rowLabel(r: BoardRow) {
    const code = state.codes[r.id];
    if (code === "r") return `${r.name}, today: day off`;
    const b = code === "o" ? blockedBy(r.priority) : null;
    if (b) return `${r.name}, today: locked until ${b.name} is done`;
    if (r.steps.length && code === "o") return `${r.name}, today: ${done(r)} of ${r.steps.length} steps. Tap for the steps.`;
    if (r.steps.length && code === "d") return `${r.name}, today: done. Tap for the steps.`;
    const next = code === "o" || code === "f" ? "Tap to tick." : code === "d" ? "Tap to skip." : "Tap to clear.";
    return `${r.name}, today: ${describe(code)}. ${next}`;
  }

  function rowFace(r: BoardRow) {
    const code = state.codes[r.id];
    return <Face code={code} locked={code === "o" && !!blockedBy(r.priority)} steps={r.steps.length} checked={done(r)} />;
  }

  // The ring moves with today's tap: a ✓ adds to it and a ✗ takes from it, as the server will.
  function strength(r: BoardRow) {
    const code = state.codes[r.id];
    if (code === "d") return nextScore(r.score, true);
    if (code === "f") return nextScore(r.score, false);
    return r.score;
  }

  function habitRow(r: BoardRow, key: string, onHold?: () => void, pending = false) {
    return (
      <Row
        key={key}
        color={r.color}
        ring={strength(r)}
        mark={rowFace(r)}
        name={r.name}
        label={rowLabel(r)}
        pending={pending}
        onTap={() => tapRow(r)}
        onHold={onHold}
      />
    );
  }

  function itemRow(it: BoardItem) {
    const row = it.habitId ? byId.get(it.habitId) : undefined;
    const pending = !saved.has(it.id);
    const askRemove = pending
      ? undefined
      : () => {
          setToast("");
          setPanel({ kind: "remove", itemId: it.id });
        };
    if (row) return habitRow(row, it.id, askRemove, pending);
    const on = state.items[it.id] === true;
    const locked = !on && !!blockedBy(null);
    return (
      <Row
        key={it.id}
        mark={<Face code={on ? "d" : "o"} locked={locked} />}
        name={it.name}
        label={`${it.name}: ${on ? (it.kind === "dont" ? "avoided" : "done") : locked ? "locked" : "not yet"}`}
        pending={pending}
        onTap={() => tapItem(it)}
        onHold={askRemove}
      />
    );
  }

  const musts = list("must");
  const donts = list("dont");
  // While a priority is still open, Today shows the priorities first, so a locked must is never a
  // dead end. One that's already in the musts or don'ts isn't shown twice.
  const listed = new Set([...musts, ...donts].map((i) => i.habitId));
  const firstRows = priorityRows.filter((r) => !listed.has(r.id) && state.codes[r.id] !== "r");
  const firstUp = priorities.some((p) => p.open) && firstRows.length > 0;
  // Do first stays after the last priority's ✓, with its ✓s, until Today is left or Uno is put
  // away (ui.tsx useSticky).
  const [showFirst, firstAway] = useSticky(firstUp);
  const open = panel && panel.kind !== "remove" ? byId.get(panel.id) : undefined;
  const removing = panel?.kind === "remove" ? [...items, ...state.added].find((i) => i.id === panel.itemId) : undefined;
  const othersOpen = panel?.kind === "rest" ? rows.filter((x) => x.id !== panel.id && state.codes[x.id] === "o").length : 0;

  return (
    <>
      {view === "today" && (
        <>
          <AnimatePresence key={firstAway} initial={false}>
            {showFirst && firstRows.length > 0 && (
              <Appear key="first" className="part" label="Do first">
                <PartHead title="Do first" />
                <ul className="rows">
                  <AnimatePresence initial={false}>{firstRows.map((r) => habitRow(r, r.id))}</AnimatePresence>
                </ul>
              </Appear>
            )}
          </AnimatePresence>
          <Part title="Musts" count={musts.length} placeholder="A task, or a habit's name" listId="habit-names" onAdd={(t, onFail) => addTo("must", t, onFail)}>
            {/* Always there (empty, it takes no room), so the first item slides in too. */}
            <ul className="rows">
              <AnimatePresence initial={false}>{musts.map(itemRow)}</AnimatePresence>
            </ul>
          </Part>
          <Part title="Don'ts" count={donts.length} placeholder="Like no sugar, or a habit's name" listId="habit-names" onAdd={(t, onFail) => addTo("dont", t, onFail)}>
            <ul className="rows">
              <AnimatePresence initial={false}>{donts.map(itemRow)}</AnimatePresence>
            </ul>
          </Part>
          <datalist id="habit-names">
            {rows.map((r) => (
              <option key={r.id} value={r.name} />
            ))}
          </datalist>
        </>
      )}

      {view === "habits" && rows.length > 0 && (
        <Grid
          days={days}
          rows={inOrder(rows, state.order)}
          face={rowFace}
          label={rowLabel}
          strength={strength}
          onTap={tapRow}
          onMove={(ids) => run({ order: ids }, () => reorderHabits(ids), "Didn't save. Drag it again.")}
        />
      )}

      <AnimatePresence>
        {removing && (
          <RemoveSheet
            key="remove"
            name={removing.name}
            action="Remove from list"
            onDo={() => run({ gone: { [removing.id]: true } }, () => removeItem(removing.id))}
            onClose={() => setPanel(null)}
          />
        )}

        {panel?.kind === "skip" && open && (
          <Sheet key="skip" label={`Skip ${open.name} today`} onClose={() => setPanel(null)}>
            <h2>Skip {open.name} today</h2>
            <button type="button" className="btn wide" onClick={() => skip(open, "mistake")}>
              My mistake
              <span className="mu">
                {open.canMistake
                  ? `uses 1 of ${open.tokens} token${open.tokens === 1 ? "" : "s"}`
                  : open.tokens === 0
                    ? "no token left: marks ✗"
                    : "2 days in a row: marks ✗"}
              </span>
            </button>
            <button type="button" className="btn wide" onClick={() => skip(open, "sick")}>
              Sick
            </button>
            <button type="button" className="btn wide" onClick={() => skip(open, "travel")}>
              Travel
            </button>
            <div className="links">
              {/* A ✓ tapped by accident goes back to ✕ here, without a skip in between. */}
              {open.steps.length === 0 && state.codes[open.id] === "d" && (
                <button
                  type="button"
                  className="lnk"
                  onClick={() => {
                    run({ codes: { [open.id]: "o" } }, () => markToday(open.id, null));
                    setPanel(null);
                  }}
                >
                  Undo ✓
                </button>
              )}
              <button type="button" className="lnk" onClick={() => setPanel(null)}>
                Cancel
              </button>
            </div>
          </Sheet>
        )}

        {panel?.kind === "rest" && (
          <Sheet key="rest" label="Skip the rest of today" onClose={() => setPanel(null)}>
            <h2>Skipped: {panel.reason === "sick" ? "sick" : "travel"}</h2>
            <button type="button" className="btn pri wide" onClick={() => skipOthers(panel.reason)}>
              Skip the other {othersOpen} open {othersOpen === 1 ? "habit" : "habits"} too
            </button>
            <button type="button" className="lnk" onClick={() => setPanel(null)}>
              No, just this one
            </button>
          </Sheet>
        )}

        {panel?.kind === "steps" && open && (
          <Sheet key={`steps-${open.id}`} label={open.name} color={open.color} onClose={() => setPanel(null)}>
            <div className="ph">
              <h2>{open.name}</h2>
              <span className="mu">
                {done(open)} of {open.steps.length}
              </span>
            </div>
            <ul className="rows">
              <AnimatePresence initial={false}>
                {open.steps.map((s) => (
                  <Row
                    key={s.id}
                    mark={<Face code={isChecked(s.id) ? "d" : "o"} />}
                    name={s.name}
                    label={`${s.name}: ${isChecked(s.id) ? "done" : "not yet"}`}
                    onTap={() => toggleStep(open, s.id)}
                  />
                ))}
              </AnimatePresence>
            </ul>
            <div className="links">
              <button
                type="button"
                className="lnk"
                onClick={() => {
                  if (!waits(open.priority)) setPanel({ kind: "skip", id: open.id });
                }}
              >
                Skip today
              </button>
              <button type="button" className="lnk" onClick={() => setPanel(null)}>
                Close
              </button>
            </div>
          </Sheet>
        )}
      </AnimatePresence>

      <div role="status" aria-live="polite" className="toastbox">
        <AnimatePresence mode="popLayout">
          {(toast || cheer) && (
            <m.p
              key={toast || cheer}
              className="toast"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              {toast || cheer}
            </m.p>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
