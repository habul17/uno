"use client";

import { m, useReducedMotion } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";
import { hue } from "@/lib/palette";
import { BinIcon } from "./Icons";
import { Ring } from "./Marks";

// The row, the same on every page and in every popup: a ring (a habit) or a dot (anything else),
// the name, and one thing on the right.

// List rows, parts and popups ease out quickly: everything stays under a quarter second.
export const EASE = [0.2, 0.8, 0.3, 1] as const;

// A row comes in from nothing and goes back to it. The -6px takes the list's gap with it (--gap),
// so the rows below slide the whole way without a jump at the end.
const ROW_GONE = { opacity: 0, height: 0, marginTop: -6 };
const ROW_SHOWN = { opacity: 1, height: "auto", marginTop: 0 };

function Slot({ color, children }: { color?: number; children: ReactNode }) {
  const still = useReducedMotion();
  return (
    <m.li
      className={color === undefined ? undefined : "habit"}
      style={{ ...hue(color), overflow: "hidden" }}
      initial={ROW_GONE}
      animate={ROW_SHOWN}
      exit={ROW_GONE}
      transition={still ? { duration: 0 } : { duration: 0.2, ease: EASE }}
    >
      {children}
    </m.li>
  );
}

function Lead({ ring }: { ring?: number }) {
  return ring === undefined ? (
    <span className="lead dot" />
  ) : (
    <span className="lead">
      <Ring score={ring} />
    </span>
  );
}

// A tap does the row's one thing. Holding it (when onHold is given) opens the list it's on.
// color and ring (its score, 0 to 1): only for a habit. mark or value: what's on the right.
export function Row({
  name,
  label,
  mark,
  value,
  onTap,
  onHold,
  pending = false,
  color,
  ring,
}: {
  name: string;
  label?: string;
  mark?: ReactNode;
  value?: string;
  onTap: () => void;
  onHold?: () => void;
  pending?: boolean;
  color?: number;
  ring?: number;
}) {
  const hold = useHold();
  return (
    <Slot color={color}>
      <button type="button" className="row" disabled={pending} aria-label={label} {...(onHold ? hold(onTap, onHold) : { onClick: onTap })}>
        <Lead ring={ring} />
        <span className="name t-body">{name}</span>
        {value !== undefined && <span className="value t-body">{value}</span>}
        {mark !== undefined && <span className="end">{mark}</span>}
      </button>
    </Slot>
  );
}

// A row of a list you're changing: a bin on the right takes it off.
export function EditRow({ name, onRemove, pending = false, color, ring }: { name: string; onRemove: () => void; pending?: boolean; color?: number; ring?: number }) {
  return (
    <Slot color={color}>
      <div className={pending ? "row saving" : "row"}>
        <Lead ring={ring} />
        <span className="name t-body">{name}</span>
        <button type="button" className="icon quiet" aria-label={`Remove ${name}`} disabled={pending} onClick={onRemove}>
          <BinIcon />
        </button>
      </div>
    </Slot>
  );
}

// A hold opens a popup while the finger is still down, often right under it. Until the finger lifts,
// the popup can't be touched (.holding in globals.css): the phone's own long press comes a moment
// after ours, and on a text box it would bring up the keyboard. Lifting can also send a tap to
// whatever is there now, like a bin: that one tap is dropped.
function untilLifted() {
  document.body.classList.add("holding");
  const drop = (e: MouseEvent) => {
    window.removeEventListener("click", drop, true); // only that one tap
    e.preventDefault();
    e.stopPropagation();
  };
  const lifted = () => {
    window.removeEventListener("pointerup", lifted, true);
    window.removeEventListener("pointercancel", lifted, true);
    window.addEventListener("click", drop, true);
    window.setTimeout(() => {
      window.removeEventListener("click", drop, true);
      document.body.classList.remove("holding");
    }, 150);
  };
  window.addEventListener("pointerup", lifted, true);
  window.addEventListener("pointercancel", lifted, true);
}

export const HOLD_MS = 450; // how long a press is before it counts as a hold

// Tap and press-and-hold on the same button. Holding (or a right click, or the menu key)
// calls onHold; the click that follows a hold is swallowed. Moving the finger, as in a
// scroll, cancels the hold.
function useHold() {
  const timer = useRef<number | undefined>(undefined);
  const held = useRef(false);
  const origin = useRef({ x: 0, y: 0 });

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function cancel() {
    window.clearTimeout(timer.current);
    timer.current = undefined;
  }

  return (onTap: () => void, onHold: () => void) => ({
    onPointerDown(e: React.PointerEvent) {
      if (e.button !== 0) return;
      held.current = false;
      origin.current = { x: e.clientX, y: e.clientY };
      cancel();
      timer.current = window.setTimeout(() => {
        timer.current = undefined;
        held.current = true;
        navigator.vibrate?.(15);
        untilLifted();
        onHold();
      }, HOLD_MS);
    },
    onPointerMove(e: React.PointerEvent) {
      if (timer.current !== undefined && Math.hypot(e.clientX - origin.current.x, e.clientY - origin.current.y) > 10) cancel();
    },
    onPointerUp: cancel,
    onPointerLeave: cancel,
    onPointerCancel: cancel,
    onKeyDown() {
      held.current = false;
    },
    onContextMenu(e: React.MouseEvent) {
      e.preventDefault();
      if (held.current) return; // the hold already opened it
      cancel();
      held.current = true;
      onHold();
    },
    onClick() {
      if (held.current) {
        held.current = false;
        return;
      }
      onTap();
    },
  });
}
