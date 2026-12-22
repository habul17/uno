import type { ReactNode } from "react";

// The bar at the top of a page: its name, and its one button on the right. It stays while the page scrolls.
export function TopBar({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="bar">
      <h1 className="t-title">{title}</h1>
      {children}
    </header>
  );
}
