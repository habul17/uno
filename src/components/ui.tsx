"use client";

import { m, useIsPresent, useReducedMotion } from "motion/react";
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { calm } from "@/lib/calm";
import { hue } from "@/lib/palette";
import { saving } from "@/lib/saving";

// Small pieces the pages share.

// A change on a form page, shown at once (show) and then saved (action). If the save fails, the page
// stays where it is, the field goes back to what's saved, and <SaveFailed> says so in one line.
export function useSave() {
  const [failed, setFailed] = useState(false);
  const [, start] = useTransition();
  function save(show: () => void, action: () => Promise<unknown>) {
    setFailed(false);
    start(async () => {
      show();
      try {
        await saving(action());
      } catch {
        setFailed(true);
      }
    });
  }
  return { failed, save };
}

export function SaveFailed({ failed }: { failed: boolean }) {
  if (!failed) return null;
  return (
    <p className="warn" role="status">
      Didn&apos;t save. Try again.
    </p>
  );
}

export function LockIcon() {
  return (
    <svg className="lock" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

// What a mark shows, drawn like Loop's (the shapes are in globals.css, .mk).
// code: a cell letter (lib/cells.ts). ✓ and a skip's − take the habit's color (--hc, set on its
// row); not done ✕ is dark grey, today too, like Loop's. Before today has a mark, a routine shows
// the steps done so far (like 1/3), and a lock shows while a priority comes first.
export function Face({ code, locked = false, steps = 0, checked = 0 }: { code: string; locked?: boolean; steps?: number; checked?: number }) {
  // Not done yet, today or before the habit existed: Loop's grey ✕.
  const kind = code === "o" && locked ? "lock" : code === "o" && steps > 0 ? "prog" : code === "o" || code === " " ? "x" : code;
  const box = useRef<HTMLSpanElement>(null);
  const was = useRef(kind);
  // Only a change animates, never the first draw, so a page opens still: ✓ pops in with a small
  // bounce, and a skip, a ✕ or a lock just fades in.
  useLayoutEffect(() => {
    if (was.current === kind) return;
    was.current = kind;
    if (calm()) return;
    box.current?.animate(kind === "d" ? POP : FADE, { duration: kind === "d" ? 220 : 160, easing: "cubic-bezier(.2,.8,.3,1)" });
  }, [kind]);
  return (
    <span ref={box} className="fc">
      {kind === "lock" ? (
        <LockIcon />
      ) : kind === "prog" ? (
        <span className="prog" aria-hidden="true">
          {checked}/{steps}
        </span>
      ) : (
        <i className={`mk m-${kind}`} aria-hidden="true" />
      )}
    </span>
  );
}

const POP: Keyframe[] = [
  { transform: "scale(.4)", opacity: 0 },
  { transform: "scale(1.18)", opacity: 1, offset: 0.6 },
  { transform: "scale(1)" },
];
const FADE: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];

// Popups and list rows ease out quickly: everything stays under a quarter second.
const EASE = [0.2, 0.8, 0.3, 1] as const;
const QUICK = { duration: 0.15, ease: EASE };

// A row comes in from nothing and goes back to it. The -6px takes the list's gap with it
// (--gap in globals.css), so the rows below slide the whole way without a jump at the end.
const ROW_GONE = { opacity: 0, height: 0, marginTop: -6 };
const ROW_SHOWN = { opacity: 1, height: "auto", marginTop: 0 };

// Once "on" has been true, it stays true while you're on the page. For Do first: after the last
// priority's ✓ it stays where it is, so nothing below moves under a finger that's already on its
// way to the next row. It goes when you leave the page, or when Uno is put away (screen off,
// another app): then it goes at once, with no animation, so it's simply gone when you come back.
// The number is a new key for its AnimatePresence each time that happens, which is what skips
// the animation.
export function useSticky(on: boolean): [boolean, number] {
  const [kept, setKept] = useState(on);
  const [away, setAway] = useState(0);
  if (on && !kept) setKept(true);
  useEffect(() => {
    if (on || !kept) return;
    const hide = () => {
      if (document.visibilityState !== "hidden") return;
      setKept(false);
      setAway((n) => n + 1);
    };
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, [on, kept]);
  return [on || kept, away];
}

// A part of a page that comes and goes (like Do first), the same way a row does.
export function Appear({ children, className, label }: { children: ReactNode; className?: string; label?: string }) {
  const still = useReducedMotion();
  return (
    <m.section
      className={className}
      aria-label={label}
      initial={{ opacity: 0, height: 0, marginTop: -28 }}
      animate={{ opacity: 1, height: "auto", marginTop: 0 }}
      exit={{ opacity: 0, height: 0, marginTop: -28 }}
      transition={still ? { duration: 0 } : { duration: 0.2, ease: EASE }}
      style={{ overflow: "hidden" }}
    >
      {children}
    </m.section>
  );
}

// The strength ring by a habit's name, drawn like Loop's: the habit's color for how strong it is
// (in steps of 1/16, as Loop draws it), dark grey for the rest. score: 0 to 1 (lib/streak.ts).
export function Ring({ score, size = 15, width = 3 }: { score: number; size?: number; width?: number }) {
  const r = (size - width) / 2;
  const around = 2 * Math.PI * r;
  const shown = Math.round(Math.min(1, Math.max(0, score)) * 16) / 16;
  const mid = size / 2;
  return (
    <svg className="sring" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle cx={mid} cy={mid} r={r} fill="none" strokeWidth={width} style={{ stroke: "var(--lo)" }} />
      {/* Always drawn, even at 0, so a tap's change slides along the ring (.sring .fill). */}
      <circle
        className="fill"
        cx={mid}
        cy={mid}
        r={r}
        fill="none"
        strokeWidth={width}
        strokeDasharray={`${shown * around} ${around}`}
        transform={`rotate(-90 ${mid} ${mid})`}
        style={{ stroke: "var(--hc)" }}
      />
    </svg>
  );
}

// Tap and press-and-hold on the same button. Holding (or a right click, or the menu key)
// calls onHold; the click that follows a hold is swallowed. Moving the finger, as in a
// sideways scroll, cancels the hold.
// After a hold opens a popup, lifting the finger can send a tap to whatever is under it now: with the
// popup in the middle of the screen, that could be its Cancel or Remove button. This drops that one tap.
function dropTheLiftTap() {
  const drop = (e: MouseEvent) => {
    window.removeEventListener("click", drop, true); // only that one tap
    e.preventDefault();
    e.stopPropagation();
  };
  const lifted = () => {
    window.removeEventListener("pointerup", lifted, true);
    window.removeEventListener("pointercancel", lifted, true);
    window.addEventListener("click", drop, true);
    window.setTimeout(() => window.removeEventListener("click", drop, true), 150);
  };
  window.addEventListener("pointerup", lifted, true);
  window.addEventListener("pointercancel", lifted, true);
}

export const HOLD_MS = 450; // how long a press is before it counts as a hold

export function useHold() {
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
        dropTheLiftTap();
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

// A part of a page: its heading, with + on the same line when more can be added. While adding,
// + turns into "Done". The box never closes by itself: closing it would move everything below
// it, and a tap there would land in the wrong place.
export function Part({
  title,
  count,
  max = 3,
  placeholder,
  listId,
  onAdd,
  children,
}: {
  title: string;
  count: number;
  max?: number;
  placeholder: string;
  listId?: string;
  onAdd: (text: string) => void;
  children?: ReactNode;
}) {
  const [adding, setAdding] = useState(false);
  const room = count < max;
  if (adding && !room) setAdding(false); // the list is full: the box goes
  return (
    <section className="part" aria-label={title}>
      <div className="ph">
        <h2>{title}</h2>
        {room &&
          (adding ? (
            <button type="button" className="lnk" onClick={() => setAdding(false)}>
              Done
            </button>
          ) : (
            <button type="button" className="ic" aria-label={`Add to ${title}`} onClick={() => setAdding(true)}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
          ))}
      </div>
      {children}
      {adding && room && <AddInput placeholder={placeholder} listId={listId} onAdd={onAdd} onClose={() => setAdding(false)} />}
    </section>
  );
}

// A heading for a part with nothing to add.
export function PartHead({ title }: { title: string }) {
  return (
    <div className="ph">
      <h2>{title}</h2>
    </div>
  );
}

// A box that adds on Enter and stays open for the next one. Esc closes it.
export function AddInput({
  placeholder,
  listId,
  onAdd,
  onClose,
  autoFocus = true,
  label,
}: {
  placeholder: string;
  listId?: string;
  onAdd: (text: string) => void;
  onClose?: () => void;
  autoFocus?: boolean;
  label?: string;
}) {
  const [value, setValue] = useState("");
  return (
    <form
      className="inline addrow"
      onSubmit={(e) => {
        e.preventDefault();
        const v = value.trim();
        if (!v) return;
        setValue("");
        onAdd(v);
      }}
    >
      <input
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose?.();
        }}
        placeholder={placeholder}
        aria-label={label ?? placeholder}
        maxLength={80}
        enterKeyHint="done"
        list={listId}
        autoComplete="off"
      />
      <button className="btn" type="submit">
        Add
      </button>
    </form>
  );
}

// One row of a list, drawn like a habit row on Habits: the strength ring and the name in the
// habit's color when it's a habit (ring: its score, 0 to 1), the name alone when it's a task,
// and the mark on the right (or a value, like "in 3 days"). A tap does the row's next step;
// holding it (when onHold is given) opens what else can be done with it, like taking it off a list.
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
  label: string;
  mark?: ReactNode;
  value?: string;
  onTap: () => void;
  onHold?: () => void;
  pending?: boolean;
  color?: string;
  ring?: number;
}) {
  const hold = useHold();
  const still = useReducedMotion();
  return (
    <m.li
      className={color ? "hab" : undefined}
      style={{ ...hue(color), overflow: "hidden" }}
      initial={ROW_GONE}
      animate={ROW_SHOWN}
      exit={ROW_GONE}
      transition={still ? { duration: 0 } : { duration: 0.2, ease: EASE }}
    >
      <button type="button" className="lr" disabled={pending} aria-label={label} {...(onHold ? hold(onTap, onHold) : { onClick: onTap })}>
        {ring !== undefined ? <Ring score={ring} /> : <span className="slot" />}
        <span className="clamp">{name}</span>
        {value !== undefined && <span className="val">{value}</span>}
        {mark !== undefined && <span className="lm">{mark}</span>}
      </button>
    </m.li>
  );
}

// A popup in the middle of the screen, over a blurred page. Esc or a tap outside closes it.
// typeFirst: the first box gets the cursor, so the keyboard is up at once (for a panel that asks for text).
export function Sheet({
  label,
  onClose,
  color,
  typeFirst = false,
  children,
}: {
  label: string;
  onClose: () => void;
  color?: string;
  typeFirst?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const openedAt = useRef(0);
  const typeAtOnce = useRef(typeFirst); // read once, when the panel opens
  // False while it fades out after closing (AnimatePresence keeps it for that): then it's
  // inert, so a quick second tap or an Enter can't press its buttons again.
  const present = useIsPresent();
  const close = useEffectEvent(() => onClose());

  useEffect(() => {
    openedAt.current = performance.now();
    const before = document.activeElement as HTMLElement | null;
    // Otherwise the panel itself, not its first button: a stray Enter mustn't pick an option (like spending a token).
    const box = typeAtOnce.current ? ref.current?.querySelector("input") : null;
    (box ?? ref.current)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      before?.focus?.();
    };
  }, []);

  // A phone's keyboard covers the bottom of the screen without moving what's fixed there, so a
  // popup you type in centers itself in what's left above it. (Not while the page is pinch-zoomed.)
  useEffect(() => {
    const vv = window.visualViewport;
    if (!typeAtOnce.current || !vv) return;
    const place = () => {
      const covered = vv.scale === 1 ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) : 0;
      ref.current?.style.setProperty("--kb", `${covered}px`);
    };
    place();
    vv.addEventListener("resize", place);
    vv.addEventListener("scroll", place);
    return () => {
      vv.removeEventListener("resize", place);
      vv.removeEventListener("scroll", place);
    };
  }, []);

  return (
    <>
      <m.div
        className="scrim"
        aria-hidden="true"
        inert={!present}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={QUICK}
        onClick={() => {
          // The finger lifting after a press-and-hold lands here: that isn't a tap outside.
          if (performance.now() - openedAt.current > 500) onClose();
        }}
      />
      <m.div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={label}
        ref={ref}
        tabIndex={-1}
        inert={!present}
        style={hue(color)}
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        transition={QUICK}
      >
        {children}
      </m.div>
    </>
  );
}

// Asks before taking something away: the thing's name, one button to do it, and Cancel.
export function RemoveSheet({ name, action, onDo, onClose }: { name: string; action: string; onDo: () => void; onClose: () => void }) {
  return (
    <Sheet label={`${action}: ${name}`} onClose={onClose}>
      <h2>{name}</h2>
      <button
        type="button"
        className="btn wide"
        onClick={() => {
          onDo();
          onClose();
        }}
      >
        {action}
      </button>
      <button type="button" className="lnk" onClick={onClose}>
        Cancel
      </button>
    </Sheet>
  );
}
