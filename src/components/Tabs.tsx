"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { busy, whenSaved } from "@/lib/saving";

const TABS = [
  { href: "/", label: "Today" },
  { href: "/habits", label: "Habits" },
];

// Two pages: Today (this week, musts, don'ts) first, then Habits (the grid).
// A habit's own page counts as Habits. A tapped tab lights up at once; if a tick is
// still saving, the page switches as soon as it's saved.
export function Tabs() {
  const path = usePathname();
  const router = useRouter();
  const [going, setGoing] = useState<string | null>(null);
  const [seen, setSeen] = useState(path);
  if (seen !== path) {
    // Arrived somewhere: the page itself says where we are now.
    setSeen(path);
    setGoing(null);
  }
  const here = path === "/" ? "/" : path.startsWith("/habits") || path.startsWith("/row/") ? "/habits" : null;
  const active = going ?? here;

  return (
    <nav className="tabs" aria-label="Pages">
      {TABS.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={active === t.href ? "page" : undefined}
          onClick={(e) => {
            if (t.href === path) return;
            setGoing(t.href);
            if (!busy()) return;
            e.preventDefault();
            // After the last save answers, let its own update finish first, then switch.
            whenSaved().then(() => setTimeout(() => router.push(t.href), 0));
          }}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
