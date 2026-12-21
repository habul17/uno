import Link from "next/link";
import { inDays } from "@/lib/day";

// Important dates in the next 7 days. The page leaves this out when there are none.
export function ComingUp({ dates }: { dates: { id: string; name: string; inDays: number }[] }) {
  return (
    <section aria-label="Coming up">
      <ul className="soon">
        {dates.map((d) => (
          <li key={d.id}>
            <Link href="/dates">
              {d.name} <span className="mu">· {inDays(d.inDays)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
