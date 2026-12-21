"use client";

import { useOptimistic, useState, useTransition } from "react";
import { removeDate } from "@/app/actions";
import { saving } from "@/lib/saving";

// Deleting takes two taps: a date like a birthday shouldn't go on a slip of the finger.
export function DateList({ dates }: { dates: { id: string; name: string; note: string }[] }) {
  const [, start] = useTransition();
  const [sure, setSure] = useState<string | null>(null);
  const [gone, hide] = useOptimistic<Record<string, boolean>, string>({}, (s, id) => ({ ...s, [id]: true }));
  return (
    <ul className="items">
      {dates
        .filter((d) => !gone[d.id])
        .map((d) => (
          <li key={d.id} className="it">
            <span className="nm">
              {d.name}
              <br />
              <span className="mu">{d.note}</span>
            </span>
            {sure === d.id ? (
              <button
                type="button"
                className="lnk"
                autoFocus
                onBlur={() => setSure(null)}
                onClick={() =>
                  start(async () => {
                    hide(d.id);
                    await saving(removeDate(d.id));
                  })
                }
              >
                Tap again to delete
              </button>
            ) : (
              <button type="button" className="x" aria-label={`Delete ${d.name}`} onClick={() => setSure(d.id)}>
                ✕
              </button>
            )}
          </li>
        ))}
    </ul>
  );
}
