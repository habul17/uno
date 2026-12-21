"use client";

import { useOptimistic } from "react";
import { setHabitColor, setHabitDays } from "@/app/actions";
import { ColorPicker, DaysPicker } from "./HabitFields";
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
