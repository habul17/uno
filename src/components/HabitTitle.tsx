import { Ring } from "./Marks";
import type { BoardRow } from "./useBoard";

// A habit as a popup's title: its ring, its name and its number, like its row on Habits.
export function HabitTitle({ row, score }: { row: BoardRow; score: number }) {
  return (
    <>
      <span className="lead">
        <Ring score={score} />
      </span>
      <span className="name">{row.name}</span>
      {row.priority !== null && <PriorityNumber n={row.priority} />}
    </>
  );
}

// After the name, in a circle, so "Wake up at 4" with priority 2 doesn't read "Wake up at 4 2".
function PriorityNumber({ n }: { n: number }) {
  return (
    <span className="number t-count">
      <span className="sr">Priority </span>
      {n}
    </span>
  );
}
