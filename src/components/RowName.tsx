"use client";

import { useState } from "react";
import { renameHabit } from "@/app/actions";
import { SaveFailed, useSave } from "./ui";

// Saves when you leave the box or press Enter. There is no Save button to forget.
export function RowName({ id, name }: { id: string; name: string }) {
  const [value, setValue] = useState(name);
  const { failed, save: run } = useSave();

  // A failed save keeps what was typed, so Enter or leaving the box tries again.
  function save() {
    const v = value.trim();
    if (!v) return setValue(name);
    if (v !== name) run(() => {}, () => renameHabit(id, v));
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <input value={value} onChange={(e) => setValue(e.target.value)} onBlur={save} aria-label="Habit name" maxLength={80} enterKeyHint="done" />
      <SaveFailed failed={failed} />
    </form>
  );
}
