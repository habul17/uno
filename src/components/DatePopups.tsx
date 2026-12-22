"use client";

import { AnimatePresence } from "motion/react";
import { useRef, useState, useTransition } from "react";
import { addDate, removeDate, updateDate } from "@/app/actions";
import { daysFrom, inDays, isDay, nextOccurrence, shortDate } from "@/lib/day";
import { saving } from "@/lib/saving";
import { say } from "@/lib/say";
import { Field, Pick } from "./Fields";
import type { useLive, useRun } from "./hooks";
import { PlusIcon } from "./Icons";
import { Button, Popup } from "./Popup";
import { Row } from "./Row";

export type ImportantDate = { id: string; name: string; day: string; yearly: boolean };
type Draft = Omit<ImportantDate, "id">;
type Dates = ReturnType<typeof useLive<ImportantDate>>;
type Run = ReturnType<typeof useRun>;

// "Dec 24 · in 3 days". A one-time date that has passed says so and goes last.
function whenOf(d: ImportantDate, today: string) {
  const next = nextOccurrence(d.day, d.yearly, today);
  const date = d.yearly ? shortDate(d.day) : `${shortDate(d.day)}, ${d.day.slice(0, 4)}`;
  const left = next ? daysFrom(today, next) : null;
  return { left, when: `${date} · ${left === null ? "passed" : inDays(left)}` };
}

// Every date, soonest first.
export function sorted(dates: ImportantDate[], today: string) {
  return dates.map((d) => ({ ...d, ...whenOf(d, today) })).sort((a, b) => (a.left ?? Infinity) - (b.left ?? Infinity) || a.name.localeCompare(b.name));
}

// Every important date. Each one shows on Today for the 7 days before it. A tap changes one.
export function DatesPopup({ dates, today, onNew, onEdit, onClose }: { dates: Dates; today: string; onNew: () => void; onEdit: (id: string) => void; onClose: () => void }) {
  return (
    <Popup
      title="Dates"
      aside={
        <button type="button" className="icon" aria-label="Add a date" onClick={onNew}>
          <PlusIcon />
        </button>
      }
      onClose={onClose}
      actions={<Button onClick={onClose}>Done</Button>}
    >
      <ul className="rows">
        <AnimatePresence initial={false}>
          {sorted(dates.list, today).map((d) => (
            <Row key={d.id} name={d.name} value={d.when} label={`${d.name}: ${d.when}. Tap to change.`} onTap={() => onEdit(d.id)} />
          ))}
        </AnimatePresence>
      </ul>
    </Popup>
  );
}

const REPEAT = [
  { value: true, name: "Every year" },
  { value: false, name: "Once" },
];

function DateFields({ draft, onChange, onLeave }: { draft: Draft; onChange: (next: Partial<Draft>, now?: boolean) => void; onLeave?: () => void }) {
  return (
    <div className="form">
      <Field label="Name">
        <input
          className="box t-field"
          value={draft.name}
          onChange={(e) => onChange({ name: e.target.value })}
          onBlur={onLeave}
          onKeyDown={(e) => {
            // Enter goes on to the date instead of saving with today's date.
            if (e.key !== "Enter") return;
            const date = e.currentTarget.closest(".form")?.querySelector<HTMLInputElement>("input[type=date]");
            date?.focus();
            try {
              date?.showPicker();
            } catch {}
          }}
          placeholder="Like Mom's birthday"
          aria-label="Name"
          maxLength={80}
          enterKeyHint="next"
          autoComplete="off"
        />
      </Field>
      <Field label="Date">
        <input type="date" className="box t-field" value={draft.day} onChange={(e) => onChange({ day: e.target.value })} onBlur={onLeave} aria-label="Date" required />
      </Field>
      <Field label="Repeat">
        <Pick label="Repeat" options={REPEAT} value={draft.yearly} onPick={(yearly) => onChange({ yearly }, true)} />
      </Field>
    </div>
  );
}

// A half-typed date is kept (on the page: kept and onKeep) until it's saved or cancelled, so Back
// loses nothing.
export function NewDatePopup({
  kept,
  today,
  onKeep,
  onSaved,
  onClose,
}: {
  kept: Draft | null;
  today: string;
  onKeep: (d: Draft | null) => void;
  onSaved: () => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(kept ?? { name: "", day: today, yearly: true });
  const [pending, start] = useTransition();
  const ready = draft.name.trim() !== "" && isDay(draft.day);

  // Like a new habit: put away while it saves, and back if that fails, so it can't save twice.
  function save() {
    onKeep(null);
    start(async () => {
      try {
        await saving(addDate(draft.name.trim(), draft.day, draft.yearly, crypto.randomUUID()));
        onSaved();
      } catch {
        onKeep(draft);
        say("Didn't save. Try again.");
      }
    });
  }

  return (
    <Popup
      title="New date"
      typing
      stays
      onClose={onClose}
      actions={
        <>
          <Button
            onClick={() => {
              onKeep(null);
              onClose();
            }}
          >
            Cancel
          </Button>
          <Button look="main" disabled={!ready || pending} onClick={save}>
            {pending ? "Saving…" : "Save"}
          </Button>
        </>
      }
    >
      <DateFields
        draft={draft}
        onChange={(next) => {
          const d = { ...draft, ...next };
          setDraft(d);
          onKeep(d);
        }}
      />
    </Popup>
  );
}

// Like editing a habit: each change saves by itself, and what was typed saves on the way out.
export function EditDatePopup({ date, dates, run, onClose }: { date: ImportantDate; dates: Dates; run: Run; onClose: () => void }) {
  const [draft, setDraft] = useState<Draft>({ name: date.name, day: date.day, yearly: date.yearly });
  const sent = useRef(draft);

  function save(d: Draft) {
    // An empty name or a half-picked date isn't saved: the last good one stays.
    const next = { name: d.name.trim() || sent.current.name, day: isDay(d.day) ? d.day : sent.current.day, yearly: d.yearly };
    const was = sent.current;
    if (next.name === was.name && next.day === was.day && next.yearly === was.yearly) return;
    sent.current = next;
    run(() => dates.change({ edit: [{ id: date.id, ...next }] }), () => updateDate(date.id, next.name, next.day, next.yearly), { onFail: () => (sent.current = was) });
  }

  function close() {
    save(draft);
    onClose();
  }

  return (
    <Popup
      title="Edit date"
      stays
      onClose={close}
      side={
        <Button
          look="danger"
          onClick={() => {
            run(() => dates.change({ remove: date.id }), () => removeDate(date.id), { failed: `Didn't delete ${date.name}. Try again.` });
            onClose();
          }}
        >
          Delete
        </Button>
      }
      actions={<Button onClick={close}>Done</Button>}
    >
      <DateFields
        draft={draft}
        onChange={(next, now) => {
          const d = { ...draft, ...next };
          setDraft(d);
          if (now) save(d);
        }}
        onLeave={() => save(draft)}
      />
    </Popup>
  );
}
