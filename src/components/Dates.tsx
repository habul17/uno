"use client";

import { useOptimistic, useState, useTransition } from "react";
import { addDate, removeDate } from "@/app/actions";
import { daysFrom, inDays, nextOccurrence, shortDate } from "@/lib/day";
import { saving } from "@/lib/saving";
import { TopBar } from "./TopBar";
import { RemoveSheet, Row, Sheet } from "./ui";

export type ImportantDate = { id: string; name: string; day: string; yearly: boolean };
type Draft = { name: string; day: string; yearly: boolean };
type State = { added: ImportantDate[]; gone: Record<string, boolean> };

// "Dec 24 · in 3 days", soonest first. A one-time date that has passed says so and goes last.
function shown(d: ImportantDate, today: string) {
  const next = nextOccurrence(d.day, d.yearly, today);
  const date = d.yearly ? shortDate(d.day) : `${shortDate(d.day)}, ${d.day.slice(0, 4)}`;
  return { ...d, sort: next ?? "9999", when: next ? `${date} · ${inDays(daysFrom(today, next))}` : `${date} · passed` };
}

// The Dates page: every date, soonest first. + opens a panel with the name and the date.
// Tapping or holding a date asks before deleting it.
export function Dates({ today, dates }: { today: string; dates: ImportantDate[] }) {
  const empty: Draft = { name: "", day: today, yearly: true };
  const [draft, setDraft] = useState<Draft | null>(null); // the add panel, while it's open
  const [failed, setFailed] = useState(false);
  const [removing, setRemoving] = useState<ImportantDate | null>(null);
  const [, start] = useTransition();
  const [state, change] = useOptimistic<State, Partial<State>>({ added: [], gone: {} }, (s, c) => ({
    added: [...s.added, ...(c.added ?? [])],
    gone: { ...s.gone, ...c.gone },
  }));

  const list = [...dates, ...state.added]
    .filter((d) => !state.gone[d.id])
    .map((d) => shown(d, today))
    .sort((a, b) => a.sort.localeCompare(b.sort) || a.name.localeCompare(b.name));

  function open() {
    setFailed(false);
    setDraft(empty);
  }

  // The panel closes at once and the date shows; if the save fails, the panel comes back as it was.
  function save(d: Draft) {
    const name = d.name.trim();
    if (!name || !d.day) return;
    setDraft(null);
    setFailed(false);
    start(async () => {
      change({ added: [{ id: `new-${crypto.randomUUID()}`, name, day: d.day, yearly: d.yearly }] });
      try {
        await saving(addDate(name, d.day, d.yearly));
      } catch {
        setFailed(true);
        setDraft(d);
      }
    });
  }

  return (
    <>
      <TopBar title="Dates" back={{ href: "/", label: "Back to Today" }}>
        <button type="button" className="ic" aria-label="Add a date" onClick={open}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
      </TopBar>

      {list.length > 0 ? (
        <ul className="rows plain" aria-label="Your dates">
          {list.map((d) => {
            const pending = d.id.startsWith("new-");
            return (
              <Row
                key={d.id}
                name={d.name}
                value={d.when}
                label={`${d.name}: ${d.when}. Tap to delete.`}
                pending={pending}
                onTap={() => setRemoving(d)}
                onHold={() => setRemoving(d)}
              />
            );
          })}
        </ul>
      ) : (
        <div className="body">
          <div>
            <button type="button" className="btn pri" onClick={open}>
              Add a date
            </button>
          </div>
        </div>
      )}

      {draft && (
        <Sheet label="New date" typeFirst onClose={() => setDraft(null)}>
          <h2>New date</h2>
          <form
            className="col"
            style={{ gap: 10 }}
            onSubmit={(e) => {
              e.preventDefault();
              save(draft);
            }}
          >
            <input
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              onKeyDown={(e) => {
                // Enter goes on to the date instead of saving with today's date.
                if (e.key !== "Enter") return;
                e.preventDefault();
                const date = e.currentTarget.form?.querySelector<HTMLInputElement>("input[type=date]");
                date?.focus();
                try {
                  date?.showPicker();
                } catch {}
              }}
              placeholder="Name"
              aria-label="Date name"
              maxLength={80}
              enterKeyHint="next"
              autoComplete="off"
            />
            <input type="date" value={draft.day} onChange={(e) => setDraft({ ...draft, day: e.target.value })} aria-label="Date" required />
            <label className="check">
              <input type="checkbox" checked={draft.yearly} onChange={(e) => setDraft({ ...draft, yearly: e.target.checked })} />
              Every year
            </label>
            {failed && (
              <p className="warn" role="status">
                Didn&apos;t save. Tap Save again.
              </p>
            )}
            <button type="submit" className="btn pri wide" disabled={!draft.name.trim() || !draft.day}>
              Save
            </button>
          </form>
          <button type="button" className="lnk" onClick={() => setDraft(null)}>
            Cancel
          </button>
        </Sheet>
      )}

      {removing && (
        <RemoveSheet
          name={removing.name}
          action="Delete date"
          onDo={() =>
            start(async () => {
              change({ gone: { [removing.id]: true } });
              await saving(removeDate(removing.id));
            })
          }
          onClose={() => setRemoving(null)}
        />
      )}
    </>
  );
}
