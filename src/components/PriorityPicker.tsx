"use client";

import { useOptimistic, useTransition } from "react";
import { setPriority } from "@/app/actions";
import { saving } from "@/lib/saving";

// None, 1, 2 or 3. Picking a number another row has moves it here, and the label says so first.
export function PriorityPicker({ id, value, taken }: { id: string; value: number | null; taken: Record<number, string> }) {
  const [, start] = useTransition();
  const [shown, show] = useOptimistic(value);
  return (
    <section className="col" style={{ gap: 8 }} aria-label="Priority">
      <h2>Priority</h2>
      <select
        aria-label="Priority"
        value={shown ?? ""}
        onChange={(e) => {
          const next = e.target.value ? Number(e.target.value) : null;
          start(async () => {
            show(next);
            await saving(setPriority(id, next));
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
      <p className="mu">Done first, in order. The rest of today waits.</p>
    </section>
  );
}
