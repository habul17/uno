"use client";

import { AnimatePresence } from "motion/react";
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
  // Saved steps, then the ones still on their way (each keeps its id once saved).
  const saved = new Set(steps.map((s) => s.id));
  const list = [...steps, ...state.added.filter((s) => !saved.has(s.id))].filter((s) => !state.gone[s.id]);

  return (
    <section className="col" style={{ gap: 8 }} aria-label="Steps">
      <h2>Steps</h2>
      {/* Always there (empty, it takes no room), so the first step slides in too. */}
      <ol className="rows">
        <AnimatePresence initial={false}>
          {list.map((s) => (
            <Row
              key={s.id}
              name={s.name}
              label={`Step: ${s.name}. Tap to remove.`}
              pending={!saved.has(s.id)}
              onTap={() => setRemoving(s)}
              onHold={() => setRemoving(s)}
            />
          ))}
        </AnimatePresence>
      </ol>
      {list.length < 20 && (
        <AddInput
          autoFocus={false}
          placeholder="Add a step"
          onAdd={(text) => {
            const id = crypto.randomUUID();
            save(
              () => change({ added: [{ id, name: text }] }),
              () => addStep(habitId, text, id),
            );
          }}
        />
      )}
      <SaveFailed failed={failed} />
      <AnimatePresence>
        {removing && (
          <RemoveSheet
            key="remove"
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
      </AnimatePresence>
    </section>
  );
}
