"use client";

import { usePathname } from "next/navigation";
import { TopBar } from "@/components/TopBar";

const TITLES: Record<string, string> = { "/": "Today", "/habits": "Habits", "/habits/new": "New habit", "/dates": "Dates" };

// While a page loads, its top bar is already there, so the screen never goes blank.
// "Loading…" shows only if it takes a moment, so a quick switch doesn't flash.
export default function Loading() {
  const path = usePathname();
  const edit = /^\/row\/[^/]+\/edit$/.test(path);
  const back = edit
    ? { href: path.slice(0, -"/edit".length), label: "Back" }
    : path.startsWith("/row/") || path === "/habits/new"
      ? { href: "/habits", label: "Back to Habits" }
      : path === "/dates"
        ? { href: "/", label: "Back to Today" }
        : undefined;
  return (
    <>
      <TopBar title={edit ? "Edit habit" : (TITLES[path] ?? "")} back={back} />
      <div className="body">
        <p className="mu loading" role="status">
          Loading…
        </p>
      </div>
    </>
  );
}
