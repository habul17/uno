import Link from "next/link";
import { inDays } from "@/lib/day";
import { PartHead } from "./ui";

// Important dates in the next 7 days. The page leaves this part out when there are none.
export function ComingUp({ dates }: { dates: { id: string; name: string; inDays: number }[] }) {
  return (
    <section className="part" aria-label="Coming up">
      <PartHead title="Coming up" />
      <ul className="rows">
        {dates.map((d) => (
          <li key={d.id}>
            <Link href="/dates" className="lr">
              <span className="slot" />
              <span className="clamp">{d.name}</span>
              <span className="val">{inDays(d.inDays)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
