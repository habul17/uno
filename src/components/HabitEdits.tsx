"use client";

import { useOptimistic } from "react";
import { addStep, removeStep, setHabitColor, setHabitDays, setPriority } from "@/app/actions";
import { ColorPicker, DaysPicker, PriorityPicker, StepsList, type Step } from "./HabitFields";
import { SaveFailed, useSave } from "./ui";

// On the edit page every change saves the moment it's made: there's no Save button to forget.

export function DaysEdit({ id, value }: { id: string; value: number }) {
  const { failed, save } = useSave();
  const [shown, show] = useOptimistic(value);
  return (
    <>
      <DaysPicker value={shown} onChange={(days) => save(() => show(days), () => setHabitDays(id, days))} />
      <SaveFailed failed={failed} />
    </>
  );
}

export function ColorEdit({ id, value }: { id: string; value: number }) {
  const { failed, save } = useSave();
  const [shown, show] = useOptimistic(value);
  return (
    <>
      <ColorPicker value={shown} onChange={(index) => save(() => show(index), () => setHabitColor(id, index))} />
      <SaveFailed failed={failed} />
    </>
  );
}

export function PriorityEdit({ id, value, taken }: { id: string; value: number | null; taken: Record<number, string> }) {
  const { failed, save } = useSave();
  const [shown, show] = useOptimistic(value);
  return (
    <>
      <PriorityPicker value={shown} taken={taken} onChange={(next) => save(() => show(next), () => setPriority(id, next))} />
      <SaveFailed failed={failed} />
    </>
  );
}

type Changes = { added: Step[]; gone: Record<string, boolean> };

export function StepsEdit({ id, steps }: { id: string; steps: Step[] }) {
  const { failed, save } = useSave();
  const [state, change] = useOptimistic<Changes, Partial<Changes>>({ added: [], gone: {} }, (s, c) => ({
    added: [...s.added, ...(c.added ?? [])],
    gone: { ...s.gone, ...c.gone },
  }));
  // Saved steps, then the ones still on their way (each keeps its id once saved).
  const saved = new Set(steps.map((s) => s.id));
  const list = [...steps, ...state.added.filter((s) => !saved.has(s.id))].filter((s) => !state.gone[s.id]);
  return (
    <>
      <StepsList
        steps={list}
        onAdd={(step) => save(() => change({ added: [{ ...step, pending: true }] }), () => addStep(id, step.name, step.id))}
        onRemove={(step) => save(() => change({ gone: { [step.id]: true } }), () => removeStep(step.id))}
      />
      <SaveFailed failed={failed} />
    </>
  );
}
