"use client";

import { useState } from "react";
import { DAY_LETTERS, DAY_NAMES, daysLabel } from "@/lib/days";
import { COLOR_NAMES, PALETTE } from "@/lib/palette";

// The weekdays a habit is on: 7 round buttons, M to S. The last day that's on can't be turned off.
// note: a line after the summary, like "Changes start tomorrow."
export function DaysPicker({ value, onChange, note }: { value: number; onChange: (days: number) => void; note?: string }) {
  const [warn, setWarn] = useState(false);
  return (
    <div className="col" style={{ gap: 8 }}>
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
      <p className="mu" role="status">
        {warn ? "A habit needs at least one day." : note ? `${daysLabel(value)}. ${note}` : daysLabel(value)}
      </p>
    </div>
  );
}

// The habit's color: the one picked shows first; tapping it opens Loop's 20 to choose from.
export function ColorPicker({ value, onChange }: { value: number; onChange: (index: number) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="col" style={{ gap: 12 }}>
      <button type="button" className="swatch-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="sw" style={{ background: PALETTE[value] }} aria-hidden="true" />
        <span className="nm">{COLOR_NAMES[value][0].toUpperCase() + COLOR_NAMES[value].slice(1)}</span>
        <span className="mu">{open ? "Close" : "Change"}</span>
      </button>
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
    </div>
  );
}
