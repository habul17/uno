"use client";

import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useState, useTransition } from "react";
import { addItem, checkItem, checkStep, markToday, removeItem, skipRest, skipToday } from "@/app/actions";
import { describe } from "@/lib/cells";
import { dayIn } from "@/lib/day";
import { allChecked, blocker } from "@/lib/today";
import { AddRow } from "./AddRow";
import { Grid, type GridRow } from "./Grid";
import { Block, Face, ItemRow, Sheet } from "./ui";

export type TodayRow = GridRow & {
  steps: { id: string; name: string }[]; // none: an ordinary row. Some: a routine.
  canMistake: boolean;
  tokens: number; // held when today started
};
export type TodayItem = { id: string; kind: "must" | "dont"; habitId: string | null; name: string; done: boolean };

// Today's part of the page, kept here so a tap shows at once and the server's answer replaces it.
type State = {
  codes: Record<string, string>; // row id -> today's letter
  checks: Record<string, boolean>; // step id -> ticked today
  items: Record<string, boolean>; // task-for-today id -> done
  gone: Record<string, boolean>; // items taken off the list
  added: TodayItem[]; // items on their way to the server
};
type Change = Partial<State>;
type Reason = "sick" | "travel" | "mistake";
type Panel = { kind: "skip"; id: string } | { kind: "rest"; id: string; reason: "sick" | "travel" } | { kind: "steps"; id: string } | null;

const SKIP_CODE = { sick: "s", travel: "t" } as const;
const FAILED = "Didn't save. Tap again.";

export function Today({
  today,
  tz,
  days,
  rows,
  checked,
  items,
  hint,
}: {
  today: string;
  tz: string;
  days: string[];
  rows: TodayRow[];
  checked: string[];
  items: TodayItem[];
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
  const priorities = rows
    .filter((r) => r.priority !== null)
    .map((r) => ({ id: r.id, name: r.name, priority: r.priority!, open: state.codes[r.id] === "o" }));
  const blockedBy = (priority: number | null) => blocker(priorities, priority);
  const isChecked = (stepId: string) => state.checks[stepId] === true;
  const done = (r: TodayRow) => r.steps.filter((s) => isChecked(s.id)).length;

  function run(update: Change, action: () => Promise<unknown>) {
    start(async () => {
      change(update);
      try {
        await action();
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

  function tapRow(r: TodayRow) {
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

  function holdRow(r: TodayRow) {
    if (waits(r.priority)) return;
    setPanel({ kind: "skip", id: r.id });
  }

  function skip(r: TodayRow, reason: Reason) {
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

  function toggleStep(r: TodayRow, stepId: string) {
    const code = state.codes[r.id];
    if (isChecked(stepId)) {
      run({ checks: { [stepId]: false }, codes: code === "d" ? { [r.id]: "o" } : {} }, () => checkStep(stepId, false));
      return;
    }
    if (waits(r.priority)) return;
    const last = r.steps.every((s) => s.id === stepId || isChecked(s.id));
    run({ checks: { [stepId]: true }, codes: last && code === "o" ? { [r.id]: "d" } : {} }, () => checkStep(stepId, true));
    if (last) setTimeout(() => setPanel(null), 400); // all done: back to the grid
  }

  function tapItem(it: TodayItem) {
    const row = it.habitId ? byId.get(it.habitId) : undefined;
    if (row) return tapRow(row);
    const now = state.items[it.id] === true;
    if (!now && waits(null)) return;
    run({ items: { [it.id]: !now } }, () => checkItem(it.id, !now));
  }

  function addTo(kind: "must" | "dont", text: string) {
    const row = rows.find((r) => r.name.toLowerCase() === text.trim().toLowerCase());
    if (row && list(kind).some((i) => i.habitId === row.id)) return setToast("It's on the list already.");
    const temp: TodayItem = { id: `new-${crypto.randomUUID()}`, kind, habitId: row?.id ?? null, name: text, done: false };
    run({ added: [temp] }, () => addItem(kind, text));
  }

  function list(kind: "must" | "dont") {
    return [...items, ...state.added].filter((i) => i.kind === kind && !state.gone[i.id]);
  }

  function rowLabel(r: TodayRow) {
    const code = state.codes[r.id];
    const b = code === "o" ? blockedBy(r.priority) : null;
    if (b) return `${r.name}, today: locked until ${b.name} is done`;
    if (code === "o" && r.steps.length) return `${r.name}, today: ${done(r)} of ${r.steps.length} steps. Tap for the steps, hold to skip.`;
    return `${r.name}, today: ${describe(code)}. ${code === "o" ? "Tap to tick, hold to skip." : "Tap to clear."}`;
  }

  function rowFace(r: TodayRow) {
    const code = state.codes[r.id];
    return <Face code={code} locked={code === "o" && !!blockedBy(r.priority)} steps={r.steps.length} checked={done(r)} />;
  }

  function itemRow(it: TodayItem) {
    const row = it.habitId ? byId.get(it.habitId) : undefined;
    const pending = it.id.startsWith("new-");
    const name = row?.name ?? it.name;
    const avoided = it.kind === "dont";
    if (row) {
      return (
        <ItemRow
          key={it.id}
          face={rowFace(row)}
          name={name}
          label={rowLabel(row)}
          pending={pending}
          onTap={() => tapRow(row)}
          onHold={() => holdRow(row)}
          onRemove={() => run({ gone: { [it.id]: true } }, () => removeItem(it.id))}
        />
      );
    }
    const on = state.items[it.id] === true;
    const locked = !on && !!blockedBy(null);
    return (
      <ItemRow
        key={it.id}
        face={<Face code={on ? "d" : "o"} locked={locked} />}
        name={name}
        label={`${name}: ${on ? (avoided ? "avoided" : "done") : locked ? "locked" : "not yet"}`}
        pending={pending}
        onTap={() => tapItem(it)}
        onRemove={() => run({ gone: { [it.id]: true } }, () => removeItem(it.id))}
      />
    );
  }

  const musts = list("must");
  const donts = list("dont");
  const open = panel ? byId.get(panel.id) : undefined;
  const othersOpen = panel?.kind === "rest" ? rows.filter((x) => x.id !== panel.id && state.codes[x.id] === "o").length : 0;

  return (
    <>
      <Block title="Musts" count={musts.length} placeholder="A task, or a row's name" listId="row-names" onAdd={(t) => addTo("must", t)}>
        {musts.length > 0 && <ul className="items">{musts.map(itemRow)}</ul>}
      </Block>
      <Block title="Don'ts" count={donts.length} placeholder="Like no sugar, or a row's name" listId="row-names" onAdd={(t) => addTo("dont", t)}>
        {donts.length > 0 && <ul className="items">{donts.map(itemRow)}</ul>}
      </Block>
      <datalist id="row-names">
        {rows.map((r) => (
          <option key={r.id} value={r.name} />
        ))}
      </datalist>

      <section aria-label="Your rows" className="col" style={{ gap: 4 }}>
        {rows.length > 0 && <Grid days={days} rows={rows} face={rowFace} label={rowLabel} onTap={tapRow} onHold={holdRow} />}
        {rows.length > 0 && hint && <p className="mu">Hold a circle to skip a day.</p>}
        <AddRow first={rows.length === 0} />
      </section>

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
            Skip the other {othersOpen} open {othersOpen === 1 ? "row" : "rows"} too
          </button>
          <button type="button" className="lnk" onClick={() => setPanel(null)}>
            No, just this one
          </button>
        </Sheet>
      )}

      {panel?.kind === "steps" && open && (
        <Sheet key={`steps-${open.id}`} label={open.name} onClose={() => setPanel(null)}>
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
