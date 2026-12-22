"use client";

import { HabitTitle } from "./HabitTitle";
import { Face } from "./Marks";
import { Button, Count, Popup } from "./Popup";
import { Row } from "./Row";
import type { BoardApi, BoardRow, DayPanel } from "./useBoard";

type Panels = { open: (p: DayPanel) => void; back: () => void };

// The popups a tap on a habit leads to, on Today and on Habits. null: the panel isn't one of them.
export function dayPopup(b: BoardApi, panel: { kind: string }, panels: Panels) {
  const p = panel as DayPanel;
  if (p.kind === "rest") return <Rest n={b.openBut(p.id)} onSkip={() => b.skipOthers(p.reason)} onClose={panels.back} />;
  const row = p.kind === "skip" || p.kind === "steps" ? b.row(p.id) : undefined;
  if (!row) return null;
  if (p.kind === "skip") return <Skip b={b} row={row} onClose={panels.back} />;
  return <Steps b={b} row={row} onSkip={() => !b.waits(row.priority) && panels.open({ kind: "skip", id: row.id })} onClose={panels.back} />;
}

// Why today is skipped. Nothing is picked beforehand: "My mistake" spends a token.
function Skip({ b, row, onClose }: { b: BoardApi; row: BoardRow; onClose: () => void }) {
  const cost = row.canMistake ? `uses 1 of ${row.tokens} token${row.tokens === 1 ? "" : "s"}` : row.tokens === 0 ? "no token left: marks ✕" : "2 days in a row: marks ✕";
  return (
    <Popup
      title={`Skip ${row.name} today`}
      onClose={onClose}
      // A ✓ tapped by accident goes back to ✕ here, without a skip in between.
      side={
        row.steps.length === 0 && b.codes[row.id] === "d" ? (
          <Button
            look="quiet"
            onClick={() => {
              b.undo(row);
              onClose();
            }}
          >
            Undo ✓
          </Button>
        ) : undefined
      }
      actions={<Button onClick={onClose}>Cancel</Button>}
    >
      <ul className="rows">
        <Row name="My mistake" value={cost} onTap={() => b.skip(row, "mistake")} />
        <Row name="Sick" onTap={() => b.skip(row, "sick")} />
        <Row name="Travel" onTap={() => b.skip(row, "travel")} />
      </ul>
    </Popup>
  );
}

// After Sick or Travel: the rest of today is often skipped for the same reason.
function Rest({ n, onSkip, onClose }: { n: number; onSkip: () => void; onClose: () => void }) {
  return (
    <Popup
      title={n === 1 ? "Skip the other habit too?" : `Skip the other ${n} habits too?`}
      onClose={onClose}
      actions={
        <>
          <Button onClick={onClose}>No</Button>
          <Button look="main" onClick={onSkip}>
            Skip
          </Button>
        </>
      }
    />
  );
}

// A routine's steps. The last ✓ makes the routine ✓ and closes the popup.
function Steps({ b, row, onSkip, onClose }: { b: BoardApi; row: BoardRow; onSkip: () => void; onClose: () => void }) {
  return (
    <Popup
      title={<HabitTitle row={row} score={b.strength(row)} />}
      aside={<Count n={b.stepsDone(row)} max={row.steps.length} />}
      color={row.color}
      onClose={onClose}
      side={
        <Button look="quiet" onClick={onSkip}>
          Skip today
        </Button>
      }
      actions={<Button onClick={onClose}>Done</Button>}
    >
      <ul className="rows">
        {row.steps.map((s) => (
          <Row
            key={s.id}
            mark={<Face code={b.isChecked(s.id) ? "d" : "o"} />}
            name={s.name}
            label={`${s.name}: ${b.isChecked(s.id) ? "done" : "not yet"}`}
            onTap={() => b.toggleStep(row, s.id)}
          />
        ))}
      </ul>
    </Popup>
  );
}
