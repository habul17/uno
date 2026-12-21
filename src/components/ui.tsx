"use client";

import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import { hue } from "@/lib/palette";

// Small pieces the pages share.

export function LockIcon() {
  return (
    <svg className="lock" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

// What a tick shows, drawn like Loop's marks (the shapes are in globals.css, .mk).
// code: a cell letter (lib/cells.ts). ✓ and a skip's − take the habit's color (--hc, set on its
// card or line); ✕ stays dark grey. Today, before it has a mark: a circle to tap, the steps done
// so far (like 1/3) for a routine, or a lock while a priority comes first.
export function Face({ code, locked = false, steps = 0, checked = 0 }: { code: string; locked?: boolean; steps?: number; checked?: number }) {
  if (code === "o" && locked) return <LockIcon />;
  if (code === "o" && steps > 0)
    return (
      <span className="prog" aria-hidden="true">
        {checked}/{steps}
      </span>
    );
  if (code === " ") return null;
  return <i className={`mk m-${code}`} aria-hidden="true" />;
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
      {shown > 0 && (
        <circle
          cx={mid}
          cy={mid}
          r={r}
          fill="none"
          strokeWidth={width}
          strokeDasharray={`${shown * around} ${around}`}
          transform={`rotate(-90 ${mid} ${mid})`}
          style={{ stroke: "var(--hc)" }}
        />
      )}
    </svg>
  );
}

// Tap and press-and-hold on the same button. Holding (or a right click, or the menu key)
// calls onHold; the click that follows a hold is swallowed. Moving the finger, as in a
// sideways scroll, cancels the hold.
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
        onHold();
      }, 450);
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

// A heading with "+ Add" on the same line, so an empty part takes one line. While adding,
// "+ Add" turns into "Done". The box never closes by itself: closing it would move
// everything below it, and a tap there would land in the wrong place.
export function Block({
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
    <section className="blk" aria-label={title}>
      <div className="hd">
        <h2>{title}</h2>
        {room && (
          <button type="button" className="lnk" onClick={() => setAdding(!adding)}>
            {adding ? "Done" : "+ Add"}
          </button>
        )}
      </div>
      {children}
      {adding && room && <AddInput placeholder={placeholder} listId={listId} onAdd={onAdd} onClose={() => setAdding(false)} />}
    </section>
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
      className="inline"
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

// One line of a list: a big tap target (the tick and the name) and a ✕ to take it off.
// When the line is one of the habits, it shows like it does on Habits: its color and its
// strength ring (ring: the score, 0 to 1).
export function ItemRow({
  face,
  name,
  label,
  onTap,
  onHold,
  onRemove,
  pending = false,
  color,
  ring,
}: {
  face: ReactNode;
  name: string;
  label: string;
  onTap: () => void;
  onHold?: () => void;
  onRemove?: () => void;
  pending?: boolean;
  color?: string;
  ring?: number;
}) {
  const hold = useHold();
  return (
    <li className={color ? "it hab" : "it"} style={hue(color)}>
      <button type="button" className="row" disabled={pending} aria-label={label} {...(onHold ? hold(onTap, onHold) : { onClick: onTap })}>
        <span className="fc">{face}</span>
        {ring !== undefined && <Ring score={ring} />}
        <span className="nm">{name}</span>
      </button>
      {onRemove && (
        <button type="button" className="x" disabled={pending} onClick={onRemove} aria-label={`Take ${name} off the list`}>
          ✕
        </button>
      )}
    </li>
  );
}

// A panel from the bottom of the screen. Esc or a tap outside closes it.
export function Sheet({ label, onClose, color, children }: { label: string; onClose: () => void; color?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const openedAt = useRef(0);
  const close = useEffectEvent(() => onClose());

  useEffect(() => {
    openedAt.current = performance.now();
    const before = document.activeElement as HTMLElement | null;
    // Focus the panel, not its first button: a stray Enter mustn't pick an option (like spending a token).
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      before?.focus?.();
    };
  }, []);

  return (
    <>
      <div
        className="scrim"
        aria-hidden="true"
        onClick={() => {
          // The finger lifting after a press-and-hold lands here: that isn't a tap outside.
          if (performance.now() - openedAt.current > 500) onClose();
        }}
      />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={label} ref={ref} tabIndex={-1} style={hue(color)}>
        {children}
      </div>
    </>
  );
}
