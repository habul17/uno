"use client";

import { AnimatePresence } from "motion/react";
import { Fragment } from "react";
import { dayPopup } from "./DayPopups";
import { Grid } from "./Grid";
import { DeleteHabitPopup, EditHabitPopup, NewHabitPopup } from "./HabitForms";
import { HabitPopup } from "./HabitPopup";
import { usePanels } from "./hooks";
import { PlusIcon } from "./Icons";
import { TopBar } from "./TopBar";
import { useBoard, type BoardData, type DayPanel } from "./useBoard";

type Panel = DayPanel | { kind: "new" } | { kind: "habit" | "edit" | "delete"; id: string };

// The second page: a row per habit, today first, older days to the right. A tap on a name shows how
// that habit is going, and from there it can be changed.
export function Habits({ board, tz }: { board: BoardData; tz: string }) {
  const panels = usePanels<Panel>();
  const b = useBoard(board, tz, panels);
  const { panel } = panels;

  function popup(p: Panel & { n: number }) {
    if (p.kind === "new") return <NewHabitPopup rows={b.rows} onSaved={() => panels.close(p.n)} onClose={panels.back} />;
    if (p.kind !== "habit" && p.kind !== "edit" && p.kind !== "delete") return dayPopup(b, p, panels);
    const row = b.row(p.id);
    if (!row) return null;
    if (p.kind === "habit") return <HabitPopup b={b} row={row} onEdit={() => panels.open({ kind: "edit", id: row.id })} onClose={panels.back} />;
    if (p.kind === "delete") return <DeleteHabitPopup b={b} row={row} onDone={panels.closeAll} onClose={panels.back} />;
    return (
      <EditHabitPopup
        b={b}
        row={row}
        saved={board.rows.find((r) => r.id === row.id)}
        onDelete={() => panels.open({ kind: "delete", id: row.id })}
        onClose={panels.back}
      />
    );
  }

  return (
    <>
      <TopBar title="Habits">
        <button type="button" className="icon" aria-label="Add a habit" onClick={() => panels.open({ kind: "new" })}>
          <PlusIcon />
        </button>
      </TopBar>
      {b.rows.length > 0 && (
        <Grid days={board.days} rows={b.rows} face={b.face} label={b.label} strength={b.strength} onTap={b.tapRow} onOpen={(r) => panels.open({ kind: "habit", id: r.id })} onMove={b.move} />
      )}
      <AnimatePresence>{panel && <Fragment key={panel.n}>{popup(panel)}</Fragment>}</AnimatePresence>
    </>
  );
}
