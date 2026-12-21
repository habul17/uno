"use client";

import Link, { useLinkStatus } from "next/link";
import type { ReactNode } from "react";
import { describe } from "@/lib/cells";
import { dayOfMonth, monthShort, weekday } from "@/lib/day";
import { hue } from "@/lib/palette";
import { Ring } from "./ui";

// cells: one letter per column, today first (see lib/cells.ts). Today's letter is drawn
// from the live state the parent passes in, so taps show at once.
export type GridRow = { id: string; name: string; priority: number | null; color: string; cells: string };

// One row per habit, like Loop's list: the strength ring and the name in the habit's color,
// then a mark for each day. Today comes first and older days scroll in from the right, while
// the name stays put. The name takes what's left after as many whole days as fit (globals.css).
// Like Loop, a day without a ✓ or a skip shows ✕, even before the habit existed (that's only
// how it looks: streaks and the ring start on the habit's first day).
export function Grid<R extends GridRow>({
  days,
  rows,
  face,
  label,
  strength,
  onTap,
}: {
  days: string[];
  rows: R[];
  face: (row: R) => ReactNode;
  label: (row: R) => string;
  strength: (row: R) => number;
  onTap: (row: R) => void;
}) {
  return (
    <div className="gwrap">
      <div className="grid" role="region" aria-label="Your habits, today first. Scroll right for older days." tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th className="gname" scope="col">
                <span className="sr">Habit</span>
              </th>
              {days.map((d, i) => (
                <th key={d} scope="col" className="gday">
                  {/* The 1st of a month shows the month, so scrolling back you know where you are. */}
                  <span>{(i > 0 && dayOfMonth(d) === 1 ? monthShort(d) : weekday(d)).toUpperCase()}</span>
                  <span>{dayOfMonth(d)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} style={hue(r.color)}>
                <th scope="row" className="gname">
                  <Link href={`/row/${r.id}`}>
                    <Ring score={strength(r)} />
                    {r.priority !== null && (
                      <span className="pn" aria-label={`Priority ${r.priority}:`}>
                        {r.priority}
                      </span>
                    )}
                    <Name name={r.name} />
                  </Link>
                </th>
                <td className="gcell">
                  <button type="button" className="tick" aria-label={label(r)} onClick={() => onTap(r)}>
                    {face(r)}
                  </button>
                </td>
                {Array.from(r.cells.slice(1), (c, i) => (
                  <td key={days[i + 1]} className="gcell" title={describe(c)}>
                    <i className={`mk m-${c === " " ? "x" : c}`} role="img" aria-label={describe(c)} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// Up to 2 lines of the name, so "Morning routine" isn't cut to "Morning r…". It dims the moment
// it's tapped, until the habit's page shows: on a slow connection the tap still answers at once.
function Name({ name }: { name: string }) {
  const { pending } = useLinkStatus();
  return <span className={pending ? "clamp going" : "clamp"}>{name}</span>;
}
