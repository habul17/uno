"use client";

import { useState, useTransition } from "react";
import { addHabit } from "@/app/actions";

// With no rows yet the box shows straight away. Otherwise it waits behind "+ Add row".
export function AddRow({ first }: { first: boolean }) {
  const [open, setOpen] = useState(first);
  const [value, setValue] = useState("");
  const [pending, start] = useTransition();

  if (!open) {
    return (
      <div>
        <button type="button" className="lnk" onClick={() => setOpen(true)}>
          + Add row
        </button>
      </div>
    );
  }

  function close() {
    setValue("");
    setOpen(false);
  }

  return (
    <form
      className="inline"
      onSubmit={(e) => {
        e.preventDefault();
        const v = value.trim();
        if (!v) return;
        setValue("");
        start(() => addHabit(v));
      }}
    >
      <input
        autoFocus={!first}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => {
          if (!value.trim() && !first) close();
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") close();
        }}
        placeholder="Row name, like wake up"
        aria-label="New row name"
        maxLength={80}
        enterKeyHint="done"
      />
      <button className="btn" type="submit" disabled={pending}>
        Add
      </button>
    </form>
  );
}
