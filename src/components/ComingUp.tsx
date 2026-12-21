import Link from "next/link";
import { inDays } from "@/lib/day";

// Important dates in the next 7 days. The page leaves this card out when there are none.
export function ComingUp({ dates }: { dates: { id: string; name: string; inDays: number }[] }) {
  return (
    <section className="blk" aria-label="Coming up">
      <div className="hd">
        <h2>Coming up</h2>
      </div>
      <ul className="soon">
        {dates.map((d) => (
          <li key={d.id}>
            <Link href="/dates">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <rect x="4" y="5" width="16" height="16" rx="2" />
                <path d="M4 10h16M9 3v4M15 3v4" />
              </svg>
              <span>
                {d.name} <span className="mu">· {inDays(d.inDays)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
