"use client";

import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useState, useTransition } from "react";
import { addItem, checkItem, checkStep, markToday, removeItem, skipRest, skipToday } from "@/app/actions";
import { saving } from "@/lib/saving";
import { describe } from "@/lib/cells";
import { dayIn } from "@/lib/day";
import { nextScore } from "@/lib/streak";
import { allChecked, blocker } from "@/lib/today";
import { Grid, type GridRow } from "./Grid";
import { Block, Face, ItemRow, Sheet } from "./ui";

export type BoardRow = GridRow & {
  score: number; // the strength ring when today started (lib/streak.ts)
  steps: { id: string; name: string }[]; // none: an ordinary habit. Some: a routine.
  canMistake: boolean;
  tokens: number; // held when today started
};
export type BoardItem = { id: string; kind: "must" | "dont"; habitId: string | null; name: string; done: boolean };

// Today's state, kept here so a tap shows at once; the server's answer replaces it.
type State = {
  codes: Record<string, string>; // habit id -> today's letter
  checks: Record<string, boolean>; // step id -> ticked today
  items: Record<string, boolean>; // task-for-today id -> done
  gone: Record<string, boolean>; // items taken off the list
  added: BoardItem[]; // items on their way to the server
};
type Change = Partial<State>;
type Reason = "sick" | "travel" | "mistake";
type Panel = { kind: "skip"; id: string } | { kind: "rest"; id: string; reason: "sick" | "travel" } | { kind: "steps"; id: string } | null;

const SKIP_CODE = { sick: "s", travel: "t" } as const;
const FAILED = "Didn't save. Tap again.";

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
  hint,
}: {
  view: "today" | "habits";
  today: string;
  tz: string;
  days: string[];
  rows: BoardRow[];
  checked: string[];
  items: BoardItem[];
  hint: boolean;
}) {
  const router = useRouter();
  const [, start] = useTransition();
  const [panel, setPanel] = useState<Panel>(null);
  const [toast, setToast] = useState("");

  const [state, change] = useOptimistic<State, Change>(
    {
      codes: Object.fromEntries(rows.map((r) => [r.id, r.cells[0]])),
      checks: Object.fromEntries(checked.map((id) => [id, true])),
      items: Object.fromEntries(items.map((i) => [i.id, i.done])),
      gone: {},
      added: [],
    },
    (s, c) => ({
      codes: { ...s.codes, ...c.codes },
      checks: { ...s.checks, ...c.checks },
      items: { ...s.items, ...c.items },
      gone: { ...s.gone, ...c.gone },
      added: [...s.added, ...(c.added ?? [])],
    }),
  );

  // A phone can keep the app open past midnight: load the new day when it starts.
  useEffect(() => {
    const check = () => {
      if (document.visibilityState === "visible" && dayIn(tz) !== today) router.refresh();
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

  const byId = new Map(rows.map((r) => [r.id, r]));
  const priorityRows = rows.filter((r) => r.priority !== null);
  const priorities = priorityRows.map((r) => ({ id: r.id, name: r.name, priority: r.priority!, open: state.codes[r.id] === "o" }));
  const blockedBy = (priority: number | null) => blocker(priorities, priority);
  const isChecked = (stepId: string) => state.checks[stepId] === true;
  const done = (r: BoardRow) => r.steps.filter((s) => isChecked(s.id)).length;

  function run(update: Change, action: () => Promise<unknown>) {
    start(async () => {
      change(update);
      try {
        await saving(action());
      } catch {
        setToast(FAILED);
        router.refresh();
      }
    });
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

  function tapRow(r: BoardRow) {
    if (offToday(r)) return;
    const code = state.codes[r.id];
    const routine = r.steps.length > 0;
    if (code === "o") {
      if (waits(r.priority)) return;
      if (routine) return setPanel({ kind: "steps", id: r.id });
      return run({ codes: { [r.id]: "d" } }, () => markToday(r.id, "done"));
    }
    // A finished routine opens its steps, so one can be unticked.
    if (routine && code === "d") return setPanel({ kind: "steps", id: r.id });
    // Any other mark: a tap clears it, and a token used today comes back.
    const back = routine && allChecked(r.steps.map((s) => s.id), isChecked) ? "d" : "o";
    run({ codes: { [r.id]: back } }, () => markToday(r.id, null));
  }

  function holdRow(r: BoardRow) {
    if (offToday(r)) return;
    if (waits(r.priority)) return;
    setToast("");
    setPanel({ kind: "skip", id: r.id });
  }

  function skip(r: BoardRow, reason: Reason) {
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
    run({ checks: { [stepId]: true }, codes: last && code === "o" ? { [r.id]: "d" } : {} }, () => checkStep(stepId, true));
    if (last) setTimeout(() => setPanel(null), 400); // all done: back to the list
  }

  function tapItem(it: BoardItem) {
    const row = it.habitId ? byId.get(it.habitId) : undefined;
    if (row) return tapRow(row);
    const now = state.items[it.id] === true;
    if (!now && waits(null)) return;
    run({ items: { [it.id]: !now } }, () => checkItem(it.id, !now));
  }

  function list(kind: "must" | "dont") {
    return [...items, ...state.added].filter((i) => i.kind === kind && !state.gone[i.id]);
  }

  function addTo(kind: "must" | "dont", text: string) {
    const row = rows.find((r) => r.name.toLowerCase() === text.trim().toLowerCase());
    if (row && list(kind).some((i) => i.habitId === row.id)) return setToast("It's on the list already.");
    const temp: BoardItem = { id: `new-${crypto.randomUUID()}`, kind, habitId: row?.id ?? null, name: text, done: false };
    run({ added: [temp] }, () => addItem(kind, text));
  }

  function rowLabel(r: BoardRow) {
    const code = state.codes[r.id];
    if (code === "r") return `${r.name}, today: day off`;
    const b = code === "o" ? blockedBy(r.priority) : null;
    if (b) return `${r.name}, today: locked until ${b.name} is done`;
    if (code === "o" && r.steps.length) return `${r.name}, today: ${done(r)} of ${r.steps.length} steps. Tap for the steps, hold to skip.`;
    return `${r.name}, today: ${describe(code)}. ${code === "o" ? "Tap to tick, hold to skip." : "Tap to clear."}`;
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

  function habitItem(r: BoardRow, key: string, onRemove?: () => void, pending = false) {
    return (
      <ItemRow
        key={key}
        color={r.color}
        ring={strength(r)}
        face={rowFace(r)}
        name={r.name}
        label={rowLabel(r)}
        pending={pending}
        onTap={() => tapRow(r)}
        onHold={() => holdRow(r)}
        onRemove={onRemove}
      />
    );
  }

  function itemRow(it: BoardItem) {
    const row = it.habitId ? byId.get(it.habitId) : undefined;
    const pending = it.id.startsWith("new-");
    const remove = () => run({ gone: { [it.id]: true } }, () => removeItem(it.id));
    if (row) return habitItem(row, it.id, remove, pending);
    const on = state.items[it.id] === true;
    const locked = !on && !!blockedBy(null);
    return (
      <ItemRow
        key={it.id}
        face={<Face code={on ? "d" : "o"} locked={locked} />}
        name={it.name}
        label={`${it.name}: ${on ? (it.kind === "dont" ? "avoided" : "done") : locked ? "locked" : "not yet"}`}
        pending={pending}
        onTap={() => tapItem(it)}
        onRemove={remove}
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
  const open = panel ? byId.get(panel.id) : undefined;
  const othersOpen = panel?.kind === "rest" ? rows.filter((x) => x.id !== panel.id && state.codes[x.id] === "o").length : 0;

  return (
    <>
      {view === "today" && (
        <>
          {firstUp && (
            <section className="blk" aria-label="Do first">
              <div className="hd">
                <h2>Do first</h2>
              </div>
              <ul className="items">{firstRows.map((r) => habitItem(r, r.id))}</ul>
            </section>
          )}
          <Block title="Musts" count={musts.length} placeholder="A task, or a habit's name" listId="habit-names" onAdd={(t) => addTo("must", t)}>
            {musts.length > 0 && <ul className="items">{musts.map(itemRow)}</ul>}
          </Block>
          <Block title="Don'ts" count={donts.length} placeholder="Like no sugar, or a habit's name" listId="habit-names" onAdd={(t) => addTo("dont", t)}>
            {donts.length > 0 && <ul className="items">{donts.map(itemRow)}</ul>}
          </Block>
          <datalist id="habit-names">
            {rows.map((r) => (
              <option key={r.id} value={r.name} />
            ))}
          </datalist>
        </>
      )}

      {view === "habits" && rows.length > 0 && (
        <section aria-label="Your habits" className="col" style={{ gap: 8 }}>
          <Grid days={days} rows={rows} face={rowFace} label={rowLabel} strength={strength} onTap={tapRow} onHold={holdRow} />
          {hint && <p className="mu hint">Tap a name to see or change it. Hold today&apos;s circle to skip a day.</p>}
        </section>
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
          <button type="button" className="lnk" onClick={() => setPanel(null)}>
            Cancel
          </button>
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
          <div className="hd">
            <h2>{open.name}</h2>
            <span className="mu">
              {done(open)} of {open.steps.length}
            </span>
          </div>
          <ul className="items">
            {open.steps.map((s) => (
              <ItemRow
                key={s.id}
                face={<Face code={isChecked(s.id) ? "d" : "o"} />}
                name={s.name}
                label={`${s.name}: ${isChecked(s.id) ? "done" : "not yet"}`}
                onTap={() => toggleStep(open, s.id)}
              />
            ))}
          </ul>
          <button type="button" className="lnk" onClick={() => setPanel(null)}>
            Close
          </button>
        </Sheet>
      )}

      <div role="status" aria-live="polite" className="toastbox">
        {toast && <p className="toast">{toast}</p>}
      </div>
    </>
  );
}
