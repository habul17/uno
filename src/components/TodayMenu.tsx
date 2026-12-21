"use client";

import Link from "next/link";
import { SignOut } from "./SignOut";

// ⋮ in Today's bar: the things that aren't needed every day. The menu opens in the browser's top
// layer (a popover), so the bar can't cut it off. The popover covers the whole screen, see-through,
// so a tap outside the menu only closes it: it never also ticks the line under the finger. Esc closes it too.
export function TodayMenu() {
  const close = () => document.getElementById("today-menu")?.hidePopover();
  return (
    <>
      <button type="button" className="ic" popoverTarget="today-menu" aria-label="More">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="12" cy="5" r="2" />
          <circle cx="12" cy="12" r="2" />
          <circle cx="12" cy="19" r="2" />
        </svg>
      </button>
      <div id="today-menu" popover="auto" className="menu" onClick={(e) => e.target === e.currentTarget && close()}>
        <div className="menu-box">
          <Link href="/dates" className="mi" onClick={close}>
            Dates
          </Link>
          <SignOut className="mi" />
        </div>
      </div>
    </>
  );
}
