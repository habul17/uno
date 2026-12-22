"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { DAY_LETTERS, DAY_NAMES } from "@/lib/days";
import { COLOR_NAMES, hue } from "@/lib/palette";
import { say } from "@/lib/say";

// What every form is made of: a label on the left and one field on the right, 48px a line, so the
// eye goes straight down.

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="field" role="group" aria-label={label}>
      <span className="label t-body" aria-hidden="true">
        {label}
      </span>
      <div>{children}</div>
    </div>
  );
}

// One of a few choices, as chips: priority, how often a date comes, the theme.
export function Pick<T extends string | number | boolean | null>({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: { value: T; name: string }[];
  value: T;
  onPick: (value: T) => void;
}) {
  const name = useId();
  return (
    <div className="chips" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <label key={String(o.value)} className="chip t-body">
          <input type="radio" className="sr" name={name} checked={o.value === value} onChange={() => onPick(o.value)} />
          {o.name}
        </label>
      ))}
    </div>
  );
}

// The weekdays a habit is on, M to S. The last day that's on can't be turned off.
export function DaysPick({ value, onPick }: { value: number; onPick: (days: number) => void }) {
  return (
    <div className="chips seven">
      {DAY_LETTERS.map((letter, i) => (
        <button
          key={i}
          type="button"
          className="chip t-body"
          aria-pressed={(value & (1 << i)) !== 0}
          aria-label={DAY_NAMES[i]}
          onClick={() => {
            const next = value ^ (1 << i);
            if (next === 0) say("A habit needs at least one day.");
            else onPick(next);
          }}
        >
          {letter}
        </button>
      ))}
    </div>
  );
}

// The habit's color: one circle. A tap opens all 20, and picking one closes them again.
export function ColorPick({ value, onPick }: { value: number; onPick: (color: number) => void }) {
  const [open, setOpen] = useState<boolean | null>(null); // null: not touched yet
  const box = useRef<HTMLDivElement>(null);
  // The circle and the 20 take each other's place, so the keyboard's cursor moves along.
  useEffect(() => {
    if (open !== null) box.current?.querySelector<HTMLElement>("[aria-checked=true],.now")?.focus({ preventScroll: true });
  }, [open]);
  return (
    <div ref={box}>
      {open ? (
        <div className="swatches grow" role="radiogroup" aria-label="Color">
          {COLOR_NAMES.map((name, i) => (
            <button
              key={name}
              type="button"
              role="radio"
              aria-checked={i === value}
              aria-label={name}
              className="swatch"
              style={hue(i)}
              onClick={() => {
                onPick(i);
                setOpen(false);
              }}
            />
          ))}
        </div>
      ) : (
        <button type="button" className={open === false ? "swatch now shrink" : "swatch now"} aria-expanded="false" aria-label={`Color: ${COLOR_NAMES[value]}`} style={hue(value)} onClick={() => setOpen(true)} />
      )}
    </div>
  );
}

// A box that adds one name after another: Enter or Add puts it on the list and clears the box.
export function AddBox({
  label,
  placeholder,
  value,
  onChange,
  onAdd,
  listId,
}: {
  label: string; // what it does, for a screen reader; the placeholder is an example
  placeholder: string;
  value: string;
  onChange: (text: string) => void;
  onAdd: (text: string) => void;
  listId?: string;
}) {
  return (
    <form
      className="addbox"
      onSubmit={(e) => {
        e.preventDefault();
        const v = value.trim();
        if (!v) return;
        onChange("");
        onAdd(v);
      }}
    >
      <input
        className="t-field"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        maxLength={80}
        enterKeyHint="send"
        list={listId}
        autoComplete="off"
      />
      {/* A tap here doesn't take the cursor out of the box, so the phone's keyboard stays up. */}
      <button type="submit" className={value.trim() ? "btn t-heading" : "btn quiet t-heading"} onMouseDown={(e) => e.preventDefault()}>
        Add
      </button>
    </form>
  );
}
