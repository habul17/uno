"use client";

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { describe } from "@/lib/cells";
import { dayOfMonth, monthShort, weekday } from "@/lib/day";
import { hue } from "@/lib/palette";
import { HabitTitle } from "./HabitTitle";
import { HOLD_MS } from "./Row";
import type { BoardRow } from "./useBoard";

// A habit being dragged to a new place. Rows are all one height, so a place is a whole number of steps.
type Drag = {
  rows: HTMLElement[]; // the rows as they were when it lifted
  from: number;
  to: number;
  step: number; // one row and the space under it
  startY: number; // the finger, in page coordinates, when the row lifted
  dropped: boolean; // waiting for the new order to show
};

// Lifting the finger off a held row can send it a tap, which mustn't open the habit. Only that
// row's tap is dropped: a quick tap on another row right after a drop still works.
function dropTapOn(row: HTMLElement) {
  const drop = (e: MouseEvent) => {
    if (!(e.target instanceof Node) || !row.contains(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
  };
  window.addEventListener("click", drop, true);
  window.setTimeout(() => window.removeEventListener("click", drop, true), 150);
}

// Puts every row back in its own place, with no slide.
function settle(d: Drag, body: HTMLElement | null) {
  body?.classList.remove("dragging");
  for (const tr of d.rows) {
    tr.style.transform = "";
    tr.classList.remove("lift");
  }
}

// One row per habit, like Loop's list: the strength ring and the name in the habit's color,
// then a mark for each day. Today comes first and older days scroll in from the right, while
// the name stays put. The name takes what's left after as many whole days as fit (globals.css).
// Like Loop, a day without a ✓ or a skip shows ✕, even before the habit existed (that's only
// how it looks: streaks and the ring start on the habit's first day).
// Today's mark comes from the live state (face), so a tap shows at once. A tap on a name opens the
// habit (onOpen). Like Loop, holding a name lifts it, and the finger drags it up or down: onMove
// gets the new order.
export function Grid({
  days,
  rows,
  face,
  label,
  strength,
  onTap,
  onOpen,
  onMove,
}: {
  days: string[];
  rows: BoardRow[];
  face: (row: BoardRow) => ReactNode;
  label: (row: BoardRow) => string;
  strength: (row: BoardRow) => number;
  onTap: (row: BoardRow) => void;
  onOpen: (row: BoardRow) => void;
  onMove: (ids: string[]) => void;
}) {
  const body = useRef<HTMLTableSectionElement>(null);
  const press = useRef<{ timer: number; x: number; y: number; at: number } | null>(null);
  const drag = useRef<Drag | null>(null);

  // A finger moving on a lifted row must drag it, not scroll the page. Only a listener that's there
  // before the finger lands can stop the scroll, and React's touch listeners can't (they're passive).
  useEffect(() => {
    const el = body.current;
    if (!el) return;
    const hold = (e: TouchEvent) => {
      if (drag.current && !drag.current.dropped) e.preventDefault();
    };
    el.addEventListener("touchmove", hold, { passive: false });
    return () => el.removeEventListener("touchmove", hold);
  }, []);

  useEffect(
    () => () => {
      if (press.current) window.clearTimeout(press.current.timer);
    },
    [],
  );

  // After a drop, the rows stay where the finger left them until the new order is on the page.
  const order = rows.map((r) => r.id).join();
  useLayoutEffect(() => {
    const d = drag.current;
    if (d?.dropped) {
      drag.current = null;
      settle(d, body.current);
    }
  }, [order]);

  function endPress() {
    if (press.current) window.clearTimeout(press.current.timer);
    press.current = null;
  }

  function pressStart(e: React.PointerEvent, id: string) {
    if (e.button !== 0 || drag.current) return;
    endPress();
    const p = { timer: 0, x: e.clientX, y: e.clientY, at: e.clientY };
    p.timer = window.setTimeout(() => {
      press.current = null;
      lift(id, p.at);
    }, HOLD_MS);
    press.current = p;
  }

  // Moving the finger first is a scroll, up and down or sideways through the days: no lift.
  function pressMove(e: React.PointerEvent) {
    const p = press.current;
    if (!p) return;
    if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) endPress();
    else p.at = e.clientY;
  }

  function lift(id: string, y: number) {
    const el = body.current;
    if (!el || drag.current) return;
    const trs = [...el.rows] as HTMLElement[];
    const from = trs.findIndex((tr) => tr.dataset.id === id);
    if (from < 0) return;
    const boxes = trs.map((tr) => tr.getBoundingClientRect());
    const d: Drag = {
      rows: trs,
      from,
      to: from,
      step: trs.length > 1 ? boxes[1].top - boxes[0].top : boxes[0].height,
      startY: y + window.scrollY,
      dropped: false,
    };
    drag.current = d;
    el.classList.add("dragging");
    trs[from].classList.add("lift");
    navigator.vibrate?.(15);

    const follow = (e: PointerEvent) => {
      const last = trs.length - 1;
      const dy = Math.min((last - from) * d.step, Math.max(-from * d.step, e.clientY + window.scrollY - d.startY));
      const to = Math.min(last, Math.max(0, from + Math.round(dy / d.step)));
      if (to !== d.to) {
        d.to = to;
        trs.forEach((tr, j) => {
          if (j === from) return;
          const shift = to < from && j >= to && j < from ? d.step : to > from && j > from && j <= to ? -d.step : 0;
          tr.style.transform = shift ? `translateY(${shift}px)` : "";
        });
      }
      trs[from].style.transform = `translateY(${dy}px)`;
    };
    const finish = (save: boolean) => {
      window.removeEventListener("pointermove", follow);
      window.removeEventListener("pointerup", drop);
      window.removeEventListener("pointercancel", putBack);
      if (save && d.to !== from) {
        const ids = trs.map((tr) => tr.dataset.id!);
        ids.splice(d.to, 0, ...ids.splice(from, 1));
        d.dropped = true;
        onMove(ids);
        // In case the new order never shows (it always should), don't leave rows out of place.
        window.setTimeout(() => {
          if (drag.current === d) {
            drag.current = null;
            settle(d, body.current);
          }
        }, 3000);
      } else {
        drag.current = null;
        settle(d, el);
      }
    };
    const drop = () => {
      dropTapOn(trs[from]);
      finish(true);
    };
    const putBack = () => finish(false);
    window.addEventListener("pointermove", follow);
    window.addEventListener("pointerup", drop);
    window.addEventListener("pointercancel", putBack);
  }

  return (
    <div className="days">
      <div className="grid" role="region" aria-label="Your habits, today first. Scroll right for older days." tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th className="gname" scope="col">
                <span className="sr">Habit</span>
              </th>
              {days.map((d, i) => (
                <th key={d} scope="col" className="gday t-tiny">
                  {/* The 1st of a month shows the month, so scrolling back you know where you are. */}
                  <span>{(i > 0 && dayOfMonth(d) === 1 ? monthShort(d) : weekday(d)).toUpperCase()}</span>
                  <span>{dayOfMonth(d)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody ref={body}>
            {rows.map((r) => (
              <tr key={r.id} data-id={r.id} className="habit" style={hue(r.color)}>
                <th scope="row" className="gname">
                  <button
                    type="button"
                    className="t-body"
                    onClick={() => onOpen(r)}
                    onPointerDown={(e) => pressStart(e, r.id)}
                    onPointerMove={pressMove}
                    onPointerUp={endPress}
                    onPointerCancel={endPress}
                    onPointerLeave={endPress}
                    onContextMenu={(e) => e.preventDefault()}
                  >
                    <HabitTitle row={r} score={strength(r)} />
                  </button>
                </th>
                <td className="gcell">
                  <button type="button" className="tick" aria-label={label(r)} onClick={() => onTap(r)}>
                    {face(r)}
                  </button>
                </td>
                {Array.from(r.cells.slice(1), (c, i) => (
                  <td key={days[i + 1]} className="gcell" title={describe(c)}>
                    <i className={`mark m-${c === " " ? "x" : c}`} role="img" aria-label={describe(c)} />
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
