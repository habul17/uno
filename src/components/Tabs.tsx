"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { busy, whenSaved } from "@/lib/saving";

const TABS = [
  { href: "/", label: "Today" },
  { href: "/habits", label: "Habits" },
];

// Two pages: Today first, then Habits. Everything else is a popup. A tapped tab lights up at
// once; if a tick is still saving, the page switches as soon as it's saved. The last tap wins:
// a quick tap back on the page you're on takes the switch back.
export function Tabs() {
  const path = usePathname();
  const router = useRouter();
  const [going, setGoing] = useState<string | null>(null);
  const [seen, setSeen] = useState(path);
  const last = useRef(path); // the last tab tapped
  if (seen !== path) {
    // Arrived somewhere: the page itself says where we are now.
    setSeen(path);
    setGoing(null);
  }
  const active = going ?? path;

  return (
    <nav className="tabs" aria-label="Pages">
      {TABS.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          className="t-body"
          aria-current={active === t.href ? "page" : undefined}
          onClick={(e) => {
            const here = t.href === path;
            last.current = t.href;
            setGoing(here ? null : t.href);
            if (!busy()) return;
            e.preventDefault();
            if (here) return;
            // After the last save answers, let its own update finish first, then switch.
            whenSaved().then(() => setTimeout(() => last.current === t.href && router.push(t.href), 0));
          }}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
