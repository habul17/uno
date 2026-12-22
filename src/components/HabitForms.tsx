"use client";

import { AnimatePresence } from "motion/react";
import { useEffect, useRef, useState, useTransition } from "react";
import { addHabit, addStep, deleteHabit, removeStep, renameHabit, setHabitColor, setHabitDays, setPriority } from "@/app/actions";
import { EVERY_DAY, validDays } from "@/lib/days";
import { isColor, NEW_COLOR } from "@/lib/palette";
import { saving } from "@/lib/saving";
import { say } from "@/lib/say";
import { AddBox, ColorPick, DaysPick, Field, Pick } from "./Fields";
import { Button, Popup } from "./Popup";
import { EditRow } from "./Row";
import type { BoardApi, BoardRow, Step } from "./useBoard";

const MAX_STEPS = 20;
const PRIORITIES = [
  { value: null, name: "None" },
  { value: 1, name: "1" },
  { value: 2, name: "2" },
  { value: 3, name: "3" },
];

// Only one habit has each number. Picking one that's in use takes it from that habit, so it says so.
function PriorityField({ value, others, onPick }: { value: number | null; others: BoardRow[]; onPick: (priority: number | null, had?: BoardRow) => void }) {
  return (
    <Field label="Priority">
      <Pick
        label="Priority"
        options={PRIORITIES}
        value={value}
        onPick={(priority) => {
          const had = others.find((r) => priority !== null && r.priority === priority);
          say(had ? `Takes ${priority} from ${had.name}.` : "");
          onPick(priority, had);
        }}
      />
    </Field>
  );
}

// A habit with steps is a routine: it gets ✓ when every step is ticked.
function StepsField({
  steps,
  text,
  onText,
  onAdd,
  onRemove,
  pending,
}: {
  steps: Step[];
  text: string;
  onText: (text: string) => void;
  onAdd: (step: Step) => void;
  onRemove: (step: Step) => void;
  pending?: (id: string) => boolean;
}) {
  const list = useRef<HTMLOListElement>(null);
  const box = useRef<HTMLDivElement>(null);
  // Each added step pushes the box down. While someone is typing in it, the popup scrolls along, so
  // the box never slides out of sight.
  useEffect(() => {
    const grows = new ResizeObserver(() => {
      if (box.current?.contains(document.activeElement)) box.current.scrollIntoView({ block: "nearest" });
    });
    if (list.current) grows.observe(list.current);
    return () => grows.disconnect();
  }, []);
  return (
    <Field label="Steps">
      {/* Always there (empty, it takes no room), so the first step slides in too. */}
      <ol className="rows" ref={list}>
        <AnimatePresence initial={false}>
          {steps.map((s) => (
            <EditRow key={s.id} name={s.name} pending={pending?.(s.id)} onRemove={() => onRemove(s)} />
          ))}
        </AnimatePresence>
      </ol>
      {steps.length < MAX_STEPS && (
        <div ref={box} style={steps.length > 0 ? { marginTop: 6 } : undefined}>
          <AddBox label="Add a step" placeholder="Like make bed" value={text} onChange={onText} onAdd={(name) => onAdd({ id: crypto.randomUUID(), name })} />
        </div>
      )}
    </Field>
  );
}

// ---- New habit: only the name is needed ----

type Draft = { name: string; days: number; color: number; priority: number | null; steps: Step[]; step: string };
const EMPTY: Draft = { name: "", days: EVERY_DAY, color: NEW_COLOR, priority: null, steps: [], step: "" };

// Leaving halfway through loses nothing: what was typed comes back on the next + in this tab.
// Cancel throws it away.
const DRAFT = "uno:new-habit";

function keep(d: Draft) {
  try {
    if (d.name.trim() || d.steps.length > 0 || d.step.trim()) sessionStorage.setItem(DRAFT, JSON.stringify(d));
    else sessionStorage.removeItem(DRAFT);
  } catch {}
}

// Each part is checked: a draft can come from an older version of this form.
function kept(): Draft {
  try {
    const d = JSON.parse(sessionStorage.getItem(DRAFT) ?? "null");
    if (!d) return EMPTY;
    const text = (v: unknown) => (typeof v === "string" ? v.slice(0, 80) : "");
    return {
      name: text(d.name),
      days: validDays(d.days) ? d.days : EVERY_DAY,
      color: isColor(d.color) ? d.color : NEW_COLOR,
      priority: [1, 2, 3].includes(d.priority) ? d.priority : null,
      steps: Array.isArray(d.steps) ? d.steps.filter((s: Partial<Step> | null) => typeof s?.id === "string" && typeof s.name === "string") : [],
      step: text(d.step),
    };
  } catch {
    return EMPTY;
  }
}

export function NewHabitPopup({ rows, onSaved, onClose }: { rows: BoardRow[]; onSaved: () => void; onClose: () => void }) {
  const [draft, setDraft] = useState(kept); // it only ever opens from a tap, so this reads the browser
  const [pending, start] = useTransition();

  function set(next: Partial<Draft>) {
    const d = { ...draft, ...next };
    setDraft(d);
    keep(d);
  }

  function save() {
    const name = draft.name.trim();
    if (!name || pending) return;
    // A step that was typed but not added yet counts too.
    const steps = [...draft.steps.map((s) => s.name), draft.step.trim()].filter(Boolean);
    // The kept draft goes now and comes back if this fails: closing the popup while it saves and
    // opening it again can't save the same habit twice.
    keep(EMPTY);
    start(async () => {
      try {
        await saving(addHabit(name, draft.days, draft.color, draft.priority, steps));
        onSaved();
      } catch {
        keep(draft);
        say("Didn't save. Try again.");
      }
    });
  }

  return (
    <Popup
      title="New habit"
      color={draft.color}
      typing
      stays
      onClose={onClose}
      actions={
        <>
          <Button
            onClick={() => {
              keep(EMPTY);
              onClose();
            }}
          >
            Cancel
          </Button>
          <Button look="main" disabled={!draft.name.trim() || pending} onClick={save}>
            {pending ? "Saving…" : "Save"}
          </Button>
        </>
      }
    >
      <div className="form">
        <Field label="Name">
          <input
            className="box t-field"
            value={draft.name}
            onChange={(e) => set({ name: e.target.value })}
            onKeyDown={(e) => {
              // The keyboard's Done key only puts the keyboard away: saving here would skip the rest.
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            placeholder="Like wake up"
            aria-label="Name"
            maxLength={80}
            enterKeyHint="done"
            autoComplete="off"
          />
        </Field>
        <Field label="Days">
          <DaysPick value={draft.days} onPick={(days) => set({ days })} />
        </Field>
        <Field label="Color">
          <ColorPick value={draft.color} onPick={(color) => set({ color })} />
        </Field>
        <PriorityField value={draft.priority} others={rows} onPick={(priority) => set({ priority })} />
        <StepsField
          steps={draft.steps}
          text={draft.step}
          onText={(step) => set({ step })}
          // step: "" again, because the box clears in the same tap and this change comes last.
          onAdd={(step) => set({ steps: [...draft.steps, step], step: "" })}
          onRemove={(step) => set({ steps: draft.steps.filter((s) => s.id !== step.id) })}
        />
      </div>
    </Popup>
  );
}

// ---- Edit: every change saves the moment it's made, so there's no Save to forget ----

export function EditHabitPopup({ b, row, saved, onDelete, onClose }: { b: BoardApi; row: BoardRow; saved?: BoardRow; onDelete: () => void; onClose: () => void }) {
  const [name, setName] = useState(row.name);
  const sent = useRef(row.name);
  const [step, setStep] = useState("");

  // When you leave the box, or close the popup with it still open. An empty name goes back.
  function saveName() {
    const v = name.trim();
    if (!v) return setName(sent.current);
    if (v === sent.current) return;
    const before = sent.current;
    sent.current = v;
    b.run(
      () => b.change({ edit: [{ id: row.id, name: v }] }),
      () => renameHabit(row.id, v),
      { onFail: () => (sent.current = before) }, // what was typed stays, so leaving the box tries again
    );
  }

  function close() {
    saveName();
    onClose();
  }

  // A habit started before today: new days begin tomorrow, so an open day can't be turned off to
  // dodge its ✕ (actions.ts, setHabitDays). On its first day they begin at once.
  const old = row.cells[1] !== " ";

  return (
    <Popup
      title="Edit habit"
      color={row.color}
      stays
      onClose={close}
      side={
        <Button
          look="danger"
          onClick={() => {
            saveName();
            onDelete();
          }}
        >
          Delete
        </Button>
      }
      actions={<Button onClick={close}>Done</Button>}
    >
      <div className="form">
        <Field label="Name">
          <input
            className="box t-field"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={saveName}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            aria-label="Name"
            maxLength={80}
            enterKeyHint="done"
            autoComplete="off"
          />
        </Field>
        <Field label="Days">
          <DaysPick
            value={row.nextDays}
            onPick={(days) => {
              say(old && days !== row.days ? "Starts tomorrow." : "");
              b.run(() => b.change({ edit: [{ id: row.id, nextDays: days, ...(old ? {} : { days }) }] }), () => setHabitDays(row.id, days));
            }}
          />
        </Field>
        <Field label="Color">
          <ColorPick value={row.color} onPick={(color) => b.run(() => b.change({ edit: [{ id: row.id, color }] }), () => setHabitColor(row.id, color))} />
        </Field>
        <PriorityField
          value={row.priority}
          others={b.rows.filter((r) => r.id !== row.id)}
          onPick={(priority, had) => b.run(() => b.change({ edit: [{ id: row.id, priority }, ...(had ? [{ id: had.id, priority: null }] : [])] }), () => setPriority(row.id, priority))}
        />
        <StepsField
          steps={row.steps}
          text={step}
          onText={setStep}
          pending={(id) => !saved?.steps.some((s) => s.id === id)}
          onAdd={(s) =>
            b.run(
              () => b.change({ edit: [{ id: row.id, steps: [...row.steps, s] }] }),
              () => addStep(row.id, s.name, s.id),
              { failed: `Didn't save “${s.name}”. Add it again.`, onFail: () => setStep((now) => now || s.name) },
            )
          }
          onRemove={(s) => b.run(() => b.change({ edit: [{ id: row.id, steps: row.steps.filter((x) => x.id !== s.id) }] }), () => removeStep(s.id))}
        />
      </div>
    </Popup>
  );
}

// Deleting asks first: a habit's days go with it.
export function DeleteHabitPopup({ b, row, onDone, onClose }: { b: BoardApi; row: BoardRow; onDone: () => void; onClose: () => void }) {
  return (
    <Popup
      title={`Delete ${row.name}?`}
      onClose={onClose}
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            look="danger"
            onClick={() => {
              b.run(() => b.change({ remove: row.id }), () => deleteHabit(row.id), { failed: `Didn't delete ${row.name}. Try again.` });
              onDone();
            }}
          >
            Delete
          </Button>
        </>
      }
    >
      <p className="muted t-body" style={{ padding: "0 var(--edge)" }}>
        All its days go too. This can&apos;t be undone.
      </p>
    </Popup>
  );
}
