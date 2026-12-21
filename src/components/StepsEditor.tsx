"use client";

import { useOptimistic, useTransition } from "react";
import { addStep, removeStep } from "@/app/actions";
import { saving } from "@/lib/saving";
import { AddInput } from "./ui";

type Step = { id: string; name: string };
type State = { added: Step[]; gone: Record<string, boolean> };

// A row with steps is a routine: it gets ✓ when every step is ticked.
export function StepsEditor({ habitId, steps }: { habitId: string; steps: Step[] }) {
  const [, start] = useTransition();
  const [state, change] = useOptimistic<State, Partial<State>>({ added: [], gone: {} }, (s, c) => ({
    added: [...s.added, ...(c.added ?? [])],
    gone: { ...s.gone, ...c.gone },
  }));
  const list = [...steps, ...state.added].filter((s) => !state.gone[s.id]);

  return (
    <section className="col" style={{ gap: 8 }} aria-label="Steps">
      <h2>Steps</h2>
      {list.length === 0 && <p className="mu">Add steps to make this a routine. It gets ✓ when every step is done.</p>}
      {list.length > 0 && (
        <ol className="items">
          {list.map((s) => (
            <li key={s.id} className="it">
              <span className="nm">{s.name}</span>
              <button
                type="button"
                className="x"
                disabled={s.id.startsWith("new-")}
                aria-label={`Remove step ${s.name}`}
                onClick={() =>
                  start(async () => {
                    change({ gone: { [s.id]: true } });
                    await saving(removeStep(s.id));
                  })
                }
              >
                ✕
              </button>
            </li>
          ))}
        </ol>
      )}
      {list.length < 20 && (
        <AddInput
          autoFocus={false}
          placeholder="Add a step"
          onAdd={(text) =>
            start(async () => {
              change({ added: [{ id: `new-${crypto.randomUUID()}`, name: text }] });
              await saving(addStep(habitId, text));
            })
          }
        />
      )}
    </section>
  );
}
