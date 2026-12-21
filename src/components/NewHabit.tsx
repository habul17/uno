"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { addHabit } from "@/app/actions";
import { EVERY_DAY, validDays } from "@/lib/days";
import { hue, PALETTE } from "@/lib/palette";
import { saving } from "@/lib/saving";
import { ColorPicker, DaysPicker } from "./HabitFields";
import { TopBar } from "./TopBar";

// A new habit: only the name is needed. Its days start as every day, and its color is picked
// for it (the one it would get anyway); both can change here or later.
const DRAFT = "uno:new-habit";

export function NewHabit({ color: firstColor }: { color: number }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [days, setDays] = useState(EVERY_DAY);
  const [color, setColor] = useState(firstColor);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const ready = name.trim().length > 0 && !pending;

  // Leaving halfway through loses nothing: the draft comes back on the next visit in this tab.
  // It lives in sessionStorage, which only the browser has, so it's read after the page loads.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    try {
      const d = JSON.parse(sessionStorage.getItem(DRAFT) ?? "null");
      if (!d || typeof d.name !== "string" || !d.name.trim()) return;
      setName(d.name.slice(0, 80));
      if (validDays(d.days)) setDays(d.days);
      if (Number.isInteger(d.color) && d.color >= 0 && d.color < PALETTE.length) setColor(d.color);
    } catch {}
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */
  function keep(next: { name?: string; days?: number; color?: number }) {
    const d = { name, days, color, ...next };
    try {
      if (d.name.trim()) sessionStorage.setItem(DRAFT, JSON.stringify(d));
      else sessionStorage.removeItem(DRAFT);
    } catch {}
  }

  return (
    <>
      <TopBar title="New habit" back={{ href: "/habits", label: "Back to Habits" }}>
        <button type="submit" form="new-habit" className="lnk" disabled={!ready}>
          {pending ? "Saving…" : "Save"}
        </button>
      </TopBar>
      <form
        id="new-habit"
        className="body form"
        style={hue(PALETTE[color])}
        onSubmit={(e) => {
          e.preventDefault();
          const v = name.trim();
          if (!v || pending) return;
          setFailed(false);
          start(async () => {
            try {
              await saving(addHabit(v, days, color));
              try {
                sessionStorage.removeItem(DRAFT);
              } catch {}
              router.push("/habits");
            } catch {
              setFailed(true);
            }
          });
        }}
      >
        <label className="col" style={{ gap: 8 }}>
          <h2>Name</h2>
          <input
            autoFocus
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              keep({ name: e.target.value });
            }}
            placeholder="Like wake up"
            aria-label="Habit name"
            maxLength={80}
            enterKeyHint="done"
            autoComplete="off"
          />
        </label>
        <section className="col" style={{ gap: 8 }} aria-label="Days">
          <h2>Days</h2>
          <DaysPicker
            value={days}
            onChange={(next) => {
              setDays(next);
              keep({ days: next });
            }}
          />
        </section>
        <section className="col" style={{ gap: 8 }} aria-label="Color">
          <h2>Color</h2>
          <ColorPicker
            value={color}
            onChange={(next) => {
              setColor(next);
              keep({ color: next });
            }}
          />
        </section>
        {failed && (
          <p className="warn" role="status">
            Didn&apos;t save. Tap Save again.
          </p>
        )}
      </form>
    </>
  );
}
