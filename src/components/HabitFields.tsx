"use client";

import { AnimatePresence } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { DAY_LETTERS, DAY_NAMES } from "@/lib/days";
import { COLOR_NAMES, PALETTE } from "@/lib/palette";
import { AddInput, RemoveSheet, Row } from "./ui";

// The fields of a habit. New habit keeps what they hold until Save; Edit saves each change at once
// (HabitEdits.tsx).

// The weekdays a habit is on: 7 round buttons, M to S. The last day that's on can't be turned off.
export function DaysPicker({ value, onChange }: { value: number; onChange: (days: number) => void }) {
  const [warn, setWarn] = useState(false);
  return (
    <>
      <div className="chips" role="group" aria-label="Days">
        {DAY_LETTERS.map((letter, i) => (
          <button
            key={i}
            type="button"
            className="chip"
            aria-pressed={(value & (1 << i)) !== 0}
            aria-label={DAY_NAMES[i]}
            onClick={() => {
              const next = value ^ (1 << i);
              setWarn(next === 0);
              if (next !== 0) onChange(next);
            }}
          >
            {letter}
          </button>
        ))}
      </div>
      {warn && (
        <p className="warn" role="status">
          A habit needs at least one day.
        </p>
      )}
    </>
  );
}

// The habit's color: one round swatch. Tapping it opens Loop's 20 colors to choose from.
export function ColorPicker({ value, onChange }: { value: number; onChange: (index: number) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div>
        <button type="button" className="swatch-btn" aria-expanded={open} aria-label={`Color: ${COLOR_NAMES[value]}`} onClick={() => setOpen(!open)}>
          <span className="sw" style={{ background: PALETTE[value] }} aria-hidden="true" />
        </button>
      </div>
      {open && (
        <div className="swatches" role="radiogroup" aria-label="Color">
          {PALETTE.map((c, i) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={i === value}
              aria-label={COLOR_NAMES[i]}
              className="sw big"
              style={{ background: c }}
              onClick={() => {
                onChange(i);
                setOpen(false);
              }}
            />
          ))}
        </div>
      )}
    </>
  );
}

// None, 1, 2 or 3. Picking a number another habit has moves it here, and the label says so: "1 · now
// wake up" while choosing, "1 · instead of wake up" once picked, until it's saved.
export function PriorityPicker({
  value,
  taken,
  onChange,
}: {
  value: number | null;
  taken: Record<number, string>;
  onChange: (priority: number | null) => void;
}) {
  return (
    <select aria-label="Priority" value={value ?? ""} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
      <option value="">None</option>
      {[1, 2, 3].map((n) => (
        <option key={n} value={n}>
          {n}
          {taken[n] ? ` · ${n === value ? "instead of" : "now"} ${taken[n]}` : ""}
        </option>
      ))}
    </select>
  );
}

export type Step = { id: string; name: string; pending?: boolean }; // pending: still being saved

// A habit's steps, and a box that adds one after another. A habit with steps is a routine: it gets
// ✓ when every step is ticked. Tapping or holding a step asks before removing it (holding removes
// things on every page). text and onText: only when a half-typed step has to be kept.
export function StepsList({
  steps,
  text,
  onText,
  onAdd,
  onRemove,
}: {
  steps: Step[];
  text?: string;
  onText?: (text: string) => void;
  onAdd: (step: Step) => void;
  onRemove: (step: Step) => void;
}) {
  const [removing, setRemoving] = useState<Step | null>(null);
  const list = useRef<HTMLOListElement>(null);
  const box = useRef<HTMLDivElement>(null);

  // Each added step pushes the box down. While someone is typing in it, the page scrolls along, so
  // it never slides under the phone's keyboard.
  useEffect(() => {
    const grows = new ResizeObserver(() => {
      if (box.current?.contains(document.activeElement)) box.current.scrollIntoView({ block: "nearest" });
    });
    if (list.current) grows.observe(list.current);
    return () => grows.disconnect();
  }, []);

  return (
    <>
      {/* Always there (empty, it takes no room), so the first step slides in too. */}
      <ol className="rows" ref={list}>
        <AnimatePresence initial={false}>
          {steps.map((s) => (
            <Row
              key={s.id}
              name={s.name}
              label={`Step: ${s.name}. Tap to remove.`}
              pending={s.pending}
              onTap={() => setRemoving(s)}
              onHold={() => setRemoving(s)}
            />
          ))}
        </AnimatePresence>
      </ol>
      {steps.length < 20 && (
        <div ref={box} className="stepbox">
          <AddInput
            autoFocus={false}
            placeholder="Add a step"
            value={text}
            onChange={onText}
            onAdd={(name) => onAdd({ id: crypto.randomUUID(), name })}
          />
        </div>
      )}
      <AnimatePresence>
        {removing && (
          <RemoveSheet key="remove" name={removing.name} action="Remove step" onDo={() => onRemove(removing)} onClose={() => setRemoving(null)} />
        )}
      </AnimatePresence>
    </>
  );
}
