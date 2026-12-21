"use client";

import { useOptimistic, useTransition } from "react";
import { setPriority } from "@/app/actions";

// None, 1, 2 or 3. Picking a number another row has moves it here, and the label says so first.
export function PriorityPicker({ id, value, taken }: { id: string; value: number | null; taken: Record<number, string> }) {
  const [, start] = useTransition();
  const [shown, show] = useOptimistic(value);
  return (
    <div className="col">
      <label className="field">
        <span>Priority</span>
        <select
          value={shown ?? ""}
          onChange={(e) => {
            const next = e.target.value ? Number(e.target.value) : null;
            start(async () => {
              show(next);
              await setPriority(id, next);
            });
          }}
        >
          <option value="">None</option>
          {[1, 2, 3].map((n) => (
            <option key={n} value={n}>
              {n}
              {taken[n] ? ` · now ${taken[n]}` : ""}
            </option>
          ))}
        </select>
      </label>
      <p className="mu">Done first, in order. The rest of today waits.</p>
    </div>
  );
}
