"use client";

import { useState, useTransition } from "react";

export function InlineAdd({ placeholder, action }: { placeholder: string; action: (value: string) => Promise<void> }) {
  const [value, setValue] = useState("");
  const [pending, start] = useTransition();
  return (
    <form
      className="inline"
      onSubmit={(e) => {
        e.preventDefault();
        const v = value.trim();
        if (!v) return;
        setValue("");
        start(() => action(v));
      }}
    >
      <input value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} aria-label={placeholder} maxLength={200} />
      <button className="btn" type="submit" disabled={pending}>Add</button>
    </form>
  );
}
