"use client";

import { CODE, describe } from "@/lib/cells";
import { dayOfMonth, monthShort, shortDate } from "@/lib/day";
import { DAY_LETTERS, daysLabel } from "@/lib/days";
import { habitStats } from "@/lib/habit-stats";
import { MAX_TOKENS, type Cell } from "@/lib/streak";
import { HabitTitle } from "./HabitTitle";
import { Button, Popup } from "./Popup";
import type { BoardApi, BoardRow } from "./useBoard";

// A square of the calendar (.sq): filled when done, a − for a skip, grey for a ✕, an outline for
// today while it's open, nothing for a day still to come, and a faint one for a day off or a day
// before the habit.
function square(cell: Cell | null, future: boolean): string {
  if (future) return "f";
  if (cell === "done") return "d";
  if (cell === "sick" || cell === "travel" || cell === "mistake") return "s";
  if (cell === "fail" || cell === "miss") return "x";
  if (cell === "open") return "o";
  return "";
}

// A tap on a habit's name: how it's going. Four numbers, the calendar, and its best streaks once
// there are two to compare.
export function HabitPopup({ b, row, onEdit, onClose }: { b: BoardApi; row: BoardRow; onEdit: () => void; onClose: () => void }) {
  const s = habitStats(b.codes[row.id] + row.cells.slice(1), b.today);
  const longest = s.runs[0]?.length ?? 1;
  return (
    <Popup
      title={<HabitTitle row={row} score={b.strength(row)} />}
      aside={daysLabel(row.days)}
      color={row.color}
      onClose={onClose}
      side={
        <Button look="quiet" onClick={onEdit}>
          Edit
        </Button>
      }
      actions={<Button onClick={onClose}>Done</Button>}
    >
      <div className="story">
        <div className="nums">
          <Num value={s.streak} name="Streak" />
          <Num value={s.best} name="Best" />
          <Num value={s.percent === null ? "–" : `${s.percent}%`} name="This month" />
          <Num value={`${s.tokens} of ${MAX_TOKENS}`} name="Tokens" />
        </div>

        <div className="cal">
          {/* Newest week first, laid out right to left: it opens on this week, and older weeks scroll in from the left. */}
          <div className="cal-scroll" role="img" aria-label={`Calendar: ${s.done} days done`}>
            {[...s.weeks].reverse().map((week) => {
              const first = week.find((d) => dayOfMonth(d.day) === 1);
              return (
                <div className="week" key={week[0].day}>
                  <span className="month t-tiny">{first ? monthShort(first.day) : ""}</span>
                  {week.map((d) => (
                    <span
                      key={d.day}
                      className={`sq ${square(d.cell, d.day > b.today)}`.trim()}
                      title={`${shortDate(d.day)}: ${d.cell ? describe(CODE[d.cell]) : d.day > b.today ? "still to come" : "before this habit"}`}
                    />
                  ))}
                </div>
              );
            })}
          </div>
          <div className="weekdays" aria-hidden="true">
            <span className="month" />
            {DAY_LETTERS.map((l, i) => (
              <span key={i} className="t-tiny">
                {l}
              </span>
            ))}
          </div>
        </div>

        {s.runs.length > 1 && (
          <ul className="runs" aria-label="Best streaks">
            {s.runs.map((run) => (
              <li key={run.start}>
                <span className="muted t-small">{shortDate(run.start)}</span>
                <span className="track">
                  <span className="fill t-count" style={{ width: `${Math.max(14, (run.length / longest) * 100)}%` }}>
                    {run.length}
                  </span>
                </span>
                <span className="muted t-small">{shortDate(run.end)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Popup>
  );
}

function Num({ value, name }: { value: string | number; name: string }) {
  return (
    <div>
      <b className="t-title">{value}</b>
      <span className="t-small">{name}</span>
    </div>
  );
}
