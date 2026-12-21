"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { describe, glyph } from "@/lib/cells";
import { dayOfMonth, weekday } from "@/lib/day";
import { useHold } from "./ui";

// cells: one letter per column, today first (see lib/cells.ts). Today's letter is drawn
// from the live state the parent passes in, so taps show at once.
export type GridRow = { id: string; name: string; priority: number | null; cells: string };

export function Grid<R extends GridRow>({
  days,
  rows,
  face,
  label,
  onTap,
  onHold,
}: {
  days: string[];
  rows: R[];
  face: (row: R) => ReactNode;
  label: (row: R) => string;
  onTap: (row: R) => void;
  onHold: (row: R) => void;
}) {
  const hold = useHold();
  return (
    <div className="grid" role="region" aria-label="Your days, today first. Scroll right for older days." tabIndex={0}>
      <table>
        <thead>
          <tr>
            <th className="gname" scope="col">
              <span className="sr">Row</span>
            </th>
            {days.map((d, i) => (
              <th key={d} scope="col" className={i === 0 ? "gday now" : "gday"}>
                <span>{i === 0 ? "Today" : weekday(d)}</span>
                <span>{dayOfMonth(d)}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <th scope="row" className="gname">
                <Link href={`/row/${r.id}`}>
                  {r.priority !== null && (
                    <span className="pn" aria-label={`Priority ${r.priority}:`}>
                      {r.priority}
                    </span>
                  )}
                  {r.name}
                </Link>
              </th>
              <td className="gcell now">
                <button type="button" className="tick" aria-label={label(r)} {...hold(() => onTap(r), () => onHold(r))}>
                  {face(r)}
                </button>
              </td>
              {Array.from(r.cells.slice(1), (c, i) => (
                <td key={days[i + 1]} className={"gcell c-" + (c === " " ? "n" : c)} title={describe(c)}>
                  {glyph(c)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
