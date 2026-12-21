import Link from "next/link";
import { TopBar } from "./TopBar";

// The Habits page's top bar: the title and "+", which opens the new habit page.
export function HabitsTop() {
  return (
    <TopBar title="Habits">
      <Link href="/habits/new" className="ic plus" aria-label="Add a habit">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </Link>
    </TopBar>
  );
}
