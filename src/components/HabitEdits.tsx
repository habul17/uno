"use client";

import { useOptimistic, useTransition } from "react";
import { setHabitColor, setHabitDays } from "@/app/actions";
import { saving } from "@/lib/saving";
import { ColorPicker, DaysPicker } from "./HabitFields";

// On the edit page every change saves the moment it's made: there's no Save button to forget.

export function DaysEdit({ id, value, note }: { id: string; value: number; note: string }) {
  const [, start] = useTransition();
  const [shown, show] = useOptimistic(value);
  return (
    <DaysPicker
      value={shown}
      note={note}
      onChange={(days) =>
        start(async () => {
          show(days);
          await saving(setHabitDays(id, days));
        })
      }
    />
  );
}

export function ColorEdit({ id, value }: { id: string; value: number }) {
  const [, start] = useTransition();
  const [shown, show] = useOptimistic(value);
  return (
    <ColorPicker
      value={shown}
      onChange={(index) =>
        start(async () => {
          show(index);
          await saving(setHabitColor(id, index));
        })
      }
    />
  );
}
