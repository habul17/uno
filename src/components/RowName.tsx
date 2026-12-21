"use client";

import { useState, useTransition } from "react";
import { renameHabit } from "@/app/actions";

// Saves when you leave the box or press Enter. There is no Save button to forget.
export function RowName({ id, name }: { id: string; name: string }) {
  const [value, setValue] = useState(name);
  const [, start] = useTransition();

  function save() {
    const v = value.trim();
    if (!v) return setValue(name);
    if (v !== name) start(() => renameHabit(id, v));
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <input value={value} onChange={(e) => setValue(e.target.value)} onBlur={save} aria-label="Row name" maxLength={80} enterKeyHint="done" />
    </form>
  );
}
