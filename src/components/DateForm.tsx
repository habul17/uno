"use client";

import { useState, useTransition } from "react";
import { addDate } from "@/app/actions";
import { saving } from "@/lib/saving";

// Name, date, and whether it comes back every year (on by default: birthdays are the usual case).
export function DateForm({ today }: { today: string }) {
  const [name, setName] = useState("");
  const [day, setDay] = useState(today);
  const [yearly, setYearly] = useState(true);
  const [pending, start] = useTransition();

  return (
    <form
      className="col addrow"
      style={{ gap: 10 }}
      onSubmit={(e) => {
        e.preventDefault();
        const n = name.trim();
        if (!n || !day) return;
        start(async () => {
          await saving(addDate(n, day, yearly));
          setName("");
        });
      }}
    >
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name, like Mom's birthday" aria-label="Date name" maxLength={80} required />
      <div className="inline">
        <input type="date" value={day} onChange={(e) => setDay(e.target.value)} aria-label="Date" required />
        <label className="check">
          <input type="checkbox" checked={yearly} onChange={(e) => setYearly(e.target.checked)} />
          Every year
        </label>
      </div>
      <div>
        <button className="btn" type="submit" disabled={pending}>
          {pending ? "Adding…" : "Add date"}
        </button>
      </div>
    </form>
  );
}
