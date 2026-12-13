"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "This week" },
  { href: "/apps", label: "Apps" },
  { href: "/history", label: "History" },
];

export function Tabs() {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" || path === "/pick" : path.startsWith(href));
  return (
    <nav aria-label="Main" className="tabs">
      {TABS.map((t) => (
        <Link key={t.href} href={t.href} className={"tab" + (active(t.href) ? " on" : "")} aria-current={active(t.href) ? "page" : undefined}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
