"use client";

import { AnimatePresence } from "motion/react";
import { useOptimistic, useState, useTransition } from "react";
import { addGoal, checkGoal, removeGoal } from "@/app/actions";
import { buzz } from "@/lib/celebrate";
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

  function run(update: Partial<State>, action: () => Promise<unknown>, onFail = () => setFailed(true)) {
    setFailed(false);
    start(async () => {
      change(update);
      try {
        await saving(action());
      } catch {
        onFail();
      }
    });
  }

  // Saved goals, then the ones still on their way (each keeps its id once saved).
  const saved = new Set(goals.map((g) => g.id));
  const list = [...goals, ...state.added.filter((g) => !saved.has(g.id))].filter((g) => !state.gone[g.id]);

  return (
    <Part
      title="This week"
      count={list.length}
      placeholder="Like finish the Uno redo"
      onAdd={(text, onFail) => {
        const id = crypto.randomUUID();
        run({ added: [{ id, name: text, done: false }] }, () => addGoal(text, id), onFail);
      }}
    >
      {/* Always there (empty, it takes no room), so the first goal slides in too. */}
      <ul className="rows">
        <AnimatePresence initial={false}>
          {list.map((g) => {
            const on = state.done[g.id] ?? g.done;
            const pending = !saved.has(g.id);
            return (
              <Row
                key={g.id}
                mark={<Face code={on ? "d" : "o"} />}
                name={g.name}
                label={`${g.name}: ${on ? "done" : "not yet"}`}
                pending={pending}
                onTap={() => {
                  if (!on) buzz(12);
                  run({ done: { [g.id]: !on } }, () => checkGoal(g.id, !on));
                }}
                onHold={pending ? undefined : () => setRemoving(g)}
              />
            );
          })}
        </AnimatePresence>
      </ul>
      {failed && (
        <p className="warn addrow" role="status">
          Didn&apos;t save. Tap again.
        </p>
      )}
      <AnimatePresence>
        {removing && (
          <RemoveSheet
            key="remove"
            name={removing.name}
            action="Remove from list"
            onDo={() => run({ gone: { [removing.id]: true } }, () => removeGoal(removing.id))}
            onClose={() => setRemoving(null)}
          />
        )}
      </AnimatePresence>
    </Part>
  );
}
