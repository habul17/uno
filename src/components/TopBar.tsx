import Link from "next/link";
import type { ReactNode } from "react";

// The bar at the top of every page, like Loop's: a back arrow on inner pages, the title, and the
// page's own buttons on the right. It stays at the top while the page scrolls.
export function TopBar({
  title,
  sub,
  back,
  children,
}: {
  title: string;
  sub?: string;
  back?: { href: string; label: string };
  children?: ReactNode;
}) {
  return (
    <header className={back ? "bar nav" : "bar"}>
      {back && (
        <Link href={back.href} className="ic" aria-label={back.label}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20 12H5M11 5l-7 7 7 7" />
          </svg>
        </Link>
      )}
      <h1>{title}</h1>
      {sub && <span className="bar-sub">{sub}</span>}
      {children}
    </header>
  );
}
