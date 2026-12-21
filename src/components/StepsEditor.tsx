"use client";

import { useOptimistic, useState } from "react";
import { addStep, removeStep } from "@/app/actions";
import { AddInput, RemoveSheet, Row, SaveFailed, useSave } from "./ui";

type Step = { id: string; name: string };
type State = { added: Step[]; gone: Record<string, boolean> };

// A habit with steps is a routine: it gets ✓ when every step is ticked.
// Tapping or holding a step asks before removing it (holding removes things on every page).
export function StepsEditor({ habitId, steps }: { habitId: string; steps: Step[] }) {
  const { failed, save } = useSave();
  const [removing, setRemoving] = useState<Step | null>(null);
  const [state, change] = useOptimistic<State, Partial<State>>({ added: [], gone: {} }, (s, c) => ({
    added: [...s.added, ...(c.added ?? [])],
    gone: { ...s.gone, ...c.gone },
  }));
  const list = [...steps, ...state.added].filter((s) => !state.gone[s.id]);

  return (
    <section className="col" style={{ gap: 8 }} aria-label="Steps">
      <h2>Steps</h2>
      {list.length > 0 && (
        <ol className="rows">
          {list.map((s) => (
            <Row
              key={s.id}
              name={s.name}
              label={`Step: ${s.name}. Tap to remove.`}
              pending={s.id.startsWith("new-")}
              onTap={() => setRemoving(s)}
              onHold={() => setRemoving(s)}
            />
          ))}
        </ol>
      )}
      {list.length < 20 && (
        <AddInput
          autoFocus={false}
          placeholder="Add a step"
          onAdd={(text) =>
            save(
              () => change({ added: [{ id: `new-${crypto.randomUUID()}`, name: text }] }),
              () => addStep(habitId, text),
            )
          }
        />
      )}
      <SaveFailed failed={failed} />
      {removing && (
        <RemoveSheet
          name={removing.name}
          action="Remove step"
          onDo={() =>
            save(
              () => change({ gone: { [removing.id]: true } }),
              () => removeStep(removing.id),
            )
          }
          onClose={() => setRemoving(null)}
        />
      )}
    </section>
  );
}
