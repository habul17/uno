"use client";

import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { Fragment, useState, type ReactNode } from "react";
import { addGoal, checkGoal, removeGoal } from "@/app/actions";
import { buzz } from "@/lib/celebrate";
import { inDays } from "@/lib/day";
import { DatesPopup, EditDatePopup, NewDatePopup, sorted, type ImportantDate } from "./DatePopups";
import { dayPopup } from "./DayPopups";
import { useLive, usePanels, useSticky } from "./hooks";
import { GearIcon, PlusIcon } from "./Icons";
import { ListPopup } from "./ListPopup";
import { Face } from "./Marks";
import { EASE, EditRow, Row } from "./Row";
import { SettingsPopup } from "./SettingsPopup";
import { TopBar } from "./TopBar";
import { useBoard, type BoardData, type BoardItem, type BoardRow, type DayPanel } from "./useBoard";

type Goal = { id: string; name: string; done: boolean };
type List = "week" | "must" | "dont";
type Panel =
  | DayPanel
  | { kind: "list"; list: List; typing: boolean }
  | { kind: "settings" }
  | { kind: "dates" }
  | { kind: "new-date" }
  | { kind: "date"; id: string };

const SOON = 7; // days ahead that an important date shows here
const LISTS: Record<List, { title: string; placeholder: string }> = {
  week: { title: "This week", placeholder: "Like finish the report" },
  must: { title: "Musts", placeholder: "Like pay rent, or a habit" },
  dont: { title: "Don'ts", placeholder: "Like no sugar, or a habit" },
};

// The first page: what has to come first, this week, dates coming up, and today's musts and don'ts.
export function Today({ board, tz }: { board: BoardData; tz: string }) {
  const panels = usePanels<Panel>();
  const b = useBoard(board, tz, panels);
  const goals = useLive<Goal>(board.goals);
  const dates = useLive<ImportantDate>(board.dates);
  const [texts, setTexts] = useState<Record<List, string>>({ week: "", must: "", dont: "" }); // half-typed names
  const [newDate, setNewDate] = useState<Omit<ImportantDate, "id"> | null>(null); // a half-typed date
  const { panel } = panels;

  const musts = b.listOf("must");
  const donts = b.listOf("dont");
  const soon = sorted(dates.list, b.today).filter((d) => d.left !== null && d.left <= SOON);

  // While a priority is still open, the priorities come first, so a locked must is never a dead end.
  // One that's already in the musts or don'ts isn't shown twice. The part stays after the last
  // priority's ✓, with its ✓s, until Today is left or Uno is put away (hooks.ts, useSticky).
  const listed = new Set([...musts, ...donts].map((i) => i.habitId));
  const first = b.priorityRows.filter((r) => !listed.has(r.id) && b.codes[r.id] !== "r");
  const [showFirst, firstAway] = useSticky(b.somePriorityOpen && first.length > 0);

  const openList = (list: List, typing: boolean) => panels.open({ kind: "list", list, typing });

  function habitRow(r: BoardRow, key: string, onHold?: () => void, pending = false) {
    return (
      <Row key={key} color={r.color} ring={b.strength(r)} mark={b.face(r)} name={r.name} label={b.label(r)} pending={pending} onTap={() => b.tapRow(r)} onHold={onHold} />
    );
  }

  function itemRow(it: BoardItem) {
    const row = it.habitId ? b.row(it.habitId) : undefined;
    const pending = b.pending(it.id);
    const onHold = () => openList(it.kind, false);
    if (row) return habitRow(row, it.id, onHold, pending);
    const locked = !it.done && b.locked;
    return (
      <Row
        key={it.id}
        mark={<Face code={it.done ? "d" : "o"} locked={locked} />}
        name={it.name}
        label={`${it.name}: ${it.done ? (it.kind === "dont" ? "avoided" : "done") : locked ? "locked" : "not yet"}`}
        pending={pending}
        onTap={() => b.tapItem(it)}
        onHold={onHold}
      />
    );
  }

  function goalRow(g: Goal) {
    return (
      <Row
        key={g.id}
        mark={<Face code={g.done ? "d" : "o"} />}
        name={g.name}
        label={`${g.name}: ${g.done ? "done" : "not yet"}`}
        pending={goals.pending(g.id)}
        onTap={() => {
          if (!g.done) buzz(12);
          b.run(() => goals.change({ edit: [{ id: g.id, done: !g.done }] }), () => checkGoal(g.id, !g.done));
        }}
        onHold={() => openList("week", false)}
      />
    );
  }

  function addTo(list: List, name: string) {
    // It didn't save: the name goes back in the box (unless something else is there), and the popup
    // comes back if it was closed.
    const onFail = () => {
      setTexts((t) => ({ ...t, [list]: t[list] || name }));
      panels.openIfNone({ kind: "list", list, typing: false });
    };
    if (list !== "week") return b.addTo(list, name, onFail);
    const goal: Goal = { id: crypto.randomUUID(), name, done: false };
    b.run(() => goals.change({ add: goal }), () => addGoal(name, goal.id), { failed: `Didn't save “${name}”. Add it again.`, onFail });
  }

  function popup(p: Panel & { n: number }) {
    switch (p.kind) {
      case "list": {
        const items = p.list === "must" ? musts : donts;
        return (
          <ListPopup
            {...LISTS[p.list]}
            count={p.list === "week" ? goals.list.length : items.length}
            names={p.list === "week" ? undefined : b.rows.map((r) => r.name)}
            text={texts[p.list]}
            onText={(text) => setTexts((t) => ({ ...t, [p.list]: text }))}
            onAdd={(name) => addTo(p.list, name)}
            onClose={panels.back}
            typing={p.typing}
          >
            {p.list === "week"
              ? goals.list.map((g) => (
                  <EditRow key={g.id} name={g.name} pending={goals.pending(g.id)} onRemove={() => b.run(() => goals.change({ remove: g.id }), () => removeGoal(g.id))} />
                ))
              : items.map((it) => {
                  const row = it.habitId ? b.row(it.habitId) : undefined;
                  return (
                    <EditRow
                      key={it.id}
                      name={row?.name ?? it.name}
                      color={row?.color}
                      ring={row && b.strength(row)}
                      pending={b.pending(it.id)}
                      onRemove={() => b.takeOff(it)}
                    />
                  );
                })}
          </ListPopup>
        );
      }
      case "settings":
        return <SettingsPopup dates={dates.list.length} onDates={() => panels.open({ kind: "dates" })} onClose={panels.back} />;
      case "dates":
        return (
          <DatesPopup
            dates={dates}
            today={b.today}
            onNew={() => panels.open({ kind: "new-date" })}
            onEdit={(id) => panels.open({ kind: "date", id })}
            onClose={panels.back}
          />
        );
      case "new-date":
        return <NewDatePopup kept={newDate} today={b.today} onKeep={setNewDate} onSaved={() => panels.close(p.n)} onClose={panels.back} />;
      case "date": {
        const date = dates.list.find((d) => d.id === p.id);
        return date ? <EditDatePopup date={date} dates={dates} run={b.run} onClose={panels.back} /> : null;
      }
      default:
        return dayPopup(b, p, panels);
    }
  }

  return (
    <>
      <TopBar title="Today">
        <button type="button" className="icon" aria-label="Settings" onClick={() => panels.open({ kind: "settings" })}>
          <GearIcon />
        </button>
      </TopBar>

      <div className="parts">
        <AnimatePresence key={firstAway} initial={false}>
          {showFirst && first.length > 0 && (
            <Appear key="first" label="Do first">
              <Head title="Do first" />
              <Rows>{first.map((r) => habitRow(r, r.id))}</Rows>
            </Appear>
          )}
        </AnimatePresence>
        <Part title={LISTS.week.title} onAdd={() => openList("week", true)}>
          {goals.list.map(goalRow)}
        </Part>
        {soon.length > 0 && (
          <Part title="Coming up">
            {soon.map((d) => (
              <Row key={d.id} name={d.name} value={inDays(d.left!)} label={`${d.name}, ${inDays(d.left!)}. Tap for your dates.`} onTap={() => panels.open({ kind: "dates" })} />
            ))}
          </Part>
        )}
        <Part title={LISTS.must.title} onAdd={() => openList("must", true)}>
          {musts.map(itemRow)}
        </Part>
        <Part title={LISTS.dont.title} onAdd={() => openList("dont", true)}>
          {donts.map(itemRow)}
        </Part>
      </div>

      <AnimatePresence>{panel && <Fragment key={panel.n}>{popup(panel)}</Fragment>}</AnimatePresence>
    </>
  );
}

// A heading, with + at the end when more can be added. + stays at 3 of 3: its popup also takes off.
function Head({ title, onAdd }: { title: string; onAdd?: () => void }) {
  return (
    <div className="head">
      <h2 className="t-heading">{title}</h2>
      {onAdd && (
        <button type="button" className="icon" aria-label={`Add to ${title}`} onClick={onAdd}>
          <PlusIcon />
        </button>
      )}
    </div>
  );
}

// Always there (empty, it takes no room), so the first row slides in too.
function Rows({ children }: { children: ReactNode }) {
  return (
    <ul className="rows">
      <AnimatePresence initial={false}>{children}</AnimatePresence>
    </ul>
  );
}

function Part({ title, onAdd, children }: { title: string; onAdd?: () => void; children: ReactNode }) {
  return (
    <section className="part" aria-label={title}>
      <Head title={title} onAdd={onAdd} />
      <Rows>{children}</Rows>
    </section>
  );
}

// A part that comes and goes, the same way a row does. The -24px takes the space between parts
// (--part) with it, so what's below slides the whole way without a jump at the end.
const PART_GONE = { opacity: 0, height: 0, marginTop: -24 };

function Appear({ label, children }: { label: string; children: ReactNode }) {
  const still = useReducedMotion();
  return (
    <m.section
      className="part"
      aria-label={label}
      initial={PART_GONE}
      animate={{ opacity: 1, height: "auto", marginTop: 0 }}
      exit={PART_GONE}
      transition={still ? { duration: 0 } : { duration: 0.2, ease: EASE }}
      style={{ overflow: "hidden" }}
    >
      {children}
    </m.section>
  );
}
