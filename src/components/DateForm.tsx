"use client";

import { useState, useTransition } from "react";
import { addDate } from "@/app/actions";

// Name, date, and whether it comes back every year (on by default: birthdays are the usual case).
export function DateForm({ today }: { today: string }) {
  const [name, setName] = useState("");
  const [day, setDay] = useState(today);
  const [yearly, setYearly] = useState(true);
  const [pending, start] = useTransition();

  return (
    <form
      className="col"
      style={{ gap: 10 }}
      onSubmit={(e) => {
        e.preventDefault();
        const n = name.trim();
        if (!n || !day) return;
        start(async () => {
          await addDate(n, day, yearly);
          setName("");
        });
      }}
    >
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name, like Mom's birthday" aria-label="Date name" maxLength={80} required />
      <div className="inline">
        <input type="date" value={day} onChange={(e) => setDay(e.target.value)} aria-label="Date" required />
        <button className="btn" type="submit" disabled={pending}>
          {pending ? "Adding…" : "Add"}
        </button>
      </div>
      <label className="check">
        <input type="checkbox" checked={yearly} onChange={(e) => setYearly(e.target.checked)} />
        Every year
      </label>
    </form>
  );
}
