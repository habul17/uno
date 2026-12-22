"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { addHabit } from "@/app/actions";
import { EVERY_DAY, validDays } from "@/lib/days";
import { hue, NEW_COLOR, PALETTE } from "@/lib/palette";
import { saving } from "@/lib/saving";
import { ColorPicker, DaysPicker, PriorityPicker, StepsList, type Step } from "./HabitFields";
import { TopBar } from "./TopBar";

// A new habit: only the name is needed. The rest starts as every day, white, no priority and no
// steps; all of it can change here or later. step: the text in the "Add a step" box.
type Draft = { name: string; days: number; color: number; priority: number | null; steps: Step[]; step: string };
const EMPTY: Draft = { name: "", days: EVERY_DAY, color: NEW_COLOR, priority: null, steps: [], step: "" };

// Leaving halfway through loses nothing: what was typed comes back on the next visit in this tab.
const DRAFT = "uno:new-habit";

function keep(d: Draft) {
  try {
    if (d.name.trim() || d.steps.length > 0 || d.step.trim()) sessionStorage.setItem(DRAFT, JSON.stringify(d));
    else sessionStorage.removeItem(DRAFT);
  } catch {}
}

// Each part is checked: a draft can come from an older version of this page.
function kept(): Draft | null {
  try {
    const d = JSON.parse(sessionStorage.getItem(DRAFT) ?? "null");
    if (!d) return null;
    const text = (v: unknown) => (typeof v === "string" ? v.slice(0, 80) : "");
    return {
      name: text(d.name),
      days: validDays(d.days) ? d.days : EVERY_DAY,
      color: Number.isInteger(d.color) && d.color >= 0 && d.color < PALETTE.length ? d.color : NEW_COLOR,
      priority: [1, 2, 3].includes(d.priority) ? d.priority : null,
      steps: Array.isArray(d.steps) ? d.steps.filter((s: Partial<Step> | null) => typeof s?.id === "string" && typeof s.name === "string") : [],
      step: text(d.step),
    };
  } catch {
    return null;
  }
}

export function NewHabit({ taken }: { taken: Record<number, string> }) {
  const router = useRouter();
  const [draft, setDraft] = useState(EMPTY);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();

  // sessionStorage is only in the browser, so the draft is read after the page loads.
  useEffect(() => {
    const d = kept();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (d) setDraft(d);
  }, []);

  function set(next: Partial<Draft>) {
    const d = { ...draft, ...next };
    setDraft(d);
    keep(d);
  }

  function save() {
    const name = draft.name.trim();
    if (!name || pending) return;
    // A step that was typed but not added yet counts too.
    const steps = [...draft.steps.map((s) => s.name), draft.step.trim()].filter(Boolean);
    setFailed(false);
    start(async () => {
      try {
        await saving(addHabit(name, draft.days, draft.color, draft.priority, steps));
        keep(EMPTY);
        router.push("/habits");
      } catch {
        setFailed(true);
      }
    });
  }

  return (
    <>
      <TopBar title="New habit" back={{ href: "/habits", label: "Back to Habits" }}>
        <button type="button" className="lnk" disabled={!draft.name.trim() || pending} onClick={save}>
          {pending ? "Saving…" : "Save"}
        </button>
      </TopBar>
      {failed && (
        <p className="warn under-bar" role="status">
          Didn&apos;t save. Tap Save again.
        </p>
      )}
      <div className="body form" style={hue(PALETTE[draft.color])}>
        <label className="col" style={{ gap: 8 }}>
          <h2>Name</h2>
          <input
            autoFocus
            value={draft.name}
            onChange={(e) => set({ name: e.target.value })}
            onKeyDown={(e) => {
              // The keyboard's Done key only puts the keyboard away: saving here would skip the rest.
              if (e.key === "Enter") e.currentTarget.blur();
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
          <DaysPicker value={draft.days} onChange={(days) => set({ days })} />
        </section>
        <section className="col" style={{ gap: 8 }} aria-label="Color">
          <h2>Color</h2>
          <ColorPicker value={draft.color} onChange={(color) => set({ color })} />
        </section>
        <section className="col" style={{ gap: 8 }} aria-label="Priority">
          <h2>Priority</h2>
          <PriorityPicker value={draft.priority} taken={taken} onChange={(priority) => set({ priority })} />
        </section>
        <section className="col" style={{ gap: 8 }} aria-label="Steps">
          <h2>Steps</h2>
          <StepsList
            steps={draft.steps}
            text={draft.step}
            onText={(step) => set({ step })}
            // step: "" again, because the box clears in the same tap and this change comes last.
            onAdd={(step) => set({ steps: [...draft.steps, step], step: "" })}
            onRemove={(step) => set({ steps: draft.steps.filter((s) => s.id !== step.id) })}
          />
        </section>
      </div>
    </>
  );
}
