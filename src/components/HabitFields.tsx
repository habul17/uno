"use client";

import { useState } from "react";
import { DAY_LETTERS, DAY_NAMES } from "@/lib/days";
import { COLOR_NAMES, PALETTE } from "@/lib/palette";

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
