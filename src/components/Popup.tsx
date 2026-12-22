"use client";

import { m, useIsPresent } from "motion/react";
import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { calm } from "@/lib/calm";
import { hue } from "@/lib/palette";
import { EASE } from "./Row";

// Everything that isn't Today or Habits is a popup: a small page in the middle of the screen, over
// the blurred one. Each has the same three parts: a title, what it's about, and the way out at the
// bottom right. The phone's Back (Esc on a computer) is that same way out.

type Open = { id: string; close: () => void; stays: boolean; at: number };

// The popups that are open, newest last. Usually one: a popup that leads to another gives way to it.
const NONE: readonly Open[] = [];
let open: readonly Open[] = NONE;
const heard = new Set<() => void>();
let opener: HTMLElement | null = null; // what was tapped to open the first one

function put(next: readonly Open[]) {
  open = next;
  for (const hear of [...heard]) hear();
}
function onOpen(hear: () => void) {
  heard.add(hear);
  return () => void heard.delete(hear);
}

// Wraps the pages. While a popup is open, this holds the one blurred layer over the page, keeps
// taps, the Tab key and scrolling off the page behind it, and listens for Back.
export function PopupRoot({ children }: { children: ReactNode }) {
  const list = useSyncExternalStore(onOpen, () => open, () => NONE);
  const top = list.at(-1);
  const topId = top?.id;

  // CloseWatcher is the browser's own way to hear the phone's Back, and it hears Esc too. Only one
  // is ever listening, for the popup on top, so one Back closes one popup.
  useEffect(() => {
    if (!topId) return;
    const back = () => open.at(-1)?.close();
    if (typeof CloseWatcher !== "undefined") {
      const watcher = new CloseWatcher();
      watcher.onclose = back;
      return () => watcher.destroy();
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") back();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [topId]);

  // Everything closed: the cursor goes back to what was tapped.
  useEffect(() => {
    if (topId || !opener) return;
    if (opener.isConnected) opener.focus({ preventScroll: true });
    opener = null;
  }, [topId]);

  return (
    <>
      <div inert={top !== undefined}>{children}</div>
      <div
        className={top ? "scrim on" : "scrim"}
        aria-hidden="true"
        onMouseDown={top?.stays ? (e) => e.preventDefault() : undefined}
        onClick={() => {
          // The finger lifting after a press-and-hold lands here: that isn't a tap outside.
          if (top && !top.stays && performance.now() - top.at > 500) top.close();
        }}
      />
    </>
  );
}

// A fast double tap: the first opens a popup, the second would press whatever just appeared under the
// finger, like Delete. So a popup takes no taps for this long, the phone's own time for a double tap.
// Keys still work (their clicks have detail 0): nothing appears under a key.
// The page is covered for as long after one closes (.scrim in globals.css).
const DOUBLE_TAP_MS = 300;

// title: words, or a habit's ring and name. aside: what sits beside it (a count, or a +).
// actions: the way out, last on the right. side: anything extra, quiet, on the left.
// typing: the first box gets the cursor, so the keyboard is up at once.
// stays: a tap outside does nothing. For every popup you type in, so a slip can't lose the words.
export function Popup({
  title,
  aside,
  side,
  actions,
  onClose,
  typing = false,
  stays = false,
  color,
  children,
}: {
  title: ReactNode;
  aside?: ReactNode;
  side?: ReactNode;
  actions: ReactNode;
  onClose: () => void;
  typing?: boolean;
  stays?: boolean;
  color?: number;
  children?: ReactNode;
}) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const typeAtOnce = useRef(typing); // read once, when the popup opens
  // False while it fades out after closing (AnimatePresence keeps it for that): then it's inert, so
  // a quick second tap or an Enter can't press its buttons again.
  const present = useIsPresent();
  const close = useEffectEvent(() => onClose());
  const opened = useRef(0);
  useLayoutEffect(() => {
    opened.current = performance.now();
  }, []);

  useLayoutEffect(() => {
    if (!present) return;
    opener ??= document.activeElement as HTMLElement | null;
    put([...open, { id, close: () => close(), stays, at: performance.now() }]);
    return () => put(open.filter((o) => o.id !== id));
  }, [present, id, stays]);

  useEffect(() => {
    if (!present) return;
    // Otherwise the popup itself, not its first button: a stray Enter mustn't pick an option (like spending a token).
    const first = typeAtOnce.current ? box.current?.querySelector("input") : null;
    (first ?? box.current)?.focus({ preventScroll: true });
  }, [present]);

  // A phone's keyboard covers the bottom of the screen without moving what's fixed there, so the
  // popup centers itself in what's left above it, with the box you're typing in still in view.
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const place = () => {
      const covered = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      box.current?.style.setProperty("--kb", `${covered}px`);
      const at = document.activeElement;
      if (covered > 0 && at instanceof HTMLInputElement && box.current?.contains(at)) at.scrollIntoView({ block: "nearest" });
    };
    place();
    vv.addEventListener("resize", place);
    vv.addEventListener("scroll", place);
    return () => {
      vv.removeEventListener("resize", place);
      vv.removeEventListener("scroll", place);
    };
  }, []);

  // Drawn straight into the page's body, not inside <main>: while a page slides in, <main> is what
  // "fixed" is measured from, so a popup opened just then would show up out of place.
  return createPortal(
    <m.div
      className="popup"
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${id}-title`}
      ref={box}
      tabIndex={-1}
      inert={!present}
      style={hue(color)}
      onClickCapture={(e) => {
        if (e.detail === 0 || performance.now() - opened.current > DOUBLE_TAP_MS) return;
        e.preventDefault();
        e.stopPropagation();
      }}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.15, ease: EASE }}
    >
      <div className="phead">
        <h2 id={`${id}-title`} className="t-title">
          {title}
        </h2>
        {aside && <div className="aside t-body">{aside}</div>}
      </div>
      {children && <div className="pbody">{children}</div>}
      <div className="pfoot">
        {side && <div className="side">{side}</div>}
        {actions}
      </div>
    </m.div>,
    document.body,
  );
}

// The words at the bottom of a popup. main: the one that saves. danger: the one that deletes.
export function Button({
  children,
  onClick,
  look,
  disabled,
}: {
  children: ReactNode;
  onClick: () => void;
  look?: "main" | "quiet" | "danger";
  disabled?: boolean;
}) {
  return (
    <button type="button" className={look ? `btn ${look} t-heading` : "btn t-heading"} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}

const JUMP: Keyframe[] = [{ transform: "scale(1.3)" }, { transform: "scale(1)" }];

// "1 of 3" beside a popup's title. It gives a small jump when it changes, never on the first draw.
export function Count({ n, max }: { n: number; max: number }) {
  const box = useRef<HTMLSpanElement>(null);
  const was = useRef(n);
  useLayoutEffect(() => {
    if (was.current === n) return;
    was.current = n;
    if (!calm()) box.current?.animate(JUMP, { duration: 220, easing: "cubic-bezier(.2,.8,.3,1)" });
  }, [n]);
  return (
    <span ref={box} style={{ display: "inline-block" }} role="status">
      {n} of {max}
    </span>
  );
}
