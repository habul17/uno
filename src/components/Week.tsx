"use client";

import { useOptimistic, useState, useTransition } from "react";
import { addGoal, checkGoal, removeGoal } from "@/app/actions";
import { saving } from "@/lib/saving";
import { Face, Part, RemoveSheet, Row } from "./ui";

export type Goal = { id: string; name: string; done: boolean };

type State = { done: Record<string, boolean>; gone: Record<string, boolean>; added: Goal[] };

// Up to 3 things for this week, Monday to Sunday. A new week starts with an empty list.
// A tap ticks one (✕ → ✓ → ✕); holding it asks to take it off.
export function Week({ goals }: { goals: Goal[] }) {
  const [, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const [removing, setRemoving] = useState<Goal | null>(null);
  const [state, change] = useOptimistic<State, Partial<State>>(
    { done: Object.fromEntries(goals.map((g) => [g.id, g.done])), gone: {}, added: [] },
    (s, c) => ({ done: { ...s.done, ...c.done }, gone: { ...s.gone, ...c.gone }, added: [...s.added, ...(c.added ?? [])] }),
  );

  function run(update: Partial<State>, action: () => Promise<unknown>) {
    setFailed(false);
    start(async () => {
      change(update);
      try {
        await saving(action());
      } catch {
        setFailed(true);
      }
    });
  }

  const list = [...goals, ...state.added].filter((g) => !state.gone[g.id]);

  return (
    <Part
      title="This week"
      count={list.length}
      placeholder="Like finish the Uno redo"
      onAdd={(text) => run({ added: [{ id: `new-${crypto.randomUUID()}`, name: text, done: false }] }, () => addGoal(text))}
    >
      {list.length > 0 && (
        <ul className="rows">
          {list.map((g) => {
            const on = state.done[g.id] ?? g.done;
            const pending = g.id.startsWith("new-");
            return (
              <Row
                key={g.id}
                mark={<Face code={on ? "d" : "o"} />}
                name={g.name}
                label={`${g.name}: ${on ? "done" : "not yet"}`}
                pending={pending}
                onTap={() => run({ done: { [g.id]: !on } }, () => checkGoal(g.id, !on))}
                onHold={pending ? undefined : () => setRemoving(g)}
              />
            );
          })}
        </ul>
      )}
      {failed && (
        <p className="warn addrow" role="status">
          Didn&apos;t save. Tap again.
        </p>
      )}
      {removing && (
        <RemoveSheet
          name={removing.name}
          action="Remove from list"
          onDo={() => run({ gone: { [removing.id]: true } }, () => removeGoal(removing.id))}
          onClose={() => setRemoving(null)}
        />
      )}
    </Part>
  );
}
